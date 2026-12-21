"use client";

import { Card } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { type Region, useRegions } from "@/lib/platform";

import { CountryChip, PageHeader } from "./parts";

const number = new Intl.NumberFormat("en-NG");

export function RegionsScreen() {
  const regions = useRegions();
  const columns: Column<Region>[] = [
    {
      id: "country",
      header: "Country",
      cell: (r) => <CountryChip code={r.country} name={r.name} />,
    },
    {
      id: "hospitals",
      header: "Hospitals",
      cell: (r) => <span className="tnum">{r.hospitals}</span>,
    },
    { id: "live", header: "Live", cell: (r) => <span className="tnum">{r.live}</span> },
    { id: "off", header: "Off", cell: (r) => <span className="tnum">{r.switched_off}</span> },
    {
      id: "staff",
      header: "Staff",
      cell: (r) => <span className="tnum">{number.format(r.staff)}</span>,
    },
    {
      id: "patients",
      header: "Patients",
      cell: (r) => <span className="tnum">{number.format(r.patients)}</span>,
    },
    {
      id: "visits",
      header: "Appointments (30 days)",
      cell: (r) => <span className="tnum">{number.format(r.appointments_30d)}</span>,
    },
    { id: "currency", header: "Currency", cell: (r) => r.currency },
    {
      id: "tz",
      header: "Time zone",
      cell: (r) => <span className="text-small text-ink-600">{r.timezone}</span>,
    },
  ];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Customers"
        title="Regions"
        description="Where your hospitals are. Each country brings its own currency, time zone and data-protection law, so check the residency terms before opening a new one."
      />
      <Card>
        <DataTable
          caption="Regions"
          columns={columns}
          rows={regions.data}
          rowId={(r) => r.country}
          error={regions.isError}
          onRetry={() => regions.refetch()}
          empty={
            <p className="text-body-regular text-ink-600 p-6 text-center">No hospitals yet.</p>
          }
        />
      </Card>
    </div>
  );
}
