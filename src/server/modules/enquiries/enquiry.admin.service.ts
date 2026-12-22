import type { EnquiryStatusValue } from "@/lib/enquiry-constants";
import type { AdminEnquiryDetail, AdminEnquiryListData, AdminEnquirySummary } from "@/types/enquiry-api";
import type { AdminIdentity } from "@/server/auth/admin-guard";
import { notFound } from "@/server/lib/errors";
import type { Logger } from "@/server/lib/logger";
import type { AdminEnquiryListQuery } from "./enquiry.admin.schema";
import {
  enquiryRepository,
  type AdminEnquiryDetailRow,
  type AdminEnquirySummaryRow,
} from "./enquiry.repository";

function toSummary(row: AdminEnquirySummaryRow): AdminEnquirySummary {
  return {
    id: row.id,
    referenceNumber: row.referenceNumber,
    fullName: row.fullName,
    normalizedPhone: row.normalizedPhone,
    email: row.email,
    status: row.status,
    submittedAt: row.submittedAt.toISOString(),
    statusUpdatedAt: row.statusUpdatedAt.toISOString(),
  };
}

function toDetail(row: AdminEnquiryDetailRow): AdminEnquiryDetail {
  return {
    ...toSummary(row),
    countryIso: row.countryIso,
    countryCallingCode: row.countryCallingCode,
    mobileNumber: row.mobileNumber,
    message: row.message,
    consentGiven: row.consentGiven,
    consentGivenAt: row.consentGivenAt.toISOString(),
    consentVersion: row.consentVersion,
    notificationStatus: row.notificationStatus,
  };
}

export const enquiryAdminService = {
  async listEnquiries(query: AdminEnquiryListQuery, log: Logger): Promise<AdminEnquiryListData> {
    const result = await enquiryRepository.listForAdmin(query);
    const totalPages = Math.max(1, Math.ceil(result.filteredTotal / query.pageSize));

    log.info("admin enquiries listed", {
      page: query.page,
      pageSize: query.pageSize,
      statusFilter: query.status ?? "ALL",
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
      },
    };
  },

  async getEnquiry(id: string, log: Logger): Promise<AdminEnquiryDetail> {
    const row = await enquiryRepository.findByIdForAdmin(id);
    if (!row) throw notFound("Enquiry not found.");

    log.info("admin enquiry viewed", {
      enquiryId: row.id,
      referenceNumber: row.referenceNumber,
      status: row.status,
    });

    return toDetail(row);
  },

  async updateEnquiryStatus(
    id: string,
    status: EnquiryStatusValue,
    admin: AdminIdentity,
    log: Logger,
  ): Promise<AdminEnquiryDetail> {
    const updated = await enquiryRepository.updateStatusForAdmin(id, status);
    if (!updated) throw notFound("Enquiry not found.");

    log.info("admin enquiry status updated", {
      enquiryId: updated.id,
      referenceNumber: updated.referenceNumber,
      status: updated.status,
      adminId: admin.adminId,
    });

    return toDetail(updated);
  },
};
