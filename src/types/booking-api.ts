
import type { BookingModelValue, BookingStatusValue } from "@/lib/booking-constants";

export interface PublicServiceItem {
  id: string;
  slug: string;
  name: string;
  icon: string;
  description: string;
}

export interface PublicStaffItem {
  id: string;
  code: string;
  displayName: string;
  photoUrl: string | null;
  serviceCategory: string;
  gender: string;
  heightCm: number;
  weightKg: number | null;
  experienceYears: number;
  specialization: string | null;
  languages: string | null;
  location: string | null;
  description?: string | null;
  consultancyPriceInr: number | null;
  services?: { slug: string; name: string }[];
}

export interface PublicPackageItem {
  id: string;
  code: string;
  name: string;
  imageUrl?: string | null;
  description: string;
  priceInr: number;
  includedStaffCount: number;
  durationLabel: string;
  conditions: string | null;
  includedServices: { slug: string; name: string }[];
  includedStaff?: { id: string; displayName: string; serviceCategory: string }[];
}

export interface BookingCatalogData {
  services: PublicServiceItem[];
  staff: PublicStaffItem[];
  packages: PublicPackageItem[];
}

export interface PackageSelectionInput {
  packageId: string;
  quantity: number;
}

export interface BookingRequestBody {
  fullName: string;
  countryIso: string;
  mobileNumber: string;
  email: string;
  bookingModel: BookingModelValue;
  eventType: string;
  eventDate: string;
  endDate?: string;
  startTime: string;
  duration: string;
  venue: string;
  staffCount: number;
  serviceSlugs: string[];
  selectedStaffIds?: string[];
  selectedPackages?: PackageSelectionInput[];
  notes?: string;
  website?: string;
}

export interface BookingCreatedData {
  referenceNumber: string;
  bookingModel: BookingModelValue;
  status: BookingStatusValue;
  submittedAt: string;
  message: string;
}

export interface BookingTrackRequestBody {
  referenceNumber: string;
  email: string;
}

export interface BookingStatusHistoryItem {
  fromStatus: BookingStatusValue | null;
  toStatus: BookingStatusValue;
  note: string | null;
  createdAt: string;
}

export interface BookingTrackingData {
  referenceNumber: string;
  bookingModel: BookingModelValue;
  status: BookingStatusValue;
  statusUpdatedAt: string;
  submittedAt: string;
  eventType: string;
  eventDate: string;
  endDate: string | null;
  startTime: string;
  durationLabel: string;
  venue: string;
  staffCount: number;
  services: string[];
  selectedStaff: { displayName: string; consultancyPriceInr: number | null }[];
  selectedPackages: { name: string; quantity: number; unitPriceInr: number }[];
  statusHistory: BookingStatusHistoryItem[];
}

export interface AdminBookingSummary {
  id: string;
  referenceNumber: string;
  bookingModel: BookingModelValue;
  status: BookingStatusValue;
  statusUpdatedAt: string;
  submittedAt: string;
  fullName: string;
  normalizedPhone: string;
  email: string;
  eventType: string;
  eventDate: string;
  endDate: string | null;
  venue: string;
  staffCount: number;
  quotedAmountInr: number | null;
  notificationStatus: string;
  notificationAttempts: number;
}

export interface AdminBookingStatusHistoryItem extends BookingStatusHistoryItem {
  id: string;
  changedBy: string;
}

export interface AdminBookingQuotationSnapshot {
  mode: "EXISTING_PACKAGE" | "CUSTOM";
  packageId?: string;
  packageCode?: string;
  packageName?: string;
  serviceDetails: string;
  staffDetails: string;
  includedStaffCount?: number;
  durationLabel: string;
  quotedAmountInr: number;
  conditions?: string;
}

export interface AdminBookingDetail extends AdminBookingSummary {
  countryIso: string;
  countryCallingCode: string;
  mobileNumber: string;
  startTime: string;
  durationLabel: string;
  notes: string | null;
  quotationNotes: string | null;
  quotationSnapshot: AdminBookingQuotationSnapshot | null;
  notificationLastAttemptAt: string | null;
  notificationNextAttemptAt: string | null;
  notificationSentAt: string | null;
  notificationLastError: string | null;
  services: { id: string; serviceNameSnapshot: string }[];
  staffSelections: { id: string; staffNameSnapshot: string; consultancyPriceSnapshot: number | null }[];
  packageSelections: {
    id: string;
    packageNameSnapshot: string;
    quantity: number;
    unitPriceInrSnapshot: number;
  }[];
  packageIncludedStaff?: {
    id: string;
    code: string;
    displayName: string;
    serviceCategory: string;
  }[];
  statusHistory: AdminBookingStatusHistoryItem[];
}

export interface AdminBookingListData {
  items: AdminBookingSummary[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  counts: {
    total: number;
    pending: number;
    notificationAttention: number;
  };
}

export interface AdminStaffItem {
  id: string;
  applicationId: string | null;
  applicationRef: string | null;
  code: string;
  displayName: string;
  photoUrl: string | null;
  secondaryPhotoUrl: string | null;
  serviceCategory: string;
  gender: string;
  heightCm: number;
  weightKg: number | null;
  experienceYears: number;
  specialization: string | null;
  languages: string | null;
  location: string | null;
  description: string | null;
  consultancyPriceInr: number | null;
  isAvailableForConsultancy: boolean;
  isActive: boolean;
  internalSalaryInr: number | null;
  commissionPercentOverride: number | null;
  services: { id: string; slug: string; name: string }[];
  bookingCount: number;
  recentBookingReferences: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminStaffListData {
  items: AdminStaffItem[];
  services: PublicServiceItem[];
  counts: {
    total: number;
    active: number;
    consultancyAvailable: number;
  };
}

export interface AdminPackageItem {
  id: string;
  code: string;
  name: string;
  imageUrl: string | null;
  description: string;
  priceInr: number;
  includedStaffCount: number;
  durationLabel: string;
  conditions: string | null;
  isActive: boolean;
  sortOrder: number;
  includedServices: { id: string; slug: string; name: string }[];
  includedStaff: { id: string; code: string; displayName: string; serviceCategory: string; isActive: boolean }[];
  bookingCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminPackageListData {
  items: AdminPackageItem[];
  services: PublicServiceItem[];
  staffOptions: { id: string; code: string; displayName: string; serviceCategory: string; isActive: boolean }[];
  counts: {
    total: number;
    active: number;
  };
}

export interface AdminStaffUnavailabilityItem {
  id: string;
  staffProfileId: string;
  staffName: string;
  staffCode: string;
  staffIsActive: boolean;
  date: string;
  endDate: string | null;
  isFullDay: boolean;
  startTime: string | null;
  endTime: string | null;
  startAt: string;
  endAt: string;
  reason: string | null;
  isActive: boolean;
  createdBy: string;
  cancelledBy: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAvailabilityListData {
  items: AdminStaffUnavailabilityItem[];
  staffOptions: { id: string; code: string; displayName: string; serviceCategory: string; isActive: boolean }[];
}

export interface AdminBookingStaffAvailabilityItem {
  id: string;
  code: string;
  displayName: string;
  photoUrl: string | null;
  serviceCategory: string;
  specialization: string | null;
  isActive: boolean;
  services: { id: string; slug: string; name: string }[];
  isRequestedByCustomer: boolean;
  isAlreadyAssigned: boolean;
  isAvailable: boolean;
  unavailableReasons: string[];
}

export interface AdminBookingAvailabilityData {
  bookingId: string;
  referenceNumber: string;
  status: BookingStatusValue;
  eventDate: string;
  endDate: string | null;
  startTime: string;
  endTimeDisplay: string;
  durationLabel: string;
  isMultiDay: boolean;
  eventStartAt: string;
  eventEndAt: string;
  staffCount: number;
  requiredServices: string[];
  requestedStaffIds: string[];
  staff: AdminBookingStaffAvailabilityItem[];
}

export interface AdminBookingAssignmentItem {
  id: string;
  bookingId: string;
  staffProfileId: string;
  staffName: string;
  staffCode: string;
  staffPhotoUrl: string | null;
  staffSpecialization: string | null;
  status: "ACTIVE" | "REPLACED" | "CANCELLED";
  eventStartAt: string | null;
  eventEndAt: string | null;
  assignedBy: string;
  notes: string | null;
  assignedAt: string;
  replacedByAssignmentId: string | null;
  replacedAt: string | null;
  replacementReason: string | null;
  replacedBy: string | null;
}

export interface AdminBookingAssignmentsData {
  bookingId: string;
  referenceNumber: string;
  status: BookingStatusValue;
  staffCount: number;
  activeAssignments: AdminBookingAssignmentItem[];
  historyAssignments: AdminBookingAssignmentItem[];
}

export type DashboardDatePreset = "today" | "7d" | "30d" | "month" | "custom" | "all";

export interface DashboardBookingStatusCounts {
  total: number;
  PENDING: number;
  UNDER_REVIEW: number;
  QUOTATION_SHARED: number;
  CONFIRMED: number;
  STAFF_ASSIGNED: number;
  COMPLETED: number;
  CANCELLED: number;
}

export interface DashboardEnquiryStatusCounts {
  total: number;
  NEW: number;
  IN_PROGRESS: number;
  CONTACTED: number;
  RESOLVED: number;
  CLOSED: number;
  SPAM: number;
}

/** One bucket of a trend series (a calendar month or day in IST). */
export interface DashboardTrendPoint {
  /** "YYYY-MM" for monthly buckets, "YYYY-MM-DD" for daily buckets. */
  key: string;
  /** Short axis label, e.g. "Dec" or "Mon". */
  label: string;
  bookings: number;
  enquiries: number;
}

export interface AdminDashboardData {
  /** ISO timestamp of when these figures were calculated. */
  generatedAt: string;
  /** All-time figures, independent of the period filter. */
  totals: {
    /** Unique customers (distinct normalized phone numbers across bookings and enquiries). */
    customers: number;
    bookings: DashboardBookingStatusCounts;
    enquiries: DashboardEnquiryStatusCounts;
  };
  /** Bookings and enquiries received per IST month, last 6 months, oldest first (zero-filled). */
  monthlyTrend: DashboardTrendPoint[];
  /** Bookings and enquiries received per IST day, last 7 days, oldest first (zero-filled). */
  dailyTrend: DashboardTrendPoint[];
  filter: {
    preset: DashboardDatePreset;
    from: string | null;
    to: string | null;
  };
  bookingsCreatedInPeriod: DashboardBookingStatusCounts;
  eventsScheduledInPeriod: DashboardBookingStatusCounts;
  enquiriesInPeriod: {
    total: number;
    newCount: number;
    inProgressCount: number;
    contactedCount: number;
  };
  operations: {
    activeStaffCount: number;
    activePackagesCount: number;
    upcomingConfirmedEvents: number;
    upcomingEventsNeedingAssignment: number;
    activeUnavailabilityCount: number;
  };
  recentActivity: {
    bookings: {
      id: string;
      referenceNumber: string;
      fullName: string;
      eventType: string;
      eventDate: string;
      status: BookingStatusValue;
      submittedAt: string;
    }[];
    enquiries: {
      id: string;
      referenceNumber: string;
      fullName: string;
      status: string;
      submittedAt: string;
    }[];
    statusChanges: {
      id: string;
      bookingId: string;
      referenceNumber: string;
      fromStatus: BookingStatusValue | null;
      toStatus: BookingStatusValue;
      note: string | null;
      changedBy: string;
      createdAt: string;
    }[];
    assignments: {
      id: string;
      bookingId: string;
      referenceNumber: string;
      staffName: string;
      staffCode: string;
      status: "ACTIVE" | "REPLACED" | "CANCELLED";
      assignedAt: string;
      replacedAt: string | null;
      replacementReason: string | null;
    }[];
  };
}

export interface AdminCustomerSummary {
  id: string;
  fullName: string;
  normalizedPhone: string;
  email: string | null;
  totalBookings: number;
  totalEnquiries: number;
  mostRecentBookingAt: string | null;
  mostRecentEnquiryAt: string | null;
  latestBookingStatus: BookingStatusValue | null;
  latestActivityAt: string;
  hasSharedEmailConflict: boolean;
}

export interface AdminCustomerListData {
  items: AdminCustomerSummary[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminCustomerDetail {
  id: string;
  fullName: string;
  normalizedPhone: string;
  primaryEmail: string | null;
  alternateEmails: string[];
  matchingRuleNote: string;
  sharedEmailPhonesCount: number;
  totalBookings: number;
  totalEnquiries: number;
  bookings: AdminBookingDetail[];
  enquiries: {
    id: string;
    referenceNumber: string;
    fullName: string;
    normalizedPhone: string;
    email: string | null;
    message: string | null;
    status: string;
    submittedAt: string;
    statusUpdatedAt: string;
  }[];
  assignmentsByBookingId: Record<string, AdminBookingAssignmentItem[]>;
}

export interface AdminServiceItem {
  id: string;
  slug: string;
  name: string;
  icon: string;
  description: string;
  isActive: boolean;
  sortOrder: number;
  staffCount: number;
  packageCount: number;
  bookingCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminServiceListData {
  items: AdminServiceItem[];
  counts: {
    total: number;
    active: number;
    inactive: number;
  };
}