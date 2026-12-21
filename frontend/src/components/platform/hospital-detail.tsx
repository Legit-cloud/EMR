"use client";

import { CaretLeft, Power } from "@phosphor-icons/react";
import Link from "next/link";
import { useState } from "react";

import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { KpiBlock } from "@/components/ui/kpi";
import { StatusPill } from "@/components/ui/status-pill";
import { cx } from "@/lib/cx";
import { SETUP_STAGES } from "@/lib/platform-demo";

import { usePlatform } from "./platform-state";
import { statusOf } from "./status";
import { SwitchDialog } from "./switch-dialog";

const number = new Intl.NumberFormat("en-NG");

export function HospitalDetail({ id }: { id: string }) {
  const { hospitals } = usePlatform();
  const [switching, setSwitching] = useState(false);
  const hospital = hospitals.find((h) => h.id === id);

  if (!hospital) {
    return (
      <div className="flex flex-col gap-3">
        <h1 className="text-page-title text-ink-900">Hospital not found</h1>
        <Link href="/platform/hospitals" className="text-body font-semibold text-blue-600">
          Back to hospitals
        </Link>
      </div>
    );
  }

  const reached = SETUP_STAGES.findIndex((s) => s.value === hospital.stage);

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
            <h1 className="text-page-title text-ink-900">{hospital.name}</h1>
            <StatusPill status={statusOf(hospital)} />
          </div>
          <p className="text-body-regular text-ink-600">
            {hospital.city} · signed up {hospital.signedUp}
          </p>
        </div>
        <Button
          variant={hospital.active ? "neutral" : "primary"}
          icon={Power}
          onClick={() => setSwitching(true)}
        >
          {hospital.active ? "Switch off" : "Switch on"}
        </Button>
      </div>

      {!hospital.active && (
        <Banner tone="warning" title="This hospital is switched off">
          Nobody there can sign in. Their records are kept.
        </Banner>
      )}

      <Card>
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          <KpiBlock label="Staff accounts" value={number.format(hospital.users)} />
          <KpiBlock label="Patients" value={number.format(hospital.patients)} />
          <KpiBlock
            label="Appointments"
            value={number.format(hospital.appointments30d)}
            caption="Last 30 days"
          />
          <KpiBlock label="Last active" value={hospital.lastActive ?? "Never"} />
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Setup progress">
          <ol className="flex flex-col gap-3">
            {SETUP_STAGES.map(({ value, label }, index) => {
              const done = index <= reached;
              return (
                <li key={value} className="text-body flex items-center gap-3">
                  <span
                    aria-hidden
                    className={cx(
                      "grid size-6 place-items-center rounded-full text-xs font-bold",
                      done ? "bg-blue-600 text-surface" : "bg-search-fill text-ink-500",
                    )}
                  >
                    {index + 1}
                  </span>
                  <span className={done ? "text-ink-900 font-semibold" : "text-ink-500"}>
                    {label}
                  </span>
                  <span className="sr-only">{done ? "done" : "not yet"}</span>
                </li>
              );
            })}
          </ol>
        </Card>

        <Card title="Hospital details">
          <dl className="text-body grid grid-cols-[auto_1fr] gap-x-6 gap-y-3">
            <dt className="text-ink-500">Administrator</dt>
            <dd className="text-ink-900">{hospital.admin}</dd>
            <dt className="text-ink-500">Email</dt>
            <dd className="text-ink-900 break-all">{hospital.adminEmail}</dd>
            <dt className="text-ink-500">Departments</dt>
            <dd className="text-ink-900">{hospital.departments}</dd>
            <dt className="text-ink-500">Areas in use</dt>
            <dd className="text-ink-900">
              {hospital.modules.length ? hospital.modules.join(", ") : "None yet"}
            </dd>
          </dl>
        </Card>
      </div>

      <SwitchDialog hospital={switching ? hospital : null} onClose={() => setSwitching(false)} />
    </div>
  );
}
