"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, type Schemas, unwrap } from "@/lib/api";

export type Hospital = Schemas["Hospital"];
export type HospitalDetail = Schemas["HospitalDetail"];
export type Overview = Schemas["Overview"];
export type PlatformNote = Schemas["Note"];
export type PlatformAction = Schemas["Activity"];
export type HospitalFilter = "" | "live" | "setup" | "off";

const ROOT = ["platform"] as const;

export function useOverview() {
  return useQuery({
    queryKey: [...ROOT, "overview"],
    queryFn: () => unwrap(api.GET("/api/platform/overview/")),
  });
}

export function useHospitals(filters: { status: HospitalFilter; q: string }) {
  return useQuery({
    queryKey: [...ROOT, "hospitals", filters],
    queryFn: () =>
      unwrap(
        api.GET("/api/platform/hospitals/", {
          params: { query: { ...(filters.status && { status: filters.status }), q: filters.q } },
        }),
      ),
    placeholderData: (previous) => previous,
  });
}

export function useHospital(id: string) {
  return useQuery({
    queryKey: [...ROOT, "hospital", id],
    queryFn: () => unwrap(api.GET("/api/platform/hospitals/{id}/", { params: { path: { id } } })),
  });
}

export function useNotes(id: string) {
  return useQuery({
    queryKey: [...ROOT, "notes", id],
    queryFn: () =>
      unwrap(api.GET("/api/platform/hospitals/{id}/notes/", { params: { path: { id } } })),
  });
}

export function useActivity(hospital?: string) {
  return useQuery({
    queryKey: [...ROOT, "activity", hospital ?? "all"],
    queryFn: () =>
      unwrap(
        api.GET("/api/platform/activity/", {
          params: { query: hospital ? { hospital } : {} },
        }),
      ),
  });
}

/** Every change here can alter what any platform screen shows, so all of them reload. */
function useRefresh() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: ROOT });
}

export function useSwitch(id: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ on, reason }: { on: boolean; reason: string }) =>
      unwrap(
        api.POST(
          on
            ? "/api/platform/hospitals/{id}/switch-on/"
            : "/api/platform/hospitals/{id}/switch-off/",
          { params: { path: { id } }, body: { reason } },
        ),
      ),
    onSuccess: refresh,
  });
}

export function useProvision() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: Schemas["ProvisionRequest"]) =>
      unwrap(api.POST("/api/platform/hospitals/", { body })),
    onSuccess: refresh,
  });
}

export function useAddNote(id: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: string) =>
      unwrap(
        api.POST("/api/platform/hospitals/{id}/notes/", {
          params: { path: { id } },
          body: { body },
        }),
      ),
    onSuccess: refresh,
  });
}

export function useResendInvite(id: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (userId: string) =>
      unwrap(
        api.POST("/api/platform/hospitals/{id}/administrators/{user_id}/resend-invite/", {
          params: { path: { id, user_id: userId } },
        }),
      ),
    onSuccess: refresh,
  });
}

const DATE = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" });

export function formatDate(iso: string | null | undefined): string {
  return iso ? DATE.format(new Date(iso)) : "Never";
}

/** "today", "3 days ago": how long since something happened. */
export function ago(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "never";
  const days = Math.floor((now - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "today";
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/** One hospital's row, as CSV text for a spreadsheet. */
export function hospitalsCsv(rows: Hospital[]): string {
  const cell = (v: string | number) => `"${String(v).replaceAll('"', '""')}"`;
  const head = [
    "Hospital",
    "City",
    "Status",
    "Staff",
    "Patients",
    "Appointments (30 days)",
    "Signed up",
    "Last active",
  ];
  const lines = rows.map((h) =>
    [
      h.name,
      h.city,
      h.is_active ? h.stage : "switched off",
      h.staff,
      h.patients,
      h.appointments_30d,
      formatDate(h.created_at),
      formatDate(h.last_active),
    ]
      .map(cell)
      .join(","),
  );
  return [head.map(cell).join(","), ...lines].join("\n");
}
