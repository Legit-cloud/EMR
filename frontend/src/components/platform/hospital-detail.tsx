"use client";

import { CaretLeft, Power } from "@phosphor-icons/react";
import Link from "next/link";
import { type FormEvent, useState } from "react";

import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { KpiBlock } from "@/components/ui/kpi";
import { Loading } from "@/components/ui/skeleton";
import { StatusPill } from "@/components/ui/status-pill";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { apiError } from "@/lib/api";
import {
  ago,
  formatDate,
  type HospitalDetail as Detail,
  useAddNote,
  useHospital,
  useNotes,
  useResendInvite,
} from "@/lib/platform";

import { ActivityList } from "./activity";
import { statusOf } from "./status";
import { SwitchDialog } from "./switch-dialog";

const number = new Intl.NumberFormat("en-NG");

function Administrators({ hospital }: { hospital: Detail }) {
  const resend = useResendInvite(hospital.id);
  const toast = useToast();
  async function send(id: string, email: string) {
    try {
      await resend.mutateAsync(id);
      toast({ title: "Invitation sent", description: email, tone: "success" });
    } catch (error) {
      toast({ title: apiError(error).message, tone: "error" });
    }
  }
  return (
    <Card title="Administrators">
      <ul className="divide-line flex flex-col divide-y">
        {hospital.administrators.map((a) => (
          <li
            key={a.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0"
          >
            <div className="flex min-w-0 flex-col">
              <span className="text-body text-ink-900 font-semibold">{a.name}</span>
              <span className="text-small text-ink-500 break-all">{a.email}</span>
              <span className="text-small text-ink-500">
                {a.last_login ? `Last signed in ${ago(a.last_login)}` : "Has not signed in yet"}
              </span>
            </div>
            {!a.last_login && (
              <Button
                variant="outline"
                loading={resend.isPending}
                aria-label={`Resend invitation to ${a.name}`}
                onClick={() => send(a.id, a.email)}
              >
                Resend invitation
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Notes({ id }: { id: string }) {
  const notes = useNotes(id);
  const add = useAddNote(id);
  const [body, setBody] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    try {
      await add.mutateAsync(body);
      setBody("");
    } catch (error) {
      setProblem(apiError(error).message);
    }
  }

  return (
    <Card title="Internal notes">
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        {problem && <Banner tone="danger" live title={problem} />}
        <Textarea
          label="Add a note"
          hint="Only the platform team sees this. Never put patient information here."
          rows={3}
          maxLength={2000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <div>
          <Button type="submit" loading={add.isPending} disabled={!body.trim()}>
            Save note
          </Button>
        </div>
      </form>
      {notes.data?.length === 0 && <p className="text-body-regular text-ink-600">No notes yet.</p>}
      <ul className="divide-line flex flex-col divide-y">
        {notes.data?.map((n) => (
          <li key={n.id} className="flex flex-col gap-1 py-3 first:pt-0">
            <p className="text-body-regular text-ink-900 whitespace-pre-wrap">{n.body}</p>
            <span className="text-small text-ink-500">
              {n.author} · {formatDate(n.created_at)}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function HospitalDetail({ id }: { id: string }) {
  const hospital = useHospital(id);
  const [switching, setSwitching] = useState(false);

  if (hospital.isError) {
    return (
      <div className="flex flex-col gap-3">
        <h1 className="text-page-title text-ink-900">Hospital not found</h1>
        <Link href="/platform/hospitals" className="text-body font-semibold text-blue-600">
          Back to hospitals
        </Link>
      </div>
    );
  }
  const h = hospital.data;
  if (!h) return <Loading label="Loading the hospital">{null}</Loading>;

  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/platform/hospitals"
        className="text-body inline-flex items-center gap-1 font-semibold text-blue-600"
      >
        <CaretLeft aria-hidden size={16} />
        Hospitals
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-page-title text-ink-900">{h.name}</h1>
            <StatusPill status={statusOf(h)} />
          </div>
          <p className="text-body-regular text-ink-600">
            {[h.city, `signed up ${formatDate(h.created_at)}`].filter(Boolean).join(" · ")}
          </p>
        </div>
        <Button
          variant={h.is_active ? "neutral" : "primary"}
          icon={Power}
          onClick={() => setSwitching(true)}
        >
          {h.is_active ? "Switch off" : "Switch on"}
        </Button>
      </div>

      {!h.is_active && (
        <Banner tone="warning" title="This hospital is switched off">
          Nobody there can sign in. Their records are kept.
        </Banner>
      )}

      <Card>
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          <KpiBlock label="Staff accounts" value={number.format(h.staff)} />
          <KpiBlock label="Patients" value={number.format(h.patients)} />
          <KpiBlock
            label="Appointments"
            value={number.format(h.appointments_30d)}
            caption="Last 30 days"
          />
          <KpiBlock label="Last active" value={ago(h.last_active)} />
        </div>
      </Card>

      <Tabs
        label="Hospital"
        defaultValue="people"
        items={[
          {
            value: "people",
            label: "People and setup",
            content: (
              <div className="flex flex-col gap-5">
                <Administrators hospital={h} />
                <Card title="Setup">
                  <dl className="text-body grid grid-cols-[auto_1fr] gap-x-6 gap-y-3">
                    <dt className="text-ink-500">Departments</dt>
                    <dd className="text-ink-900">{h.departments}</dd>
                    <dt className="text-ink-500">Areas in use</dt>
                    <dd className="text-ink-900">
                      {h.modules.length ? h.modules.join(", ") : "None chosen yet"}
                    </dd>
                  </dl>
                </Card>
              </div>
            ),
          },
          { value: "notes", label: "Notes", content: <Notes id={id} /> },
          {
            value: "activity",
            label: "Activity",
            content: (
              <Card title="Actions taken on this hospital">
                <ActivityList hospital={id} />
              </Card>
            ),
          },
        ]}
      />

      <SwitchDialog hospital={switching ? h : null} onClose={() => setSwitching(false)} />
    </div>
  );
}
