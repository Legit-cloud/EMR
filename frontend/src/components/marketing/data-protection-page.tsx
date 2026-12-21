"use client";

import { useEffect, useState } from "react";

import { cx } from "@/lib/cx";

import { CtaBand } from "./cta-band";
import { Footer } from "./footer";
import {
  type Clause,
  EFFECTIVE,
  IN_BRIEF,
  type LegalSection,
  SECTIONS,
  type Table,
  VERSION,
} from "./legal-content";
import { Reveal, Stagger, StaggerItem } from "./motion";
import { CONTAINER, SiteHeader } from "./site-header";

const CONTACT_EMAIL = process.env.NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL ?? "";

const NUMBER = new Map(SECTIONS.map((s, i) => [s.id, i + 1]));

/** Turns a [[section-id]] token into that section's number. */
function resolve(text: string): string {
  return text.replace(/\[\[([a-z-]+)\]\]/g, (_, id: string) => String(NUMBER.get(id) ?? ""));
}

const TH = "text-label-caps text-ink-500 px-4 py-3 text-left uppercase";
const TD = "text-body-regular text-ink-600 px-4 py-4 align-top";

function LegalTable({ table }: { table: Table }) {
  return (
    <div className="border-line rounded-card overflow-x-auto border">
      <table className="w-full min-w-[560px] border-collapse">
        <caption className="sr-only">{table.caption}</caption>
        <thead className="bg-surface-muted">
          <tr>
            {table.columns.map((c) => (
              <th key={c} scope="col" className={TH}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => (
            <tr key={row[0]} className="border-line border-t">
              {row.map((cell, i) =>
                i === 0 ? (
                  <th
                    key={i}
                    scope="row"
                    className="text-body text-ink-900 px-4 py-4 text-left align-top"
                  >
                    {cell}
                  </th>
                ) : (
                  <td key={i} className={TD}>
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Numbers the paragraphs 1.1, 1.2 and so on, and sets lists as (a), (b), (c). */
function Clauses({ section, number }: { section: LegalSection; number: number }) {
  return (
    <div className="flex flex-col gap-4">
      {section.clauses.map((c: Clause, i) => {
        if (typeof c === "string") {
          const n = section.clauses.slice(0, i + 1).filter((x) => typeof x === "string").length;
          return (
            <p key={i} className="text-body-regular text-ink-600 flex gap-4">
              <span className="text-ink-500 tnum w-10 shrink-0">
                {number}.{n}
              </span>
              <span>{resolve(c)}</span>
            </p>
          );
        }
        return (
          <ol key={i} className="flex flex-col gap-2 pl-14">
            {c.list.map((item, j) => (
              <li key={j} className="text-body-regular text-ink-600 flex gap-3">
                <span className="text-ink-500 w-6 shrink-0 [font-variant-ligatures:none] [font-feature-settings:'liga'_0,'calt'_0]">
                  ({String.fromCharCode(97 + j)})
                </span>
                <span>{resolve(item)}</span>
              </li>
            ))}
          </ol>
        );
      })}
    </div>
  );
}

/** Highlights the contents entry for the clause being read. */
function useActiveSection(ids: string[]): string {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const seen = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting);
        const first = ids.find((id) => seen.get(id));
        if (first) setActive(first);
      },
      { rootMargin: "-96px 0px -60% 0px" },
    );
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [ids]);
  return active;
}

const IDS = SECTIONS.map((s) => s.id);

/** The public data protection and privacy statement, set out as numbered legal clauses. */
export function DataProtectionPage() {
  const active = useActiveSection(IDS);
  return (
    <div className="bg-canvas text-ink-900 min-h-dvh">
      <a
        href="#main"
        className="bg-surface text-blue-600 rounded-control sr-only z-50 px-4 py-2 font-semibold focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">
        <section className={`${CONTAINER} flex flex-col gap-10 py-16 lg:py-20`}>
          <Reveal className="flex max-w-[800px] flex-col items-start gap-5">
            <span className="bg-blue-100 text-blue-600 text-small rounded-pill px-3 py-1 font-semibold">
              Legal
            </span>
            <h1 className="text-ink-900 text-[40px] leading-[48px] font-bold md:text-[48px] md:leading-[56px]">
              Data Protection and Privacy Statement
            </h1>
            <p className="text-ink-600 text-small tnum">
              {VERSION} &middot; Effective {EFFECTIVE}
            </p>
            <p className="text-ink-600 max-w-[680px] text-[17px] leading-[27px] font-medium">
              This Statement sets out how personal data, including health information, is processed
              through the platform, the rights of the people it concerns, and how those rights may
              be exercised. It is made under the Nigeria Data Protection Act 2023.
            </p>
          </Reveal>
          <Stagger as="ul" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {IN_BRIEF.map((b) => (
              <StaggerItem
                as="li"
                key={b.title}
                className="bg-surface border-line shadow-card rounded-card flex flex-col gap-2 border p-5"
              >
                <h2 className="text-card-title text-ink-900">{b.title}</h2>
                <p className="text-body-regular text-ink-600">{b.body}</p>
              </StaggerItem>
            ))}
          </Stagger>
          <p className="text-small text-ink-500 max-w-[680px]">
            The summary above is for convenience. The numbered clauses below are the Statement.
          </p>
        </section>

        <div className="bg-surface border-line border-y">
          <div className={`${CONTAINER} grid gap-12 py-16 lg:grid-cols-[260px_1fr] lg:py-20`}>
            <nav aria-label="Contents" className="hidden lg:block">
              <div className="sticky top-24 max-h-[calc(100dvh-8rem)] overflow-y-auto">
                <p className="text-label-caps text-ink-500 uppercase">Contents</p>
                <ol className="mt-4 flex flex-col gap-0.5">
                  {SECTIONS.map((s, i) => (
                    <li key={s.id}>
                      <a
                        href={`#${s.id}`}
                        aria-current={active === s.id ? "location" : undefined}
                        className={cx(
                          "text-small rounded-control flex gap-2 px-3 py-1.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600",
                          active === s.id
                            ? "bg-blue-100 font-semibold text-blue-600"
                            : "text-ink-600 hover:bg-nav-hover",
                        )}
                      >
                        <span className="tnum w-5 shrink-0">{i + 1}.</span>
                        {s.title}
                      </a>
                    </li>
                  ))}
                </ol>
              </div>
            </nav>

            <article className="flex min-w-0 max-w-[820px] flex-col gap-12">
              {SECTIONS.map((s, i) => (
                <section
                  key={s.id}
                  id={s.id}
                  aria-labelledby={`${s.id}-title`}
                  className="flex scroll-mt-24 flex-col gap-5"
                >
                  <h2 id={`${s.id}-title`} className="text-page-title text-ink-900 flex gap-4">
                    <span className="text-blue-600 tnum w-10 shrink-0">{i + 1}.</span>
                    {s.title}
                  </h2>
                  <Clauses section={s} number={i + 1} />
                  {s.table && (
                    <div className="sm:pl-14">
                      <LegalTable table={s.table} />
                    </div>
                  )}
                  {s.id === "contact" && (
                    <p className="text-body-regular text-ink-600 sm:pl-14">
                      {CONTACT_EMAIL ? (
                        <a
                          className="font-semibold text-blue-600 hover:underline"
                          href={`mailto:${CONTACT_EMAIL}`}
                        >
                          {CONTACT_EMAIL}
                        </a>
                      ) : (
                        "Our contact details are given in the agreement with each Hospital and on request."
                      )}
                    </p>
                  )}
                </section>
              ))}
            </article>
          </div>
        </div>

        <CtaBand
          title="Questions about how your information is protected?"
          body="Open an account for your hospital or clinic, and your team can read and adopt these terms for your patients."
        />
      </main>
      <Footer />
    </div>
  );
}
