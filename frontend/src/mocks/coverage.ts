import { http, HttpResponse } from "msw";

import type { Schemas } from "@/lib/api";

/** HMO and NHIS cover and the payer's approvals, shaped like apps/coverage. Synthetic data. */
type Membership = Schemas["Membership"];
type Approval = Schemas["Approval"];
type Mutable<T> = { -readonly [K in keyof T]: T[K] };

const INSURER = { id: "9a5e2f8c-0000-4000-8000-0000000007f1", name: "Synthetic HMO" };
const STEPS: Record<string, string> = {
  eligibility: "Eligibility check",
  consultation: "Consultation",
  laboratory: "Laboratory test",
  drugs: "Drugs",
};

type State = {
  membership: Mutable<Membership> | null;
  approvals: Mutable<Approval>[];
  /** What the screens sent, for tests to look at. */
  enrolled: Schemas["EnrolRequest"][];
  recorded: Schemas["ApprovalRequestRequest"][];
};

export const cover: State = { membership: null, approvals: [], enrolled: [], recorded: [] };

export const resetCoverageMocks = () => {
  cover.membership = null;
  cover.approvals = [];
  cover.enrolled = [];
  cover.recorded = [];
};

/** A patient who is already covered, for tests that start from there. */
export function coverPatient(status: Membership["status"] = "verified") {
  cover.membership = {
    id: "mem-1",
    patient: "p-1",
    insurer: INSURER.id,
    insurer_name: INSURER.name,
    insurer_kind: "hmo",
    member_number: "HYG-1001",
    plan_name: "Gold",
    relation: "principal",
    principal_name: "",
    employer: "Acme Ltd",
    primary_provider: "",
    coverage_bp_override: null,
    share_bp: 10_000,
    effective_from: null,
    expires_on: null,
    status,
    verified_at: status === "verified" ? new Date().toISOString() : null,
    ended_reason: "",
    created_at: new Date().toISOString(),
  };
}

function stepStates(): Schemas["StepState"][] {
  return Object.entries(STEPS).map(([step, label]) => {
    const approval = cover.approvals.find((a) => a.step === step && a.status === "approved");
    const verified = step === "eligibility" && cover.membership?.status === "verified";
    return {
      step: step as Schemas["ApprovalStepEnum"],
      label,
      state: approval || verified ? "approved" : "missing",
      code: approval?.code ?? "",
      valid_until: approval?.valid_until ?? null,
      approval: null,
    };
  });
}

const failure = (message: string) =>
  HttpResponse.json({ error: { code: "coverage_error", message, details: {} } }, { status: 400 });

export const coverageHandlers = [
  http.get("*/api/coverage/memberships/summary/", () => {
    const m = cover.membership;
    const covered = !!m && m.status !== "ended" && m.status !== "suspended";
    return HttpResponse.json({
      covered,
      membership: m,
      steps: covered ? stepStates() : [],
      waiting_for_code: [],
    });
  }),

  http.get("*/api/coverage/approvals/", () =>
    HttpResponse.json({
      count: cover.approvals.length,
      next: null,
      previous: null,
      results: cover.approvals,
    }),
  ),

  http.post("*/api/coverage/memberships/", async ({ request }) => {
    const body = (await request.json()) as Schemas["EnrolRequest"];
    if (!body.member_number?.trim()) return failure("Enter the member or NHIS number.");
    cover.enrolled.push(body);
    coverPatient("pending");
    Object.assign(cover.membership!, {
      member_number: body.member_number,
      plan_name: body.plan_name ?? "",
      relation: body.relation ?? "principal",
    });
    return HttpResponse.json(cover.membership, { status: 201 });
  }),

  http.post("*/api/coverage/memberships/:id/verify/", async ({ request }) => {
    const body = (await request.json()) as Schemas["VerifyMembershipRequest"];
    if (!body.code?.trim()) return failure("Enter the payer's eligibility code.");
    cover.membership!.status = "verified";
    cover.membership!.verified_at = new Date().toISOString();
    return HttpResponse.json(cover.membership);
  }),

  http.post("*/api/coverage/memberships/:id/end/", async ({ request }) => {
    const body = (await request.json()) as Schemas["ReasonRequest"];
    cover.membership!.status = "ended";
    cover.membership!.ended_reason = body.reason;
    return HttpResponse.json(cover.membership);
  }),

  http.post("*/api/coverage/approvals/", async ({ request }) => {
    const body = (await request.json()) as Schemas["ApprovalRequestRequest"];
    cover.recorded.push(body);
    const approval: Mutable<Approval> = {
      id: `appr-${cover.approvals.length + 1}`,
      patient: body.patient,
      step: body.step,
      step_label: STEPS[body.step] ?? body.step,
      status: body.override_reason
        ? "overridden"
        : body.emergency_reason
          ? "emergency"
          : body.code
            ? "approved"
            : "pending",
      status_label: "",
      code: body.code,
      valid_until: null,
      amount_limit_minor: null,
      currency: "NGN",
      note: body.note,
      override_reason: body.override_reason,
      decided_at: null,
      created_at: new Date().toISOString(),
    };
    cover.approvals.unshift(approval);
    return HttpResponse.json(approval, { status: 201 });
  }),
];
