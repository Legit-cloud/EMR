import { http, HttpResponse } from "msw";

import type { Schemas } from "@/lib/api";

/**
 * The platform console API (apps/platform_admin), for tests and mock mode. Synthetic hospitals,
 * plans and prices only. Sign in as owner.platform (authenticator code 123456).
 */
type Hospital = Schemas["Hospital"];
type Detail = Schemas["HospitalDetail"];
type Plan = Schemas["Plan"];
type Settings = Schemas["PlatformSettings"];
type Writable<T> = { -readonly [K in keyof T]: T[K] };

const error = (status: number, code: string, message: string) =>
  HttpResponse.json({ error: { code, message, details: {} } }, { status });

const NOW = Date.UTC(2026, 11, 21, 12);
const day = (daysAgo: number) => new Date(NOW - daysAgo * 86_400_000).toISOString();
const date = (daysAhead: number) =>
  new Date(NOW + daysAhead * 86_400_000).toISOString().slice(0, 10);

export const COUNTRIES: Schemas["Country"][] = [
  { code: "NG", name: "Nigeria", currency: "NGN", timezone: "Africa/Lagos" },
  { code: "GH", name: "Ghana", currency: "GHS", timezone: "Africa/Accra" },
  { code: "KE", name: "Kenya", currency: "KES", timezone: "Africa/Nairobi" },
  { code: "ZA", name: "South Africa", currency: "ZAR", timezone: "Africa/Johannesburg" },
  { code: "GB", name: "United Kingdom", currency: "GBP", timezone: "Europe/London" },
];

const PLANS: Plan[] = [
  {
    id: "7a1f0000-0000-4000-8000-000000000001",
    code: "clinic",
    name: "Clinic",
    description: "For clinics with up to 10 staff.",
    monthly_price_minor: 15_000_000,
    currency: "NGN",
    included_staff: 10,
    is_active: true,
    hospitals: 0,
  },
  {
    id: "7a1f0000-0000-4000-8000-000000000002",
    code: "hospital",
    name: "Hospital",
    description: "Wards, pharmacy and diagnostics.",
    monthly_price_minor: 60_000_000,
    currency: "NGN",
    included_staff: 100,
    is_active: true,
    hospitals: 0,
  },
  {
    id: "7a1f0000-0000-4000-8000-000000000003",
    code: "hospital-gh",
    name: "Hospital (Ghana)",
    description: "Priced in cedis.",
    monthly_price_minor: 450_000,
    currency: "GHS",
    included_staff: 100,
    is_active: true,
    hospitals: 0,
  },
  {
    id: "7a1f0000-0000-4000-8000-000000000004",
    code: "clinic-ke",
    name: "Clinic (Kenya)",
    description: "Priced in shillings.",
    monthly_price_minor: 4_500_000,
    currency: "KES",
    included_staff: 10,
    is_active: true,
    hospitals: 0,
  },
];

type Spec = {
  name: string;
  city: string;
  country: string;
  stage: Hospital["stage"];
  staff: number;
  patients: number;
  visits: number;
  lastActive: number | null;
  signedUp: number;
  plan?: [string, string, number | null];
  off?: boolean;
  health: number;
};

const SPECS: Spec[] = [
  {
    name: "Sunrise Clinic",
    city: "Lagos",
    country: "NG",
    stage: "live",
    staff: 24,
    patients: 3180,
    visits: 912,
    lastActive: 0,
    signedUp: 80,
    plan: ["clinic", "active", 12],
    health: 100,
  },
  {
    name: "Greenfield Hospital",
    city: "Abuja",
    country: "NG",
    stage: "live",
    staff: 61,
    patients: 9422,
    visits: 2310,
    lastActive: 0,
    signedUp: 130,
    plan: ["hospital", "active", 5],
    health: 100,
  },
  {
    name: "Harbour Medical Centre",
    city: "Port Harcourt",
    country: "NG",
    stage: "live",
    staff: 38,
    patients: 4104,
    visits: 1187,
    lastActive: 1,
    signedUp: 70,
    plan: ["hospital", "past_due", -3],
    health: 100,
  },
  {
    name: "Cedar Family Practice",
    city: "Ibadan",
    country: "NG",
    stage: "live",
    staff: 4,
    patients: 812,
    visits: 6,
    lastActive: 41,
    signedUp: 60,
    plan: ["clinic", "active", 20],
    health: 15,
  },
  {
    name: "Korle Bu Specialist",
    city: "Accra",
    country: "GH",
    stage: "live",
    staff: 33,
    patients: 5210,
    visits: 1480,
    lastActive: 0,
    signedUp: 55,
    plan: ["hospital-gh", "active", 8],
    health: 100,
  },
  {
    name: "Kumasi Women's Centre",
    city: "Kumasi",
    country: "GH",
    stage: "live",
    staff: 12,
    patients: 1630,
    visits: 340,
    lastActive: 2,
    signedUp: 40,
    plan: ["hospital-gh", "trialing", 14],
    health: 90,
  },
  {
    name: "Westlands Family Clinic",
    city: "Nairobi",
    country: "KE",
    stage: "live",
    staff: 9,
    patients: 1190,
    visits: 205,
    lastActive: 1,
    signedUp: 33,
    plan: ["clinic-ke", "active", 27],
    health: 85,
  },
  {
    name: "Lakeside Women's Clinic",
    city: "Enugu",
    country: "NG",
    stage: "setting_up",
    staff: 4,
    patients: 0,
    visits: 0,
    lastActive: 3,
    signedUp: 12,
    health: 22,
  },
  {
    name: "Northgate Specialist Hospital",
    city: "Kano",
    country: "NG",
    stage: "setting_up",
    staff: 7,
    patients: 41,
    visits: 12,
    lastActive: 10,
    signedUp: 19,
    health: 37,
  },
  {
    name: "Table Bay Clinic",
    city: "Cape Town",
    country: "ZA",
    stage: "not_started",
    staff: 1,
    patients: 0,
    visits: 0,
    lastActive: null,
    signedUp: 1,
    health: 0,
  },
  {
    name: "Old Mill Diagnostics",
    city: "Lagos",
    country: "NG",
    stage: "live",
    staff: 14,
    patients: 1976,
    visits: 0,
    lastActive: 21,
    signedUp: 150,
    plan: ["clinic", "cancelled", null],
    off: true,
    health: 0,
  },
];

type State = {
  hospitals: Detail[];
  plans: Plan[];
  notes: Record<string, Schemas["Note"][]>;
  actions: Schemas["Activity"][];
  settings: Settings;
  tickets: Schemas["TicketDetail"][];
  flags: Writable<Schemas["FeatureFlag"]>[];
  team: Schemas["TeamMember"][];
  notices: Writable<Schemas["Announcement"]>[];
};

function seed(): State {
  const plans = PLANS.map((p) => ({ ...p }));
  const hospitals = SPECS.map((s, i): Detail => {
    const country = COUNTRIES.find((c) => c.code === s.country)!;
    const plan = s.plan ? plans.find((p) => p.code === s.plan![0]) : undefined;
    const label: Hospital["health_label"] = s.off
      ? "off"
      : s.stage !== "live"
        ? "onboarding"
        : s.health >= 70
          ? "healthy"
          : s.health >= 40
            ? "steady"
            : "at_risk";
    const slug = s.name.toLowerCase().replace(/[^a-z]+/g, "");
    return {
      id: `5b1f0000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
      name: s.name,
      slug,
      city: s.city,
      facility_type: "hospital",
      is_active: !s.off,
      stage: s.stage,
      created_at: day(s.signedUp),
      last_active: s.lastActive === null ? null : day(s.lastActive),
      staff: s.staff,
      patients: s.patients,
      appointments_30d: s.visits,
      departments: Math.max(1, Math.round(s.staff / 6)),
      modules: s.stage === "live" ? ["appointments", "billing", "pharmacy"] : ["appointments"],
      country: s.country,
      country_name: country.name,
      timezone: country.timezone,
      currency: country.currency,
      plan_name: plan?.name ?? "",
      subscription_status: s.plan?.[1] ?? "",
      renews_on: s.plan?.[2] != null ? date(s.plan[2]) : null,
      health: s.health,
      health_label: label,
      administrators: [
        {
          id: `5b1f1111-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
          name: "Ada Admin",
          email: `admin@${slug}.example.test`,
          is_active: true,
          last_login: s.stage === "not_started" ? null : day(s.lastActive ?? 1),
        },
      ],
      subscription: plan
        ? {
            plan: plan.id,
            plan_name: plan.name,
            status: s.plan![1],
            started_on: date(-s.signedUp),
            renews_on: s.plan![2] != null ? date(s.plan![2]) : null,
            monthly_price_minor: plan.monthly_price_minor,
            currency: plan.currency,
          }
        : null,
    };
  });
  return {
    hospitals,
    plans,
    tickets: [
      {
        id: "7c1f0000-0000-4000-8000-000000000001",
        subject: "Invoices will not print",
        status: "open",
        priority: "urgent",
        hospital_id: hospitals[0].id,
        hospital: hospitals[0].name,
        created_by: "Bisi Finance",
        created_at: day(1),
        last_activity_at: day(1),
        messages: 1,
        thread: [
          {
            id: "7c1f0000-0000-4000-8000-0000000000a1",
            body: "The print button does nothing on the invoice screen since this morning.",
            from_platform: false,
            author: "Bisi Finance",
            created_at: day(1),
          },
        ],
      },
      {
        id: "7c1f0000-0000-4000-8000-000000000002",
        subject: "Add a second facility",
        status: "pending",
        priority: "normal",
        hospital_id: hospitals[1].id,
        hospital: hospitals[1].name,
        created_by: "Ada Admin",
        created_at: day(4),
        last_activity_at: day(3),
        messages: 2,
        thread: [
          {
            id: "7c1f0000-0000-4000-8000-0000000000b1",
            body: "We are opening a branch next month. How do we add it?",
            from_platform: false,
            author: "Ada Admin",
            created_at: day(4),
          },
          {
            id: "7c1f0000-0000-4000-8000-0000000000b2",
            body: "You can add it under Manage, then Facilities. Tell us if it is not there.",
            from_platform: true,
            author: "Platform team",
            created_at: day(3),
          },
        ],
      },
    ],
    flags: [
      {
        id: "7d1f0000-0000-4000-8000-000000000001",
        key: "new-billing",
        name: "New billing screen",
        description: "The redesigned invoice screen.",
        enabled: false,
        overrides: [{ hospital_id: hospitals[0].id, hospital: hospitals[0].name, enabled: true }],
      },
    ],
    team: [
      {
        id: "8a5e2f8c-0000-4000-8000-000000000001",
        name: "Platform Owner",
        username: "owner.platform",
        email: "owner@example.test",
        is_active: true,
        last_login: day(0),
        has_authenticator: true,
        role: "owner",
      },
      {
        id: "8a5e2f8c-0000-4000-8000-000000000002",
        name: "Support Lead",
        username: "support.lead",
        email: "support@example.test",
        is_active: true,
        last_login: day(2),
        has_authenticator: true,
        role: "support",
      },
      {
        id: "8a5e2f8c-0000-4000-8000-000000000003",
        name: "New Engineer",
        username: "new.engineer",
        email: "engineer@example.test",
        is_active: true,
        last_login: null,
        has_authenticator: false,
        role: "finance",
      },
    ],
    settings: {
      support_email: "support@example.test",
      default_country: "NG",
      default_trial_days: 14,
      self_signup_open: true,
      updated_at: null,
    },
    notes: {},
    actions: [],
    notices: [
      {
        id: "9c1f0000-0000-4000-8000-000000000001",
        title: "Planned maintenance on Sunday",
        body: "The system will be unavailable from 02:00 to 03:00 WAT while we upgrade.",
        severity: "maintenance",
        country: "NG",
        starts_at: day(1),
        ends_at: date(3) + "T03:00:00Z",
        ended_at: null,
        live: true,
      },
    ],
  };
}

let state = seed();
export function resetPlatformMocks(): void {
  state = seed();
}
export const platformActions = () => state.actions;

const summary = ({ administrators: _a, subscription: _s, ...row }: Detail): Hospital => row;
const find = (id: string) => state.hospitals.find((h) => h.id === id);

function record(
  what: string,
  name: string,
  objectId: string,
  reason = "",
  details: Record<string, unknown> = {},
) {
  state.actions.unshift({
    id: crypto.randomUUID(),
    occurred_at: new Date().toISOString(),
    actor: "owner.platform",
    what,
    hospital_id: objectId,
    reason,
    details: { name, ...details },
  });
}

function plansWithCounts(): Plan[] {
  return state.plans.map((p) => ({
    ...p,
    hospitals: state.hospitals.filter((h) => h.is_active && h.subscription?.plan === p.id).length,
  }));
}

function regions(): Schemas["Region"][] {
  const by = new Map<string, Schemas["Region"]>();
  for (const h of state.hospitals) {
    const c =
      by.get(h.country) ??
      ({
        country: h.country,
        name: h.country_name,
        currency: h.currency,
        timezone: h.timezone,
        hospitals: 0,
        live: 0,
        switched_off: 0,
        staff: 0,
        patients: 0,
        appointments_30d: 0,
      } satisfies Schemas["Region"]);
    c.hospitals += 1;
    if (h.is_active && h.stage === "live") c.live += 1;
    if (!h.is_active) c.switched_off += 1;
    else {
      c.staff += h.staff;
      c.patients += h.patients;
      c.appointments_30d += h.appointments_30d;
    }
    by.set(h.country, c);
  }
  return [...by.values()].sort((a, b) => b.hospitals - a.hospitals || a.name.localeCompare(b.name));
}

function revenue(): Schemas["Revenue"] {
  const sum = (status: string) => {
    const lines = new Map<string, number>();
    for (const h of state.hospitals) {
      if (h.is_active && h.subscription?.status === status) {
        lines.set(
          h.subscription.currency,
          (lines.get(h.subscription.currency) ?? 0) + h.subscription.monthly_price_minor,
        );
      }
    }
    return [...lines]
      .map(([currency, minor]) => ({ currency, minor }))
      .sort((a, b) => a.currency.localeCompare(b.currency));
  };
  const count = (status: string) =>
    state.hospitals.filter((h) => h.is_active && h.subscription?.status === status).length;
  return {
    mrr: sum("active"),
    past_due_value: sum("past_due"),
    active: count("active"),
    trialing: count("trialing"),
    past_due: count("past_due"),
    without_plan: state.hospitals.filter((h) => h.is_active && !h.subscription).length,
  };
}

export const platformHandlers = [
  http.get("*/api/platform/overview/", () => {
    const on = state.hospitals.filter((h) => h.is_active);
    const count = (stage: Hospital["stage"]) => on.filter((h) => h.stage === stage).length;
    const monthly = [1, 2, 1, 3, 2, 3];
    let total = state.hospitals.length - monthly.reduce((a, b) => a + b, 0);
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
        countries: new Set(on.map((h) => h.country)).size,
      },
      revenue: revenue(),
      stages: [
        { stage: "not_started", count: count("not_started") },
        { stage: "setting_up", count: count("setting_up") },
        { stage: "live", count: count("live") },
      ],
      growth: ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"].map((month, i) => {
        total += monthly[i];
        return { month, new: monthly[i], total };
      }),
      needs_attention: on
        .filter(
          (h) =>
            h.stage === "setting_up" &&
            h.last_active &&
            Date.parse(h.last_active) < NOW - 5 * 86_400_000,
        )
        .map(summary),
      at_risk: on.filter((h) => h.health_label === "at_risk").map(summary),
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
      regions: regions().slice(0, 6),
    });
  }),

  http.get("*/api/platform/hospitals/", ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const country = url.searchParams.get("country");
    const q = (url.searchParams.get("q") ?? "").toLowerCase();
    const rows = state.hospitals.filter((h) => {
      const bucket = !h.is_active ? "off" : h.stage === "live" ? "live" : "setup";
      return (
        (!status || bucket === status) &&
        (!country || h.country === country) &&
        (!q || `${h.name} ${h.city} ${h.country_name}`.toLowerCase().includes(q))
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
    const country = COUNTRIES.find((c) => c.code === (body.country ?? "NG")) ?? COUNTRIES[0];
    const n = state.hospitals.length + 1;
    const created: Detail = {
      id: `5b1f0000-0000-4000-8000-${String(n).padStart(12, "0")}`,
      name: body.name,
      slug: body.name.toLowerCase().replace(/[^a-z]+/g, ""),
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
      country: country.code,
      country_name: country.name,
      timezone: country.timezone,
      currency: country.currency,
      plan_name: "",
      subscription_status: "",
      renews_on: null,
      health: 0,
      health_label: "onboarding",
      subscription: null,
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
    record("organisation.provision", created.name, created.id);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.get("*/api/platform/hospitals/:id/sign-ins/", () =>
    HttpResponse.json([
      {
        id: "7e1f0000-0000-4000-8000-000000000001",
        occurred_at: day(0),
        person: "bisi.finance",
        succeeded: true,
        ip_address: "41.58.10.7",
        location: "Lagos, Lagos, NG",
        user_agent: "Mozilla/5.0 (Windows NT 10.0) Firefox/130.0",
      },
      {
        id: "7e1f0000-0000-4000-8000-000000000002",
        occurred_at: day(1),
        person: "bisi.finance",
        succeeded: false,
        ip_address: "102.89.2.4",
        location: "",
        user_agent: "",
      },
    ]),
  ),

  http.get("*/api/accounts/auth/sign-ins/", () =>
    HttpResponse.json([
      {
        id: "7e1f0000-0000-4000-8000-000000000003",
        occurred_at: day(0),
        outcome: "allowed",
        succeeded: true,
        ip_address: "41.58.10.7",
        location: "Abuja, FCT, NG",
        user_agent: "Mozilla/5.0 (Macintosh; Intel Mac OS X) Chrome/130.0 Safari/537.36",
      },
    ]),
  ),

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
      hospital.health_label = hospital.is_active ? "steady" : "off";
      record(`organisation.switch_${way}`, hospital.name, hospital.id, reason.trim());
      return HttpResponse.json(hospital);
    }),
  ),

  http.put("*/api/platform/hospitals/:id/subscription/", async ({ params, request }) => {
    const hospital = find(String(params.id));
    if (!hospital) return error(404, "not_found", "That hospital does not exist.");
    const body = (await request.json()) as Schemas["SubscriptionInputRequest"];
    const plan = state.plans.find((p) => p.id === body.plan && p.is_active);
    if (!plan) return error(400, "platform_error", "Choose a plan that is on sale.");
    hospital.subscription = {
      plan: plan.id,
      plan_name: plan.name,
      status: body.status,
      started_on: hospital.subscription?.started_on ?? date(0),
      renews_on: body.renews_on ?? null,
      monthly_price_minor: plan.monthly_price_minor,
      currency: plan.currency,
    };
    hospital.plan_name = plan.name;
    hospital.subscription_status = body.status;
    hospital.renews_on = body.renews_on ?? null;
    record("organisation.subscription", hospital.name, hospital.id, "", {
      plan: plan.name,
      status: body.status,
    });
    return HttpResponse.json(hospital);
  }),

  http.post("*/api/platform/hospitals/:id/administrators/:user/resend-invite/", ({ params }) => {
    const hospital = find(String(params.id));
    const admin = hospital?.administrators.find((a) => a.id === params.user);
    if (!hospital || !admin) return error(404, "not_found", "That administrator does not exist.");
    if (admin.last_login)
      return error(400, "platform_error", "This administrator has already signed in.");
    record("organisation.resend_invite", hospital.name, hospital.id, "", {
      administrator: admin.email,
    });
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
    record("organisation.note", hospital.name, hospital.id);
    return HttpResponse.json(note, { status: 201 });
  }),

  http.get("*/api/platform/regions/", () => HttpResponse.json(regions())),
  http.get("*/api/platform/countries/", () => HttpResponse.json(COUNTRIES)),

  http.get("*/api/platform/plans/", () => HttpResponse.json(plansWithCounts())),

  http.post("*/api/platform/plans/", async ({ request }) => {
    const body = (await request.json()) as Schemas["PlanRequest"];
    if (state.plans.some((p) => p.code === body.code)) {
      return error(400, "platform_error", "A plan with that code already exists.");
    }
    const plan: Plan = {
      id: crypto.randomUUID(),
      code: body.code,
      name: body.name,
      description: body.description ?? "",
      monthly_price_minor: body.monthly_price_minor,
      currency: body.currency.toUpperCase(),
      included_staff: body.included_staff ?? null,
      is_active: true,
      hospitals: 0,
    };
    state.plans.push(plan);
    record("plan.create", plan.name, plan.id);
    return HttpResponse.json(plan, { status: 201 });
  }),

  http.patch("*/api/platform/plans/:id/", async ({ params, request }) => {
    const plan = state.plans.find((p) => p.id === params.id);
    if (!plan) return error(404, "not_found", "That plan does not exist.");
    Object.assign(plan, await request.json());
    record("plan.update", plan.name, plan.id);
    return HttpResponse.json(plan);
  }),

  http.get("*/api/platform/renewals/", () =>
    HttpResponse.json(
      state.hospitals
        .filter(
          (h) => h.is_active && h.subscription?.renews_on && h.subscription.status !== "cancelled",
        )
        .filter(
          (h) =>
            Date.parse(h.subscription!.renews_on!) <= NOW + 30 * 86_400_000 &&
            Date.parse(h.subscription!.renews_on!) >= NOW - 86_400_000,
        )
        .map((h) => ({
          hospital_id: h.id,
          hospital: h.name,
          plan_name: h.subscription!.plan_name,
          status: h.subscription!.status,
          renews_on: h.subscription!.renews_on!,
          monthly_price_minor: h.subscription!.monthly_price_minor,
          currency: h.subscription!.currency,
        }))
        .sort((a, b) => a.renews_on.localeCompare(b.renews_on)),
    ),
  ),

  http.get("*/api/platform/announcements/current/", () =>
    HttpResponse.json(
      state.notices
        .filter((n) => n.live)
        .map(({ id, title, body, severity }) => ({ id, title, body, severity })),
    ),
  ),

  http.get("*/api/platform/announcements/", () => HttpResponse.json(state.notices)),

  http.post("*/api/platform/announcements/", async ({ request }) => {
    const body = (await request.json()) as Schemas["AnnouncementInputRequest"];
    const starts = body.starts_at ?? new Date().toISOString();
    if (body.ends_at && Date.parse(body.ends_at) <= Date.parse(starts)) {
      return error(400, "platform_error", "The end must be after the start.");
    }
    const notice: Schemas["Announcement"] = {
      id: crypto.randomUUID(),
      title: body.title,
      body: body.body,
      severity: body.severity ?? "info",
      country: body.country ?? "",
      starts_at: starts,
      ends_at: body.ends_at ?? null,
      ended_at: null,
      live: Date.parse(starts) <= Date.now(),
    };
    state.notices.unshift(notice);
    record("announcement.publish", notice.title, notice.id);
    return HttpResponse.json(notice, { status: 201 });
  }),

  http.post("*/api/platform/announcements/:id/end/", ({ params }) => {
    const notice = state.notices.find((n) => n.id === params.id);
    if (!notice) return error(404, "not_found", "That announcement does not exist.");
    notice.ended_at = new Date().toISOString();
    notice.live = false;
    record("announcement.end", notice.title, notice.id);
    return HttpResponse.json(notice);
  }),

  http.get("*/api/platform/health/", () =>
    HttpResponse.json<Schemas["SystemHealth"]>({
      status: "degraded",
      checked_at: new Date().toISOString(),
      checks: [
        { name: "Database", status: "ok", detail: "Answering", ms: 4 },
        { name: "Cache and queue", status: "ok", detail: "Answering", ms: 2 },
        {
          name: "Email delivery",
          status: "degraded",
          detail: "2 failed, 3 waiting, 148 in the last 24 hours",
          ms: null,
        },
      ],
    }),
  ),

  http.get("*/api/platform/settings/", () => HttpResponse.json(state.settings)),

  http.put("*/api/platform/settings/", async ({ request }) => {
    const body = (await request.json()) as Omit<Settings, "updated_at">;
    if (!COUNTRIES.some((c) => c.code === body.default_country)) {
      return error(400, "platform_error", "Choose a country from the list.");
    }
    if (body.default_trial_days < 0 || body.default_trial_days > 90) {
      return error(400, "platform_error", "A trial runs from 0 to 90 days.");
    }
    state.settings = {
      ...body,
      support_email: body.support_email.trim().toLowerCase(),
      updated_at: new Date().toISOString(),
    };
    record("settings.update", "Platform settings", "settings");
    return HttpResponse.json(state.settings);
  }),

  http.post("*/api/accounts/auth/change-password/", async ({ request }) => {
    const b = (await request.json()) as {
      current_password: string;
      new_password: string;
      otp_token: string;
    };
    if (b.otp_token !== "123456") {
      return error(400, "invalid_step_up", "That code is not valid. Check the app and try again.");
    }
    if (b.current_password !== "synthetic-password-1") {
      return error(400, "wrong_password", "Your current password is not right.");
    }
    if (b.new_password.length < 12) {
      return error(
        400,
        "domain_error",
        "This password is too short. It must contain at least 12 characters.",
      );
    }
    if (b.new_password === b.current_password) {
      return error(400, "domain_error", "Choose a password you have not used just now.");
    }
    return new HttpResponse(null, { status: 204 });
  }),

  http.post("*/api/platform/team/", async ({ request }) => {
    const b = (await request.json()) as {
      email: string;
      first_name: string;
      last_name: string;
      role?: string;
    };
    const email = b.email.trim().toLowerCase();
    if (state.team.some((m) => m.email === email)) {
      return error(400, "platform_error", "That email address already belongs to another account.");
    }
    const member = {
      id: crypto.randomUUID(),
      name: `${b.first_name} ${b.last_name}`.trim(),
      username: email,
      email,
      is_active: true,
      last_login: null,
      has_authenticator: false,
      role: b.role ?? "support",
    };
    state.team.push(member);
    record("team.invite", email, member.id);
    return HttpResponse.json(member, { status: 201 });
  }),

  http.post("*/api/platform/team/:id/resend-invite/", ({ params }) => {
    const member = state.team.find((m) => m.id === params.id);
    if (!member) return error(404, "not_found", "That person is not on the platform team.");
    if (member.last_login)
      return error(400, "platform_error", "This person has already signed in.");
    record("team.resend_invite", member.email, member.id);
    return new HttpResponse(null, { status: 204 });
  }),

  http.get("*/api/platform/team/", () => HttpResponse.json(state.team)),

  http.put("*/api/platform/team/:id/access/", async ({ params, request }) => {
    const member = state.team.find((m) => m.id === params.id);
    const b = (await request.json()) as { active: boolean; reason: string };
    if (!member) return error(404, "not_found", "That person is not on the platform team.");
    if (member.username === "owner.platform") {
      return error(400, "domain_error", "You cannot switch off your own access.");
    }
    if ((b.reason ?? "").trim().length < 5) {
      return error(400, "reason_required", "Say why, in a few words. It is kept on record.");
    }
    member.is_active = b.active;
    record(b.active ? "team.switch_on" : "team.switch_off", member.email, member.id, b.reason);
    return new HttpResponse(null, { status: 204 });
  }),

  http.put("*/api/platform/team/:id/role/", async ({ params, request }) => {
    const member = state.team.find((m) => m.id === params.id);
    const b = (await request.json()) as { role: string };
    if (!member) return error(404, "not_found", "That person is not on the platform team.");
    if (member.username === "owner.platform") {
      return error(400, "domain_error", "You cannot change your own role.");
    }
    member.role = b.role;
    record("team.role", member.email, member.id);
    return new HttpResponse(null, { status: 204 });
  }),

  http.get("*/api/platform/tickets/", ({ request }) => {
    const status = new URL(request.url).searchParams.get("status");
    return HttpResponse.json(
      state.tickets
        .filter((t) => !status || t.status === status)
        .map(({ thread: _t, ...row }) => row),
    );
  }),

  http.get("*/api/platform/tickets/:id/", ({ params }) => {
    const t = state.tickets.find((x) => x.id === params.id);
    return t ? HttpResponse.json(t) : error(404, "not_found", "That ticket does not exist.");
  }),

  http.post("*/api/platform/tickets/:id/reply/", async ({ params, request }) => {
    const t = state.tickets.find((x) => x.id === params.id);
    const b = (await request.json()) as { body: string; status: string };
    if (!t) return error(404, "not_found", "That ticket does not exist.");
    if (!b.body.trim()) return error(400, "platform_error", "Write the reply.");
    t.thread.push({
      id: crypto.randomUUID(),
      body: b.body.trim(),
      from_platform: true,
      author: "Platform team",
      created_at: new Date().toISOString(),
    });
    t.messages = t.thread.length;
    t.status = b.status;
    t.last_activity_at = new Date().toISOString();
    record("ticket.reply", t.subject, t.id);
    return HttpResponse.json(t);
  }),

  http.put("*/api/platform/tickets/:id/", async ({ params, request }) => {
    const t = state.tickets.find((x) => x.id === params.id);
    const b = (await request.json()) as { status: string };
    if (!t) return error(404, "not_found", "That ticket does not exist.");
    t.status = b.status;
    record("ticket.status", t.subject, t.id);
    return HttpResponse.json(t);
  }),

  http.get("*/api/platform/support/tickets/", () =>
    HttpResponse.json(
      state.tickets
        .filter((t) => t.hospital_id === state.hospitals[0].id)
        .map(({ thread: _t, ...row }) => row),
    ),
  ),

  http.post("*/api/platform/support/tickets/", async ({ request }) => {
    const b = (await request.json()) as { subject: string; body: string; priority?: string };
    if (!b.subject.trim() || !b.body.trim()) {
      return error(400, "platform_error", "Write the subject.");
    }
    const created = {
      id: crypto.randomUUID(),
      subject: b.subject.trim(),
      status: "open",
      priority: b.priority ?? "normal",
      hospital_id: state.hospitals[0].id,
      hospital: state.hospitals[0].name,
      created_by: "Bisi Finance",
      created_at: new Date().toISOString(),
      last_activity_at: new Date().toISOString(),
      messages: 1,
      thread: [
        {
          id: crypto.randomUUID(),
          body: b.body.trim(),
          from_platform: false,
          author: "Bisi Finance",
          created_at: new Date().toISOString(),
        },
      ],
    };
    state.tickets.unshift(created);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.get("*/api/platform/support/tickets/:id/", ({ params }) => {
    const t = state.tickets.find(
      (x) => x.id === params.id && x.hospital_id === state.hospitals[0].id,
    );
    return t ? HttpResponse.json(t) : error(404, "not_found", "That request does not exist.");
  }),

  http.post("*/api/platform/support/tickets/:id/reply/", async ({ params, request }) => {
    const t = state.tickets.find((x) => x.id === params.id);
    const b = (await request.json()) as { body: string };
    if (!t) return error(404, "not_found", "That request does not exist.");
    t.thread.push({
      id: crypto.randomUUID(),
      body: b.body.trim(),
      from_platform: false,
      author: "Bisi Finance",
      created_at: new Date().toISOString(),
    });
    t.messages = t.thread.length;
    t.status = "open";
    return HttpResponse.json(t);
  }),

  http.get("*/api/platform/support/info/", () =>
    HttpResponse.json({ support_email: state.settings.support_email }),
  ),

  http.get("*/api/platform/features/current/", () =>
    HttpResponse.json({
      keys: state.flags
        .filter(
          (f) =>
            f.overrides.find((o) => o.hospital_id === state.hospitals[0].id)?.enabled ?? f.enabled,
        )
        .map((f) => f.key),
    }),
  ),

  http.get("*/api/platform/flags/", () => HttpResponse.json(state.flags)),

  http.post("*/api/platform/flags/", async ({ request }) => {
    const b = (await request.json()) as { key: string; name: string; description?: string };
    if (!/^[a-z0-9_-]+$/.test(b.key)) {
      return error(400, "platform_error", "Use a short key of letters, numbers and dashes.");
    }
    if (state.flags.some((f) => f.key === b.key)) {
      return error(400, "platform_error", "A flag with that key already exists.");
    }
    const flag = {
      id: crypto.randomUUID(),
      key: b.key,
      name: b.name,
      description: b.description ?? "",
      enabled: false,
      overrides: [],
    };
    state.flags.push(flag);
    record("flag.create", flag.name, flag.id);
    return HttpResponse.json(flag, { status: 201 });
  }),

  http.patch("*/api/platform/flags/:id/", async ({ params, request }) => {
    const f = state.flags.find((x) => x.id === params.id);
    const b = (await request.json()) as { enabled: boolean };
    if (!f) return error(404, "not_found", "That flag does not exist.");
    f.enabled = b.enabled;
    record("flag.update", f.name, f.id);
    return HttpResponse.json(f);
  }),

  http.put("*/api/platform/flags/:id/hospitals/:hospital/", async ({ params, request }) => {
    const f = state.flags.find((x) => x.id === params.id);
    const h = find(String(params.hospital));
    const b = (await request.json()) as { enabled: boolean | null };
    if (!f || !h) return error(404, "not_found", "Not found.");
    f.overrides = f.overrides.filter((o) => o.hospital_id !== h.id);
    if (b.enabled !== null)
      f.overrides.push({ hospital_id: h.id, hospital: h.name, enabled: b.enabled });
    record("flag.override", f.name, f.id);
    return HttpResponse.json(f);
  }),

  http.post("*/api/platform/hospitals/:id/export/", ({ params }) => {
    const h = find(String(params.id));
    if (!h) return error(404, "not_found", "That hospital does not exist.");
    record("organisation.export", h.name, h.id);
    return HttpResponse.json({
      organisation: { name: h.name, country: h.country },
      subscription: h.subscription,
      people: h.administrators,
      notes: state.notes[h.id] ?? [],
      tickets: [],
      counts: { staff: h.staff, patients: h.patients },
    });
  }),

  http.get("*/api/platform/activity/", ({ request }) => {
    const hospital = new URL(request.url).searchParams.get("hospital");
    return HttpResponse.json(state.actions.filter((a) => !hospital || a.hospital_id === hospital));
  }),
];
