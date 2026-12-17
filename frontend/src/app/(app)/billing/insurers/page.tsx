"use client";

import { useEffect, useState, type FormEvent } from "react";

import { Button, Card, Field, Loading, LoadFailed, NoAccess, Notice } from "@/components/legacy-ui";
import { api, apiError, fieldErrors, type Schemas } from "@/lib/api";
import { APPROVAL_STEPS, PAYER_KINDS, shareText } from "@/lib/coverage";

type Insurer = Schemas["Insurer"];

/** HMOs and NHIS: the share each pays, and which steps of care it wants approved first. */
export default function InsurersPage() {
  const [insurers, setInsurers] = useState<Insurer[] | "forbidden" | "error" | null>(null);
  const [form, setForm] = useState({ name: "", code: "", kind: "hmo" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [starter, setStarter] = useState<string | null>(null);

  async function load() {
    const { data, response } = await api.GET("/api/billing/insurers/");
    setInsurers(
      response.status === 403 ? "forbidden" : response.ok ? (data?.results ?? []) : "error",
    );
  }

  useEffect(() => {
    load();
  }, []);

  async function loadStarter() {
    const { data, error } = await api.POST("/api/billing/insurers/load-starter/");
    if (error) return setStarter(apiError(error).message);
    setStarter(
      data.added === 0
        ? "The starter list is already here."
        : `${data.added} payers added. Check each name and its rules against your contracts.`,
    );
    load();
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    // A new payer starts with the usual share and steps for its kind; edit them afterwards.
    const { error } = await api.POST("/api/billing/insurers/", {
      body: { ...form, kind: form.kind as Insurer["kind"] },
    });
    if (error) {
      const problem = apiError(error);
      setErrors(fieldErrors(problem));
      return setFailure(problem.code === "validation_error" ? null : problem.message);
    }
    setForm({ name: "", code: "", kind: "hmo" });
    setErrors({});
    setFailure(null);
    load();
  }

  if (insurers === null) return <Loading />;
  if (insurers === "forbidden") return <NoAccess />;
  if (insurers === "error") return <LoadFailed what="The insurers" onRetry={load} />;

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Insurers</h1>
        <Button variant="secondary" onClick={loadStarter}>
          Add the starter HMO list
        </Button>
      </div>
      {starter && <Notice tone="info" title={starter} />}
      <Card title="Add HMO or NHIS">
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-2">
          {failure && (
            <div className="sm:col-span-2">
              <Notice tone="error" title={failure} />
            </div>
          )}
          <Field
            label="Name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            error={errors.name}
          />
          <Field
            label="Short code"
            required
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            error={errors.code}
            hint="Letters, numbers and hyphens"
          />
          <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
            Kind
            <select
              value={form.kind}
              onChange={(e) => setForm({ ...form, kind: e.target.value })}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 font-normal"
            >
              {PAYER_KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2">
            <Button type="submit">Add insurer</Button>
          </div>
        </form>
      </Card>
      {insurers.length === 0 ? (
        <p className="text-slate-600">No insurers yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
          {insurers.map((i) => (
            <InsurerRow key={i.id} insurer={i} onSaved={load} />
          ))}
        </ul>
      )}
    </div>
  );
}

function InsurerRow({ insurer, onSaved }: { insurer: Insurer; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [percent, setPercent] = useState(String((insurer.default_coverage_bp ?? 10_000) / 100));
  const [steps, setSteps] = useState<string[]>(insurer.approval_steps ?? []);
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    const value = Number(percent);
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      return setProblem("Enter a share between 0 and 100.");
    }
    setProblem(null);
    const { error } = await api.PATCH("/api/billing/insurers/{id}/", {
      params: { path: { id: insurer.id } },
      body: {
        default_coverage_bp: Math.round(value * 100),
        approval_steps: steps as Insurer["approval_steps"],
      },
    });
    if (error) return setProblem(apiError(error).message);
    setSaved(true);
    onSaved();
  }

  const kind = PAYER_KINDS.find((k) => k.value === insurer.kind)?.label ?? insurer.kind;
  return (
    <li data-testid="insurer" className="flex flex-col gap-2 p-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-medium">{insurer.name}</span>
        <span className="font-mono text-xs text-slate-600">{insurer.code}</span>
        <span className="text-sm text-slate-600">
          {kind} · pays {shareText(insurer.default_coverage_bp ?? 10_000)}
        </span>
        {insurer.is_active === false && <span className="text-sm text-slate-500">inactive</span>}
        <button
          type="button"
          className="ml-auto text-sm text-blue-700 underline"
          aria-expanded={open}
          aria-label={`Rules for ${insurer.name}`}
          onClick={() => setOpen(!open)}
        >
          {open ? "Close" : "Rules"}
        </button>
      </div>
      {open && (
        <form onSubmit={save} className="flex flex-col gap-3 rounded-md bg-slate-50 p-3">
          {problem && <Notice tone="error" title={problem} />}
          {saved && <Notice tone="success" title="Rules saved" />}
          <Field
            label="Share the payer pays (%)"
            value={percent}
            onChange={(e) => setPercent(e.target.value)}
            hint="Used for new bills. 100 means the payer covers the whole bill."
          />
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 text-sm font-medium">
              Steps that need the payer&apos;s code
            </legend>
            {APPROVAL_STEPS.map((step) => (
              <label key={step.value} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={steps.includes(step.value)}
                  onChange={(e) =>
                    setSteps(
                      e.target.checked
                        ? [...steps, step.value]
                        : steps.filter((s) => s !== step.value),
                    )
                  }
                />
                {step.label}
              </label>
            ))}
          </fieldset>
          <div>
            <Button type="submit">Save rules</Button>
          </div>
        </form>
      )}
    </li>
  );
}
