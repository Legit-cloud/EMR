"use client";

import { Buildings, CalendarCheck, Users, UsersThree } from "@phosphor-icons/react";
import Link from "next/link";

import { Card } from "@/components/ui/card";
import { KpiBlock } from "@/components/ui/kpi";
import { StatusPill } from "@/components/ui/status-pill";
import {
  daysBetween,
  DEMO_TODAY,
  SETUP_STAGES,
  stalledSetups,
  totalsOf,
} from "@/lib/platform-demo";

import { usePlatform } from "./platform-state";
import { statusOf } from "./status";

const number = new Intl.NumberFormat("en-NG");

export function PlatformOverview() {
  const { hospitals } = usePlatform();
  const totals = totalsOf(hospitals);
  const stalled = stalledSetups(hospitals);
  const active = hospitals.filter((h) => h.active);
  const recent = [...hospitals].sort((a, b) => b.signedUp.localeCompare(a.signedUp)).slice(0, 4);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-page-title text-ink-900">Platform overview</h1>
        <p className="text-body-regular text-ink-600">
          Every hospital on the platform, how far their setup has got and how much they use it.
        </p>
      </div>

      <Card>
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          <KpiBlock
            label="Hospitals"
            value={number.format(totals.hospitals)}
            caption={`${totals.live} live, ${totals.settingUp} setting up, ${totals.switchedOff} off`}
            icon={{ icon: Buildings }}
          />
          <KpiBlock
            label="Staff accounts"
            value={number.format(totals.users)}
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
            value={number.format(totals.appointments30d)}
            caption="In the last 30 days"
            icon={{ icon: CalendarCheck, tone: "green" }}
          />
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Sign-up and setup">
          <ol className="flex flex-col gap-3">
            {SETUP_STAGES.map(({ value, label }) => {
              const count = active.filter((h) => h.stage === value).length;
              const share = active.length ? (count / active.length) * 100 : 0;
              return (
                <li key={value} className="flex flex-col gap-1.5">
                  <div className="text-body flex items-center justify-between">
                    <span className="text-ink-900 font-semibold">{label}</span>
                    <span className="text-ink-600 tnum">{count}</span>
                  </div>
                  <div className="bg-search-fill h-2 overflow-hidden rounded-full">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{ width: `${share}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="text-small text-ink-500">
            Hospitals that are switched off are not counted here.
          </p>
        </Card>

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
                      {h.admin}: quiet for {daysBetween(h.lastActive ?? h.signedUp, DEMO_TODAY)}{" "}
                      days
                    </span>
                  </div>
                  <StatusPill status={statusOf(h)} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card
        title="Newest hospitals"
        action={
          <Link href="/platform/hospitals" className="text-body font-semibold text-blue-600">
            See all
          </Link>
        }
      >
        <ul className="divide-line flex flex-col divide-y">
          {recent.map((h) => (
            <li key={h.id} className="flex items-center justify-between gap-3 py-3 first:pt-0">
              <div className="flex min-w-0 flex-col">
                <Link
                  href={`/platform/hospitals/${h.id}`}
                  className="text-body text-ink-900 truncate font-semibold hover:underline"
                >
                  {h.name}
                </Link>
                <span className="text-small text-ink-500">
                  {h.city} · signed up {h.signedUp}
                </span>
              </div>
              <StatusPill status={statusOf(h)} />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
