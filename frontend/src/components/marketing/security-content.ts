import {
  Bell,
  ClipboardText,
  Eye,
  FileLock,
  Fingerprint,
  Gavel,
  HandHeart,
  IdentificationBadge,
  Key,
  Lifebuoy,
  ListChecks,
  Lock,
  LockKey,
  MagnifyingGlass,
  Pill,
  ShieldCheck,
  ShieldWarning,
  Siren,
  Stethoscope,
  UsersThree,
  Warning,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import type { Tone } from "@/lib/status-map";

export type Point = { icon: Icon; tone: Tone; title: string; body: string };

export type Section = {
  id: string;
  nav: string;
  eyebrow: string;
  title: string;
  lead: string;
  points?: Point[];
};

export const PILLARS: { icon: Icon; tone: Tone; title: string; body: string }[] = [
  {
    icon: Key,
    tone: "blue",
    title: "Two-step sign-in",
    body: "An authenticator app code protects every account, with no exceptions for any role.",
  },
  {
    icon: ListChecks,
    tone: "teal",
    title: "A log nobody can edit",
    body: "Every view, change and refused attempt is recorded and cannot be altered or removed.",
  },
  {
    icon: UsersThree,
    tone: "purple",
    title: "Hospitals kept apart",
    body: "One hospital can never read or change another hospital's records.",
  },
  {
    icon: Gavel,
    tone: "green",
    title: "Built around NDPA 2023",
    body: "Patient rights, lawful bases and retention are part of the product, not an afterthought.",
  },
];

export const PRINCIPLES: Point[] = [
  {
    icon: LockKey,
    tone: "blue",
    title: "The server decides, never the screen",
    body: "Hiding a button is not security. Every request is checked on the server against who is asking, what they are asking for and why, whatever the screen shows.",
  },
  {
    icon: IdentificationBadge,
    tone: "teal",
    title: "Least access for every job",
    body: "People get what their role needs and nothing more. Wider access is a deliberate, recorded exception, never a default.",
  },
  {
    icon: Eye,
    tone: "purple",
    title: "Everything leaves a trace",
    body: "If a record is opened, changed or an attempt is refused, there is an entry that says who, what, when and from where.",
  },
  {
    icon: ClipboardText,
    tone: "green",
    title: "Nothing is quietly erased",
    body: "Clinical records are never deleted by users. A mistaken entry is marked as an error and hidden from the active chart, and its history stays.",
  },
  {
    icon: Warning,
    tone: "amber",
    title: "Honest about limits",
    body: "We say what is built, what is completed with each hospital before go-live, and what remains your responsibility.",
  },
];

export const SIGN_IN: Point[] = [
  {
    icon: Key,
    tone: "blue",
    title: "An authenticator app for every account",
    body: "After the password, every user enters a 6-digit code from an authenticator app. It is set up at first sign-in with a QR code that is shown only to someone who has just given the right password. We deliberately do not use SMS or emailed codes: a code is only as safe as the mailbox or SIM behind it, and password reset also travels by email.",
  },
  {
    icon: Lifebuoy,
    tone: "teal",
    title: "Recovery codes for a lost phone",
    body: "Eight one-time recovery codes are shown once at setup. Each works in place of an app code and is used up when it does. If a person has none left, an administrator can reset their authenticator. That reset is itself a protected action, is recorded in the audit log, and removes the person's old devices and sign-in tokens.",
  },
  {
    icon: ShieldCheck,
    tone: "purple",
    title: "A fresh code before risky actions",
    body: "Some actions ask for a code again if one has not been confirmed in the last few minutes: creating, changing or deactivating users, giving or removing roles, marking a record as an error, setting a patient's status including death, taking a payment, signing a prescription and reversing a ledger entry.",
  },
  {
    icon: Fingerprint,
    tone: "green",
    title: "Sign-in tokens that cannot be reused",
    body: "Tokens used by connected applications are stored only as one-way hashes, expire on a schedule, and are revoked at sign-out, on password reset and when an account is deactivated.",
  },
  {
    icon: ShieldWarning,
    tone: "pink",
    title: "Protection against guessing",
    body: "Sign-in, code entry and password reset are rate limited more tightly than the rest of the system, and wrong codes are throttled. An authenticator code can be used only once.",
  },
  {
    icon: Lock,
    tone: "amber",
    title: "Safer password recovery",
    body: "Resetting a password does not open the account on its own. The person still needs their authenticator code, and the reset revokes every existing sign-in token.",
  },
];

export const ROLES = [
  "Platform administrator",
  "Hospital administrator",
  "Clinical director",
  "Doctor",
  "Nurse",
  "Pharmacist",
  "Lab and imaging technician",
  "Front desk",
  "Billing officer",
  "Finance and accounts",
  "HR",
  "Compliance officer",
  "Patient",
];

export const PRIVATE_BY_DESIGN: { what: string; open: string; closed: string }[] = [
  {
    what: "Consultation notes",
    open: "Doctors who are on shift",
    closed: "Nurses, administrators and directors",
  },
  {
    what: "Test and scan orders and results",
    open: "Doctors and the lab. The clinical director can view.",
    closed: "Hospital administrator and nurses",
  },
  {
    what: "Prices, charges and fees",
    open: "Billing, finance and administration",
    closed: "Doctors never see them",
  },
  {
    what: "Leave requests",
    open: "The person who asked. HR, administrators and directors decide, but never on their own request.",
    closed: "Colleagues",
  },
  {
    what: "Staff messages",
    open: "Only the people named in the thread",
    closed: "Everyone else, including administrators and directors",
  },
  {
    what: "A patient's portal",
    open: "That patient only, taken from their own sign-in",
    closed: "Other patients. There is no patient identifier in a portal request to tamper with.",
  },
];

export const ACCESS: Point[] = [
  {
    icon: IdentificationBadge,
    tone: "blue",
    title: "Role and context together",
    body: "Access depends on the role and on attributes such as facility, department, care team and whether the person is on shift. A list only ever contains records the person is allowed to see, and opening one outside their scope is refused and logged.",
  },
  {
    icon: Eye,
    tone: "teal",
    title: "Read-only oversight for administrators",
    body: "A hospital administrator can see how the facility is running without being able to create, change or remove clinical records, and cannot use break-glass access.",
  },
  {
    icon: Siren,
    tone: "pink",
    title: "Emergency access with accountability",
    body: "A clinician who must open a chart outside their usual scope in an emergency gives a reason. One reason opens that patient's records, view only, for a short window. Every grant and every read under it is logged, and the compliance officer reviews each grant. Nobody reviews their own.",
  },
];

export const AUDIT: Point[] = [
  {
    icon: ListChecks,
    tone: "blue",
    title: "What is recorded",
    body: "Every read of patient information through the system, every create, update and removal with the names of the fields that changed, every refused request, sign-in events and each break-glass grant. Entries show who, what, when, from where and, for break-glass, why.",
  },
  {
    icon: FileLock,
    tone: "purple",
    title: "Cannot be edited or deleted",
    body: "The log is append-only. The application refuses to change or delete an entry, and a database rule refuses it independently, so the protection does not rely on application code alone.",
  },
  {
    icon: Fingerprint,
    tone: "teal",
    title: "Tampering is detectable",
    body: "Entries are chained together with cryptographic hashes. A built-in verification tool detects an entry that has been altered or removed.",
  },
  {
    icon: MagnifyingGlass,
    tone: "green",
    title: "No clinical content in the log",
    body: "The log holds identifiers and field names, not the clinical content itself, so the log does not become a second copy of the record. Deleting a user or a hospital never touches its history.",
  },
];

export const PROTECTION: Point[] = [
  {
    icon: Lock,
    tone: "blue",
    title: "Encrypted connections only",
    body: "The system serves traffic over HTTPS only, tells browsers to insist on it, and marks session cookies secure. Plain HTTP requests are redirected.",
  },
  {
    icon: FileLock,
    tone: "teal",
    title: "Private files, short-lived links",
    body: "Attachments, images and reports live in private storage with no public address. Staff reach a file through a signed link that expires in minutes.",
  },
  {
    icon: LockKey,
    tone: "purple",
    title: "Secrets stay out of the code",
    body: "Keys and passwords are held in protected environment settings for each environment, never in the source code, images or the browser. The system refuses to start in production without its signing keys.",
  },
  {
    icon: MagnifyingGlass,
    tone: "pink",
    title: "Logs and error reports stay clean",
    body: "Patient names, search terms and clinical content are removed before anything is written to a server log or sent to an error report. Redaction is covered by automated tests.",
  },
  {
    icon: Bell,
    tone: "amber",
    title: "Email carries no clinical content",
    body: "Notification emails say that something is waiting. The text of a staff message or the answer to a patient's data request is read inside the system, never in the email.",
  },
  {
    icon: Pill,
    tone: "green",
    title: "Tamper-evident prescriptions",
    body: "Each prescription is signed with a digital signature when it is authorised. If a signed prescription is altered afterwards, verification fails and dispensing is blocked.",
  },
];

export const DEFENCES: Point[] = [
  {
    icon: ShieldWarning,
    tone: "blue",
    title: "Rate limits",
    body: "Requests from anonymous visitors and from signed-in users are limited, with stricter limits where abuse is most likely.",
  },
  {
    icon: ShieldCheck,
    tone: "teal",
    title: "Cross-site request protection",
    body: "Browser sessions, including sign-in itself, are protected against forged requests.",
  },
  {
    icon: Lock,
    tone: "purple",
    title: "Strict browser rules",
    body: "A content security policy and permissions policy limit what a page can load or do. API responses are marked so browsers do not keep copies.",
  },
  {
    icon: ClipboardText,
    tone: "green",
    title: "Input checking",
    body: "Identifiers must be valid before a database is asked about them. Uploaded files are checked by their real content, not by the name they claim.",
  },
  {
    icon: Eye,
    tone: "amber",
    title: "Nothing exposed before sign-in",
    body: "Technical documentation of the interface is available only to signed-in users, not to the public.",
  },
  {
    icon: Key,
    tone: "pink",
    title: "Separated by hospital",
    body: "Every record belongs to one hospital, and the data layer filters by it by default. A request for another hospital's record is answered as if it does not exist.",
  },
];

export const SAFETY: Point[] = [
  {
    icon: Pill,
    tone: "purple",
    title: "Allergy and interaction checks before signing",
    body: "A prescription is checked against the patient's recorded allergies and known interactions first. A serious alert cannot be skipped without a written reason, which is logged.",
  },
  {
    icon: Stethoscope,
    tone: "teal",
    title: "Mistakes are marked, not erased",
    body: "A wrong entry is marked as entered in error. It disappears from the active chart but stays in the history, so the record remains trustworthy as evidence.",
  },
  {
    icon: ShieldCheck,
    tone: "green",
    title: "Staff licences watched for you",
    body: "Practising licence numbers and expiry dates are recorded, and approaching expiry is flagged to HR and the hospital administrator automatically.",
  },
  {
    icon: ListChecks,
    tone: "blue",
    title: "Money that always balances",
    body: "Every ledger entry must balance, and the database refuses entries that do not. Replaying the same event twice never bills a patient twice.",
  },
];

export const LAWFUL_BASES = [
  { purpose: "Providing care", basis: "The hospital provides health care to the patient" },
  {
    purpose: "Billing and claims",
    basis: "Needed to be paid for care and to settle with insurers",
  },
  { purpose: "Legal duties", basis: "Keeping records and responding as the law requires" },
  { purpose: "Security", basis: "Protecting the system and the records in it" },
  {
    purpose: "Reminders",
    basis: "Email reminders about visits and bills, which the patient can turn off",
  },
];

export const RIGHTS: { right: string; what: string }[] = [
  { right: "Access", what: "A copy of the information held about them." },
  { right: "Correction", what: "Fixing information that is wrong or incomplete." },
  { right: "Erasure", what: "Asking for information to be deleted, within the limits of the law." },
  {
    right: "Restriction",
    what: "Asking for processing to be limited while a concern is looked at.",
  },
  { right: "Objection", what: "Objecting to a use of their information." },
  { right: "Portability", what: "Receiving their information in a form they can reuse." },
];

export const DATA_PROTECTION: Point[] = [
  {
    icon: Gavel,
    tone: "blue",
    title: "Honest lawful bases, not decorative consent",
    body: "A hospital treats a patient because it provides health care, not because a box was ticked. The system says so plainly in the privacy notice and lists each purpose, instead of showing consent switches that change nothing. Where a future use genuinely needs consent, a consent record with its wording and version will be stored.",
  },
  {
    icon: HandHeart,
    tone: "teal",
    title: "Patient rights from the portal",
    body: "A patient can make a request from their portal. Compliance staff see a queue with the oldest and overdue requests first, and answer with an outcome and a written explanation. The patient is emailed that an answer is ready and reads it in the portal. The default target is 30 days, and your hospital can set its own.",
  },
  {
    icon: ClipboardText,
    tone: "purple",
    title: "A privacy notice patients can read",
    body: "The notice names who is responsible, how to reach them, what is held and why, who sees it, how long it is kept, the patient's rights and the days allowed to answer. It also tells the patient they may complain to the Nigeria Data Protection Commission.",
  },
  {
    icon: ListChecks,
    tone: "green",
    title: "Retention that you set",
    body: "Medical records are kept for a period that your hospital sets with its counsel, ten years after last contact by default and longer for children. Nothing is deleted automatically. A record that reaches its limit is reviewed by compliance first, and the removal is itself recorded.",
  },
  {
    icon: Eye,
    tone: "amber",
    title: "Only what is needed",
    body: "People see the minimum their role requires, logs hold identifiers instead of clinical content, and the patient's own downloadable summary contains only what the portal holds.",
  },
  {
    icon: FileLock,
    tone: "pink",
    title: "Documented for your data protection officer",
    body: "A record of processing activities, a data protection impact assessment, a retention policy and a procedure for patient requests are maintained so that your officer and counsel can review them.",
  },
];

export const RESPONSIBILITY: { area: string; us: string; you: string }[] = [
  {
    area: "Accounts",
    us: "Require two-step sign-in for every user and revoke tokens when someone is deactivated.",
    you: "Invite only the right people, and deactivate leavers the same day.",
  },
  {
    area: "Roles and access",
    us: "Enforce each role on the server and record every refusal.",
    you: "Give each person the narrowest role their job needs, and review roles regularly.",
  },
  {
    area: "Break-glass",
    us: "Require a reason, limit the window and log every read.",
    you: "Have your compliance officer review each grant promptly.",
  },
  {
    area: "Patient rights",
    us: "Provide the portal, the request queue, the due dates and the records.",
    you: "Answer requests on time and decide each outcome with your officer.",
  },
  {
    area: "Retention and lawful bases",
    us: "Provide the settings and the review step.",
    you: "Set the periods and bases with your counsel.",
  },
  {
    area: "Devices and people",
    us: "Sign people out and protect each session.",
    you: "Keep staff devices updated, lock unattended screens and train your team.",
  },
  {
    area: "Breaches",
    us: "Detect, investigate and support you with the audit trail.",
    you: "As the data controller, notify the regulator and patients as the law requires.",
  },
];

export const ASSURANCE: { item: string; state: "built" | "golive"; note: string }[] = [
  {
    item: "Role and attribute access checks on every request",
    state: "built",
    note: "Tested against every role and every endpoint.",
  },
  {
    item: "Hospital separation",
    state: "built",
    note: "Proven by automated tests across the system.",
  },
  {
    item: "Immutable, hash-chained audit log",
    state: "built",
    note: "Enforced in the application and in the database.",
  },
  {
    item: "Independent penetration test",
    state: "golive",
    note: "Completed, with findings fixed, before real patient data is loaded.",
  },
  {
    item: "Backup restore test",
    state: "golive",
    note: "A restore is performed successfully before go-live and then repeated on a schedule.",
  },
  {
    item: "Data protection impact assessment and legal review",
    state: "golive",
    note: "Completed with your data protection officer and counsel.",
  },
  {
    item: "Where patient data is stored",
    state: "golive",
    note: "Agreed with you in writing, against your residency requirements.",
  },
];

export const INCIDENTS: Point[] = [
  {
    icon: Siren,
    tone: "pink",
    title: "A written plan before it is needed",
    body: "Breach-response and incident-response procedures are written down, so the first hour of a problem is not spent deciding who does what.",
  },
  {
    icon: MagnifyingGlass,
    tone: "blue",
    title: "The audit trail shows what happened",
    body: "Because every access is recorded and the log is chained, an investigation can establish what was opened, by whom and when, and can check that the log itself has not been altered.",
  },
  {
    icon: Lifebuoy,
    tone: "green",
    title: "Backup and restore procedure",
    body: "Backing up and restoring the database is documented step by step, and a successful restore is completed before any real patient data is loaded.",
  },
  {
    icon: Bell,
    tone: "amber",
    title: "Help meeting your notification duty",
    body: "As the data controller, your hospital decides whether a notification to the regulator or to patients is required. We provide the evidence and the support to do it within the time the law allows.",
  },
];

export const SECTIONS: Section[] = [
  {
    id: "approach",
    nav: "Our approach",
    eyebrow: "Our approach",
    title: "Five rules behind every decision",
    lead: "Health records are among the most sensitive information a person has. These principles shape how the whole system is built.",
    points: PRINCIPLES,
  },
  {
    id: "sign-in",
    nav: "Signing in",
    eyebrow: "Authentication",
    title: "Only the right people get in",
    lead: "A stolen password alone is never enough. Every account is protected by a second step, and the actions that matter most ask again.",
    points: SIGN_IN,
  },
  {
    id: "access",
    nav: "Who sees what",
    eyebrow: "Access control",
    title: "Each person sees only their part",
    lead: "Every role, from doctor to patient, is checked on the server on every request. Where a rule says something stays private, it stays private, even from people with wide authority.",
    points: ACCESS,
  },
  {
    id: "audit",
    nav: "Audit trail",
    eyebrow: "Accountability",
    title: "A record of every access that nobody can rewrite",
    lead: "When a patient, a regulator or your own board asks who saw a record, you can answer with evidence.",
    points: AUDIT,
  },
  {
    id: "protection",
    nav: "Protecting data",
    eyebrow: "Data protection in practice",
    title: "Safe in storage, in transit and in use",
    lead: "Technical protections that work quietly in the background, whatever anyone clicks.",
    points: PROTECTION,
  },
  {
    id: "defences",
    nav: "Application defences",
    eyebrow: "Application security",
    title: "Built to resist the common attacks",
    lead: "The everyday defences that stop automated abuse and mistakes before they reach patient data.",
    points: DEFENCES,
  },
  {
    id: "safety",
    nav: "Safety and integrity",
    eyebrow: "Clinical and financial integrity",
    title: "Records you can trust as evidence",
    lead: "Security is also about the data being right. These controls protect patients and protect your hospital.",
    points: SAFETY,
  },
  {
    id: "data-protection",
    nav: "Patient rights and the law",
    eyebrow: "Data protection law",
    title: "Designed around the Nigeria Data Protection Act 2023",
    lead: "The Act is the main frame for the product, with HIPAA and GDPR used as benchmarks. Patient rights, lawful bases and retention are built in, so your hospital can meet its duties without improvising.",
    points: DATA_PROTECTION,
  },
];
