"use client";

import { ShieldCheck, ShieldWarning } from "@phosphor-icons/react";

import { Card } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { StatusPill } from "@/components/ui/status-pill";
import { ago, type TeamMember, useTeam } from "@/lib/platform";

import { Initials, PageHeader } from "./parts";

export function TeamScreen() {
  const team = useTeam();
  const columns: Column<TeamMember>[] = [
    {
      id: "name",
      header: "Person",
      cell: (m) => (
        <div className="flex min-w-0 items-center gap-3">
          <Initials name={m.name || m.username} size={36} />
          <div className="flex min-w-0 flex-col">
            <span className="text-body text-ink-900 font-semibold">{m.name || m.username}</span>
            <span className="text-small text-ink-500 break-all">{m.email}</span>
          </div>
        </div>
      ),
    },
    { id: "username", header: "Username", cell: (m) => m.username },
    {
      id: "mfa",
      header: "Authenticator",
      cell: (m) => (
        <StatusPill
          status={
            m.has_authenticator
              ? { label: "Set up", tone: "green", icon: ShieldCheck }
              : { label: "Not set up", tone: "amber", icon: ShieldWarning }
          }
        />
      ),
    },
    { id: "last", header: "Last signed in", cell: (m) => ago(m.last_login) },
    {
      id: "active",
      header: "Access",
      cell: (m) => (m.is_active ? "Active" : <span className="text-pink-text">Switched off</span>),
    },
  ];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Admin"
        title="Platform team"
        description="Everyone who can open this console. Each needs an authenticator, and every change they make is recorded."
      />
      <Card>
        <DataTable
          caption="Platform team"
          columns={columns}
          rows={team.data}
          rowId={(m) => m.id}
          error={team.isError}
          onRetry={() => team.refetch()}
          empty={<p className="text-body-regular text-ink-600 p-6 text-center">No one yet.</p>}
        />
      </Card>
    </div>
  );
}
