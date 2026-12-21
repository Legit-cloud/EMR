"use client";

import { type FormEvent, useState } from "react";

import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal, ModalFooter } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { apiError } from "@/lib/api";
import { formatMoney } from "@/lib/money";
import { type HospitalDetail, usePlans, useSetSubscription } from "@/lib/platform";

const FORM_ID = "subscription-form";
const STATUSES = [
  { value: "trialing", label: "On trial" },
  { value: "active", label: "Active" },
  { value: "past_due", label: "Past due" },
  { value: "cancelled", label: "Cancelled" },
];

/** Choose a hospital's plan, status and renewal date. Prices come from the plan, never typed here. */
export function SubscriptionDialog({
  hospital,
  onClose,
}: {
  hospital: HospitalDetail | null;
  onClose: () => void;
}) {
  if (!hospital) return null;
  return <Form key={hospital.id} hospital={hospital} onClose={onClose} />;
}

function Form({ hospital, onClose }: { hospital: HospitalDetail; onClose: () => void }) {
  const toast = useToast();
  const plans = usePlans();
  const save = useSetSubscription(hospital.id);
  const sub = hospital.subscription;
  const [plan, setPlan] = useState(sub?.plan ?? "");
  const [status, setStatus] = useState(sub?.status ?? "trialing");
  const [renews, setRenews] = useState(sub?.renews_on ?? "");
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    try {
      await save.mutateAsync({ plan, status, renews_on: renews || null });
      toast({ title: "Subscription saved", tone: "success" });
      onClose();
    } catch (error) {
      setProblem(apiError(error).message);
    }
  }

  const options = (plans.data ?? [])
    .filter((p) => p.is_active || p.id === sub?.plan)
    .map((p) => ({
      value: p.id,
      label: `${p.name} · ${formatMoney(p.monthly_price_minor, p.currency)} a month`,
    }));

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Subscription for ${hospital.name}`}
      description="Billing is recorded here. Nothing is charged from this screen."
      footer={
        <ModalFooter
          start={
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          }
          end={
            <Button type="submit" form={FORM_ID} loading={save.isPending} disabled={!plan}>
              Save subscription
            </Button>
          }
        />
      }
    >
      <form id={FORM_ID} noValidate onSubmit={submit} className="flex flex-col gap-4">
        {problem && <Banner tone="danger" live title={problem} />}
        <Select
          label="Plan"
          value={plan}
          onValueChange={setPlan}
          options={options}
          placeholder="Choose a plan"
        />
        <Select label="Status" value={status} onValueChange={setStatus} options={STATUSES} />
        <Input
          label="Renews on"
          type="date"
          optional
          value={renews}
          onChange={(e) => setRenews(e.target.value)}
        />
      </form>
    </Modal>
  );
}
