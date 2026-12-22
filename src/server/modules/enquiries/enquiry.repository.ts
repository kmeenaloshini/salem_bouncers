import { type EnquiryStatus, type Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { DuplicateIdempotencyKeyError } from "./enquiry.errors";

/**
 * Data-access layer for enquiries. Nothing outside this file (and the notification repository)
 * should talk to the Enquiry table directly, so the future admin module can add queries here
 * (list / filter / update status) without touching the public submission flow.
 */

export interface NewEnquiryRecord {
  fullName: string;
  countryIso: string;
  countryCallingCode: string;
  mobileNumber: string;
  normalizedPhone: string;
  email: string | null;
  message: string | null;
  consentVersion: string;
  idempotencyKey: string;
  requestFingerprint: string;
  ipHash: string | null;
  userAgent: string | null;
}

export interface EnquiryReceipt {
  id: string;
  referenceNumber: string;
  submittedAt: Date;
}

export interface ExistingEnquiryByKey extends EnquiryReceipt {
  requestFingerprint: string;
}

const RECEIPT_SELECT = { id: true, referenceNumber: true, submittedAt: true } as const;

const ADMIN_SUMMARY_SELECT = {
  id: true,
  referenceNumber: true,
  fullName: true,
  normalizedPhone: true,
  email: true,
  status: true,
  submittedAt: true,
  statusUpdatedAt: true,
} as const;

const ADMIN_DETAIL_SELECT = {
  ...ADMIN_SUMMARY_SELECT,
  countryIso: true,
  countryCallingCode: true,
  mobileNumber: true,
  message: true,
  consentGiven: true,
  consentGivenAt: true,
  consentVersion: true,
  notificationStatus: true,
} as const;

export interface AdminEnquirySummaryRow {
  id: string;
  referenceNumber: string;
  fullName: string;
  normalizedPhone: string;
  email: string | null;
  status: EnquiryStatus;
  submittedAt: Date;
  statusUpdatedAt: Date;
}

export interface AdminEnquiryDetailRow extends AdminEnquirySummaryRow {
  countryIso: string;
  countryCallingCode: string;
  mobileNumber: string;
  message: string | null;
  consentGiven: boolean;
  consentGivenAt: Date;
  consentVersion: string;
  notificationStatus: string;
}

export interface AdminEnquiryListResult {
  items: AdminEnquirySummaryRow[];
  filteredTotal: number;
  totalCount: number;
  pendingCount: number;
}

/** Reference format: SB-ENQ-001001 (the number grows past 6 digits automatically). */
export function formatReferenceNumber(sequenceValue: string): string {
  return `SB-ENQ-${sequenceValue.padStart(6, "0")}`;
}

function isIdempotencyKeyViolation(error: unknown): boolean {
  if (!(error instanceof Error) || error.name !== "PrismaClientKnownRequestError") return false;
  const { code, meta } = error as Error & { code?: string; meta?: { target?: unknown } };
  return code === "P2002" && JSON.stringify(meta?.target ?? "").includes("idempotencyKey");
}

export const enquiryRepository = {
  async findByIdempotencyKey(idempotencyKey: string): Promise<ExistingEnquiryByKey | null> {
    return prisma.enquiry.findUnique({
      where: { idempotencyKey },
      select: { ...RECEIPT_SELECT, requestFingerprint: true },
    });
  },

  /**
   * Creates the enquiry with a reference number taken from a PostgreSQL sequence.
   * nextval() is atomic across connections, so concurrent submissions never share a number
   * (unlike "count rows + 1"). A rolled-back insert may leave a gap, which is harmless.
   */
  async create(record: NewEnquiryRecord): Promise<EnquiryReceipt> {
    const rows = await prisma.$queryRaw<{ n: string }[]>`SELECT nextval('enquiry_reference_seq')::text AS n`;
    const referenceNumber = formatReferenceNumber(rows[0].n);
    const now = new Date();

    try {
      return await prisma.enquiry.create({
        data: {
          referenceNumber,
          fullName: record.fullName,
          countryIso: record.countryIso,
          countryCallingCode: record.countryCallingCode,
          mobileNumber: record.mobileNumber,
          normalizedPhone: record.normalizedPhone,
          email: record.email,
          message: record.message,
          consentGiven: true,
          consentGivenAt: now,
          consentVersion: record.consentVersion,
          idempotencyKey: record.idempotencyKey,
          requestFingerprint: record.requestFingerprint,
          ipHash: record.ipHash,
          userAgent: record.userAgent,
        },
        select: RECEIPT_SELECT,
      });
    } catch (error) {
      if (isIdempotencyKeyViolation(error)) throw new DuplicateIdempotencyKeyError();
      throw error;
    }
  },

  async ping(): Promise<void> {
    await prisma.$queryRaw`SELECT 1`;
  },

  async listForAdmin(params: {
    q?: string;
    status?: EnquiryStatus;
    page: number;
    pageSize: number;
  }): Promise<AdminEnquiryListResult> {
    const where: Prisma.EnquiryWhereInput = {};
    if (params.status) {
      where.status = params.status;
    }
    if (params.q) {
      where.OR = [
        { referenceNumber: { contains: params.q, mode: "insensitive" } },
        { fullName: { contains: params.q, mode: "insensitive" } },
        { normalizedPhone: { contains: params.q, mode: "insensitive" } },
        { mobileNumber: { contains: params.q, mode: "insensitive" } },
        { email: { contains: params.q, mode: "insensitive" } },
      ];
    }

    const skip = (params.page - 1) * params.pageSize;
    const [items, filteredTotal, totalCount, pendingCount] = await prisma.$transaction([
      prisma.enquiry.findMany({
        where,
        select: ADMIN_SUMMARY_SELECT,
        orderBy: { submittedAt: "desc" },
        skip,
        take: params.pageSize,
      }),
      prisma.enquiry.count({ where }),
      prisma.enquiry.count(),
      prisma.enquiry.count({ where: { status: "NEW" } }),
    ]);

    return { items, filteredTotal, totalCount, pendingCount };
  },

  async findByIdForAdmin(id: string): Promise<AdminEnquiryDetailRow | null> {
    return prisma.enquiry.findUnique({
      where: { id },
      select: ADMIN_DETAIL_SELECT,
    });
  },

  async updateStatusForAdmin(id: string, status: EnquiryStatus): Promise<AdminEnquiryDetailRow | null> {
    try {
      return await prisma.enquiry.update({
        where: { id },
        data: { status, statusUpdatedAt: new Date() },
        select: ADMIN_DETAIL_SELECT,
      });
    } catch (error) {
      if (
        error instanceof Error &&
        error.name === "PrismaClientKnownRequestError" &&
        (error as Error & { code?: unknown }).code === "P2025"
      ) {
        return null;
      }
      throw error;
    }
  },
};
