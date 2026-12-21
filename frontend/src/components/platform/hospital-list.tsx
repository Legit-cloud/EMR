"use client";

import { Power } from "@phosphor-icons/react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { SearchPill } from "@/components/ui/search-pill";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { StatusPill } from "@/components/ui/status-pill";
import type { Hospital } from "@/lib/platform-demo";

import { usePlatform } from "./platform-state";
import { statusOf } from "./status";
import { SwitchDialog } from "./switch-dialog";

type Filter = "all" | "live" | "setup" | "off";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "live", label: "Live" },
  { value: "setup", label: "Setting up" },
  { value: "off", label: "Off" },
];

function matches(h: Hospital, filter: Filter): boolean {
  if (filter === "all") return true;
  if (filter === "off") return !h.active;
  if (!h.active) return false;
  return filter === "live" ? h.stage === "live" : h.stage !== "live";
}

const number = new Intl.NumberFormat("en-NG");

export function HospitalList() {
  const { hospitals } = usePlatform();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [switching, setSwitching] = useState<string | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hospitals.filter(
      (h) =>
        matches(h, filter) &&
        (!q || [h.name, h.city, h.admin].some((text) => text.toLowerCase().includes(q))),
    );
  }, [hospitals, filter, query]);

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
          <span className="text-small text-ink-500">{h.city}</span>
        </div>
      ),
    },
    { id: "status", header: "Status", cell: (h) => <StatusPill status={statusOf(h)} /> },
    { id: "admin", header: "Administrator", cell: (h) => h.admin },
    { id: "users", header: "Staff", cell: (h) => <span className="tnum">{h.users}</span> },
    {
      id: "patients",
      header: "Patients",
      cell: (h) => <span className="tnum">{number.format(h.patients)}</span>,
    },
    { id: "last", header: "Last active", cell: (h) => h.lastActive ?? "Never" },
    {
      id: "switch",
      header: "Access",
      cell: (h) => (
        <Button
          variant="neutral"
          icon={Power}
          aria-label={`${h.active ? "Switch off" : "Switch on"} ${h.name}`}
          onClick={() => setSwitching(h.id)}
        >
          {h.active ? "Switch off" : "Switch on"}
        </Button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-page-title text-ink-900">Hospitals</h1>
        <p className="text-body-regular text-ink-600">
          Switch a hospital off or on, and see who has not finished setting up.
        </p>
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
            placeholder="Search by name, city or administrator"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full sm:w-80"
          />
        </div>
        <DataTable
          caption="Hospitals"
          columns={columns}
          rows={rows}
          rowId={(h) => h.id}
          empty={
            <p className="text-body-regular text-ink-600 p-6 text-center">No hospitals match.</p>
          }
        />
      </Card>
      <SwitchDialog
        hospital={hospitals.find((h) => h.id === switching) ?? null}
        onClose={() => setSwitching(null)}
      />
    </div>
  );
}
