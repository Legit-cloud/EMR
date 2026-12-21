"use client";

import { DownloadSimple, Plus, Power } from "@phosphor-icons/react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { SearchPill } from "@/components/ui/search-pill";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { StatusPill } from "@/components/ui/status-pill";
import {
  ago,
  type Hospital,
  type HospitalFilter,
  hospitalsCsv,
  useHospitals,
} from "@/lib/platform";

import { AddHospitalDialog } from "./add-hospital-dialog";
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
  const hospitals = useHospitals({ status: filter, q: query });

  const columns: Column<Hospital>[] = [
    {
      id: "name",
      header: "Hospital",
      cell: (h) => (
        <div className="flex min-w-0 flex-col">
          <Link
            href={`/platform/hospitals/${h.id}`}
            className="text-body truncate font-semibold text-blue-600 hover:underline"
          >
            {h.name}
          </Link>
          <span className="text-small text-ink-500">{h.city || "No city yet"}</span>
        </div>
      ),
    },
    { id: "status", header: "Status", cell: (h) => <StatusPill status={statusOf(h)} /> },
    { id: "staff", header: "Staff", cell: (h) => <span className="tnum">{h.staff}</span> },
    {
      id: "patients",
      header: "Patients",
      cell: (h) => <span className="tnum">{number.format(h.patients)}</span>,
    },
    { id: "last", header: "Last active", cell: (h) => ago(h.last_active) },
    {
      id: "switch",
      header: "Access",
      cell: (h) => (
        <Button
          variant="neutral"
          icon={Power}
          aria-label={`${h.is_active ? "Switch off" : "Switch on"} ${h.name}`}
          onClick={() => setSwitching(h)}
        >
          {h.is_active ? "Switch off" : "Switch on"}
        </Button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-page-title text-ink-900">Hospitals</h1>
          <p className="text-body-regular text-ink-600">
            Add a hospital, switch one off or on, and see who has not finished setting up.
          </p>
        </div>
        <div className="flex gap-2">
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
        </div>
      </div>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedControl
            label="Show hospitals"
            options={FILTERS}
            value={filter}
            onValueChange={setFilter}
          />
          <SearchPill
            label="Search hospitals"
            placeholder="Search by name or city"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full sm:w-80"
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
