"use client";

import { useState } from "react";

import { Banner } from "@/components/ui/banner";
import { useCurrentNotices } from "@/lib/platform";

const TONE = { info: "info", maintenance: "warning", warning: "danger" } as const;

/** Notices from the platform team, shown at the top of every staff screen until they end. */
export function PlatformNotices({ enabled }: { enabled: boolean }) {
  const notices = useCurrentNotices(enabled);
  const [hidden, setHidden] = useState<string[]>([]);
  const shown = (notices.data ?? []).filter((n) => !hidden.includes(n.id));
  if (shown.length === 0) return null;
  return (
    <div
      className="flex flex-col gap-2 pb-4"
      aria-label="Notices from the platform team"
      role="region"
    >
      {shown.map((n) => (
        <Banner
          key={n.id}
          tone={TONE[n.severity as keyof typeof TONE] ?? "info"}
          title={n.title}
          action={
            <button
              type="button"
              aria-label={`Dismiss ${n.title}`}
              className="text-body font-semibold text-blue-600"
              onClick={() => setHidden((h) => [...h, n.id])}
            >
              Dismiss
            </button>
          }
        >
          {n.body}
        </Banner>
      ))}
    </div>
  );
}
