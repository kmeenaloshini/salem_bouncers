# Deployment and production configuration

This guide does not assume a hosting provider. Nothing has been deployed or verified; follow it on your side.

## 1. Requirements any host must meet

- Node.js 18.18+ runtime (the API routes use the Node runtime, not Edge).
- Access to a PostgreSQL 13+ database.
- Ability to set environment variables and to call a URL on a schedule (cron).
- HTTPS in front of the app.

## 2. Production environment variables

Set every variable from `.env.example` in your host's settings. Minimum for production:

`DATABASE_URL`, `DIRECT_URL`, `RATE_LIMIT_HASH_SECRET`, `AUTH_SECRET`, `CRON_SECRET`, `CLIENT_IP_HEADER`, `TRUSTED_PROXY_HOPS`, `EMAIL_PROVIDER`, `BUSINESS_NOTIFICATION_EMAILS`, `EMAIL_FROM`, the provider's credentials, `NEXT_PUBLIC_BUSINESS_PHONE`, `ALLOWED_ORIGINS` (your site origin).

- `AUTH_SECRET` must be at least 32 characters and distinct from `RATE_LIMIT_HASH_SECRET` and `CRON_SECRET` (`openssl rand -hex 32`).
- `COOKIE_SECURE` should be left unset in HTTPS production (defaults to `true` when `NODE_ENV=production`); set `COOKIE_SECURE="false"` only for local plain-HTTP testing of `next start`.
- After running `npm run db:migrate:deploy`, provision the initial admin account once with:
  `ADMIN_EMAIL="admin@your-domain.com" ADMIN_NAME="Salem Admin" ADMIN_PASSWORD="<strong-password>" npx prisma db seed`
  (Do not store `ADMIN_PASSWORD` in production `.env` after provisioning.)

`NEXT_PUBLIC_BUSINESS_PHONE` is baked in at **build** time: set it before building.

Never commit `.env` files. Rotate any secret that was ever pasted into chat or committed.

### Client IP configuration (important for rate limiting)

The rate limiter needs the real visitor IP. Ask your host which header carries it:

| Host type | Typical setting |
|---|---|
| Nginx/Caddy reverse proxy on a VPS | `CLIENT_IP_HEADER=x-forwarded-for`, `TRUSTED_PROXY_HOPS=1` (make sure your proxy *overwrites*/appends the header) |
| Cloudflare in front | `CLIENT_IP_HEADER=cf-connecting-ip` |
| Platforms that set `x-real-ip` | `CLIENT_IP_HEADER=x-real-ip` |

If the IP cannot be read, the server logs a warning and skips IP-based rate limiting (no shared `"unknown"` bucket; per-phone rate limiting and other guards still apply). Verify `CLIENT_IP_HEADER` and `TRUSTED_PROXY_HOPS` against your actual proxy/host once your hosting provider is selected.

## 3. Database

### Serverless / pooled connections

Use the pooled URL in `DATABASE_URL` (add `?pgbouncer=true&connection_limit=1` if the pooler is PgBouncer in transaction mode) and the direct, non-pooled URL in `DIRECT_URL`. With a plain server and no pooler, set both to the same value.

### Apply migrations (every deployment, before starting the new version)

```bash
npm run db:migrate:deploy
```

This applies committed migrations only; it never resets data. Check state with `npm run db:migrate:status`. Back up the database before the first production migration.

The migration creates the sequence `enquiry_reference_seq`. If you restore a database from a backup, restore the sequence value too (a normal `pg_dump` does).

## 4. Build and start

```bash
npm ci
npm run build      # runs prisma generate + next build
npm run start
```

On managed platforms use the same build command (`npm run build`) and run `npm run db:migrate:deploy` as a release/pre-deploy step.

## 5. Schedule the retry job (required for durable email retries)

Call this URL every **5 minutes** from any scheduler:

```
GET https://YOUR-DOMAIN/api/internal/notifications/dispatch
Authorization: Bearer <CRON_SECRET>
```

Examples:

- VPS crontab: `*/5 * * * * curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://YOUR-DOMAIN/api/internal/notifications/dispatch >/dev/null`
- Host-provided cron, GitHub Actions `schedule`, or an external service such as cron-job.org (any tool that can send a header).

It is safe to run more often, or from two places at once (attempt fencing prevents stale workers from overwriting newer attempts, and failures are isolated per enquiry). Each run processes up to `EMAIL_DISPATCH_BATCH_SIZE` (default 10) notifications within a 45 s loop budget (inside the 60 s route `maxDuration`) and removes expired rate-limit rows. `CRON_SECRET` is required whenever `EMAIL_PROVIDER` is not `none`, and both `GET` and `POST` are accepted. If it stops running, enquiries are still saved and the first email attempt still happens inline; only retries after a failure are delayed.

Monitor: log lines with `"msg":"notification attempt failed"` or `"retry job finished"`, and rows where `notificationStatus` is `FAILED` or `ABANDONED`:

```sql
SELECT "referenceNumber", "notificationStatus", "notificationAttempts", "notificationLastError"
FROM "Enquiry" WHERE "notificationStatus" IN ('FAILED','ABANDONED','PENDING') ORDER BY "submittedAt" DESC;
```

### Retry recovery for an individual `ABANDONED` row

Delivery is **at least once** (never exactly-once). Resend de-duplicates retries with `Idempotency-Key: enquiry-<id>`, whereas SMTP has no provider-level idempotency key and may send a duplicate alert if a post-send DB update fails or a lease expires.

If a specific enquiry reaches `ABANDONED` (after `EMAIL_MAX_ATTEMPTS` failures), fix the underlying provider/DNS issue first, then recover **one row at a time** (until the Phase 2 admin "resend" action is added):

1. **Inspect the specific enquiry** by `referenceNumber` (or `id`) to confirm its current state and failure reason:

```sql
SELECT "id", "referenceNumber", "notificationStatus", "notificationAttempts", "notificationLastError", "notificationLastAttemptAt"
FROM "Enquiry"
WHERE "referenceNumber" = 'SB-ENQ-001001';
```

2. **Re-queue only that individual row** (transitioning `ABANDONED` -> `PENDING`, resetting `notificationAttempts` to `0`, clearing any lease, and scheduling `notificationNextAttemptAt` for immediate pickup by the next `/api/internal/notifications/dispatch` run). Always scope the `WHERE` clause to both the specific `referenceNumber` (or `id`) and `"notificationStatus" = 'ABANDONED'`:

```sql
UPDATE "Enquiry"
SET "notificationStatus" = 'PENDING',
    "notificationAttempts" = 0,
    "notificationNextAttemptAt" = now(),
    "notificationLockedUntil" = NULL,
    "updatedAt" = now()
WHERE "referenceNumber" = 'SB-ENQ-001001'
  AND "notificationStatus" = 'ABANDONED';
```

3. **Verify the update and delivery** by checking the row immediately (`notificationStatus = 'PENDING'`, `notificationAttempts = 0`) and again after the next dispatch job run (`notificationStatus = 'SENT'`, `notificationSentAt` populated):

```sql
SELECT "referenceNumber", "notificationStatus", "notificationAttempts", "notificationNextAttemptAt", "notificationSentAt"
FROM "Enquiry"
WHERE "referenceNumber" = 'SB-ENQ-001001';
```

## 6. Email provider setup

Until a provider is configured (`EMAIL_PROVIDER=none`) enquiries are saved and their notification stays `PENDING`. Once you configure a provider, the retry job delivers the backlog.

### Option A – Resend (HTTP API)

1. Create an account at resend.com and add your sending domain (for example `yourdomain.com`).
2. Add the DNS records Resend shows (SPF, DKIM, and optionally DMARC) at your domain registrar and wait until the domain shows **Verified**.
3. Create an API key with sending permission.
4. Set:
   ```
   EMAIL_PROVIDER=resend
   RESEND_API_KEY=re_...
   EMAIL_FROM="Salem Bouncers <enquiries@yourdomain.com>"
   BUSINESS_NOTIFICATION_EMAILS=owner@yourbusiness.com
   ```
Without a verified domain Resend only allows limited test sending, so real delivery is **not ready** until the domain is verified.

### Option B – SMTP

Use any provider that gives SMTP credentials (Zoho Mail, Brevo, Amazon SES SMTP, Google Workspace with an app password, ...):

```
EMAIL_PROVIDER=smtp
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false      # true for port 465
SMTP_USER=...
SMTP_PASSWORD=...
EMAIL_FROM="Salem Bouncers <enquiries@yourdomain.com>"
BUSINESS_NOTIFICATION_EMAILS=owner@yourbusiness.com
```

The sender address must be one your SMTP account is allowed to send as; set up SPF/DKIM for your domain so alerts do not land in spam. When `SMTP_SECURE=false`, TLS (`STARTTLS`) is required for authenticated SMTP and in production (certificate verification is always enforced, `TLSv1.2+`); unauthenticated local SMTP testing without TLS is allowed in non-production.

### Verify delivery

After configuring, submit a test enquiry from the live site. Check the inbox (and spam). Confirm in the database that `notificationStatus` is `SENT`.

## 7. Post-deployment checklist

- [ ] `GET /api/health` (readiness) and `GET /api/health/live` (liveness) return `ok`. Use `/api/health/live` for container restart probes so transient DB blips do not restart the app.
- [ ] A test enquiry returns a reference number and appears in the database.
- [ ] The business inbox receives the alert; Reply-To is the customer's email when one was provided.
- [ ] Submitting more than the limit (default 5 in 10 minutes) from one device returns 429.
- [ ] Retry job runs on schedule (call it manually once and read the JSON result).
- [ ] The Call Us card dials the right number; Email Us opens a mail draft.
- [ ] No `.env` file is in version control.

## 8. Decisions still needed from you

1. **Hosting provider** and **PostgreSQL provider** (affects `DATABASE_URL`/`DIRECT_URL` format and the client-IP header).
2. **Email provider and sending domain** (Resend or SMTP) and the DNS access to verify it.
3. **Recipient inbox(es)** for `BUSINESS_NOTIFICATION_EMAILS` and the sender address for `EMAIL_FROM`.
4. **Business phone number** for `NEXT_PUBLIC_BUSINESS_PHONE`. The current value in `src/data/mock.ts` is a placeholder (`+91 00000 00000`), so the Call Us card shows "Phone number coming soon" and is not a link until you set a real number. The Email Us card still uses `CONTACT.email` from `src/data/mock.ts`; confirm that address is correct.
5. **Consent wording and privacy policy.** The checkbox text is in `src/lib/enquiry-constants.ts` (`CONSENT_TEXT`). No privacy-policy page exists yet, so no link is shown. Change the text with legal advice if needed and bump `CONSENT_VERSION`.
6. **Data retention.** Decide how long enquiries are kept and who may delete them (not implemented in Phase 1).
7. **Rate-limit numbers** (defaults are conservative: 5 per 10 minutes and 20 per day per IP, 3 per hour per phone number).
8. **Mobile-only rule.** The server rejects landline, toll-free and premium numbers. If customers may use landlines, relax `REJECTED_TYPES` in `src/server/lib/phone.ts`.
9. **Email timezone.** Alerts show India time (IST). Change in `enquiry-notification.ts` if needed.
