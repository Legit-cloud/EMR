import type { Schemas } from "./api";

/** The cover form's values: pure data and rules, shared by the wizard and the chart. */

export const RELATIONS = [
  { value: "principal", label: "Principal member" },
  { value: "spouse", label: "Spouse" },
  { value: "child", label: "Child" },
  { value: "parent", label: "Parent" },
  { value: "other", label: "Other dependant" },
] as const;

export type Relation = (typeof RELATIONS)[number]["value"];

export type CoverDraft = {
  /** "self" is a self-pay patient; "insurer" is an HMO or NHIS member. */
  kind: "self" | "insurer";
  insurer: string;
  member_number: string;
  plan_name: string;
  relation: Relation;
  principal_name: string;
  employer: string;
  primary_provider: string;
  expires_on: string;
};

export const EMPTY_COVER: CoverDraft = {
  kind: "self",
  insurer: "",
  member_number: "",
  plan_name: "",
  relation: "principal",
  principal_name: "",
  employer: "",
  primary_provider: "",
  expires_on: "",
};

/** What is missing from a cover form that says the patient is covered, or null. */
export function coverProblem(draft: CoverDraft): string | null {
  if (draft.kind === "self") return null;
  if (!draft.insurer) return "Choose the HMO or NHIS.";
  if (!draft.member_number.trim()) return "Enter the member or NHIS number.";
  if (draft.relation !== "principal" && !draft.principal_name.trim()) {
    return "Name the principal member this person depends on.";
  }
  return null;
}

export function toEnrolBody(patient: string, draft: CoverDraft): Schemas["EnrolRequest"] {
  return {
    patient,
    insurer: draft.insurer,
    member_number: draft.member_number.trim(),
    plan_name: draft.plan_name.trim(),
    relation: draft.relation,
    principal_name: draft.principal_name.trim(),
    employer: draft.employer.trim(),
    primary_provider: draft.primary_provider.trim(),
    expires_on: draft.expires_on || null,
  };
}
