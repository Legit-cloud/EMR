"use client";

import { Banner } from "@/components/ui/banner";
import { ChoiceChips } from "@/components/ui/choice";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useInsurers } from "@/lib/billing";
import { type CoverDraft, PAYER_KINDS, RELATIONS } from "@/lib/coverage";

type Props = {
  value: CoverDraft;
  onChange: (value: CoverDraft) => void;
  /** Shown when the cover form is part of a larger form that cannot save it yet. */
  note?: string;
};

/**
 * Who pays for the patient's care: themselves, an HMO or NHIS. Used at registration and on the
 * chart. The payer's own rules (its share and which steps need approval) live on the insurer.
 */
export function CoverFields({ value, onChange, note }: Props) {
  const insurers = useInsurers();
  const set = <K extends keyof CoverDraft>(key: K, next: CoverDraft[K]) =>
    onChange({ ...value, [key]: next });
  const choices = (insurers.data ?? []).filter((i) => i.is_active);
  const kind = (id: string) =>
    PAYER_KINDS.find((k) => k.value === choices.find((i) => i.id === id)?.kind);
  const nhis = kind(value.insurer)?.value === "nhis";

  return (
    <div className="flex flex-col gap-4">
      <ChoiceChips
        legend="How will the patient pay?"
        options={[
          { value: "self", label: "Self-pay" },
          { value: "insurer", label: "HMO or NHIS" },
        ]}
        value={value.kind}
        onValueChange={(next) => set("kind", next as CoverDraft["kind"])}
      />
      {value.kind === "insurer" && (
        <>
          {insurers.isError && (
            <Banner tone="danger" title="The list of HMOs could not be loaded">
              Cover can be added later on the patient&apos;s chart by front desk or billing.
            </Banner>
          )}
          {insurers.isSuccess && choices.length === 0 && (
            <Banner tone="warning" title="No HMOs or schemes have been added yet">
              An administrator or billing officer can add the starter list, including the Oyo State
              scheme, on the Insurers page. Cover can also be added later on the chart.
            </Banner>
          )}
          <Select
            label="HMO or NHIS"
            value={value.insurer}
            onValueChange={(next) => set("insurer", next)}
            options={choices.map((i) => ({
              value: i.id,
              label: `${i.name} (${PAYER_KINDS.find((k) => k.value === i.kind)?.label ?? i.kind})`,
            }))}
            placeholder="Choose"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={nhis ? "NHIS number" : "Member number"}
              value={value.member_number}
              onChange={(e) => set("member_number", e.target.value)}
              autoComplete="off"
              className="font-mono"
            />
            <Input
              label="Plan"
              optional
              value={value.plan_name}
              onChange={(e) => set("plan_name", e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Relationship to the principal member"
              value={value.relation}
              onValueChange={(next) => set("relation", next as CoverDraft["relation"])}
              options={[...RELATIONS]}
            />
            {value.relation !== "principal" && (
              <Input
                label="Principal member's name"
                value={value.principal_name}
                onChange={(e) => set("principal_name", e.target.value)}
              />
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={nhis ? "Primary care provider" : "Assigned hospital"}
              optional
              value={value.primary_provider}
              onChange={(e) => set("primary_provider", e.target.value)}
            />
            <Input
              label="Employer"
              optional
              value={value.employer}
              onChange={(e) => set("employer", e.target.value)}
            />
          </div>
          <Input
            label="Cover ends on"
            optional
            type="date"
            value={value.expires_on}
            onChange={(e) => set("expires_on", e.target.value)}
          />
          {note && <p className="text-small text-ink-600">{note}</p>}
        </>
      )}
    </div>
  );
}
