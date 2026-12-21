"use client";

import { Button } from "@/components/ui/button";
import { Modal, ModalFooter } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import type { Hospital } from "@/lib/platform-demo";

import { usePlatform } from "./platform-state";

type Props = {
  hospital: Hospital | null;
  onClose: () => void;
};

/** Confirms switching a hospital off or on; switching off locks everyone out of it. */
export function SwitchDialog({ hospital, onClose }: Props) {
  const { setActive } = usePlatform();
  const toast = useToast();
  if (!hospital) return null;
  const turningOff = hospital.active;

  function confirm() {
    if (!hospital) return;
    setActive(hospital.id, !turningOff);
    toast({
      title: turningOff ? `${hospital.name} switched off` : `${hospital.name} switched on`,
      tone: "success",
    });
    onClose();
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      size="confirm"
      title={turningOff ? `Switch off ${hospital.name}?` : `Switch on ${hospital.name}?`}
      description={
        turningOff
          ? "Nobody at this hospital can sign in until you switch it back on."
          : "Staff at this hospital can sign in again straight away."
      }
      footer={
        <ModalFooter
          start={
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          }
          end={<Button onClick={confirm}>{turningOff ? "Switch off" : "Switch on"}</Button>}
        />
      }
    >
      <p className="text-body-regular text-ink-600">
        {turningOff
          ? "Their records are kept and nothing is deleted. Use this for an unpaid account or a request from the hospital."
          : "Their records and settings are exactly as they were left."}
      </p>
    </Modal>
  );
}
