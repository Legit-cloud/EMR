import { http, HttpResponse } from "msw";

import type { Schemas } from "@/lib/api";

/**
 * The platform console API (apps/platform_admin), for tests and mock mode. Synthetic
 * hospitals only. Sign in as owner.platform (authenticator code 123456).
 */
type Hospital = Schemas["Hospital"];
type Detail = Schemas["HospitalDetail"];

const error = (status: number, code: string, message: string) =>
  HttpResponse.json({ error: { code, message, details: {} } }, { status });

const day = (daysAgo: number) =>
  new Date(Date.UTC(2026, 11, 21) - daysAgo * 86_400_000).toISOString();

function seed(): {
  hospitals: Detail[];
  notes: Record<string, Schemas["Note"][]>;
  actions: Schemas["Activity"][];
} {
  const make = (
    n: number,
    name: string,
    city: string,
    stage: Hospital["stage"],
    o: Partial<Detail> = {},
  ): Detail => ({
    id: `5b1f0000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    name,
    slug: name.toLowerCase().replaceAll(" ", "-"),
    city,
    facility_type: "hospital",
    is_active: true,
    stage,
    created_at: day(60),
    last_active: day(0),
    staff: 10,
    patients: 500,
    appointments_30d: 120,
    departments: 4,
    modules: ["appointments", "billing"],
    administrators: [
      {
        id: `5b1f1111-0000-4000-8000-${String(n).padStart(12, "0")}`,
        name: "Ada Admin",
        email: `admin@${name.toLowerCase().replaceAll(" ", "")}.example.test`,
        is_active: true,
        last_login: stage === "not_started" ? null : day(1),
      },
    ],
    ...o,
  });
  return {
    hospitals: [
      make(1, "Sunrise Clinic", "Lagos", "live", {
        staff: 24,
        patients: 3180,
        appointments_30d: 912,
      }),
      make(2, "Greenfield Hospital", "Abuja", "live", {
        staff: 61,
        patients: 9422,
        appointments_30d: 2310,
        modules: ["appointments", "billing", "pharmacy", "inpatient"],
      }),
      make(3, "Harbour Medical Centre", "Port Harcourt", "live", {
        staff: 38,
        patients: 4104,
        appointments_30d: 1187,
      }),
      make(4, "Lakeside Womens Clinic", "Enugu", "setting_up", {
        staff: 4,
        patients: 0,
        appointments_30d: 0,
        created_at: day(12),
        last_active: day(3),
      }),
      make(5, "Northgate Specialist Hospital", "Kano", "setting_up", {
        staff: 7,
        patients: 41,
        appointments_30d: 12,
        created_at: day(19),
        last_active: day(10),
      }),
      make(6, "Riverbend Health", "Calabar", "not_started", {
        staff: 1,
        patients: 0,
        appointments_30d: 0,
        created_at: day(1),
        last_active: null,
      }),
      make(7, "Old Mill Diagnostics", "Lagos", "live", {
        is_active: false,
        staff: 14,
        patients: 1976,
        appointments_30d: 0,
        last_active: day(21),
      }),
    ],
    notes: {},
    actions: [],
  };
}

let state = seed();
export function resetPlatformMocks(): void {
  state = seed();
}
export const platformActions = () => state.actions;

const summary = ({ administrators: _a, ...row }: Detail): Hospital => row;
const find = (id: string) => state.hospitals.find((h) => h.id === id);

function record(
  what: string,
  hospital: Detail,
  reason = "",
  details: Record<string, unknown> = {},
) {
  state.actions.unshift({
    id: crypto.randomUUID(),
    occurred_at: new Date().toISOString(),
    actor: "owner.platform",
    what,
    hospital_id: hospital.id,
    reason,
    details: { name: hospital.name, ...details },
  });
}

export const platformHandlers = [
  http.get("*/api/platform/overview/", () => {
    const on = state.hospitals.filter((h) => h.is_active);
    const count = (stage: Hospital["stage"]) => on.filter((h) => h.stage === stage).length;
    return HttpResponse.json<Schemas["Overview"]>({
      totals: {
        hospitals: state.hospitals.length,
        live: count("live"),
        setting_up: count("setting_up") + count("not_started"),
        switched_off: state.hospitals.length - on.length,
        staff: on.reduce((n, h) => n + h.staff, 0),
        patients: on.reduce((n, h) => n + h.patients, 0),
        appointments_30d: on.reduce((n, h) => n + h.appointments_30d, 0),
        pending_signups: 2,
      },
      stages: [
        { stage: "not_started", count: count("not_started") },
        { stage: "setting_up", count: count("setting_up") },
        { stage: "live", count: count("live") },
      ],
      signups: [
        { month: "2026-07", count: 1 },
        { month: "2026-08", count: 2 },
        { month: "2026-09", count: 1 },
        { month: "2026-10", count: 3 },
        { month: "2026-11", count: 2 },
        { month: "2026-12", count: 3 },
      ],
      needs_attention: on
        .filter((h) => h.stage === "setting_up" && h.name.startsWith("Northgate"))
        .map(summary),
      pending_signups: [
        {
          organisation_name: "Unity Maternity Home",
          contact_name: "Hauwa Dalyop",
          email: "hauwa@unity.example.test",
          requested_at: day(1),
          code_expired: false,
        },
        {
          organisation_name: "Palm Grove Clinic",
          contact_name: "Osas Igbinedion",
          email: "osas@palmgrove.example.test",
          requested_at: day(6),
          code_expired: true,
        },
      ],
    });
  }),

  http.get("*/api/platform/hospitals/", ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const q = (url.searchParams.get("q") ?? "").toLowerCase();
    const rows = state.hospitals.filter((h) => {
      const bucket = !h.is_active ? "off" : h.stage === "live" ? "live" : "setup";
      return (
        (!status || bucket === status) && (!q || `${h.name} ${h.city}`.toLowerCase().includes(q))
      );
    });
    return HttpResponse.json(rows.map(summary));
  }),

  http.post("*/api/platform/hospitals/", async ({ request }) => {
    const body = (await request.json()) as Schemas["ProvisionRequest"];
    if (
      state.hospitals.some((h) =>
        h.administrators.some((a) => a.email === body.admin_email.toLowerCase()),
      )
    ) {
      return error(400, "platform_error", "That email address already belongs to another account.");
    }
    const n = state.hospitals.length + 1;
    const created: Detail = {
      id: `5b1f0000-0000-4000-8000-${String(n).padStart(12, "0")}`,
      name: body.name,
      slug: body.name.toLowerCase().replaceAll(" ", "-"),
      city: "",
      facility_type: "",
      is_active: true,
      stage: "not_started",
      created_at: new Date().toISOString(),
      last_active: null,
      staff: 1,
      patients: 0,
      appointments_30d: 0,
      departments: 0,
      modules: [],
      administrators: [
        {
          id: crypto.randomUUID(),
          name: `${body.admin_first_name} ${body.admin_last_name}`,
          email: body.admin_email.toLowerCase(),
          is_active: true,
          last_login: null,
        },
      ],
    };
    state.hospitals.unshift(created);
    record("provision", created);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.get("*/api/platform/hospitals/:id/", ({ params }) => {
    const hospital = find(String(params.id));
    return hospital
      ? HttpResponse.json(hospital)
      : error(404, "not_found", "That hospital does not exist.");
  }),

  ...(["off", "on"] as const).map((way) =>
    http.post(`*/api/platform/hospitals/:id/switch-${way}/`, async ({ params, request }) => {
      const hospital = find(String(params.id));
      if (!hospital) return error(404, "not_found", "That hospital does not exist.");
      const { reason } = (await request.json()) as { reason: string };
      if ((reason ?? "").trim().length < 5) {
        return error(400, "reason_required", "Say why, in a few words. It is kept on record.");
      }
      hospital.is_active = way === "on";
      record(`switch_${way}`, hospital, reason.trim());
      return HttpResponse.json(hospital);
    }),
  ),

  http.post("*/api/platform/hospitals/:id/administrators/:user/resend-invite/", ({ params }) => {
    const hospital = find(String(params.id));
    const admin = hospital?.administrators.find((a) => a.id === params.user);
    if (!hospital || !admin) return error(404, "not_found", "That administrator does not exist.");
    if (admin.last_login)
      return error(400, "platform_error", "This administrator has already signed in.");
    record("resend_invite", hospital, "", { administrator: admin.email });
    return new HttpResponse(null, { status: 204 });
  }),

  http.get("*/api/platform/hospitals/:id/notes/", ({ params }) =>
    HttpResponse.json(state.notes[String(params.id)] ?? []),
  ),

  http.post("*/api/platform/hospitals/:id/notes/", async ({ params, request }) => {
    const hospital = find(String(params.id));
    const { body } = (await request.json()) as { body: string };
    if (!hospital) return error(404, "not_found", "That hospital does not exist.");
    if (!body.trim()) return error(400, "platform_error", "Write something first.");
    const note = {
      id: crypto.randomUUID(),
      body: body.trim(),
      author: "owner.platform",
      created_at: new Date().toISOString(),
    };
    (state.notes[hospital.id] ??= []).unshift(note);
    record("note", hospital);
    return HttpResponse.json(note, { status: 201 });
  }),

  http.get("*/api/platform/activity/", ({ request }) => {
    const hospital = new URL(request.url).searchParams.get("hospital");
    return HttpResponse.json(state.actions.filter((a) => !hospital || a.hospital_id === hospital));
  }),
];
