/** Request / response contract for POST /api/v1/enquiries. Types only. */

export interface EnquiryRequestBody {
  fullName: string;
  /** ISO 3166-1 alpha-2 code of the selected country, e.g. "IN". */
  countryIso: string;
  /** Mobile number as typed by the visitor (national format, or with +code). */
  mobileNumber: string;
  email?: string;
  message?: string;
  consent: boolean;
  /** Honeypot. Must be empty for real visitors. */
  website?: string;
}

export interface EnquiryCreatedData {
  submittedAt: string;
  message: string;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  requestId: string;
}

export interface ApiFailure {
  success: false;
  error: {
    code: string;
    message: string;
    fieldErrors?: Record<string, string>;
  };
  requestId: string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export interface AdminEnquirySummary {
  id: string;
  referenceNumber: string;
  fullName: string;
  normalizedPhone: string;
  email: string | null;
  status: string;
  submittedAt: string;
  statusUpdatedAt: string;
}

export interface AdminEnquiryDetail extends AdminEnquirySummary {
  countryIso: string;
  countryCallingCode: string;
  mobileNumber: string;
  message: string | null;
  consentGiven: boolean;
  consentGivenAt: string;
  consentVersion: string;
  notificationStatus: string;
}

export interface AdminEnquiryListData {
  items: AdminEnquirySummary[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  counts: {
    total: number;
    pending: number;
  };
}
