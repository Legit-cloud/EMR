"use client";

import { Buildings, CalendarCheck, Users, UsersThree } from "@phosphor-icons/react";
import Link from "next/link";

import { Banner } from "@/components/ui/banner";
import { Card } from "@/components/ui/card";
import { KpiBlock } from "@/components/ui/kpi";
import { Loading } from "@/components/ui/skeleton";
import { StatusPill } from "@/components/ui/status-pill";
import { ago, formatDate, useOverview } from "@/lib/platform";

import { statusOf } from "./status";

const number = new Intl.NumberFormat("en-NG");
const MONTH = new Intl.DateTimeFormat("en-NG", { month: "short" });

function monthLabel(key: string): string {
  const [year, month] = key.split("-").map(Number);
  return MONTH.format(new Date(Date.UTC(year, month - 1, 1)));
}

export function PlatformOverview() {
  const overview = useOverview();
  if (overview.isError) {
    return <Banner tone="danger" title="The overview could not be loaded. Try again." />;
  }
  if (!overview.data) return <Loading label="Loading the overview">{null}</Loading>;
  const {
    totals,
    stages,
    signups,
    needs_attention: stalled,
    pending_signups: pending,
  } = overview.data;
  const funnel = [
    { label: "Awaiting email code", count: totals.pending_signups },
    ...stages.map((s) => ({
      label:
        { not_started: "Not signed in yet", setting_up: "Setting up", live: "Live" }[s.stage] ??
        s.stage,
      count: s.count,
    })),
  ];
  const widest = Math.max(1, ...funnel.map((f) => f.count));
  const tallest = Math.max(1, ...signups.map((s) => s.count));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-page-title text-ink-900">Platform overview</h1>
        <p className="text-body-regular text-ink-600">
          Every hospital on the platform, how far their setup has got and how much they use it.
          Counts only: you never see a patient here.
        </p>
      </div>

      <Card>
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          <KpiBlock
            label="Hospitals"
            value={number.format(totals.hospitals)}
            caption={`${totals.live} live, ${totals.setting_up} setting up, ${totals.switched_off} off`}
            icon={{ icon: Buildings }}
          />
          <KpiBlock
            label="Staff accounts"
            value={number.format(totals.staff)}
            caption="At hospitals that are on"
            icon={{ icon: UsersThree, tone: "teal" }}
          />
          <KpiBlock
            label="Patients"
            value={number.format(totals.patients)}
            caption="At hospitals that are on"
            icon={{ icon: Users, tone: "purple" }}
          />
          <KpiBlock
            label="Appointments"
            value={number.format(totals.appointments_30d)}
            caption="In the last 30 days"
            icon={{ icon: CalendarCheck, tone: "green" }}
          />
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Sign-up and setup">
          <ol className="flex flex-col gap-3">
            {funnel.map((f) => (
              <li key={f.label} className="flex flex-col gap-1.5">
                <div className="text-body flex items-center justify-between">
                  <span className="text-ink-900 font-semibold">{f.label}</span>
                  <span className="text-ink-600 tnum">{f.count}</span>
                </div>
                <div className="bg-search-fill h-2 overflow-hidden rounded-full">
                  <div
                    className="h-full rounded-full bg-blue-600"
                    style={{ width: `${(f.count / widest) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ol>
          <p className="text-small text-ink-500">
            Hospitals that are switched off are not counted.
          </p>
        </Card>

        <Card title="New hospitals by month">
          <ul className="flex h-40 items-end gap-3" aria-label="New hospitals by month">
            {signups.map((s) => (
              <li
                key={s.month}
                className="flex h-full flex-1 flex-col items-center justify-end gap-1"
              >
                <span className="text-small text-ink-600 tnum">{s.count}</span>
                <div
                  className="w-full max-w-10 rounded-t-md bg-blue-600"
                  style={{ height: `${Math.max(4, (s.count / tallest) * 100)}%` }}
                />
                <span className="text-small text-ink-500">{monthLabel(s.month)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Needs a nudge">
          {stalled.length === 0 ? (
            <p className="text-body-regular text-ink-600">
              Every hospital that is setting up has been active in the last few days.
            </p>
          ) : (
            <ul className="divide-line flex flex-col divide-y">
              {stalled.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 py-3 first:pt-0">
                  <div className="flex min-w-0 flex-col">
                    <Link
                      href={`/platform/hospitals/${h.id}`}
                      className="text-body truncate font-semibold text-blue-600 hover:underline"
                    >
                      {h.name}
                    </Link>
                    <span className="text-small text-ink-500">
                      Last active {ago(h.last_active ?? h.created_at)}
                    </span>
                  </div>
                  <StatusPill status={statusOf(h)} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Waiting for their email code">
          {pending.length === 0 ? (
            <p className="text-body-regular text-ink-600">Nobody is waiting.</p>
          ) : (
            <ul className="divide-line flex flex-col divide-y">
              {pending.map((p) => (
                <li
                  key={p.email}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="text-body text-ink-900 truncate font-semibold">
                      {p.organisation_name}
                    </span>
                    <span className="text-small text-ink-500 truncate">
                      {p.contact_name} · {p.email} · asked {formatDate(p.requested_at)}
                    </span>
                  </div>
                  {p.code_expired && (
                    <span className="text-pill bg-amber-tint text-amber-text rounded-tag h-6 shrink-0 px-2 leading-6 whitespace-nowrap uppercase">
                      Code expired
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
