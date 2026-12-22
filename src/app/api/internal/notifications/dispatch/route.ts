import { getEnv } from "@/server/config/env";
import { safeEqual } from "@/server/lib/crypto";
import { notConfigured, unauthorized } from "@/server/lib/errors";
import { jsonSuccess, withApiHandler } from "@/server/lib/http";
import { dispatchDueBookingNotifications } from "@/server/notifications/booking-notification.service";
import { dispatchDueNotifications } from "@/server/notifications/notification.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Internal retry job. Call it on a schedule (every 5 minutes is a good default) from ANY
 * scheduler: your host's cron, a VPS crontab, GitHub Actions, cron-job.org, ...
 *
 *   Authorization: Bearer <CRON_SECRET>
 *
 * GET and POST are both accepted because some schedulers can only send GET.
 * Safe to run concurrently and safe to run more often than needed.
 */
const handler = withApiHandler("internal.notifications.dispatch", async (request, { requestId, log }) => {
  const secret = getEnv().CRON_SECRET;
  if (!secret) throw notConfigured("CRON_SECRET is not set; the retry endpoint is disabled");

  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  if (!token || !safeEqual(token, secret)) {
    log.warn("retry endpoint called with missing or wrong credentials");
    throw unauthorized();
  }

  const summary = await dispatchDueNotifications({ log, timeBudgetMs: 30_000 });
  const bookings = await dispatchDueBookingNotifications({ log, timeBudgetMs: 15_000 });
  return jsonSuccess({ ...summary, bookings }, requestId);
});

export const GET = handler;
export const POST = handler;
