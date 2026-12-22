import type { BookingStatusValue } from "@/lib/booking-constants";
import {
  formatAdminDisplayName,
  loadAdminNamesMap,
  type AdminIdentity,
} from "@/server/auth/admin-guard";
import { notFound } from "@/server/lib/errors";
import type { Logger } from "@/server/lib/logger";
import { dispatchBookingNotification } from "@/server/notifications/booking-notification.service";
import type {
  AdminBookingDetail,
  AdminBookingListData,
  AdminBookingQuotationSnapshot,
  AdminBookingSummary,
  BookingCatalogData,
} from "@/types/booking-api";
import type { AdminBookingListQuery, AdminBookingQuotationInput } from "./booking.admin.schema";
import { bookingRepository } from "./booking.repository";

type RepoSummaryRow = Awaited<ReturnType<typeof bookingRepository.listForAdmin>>["items"][number];
type RepoDetailRow = NonNullable<Awaited<ReturnType<typeof bookingRepository.findByIdForAdmin>>>;

function toSummary(row: RepoSummaryRow): AdminBookingSummary {
  return {
    id: row.id,
    referenceNumber: row.referenceNumber,
    bookingModel: row.bookingModel,
    status: row.status,
    statusUpdatedAt: row.statusUpdatedAt.toISOString(),
    submittedAt: row.submittedAt.toISOString(),
    fullName: row.fullName,
    normalizedPhone: row.normalizedPhone,
    email: row.email,
    eventType: row.eventType,
    eventDate: row.eventDate.toISOString().slice(0, 10),
    endDate: row.endDate ? row.endDate.toISOString().slice(0, 10) : null,
    venue: row.venue,
    staffCount: row.staffCount,
    quotedAmountInr: row.quotedAmountInr,
    notificationStatus: row.notificationStatus,
    notificationAttempts: row.notificationAttempts,
  };
}

async function toDetail(row: RepoDetailRow): Promise<AdminBookingDetail> {
  const adminNamesById = await loadAdminNamesMap(row.statusHistory.map((h) => h.changedBy));
  const includedStaffById = new Map<
    string,
    { id: string; code: string; displayName: string; serviceCategory: string }
  >();
  for (const sel of row.packageSelections) {
    for (const link of sel.package?.includedStaff ?? []) {
      const st = link.staffProfile;
      if (st && !includedStaffById.has(st.id)) {
        includedStaffById.set(st.id, st);
      }
    }
  }

  return {
    ...toSummary(row),
    countryIso: row.countryIso,
    countryCallingCode: row.countryCallingCode,
    mobileNumber: row.mobileNumber,
    startTime: row.startTime,
    durationLabel: row.durationLabel,
    notes: row.notes,
    quotationNotes: row.quotationNotes,
    quotationSnapshot: (row.quotationSnapshot as AdminBookingQuotationSnapshot | null) ?? null,
    notificationLastAttemptAt: row.notificationLastAttemptAt?.toISOString() ?? null,
    notificationNextAttemptAt: row.notificationNextAttemptAt?.toISOString() ?? null,
    notificationSentAt: row.notificationSentAt?.toISOString() ?? null,
    notificationLastError: row.notificationLastError,
    services: row.services,
    staffSelections: row.staffSelections,
    packageSelections: row.packageSelections.map((p) => ({
      id: p.id,
      packageNameSnapshot: p.packageNameSnapshot,
      quantity: p.quantity,
      unitPriceInrSnapshot: p.unitPriceInrSnapshot,
    })),
    packageIncludedStaff: [...includedStaffById.values()],
    statusHistory: row.statusHistory.map((h) => ({
      id: h.id,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      note: h.note,
      changedBy: formatAdminDisplayName(h.changedBy, adminNamesById, "Admin"),
      createdAt: h.createdAt.toISOString(),
    })),
  };
}

export const bookingAdminService = {
  async listBookings(query: AdminBookingListQuery, log: Logger): Promise<AdminBookingListData> {
    const result = await bookingRepository.listForAdmin(query);
    const totalPages = Math.max(1, Math.ceil(result.filteredTotal / query.pageSize));

    log.info("admin bookings listed", {
      page: query.page,
      pageSize: query.pageSize,
      statusFilter: query.status ?? "ALL",
      modelFilter: query.bookingModel ?? "ALL",
      notificationFilter: query.notificationStatus ?? "ALL",
      hasSearch: Boolean(query.q),
      returned: result.items.length,
      filteredTotal: result.filteredTotal,
    });

    return {
      items: result.items.map(toSummary),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total: result.filteredTotal,
        totalPages,
      },
      counts: {
        total: result.totalCount,
        pending: result.pendingCount,
        notificationAttention: result.notificationAttentionCount,
      },
    };
  },

  async getBooking(id: string, log: Logger): Promise<AdminBookingDetail> {
    const row = await bookingRepository.findByIdForAdmin(id);
    if (!row) throw notFound("Booking not found.");

    log.info("admin booking viewed", {
      bookingId: row.id,
      referenceNumber: row.referenceNumber,
      status: row.status,
    });
    return toDetail(row);
  },

  async updateBookingStatus(
    id: string,
    toStatus: BookingStatusValue,
    note: string | undefined,
    admin: AdminIdentity,
    log: Logger,
  ): Promise<AdminBookingDetail> {
    const updated = await bookingRepository.updateStatusForAdmin({
      id,
      toStatus,
      note,
      changedBy: admin.adminId,
    });
    if (!updated) throw notFound("Booking not found.");

    log.info("admin booking status updated", {
      bookingId: updated.id,
      referenceNumber: updated.referenceNumber,
      status: updated.status,
      adminId: admin.adminId,
    });
    return toDetail(updated);
  },

  async listActivePackages(log: Logger): Promise<BookingCatalogData["packages"]> {
    const packages = await bookingRepository.listActivePackagesForAdmin();
    log.info("admin booking packages listed", { count: packages.length });
    return packages;
  },

  async updateBookingQuotation(
    id: string,
    input: AdminBookingQuotationInput,
    admin: AdminIdentity,
    log: Logger,
  ): Promise<AdminBookingDetail> {
    const updated = await bookingRepository.updateQuotationForAdmin({
      id,
      input,
    });
    if (!updated) throw notFound("Booking not found.");

    log.info("admin booking quotation updated", {
      bookingId: updated.id,
      referenceNumber: updated.referenceNumber,
      status: updated.status,
      quotedAmountInr: updated.quotedAmountInr,
      adminId: admin.adminId,
    });
    return toDetail(updated);
  },

  async resendBookingNotification(
    id: string,
    admin: AdminIdentity,
    log: Logger,
  ): Promise<AdminBookingDetail> {
    const queued = await bookingRepository.resendNotificationForAdmin({ id });
    if (!queued) throw notFound("Booking not found.");

    await dispatchBookingNotification(id, log);
    const refreshed = await bookingRepository.findByIdForAdmin(id);
    if (!refreshed) throw notFound("Booking not found.");

    log.info("admin booking notification resend triggered", {
      bookingId: refreshed.id,
      referenceNumber: refreshed.referenceNumber,
      notificationStatus: refreshed.notificationStatus,
      adminId: admin.adminId,
    });
    return toDetail(refreshed);
  },
};
