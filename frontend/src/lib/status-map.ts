/**
 * The one place status colours and icons are defined (docs/DESIGN.md Section 2.4).
 * Components look statuses up here; none defines its own status colours.
 */
import {
  Bed,
  Broom,
  CalendarCheck,
  CheckCircle,
  CheckSquare,
  CircleHalf,
  ClockCountdown,
  DoorOpen,
  Flask,
  Hourglass,
  type Icon,
  Info,
  Minus,
  Pill,
  Prohibit,
  Receipt,
  Scales,
  Scan,
  Siren,
  Stethoscope,
  User,
  WarningCircle,
  XCircle,
} from "@phosphor-icons/react";

import type { Schemas } from "@/lib/api";

export type Tone = "blue" | "sky" | "teal" | "purple" | "green" | "amber" | "pink" | "grey";

type ToneSpec = {
  /** Token names, so tests can check the contrast of the real values. */
  tokens: { text: string; tint: string; solid: string };
  /** Status text on white or on the tint. */
  text: string;
  /** Tint fill alone: icon tiles and tinted surfaces. */
  tint: string;
  /** Status pill and table tag: tint fill, text-safe text. */
  pill: string;
  /** Calendar card: tint fill and a 1 px border at 40% of the solid. */
  card: string;
  /** Leading dot and icons on tinted tiles: the solid colour, never for text. */
  dot: string;
  icon: string;
};

// Class names are written out in full so Tailwind can find them.
export const TONES: Record<Tone, ToneSpec> = {
  blue: {
    tokens: { text: "blue-600", tint: "blue-100", solid: "blue-600" },
    text: "text-blue-600",
    tint: "bg-blue-100",
    pill: "bg-blue-100 text-blue-600",
    card: "bg-blue-100 border border-blue-600/40",
    dot: "bg-blue-600",
    icon: "text-blue-600",
  },
  sky: {
    tokens: { text: "sky-text", tint: "sky-tint", solid: "sky" },
    text: "text-sky-text",
    tint: "bg-sky-tint",
    pill: "bg-sky-tint text-sky-text",
    card: "bg-sky-tint border border-sky/40",
    dot: "bg-sky",
    icon: "text-sky",
  },
  teal: {
    tokens: { text: "teal-text", tint: "teal-tint", solid: "teal" },
    text: "text-teal-text",
    tint: "bg-teal-tint",
    pill: "bg-teal-tint text-teal-text",
    card: "bg-teal-tint border border-teal/40",
    dot: "bg-teal",
    icon: "text-teal",
  },
  purple: {
    tokens: { text: "purple-text", tint: "purple-tint", solid: "purple" },
    text: "text-purple-text",
    tint: "bg-purple-tint",
    pill: "bg-purple-tint text-purple-text",
    card: "bg-purple-tint border border-purple/40",
    dot: "bg-purple",
    icon: "text-purple",
  },
  green: {
    tokens: { text: "green-text", tint: "green-tint", solid: "green" },
    text: "text-green-text",
    tint: "bg-green-tint",
    pill: "bg-green-tint text-green-text",
    card: "bg-green-tint border border-green/40",
    dot: "bg-green",
    icon: "text-green",
  },
  amber: {
    tokens: { text: "amber-text", tint: "amber-tint", solid: "amber" },
    text: "text-amber-text",
    tint: "bg-amber-tint",
    pill: "bg-amber-tint text-amber-text",
    card: "bg-amber-tint border border-amber/40",
    dot: "bg-amber",
    icon: "text-amber",
  },
  pink: {
    tokens: { text: "pink-text", tint: "pink-tint", solid: "pink" },
    text: "text-pink-text",
    tint: "bg-pink-tint",
    pill: "bg-pink-tint text-pink-text",
    card: "bg-pink-tint border border-pink/40",
    dot: "bg-pink",
    icon: "text-pink",
  },
  grey: {
    tokens: { text: "ink-600", tint: "pill-grey", solid: "ink-400" },
    text: "text-ink-600",
    tint: "bg-pill-grey",
    pill: "bg-pill-grey text-ink-600",
    card: "bg-pill-grey border border-ink-400/40",
    dot: "bg-ink-400",
    icon: "text-ink-400",
  },
};

export type StatusSpec = { label: string; tone: Tone; icon: Icon };

export const APPOINTMENT_STATUS: Record<Schemas["AppointmentStatusEnum"], StatusSpec> = {
  booked: { label: "Booked", tone: "sky", icon: Hourglass },
  confirmed: { label: "Confirmed", tone: "blue", icon: CalendarCheck },
  checked_in: { label: "Checked-In", tone: "teal", icon: DoorOpen },
  in_consultation: { label: "In-Consultation", tone: "purple", icon: Stethoscope },
  completed: { label: "Completed", tone: "green", icon: CheckSquare },
  no_show: { label: "No-Show", tone: "amber", icon: ClockCountdown },
  cancelled: { label: "Cancelled", tone: "pink", icon: XCircle },
};

export const PAYMENT_STATUS: Record<Schemas["PaymentStatusEnum"], StatusSpec> = {
  paid: { label: "Paid", tone: "green", icon: CheckCircle },
  partially_paid: { label: "Partially paid", tone: "amber", icon: CircleHalf },
  unpaid: { label: "Unpaid", tone: "pink", icon: Receipt },
};

/** An invoice held after the patient's death until the estate's settlement is reviewed. */
export const ESTATE_REVIEW: StatusSpec = { label: "Estate review", tone: "pink", icon: Scales };

/**
 * Where a charge on an invoice came from (docs/DESIGN.md 7: a source tag per line). Keyed by the
 * revenue category the server records; consultations, procedures and the rest read as Service.
 */
export const LINE_SOURCE: Record<Schemas["RevenueCategoryEnum"], StatusSpec> = {
  pharmacy: { label: "Prescription", tone: "blue", icon: Pill },
  laboratory: { label: "Lab", tone: "teal", icon: Flask },
  imaging: { label: "Imaging", tone: "sky", icon: Scan },
  ward: { label: "Ward", tone: "purple", icon: Bed },
  consultation: { label: "Service", tone: "grey", icon: Stethoscope },
  procedure: { label: "Service", tone: "grey", icon: Stethoscope },
  other: { label: "Service", tone: "grey", icon: Stethoscope },
};

/** A charge not yet delivered (a prescription not yet dispensed) is shown as pending. */
export const LINE_STATUS: Record<Schemas["InvoiceLineStatusEnum"], StatusSpec> = {
  pending: { label: "Pending", tone: "amber", icon: Hourglass },
  final: { label: "Delivered", tone: "green", icon: CheckCircle },
  void: { label: "Void", tone: "grey", icon: Prohibit },
};

/**
 * Triage levels as named in DESIGN.md. The API stores a priority from 1 (most urgent) to 5;
 * how those numbers map onto these levels is a clinical decision still to be made.
 */
export type TriageLevel = "emergency" | "urgent" | "routine" | "non_urgent";

export const TRIAGE_LEVEL: Record<TriageLevel, StatusSpec> = {
  emergency: { label: "Emergency", tone: "pink", icon: Siren },
  urgent: { label: "Urgent", tone: "amber", icon: WarningCircle },
  routine: { label: "Routine", tone: "sky", icon: Info },
  non_urgent: { label: "Non-urgent", tone: "grey", icon: Minus },
};

/** Bed states for the Release 2 inpatient module; there is no bed API yet. */
export type BedStatus = "vacant" | "occupied" | "cleaning" | "out_of_service";

export const BED_STATUS: Record<BedStatus, StatusSpec> = {
  vacant: { label: "Vacant", tone: "green", icon: Bed },
  occupied: { label: "Occupied", tone: "sky", icon: User },
  cleaning: { label: "Cleaning", tone: "amber", icon: Broom },
  out_of_service: { label: "Out of service", tone: "grey", icon: Prohibit },
};

/** A laboratory or imaging order. */
export const DIAGNOSTIC_STATUS: Record<Schemas["DiagnosticOrderStatusEnum"], StatusSpec> = {
  ordered: { label: "Ordered", tone: "sky", icon: Hourglass },
  collected: { label: "In progress", tone: "purple", icon: Flask },
  resulted: { label: "Resulted", tone: "green", icon: CheckCircle },
  cancelled: { label: "Cancelled", tone: "grey", icon: Prohibit },
};

/** How a result reads: normal, abnormal, or critical (DESIGN.md: pink is for urgent). */
export const RESULT_FLAG: Record<Schemas["ResultFlagEnum"], StatusSpec> = {
  normal: { label: "Normal", tone: "green", icon: CheckCircle },
  abnormal: { label: "Abnormal", tone: "amber", icon: WarningCircle },
  critical: { label: "Critical", tone: "pink", icon: Siren },
};

/** An insurer claim. */
export const CLAIM_STATUS: Record<Schemas["ClaimStatusEnum"], StatusSpec> = {
  draft: { label: "Draft", tone: "grey", icon: Receipt },
  submitted: { label: "Sent", tone: "sky", icon: Hourglass },
  approved: { label: "Approved", tone: "teal", icon: CheckSquare },
  rejected: { label: "Rejected", tone: "pink", icon: XCircle },
  paid: { label: "Paid", tone: "green", icon: CheckCircle },
};

/** Stock level of one drug (DESIGN.md Section 2.2: amber low stock, pink out of stock). */
export const STOCK_LEVEL = {
  in_stock: { label: "In stock", tone: "teal", icon: CheckCircle },
  low: { label: "Low", tone: "amber", icon: WarningCircle },
  out: { label: "Out", tone: "pink", icon: XCircle },
} as const satisfies Record<string, StatusSpec>;

/** Where a purchase order stands with the vendor. */
export const ORDER_STATUS: Record<Schemas["PurchaseOrderStatusEnum"], StatusSpec> = {
  pending: { label: "Pending", tone: "amber", icon: Hourglass },
  partially_received: { label: "Partially received", tone: "blue", icon: CircleHalf },
  complete: { label: "Complete", tone: "green", icon: CheckCircle },
  cancelled: { label: "Cancelled", tone: "grey", icon: Prohibit },
};

/** On duty while a shift is open (apps/staff). */
export const SHIFT_STATUS = {
  on_duty: { label: "On duty", tone: "green", icon: CheckCircle },
  off_duty: { label: "Off duty", tone: "grey", icon: Minus },
} as const satisfies Record<string, StatusSpec>;

/** Licence state from the daily licence watcher; the chip adds the expiry date to the label. */
export const LICENCE_FLAG: Record<Schemas["LicenceFlagEnum"], StatusSpec> = {
  ok: { label: "Valid", tone: "grey", icon: CheckCircle },
  expiring: { label: "Expires soon", tone: "amber", icon: WarningCircle },
  expired: { label: "Expired", tone: "pink", icon: XCircle },
};

/** Patient register status. Grey for both ends of "not currently attending"; the label says which. */
export const PATIENT_STATUS: Record<Schemas["PatientStatusEnum"], StatusSpec> = {
  active: { label: "Active", tone: "green", icon: CheckCircle },
  inactive: { label: "Inactive", tone: "grey", icon: Minus },
  deceased: { label: "Deceased", tone: "grey", icon: Prohibit },
};

/** Diagnosis clinical status (FHIR Condition). Active problems stand out; resolved read as done. */
export const CLINICAL_STATUS: Record<Schemas["ClinicalStatusEnum"], StatusSpec> = {
  active: { label: "Active", tone: "blue", icon: Info },
  recurrence: { label: "Recurrence", tone: "amber", icon: WarningCircle },
  remission: { label: "Remission", tone: "sky", icon: CircleHalf },
  resolved: { label: "Resolved", tone: "green", icon: CheckCircle },
  inactive: { label: "Inactive", tone: "grey", icon: Minus },
};

/** Diagnosis verification status; "Unconfirmed" is the same as suspected. */
export const VERIFICATION_STATUS: Record<Schemas["VerificationStatusEnum"], StatusSpec> = {
  unconfirmed: { label: "Unconfirmed", tone: "amber", icon: ClockCountdown },
  confirmed: { label: "Confirmed", tone: "green", icon: CheckSquare },
  refuted: { label: "Refuted", tone: "grey", icon: XCircle },
  entered_in_error: { label: "Entered in error", tone: "grey", icon: Prohibit },
};

/** Allergy severity: how worried to be, in the usual order of mild, moderate, severe. */
export const ALLERGY_SEVERITY: Record<Schemas["AllergySeverityEnum"], StatusSpec> = {
  mild: { label: "Mild", tone: "sky", icon: Info },
  moderate: { label: "Moderate", tone: "amber", icon: WarningCircle },
  severe: { label: "Severe", tone: "pink", icon: Siren },
};

/** Encounter (visit) status, in the same colours as the appointment states they follow from. */
export const ENCOUNTER_STATUS: Record<Schemas["EncounterStatusEnum"], StatusSpec> = {
  planned: { label: "Planned", tone: "sky", icon: Hourglass },
  in_progress: { label: "In progress", tone: "purple", icon: Stethoscope },
  finished: { label: "Finished", tone: "green", icon: CheckCircle },
  cancelled: { label: "Cancelled", tone: "pink", icon: XCircle },
};

/** Prescription status. Signed (authorised) is the point of no return, so it reads as blue. */
export const PRESCRIPTION_STATUS: Record<Schemas["PrescriptionStatusEnum"], StatusSpec> = {
  draft: { label: "Draft", tone: "grey", icon: Minus },
  authorised: { label: "Signed", tone: "blue", icon: CheckSquare },
  partially_dispensed: { label: "Partly dispensed", tone: "purple", icon: CircleHalf },
  dispensed: { label: "Dispensed", tone: "green", icon: CheckCircle },
  cancelled: { label: "Cancelled", tone: "pink", icon: XCircle },
};

/** What happened to a request recorded in the audit log. */
export const AUDIT_OUTCOME: Record<Schemas["AuditEntryOutcomeEnum"], StatusSpec> = {
  allowed: { label: "Allowed", tone: "green", icon: CheckCircle },
  denied: { label: "Refused", tone: "pink", icon: Prohibit },
  not_found: { label: "Not found", tone: "grey", icon: Minus },
  failed: { label: "Failed", tone: "amber", icon: WarningCircle },
};

/** How much of a general supply is left (apps/inventory). */
export const SUPPLY_LEVEL = {
  ok: { label: "In stock", tone: "green", icon: CheckCircle },
  low: { label: "Low", tone: "amber", icon: WarningCircle },
  out: { label: "Out of stock", tone: "pink", icon: XCircle },
} as const satisfies Record<string, StatusSpec>;

/** A leave request (apps/staff). */
export const LEAVE_STATUS: Record<Schemas["LeaveStatusEnum"], StatusSpec> = {
  pending: { label: "Pending", tone: "amber", icon: Hourglass },
  approved: { label: "Approved", tone: "green", icon: CheckCircle },
  rejected: { label: "Rejected", tone: "pink", icon: XCircle },
  cancelled: { label: "Cancelled", tone: "grey", icon: Minus },
};

/** Where the payer's approval for a step of a covered patient's care stands. */
export const APPROVAL_STATE: Record<Schemas["StepState"]["state"], StatusSpec> = {
  approved: { label: "Approved", tone: "green", icon: CheckCircle },
  emergency: { label: "Emergency, code to follow", tone: "amber", icon: Siren },
  overridden: { label: "Overridden, patient pays", tone: "purple", icon: Scales },
  pending: { label: "Waiting for the payer", tone: "sky", icon: Hourglass },
  missing: { label: "Not yet approved", tone: "pink", icon: WarningCircle },
};

export const MEMBERSHIP_STATUS: Record<Schemas["MembershipStatusEnum"], StatusSpec> = {
  verified: { label: "Verified", tone: "green", icon: CheckCircle },
  pending: { label: "Not yet verified", tone: "amber", icon: Hourglass },
  suspended: { label: "Suspended", tone: "pink", icon: Prohibit },
  ended: { label: "Ended", tone: "grey", icon: Minus },
};
