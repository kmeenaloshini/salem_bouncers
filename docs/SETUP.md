# Local development setup

Nothing here has been run for you. Run these steps yourself, in order.

## Prerequisites

- Node.js 18.18+ (20 LTS recommended)
- PostgreSQL 13+ (local install, Docker, or any hosted database)

## 1. Create a database

Using a local PostgreSQL (example):

```bash
createdb salem_bouncers
```

Or with Docker:

```bash
docker run --name salem-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=salem_bouncers -p 5432:5432 -d postgres:16
```

## 2. Install dependencies

```bash
npm install
```

(`postinstall` runs `prisma generate` automatically.)

## 3. Configure environment

macOS/Linux:

```bash
cp .env.example .env.local
cp .env.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
Copy-Item .env.example .env
```

Prisma CLI reads `.env`; Next.js reads `.env.local`. Keep both identical for local work (both are git-ignored).

Edit them and set at least:

```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/salem_bouncers?schema=public"
DIRECT_URL="postgresql://postgres:postgres@localhost:5432/salem_bouncers?schema=public"
RATE_LIMIT_HASH_SECRET="<output of: openssl rand -hex 32>"
CRON_SECRET="<another random 32+ character value>"
NEXT_PUBLIC_BUSINESS_PHONE="+91 98765 43210"
```

Leave `EMAIL_PROVIDER="none"` until you have a mail account (enquiries are still saved; notifications stay `PENDING`).

On Windows without openssl, generate a secret with:
`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

## 4. Apply the migration

```bash
npm run db:migrate:dev
```

This applies `prisma/migrations/20261211000000_init_enquiry_system`. If Prisma reports drift or asks to reset on a *fresh local* database, accept only if the database holds nothing you need.

## 5. Start the app

```bash
npm run dev
```

Open http://localhost:3000/customer/contact and submit the form. You should see an enquiry reference number such as `SB-ENQ-001001`.

Inspect data: `npm run db:studio`.

## 6. Run the tests

```bash
npm test
```

Integration tests (throw-away DB with migrations applied):

```bash
# macOS/Linux
TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:5432/salem_bouncers_test?schema=public" npm run test:integration
```

```powershell
# Windows PowerShell
$env:TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:5432/salem_bouncers_test?schema=public"; npm run test:integration
```

Optional checks: `npm run typecheck` and `npm run build`.

## 7. Try the email retry job locally

After configuring an email provider (see `DEPLOYMENT.md`):

```bash
curl -H "Authorization: Bearer YOUR_CRON_SECRET" http://localhost:3000/api/internal/notifications/dispatch
```

## Manual API check

```bash
curl -i -X POST http://localhost:3000/api/v1/enquiries \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: 8f14e45f-ceea-467f-a8f7-123456789abc" \
  -d '{"fullName":"Test User","countryIso":"IN","mobileNumber":"98765 43210","consent":true}'
```

Repeat the same command: you get `200` with `Idempotent-Replayed: true` and the same reference. Change the key to create a second, separate enquiry.
