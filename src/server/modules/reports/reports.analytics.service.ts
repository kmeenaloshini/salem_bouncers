import type { Logger } from "@/server/lib/logger";
import type { ReportsAnalyticsResult } from "@/types/reports-api";
import { reportsAnalyticsRepository } from "./reports.analytics.repository";
import type { ResolvedAnalyticsQuery } from "./reports.analytics.schema";

export const reportsAnalyticsService = {
  async getAnalytics(query: ResolvedAnalyticsQuery, log: Logger): Promise<ReportsAnalyticsResult> {
    const startedAt = Date.now();
    const result = await reportsAnalyticsRepository.getAnalytics(query);
    log.info("admin reports analytics generated", {
      from: query.filters.from,
      to: query.filters.to,
      granularity: query.filters.granularity,
      dateBasis: query.filters.dateBasis,
      staffFiltered: query.filters.staffId !== null,
      bookingStatus: query.filters.bookingStatus,
      paymentStatus: query.filters.paymentStatus,
      paymentMethod: query.filters.paymentMethod,
      durationMs: Date.now() - startedAt,
    });
    return result;
  },
};
