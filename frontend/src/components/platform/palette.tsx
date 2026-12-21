"use client";

import { Buildings, MagnifyingGlass } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { FOCUS_RING } from "@/components/ui/focus";
import { Modal } from "@/components/ui/modal";
import { cx } from "@/lib/cx";
import { useHospitals, usePlatformRole } from "@/lib/platform";

import { navFor } from "./nav";

type Entry = { key: string; label: string; hint: string; href: string; kind: "page" | "hospital" };

/** Command palette: type to jump to a page or a hospital. Opens with Ctrl or Cmd plus K. */
export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const hospitals = useHospitals({ status: "", q: "" });
  const role = usePlatformRole();

  const entries = useMemo<Entry[]>(() => {
    const pages = navFor(role)
      .flatMap((g) => g.items)
      .map((i) => ({
        key: i.href,
        label: i.label,
        hint: "Page",
        href: i.href,
        kind: "page" as const,
      }));
    const places = (hospitals.data ?? []).map((h) => ({
      key: h.id,
      label: h.name,
      hint: [h.city, h.country_name].filter(Boolean).join(", "),
      href: `/platform/hospitals/${h.id}`,
      kind: "hospital" as const,
    }));
    const q = query.trim().toLowerCase();
    return [...pages, ...places]
      .filter((e) => !q || `${e.label} ${e.hint}`.toLowerCase().includes(q))
      .slice(0, 9);
  }, [hospitals.data, query, role]);

  function go(entry: Entry | undefined) {
    if (!entry) return;
    onOpenChange(false);
    router.push(entry.href);
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      size="confirm"
      title="Jump to"
      description="Search pages and hospitals."
    >
      <div className="flex flex-col gap-3">
        <label className="bg-search-fill rounded-control flex h-11 items-center gap-2 px-3">
          <MagnifyingGlass aria-hidden size={18} className="text-ink-500" />
          <span className="sr-only">Search pages and hospitals</span>
          <input
            value={query}
            placeholder="Type a page or hospital name"
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setCursor((c) => Math.min(c + 1, entries.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setCursor((c) => Math.max(c - 1, 0));
              } else if (e.key === "Enter") go(entries[cursor]);
            }}
            className="text-body text-ink-900 placeholder:text-ink-500 h-full flex-1 bg-transparent outline-none"
          />
        </label>
        <ul aria-label="Results" className="flex flex-col">
          {entries.length === 0 && (
            <li className="text-body-regular text-ink-600 p-3">Nothing matches.</li>
          )}
          {entries.map((e, i) => (
            <li key={e.key}>
              <button
                type="button"
                onClick={() => go(e)}
                onMouseEnter={() => setCursor(i)}
                className={cx(
                  "rounded-control text-body flex h-11 w-full items-center justify-between gap-3 px-3 text-left",
                  i === cursor ? "bg-nav-hover" : "",
                  FOCUS_RING,
                )}
              >
                <span className="text-ink-900 flex min-w-0 items-center gap-2 font-semibold">
                  {e.kind === "hospital" && (
                    <Buildings aria-hidden size={16} className="text-ink-500" />
                  )}
                  <span className="truncate">{e.label}</span>
                </span>
                <span className="text-small text-ink-500 truncate">{e.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}
