import { describe, expect, it } from "vitest";
import { buildEnquiryEmail, escapeHtml } from "@/server/notifications/email/templates/enquiry-notification";

const base = {
  referenceNumber: "SB-ENQ-001001",
  fullName: "Arun Kumar",
  normalizedPhone: "+919876543210",
  email: "arun@example.com",
  message: "Need 4 bouncers",
  submittedAt: new Date("2026-12-11T10:00:00Z"),
};

describe("buildEnquiryEmail", () => {
  it("uses only the reference number in the subject", () => {
    const email = buildEnquiryEmail({ ...base, fullName: "Evil\r\nBcc: x@y.z" }, "Salem Bouncers");
    expect(email.subject).toBe("New website enquiry SB-ENQ-001001");
    expect(email.subject).not.toMatch(/[\r\n]/);
  });

  it("escapes customer-supplied HTML", () => {
    const email = buildEnquiryEmail(
      { ...base, fullName: "<img src=x onerror=alert(1)>", message: "<script>alert(1)</script>" },
      "Salem Bouncers",
    );
    expect(email.html).not.toContain("<script>");
    expect(email.html).not.toContain("<img src=x");
    expect(email.html).toContain("&lt;script&gt;");
  });

  it("sets reply-to only when the customer gave an email", () => {
    expect(buildEnquiryEmail(base, "Salem Bouncers").replyTo).toBe("arun@example.com");
    expect(buildEnquiryEmail({ ...base, email: null }, "Salem Bouncers").replyTo).toBeUndefined();
  });

  it("formats the phone number for humans", () => {
    expect(buildEnquiryEmail(base, "Salem Bouncers").text).toContain("+91 98765 43210");
  });
});

describe("escapeHtml", () => {
  it("escapes the five dangerous characters", () => {
    expect(escapeHtml(`<a href="x">&'`)).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&#39;");
  });
});
