"use client";

import {
  CaretDoubleLeft,
  CaretDoubleRight,
  List,
  MagnifyingGlass,
  SignOut,
} from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";

import { LogoMark, PRODUCT_NAME } from "@/components/layout/logo";
import { FOCUS_RING } from "@/components/ui/focus";
import { cx } from "@/lib/cx";
import { type PlatformRole, ROLE_TEXT, useHealth, usePlatformRole } from "@/lib/platform";

import { navFor } from "./nav";
import { CommandPalette } from "./palette";

function isActive(pathname: string, href: string): boolean {
  return href === "/platform" ? pathname === href : pathname.startsWith(href);
}

const STATE = {
  ok: { dot: "bg-green", text: "All systems working" },
  degraded: { dot: "bg-amber", text: "Something is degraded" },
  down: { dot: "bg-pink", text: "Something is down" },
} as const;

function Nav({
  role,
  pathname,
  onNavigate,
  collapsed = false,
}: {
  role: string;
  pathname: string;
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  return (
    <nav aria-label="Platform" className="flex flex-col gap-5">
      {navFor(role).map((group) => (
        <div key={group.title || "top"} className="flex flex-col gap-1">
          {group.title &&
            (collapsed ? (
              <span aria-hidden className="mx-3 mb-1 h-px bg-white/20" />
            ) : (
              <span className="text-label-caps px-3 pb-1 text-white/60 uppercase">
                {group.title}
              </span>
            ))}
          {group.items.map(({ label, href, icon: Glyph }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                aria-label={collapsed ? label : undefined}
                title={collapsed ? label : undefined}
                className={cx(
                  "rounded-control text-body flex h-10 items-center gap-3 px-3 font-semibold transition-colors",
                  active
                    ? "bg-white/12 text-white"
                    : "text-white/80 hover:bg-white/8 hover:text-white",
                  FOCUS_RING,
                )}
              >
                <Glyph aria-hidden size={20} weight={active ? "fill" : "regular"} />
                {!collapsed && label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

type Props = { name: string; onSignOut: () => void; children: ReactNode };

/** The platform owner's back office: a dark sidebar, a command bar and a live status light. */
export function PlatformShell({ name, onSignOut, children }: Props) {
  const pathname = usePathname();
  const [palette, setPalette] = useState(false);
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    // Remembered per browser; read after mount so the server and first render agree.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCollapsed(window.localStorage.getItem("platform-sidebar") === "collapsed");
  }, []);
  function toggle() {
    setCollapsed((v) => {
      window.localStorage.setItem("platform-sidebar", v ? "open" : "collapsed");
      return !v;
    });
  }
  const health = useHealth();
  const role = usePlatformRole();
  const state = STATE[(health.data?.status ?? "ok") as keyof typeof STATE];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const brand = (
    <div className={cx("flex items-center gap-3", collapsed ? "justify-center" : "px-2")}>
      <span className="bg-surface rounded-control inline-flex size-10 shrink-0 items-center justify-center">
        <LogoMark size={26} />
      </span>
      {!collapsed && (
        <div className="flex flex-col leading-tight">
          <span className="text-page-title text-white">{PRODUCT_NAME}</span>
          <span className="text-label-caps text-white/70 uppercase">Platform console</span>
        </div>
      )}
    </div>
  );

  return (
    <div className="bg-canvas flex min-h-screen">
      <a
        href="#main"
        className={`bg-surface rounded-control sr-only z-50 p-3 text-blue-600 focus:not-sr-only focus:absolute focus:top-2 focus:left-2 ${FOCUS_RING}`}
      >
        Skip to content
      </a>
      <aside
        className={cx(
          "sticky top-0 hidden h-screen shrink-0 flex-col justify-between overflow-y-auto bg-gradient-to-b from-blue-600 to-blue-700 p-3 transition-[width] duration-200 motion-reduce:transition-none md:flex",
          collapsed ? "w-[76px]" : "w-64",
        )}
      >
        <div className="flex flex-col gap-8 pt-1">
          {brand}
          <Nav role={role} pathname={pathname} collapsed={collapsed} />
        </div>
        <div className="flex flex-col gap-2 border-t border-white/20 pt-3">
          <div className={cx("flex items-center gap-3", collapsed ? "justify-center" : "px-2")}>
            <span
              aria-hidden
              title={collapsed ? name : undefined}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-white/20 text-sm font-semibold text-white"
            >
              {name.slice(0, 1).toUpperCase()}
            </span>
            {!collapsed && (
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="text-body truncate font-semibold text-white" title={name}>
                  {name}
                </span>
                <span className="text-small text-white/70">
                  {ROLE_TEXT[role as PlatformRole] ?? "Team"}
                </span>
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onSignOut}
            aria-label={collapsed ? "Sign out" : undefined}
            title={collapsed ? "Sign out" : undefined}
            className={cx(
              "rounded-control text-body flex h-10 items-center gap-3 font-semibold text-white/80 hover:bg-white/10 hover:text-white",
              collapsed ? "justify-center" : "px-3",
              FOCUS_RING,
            )}
          >
            <SignOut aria-hidden size={20} />
            {!collapsed && "Sign out"}
          </button>
          <button
            type="button"
            onClick={toggle}
            aria-label={collapsed ? "Expand the sidebar" : "Collapse the sidebar"}
            aria-pressed={collapsed}
            title={collapsed ? "Expand the sidebar" : "Collapse the sidebar"}
            className={cx(
              "rounded-control text-body flex h-10 items-center gap-3 font-semibold text-white/80 hover:bg-white/10 hover:text-white",
              collapsed ? "justify-center" : "px-3",
              FOCUS_RING,
            )}
          >
            {collapsed ? (
              <CaretDoubleRight aria-hidden size={20} />
            ) : (
              <CaretDoubleLeft aria-hidden size={20} />
            )}
            {!collapsed && "Collapse"}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-line bg-surface/90 sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              aria-label="Open menu"
              aria-expanded={menu}
              onClick={() => setMenu((v) => !v)}
              className={cx(
                "rounded-control hover:bg-surface-muted inline-flex size-9 items-center justify-center",
                FOCUS_RING,
              )}
            >
              <List aria-hidden size={22} />
            </button>
            <LogoMark size={24} />
          </div>
          <button
            type="button"
            onClick={() => setPalette(true)}
            className={cx(
              "bg-search-fill text-ink-500 rounded-control text-body hidden h-9 w-full max-w-md items-center gap-2 px-3 text-left sm:flex",
              FOCUS_RING,
            )}
          >
            <MagnifyingGlass aria-hidden size={16} />
            <span className="flex-1">Search hospitals and pages</span>
            <kbd className="text-small border-line rounded border px-1.5">Ctrl K</kbd>
          </button>
          <button
            type="button"
            aria-label="Search"
            onClick={() => setPalette(true)}
            className={cx(
              "rounded-control hover:bg-surface-muted inline-flex size-9 items-center justify-center sm:hidden",
              FOCUS_RING,
            )}
          >
            <MagnifyingGlass aria-hidden size={20} />
          </button>
          <Link
            href="/platform/health"
            className={cx(
              "text-small text-ink-600 rounded-control hover:bg-surface-muted flex h-9 items-center gap-2 px-3 font-semibold",
              FOCUS_RING,
            )}
          >
            <span aria-hidden className={cx("size-2 rounded-full", state.dot)} />
            <span className="hidden sm:inline">{state.text}</span>
            <span className="sr-only sm:hidden">{state.text}</span>
          </Link>
        </header>

        {menu && (
          <div className="bg-blue-600 p-4 md:hidden">
            <Nav role={role} pathname={pathname} onNavigate={() => setMenu(false)} />
            <button
              type="button"
              onClick={onSignOut}
              className={cx(
                "rounded-control text-body mt-3 flex h-10 items-center gap-3 px-3 font-semibold text-white/80",
                FOCUS_RING,
              )}
            >
              <SignOut aria-hidden size={20} />
              Sign out
            </button>
          </div>
        )}

        <main id="main" className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 p-4 sm:p-8">
          {children}
        </main>
      </div>
      <CommandPalette open={palette} onOpenChange={setPalette} />
    </div>
  );
}
