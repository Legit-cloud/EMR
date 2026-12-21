"use client";

import {
  Buildings,
  CalendarCheck,
  CurrencyCircleDollar,
  GlobeHemisphereWest,
} from "@phosphor-icons/react";
import Link from "next/link";

import { AreaLineChart } from "@/components/charts/area-line-chart";
import { Banner } from "@/components/ui/banner";
import { Card } from "@/components/ui/card";
import { Loading } from "@/components/ui/skeleton";
import { formatMoney } from "@/lib/money";
import {
  ago,
  formatDate,
  formatDateShort,
  moneyLines,
  useOverview,
  useRenewals,
} from "@/lib/platform";

import { HealthMeter, Initials, PageHeader, Quiet, StatTile } from "./parts";

const number = new Intl.NumberFormat("en-NG");
const MONTH = new Intl.DateTimeFormat("en-NG", { month: "short" });

function monthLabel(key: string): string {
  const [year, month] = key.split("-").map(Number);
  return MONTH.format(new Date(Date.UTC(year, month - 1, 1)));
}

export function PlatformOverview() {
  const overview = useOverview();
  const renewals = useRenewals();
  if (overview.isError) {
    return <Banner tone="danger" title="The overview could not be loaded. Try again." />;
  }
  if (!overview.data) return <Loading label="Loading the overview">{null}</Loading>;
  const {
    totals,
    stages,
    revenue,
    growth,
    regions,
    at_risk: atRisk,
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
  const topRegion = Math.max(1, ...regions.map((r) => r.hospitals));
  const due = (renewals.data ?? []).filter((r) => r.status === "past_due" || r.status === "active");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Platform"
        title="Overview"
        description="Every hospital on the platform, how they are doing and what needs you. Counts only: you never see a patient here."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Monthly revenue"
          icon={CurrencyCircleDollar}
          tone="green"
          value={
            revenue.mrr.length === 0 ? (
              "None yet"
            ) : (
              <span className="flex flex-col">
                {revenue.mrr.map((m) => (
                  <span key={m.currency}>{formatMoney(m.minor, m.currency)}</span>
                ))}
              </span>
            )
          }
          caption={`${revenue.active} paying, ${revenue.trialing} on trial${revenue.past_due ? `, ${revenue.past_due} past due` : ""}`}
        />
        <StatTile
          label="Hospitals"
          icon={Buildings}
          value={number.format(totals.hospitals)}
          caption={`${totals.live} live, ${totals.setting_up} setting up, ${totals.switched_off} off`}
          series={growth.map((g) => g.total)}
        />
        <StatTile
          label="Countries"
          icon={GlobeHemisphereWest}
          tone="teal"
          value={number.format(totals.countries)}
          caption={`${number.format(totals.staff)} staff accounts`}
        />
        <StatTile
          label="Appointments"
          icon={CalendarCheck}
          tone="purple"
          value={number.format(totals.appointments_30d)}
          caption={`Last 30 days · ${number.format(totals.patients)} patients`}
          series={growth.map((g) => g.new)}
        />
      </div>

      {revenue.without_plan > 0 && (
        <Banner tone="warning" title={`${revenue.without_plan} live hospitals have no plan`}>
          They are using the platform but nothing is billed. Set a plan on their page.
        </Banner>
      )}

      <div className="grid gap-5 xl:grid-cols-3">
        <Card title="Hospital growth" className="xl:col-span-2">
          <AreaLineChart
            label="Hospitals on the platform"
            data={growth.map((g) => ({ label: monthLabel(g.month), value: g.total }))}
            height={240}
          />
        </Card>
        <Card title="Setup funnel">
          <ol className="flex flex-col gap-4">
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
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card
          title="At risk"
          action={
            <Link href="/platform/hospitals" className="text-small font-semibold text-blue-600">
              All hospitals
            </Link>
          }
        >
          {atRisk.length === 0 ? (
            <Quiet>No live hospital looks quiet. Nothing to chase.</Quiet>
          ) : (
            <ul className="divide-line flex flex-col divide-y">
              {atRisk.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 py-3 first:pt-0">
                  <div className="flex min-w-0 items-center gap-3">
                    <Initials name={h.name} size={36} />
                    <div className="flex min-w-0 flex-col">
                      <Link
                        href={`/platform/hospitals/${h.id}`}
                        className="text-body truncate font-semibold text-blue-600 hover:underline"
                      >
                        {h.name}
                      </Link>
                      <span className="text-small text-ink-500">
                        Last active {ago(h.last_active)}
                      </span>
                    </div>
                  </div>
                  <HealthMeter score={h.health} label={h.health_label} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="Where hospitals are"
          action={
            <Link href="/platform/regions" className="text-small font-semibold text-blue-600">
              Regions
            </Link>
          }
        >
          <ul className="flex flex-col gap-3">
            {regions.map((r) => (
              <li key={r.country} className="flex flex-col gap-1.5">
                <div className="text-body flex items-center justify-between">
                  <span className="text-ink-900 font-semibold">{r.name}</span>
                  <span className="text-ink-600 tnum">{r.hospitals}</span>
                </div>
                <div className="bg-search-fill h-2 overflow-hidden rounded-full">
                  <div
                    className="bg-teal h-full rounded-full"
                    style={{ width: `${(r.hospitals / topRegion) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Renewals in 30 days">
          {due.length === 0 ? (
            <Quiet>No renewals coming up.</Quiet>
          ) : (
            <ul className="divide-line flex flex-col divide-y">
              {due.slice(0, 5).map((r) => (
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
                      {r.status === "past_due" ? "Past due" : "Renews"}{" "}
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
          {revenue.past_due_value.length > 0 && (
            <p className="text-small text-pink-text">
              Past due in total: {moneyLines(revenue.past_due_value)}
            </p>
          )}
        </Card>

        <Card title="Stalled in setup">
          {stalled.length === 0 ? (
            <Quiet>Every hospital that is setting up has been active lately.</Quiet>
          ) : (
            <ul className="divide-line flex flex-col divide-y">
              {stalled.map((h) => (
                <li key={h.id} className="flex flex-col py-3 first:pt-0">
                  <Link
                    href={`/platform/hospitals/${h.id}`}
                    className="text-body truncate font-semibold text-blue-600 hover:underline"
                  >
                    {h.name}
                  </Link>
                  <span className="text-small text-ink-500">
                    Last active {ago(h.last_active ?? h.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Waiting for their email code">
          {pending.length === 0 ? (
            <Quiet>Nobody is waiting.</Quiet>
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
                      {p.contact_name} · asked {formatDate(p.requested_at)}
                    </span>
                  </div>
                  {p.code_expired && (
                    <span className="text-pill bg-amber-tint text-amber-text rounded-tag h-6 shrink-0 px-2 leading-6 whitespace-nowrap uppercase">
                      Expired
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
