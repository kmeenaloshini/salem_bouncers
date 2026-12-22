import { z } from "zod";
import { addCalendarDays, buildIstDate } from "@/lib/booking-interval";
import { validationError } from "@/server/lib/errors";
import { zodIssuesToFieldErrors } from "@/server/modules/enquiries/enquiry.schema";
import type { DashboardDatePreset } from "@/types/booking-api";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const dashboardQuerySchema = z
  .object({
    preset: z.enum(["today", "7d", "30d", "month", "custom", "all"]).default("30d"),
    from: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v === "" ? undefined : v))
      .refine((v) => v === undefined || ISO_DATE_RE.test(v), {
        message: "From date must be YYYY-MM-DD.",
      }),
    to: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v === "" ? undefined : v))
      .refine((v) => v === undefined || ISO_DATE_RE.test(v), {
        message: "To date must be YYYY-MM-DD.",
      }),
  })
  .superRefine((val, ctx) => {
    if (val.preset === "custom") {
      if (!val.from || !val.to) {
        ctx.addIssue({
          code: "custom",
          path: ["from"],
          message: "Both from and to dates are required for a custom range.",
        });
        return;
      }
      if (val.to < val.from) {
        ctx.addIssue({
          code: "custom",
          path: ["to"],
          message: "End date cannot be earlier than start date.",
        });
      }
    }
  });

export interface ResolvedDashboardPeriod {
  preset: DashboardDatePreset;
  from: string | null;
  to: string | null;
  createdStartAt: Date | null;
  createdEndAt: Date | null;
  eventStartDate: Date | null;
  eventEndDate: Date | null;
  todayIstStr: string;
  todayIstDate: Date;
}

export function getIstTodayDateString(now: Date = new Date()): string {
  // Format YYYY-MM-DD in Asia/Kolkata
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function resolveDashboardPeriod(
  searchParams: URLSearchParams,
  now: Date = new Date(),
): ResolvedDashboardPeriod {
  const parsed = dashboardQuerySchema.safeParse({
    preset: searchParams.get("preset") ?? undefined,
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
  });
  if (!parsed.success) throw validationError(zodIssuesToFieldErrors(parsed.error));

  const todayIstStr = getIstTodayDateString(now);
  const todayIstDate = new Date(`${todayIstStr}T00:00:00.000Z`);
  const { preset } = parsed.data;

  if (preset === "all") {
    return {
      preset,
      from: null,
      to: null,
      createdStartAt: null,
      createdEndAt: null,
      eventStartDate: null,
      eventEndDate: null,
      todayIstStr,
      todayIstDate,
    };
  }

  let fromStr: string;
  let toStr: string;

  if (preset === "today") {
    fromStr = todayIstStr;
    toStr = todayIstStr;
  } else if (preset === "7d") {
    fromStr = addCalendarDays(todayIstStr, -6);
    toStr = todayIstStr;
  } else if (preset === "30d") {
    fromStr = addCalendarDays(todayIstStr, -29);
    toStr = todayIstStr;
  } else if (preset === "month") {
    fromStr = `${todayIstStr.slice(0, 7)}-01`;
    toStr = todayIstStr;
  } else {
    fromStr = parsed.data.from!;
    toStr = parsed.data.to!;
  }

  return {
    preset,
    from: fromStr,
    to: toStr,
    createdStartAt: buildIstDate(fromStr, 0, 0, 0),
    createdEndAt: buildIstDate(addCalendarDays(toStr, 1), 0, 0, 0),
    eventStartDate: new Date(`${fromStr}T00:00:00.000Z`),
    eventEndDate: new Date(`${toStr}T00:00:00.000Z`),
    todayIstStr,
    todayIstDate,
  };
}
