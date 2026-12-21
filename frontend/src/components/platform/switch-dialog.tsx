"use client";

import { type FormEvent, useState } from "react";

import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Modal, ModalFooter } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { apiError } from "@/lib/api";
import { type Hospital, useSwitch } from "@/lib/platform";

const FORM_ID = "switch-form";

type Props = { hospital: Pick<Hospital, "id" | "name" | "is_active"> | null; onClose: () => void };

/** Switching off or on needs a reason, which is kept on record with who did it. */
export function SwitchDialog({ hospital, onClose }: Props) {
  if (!hospital) return null;
  return <Form key={hospital.id} hospital={hospital} onClose={onClose} />;
}

function Form({
  hospital,
  onClose,
}: {
  hospital: Pick<Hospital, "id" | "name" | "is_active">;
  onClose: () => void;
}) {
  const toast = useToast();
  const mutation = useSwitch(hospital.id);
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const turningOff = hospital.is_active;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    try {
      await mutation.mutateAsync({ on: !turningOff, reason });
      toast({
        title: turningOff ? `${hospital.name} switched off` : `${hospital.name} switched on`,
        tone: "success",
      });
      onClose();
    } catch (error) {
      setProblem(apiError(error).message);
    }
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      size="confirm"
      title={turningOff ? `Switch off ${hospital.name}?` : `Switch on ${hospital.name}?`}
      description={
        turningOff
          ? "Nobody at this hospital can sign in until you switch it back on. Nothing is deleted."
          : "Staff at this hospital can sign in again within a minute."
      }
      footer={
        <ModalFooter
          start={
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          }
          end={
            <Button type="submit" form={FORM_ID} loading={mutation.isPending}>
              {turningOff ? "Switch off" : "Switch on"}
            </Button>
          }
        />
      }
    >
      <form id={FORM_ID} noValidate onSubmit={submit} className="flex flex-col gap-4">
        {problem && <Banner tone="danger" live title={problem} />}
        <Textarea
          label="Reason"
          hint="For example: unpaid for 90 days, or the hospital asked us to. It is kept on record."
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </form>
    </Modal>
  );
}
