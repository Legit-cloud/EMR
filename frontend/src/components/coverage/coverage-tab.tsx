"use client";

import { Plus } from "@phosphor-icons/react";
import { useState, type FormEvent } from "react";

import { QueryState } from "@/components/chart/query-state";
import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Modal, ModalFooter } from "@/components/ui/modal";
import { StatusPill } from "@/components/ui/status-pill";
import { useToast } from "@/components/ui/toast";
import { openApprovalDialog } from "@/lib/approval-need";
import {
  type Membership,
  PAYER_KINDS,
  refusalMessage,
  RELATIONS,
  shareText,
  stepLabel,
  useApprovals,
  useCoverageSummary,
  useEndMembership,
  useVerifyMembership,
} from "@/lib/coverage";
import { formatDate, formatDateTime } from "@/lib/format";
import { usePermissions } from "@/lib/permissions";
import { APPROVAL_STATE, MEMBERSHIP_STATUS } from "@/lib/status-map";

import { EnrolDialog } from "./enrol-dialog";

/**
 * A patient's HMO or NHIS cover, and where the payer's approval stands for each step of care.
 * Front desk and billing enrol and verify; anyone who works the step records the code.
 */
export function CoverageTab({ patientId }: { patientId: string }) {
  const permissions = usePermissions();
  const summary = useCoverageSummary(patientId);
  const approvals = useApprovals(patientId);
  const [enrolling, setEnrolling] = useState(false);
  const [verifying, setVerifying] = useState<Membership | null>(null);
  const [ending, setEnding] = useState<Membership | null>(null);
  const canEnrol = permissions.hasRole("front_desk", "billing_officer");
  const canRecord = permissions.hasRole(
    "front_desk",
    "billing_officer",
    "doctor",
    "nurse",
    "pharmacist",
    "lab_technician",
  );

  return (
    <div className="flex flex-col gap-4">
      <QueryState query={summary} what="cover">
        {(data) => {
          const membership = data.membership;
          return (
            <>
              <Card
                title="Cover"
                action={
                  canEnrol && (
                    <Button variant="ghost" icon={Plus} onClick={() => setEnrolling(true)}>
                      {membership ? "Change cover" : "Add HMO or NHIS cover"}
                    </Button>
                  )
                }
              >
                {membership ? (
                  <MembershipDetails
                    membership={membership}
                    covered={data.covered}
                    onVerify={canEnrol ? () => setVerifying(membership) : undefined}
                    onEnd={canEnrol ? () => setEnding(membership) : undefined}
                  />
                ) : (
                  <p className="text-body text-ink-600">
                    Self-pay. Nothing is held for a payer&apos;s approval.
                  </p>
                )}
              </Card>
              {data.covered && (
                <Card title="Approvals from the payer" as="h2">
                  {data.steps.length === 0 ? (
                    <p className="text-body text-ink-600">
                      This payer does not ask to approve any step in advance.
                    </p>
                  ) : (
                    <ul className="divide-line flex flex-col divide-y">
                      {data.steps.map((step) => (
                        <li
                          key={step.step}
                          className="flex flex-wrap items-center justify-between gap-3 py-3"
                        >
                          <div className="min-w-0">
                            <p className="text-body text-ink-900 font-semibold">{step.label}</p>
                            {step.code && (
                              <p className="text-small text-ink-600">
                                Code <span className="font-mono">{step.code}</span>
                                {step.valid_until && ` · until ${formatDateTime(step.valid_until)}`}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-3">
                            <StatusPill status={APPROVAL_STATE[step.state]} />
                            {canRecord && step.state !== "approved" && membership && (
                              <Button
                                variant="outline"
                                onClick={() =>
                                  openApprovalDialog({
                                    patient: patientId,
                                    step: step.step,
                                    stepLabel: step.label,
                                    insurer: membership.insurer_name,
                                    memberNumber: membership.member_number,
                                  })
                                }
                              >
                                {step.state === "emergency" ? "Enter the code" : "Record approval"}
                              </Button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              )}
            </>
          );
        }}
      </QueryState>
      <QueryState query={approvals} what="approval history">
        {(rows) =>
          rows.length > 0 && (
            <Card title="Approval history" as="h2">
              <ul className="divide-line flex flex-col divide-y">
                {rows.map((row) => (
                  <li
                    key={row.id}
                    className="flex flex-wrap items-start justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-body text-ink-900">{stepLabel(row.step)}</p>
                      <p className="text-small text-ink-600">
                        {row.code && <span className="font-mono">{row.code} · </span>}
                        {formatDateTime(row.created_at)}
                        {row.override_reason && ` · ${row.override_reason}`}
                        {row.note && ` · ${row.note}`}
                      </p>
                    </div>
                    <span className="text-small text-ink-600">{row.status_label}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )
        }
      </QueryState>
      <EnrolDialog patientId={patientId} open={enrolling} onOpenChange={setEnrolling} />
      {verifying && <VerifyDialog membership={verifying} onClose={() => setVerifying(null)} />}
      {ending && <EndDialog membership={ending} onClose={() => setEnding(null)} />}
    </div>
  );
}

function MembershipDetails({
  membership,
  covered,
  onVerify,
  onEnd,
}: {
  membership: Membership;
  covered: boolean;
  onVerify?: () => void;
  onEnd?: () => void;
}) {
  const rows: [string, string][] = [
    [
      "Payer",
      `${membership.insurer_name} (${PAYER_KINDS.find((k) => k.value === membership.insurer_kind)?.label ?? ""})`,
    ],
    [
      membership.insurer_kind === "nhis" ? "NHIS number" : "Member number",
      membership.member_number,
    ],
    ["Plan", membership.plan_name],
    ["Relationship", RELATIONS.find((r) => r.value === membership.relation)?.label ?? ""],
    ["Principal member", membership.principal_name],
    [
      membership.insurer_kind === "nhis" ? "Primary care provider" : "Assigned hospital",
      membership.primary_provider,
    ],
    ["Employer", membership.employer],
    ["The payer pays", shareText(membership.share_bp)],
    ["Cover ends", membership.expires_on ? formatDate(membership.expires_on) : ""],
  ];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <StatusPill status={MEMBERSHIP_STATUS[membership.status]} />
        {!covered && membership.status !== "ended" && (
          <span className="text-small text-ink-600">
            Not paying today (suspended or out of date).
          </span>
        )}
      </div>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {rows
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label}>
              <dt className="text-small text-ink-600">{label}</dt>
              <dd className="text-body text-ink-900">{value}</dd>
            </div>
          ))}
      </dl>
      {(onVerify || onEnd) && (
        <div className="flex flex-wrap gap-2">
          {onVerify && membership.status === "pending" && (
            <Button onClick={onVerify}>Verify with the payer</Button>
          )}
          {onEnd && membership.status !== "ended" && (
            <Button variant="outline" onClick={onEnd}>
              End cover
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function VerifyDialog({ membership, onClose }: { membership: Membership; onClose: () => void }) {
  const toast = useToast();
  const verify = useVerifyMembership();
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    try {
      await verify.mutateAsync({ id: membership.id, code: code.trim() });
    } catch (failure) {
      return setProblem(refusalMessage(failure));
    }
    toast({ title: "Cover verified", tone: "success" });
    onClose();
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title="Verify with the payer"
      description={`Check with ${membership.insurer_name} that ${membership.member_number} is eligible, and enter the code they give.`}
      size="confirm"
      footer={
        <ModalFooter
          start={
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          }
          end={
            <Button type="submit" form="verify-form" loading={verify.isPending}>
              Mark as verified
            </Button>
          }
        />
      }
    >
      <form id="verify-form" noValidate onSubmit={submit} className="flex flex-col gap-4">
        {problem && <Banner tone="danger" live title={problem} />}
        <Input
          label="Eligibility code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          autoComplete="off"
          className="font-mono"
        />
      </form>
    </Modal>
  );
}

function EndDialog({ membership, onClose }: { membership: Membership; onClose: () => void }) {
  const toast = useToast();
  const end = useEndMembership();
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!reason.trim()) return setProblem("Say why the cover is ending.");
    setProblem(null);
    try {
      await end.mutateAsync({ id: membership.id, reason: reason.trim() });
    } catch (failure) {
      return setProblem(refusalMessage(failure));
    }
    toast({ title: "Cover ended", description: "The patient is now self-pay.", tone: "success" });
    onClose();
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title="End cover"
      description="The patient becomes self-pay from now. Past approvals and bills are kept."
      size="confirm"
      footer={
        <ModalFooter
          start={
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          }
          end={
            <Button type="submit" form="end-form" loading={end.isPending}>
              End cover
            </Button>
          }
        />
      }
    >
      <form id="end-form" noValidate onSubmit={submit} className="flex flex-col gap-4">
        {problem && <Banner tone="danger" live title={problem} />}
        <Textarea
          label="Reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={3}
          maxLength={300}
        />
      </form>
    </Modal>
  );
}
