# ---------- Build stage ----------
FROM node:22-alpine AS build
WORKDIR /app

# Prisma's engines need OpenSSL on Alpine. It must be installed BEFORE `prisma generate`,
# otherwise the client is generated for the wrong OpenSSL version and fails at runtime.
RUN apk add --no-cache openssl

COPY package*.json ./
# package.json has "postinstall": "prisma generate", so the schema must already be here when npm installs
COPY prisma ./prisma
# `npm ci` needs package-lock.json to match package.json; fall back to `npm install` if it does not
RUN npm ci || npm install

COPY . .
RUN npx prisma generate && npm run build

# ---------- Run stage ----------
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
RUN apk add --no-cache openssl

COPY --from=build /app/package*.json ./
# node_modules is copied whole (not `npm ci --omit=dev`) because the container also needs the Prisma CLI
# (migrate deploy) and ts-node (prisma db seed), plus the generated Prisma client.
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
# `prisma db seed` runs prisma/seed.ts with ts-node: it needs tsconfig.json and the enums in src/
COPY --from=build /app/tsconfig.json ./tsconfig.json
COPY --from=build /app/src ./src
RUN mkdir -p uploads

EXPOSE 3000
# 1) create/update the tables (`db push`, because prisma/migrations is generated on your machine, see README)
# 2) apply prisma/constraints.sql (CHECK rules + partial unique indexes, idempotent)  3) start the API
# Once you commit a migrations folder, replace `prisma db push` with `prisma migrate deploy`.
CMD ["sh", "-c", "npx prisma db push --skip-generate && npm run db:constraints && node dist/main.js"]
