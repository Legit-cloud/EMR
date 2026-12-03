import { ApiRequestError } from "./api";

/** What the payer still has to approve before a step of a covered patient's care can go ahead. */
export type ApprovalNeed = {
  patient: string;
  step: string;
  stepLabel: string;
  insurer: string;
  memberNumber: string;
};

type Listener = (need: ApprovalNeed) => void;
const listeners = new Set<Listener>();

/** The approval dialog subscribes here while it is on screen. */
export function onApprovalNeeded(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const text = (value: unknown) => (typeof value === "string" ? value : "");

/** The need an `approval_required` refusal describes, or null for any other error. */
export function approvalNeedFrom(error: unknown): ApprovalNeed | null {
  if (!(error instanceof ApiRequestError) || error.code !== "approval_required") return null;
  const details = error.body.details;
  return {
    patient: text(details.patient),
    step: text(details.step),
    stepLabel: text(details.step_label) || text(details.step),
    insurer: text(details.insurer),
    memberNumber: text(details.member_number),
  };
}

/**
 * Opens the approval dialog for an `approval_required` refusal, wherever it came from, so no
 * screen has to handle it. Returns false when it is another error or no dialog is mounted.
 */
export function raiseApprovalNeed(error: unknown): boolean {
  const need = approvalNeedFrom(error);
  if (!need || listeners.size === 0) return false;
  listeners.forEach((listener) => listener(need));
  return true;
}

/** Opens the approval dialog straight from a screen (the chart's cover tab). */
export function openApprovalDialog(need: ApprovalNeed): void {
  listeners.forEach((listener) => listener(need));
}
