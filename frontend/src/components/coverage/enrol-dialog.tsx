"use client";

import { useState, type FormEvent } from "react";

import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Modal, ModalFooter } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import {
  type CoverDraft,
  coverProblem,
  EMPTY_COVER,
  refusalMessage,
  toEnrolBody,
  useEnrol,
} from "@/lib/coverage";

import { CoverFields } from "./cover-fields";

type Props = {
  patientId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const FORM_ID = "enrol-form";

/** Add or change a patient's HMO or NHIS cover. A new membership ends the old one. */
export function EnrolDialog(props: Props) {
  return <Form key={props.open ? "open" : "closed"} {...props} />;
}

function Form({ patientId, open, onOpenChange }: Props) {
  const toast = useToast();
  const enrol = useEnrol();
  const [draft, setDraft] = useState<CoverDraft>({ ...EMPTY_COVER, kind: "insurer" });
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const missing = coverProblem(draft);
    if (missing) return setProblem(missing);
    setProblem(null);
    try {
      await enrol.mutateAsync(toEnrolBody(patientId, draft));
    } catch (failure) {
      return setProblem(refusalMessage(failure));
    }
    toast({
      title: "Cover saved",
      description: "Verify it with the payer to unlock their approvals.",
      tone: "success",
    });
    onOpenChange(false);
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="HMO or NHIS cover"
      description="Saving replaces any cover the patient had before; the old record stays in the history."
      footer={
        <ModalFooter
          start={
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
          }
          end={
            <Button type="submit" form={FORM_ID} loading={enrol.isPending}>
              Save cover
            </Button>
          }
        />
      }
    >
      <form id={FORM_ID} noValidate onSubmit={submit} className="flex flex-col gap-4">
        {problem && <Banner tone="danger" live title={problem} />}
        <CoverFields value={draft} onChange={setDraft} />
      </form>
    </Modal>
  );
}
