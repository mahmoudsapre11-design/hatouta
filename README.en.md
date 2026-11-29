# Hekaya Bismak ("A Story With Your Name") — Backend

> Arabic version: [README.md](README.md) · Database diagram: `HekayaBismak_Analysis_ERD.html`

A platform that produces **audio stories where the child is the hero**: with the child's name, best friend, pet and city.
Parents fill in a simple form; a story recorded by a professional narrator is prepared and delivered to the phone or on a small printed card with a QR code, with a cover illustration for each story.

**Stack:** NestJS · Prisma · PostgreSQL · Redis (BullMQ) · JWT with rotating refresh tokens — the same structure as the FreelanceHub project.

## Quick start

```bash
cp .env.example .env            # then set JWT_SECRET (min. 32 chars)
npm install
npm run infra:up                # PostgreSQL + Redis + Mailpit (mail UI: http://localhost:8025)
npm run db:init                 # prisma db push + prisma/constraints.sql
npm run db:seed                 # demo accounts + catalogue + story templates
npm run start:dev               # http://localhost:3000/docs  (Swagger)
node test-concurrency.js        # concurrency proof (API running)
```

Or everything at once: `docker compose up -d --build`, then `npm run docker:seed`.

> **Migrations:** the `prisma/migrations` folder was not generated because Prisma could not run offline when this project was prepared.
> Run `npx prisma migrate dev --name init` once on your machine, commit the folder, then replace `prisma db push` with `prisma migrate deploy` in the `Dockerfile`.

Demo accounts after `db:seed`: `admin@hekaya.local / Admin@12345`, `editor@hekaya.local / Editor@12345`, `narrator1@hekaya.local / Narrator@12345`, `parent@hekaya.local / Parent@12345` (one child + 3 credits), `school@hekaya.local / School@12345`.

## Services 97–103 → API

| # | Service | Endpoints |
|---|---|---|
| 97 | "Make the story" form: name, age, interests | `POST /children` · `GET /interests` · `POST /requests` |
| 98 | Choose story type | `GET /categories` · `GET /templates?categoryId=&age=` |
| 99 | Choose narrator, music, duration | `GET /narrators` · `GET /music` · `narratorId` `musicId` `durationMinutes` |
| 100 | Illustrated cover + printed QR card | `POST /production/stories/:id/cover` · `POST /orders` (`print_card` plan) · `GET /print-cards/:id/qr.svg` · `GET /q/:token` |
| 101 | Library of stories under different names | `GET /stories?childId=` · `POST /stories/:id/share` |
| 102 | Monthly subscription, a new story each month | `POST /orders` (`subscription` plan) · `GET/PATCH /subscriptions` |
| 103 | School audio stories about values and behaviour | `POST /schools` · `POST /schools/:id/classrooms` · `POST /classrooms/:id/stories` |

**How the company earns:** single story price, monthly subscription, gift cards, school/nursery packages — all are rows of `pricing_plans`.

## Story life-cycle

```
parent: POST /requests                     draft --submit (spends a credit)--> script_review
editor: PATCH script + POST .../script/approve                              --> recording
narrator: POST .../audio (mp3/m4a/wav)                                      --> audio_review
editor: POST .../audio/approve                                              --> ready (published + notification + e-mail)
editor: POST .../audio/reject (with reason)                                 --> recording (narrator re-records)
```

The script is generated from the template (`{{child_name}}`, `{{friend_name}}`, `{{pet_name}}`, `{{city}}`, `{{interest}}`, `{{dedication}}`, and `{{g:masculine|feminine}}` for Arabic grammar), then reviewed by a human editor. No `eval`. Every transition is a conditional `UPDATE ... WHERE status = <expected>`, so two simultaneous clicks cannot move a request twice. Every editor decision is logged in `quality_reviews`.

## Key design decisions

1. **Children's privacy (weakness #1 in the brief).** Birth year only · mandatory parental consent (`consent_at` is NOT NULL) · audio and covers are *private*, served only through authorized endpoints (owner, share link or QR token) · deleting a child is a soft delete, then a permanent purge after 30 days (`?eraseContent=true` also erases the stories and files) · share links are stored as SHA-256 hashes, expire, and can be revoked · QR tokens are 128-bit random and revocable.
2. **Story credits.** Purchases / gifts / school packages grant credits; spending one is a single SQL statement (`FOR UPDATE SKIP LOCKED`), so two parallel requests can never spend the same credit; `CHECK (used <= granted)` is the last line of defence. Cancelling before recording refunds the credit.
3. **Pay exactly once.** `payments.idempotency_key` is unique, `initiated` means "charge in flight" (a double click gets 409), the gateway is called *outside* the DB transaction, then one transaction flips payment + order and grants everything. The webhook is HMAC-signed and idempotent. The bundled provider is a sandbox: replace it with a real gateway.
4. **Prepaid subscriptions.** Buying the plan creates or *extends* the child's live subscription (no stored card needed). `UNIQUE(subscription_id, period_month)` makes the nightly job safe to run twice or on several servers.
5. **Variety against boredom.** The monthly pick respects age and favourite theme and never repeats a template the child already received while an unused one exists; `listening_events` records what the child replays.
6. **Voice and writing quality (weakness #2).** No story reaches parents without two human reviews (script + audio) and an audit log; parent ratings update narrator statistics atomically.
7. **Competition from free stories.** The value is personalisation: a personal experience, the printed card and the gift: so gift cards and QR cards are first-class features.

## Intentionally not implemented (ready to extend)

Real payment gateway + refunds + auto-renewal · AI voice/cover generation (files are uploaded by narrator/editor) · automatic audio-duration detection.

## Gift code by e-mail

| Step | Where in the code |
|---|---|
| Buyer adds `gift: { recipientName, recipientEmail, message }` to an order line | `POST /orders` → `src/orders/dto/order.dto.ts` (`GiftDto`) |
| After the payment succeeds the gift card is created with a code `HB-XXXX-XXXX-XXXX` | `OrdersService.fulfil()` |
| **After** the transaction commits, a job is added to the `email` queue | `OrdersService.complete()` → `NotificationsService.enqueueGiftEmail()` |
| The worker loads the card from the database and sends the e-mail (Arabic + English) | `EmailProcessor.sendGiftCard()` |
| E-mail layout with the big code box | `renderEmail({ highlight })` in `src/mail/templates.ts` |
| Re-send (optionally to a new address) | `POST /gifts/:id/resend` → `GiftsService.resend()` |

Design: the job carries only the card id (the code is read from the database), the e-mail is queued only after the commit, a queue failure never fails the payment (BullMQ retries; the buyer can re-send), dynamic text is HTML-escaped, re-send is limited to 5 per hour, and nothing is sent for a redeemed / expired / cancelled card. To see the e-mail locally open Mailpit: http://localhost:8025

## Swagger and Postman

- Live Swagger: `http://localhost:3000/docs` (generated from the code; the gift endpoints are documented in detail with examples).
- `docs/hekaya-bismak-openapi.json` → import into Swagger Editor, Postman or Insomnia.
- `docs/hekaya-bismak.postman_collection.json` + `docs/hekaya-bismak.postman_environment.json` → import into Postman and start with the folder **⭐ Gift code by e-mail**.
