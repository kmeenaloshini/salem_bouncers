import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError, forbidden } from "@/server/lib/errors";
import {
  computeCommissionInr,
  parseAdminReportQuery,
  parseCreateReceipt,
  parseReversalInput,
} from "@/server/modules/finance/finance.admin.schema";
import { formatReportCsv } from "@/server/modules/finance/reports.repository";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  assertAllowedOrigin: vi.fn(),
  getOverview: vi.fn(),
  establishReceivable: vi.fn(),
  recordReceipt: vi.fn(),
  reverseReceipt: vi.fn(),
  createStaffObligation: vi.fn(),
  recordStaffPayment: vi.fn(),
  reverseStaffPayment: vi.fn(),
  createCommissionSetting: vi.fn(),
  createCommissionRecord: vi.fn(),
  reverseCommissionRecord: vi.fn(),
  recordCommissionPayment: vi.fn(),
  reverseCommissionPayment: vi.fn(),
  getReport: vi.fn(),
}));

vi.mock("@/server/auth/admin-guard", () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock("@/server/lib/request-guards", () => ({
  assertAllowedOrigin: mocks.assertAllowedOrigin,
}));

vi.mock("@/server/modules/finance/finance.admin.service", () => ({
  financeAdminService: {
    getOverview: mocks.getOverview,
    establishReceivable: mocks.establishReceivable,
    recordReceipt: mocks.recordReceipt,
    reverseReceipt: mocks.reverseReceipt,
    createStaffObligation: mocks.createStaffObligation,
    recordStaffPayment: mocks.recordStaffPayment,
    reverseStaffPayment: mocks.reverseStaffPayment,
    createCommissionSetting: mocks.createCommissionSetting,
    createCommissionRecord: mocks.createCommissionRecord,
    reverseCommissionRecord: mocks.reverseCommissionRecord,
    recordCommissionPayment: mocks.recordCommissionPayment,
    reverseCommissionPayment: mocks.reverseCommissionPayment,
    getReport: mocks.getReport,
  },
}));

import { GET as financeOverviewRoute } from "@/app/api/admin/finance/route";
import { POST as establishObligationRoute } from "@/app/api/admin/finance/bookings/[id]/obligation/route";
import { POST as recordReceiptRoute } from "@/app/api/admin/finance/bookings/[id]/receipts/route";
import { POST as reverseReceiptRoute } from "@/app/api/admin/finance/receipts/[id]/reverse/route";
import { POST as createStaffObligationRoute } from "@/app/api/admin/finance/staff/obligations/route";
import { POST as recordStaffPaymentRoute } from "@/app/api/admin/finance/staff/payments/route";
import { POST as reverseStaffPaymentRoute } from "@/app/api/admin/finance/staff/payments/[id]/reverse/route";
import { POST as commissionSettingRoute } from "@/app/api/admin/finance/commissions/settings/route";
import { POST as commissionRecordRoute } from "@/app/api/admin/finance/commissions/records/route";
import { POST as reverseCommissionRecordRoute } from "@/app/api/admin/finance/commissions/records/[id]/reverse/route";
import { POST as commissionPaymentRoute } from "@/app/api/admin/finance/commissions/payments/route";
import { POST as reverseCommissionPaymentRoute } from "@/app/api/admin/finance/commissions/payments/[id]/reverse/route";
import { GET as reportsRoute } from "@/app/api/admin/reports/route";

const SAMPLE_ID = "550e8400-e29b-41d4-a716-446655440000";

describe("Stage 5 finance calculations, schemas & CSV safety", () => {
  it("computes commission using integer basis points rounded to nearest INR", () => {
    expect(computeCommissionInr(4500, 15)).toBe(675);
    expect(computeCommissionInr(10001, 12.5)).toBe(1250); // 10001 * 1250 / 10000 = 1250.125 -> 1250
    expect(computeCommissionInr(1000, 0.5)).toBe(5);
  });

  it("rejects invalid receipt amounts, missing reversal reasons, and reversed report dates", () => {
    expect(() =>
      parseCreateReceipt({
        amountInr: 0,
        paymentMethod: "CASH",
        paidAt: "2026-12-14",
        idempotencyKey: "rcpt-12345678",
      }),
    ).toThrowError(AppError);

    expect(() =>
      parseCreateReceipt({
        amountInr: -500,
        paymentMethod: "UPI",
        paidAt: "2026-12-14",
        idempotencyKey: "rcpt-12345678",
      }),
    ).toThrowError(AppError);

    expect(() => parseReversalInput({ reason: "no" })).toThrowError(AppError);

    expect(() =>
      parseAdminReportQuery(new URLSearchParams({ type: "receipts", from: "2026-12-20", to: "2026-12-10" })),
    ).toThrowError(AppError);
  });

  it("neutralizes spreadsheet formula injection in CSV exports", () => {
    const csv = formatReportCsv({
      type: "receipts",
      from: null,
      to: null,
      columns: [
        { key: "customerName", label: "Customer" },
        { key: "amountInr", label: "Amount (INR)" },
      ],
      rows: [{ customerName: "=CMD('calc')", amountInr: 5000 }],
      totals: { netTotalInr: 5000 },
      pagination: { page: 1, pageSize: 25, total: 1, totalPages: 1 },
    });
    expect(csv).toContain("'=CMD('calc')");
  });
});

describe("Stage 5 finance & reports routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ adminId: "admin-1" });
    mocks.assertAllowedOrigin.mockReturnValue(undefined);
    mocks.getReport.mockResolvedValue({
      type: "receipts",
      from: null,
      to: null,
      columns: [{ key: "bookingReference", label: "Booking Ref" }],
      rows: [{ bookingReference: "SB-BKG-000001" }],
      totals: { netTotalInr: 1000 },
      pagination: { page: 1, pageSize: 25, total: 1, totalPages: 1 },
    });
  });

  it("enforces fail-closed real requireAdmin guard on all Stage 5 endpoints", async () => {
    const actualGuard = await vi.importActual<typeof import("@/server/auth/admin-guard")>(
      "@/server/auth/admin-guard",
    );
    mocks.requireAdmin.mockImplementation(actualGuard.requireAdmin);

    const postJson = (url: string) =>
      new NextRequest(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });

    expect((await financeOverviewRoute(new NextRequest("http://localhost/api/admin/finance"))).status).toBe(401);
    expect(
      (await establishObligationRoute(postJson(`http://localhost/api/admin/finance/bookings/${SAMPLE_ID}/obligation`), { params: Promise.resolve({ id: SAMPLE_ID }) })).status,
    ).toBe(401);
    expect(
      (await recordReceiptRoute(postJson(`http://localhost/api/admin/finance/bookings/${SAMPLE_ID}/receipts`), { params: Promise.resolve({ id: SAMPLE_ID }) })).status,
    ).toBe(401);
    expect(
      (await reverseReceiptRoute(postJson(`http://localhost/api/admin/finance/receipts/${SAMPLE_ID}/reverse`), { params: Promise.resolve({ id: SAMPLE_ID }) })).status,
    ).toBe(401);
    expect((await createStaffObligationRoute(postJson("http://localhost/api/admin/finance/staff/obligations"))).status).toBe(401);
    expect((await recordStaffPaymentRoute(postJson("http://localhost/api/admin/finance/staff/payments"))).status).toBe(401);
    expect(
      (await reverseStaffPaymentRoute(postJson(`http://localhost/api/admin/finance/staff/payments/${SAMPLE_ID}/reverse`), { params: Promise.resolve({ id: SAMPLE_ID }) })).status,
    ).toBe(401);
    expect((await commissionSettingRoute(postJson("http://localhost/api/admin/finance/commissions/settings"))).status).toBe(401);
    expect((await commissionRecordRoute(postJson("http://localhost/api/admin/finance/commissions/records"))).status).toBe(401);
    expect(
      (await reverseCommissionRecordRoute(postJson(`http://localhost/api/admin/finance/commissions/records/${SAMPLE_ID}/reverse`), { params: Promise.resolve({ id: SAMPLE_ID }) })).status,
    ).toBe(401);
    expect((await commissionPaymentRoute(postJson("http://localhost/api/admin/finance/commissions/payments"))).status).toBe(401);
    expect(
      (await reverseCommissionPaymentRoute(postJson(`http://localhost/api/admin/finance/commissions/payments/${SAMPLE_ID}/reverse`), { params: Promise.resolve({ id: SAMPLE_ID }) })).status,
    ).toBe(401);
    expect((await reportsRoute(new NextRequest("http://localhost/api/admin/reports"))).status).toBe(401);
  });

  it("rejects disallowed origin with 403 and exports authorized CSV reports", async () => {
    mocks.assertAllowedOrigin.mockImplementationOnce(() => {
      throw forbidden();
    });
    const forbiddenRes = await commissionSettingRoute(
      new NextRequest("http://localhost/api/admin/finance/commissions/settings", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://evil.example" },
        body: JSON.stringify({ percentage: 15 }),
      }),
    );
    expect(forbiddenRes.status).toBe(403);

    const csvRes = await reportsRoute(
      new NextRequest("http://localhost/api/admin/reports?type=receipts&format=csv"),
    );
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get("content-type")).toContain("text/csv");
    const csvText = await csvRes.text();
    expect(csvText).toContain("Booking Ref");
    expect(csvText).toContain("SB-BKG-000001");
  });
});
