/**
 * Demo data for the platform console. Synthetic hospitals only: there is no platform API yet,
 * so the console runs on this list and keeps changes in the browser for the visit.
 */
export type SetupStage = "signed_up" | "verified" | "setting_up" | "live";

export const SETUP_STAGES: { value: SetupStage; label: string }[] = [
  { value: "signed_up", label: "Signed up" },
  { value: "verified", label: "Email verified" },
  { value: "setting_up", label: "Setting up" },
  { value: "live", label: "Live" },
];

export type Hospital = {
  id: string;
  name: string;
  city: string;
  admin: string;
  adminEmail: string;
  stage: SetupStage;
  /** False when the platform owner has switched the hospital off. */
  active: boolean;
  signedUp: string;
  lastActive: string | null;
  users: number;
  patients: number;
  appointments30d: number;
  departments: number;
  modules: string[];
};

/** The day the demo is set on, so figures do not drift. */
export const DEMO_TODAY = "2026-12-21";

export const DEMO_HOSPITALS: Hospital[] = [
  {
    id: "h-01",
    name: "Sunrise Clinic",
    city: "Lagos",
    admin: "Folake Adeyemi",
    adminEmail: "admin@sunrise.example.test",
    stage: "live",
    active: true,
    signedUp: "2026-09-03",
    lastActive: "2026-12-21",
    users: 24,
    patients: 3180,
    appointments30d: 912,
    departments: 6,
    modules: ["Appointments", "Billing", "Pharmacy", "Wards"],
  },
  {
    id: "h-02",
    name: "Greenfield Hospital",
    city: "Abuja",
    admin: "Chidi Okeke",
    adminEmail: "admin@greenfield.example.test",
    stage: "live",
    active: true,
    signedUp: "2026-08-12",
    lastActive: "2026-12-21",
    users: 61,
    patients: 9422,
    appointments30d: 2310,
    departments: 11,
    modules: ["Appointments", "Billing", "Pharmacy", "Wards", "Lab and scans"],
  },
  {
    id: "h-03",
    name: "Harbour Medical Centre",
    city: "Port Harcourt",
    admin: "Ibiene Brown",
    adminEmail: "admin@harbour.example.test",
    stage: "live",
    active: true,
    signedUp: "2026-10-01",
    lastActive: "2026-12-20",
    users: 38,
    patients: 4104,
    appointments30d: 1187,
    departments: 8,
    modules: ["Appointments", "Billing", "Pharmacy", "Lab and scans"],
  },
  {
    id: "h-04",
    name: "Cedar Family Practice",
    city: "Ibadan",
    admin: "Tolu Balogun",
    adminEmail: "admin@cedar.example.test",
    stage: "live",
    active: true,
    signedUp: "2026-10-19",
    lastActive: "2026-12-19",
    users: 9,
    patients: 812,
    appointments30d: 266,
    departments: 3,
    modules: ["Appointments", "Billing"],
  },
  {
    id: "h-05",
    name: "Lakeside Women's Clinic",
    city: "Enugu",
    admin: "Ngozi Eze",
    adminEmail: "admin@lakeside.example.test",
    stage: "setting_up",
    active: true,
    signedUp: "2026-12-09",
    lastActive: "2026-12-18",
    users: 4,
    patients: 0,
    appointments30d: 0,
    departments: 2,
    modules: ["Appointments"],
  },
  {
    id: "h-06",
    name: "Northgate Specialist Hospital",
    city: "Kano",
    admin: "Aminu Sani",
    adminEmail: "admin@northgate.example.test",
    stage: "setting_up",
    active: true,
    signedUp: "2026-12-02",
    lastActive: "2026-12-11",
    users: 7,
    patients: 41,
    appointments30d: 12,
    departments: 5,
    modules: ["Appointments", "Billing", "Wards"],
  },
  {
    id: "h-07",
    name: "Palm Grove Clinic",
    city: "Benin City",
    admin: "Osas Igbinedion",
    adminEmail: "admin@palmgrove.example.test",
    stage: "verified",
    active: true,
    signedUp: "2026-12-15",
    lastActive: "2026-12-15",
    users: 1,
    patients: 0,
    appointments30d: 0,
    departments: 0,
    modules: [],
  },
  {
    id: "h-08",
    name: "Riverbend Health",
    city: "Calabar",
    admin: "Effiong Etim",
    adminEmail: "admin@riverbend.example.test",
    stage: "signed_up",
    active: true,
    signedUp: "2026-12-20",
    lastActive: null,
    users: 1,
    patients: 0,
    appointments30d: 0,
    departments: 0,
    modules: [],
  },
  {
    id: "h-09",
    name: "Unity Maternity Home",
    city: "Jos",
    admin: "Hauwa Dalyop",
    adminEmail: "admin@unity.example.test",
    stage: "signed_up",
    active: true,
    signedUp: "2026-12-19",
    lastActive: null,
    users: 1,
    patients: 0,
    appointments30d: 0,
    departments: 0,
    modules: [],
  },
  {
    id: "h-10",
    name: "Old Mill Diagnostics",
    city: "Lagos",
    admin: "Segun Ajayi",
    adminEmail: "admin@oldmill.example.test",
    stage: "live",
    active: false,
    signedUp: "2026-07-22",
    lastActive: "2026-11-30",
    users: 14,
    patients: 1976,
    appointments30d: 0,
    departments: 4,
    modules: ["Appointments", "Billing", "Lab and scans"],
  },
];

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export type PlatformTotals = {
  hospitals: number;
  live: number;
  switchedOff: number;
  settingUp: number;
  users: number;
  patients: number;
  appointments30d: number;
};

export function totalsOf(hospitals: Hospital[]): PlatformTotals {
  const on = hospitals.filter((h) => h.active);
  return {
    hospitals: hospitals.length,
    live: on.filter((h) => h.stage === "live").length,
    switchedOff: hospitals.length - on.length,
    settingUp: on.filter((h) => h.stage !== "live").length,
    users: on.reduce((n, h) => n + h.users, 0),
    patients: on.reduce((n, h) => n + h.patients, 0),
    appointments30d: on.reduce((n, h) => n + h.appointments30d, 0),
  };
}

/** Hospitals that started setup but have been quiet for a week or more. */
export function stalledSetups(hospitals: Hospital[], today = DEMO_TODAY): Hospital[] {
  return hospitals.filter(
    (h) => h.active && h.stage !== "live" && daysBetween(h.lastActive ?? h.signedUp, today) >= 5,
  );
}
