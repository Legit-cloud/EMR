"use client";

import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { Sparkline } from "@/components/charts/sparkline";
import { cx } from "@/lib/cx";
import { type Hospital, HEALTH_TEXT } from "@/lib/platform";
import { type Tone, TONES } from "@/lib/status-map";

const HEALTH_TONE: Record<Hospital["health_label"], Tone> = {
  healthy: "green",
  steady: "blue",
  at_risk: "pink",
  onboarding: "amber",
  off: "grey",
};

const BAR: Record<Tone, string> = {
  green: "bg-green",
  blue: "bg-blue-600",
  pink: "bg-pink",
  amber: "bg-amber",
  grey: "bg-ink-300",
  sky: "bg-sky",
  purple: "bg-purple",
  teal: "bg-teal",
};

/** A short bar and a word: colour is never the only signal. */
export function HealthMeter({
  score,
  label,
  className,
}: {
  score: number;
  label: Hospital["health_label"];
  className?: string;
}) {
  const tone = HEALTH_TONE[label];
  return (
    <span className={cx("flex items-center gap-2", className)}>
      <span
        role="img"
        aria-label={`Health ${score} out of 100, ${HEALTH_TEXT[label]}`}
        className="bg-search-fill h-1.5 w-14 shrink-0 overflow-hidden rounded-full"
      >
        <span
          className={cx("block h-full rounded-full", BAR[tone])}
          style={{ width: `${Math.max(4, score)}%` }}
        />
      </span>
      <span className={cx("text-small font-semibold", TONES[tone].text)}>{HEALTH_TEXT[label]}</span>
    </span>
  );
}

const SWATCH = [
  "bg-blue-100 text-blue-600",
  "bg-teal-tint text-teal-text",
  "bg-purple-tint text-purple-text",
  "bg-amber-tint text-amber-text",
  "bg-sky-tint text-sky-text",
  "bg-green-tint text-green-text",
];

/** Two initials on a tint picked from the name, so a list is easy to scan. */
export function Initials({ name, size = 40 }: { name: string; size?: number }) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  const hash = [...name].reduce((n, c) => n + c.charCodeAt(0), 0);
  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className={cx(
        "rounded-control text-body inline-flex shrink-0 items-center justify-center font-semibold",
        SWATCH[hash % SWATCH.length],
      )}
    >
      {letters}
    </span>
  );
}

/** Country code and name in one small chip. */
export function CountryChip({ code, name }: { code: string; name: string }) {
  return (
    <span className="bg-surface-muted text-ink-600 rounded-tag text-small inline-flex h-6 items-center gap-1.5 px-2 font-semibold whitespace-nowrap">
      <span className="text-ink-900 tnum">{code}</span>
      {name}
    </span>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex max-w-3xl flex-col gap-1">
        {eyebrow && <span className="text-label-caps text-ink-500 uppercase">{eyebrow}</span>}
        <h1 className="text-page-title text-ink-900">{title}</h1>
        {description && <p className="text-body-regular text-ink-600">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** A figure with its trend line. `series` is optional. */
export function StatTile({
  label,
  value,
  caption,
  icon: Glyph,
  tone = "blue",
  series,
}: {
  label: string;
  value: ReactNode;
  caption?: string;
  icon: Icon;
  tone?: Tone;
  series?: number[];
}) {
  return (
    <div className="rounded-card border-line bg-surface shadow-card flex min-w-0 flex-col gap-3 border p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-label-caps text-ink-500 uppercase">{label}</span>
        <span
          className={cx(
            "rounded-control inline-flex size-8 items-center justify-center",
            TONES[tone].tint,
            TONES[tone].icon,
          )}
        >
          <Glyph aria-hidden size={18} weight="duotone" />
        </span>
      </div>
      <div className="text-kpi text-ink-900 tnum min-w-0 break-words">{value}</div>
      <div className="flex min-h-8 items-end justify-between gap-2">
        {caption && <span className="text-small text-ink-500">{caption}</span>}
        {series && series.length > 1 && (
          <Sparkline
            label={`${label} trend`}
            data={series.map((value, i) => ({ label: String(i + 1), value }))}
            width={88}
            height={28}
          />
        )}
      </div>
    </div>
  );
}

/** Empty or quiet state for a card. */
export function Quiet({ children }: { children: ReactNode }) {
  return <p className="text-body-regular text-ink-600">{children}</p>;
}
