"use client";

import { Buildings, ChartBar, ClockCounterClockwise, SignOut } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { LogoMark, PRODUCT_NAME } from "@/components/layout/logo";
import { FOCUS_RING } from "@/components/ui/focus";
import { cx } from "@/lib/cx";

const ITEMS = [
  { label: "Overview", href: "/platform", icon: ChartBar },
  { label: "Hospitals", href: "/platform/hospitals", icon: Buildings },
  { label: "Activity", href: "/platform/activity", icon: ClockCounterClockwise },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/platform" ? pathname === href : pathname.startsWith(href);
}

type Props = { name: string; onSignOut: () => void; children: ReactNode };

/** The platform owner's back office: its own sidebar, apart from the hospital app. */
export function PlatformShell({ name, onSignOut, children }: Props) {
  const pathname = usePathname();
  const links = (className: string) =>
    ITEMS.map(({ label, href, icon: Glyph }) => {
      const active = isActive(pathname, href);
      return (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={cx(
            "rounded-control text-body flex h-10 items-center gap-3 px-3 font-semibold",
            active ? "bg-blue-50 text-blue-600" : "text-ink-600 hover:bg-surface-muted",
            FOCUS_RING,
            className,
          )}
        >
          <Glyph aria-hidden size={20} weight={active ? "fill" : "regular"} />
          {label}
        </Link>
      );
    });

  return (
    <div className="flex min-h-screen">
      <a
        href="#main"
        className={`bg-surface rounded-control sr-only z-50 p-3 text-blue-600 focus:not-sr-only focus:absolute focus:top-2 focus:left-2 ${FOCUS_RING}`}
      >
        Skip to content
      </a>
      <aside className="border-line bg-surface sticky top-0 hidden h-screen w-60 shrink-0 flex-col justify-between border-r p-4 md:flex">
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-2 px-2 pt-1">
            <LogoMark />
            <div className="flex flex-col leading-tight">
              <span className="text-page-title text-ink-900">{PRODUCT_NAME}</span>
              <span className="text-label-caps text-ink-500 uppercase">Platform console</span>
            </div>
          </div>
          <nav aria-label="Platform" className="flex flex-col gap-1">
            {links("")}
          </nav>
        </div>
        <div className="border-line flex flex-col gap-2 border-t pt-3">
          <p className="text-small text-ink-600 truncate px-2" title={name}>
            {name}
          </p>
          <button
            type="button"
            onClick={onSignOut}
            className={cx(
              "rounded-control text-body text-ink-600 hover:bg-surface-muted flex h-10 items-center gap-3 px-3 font-semibold",
              FOCUS_RING,
            )}
          >
            <SignOut aria-hidden size={20} />
            Sign out
          </button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-line bg-surface flex min-h-14 flex-wrap items-center justify-between gap-2 border-b px-4 py-2 md:hidden">
          <span className="flex items-center gap-2">
            <LogoMark size={24} />
            <span className="text-body text-ink-900 font-semibold">Platform console</span>
          </span>
          <nav aria-label="Platform" className="flex gap-1">
            {links("h-9 px-2")}
          </nav>
        </header>
        <main id="main" className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
