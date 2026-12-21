"use client";

import { Buildings, ChartBar } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { LogoMark, PRODUCT_NAME } from "@/components/layout/logo";
import { Banner } from "@/components/ui/banner";
import { FOCUS_RING } from "@/components/ui/focus";
import { cx } from "@/lib/cx";

const ITEMS = [
  { label: "Overview", href: "/platform", icon: ChartBar },
  { label: "Hospitals", href: "/platform/hospitals", icon: Buildings },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/platform" ? pathname === href : pathname.startsWith(href);
}

/** The platform owner's back office: its own sidebar, apart from the hospital app. */
export function PlatformShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-screen">
      <aside className="border-line bg-surface sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-6 border-r p-4 md:flex">
        <div className="flex items-center gap-2 px-2 pt-1">
          <LogoMark />
          <div className="flex flex-col leading-tight">
            <span className="text-page-title text-ink-900">{PRODUCT_NAME}</span>
            <span className="text-label-caps text-ink-500 uppercase">Platform console</span>
          </div>
        </div>
        <nav aria-label="Platform" className="flex flex-col gap-1">
          {ITEMS.map(({ label, href, icon: Glyph }) => {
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
                )}
              >
                <Glyph aria-hidden size={20} weight={active ? "fill" : "regular"} />
                {label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-line bg-surface flex h-14 items-center justify-between gap-3 border-b px-4 md:hidden">
          <span className="flex items-center gap-2">
            <LogoMark size={24} />
            <span className="text-body text-ink-900 font-semibold">Platform console</span>
          </span>
          <nav aria-label="Platform" className="flex gap-3">
            {ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cx("text-body text-blue-600 font-semibold", FOCUS_RING)}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </header>
        <main id="main" className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 p-4 sm:p-6">
          <Banner title="Demo data">
            These hospitals are examples. The console is not connected to the live platform yet.
          </Banner>
          {children}
        </main>
      </div>
    </div>
  );
}
