"use client";

import { useState, type FormEvent } from "react";

import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal, ModalFooter } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { api, apiError, fieldErrors, type Schemas } from "@/lib/api";
import { useRefreshChart } from "@/lib/chart-queries";
import { usePermissions } from "@/lib/permissions";

const FORM_ID = "hospital-number-form";

/** The hospital's own number for this patient. Those who register patients may add or change it. */
export function HospitalNumber({ patient }: { patient: Schemas["Patient"] }) {
  const canEdit = usePermissions().hasRole("front_desk", "doctor", "nurse");
  const [open, setOpen] = useState(false);
  if (!patient.hospital_number && !canEdit) return null;
  return (
    <div className="text-small flex items-center gap-2">
      {patient.hospital_number && (
        <dl className="flex items-center gap-2">
          <dt className="text-label-caps text-ink-500 uppercase">Hospital no.</dt>
          <dd className="text-ink-900 font-mono">{patient.hospital_number}</dd>
        </dl>
      )}
      {canEdit && (
        <Button variant="ghost" onClick={() => setOpen(true)}>
          {patient.hospital_number ? "Change" : "Add hospital number"}
        </Button>
      )}
      {open && <EditDialog patient={patient} onClose={() => setOpen(false)} />}
    </div>
  );
}

function EditDialog({ patient, onClose }: { patient: Schemas["Patient"]; onClose: () => void }) {
  const toast = useToast();
  const refresh = useRefreshChart(patient.id);
  const [value, setValue] = useState(patient.hospital_number ?? "");
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    setSaving(true);
    const { error } = await api.PATCH("/api/patients/patients/{id}/", {
      params: { path: { id: patient.id } },
      body: { hospital_number: value.trim() },
    });
    setSaving(false);
    if (error) {
      const failure = apiError(error);
      return setProblem(fieldErrors(failure).hospital_number ?? failure.message);
    }
    toast({ title: "Hospital number saved", tone: "success" });
    await refresh();
    onClose();
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title="Hospital number"
      description="The number your hospital already uses for this patient."
      size="confirm"
      footer={
        <ModalFooter
          start={
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          }
          end={
            <Button type="submit" form={FORM_ID} loading={saving}>
              Save
            </Button>
          }
        />
      }
    >
      <form id={FORM_ID} noValidate onSubmit={submit} className="flex flex-col gap-4">
        {problem && <Banner tone="danger" live title={problem} />}
        <Input
          label="Hospital number"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          maxLength={32}
          autoComplete="off"
          className="font-mono"
        />
      </form>
    </Modal>
  );
}
