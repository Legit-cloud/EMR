import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { PlatformProvider } from "@/components/platform/platform-state";
import { PlatformShell } from "@/components/platform/shell";

export const metadata = { title: "Platform console" };

/**
 * The platform owner's back office. It runs on demo data and is only reachable in demo mode:
 * there is no platform API or super admin sign-in yet, so a live deployment answers 404.
 */
export default function PlatformLayout({ children }: { children: ReactNode }) {
  if (process.env.NEXT_PUBLIC_USE_MOCKS !== "true") notFound();
  return (
    <PlatformProvider>
      <PlatformShell>{children}</PlatformShell>
    </PlatformProvider>
  );
}
