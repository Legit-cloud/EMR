import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, type Schemas, unwrap } from "@/lib/api";
import { refusalMessage } from "@/lib/stock";

/** HMO and NHIS cover, and the payer's approval code for each step (apps/coverage, ADR 0028). */
export type Membership = Schemas["Membership"];
export type Approval = Schemas["Approval"];
export type CoverageSummary = Schemas["CoverageSummary"];
export type StepState = Schemas["StepState"];
export type ApprovalStep = Schemas["ApprovalStepEnum"];
export type PayerKind = Schemas["InsurerKindEnum"];
export type EnrolBody = Schemas["EnrolRequest"];

export { refusalMessage };
export * from "./cover-draft";

export const PAYER_KINDS: { value: PayerKind; label: string }[] = [
  { value: "hmo", label: "HMO" },
  { value: "nhis", label: "NHIS (NHIA)" },
];

export const APPROVAL_STEPS: { value: ApprovalStep; label: string }[] = [
  { value: "eligibility", label: "Eligibility check" },
  { value: "referral", label: "Referral from the primary provider" },
  { value: "consultation", label: "Consultation" },
  { value: "laboratory", label: "Laboratory test" },
  { value: "imaging", label: "Imaging scan" },
  { value: "drugs", label: "Drugs" },
  { value: "admission", label: "Admission" },
];

export const stepLabel = (step: string) =>
  APPROVAL_STEPS.find((s) => s.value === step)?.label ?? step;

/** 9000 basis points is "90%". */
export const shareText = (bp: number) => `${(bp / 100).toString().replace(/\.0+$/, "")}%`;

const KEY = ["coverage"] as const;

export function useCoverageSummary(patient: string) {
  return useQuery({
    queryKey: [...KEY, "summary", patient],
    queryFn: () =>
      unwrap(api.GET("/api/coverage/memberships/summary/", { params: { query: { patient } } })),
    retry: false,
  });
}

export function useApprovals(patient: string) {
  return useQuery({
    queryKey: [...KEY, "approvals", patient],
    queryFn: async () =>
      (await unwrap(api.GET("/api/coverage/approvals/", { params: { query: { patient } } })))
        .results,
    retry: false,
  });
}

function useRefresh() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: KEY });
}

const quiet = { quietErrors: true } as const;

export function useEnrol() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: EnrolBody) => unwrap(api.POST("/api/coverage/memberships/", { body })),
    onSettled: () => refresh(),
    meta: quiet,
  });
}

export function useVerifyMembership() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, code, note }: { id: string; code: string; note?: string }) =>
      unwrap(
        api.POST("/api/coverage/memberships/{id}/verify/", {
          params: { path: { id } },
          body: { code, note: note ?? "" },
        }),
      ),
    onSettled: () => refresh(),
    meta: quiet,
  });
}

export function useEndMembership() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      unwrap(
        api.POST("/api/coverage/memberships/{id}/end/", {
          params: { path: { id } },
          body: { reason },
        }),
      ),
    onSettled: () => refresh(),
    meta: quiet,
  });
}

/** What is being recorded for a step: the payer's code, a request, an emergency or an override. */
export type ApprovalAction =
  | { kind: "code"; code: string; note?: string }
  | { kind: "asked"; note?: string }
  | { kind: "emergency"; reason: string }
  | { kind: "override"; reason: string };

export function useRecordApproval() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({
      patient,
      step,
      action,
    }: {
      patient: string;
      step: ApprovalStep;
      action: ApprovalAction;
    }) => {
      const body: Schemas["ApprovalRequestRequest"] = {
        patient,
        step,
        code: action.kind === "code" ? action.code : "",
        note: action.kind === "code" || action.kind === "asked" ? (action.note ?? "") : "",
        override_reason: action.kind === "override" ? action.reason : "",
        emergency_reason: action.kind === "emergency" ? action.reason : "",
      };
      return unwrap(api.POST("/api/coverage/approvals/", { body }));
    },
    onSettled: () => refresh(),
    meta: quiet,
  });
}

export function useDeclineApproval() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) =>
      unwrap(
        api.POST("/api/coverage/approvals/{id}/decline/", {
          params: { path: { id } },
          body: { note },
        }),
      ),
    onSettled: () => refresh(),
    meta: quiet,
  });
}
