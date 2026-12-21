"use client";

import { CurrencyCircleDollar, PencilSimple, Plus, Receipt } from "@phosphor-icons/react";
import Link from "next/link";
import { type FormEvent, useState } from "react";

import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Modal, ModalFooter } from "@/components/ui/modal";
import { Loading } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { apiError } from "@/lib/api";
import { formatMoney, minorDigits } from "@/lib/money";
import {
  formatDateShort,
  moneyLines,
  type Plan,
  useCountries,
  useOverview,
  usePlans,
  useRenewals,
  useRetirePlan,
  useSavePlan,
} from "@/lib/platform";

import { PageHeader, Quiet, StatTile } from "./parts";

const FORM_ID = "plan-form";

/** Price typed in whole units ("150000.50"), turned into minor units without floats. */
function toMinor(text: string, currency: string): number | null {
  const digits = minorDigits(currency);
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text.trim());
  if (!match || (match[2] ?? "").length > digits) return null;
  return Number(
    BigInt(match[1]) * 10n ** BigInt(digits) + BigInt((match[2] ?? "").padEnd(digits, "0") || "0"),
  );
}

function toUnits(minor: number, currency: string): string {
  const digits = minorDigits(currency);
  const scale = 10 ** digits;
  const whole = Math.floor(minor / scale);
  const fraction = String(minor % scale).padStart(digits, "0");
  return digits ? `${whole}.${fraction}` : String(whole);
}

function PlanDialog({
  plan,
  open,
  onClose,
}: {
  plan: Plan | null;
  open: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const save = useSavePlan();
  const countries = useCountries();
  const [form, setForm] = useState(() => ({
    code: plan?.code ?? "",
    name: plan?.name ?? "",
    description: plan?.description ?? "",
    currency: plan?.currency ?? "NGN",
    price: plan ? toUnits(plan.monthly_price_minor, plan.currency) : "",
    staff: plan?.included_staff ? String(plan.included_staff) : "",
  }));
  const [problem, setProblem] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const currencies = [...new Set((countries.data ?? []).map((c) => c.currency))];

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    const minor = toMinor(form.price, form.currency);
    if (minor === null) {
      setProblem(`Enter the monthly price in ${form.currency}, for example 150000 or 150000.50.`);
      return;
    }
    try {
      await save.mutateAsync({
        id: plan?.id,
        code: form.code.trim().toLowerCase(),
        name: form.name.trim(),
        description: form.description.trim(),
        currency: form.currency.toUpperCase(),
        monthly_price_minor: minor,
        included_staff: form.staff ? Number(form.staff) : null,
      });
      toast({ title: plan ? "Plan updated" : "Plan created", tone: "success" });
      onClose();
    } catch (error) {
      setProblem(apiError(error).message);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={plan ? `Edit ${plan.name}` : "New plan"}
      description="A price applies to hospitals on this plan from their next renewal. Currency cannot change once created."
      footer={
        <ModalFooter
          start={
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          }
          end={
            <Button type="submit" form={FORM_ID} loading={save.isPending}>
              {plan ? "Save plan" : "Create plan"}
            </Button>
          }
        />
      }
    >
      <form id={FORM_ID} noValidate onSubmit={submit} className="flex flex-col gap-4">
        {problem && <Banner tone="danger" live title={problem} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name" value={form.name} onChange={set("name")} />
          <Input
            label="Code"
            hint="Short, lower case. Cannot change later."
            value={form.code}
            onChange={set("code")}
            disabled={!!plan}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Currency"
            hint={currencies.join(", ")}
            value={form.currency}
            onChange={set("currency")}
            disabled={!!plan}
            maxLength={3}
          />
          <Input
            label="Price a month"
            inputMode="decimal"
            value={form.price}
            onChange={set("price")}
          />
        </div>
        <Input
          label="Staff included"
          optional
          inputMode="numeric"
          value={form.staff}
          onChange={set("staff")}
        />
        <Textarea
          label="What it is for"
          optional
          rows={2}
          maxLength={300}
          value={form.description}
          onChange={set("description")}
        />
      </form>
    </Modal>
  );
}

export function PlansScreen() {
  const plans = usePlans();
  const overview = useOverview();
  const renewals = useRenewals();
  const retire = useRetirePlan();
  const toast = useToast();
  const [editing, setEditing] = useState<Plan | null>(null);
  const [creating, setCreating] = useState(false);
  if (!plans.data || !overview.data) return <Loading label="Loading plans">{null}</Loading>;
  const { revenue } = overview.data;

  async function toggle(plan: Plan) {
    try {
      await retire.mutateAsync({ id: plan.id, is_active: !plan.is_active });
      toast({
        title: plan.is_active ? `${plan.name} taken off sale` : `${plan.name} back on sale`,
        tone: "success",
      });
    } catch (error) {
      toast({ title: apiError(error).message, tone: "error" });
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Revenue"
        title="Plans and revenue"
        description="What you sell, who is on it and what is coming in. Each currency is shown on its own: amounts in different currencies are never added together."
        actions={
          <Button icon={Plus} onClick={() => setCreating(true)}>
            New plan
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile
          label="Monthly recurring"
          icon={CurrencyCircleDollar}
          tone="green"
          value={
            revenue.mrr.length ? (
              <span className="flex flex-col">
                {revenue.mrr.map((m) => (
                  <span key={m.currency}>{formatMoney(m.minor, m.currency)}</span>
                ))}
              </span>
            ) : (
              "None yet"
            )
          }
          caption={`${revenue.active} paying hospitals`}
        />
        <StatTile
          label="Past due"
          icon={Receipt}
          tone="pink"
          value={
            revenue.past_due_value.length ? (
              <span className="flex flex-col">
                {revenue.past_due_value.map((m) => (
                  <span key={m.currency}>{formatMoney(m.minor, m.currency)}</span>
                ))}
              </span>
            ) : (
              "None"
            )
          }
          caption={`${revenue.past_due} ${revenue.past_due === 1 ? "hospital" : "hospitals"}`}
        />
        <StatTile
          label="On trial"
          icon={Receipt}
          tone="amber"
          value={String(revenue.trialing)}
          caption={`${revenue.without_plan} live without a plan`}
        />
      </div>

      <Card title="Plans">
        {plans.data.length === 0 ? (
          <Quiet>
            No plans yet. Create the first one. Prices are yours to set: none are built in.
          </Quiet>
        ) : (
          <ul className="divide-line flex flex-col divide-y">
            {plans.data.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0"
              >
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-body text-ink-900 flex items-center gap-2 font-semibold">
                    {p.name}
                    {!p.is_active && (
                      <span className="text-pill bg-pill-grey text-ink-600 rounded-tag px-2 uppercase">
                        Off sale
                      </span>
                    )}
                  </span>
                  <span className="text-small text-ink-500">
                    {p.hospitals} {p.hospitals === 1 ? "hospital" : "hospitals"}
                    {p.included_staff ? ` · up to ${p.included_staff} staff` : ""}
                    {p.description ? ` · ${p.description}` : ""}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-card-title text-ink-900 tnum">
                    {formatMoney(p.monthly_price_minor, p.currency)}
                    <span className="text-small text-ink-500 font-normal"> / month</span>
                  </span>
                  <Button
                    variant="outline"
                    icon={PencilSimple}
                    aria-label={`Edit ${p.name}`}
                    onClick={() => setEditing(p)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    aria-label={`${p.is_active ? "Take off sale" : "Put on sale"} ${p.name}`}
                    onClick={() => toggle(p)}
                  >
                    {p.is_active ? "Take off sale" : "Put on sale"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card
        title="Renewals in the next 30 days"
        action={
          <span className="text-small text-ink-500">
            Past due: {moneyLines(revenue.past_due_value)}
          </span>
        }
      >
        {!renewals.data || renewals.data.length === 0 ? (
          <Quiet>Nothing renews in the next 30 days.</Quiet>
        ) : (
          <ul className="divide-line flex flex-col divide-y">
            {renewals.data.map((r) => (
              <li
                key={r.hospital_id}
                className="flex items-center justify-between gap-3 py-3 first:pt-0"
              >
                <div className="flex min-w-0 flex-col">
                  <Link
                    href={`/platform/hospitals/${r.hospital_id}`}
                    className="text-body truncate font-semibold text-blue-600 hover:underline"
                  >
                    {r.hospital}
                  </Link>
                  <span className="text-small text-ink-500">
                    {r.plan_name} · {r.status === "past_due" ? "past due since" : "renews"}{" "}
                    {formatDateShort(r.renews_on)}
                  </span>
                </div>
                <span className="text-body text-ink-900 tnum font-semibold">
                  {formatMoney(r.monthly_price_minor, r.currency)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {creating && <PlanDialog plan={null} open onClose={() => setCreating(false)} />}
      {editing && (
        <PlanDialog key={editing.id} plan={editing} open onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
