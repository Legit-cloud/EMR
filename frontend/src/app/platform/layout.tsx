"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";

import { StepUpDialog } from "@/components/auth/step-up-dialog";
import { PlatformShell } from "@/components/platform/shell";
import { Loading } from "@/components/ui/skeleton";
import { api } from "@/lib/api";

/**
 * The platform owner's back office. Only a platform super admin gets in: everyone else is sent
 * to sign in, or back to their own app. The API enforces the same rule on every request.
 */
export default function PlatformLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const me = useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const { data, response } = await api.GET("/api/accounts/auth/me/");
      return response.ok && data ? data : null;
    },
    staleTime: 5 * 60_000,
  });

  const signedOut = me.isSuccess && me.data === null;
  const notPlatform = !!me.data && !me.data.is_platform_admin;
  useEffect(() => {
    if (signedOut) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    else if (notPlatform) router.replace("/dashboard");
  }, [signedOut, notPlatform, router, pathname]);

  if (!me.data || notPlatform) {
    return (
      <main className="p-6">
        <Loading label="Checking your session">{null}</Loading>
      </main>
    );
  }

  const name =
    [me.data.first_name, me.data.last_name].filter(Boolean).join(" ") || me.data.username;
  async function signOut() {
    await api.POST("/api/accounts/auth/logout/");
    router.replace("/login");
    queryClient.clear();
  }

  return (
    <PlatformShell name={name} onSignOut={signOut}>
      <StepUpDialog />
      {children}
    </PlatformShell>
  );
}
