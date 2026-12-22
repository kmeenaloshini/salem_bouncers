import type { Logger } from "@/server/lib/logger";
import type { AdminDashboardData } from "@/types/booking-api";
import type { ResolvedDashboardPeriod } from "./dashboard.admin.schema";
import { dashboardRepository } from "./dashboard.repository";

export const dashboardAdminService = {
  async getDashboard(period: ResolvedDashboardPeriod, log: Logger): Promise<AdminDashboardData> {
    const data = await dashboardRepository.getDashboardMetrics(period);
    log.info("admin dashboard loaded", {
      preset: period.preset,
      bookingsCreated: data.bookingsCreatedInPeriod.total,
      eventsScheduled: data.eventsScheduledInPeriod.total,
    });
    return data;
  },
};
