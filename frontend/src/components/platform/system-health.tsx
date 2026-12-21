"use client";

import { CheckCircle, Warning, XCircle } from "@phosphor-icons/react";

import { Banner } from "@/components/ui/banner";
import { Card } from "@/components/ui/card";
import { Loading } from "@/components/ui/skeleton";
import { cx } from "@/lib/cx";
import { formatDate, useHealth } from "@/lib/platform";

import { PageHeader } from "./parts";

const LOOK = {
  ok: { icon: CheckCircle, text: "text-green-text", label: "Working" },
  degraded: { icon: Warning, text: "text-amber-text", label: "Degraded" },
  down: { icon: XCircle, text: "text-pink-text", label: "Down" },
} as const;

export function SystemHealthScreen() {
  const health = useHealth();
  if (health.isError) return <Banner tone="danger" title="The checks could not run. Try again." />;
  if (!health.data) return <Loading label="Running checks">{null}</Loading>;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Operations"
        title="System health"
        description="Checked live. This page looks again every 30 seconds while it is open."
      />
      <Banner
        tone={
          health.data.status === "ok"
            ? "info"
            : health.data.status === "degraded"
              ? "warning"
              : "danger"
        }
        title={
          health.data.status === "ok"
            ? "Everything is working"
            : health.data.status === "degraded"
              ? "Something is degraded"
              : "Something is down"
        }
      >
        Last checked {formatDate(health.data.checked_at)}
      </Banner>
      <Card title="Checks">
        <ul className="divide-line flex flex-col divide-y">
          {health.data.checks.map((c) => {
            const look = LOOK[c.status as keyof typeof LOOK];
            return (
              <li key={c.name} className="flex items-center justify-between gap-4 py-4 first:pt-0">
                <div className="flex items-center gap-3">
                  <look.icon aria-hidden size={24} weight="fill" className={look.text} />
                  <div className="flex flex-col">
                    <span className="text-body text-ink-900 font-semibold">{c.name}</span>
                    <span className="text-small text-ink-500">{c.detail}</span>
                  </div>
                </div>
                <span className={cx("text-small font-semibold", look.text)}>
                  {look.label}
                  {c.ms != null ? ` · ${c.ms} ms` : ""}
                </span>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
