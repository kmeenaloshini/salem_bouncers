import { notFound } from "@/server/lib/errors";
import type { Logger } from "@/server/lib/logger";
import type {
  AdminBookingAssignmentItem,
  AdminBookingDetail,
  AdminBookingQuotationSnapshot,
  AdminCustomerDetail,
  AdminCustomerListData,
} from "@/types/booking-api";
import { encodeCustomerId, type AdminCustomerListQuery } from "./customer.admin.schema";
import { customerRepository } from "./customer.repository";

export const customerAdminService = {
  async listCustomers(query: AdminCustomerListQuery, log: Logger): Promise<AdminCustomerListData> {
    const { rows, total } = await customerRepository.listForAdmin(query);
    const totalPages = Math.max(1, Math.ceil(total / query.pageSize));

    log.info("admin customers listed", {
      page: query.page,
      pageSize: query.pageSize,
      hasSearch: Boolean(query.q),
      statusFilter: query.status ?? "ALL",
      returned: rows.length,
      total,
    });

    return {
      items: rows.map((row) => ({
        id: encodeCustomerId(row.normalizedPhone),
        fullName: row.fullName,
        normalizedPhone: row.normalizedPhone,
        email: row.email || null,
        totalBookings: Number(row.totalBookings),
        totalEnquiries: Number(row.totalEnquiries),
        mostRecentBookingAt: row.mostRecentBookingAt?.toISOString() ?? null,
        mostRecentEnquiryAt: row.mostRecentEnquiryAt?.toISOString() ?? null,
        latestBookingStatus: row.latestBookingStatus,
        latestActivityAt: row.latestActivityAt.toISOString(),
        hasSharedEmailConflict: Boolean(row.hasSharedEmailConflict),
      })),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages,
      },
    };
  },

  async getCustomer(normalizedPhone: string, log: Logger): Promise<AdminCustomerDetail> {
    const data = await customerRepository.findByPhoneForAdmin(normalizedPhone);
    if (!data) throw notFound("Customer not found.");

    const latestBooking = data.bookings[0];
    const latestEnquiry = data.enquiries[0];
    const latestIsBooking =
      latestBooking &&
      (!latestEnquiry || latestBooking.submittedAt >= latestEnquiry.submittedAt);

    const fullName = latestIsBooking
      ? latestBooking.fullName
      : (latestEnquiry?.fullName ?? latestBooking?.fullName ?? "Customer");

    const allEmails = [
      ...new Set(
        [
          ...(latestIsBooking ? [latestBooking?.email, latestEnquiry?.email] : [latestEnquiry?.email, latestBooking?.email]),
          ...data.bookings.map((b) => b.email),
          ...data.enquiries.map((e) => e.email),
        ].filter((e): e is string => Boolean(e && e.trim())),
      ),
    ];

    const primaryEmail = allEmails[0] ?? null;
    const alternateEmails = allEmails.slice(1);

    const assignmentsByBookingId: Record<string, AdminBookingAssignmentItem[]> = {};
    const bookings: AdminBookingDetail[] = data.bookings.map((row) => {
      assignmentsByBookingId[row.id] = row.assignments.map((a) => ({
        id: a.id,
        bookingId: a.bookingId,
        staffProfileId: a.staffProfileId,
        staffName: a.staffProfile.displayName,
        staffCode: a.staffProfile.code,
        staffPhotoUrl: a.staffProfile.photoUrl,
        staffSpecialization: a.staffProfile.specialization,
        status: a.status,
        eventStartAt: a.eventStartAt?.toISOString() ?? null,
        eventEndAt: a.eventEndAt?.toISOString() ?? null,
        assignedBy: a.assignedBy,
        notes: a.notes,
        assignedAt: a.assignedAt.toISOString(),
        replacedByAssignmentId: a.replacedByAssignmentId,
        replacedAt: a.replacedAt?.toISOString() ?? null,
        replacementReason: a.replacementReason,
        replacedBy: a.replacedBy,
      }));

      return {
        id: row.id,
        referenceNumber: row.referenceNumber,
        bookingModel: row.bookingModel,
        status: row.status,
        statusUpdatedAt: row.statusUpdatedAt.toISOString(),
        submittedAt: row.submittedAt.toISOString(),
        fullName: row.fullName,
        countryIso: row.countryIso,
        countryCallingCode: row.countryCallingCode,
        mobileNumber: row.mobileNumber,
        normalizedPhone: row.normalizedPhone,
        email: row.email,
        eventType: row.eventType,
        eventDate: row.eventDate.toISOString().slice(0, 10),
        endDate: row.endDate ? row.endDate.toISOString().slice(0, 10) : null,
        startTime: row.startTime,
        durationLabel: row.durationLabel,
        venue: row.venue,
        staffCount: row.staffCount,
        notes: row.notes,
        quotedAmountInr: row.quotedAmountInr,
        quotationNotes: row.quotationNotes,
        quotationSnapshot: (row.quotationSnapshot as AdminBookingQuotationSnapshot | null) ?? null,
        notificationStatus: row.notificationStatus,
        notificationAttempts: row.notificationAttempts,
        notificationLastAttemptAt: row.notificationLastAttemptAt?.toISOString() ?? null,
        notificationNextAttemptAt: row.notificationNextAttemptAt?.toISOString() ?? null,
        notificationSentAt: row.notificationSentAt?.toISOString() ?? null,
        notificationLastError: row.notificationLastError,
        services: row.services,
        staffSelections: row.staffSelections,
        packageSelections: row.packageSelections,
        statusHistory: row.statusHistory.map((h) => ({
          id: h.id,
          fromStatus: h.fromStatus,
          toStatus: h.toStatus,
          note: h.note,
          changedBy: h.changedBy,
          createdAt: h.createdAt.toISOString(),
        })),
      };
    });

    const matchingRuleNote =
      data.sharedEmailPhonesCount > 0
        ? `Matched strictly by normalized phone (${normalizedPhone}). ${data.sharedEmailPhonesCount} other phone number(s) also used the same email and were intentionally kept separate.`
        : `Matched deterministically by normalized phone (${normalizedPhone}).`;

    log.info("admin customer viewed", {
      bookings: bookings.length,
      enquiries: data.enquiries.length,
      sharedEmailPhonesCount: data.sharedEmailPhonesCount,
    });

    return {
      id: encodeCustomerId(normalizedPhone),
      fullName,
      normalizedPhone,
      primaryEmail,
      alternateEmails,
      matchingRuleNote,
      sharedEmailPhonesCount: data.sharedEmailPhonesCount,
      totalBookings: bookings.length,
      totalEnquiries: data.enquiries.length,
      bookings,
      enquiries: data.enquiries.map((e) => ({
        id: e.id,
        referenceNumber: e.referenceNumber,
        fullName: e.fullName,
        normalizedPhone: e.normalizedPhone,
        email: e.email,
        message: e.message,
        status: e.status,
        submittedAt: e.submittedAt.toISOString(),
        statusUpdatedAt: e.statusUpdatedAt.toISOString(),
      })),
      assignmentsByBookingId,
    };
  },
};
