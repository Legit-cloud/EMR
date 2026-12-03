"use client";

import { useEffect, useState, type FormEvent } from "react";

import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { ChoiceChips } from "@/components/ui/choice";
import { Input, Textarea } from "@/components/ui/input";
import { Modal, ModalFooter } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { type ApprovalNeed, onApprovalNeeded } from "@/lib/approval-need";
import {
  type ApprovalAction,
  type ApprovalStep,
  refusalMessage,
  useRecordApproval,
} from "@/lib/coverage";
import { usePermissions } from "@/lib/permissions";

type Mode = "code" | "emergency" | "override";

const FORM_ID = "approval-form";
const MIN_REASON = 10;

/**
 * Opens whenever a step of a covered patient's care is refused for want of the payer's approval
 * (an order, a prescription, a consultation, an admission). Staff record the code the HMO or
 * NHIS gave; a doctor or nurse may start in an emergency; a supervisor may let it go ahead with
 * the patient paying. Mounted once in the staff app, so no screen handles the refusal itself.
 */
export function ApprovalDialog() {
  const [need, setNeed] = useState<ApprovalNeed | null>(null);
  useEffect(() => onApprovalNeeded(setNeed), []);
  if (!need) return null;
  return <Form key={`${need.patient}:${need.step}`} need={need} onClose={() => setNeed(null)} />;
}

function Form({ need, onClose }: { need: ApprovalNeed; onClose: () => void }) {
  const toast = useToast();
  const permissions = usePermissions();
  const record = useRecordApproval();
  const canEmergency = permissions.hasRole("doctor", "nurse");
  const canOverride = permissions.hasRole("billing_officer", "tenant_admin", "clinical_director");
  const [mode, setMode] = useState<Mode>("code");
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const modes: { value: Mode; label: string }[] = [
    { value: "code", label: "Enter the payer's code" },
    ...(canEmergency ? [{ value: "emergency" as const, label: "Emergency" }] : []),
    ...(canOverride ? [{ value: "override" as const, label: "Go ahead, patient pays" }] : []),
  ];

  async function send(action: ApprovalAction) {
    setProblem(null);
    try {
      await record.mutateAsync({ patient: need.patient, step: need.step as ApprovalStep, action });
    } catch (failure) {
      return setProblem(refusalMessage(failure));
    }
    toast({
      title: action.kind === "asked" ? "Noted that the payer has been asked" : "Approval recorded",
      description:
        action.kind === "asked"
          ? "Enter the code here as soon as the payer gives it."
          : "Go ahead and do it again.",
      tone: "success",
    });
    onClose();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (mode === "code") {
      if (!code.trim()) return setProblem("Enter the code the payer gave.");
      return send({ kind: "code", code: code.trim(), note: note.trim() });
    }
    if (reason.trim().length < MIN_REASON) {
      return setProblem("Give the reason in a sentence (at least 10 characters).");
    }
    return send({ kind: mode, reason: reason.trim() });
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={`${need.stepLabel}: approval needed`}
      description={`${need.insurer || "The payer"} has not approved this step yet.${
        need.memberNumber ? ` Member number ${need.memberNumber}.` : ""
      }`}
      size="confirm"
      footer={
        <ModalFooter
          start={
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
          }
          end={
            <>
              {mode === "code" && (
                <Button
                  variant="outline"
                  loading={record.isPending}
                  onClick={() => send({ kind: "asked" })}
                >
                  I have asked the payer
                </Button>
              )}
              <Button type="submit" form={FORM_ID} loading={record.isPending}>
                {mode === "code" ? "Save code" : mode === "emergency" ? "Start now" : "Allow"}
              </Button>
            </>
          }
        />
      }
    >
      <form id={FORM_ID} noValidate onSubmit={submit} className="flex flex-col gap-4">
        {problem && <Banner tone="danger" live title={problem} />}
        {modes.length > 1 && (
          <ChoiceChips
            legend="How do you want to go ahead?"
            options={modes}
            value={mode}
            onValueChange={(value) => {
              setMode(value as Mode);
              setProblem(null);
            }}
          />
        )}
        {mode === "code" && (
          <>
            <Input
              label="Approval code from the payer"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              autoComplete="off"
              className="font-mono"
            />
            <Input
              label="Note"
              optional
              value={note}
              onChange={(event) => setNote(event.target.value)}
              hint="For example who you spoke to, or how the code arrived."
            />
          </>
        )}
        {mode === "emergency" && (
          <>
            <Banner title="The payer is still billed">
              Use this only when the patient cannot wait. The code must follow; it is recorded here
              later and the reason is kept in the audit log.
            </Banner>
            <Textarea
              label="Why it cannot wait"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={3}
              maxLength={300}
            />
          </>
        )}
        {mode === "override" && (
          <>
            <Banner tone="warning" title="The patient pays for this step">
              It goes ahead without the payer&apos;s code and is billed to the patient alone. The
              reason is kept in the audit log.
            </Banner>
            <Textarea
              label="Reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={3}
              maxLength={300}
            />
          </>
        )}
      </form>
    </Modal>
  );
}
