"use client";

import { Plus } from "@phosphor-icons/react";
import { type FormEvent, useState } from "react";

import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Modal, ModalFooter } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Loading } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { apiError } from "@/lib/api";
import {
  type FeatureFlag,
  useCreateFlag,
  useFlagOverride,
  useFlags,
  useHospitals,
  useToggleFlag,
} from "@/lib/platform";

import { PageHeader, Quiet } from "./parts";

function NewFlag({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const create = useCreateFlag();
  const [form, setForm] = useState({ key: "", name: "", description: "" });
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    try {
      await create.mutateAsync(form);
      toast({ title: "Flag created", description: "It starts switched off.", tone: "success" });
      setForm({ key: "", name: "", description: "" });
      onClose();
    } catch (error) {
      setProblem(apiError(error).message);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="New feature flag"
      description="A switch the app can check. It starts off for every hospital."
      footer={
        <ModalFooter
          start={
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          }
          end={
            <Button type="submit" form="flag-form" loading={create.isPending}>
              Create flag
            </Button>
          }
        />
      }
    >
      <form id="flag-form" noValidate onSubmit={submit} className="flex flex-col gap-4">
        {problem && <Banner tone="danger" live title={problem} />}
        <Input
          label="Name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <Input
          label="Key"
          hint="Lower case letters, numbers and dashes. The app uses this to check the flag."
          value={form.key}
          onChange={(e) => setForm({ ...form, key: e.target.value })}
        />
        <Input
          label="What it does"
          optional
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </form>
    </Modal>
  );
}

function FlagCard({ flag }: { flag: FeatureFlag }) {
  const toast = useToast();
  const toggle = useToggleFlag();
  const override = useFlagOverride();
  const hospitals = useHospitals({ status: "", q: "" });
  const [pick, setPick] = useState("");

  async function run(action: Promise<unknown>) {
    try {
      await action;
    } catch (error) {
      toast({ title: apiError(error).message, tone: "error" });
    }
  }

  const taken = new Set(flag.overrides.map((o) => o.hospital_id));
  const options = (hospitals.data ?? [])
    .filter((h) => !taken.has(h.id))
    .map((h) => ({ value: h.id, label: h.name }));

  return (
    <Card
      title={flag.name}
      action={
        <label className="text-body text-ink-900 flex cursor-pointer items-center gap-2 font-semibold">
          <input
            type="checkbox"
            className="size-4"
            checked={flag.enabled}
            aria-label={`${flag.name} on for every hospital`}
            onChange={(e) => run(toggle.mutateAsync({ id: flag.id, enabled: e.target.checked }))}
          />
          On for every hospital
        </label>
      }
    >
      <p className="text-small text-ink-500">
        <code className="bg-surface-muted rounded px-1">{flag.key}</code>
        {flag.description ? ` · ${flag.description}` : ""}
      </p>
      <div className="flex flex-col gap-2">
        <span className="text-label-caps text-ink-500 uppercase">Hospitals that differ</span>
        {flag.overrides.length === 0 ? (
          <Quiet>None. Every hospital follows the switch above.</Quiet>
        ) : (
          <ul className="divide-line flex flex-col divide-y">
            {flag.overrides.map((o) => (
              <li key={o.hospital_id} className="flex items-center justify-between gap-3 py-2">
                <span className="text-body text-ink-900">
                  {o.hospital}: <strong>{o.enabled ? "on" : "off"}</strong>
                </span>
                <Button
                  variant="ghost"
                  aria-label={`Remove the setting for ${o.hospital}`}
                  onClick={() =>
                    run(
                      override.mutateAsync({ id: flag.id, hospital: o.hospital_id, enabled: null }),
                    )
                  }
                >
                  Follow the switch
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-end gap-2 pt-1">
          <Select
            label={`Choose a hospital for ${flag.name}`}
            hideLabel
            placeholder="Choose a hospital"
            value={pick}
            onValueChange={setPick}
            options={options}
            className="w-64"
          />
          <Button
            variant="outline"
            disabled={!pick}
            onClick={() =>
              run(
                override
                  .mutateAsync({ id: flag.id, hospital: pick, enabled: !flag.enabled })
                  .then(() => setPick("")),
              )
            }
          >
            {flag.enabled ? "Turn off there" : "Turn on there"}
          </Button>
        </div>
      </div>
    </Card>
  );
}

export function FlagsScreen() {
  const flags = useFlags();
  const [creating, setCreating] = useState(false);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Operations"
        title="Feature flags"
        description="Turn a feature on for every hospital, or just for some. A hospital's own setting wins over the switch."
        actions={
          <Button icon={Plus} onClick={() => setCreating(true)}>
            New flag
          </Button>
        }
      />
      {!flags.data ? (
        <Loading label="Loading flags">{null}</Loading>
      ) : flags.data.length === 0 ? (
        <Card>
          <Quiet>No flags yet.</Quiet>
        </Card>
      ) : (
        flags.data.map((f) => <FlagCard key={f.id} flag={f} />)
      )}
      <NewFlag open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
