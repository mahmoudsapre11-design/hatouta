# حكاية باسمك — Backend (Hekaya Bismak)

> النسخة الإنكليزية: [README.en.md](README.en.md) · مخطط قاعدة البيانات: `HekayaBismak_Analysis_ERD.html`

منصة تنتج **قصصاً صوتية للأطفال يكون فيها الطفل نفسه البطل**: باسمه، وبصديقه المفضل، وحيوانه الأليف، ومدينته.
يملأ الأهل نموذجاً بسيطاً، فتُجهَّز لهم قصة مسجّلة بصوت راوٍ محترف، تصلهم على الهاتف أو على بطاقة مطبوعة فيها رمز QR، مع غلاف مرسوم لكل قصة.

**التقنيات:** NestJS · Prisma · PostgreSQL · Redis (BullMQ) · JWT مع Refresh Token دوّار — نفس بنية مشروع FreelanceHub.

---

## التشغيل السريع

```bash
cp .env.example .env            # ثم غيّر JWT_SECRET (32 حرفاً على الأقل)
npm install
npm run infra:up                # PostgreSQL + Redis + Mailpit (البريد على http://localhost:8025)
npm run db:init                 # prisma db push + prisma/constraints.sql
npm run db:seed                 # حسابات تجريبية + كتالوج + قوالب قصص
npm run start:dev               # http://localhost:3000/docs  (Swagger)
node test-concurrency.js        # اختبار التزامن (الخادم يعمل)
```

أو كل شيء بأمر واحد: `docker compose up -d --build` ثم `npm run docker:seed`.

> **مهم (ملف الـ migrations):** لم يُولَّد مجلد `prisma/migrations` لأن Prisma لا يعمل دون إنترنت أثناء إعداد المشروع.
> عندك أول مرة نفّذ `npx prisma migrate dev --name init` وارفع المجلد إلى Git، ثم بدّل `prisma db push` بـ `prisma migrate deploy` في `Dockerfile`.
> الـ `constraints.sql` يُنفَّذ بعد ذلك في كل الأحوال.

### الحسابات التجريبية (بعد `db:seed`)

| الدور | البريد | كلمة المرور |
|---|---|---|
| admin | admin@hekaya.local | Admin@12345 |
| editor (محرر) | editor@hekaya.local | Editor@12345 |
| narrator (راوٍ) | narrator1@hekaya.local | Narrator@12345 |
| parent (ولي أمر) | parent@hekaya.local | Parent@12345 (طفلة + 3 أرصدة قصص) |
| school_admin | school@hekaya.local | School@12345 |

---

## الخدمات 97–103 ← أين هي في الـ API؟

| # | الخدمة (من الملف) | الـ Endpoints |
|---|---|---|
| 97 | نموذج «اصنع القصة»: اسم الطفل وعمره واهتماماته | `POST /children` · `GET /interests` · `POST /requests` |
| 98 | اختيار نوع القصة (مغامرة، فضاء، حيوانات، مدرسة) | `GET /categories` · `GET /templates?categoryId=&age=` |
| 99 | اختيار الراوي والموسيقى والمدة | `GET /narrators` · `GET /music` · حقول `narratorId` `musicId` `durationMinutes` |
| 100 | غلاف مرسوم + بطاقة مطبوعة برمز QR | `POST /production/stories/:id/cover` · `POST /orders` (خطة `print_card`) · `GET /print-cards/:id/qr.svg` · `GET /q/:token` |
| 101 | مكتبة قصص المشتركين بأسماء مختلفة | `GET /stories?childId=` · `POST /stories/:id/share` |
| 102 | اشتراك شهري بقصة جديدة | `POST /orders` (خطة `subscription`) · `GET/PATCH /subscriptions` |
| 103 | قصص صوتية للمدارس عن القيم والسلوك | `POST /schools` · `POST /schools/:id/classrooms` · `POST /classrooms/:id/stories` |

**كيف تربح الشركة؟** (السطر الأصفر في الملف): سعر القصة الواحدة، الاشتراك الشهري، بطاقات الهدايا (`gift` داخل الطلب)، وباقات المدارس والحضانات (`school_package`) — كلها خطط في جدول `pricing_plans`.

---

## رحلة القصة (آلة الحالات)

```
parent: POST /requests                      draft ──submit(يصرف رصيداً)──▶ script_review
editor: PATCH script  +  POST …/script/approve                       ──▶ recording
narrator: POST …/audio  (ملف mp3/m4a/wav)                            ──▶ audio_review
editor: POST …/audio/approve                                         ──▶ ready   (القصة منشورة + إشعار + بريد)
editor: POST …/audio/reject  (مع سبب)                                ──▶ recording (يعيد الراوي التسجيل)
```

- **السكريبت يُولَّد آلياً** من القالب (`{{child_name}}` `{{friend_name}}` `{{pet_name}}` `{{city}}` `{{interest}}` `{{dedication}}` و`{{g:بطل|بطلة}}` للتذكير/التأنيث في العربية) — ثم يراجعه محرر بشري. لا `eval` ولا تنفيذ كود.
- كل انتقال بين الحالات هو `UPDATE … WHERE status = <المتوقع>`: ضغطتان متزامنتان لا تحرّكان الطلب مرتين.
- كل قرار محرر يُسجَّل في `quality_reviews` (من، متى، لماذا).

## الأدوار

| الدور | ما يفعله |
|---|---|
| `parent` | أطفال، طلب قصص، مكتبة، اشتراك، هدايا، بطاقات QR |
| `school_admin` | مدرسة/حضانة (تحتاج موافقة admin)، صفوف، باقات، قصص الصفوف |
| `editor` | كتابة القوالب، مراجعة السكريبت والصوت، رفع الأغلفة |
| `narrator` | يرى فقط أعمال التسجيل المسندة إليه ويرفع الصوت |
| `admin` | حسابات الطاقم، الأسعار، الحظر، طابور الطباعة، لوحة الإحصاءات |

---

## قرارات التصميم المهمة

**1) خصوصية بيانات الأطفال (نقطة الضعف الأولى في الملف).**
سنة الميلاد فقط (لا تاريخ كامل) · موافقة الوالد إلزامية (`consent_at` لا يقبل NULL) · لا بيانات طفل تظهر في أي endpoint عام ·
ملفات الصوت والأغلفة **خاصة**: لا تُخدم كملفات static بل عبر endpoints تتحقق من المالك أو من رابط مشاركة أو رمز QR ·
حذف الطفل = حذف ناعم فوراً ثم **مسح نهائي بعد 30 يوماً** (مع `?eraseContent=true` تُمسح قصصه وملفاته أيضاً) ·
روابط المشاركة تُخزَّن كـ SHA-256 فقط وتنتهي صلاحيتها ويمكن سحبها · رمز QR عشوائي 128 بت ويمكن إبطاله إن ضاعت البطاقة.

**2) أرصدة القصص (Credits) بدل عدّاد.** الدفع/الهدية/باقة المدرسة تمنح رصيداً؛ صرف رصيد واحد هو جملة SQL واحدة
(`SELECT … FOR UPDATE SKIP LOCKED` + `UPDATE`) فلا يمكن لطلبين متوازيين صرف نفس الرصيد، وقيد `CHECK (used <= granted)` خط الدفاع الأخير.
الإلغاء قبل التسجيل يُرجع الرصيد.

**3) الدفع مرة واحدة فقط.** `payments.idempotency_key` فريد (`order-<id>`)، والحالة `initiated` تعني «عملية دفع جارية» فالنقرة المزدوجة تُرجع 409 بدل أن تخصم مرتين،
واستدعاء بوابة الدفع يتم **خارج** معاملة قاعدة البيانات، ثم معاملة واحدة تقلب الدفعة والطلب وتمنح كل شيء. الـ webhook موقَّع بـ HMAC ومتكرر الأمان (idempotent).
البوابة الموجودة (`SandboxPaymentProvider`) تجريبية؛ استبدلها ببوابة حقيقية.

**3) الاشتراك مسبق الدفع.** شراء الخطة ينشئ الاشتراك أو **يمدّد** اشتراك الطفل الحالي؛ لا حاجة لتخزين بطاقة. (التجديد التلقائي ميزة لاحقة من مزوّد الدفع.)
القصة الشهرية: `UNIQUE(subscription_id, period_month)` تجعل المهمة الليلية آمنة التكرار حتى على عدة خوادم.

**4) التنويع ضد الملل (نقطة الضعف: «الطفل يمل القالب المتكرر»).** اختيار القصة الشهرية يراعي العمر والموضوع المفضل ولا يكرر قالباً استلمه الطفل ما دام هناك قالب جديد؛
وجدول `listening_events` يسجّل ما يعيد الطفل سماعه لتحسين الاختيار مستقبلاً.

**5) جودة الصوت والكتابة (نقطة الضعف الثانية).** لا قصة تصل للأهل دون مرور بمراجعتين بشريتين (سكريبت + صوت) وسجل قرارات، وتقييم الأهل يحدّث إحصاءات الراوي (`rating_sum / rating_count`) في نفس المعاملة.

**6) المنافسة مع القصص المجانية.** القيمة هنا هي التخصيص: التجربة الشخصية + البطاقة المطبوعة + الهدية — لذلك بُنيت الهدايا (`gift_cards`) وبطاقات QR كجزء أساسي.

## إرسال كود الهدية بالبريد

| الخطوة | أين في الكود |
|---|---|
| المشتري يضع `gift: { recipientName, recipientEmail, message }` داخل بند الطلب | `POST /orders` ← `src/orders/dto/order.dto.ts` (`GiftDto`) |
| بعد نجاح الدفع تُنشأ بطاقة الهدية بكود `HB-XXXX-XXXX-XXXX` | `OrdersService.fulfil()` في `src/orders/orders.service.ts` |
| **بعد** تثبيت المعاملة (commit) يُضاف job إلى طابور `email` | `OrdersService.complete()` ← `NotificationsService.enqueueGiftEmail()` |
| العامل (Worker) يقرأ البطاقة من القاعدة ويرسل الرسالة (عربي + English) | `EmailProcessor.sendGiftCard()` في `src/notifications/email.processor.ts` |
| قالب الرسالة مع مربع الكود الكبير | `renderEmail({ highlight })` في `src/mail/templates.ts` |
| إعادة الإرسال (لعنوان جديد اختيارياً) | `POST /gifts/:id/resend` ← `GiftsService.resend()` |

لماذا هكذا؟ الـ job يحمل **رقم البطاقة فقط** لا الكود (الكود يُقرأ من القاعدة)، ولا يُرسل البريد إلا بعد نجاح المعاملة (لا نرسل كوداً غير موجود)،
وفشل الطابور لا يُفشل الدفع (يُعاد المحاولة تلقائياً، ويمكن للمشتري إعادة الإرسال)، وكل نص ديناميكي يمر عبر `escapeHtml`، وإعادة الإرسال محدودة بـ 5 مرات في الساعة.
لا يُرسل شيء إن كانت البطاقة مستبدلة أو منتهية أو ملغاة. للتجربة محلياً افتح Mailpit: http://localhost:8025

## Swagger و Postman

- Swagger الحي: `http://localhost:3000/docs` (و`/docs-json` أو `/docs-yaml` للملف الخام). يُولَّد من الكود نفسه، فلا يمكن أن يخالف الحراس والأدوار.
  - **كل الـ 109 عملية** لها عنوان ووصف، وفي أعلى كل وصف **من يحق له الاستدعاء** (الأدوار أو "عام").
  - جرّب `POST /auth/login` بأحد الحسابات التجريبية: يُرفق **الـ token تلقائياً** بكل الطلبات التالية (ويتجدد عند `/auth/refresh`)، وهو محفوظ بعد تحديث الصفحة.
  - أمثلة جاهزة داخل *Try it out* لكل الحقول المهمة، وأمثلة متعددة لـ `POST /requests` و`POST /orders` و`POST /auth/register`.
  - شكل الاستجابة `{ success, data, meta }` وشكل الخطأ `ErrorResponseDto` موثّقان، ومعهما الأخطاء الحقيقية لكل مسار (400/401/402/403/404/409/429).
  - رفع الملفات (موسيقى، عينة صوت، تسجيل، غلاف) يظهر كـ `multipart/form-data` مع زر اختيار الملف.
  - لإيقافه في الإنتاج: `SWAGGER_ENABLED=false`.
- تجديد ملف OpenAPI بعد أي تعديل في الـ controllers: `npm run docs:openapi` (لا يحتاج قاعدة بيانات ولا Redis) ← يكتب `docs/hekaya-bismak-openapi.json`.
- `docs/hekaya-bismak.postman_collection.json` + `docs/hekaya-bismak.postman_environment.json` ← استوردهما في Postman، وابدأ من مجلد **⭐ Gift code by e-mail**.
- تنظيم الوثيقة في `src/common/swagger/` (`swagger.setup.ts` للإعداد، `api-models.ts` لنماذج الخطأ والـ pagination).

## الفرونت اند (مجلد `frontend/`)

تطبيق React + Vite + TypeScript عربي (RTL) كامل فوق نفس الـ API، لأربع فئات من المستخدمين:

| الفئة | الشاشات |
|---|---|
| ولي أمر | الرئيسية · أطفالي · معالج «قصة جديدة» · طلباتي · المكتبة ومشغّل القصة (تقييم/مشاركة/نص) · المتجر والدفع · الاشتراكات · الهدايا · البطاقات المطبوعة وQR · الإشعارات · حسابي والأجهزة |
| مدرسة / حضانة | تسجيل المدرسة · الصفوف · إسناد القصص · نفس المكتبة والمتجر |
| محرر / راوٍ | طابور الإنتاج · مراجعة النص وتعديله · رفع التسجيل · مراجعة الصوت (اعتماد/رفض) · رفع الغلاف |
| مدير | لوحة الأرقام · المستخدمون والموظفون والحظر · موافقات المدارس · طابور الطباعة · الأسعار |

```bash
# الطرفية 1: الـ API (كما في التشغيل السريع) على المنفذ 3000
npm run start:dev
# الطرفية 2: الواجهة
cd frontend
npm install
npm run dev          # http://localhost:5173
```

- الواجهة تتصل بـ `/api` ويحوّلها Vite إلى `http://localhost:3000` (لا مشاكل CORS). غيّر الهدف في `frontend/vite.config.ts` إن لزم.
- جرّب بالحسابات التجريبية أعلاه: كل دور يرى شاشاته فقط، والحراس في الواجهة تعكس حراس الـ API (الأمان الحقيقي في الـ API دائماً).
- الملفات الخاصة (الصوت والأغلفة) تُجلب مع الـ token وتُشغَّل من blob، فلا يكفي معرفة الرابط لسماعها.
- رابط إعادة تعيين كلمة المرور في البريد يفتح `FRONTEND_URL/reset-password?token=…` وهو موجود في الواجهة. وإن جعلت `PUBLIC_BASE_URL` يشير إلى الواجهة فستفتح روابط المشاركة و QR صفحة الاستماع العامة (`/shared/…` و`/q/…`).
- للإنتاج: `npm run build` داخل `frontend/` ثم قدّم `frontend/dist` من نفس النطاق الذي يخدم الـ API (أو عيّن `VITE_API_URL` و`CORS_ORIGINS`).

## ما لم يُنفَّذ عمداً (جاهز للتوسعة)

- بوابة دفع حقيقية + استرجاع الأموال (Refund) + تجديد تلقائي.
- توليد الصوت/الغلاف بالذكاء الاصطناعي (تُرفع الملفات حالياً يدوياً من الراوي/المحرر).
- حساب مدة الملف الصوتي تلقائياً (يُرسل `durationSeconds` مع الملف ويتحقق منه المحرر).

## الهيكل

```
prisma/        schema.prisma (30 جدولاً) · constraints.sql · seed.ts
src/common/    enums · guards · filters · interceptors · utils (template, crypto) · files (upload/stream)
src/auth, users, notifications, mail, health      ← كما في FreelanceHub
src/children   الأطفال والموافقة والحذف
src/catalog    الفئات، الاهتمامات، القوالب، الرواة، الموسيقى، الخطط
src/credits    أرصدة القصص
src/requests   طلبات القصص (نموذج اصنع القصة)
src/production خط الإنتاج: محرر ← راوٍ ← مراجعة
src/stories    المكتبة، البث، التقييم، المشاركة، التحليلات
src/print      بطاقات QR والطباعة
src/orders     الطلبات والدفع والعناوين
src/subscriptions · src/gifts · src/schools
src/admin · src/maintenance   الإحصاءات، الطاقم، المهام الليلية
src/common/swagger   إعداد Swagger (أدوار، أخطاء، أمثلة) ← scripts/export-openapi.js
frontend/      تطبيق الويب العربي (React + Vite) ← يعمل على :5173 ويتصل بالـ API
```
