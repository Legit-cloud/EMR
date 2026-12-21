"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, type Schemas, unwrap } from "@/lib/api";
import { formatMoney } from "@/lib/money";

export type Hospital = Schemas["Hospital"];
export type HospitalDetail = Schemas["HospitalDetail"];
export type Overview = Schemas["Overview"];
export type PlatformNote = Schemas["Note"];
export type PlatformAction = Schemas["Activity"];
export type HospitalFilter = "" | "live" | "setup" | "off";
export type Plan = Schemas["Plan"];
export type Region = Schemas["Region"];
export type Announcement = Schemas["Announcement"];
export type Renewal = Schemas["Renewal"];
export type SystemHealth = Schemas["SystemHealth"];
export type TeamMember = Schemas["TeamMember"];
export type Country = Schemas["Country"];

const ROOT = ["platform"] as const;

export function useOverview() {
  return useQuery({
    queryKey: [...ROOT, "overview"],
    queryFn: () => unwrap(api.GET("/api/platform/overview/")),
  });
}

export function useHospitals(filters: { status: HospitalFilter; q: string; country?: string }) {
  return useQuery({
    queryKey: [...ROOT, "hospitals", filters],
    queryFn: () =>
      unwrap(
        api.GET("/api/platform/hospitals/", {
          params: {
            query: {
              ...(filters.status && { status: filters.status }),
              ...(filters.country && { country: filters.country }),
              q: filters.q,
            },
          },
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

export function useRegions() {
  return useQuery({
    queryKey: [...ROOT, "regions"],
    queryFn: () => unwrap(api.GET("/api/platform/regions/")),
  });
}

export function useCountries() {
  return useQuery({
    queryKey: [...ROOT, "countries"],
    queryFn: () => unwrap(api.GET("/api/platform/countries/")),
    staleTime: Infinity,
  });
}

export function usePlans() {
  return useQuery({
    queryKey: [...ROOT, "plans"],
    queryFn: () => unwrap(api.GET("/api/platform/plans/")),
  });
}

export function useSavePlan() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, ...body }: { id?: string } & Schemas["PlanRequest"]) =>
      id
        ? unwrap(
            api.PATCH("/api/platform/plans/{id}/", {
              params: { path: { id } },
              body: {
                name: body.name,
                description: body.description,
                monthly_price_minor: body.monthly_price_minor,
                included_staff: body.included_staff,
              },
            }),
          )
        : unwrap(api.POST("/api/platform/plans/", { body })),
    onSuccess: refresh,
  });
}

export function useRetirePlan() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      unwrap(
        api.PATCH("/api/platform/plans/{id}/", { params: { path: { id } }, body: { is_active } }),
      ),
    onSuccess: refresh,
  });
}

export function useSetSubscription(id: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: Schemas["SubscriptionInputRequest"]) =>
      unwrap(
        api.PUT("/api/platform/hospitals/{id}/subscription/", {
          params: { path: { id } },
          body,
        }),
      ),
    onSuccess: refresh,
  });
}

export function useRenewals() {
  return useQuery({
    queryKey: [...ROOT, "renewals"],
    queryFn: () => unwrap(api.GET("/api/platform/renewals/")),
  });
}

export function useAnnouncements() {
  return useQuery({
    queryKey: [...ROOT, "announcements"],
    queryFn: () => unwrap(api.GET("/api/platform/announcements/")),
  });
}

export function usePublishAnnouncement() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: Schemas["AnnouncementInputRequest"]) =>
      unwrap(api.POST("/api/platform/announcements/", { body })),
    onSuccess: refresh,
  });
}

export function useEndAnnouncement() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.POST("/api/platform/announcements/{id}/end/", { params: { path: { id } } })),
    onSuccess: refresh,
  });
}

/** The platform's own state; checked again every half minute while the screen is open. */
export function useHealth() {
  return useQuery({
    queryKey: [...ROOT, "health"],
    queryFn: () => unwrap(api.GET("/api/platform/health/")),
    refetchInterval: 30_000,
  });
}

export function useInviteMember() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: Schemas["InviteTeamMemberRequest"]) =>
      unwrap(api.POST("/api/platform/team/", { body })),
    onSuccess: refresh,
  });
}

export function useResendTeamInvite() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.POST("/api/platform/team/{id}/resend-invite/", { params: { path: { id } } })),
    onSuccess: refresh,
  });
}

export function useSettings() {
  return useQuery({
    queryKey: [...ROOT, "settings"],
    queryFn: () => unwrap(api.GET("/api/platform/settings/")),
  });
}

export function useSaveSettings() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: Schemas["PlatformSettingsRequest"]) =>
      unwrap(api.PUT("/api/platform/settings/", { body })),
    onSuccess: refresh,
  });
}

/** Needs the current password and a fresh authenticator code, sent together. */
export function useChangePassword() {
  return useMutation({
    mutationFn: (body: Schemas["ChangePasswordRequest"]) =>
      unwrap(api.POST("/api/accounts/auth/change-password/", { body })),
  });
}

export function useTeam() {
  return useQuery({
    queryKey: [...ROOT, "team"],
    queryFn: () => unwrap(api.GET("/api/platform/team/")),
  });
}

/** The platform's notices for the signed-in person's hospital (used by the staff app). */
export function useCurrentNotices(enabled = true) {
  return useQuery({
    queryKey: ["platform-notices"],
    queryFn: () => unwrap(api.GET("/api/platform/announcements/current/")),
    enabled,
    staleTime: 5 * 60_000,
  });
}

/** "₦50,000.00 and GH₵900.00": one figure per currency, never added together. */
export function moneyLines(lines: { currency: string; minor: number }[]): string {
  return lines.length
    ? lines.map((l) => formatMoney(l.minor, l.currency)).join(" and ")
    : "None yet";
}

export const HEALTH_TEXT: Record<Hospital["health_label"], string> = {
  healthy: "Healthy",
  steady: "Steady",
  at_risk: "At risk",
  onboarding: "Onboarding",
  off: "Off",
};

const DATE = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" });

export function formatDate(iso: string | null | undefined): string {
  return iso ? DATE.format(new Date(iso)) : "Never";
}

const SHORT = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short" });

export function formatDateShort(iso: string): string {
  return SHORT.format(new Date(iso));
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
    "Country",
    "City",
    "Plan",
    "Health",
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
      h.country_name,
      h.city,
      h.plan_name || "No plan",
      HEALTH_TEXT[h.health_label],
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
