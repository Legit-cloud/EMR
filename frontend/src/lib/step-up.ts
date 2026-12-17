/**
 * Risky actions (changing roles, payments, marking a record as an error) need an authenticator
 * code confirmed within the last few minutes. The API answers `step_up_required`; the request
 * layer then asks the person for a code here and repeats the request, so no screen handles it.
 */
type Asker = () => Promise<boolean>;

let asker: Asker | null = null;
let pending: Promise<boolean> | null = null;

/** The dialog registers itself here while it is on screen. */
export function setStepUpAsker(next: Asker | null): void {
  asker = next;
  if (next === null) pending = null;
}

/**
 * Asks for a code. Resolves true once it is confirmed, false when the person cancels or no
 * dialog is mounted. Requests that fail at the same time share one question.
 */
export function askForCode(): Promise<boolean> {
  if (!asker) return Promise.resolve(false);
  pending ??= asker().finally(() => {
    pending = null;
  });
  return pending;
}
