"use client";

import {
  ArrowSquareOut,
  DownloadSimple,
  DotsThreeVertical,
  Plus,
  Power,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Menu } from "@/components/ui/menu";
import { SearchPill } from "@/components/ui/search-pill";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { StatusPill } from "@/components/ui/status-pill";
import {
  type Hospital,
  type HospitalFilter,
  hospitalsCsv,
  useCountries,
  useHospitals,
} from "@/lib/platform";

import { AddHospitalDialog } from "./add-hospital-dialog";
import { CountryChip, HealthMeter, Initials, PageHeader } from "./parts";
import { statusOf } from "./status";
import { SwitchDialog } from "./switch-dialog";

const FILTERS: { value: HospitalFilter; label: string }[] = [
  { value: "", label: "All" },
  { value: "live", label: "Live" },
  { value: "setup", label: "Setting up" },
  { value: "off", label: "Off" },
];

const number = new Intl.NumberFormat("en-NG");

function download(rows: Hospital[]) {
  const blob = new Blob([hospitalsCsv(rows)], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "hospitals.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export function HospitalList() {
  const [filter, setFilter] = useState<HospitalFilter>("");
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [switching, setSwitching] = useState<Hospital | null>(null);
  const [country, setCountry] = useState("");
  const router = useRouter();
  const countries = useCountries();
  const hospitals = useHospitals({ status: filter, q: query, country });

  const columns: Column<Hospital>[] = [
    {
      id: "name",
      header: "Hospital",
      cell: (h) => (
        <div className="flex min-w-0 items-center gap-3">
          <Initials name={h.name} />
          <div className="flex min-w-0 flex-col">
            <Link
              href={`/platform/hospitals/${h.id}`}
              className="text-body truncate font-semibold text-blue-600 hover:underline"
            >
              {h.name}
            </Link>
            <span className="text-small text-ink-500">
              {[h.city || "No city yet", `${h.staff} staff`].join(" · ")}
            </span>
          </div>
        </div>
      ),
    },
    {
      id: "country",
      header: "Country",
      cell: (h) => <CountryChip code={h.country} name={h.country_name} />,
    },
    {
      id: "plan",
      header: "Plan",
      cell: (h) =>
        h.plan_name ? (
          <div className="flex flex-col">
            <span className="text-body text-ink-900 font-semibold">{h.plan_name}</span>
            <span className="text-small text-ink-500">
              {h.subscription_status.replace("_", " ")}
            </span>
          </div>
        ) : (
          <span className="text-small text-ink-500">No plan</span>
        ),
    },
    {
      id: "health",
      header: "Health",
      cell: (h) => <HealthMeter score={h.health} label={h.health_label} />,
    },
    { id: "status", header: "Status", cell: (h) => <StatusPill status={statusOf(h)} /> },
    {
      id: "patients",
      header: "Patients",
      cell: (h) => <span className="tnum">{number.format(h.patients)}</span>,
    },
    {
      id: "more",
      header: "Actions",
      cell: (h) => (
        <Menu
          trigger={<IconButton icon={DotsThreeVertical} label={`Actions for ${h.name}`} />}
          items={[
            {
              label: "Open",
              icon: ArrowSquareOut,
              onSelect: () => router.push(`/platform/hospitals/${h.id}`),
            },
            {
              label: h.is_active ? "Switch off" : "Switch on",
              icon: Power,
              danger: h.is_active,
              onSelect: () => setSwitching(h),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Customers"
        title="Hospitals"
        description="Every customer, with their plan and how healthy their use looks. Add one, switch one off or on, and see who has not finished setting up."
        actions={
          <>
            <Button
              variant="neutral"
              icon={DownloadSimple}
              disabled={!hospitals.data?.length}
              onClick={() => hospitals.data && download(hospitals.data)}
            >
              Export
            </Button>
            <Button icon={Plus} onClick={() => setAdding(true)}>
              Add hospital
            </Button>
          </>
        }
      />
      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedControl
            label="Show hospitals"
            options={FILTERS}
            value={filter}
            onValueChange={setFilter}
          />
          <Select
            label="Country"
            hideLabel
            value={country || "all"}
            onValueChange={(v) => setCountry(v === "all" ? "" : v)}
            options={[
              { value: "all", label: "All countries" },
              ...(countries.data ?? []).map((c) => ({ value: c.code, label: c.name })),
            ]}
            className="w-48"
          />
          <SearchPill
            label="Search hospitals"
            placeholder="Search by name or city"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full sm:ml-auto sm:w-72"
          />
        </div>
        <DataTable
          caption="Hospitals"
          columns={columns}
          rows={hospitals.data}
          rowId={(h) => h.id}
          error={hospitals.isError}
          onRetry={() => hospitals.refetch()}
          empty={
            <p className="text-body-regular text-ink-600 p-6 text-center">No hospitals match.</p>
          }
        />
      </Card>
      <AddHospitalDialog open={adding} onClose={() => setAdding(false)} />
      <SwitchDialog hospital={switching} onClose={() => setSwitching(null)} />
    </div>
  );
}
