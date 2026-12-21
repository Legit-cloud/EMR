"use client";

import { CheckCircle, ClockCountdown } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import { IconTile } from "@/components/ui/icon-tile";
import { cx } from "@/lib/cx";

import { CtaBand } from "./cta-band";
import { Footer } from "./footer";
import { Reveal, Stagger, StaggerItem } from "./motion";
import {
  ASSURANCE,
  INCIDENTS,
  LAWFUL_BASES,
  PILLARS,
  type Point,
  PRIVATE_BY_DESIGN,
  RESPONSIBILITY,
  RIGHTS,
  ROLES,
  SECTIONS,
} from "./security-content";
import { CONTAINER, SiteHeader } from "./site-header";

const TOC = [
  ...SECTIONS.map((s) => ({ id: s.id, label: s.nav })),
  { id: "incidents", label: "If something goes wrong" },
  { id: "responsibility", label: "Shared responsibility" },
  { id: "assurance", label: "Assurance and go-live" },
];

function Heading({
  eyebrow,
  title,
  lead,
  id,
}: {
  eyebrow: string;
  title: string;
  lead: string;
  id: string;
}) {
  return (
    <Reveal className="flex max-w-[720px] flex-col gap-3">
      <p className="text-label-caps text-blue-600 uppercase">{eyebrow}</p>
      <h2 id={`${id}-title`} className="text-display text-ink-900 md:text-[32px] md:leading-[40px]">
        {title}
      </h2>
      <p className="text-body-regular text-ink-600">{lead}</p>
    </Reveal>
  );
}

function Points({ points }: { points: Point[] }) {
  return (
    <Stagger as="ul" className="grid gap-4 md:grid-cols-2">
      {points.map((p) => (
        <StaggerItem
          as="li"
          key={p.title}
          className="bg-surface border-line shadow-card rounded-card flex gap-4 border p-5"
        >
          <IconTile icon={p.icon} tone={p.tone} size={44} />
          <div>
            <h3 className="text-card-title text-ink-900">{p.title}</h3>
            <p className="text-body-regular text-ink-600 mt-1">{p.body}</p>
          </div>
        </StaggerItem>
      ))}
    </Stagger>
  );
}

const TH = "text-label-caps text-ink-500 px-4 py-3 text-left uppercase";
const TD = "text-body-regular text-ink-600 px-4 py-4 align-top";

function TableShell({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <Reveal>
      <div className="bg-surface border-line shadow-card rounded-card overflow-x-auto border">
        <table className="w-full min-w-[640px] border-collapse">
          <caption className="sr-only">{caption}</caption>
          {children}
        </table>
      </div>
    </Reveal>
  );
}

function SectionBlock({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="flex scroll-mt-24 flex-col gap-8 border-t border-line pt-14 first:border-t-0 first:pt-0"
    >
      {children}
    </section>
  );
}

/** Highlights the table-of-contents entry for the section being read. */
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

const TOC_IDS = TOC.map((t) => t.id);

/** The full security and data protection page. */
export function SecurityPage() {
  const active = useActiveSection(TOC_IDS);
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
        <section className={`${CONTAINER} flex flex-col gap-10 py-16 lg:py-24`}>
          <Reveal className="flex max-w-[800px] flex-col items-start gap-5">
            <span className="bg-blue-100 text-blue-600 text-small rounded-pill px-3 py-1 font-semibold">
              Security and data protection
            </span>
            <h1 className="text-ink-900 text-[40px] leading-[48px] font-bold md:text-[52px] md:leading-[60px]">
              Patient trust is the foundation. Here is how we protect it.
            </h1>
            <p className="text-ink-600 max-w-[680px] text-[17px] leading-[27px] font-medium">
              A plain, detailed account of the controls built into the system, how patient rights
              are handled under the Nigeria Data Protection Act 2023, and what your hospital stays
              responsible for. We describe what exists today and are clear about what is completed
              with each hospital before go-live.
            </p>
          </Reveal>
          <Stagger as="ul" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PILLARS.map((p) => (
              <StaggerItem
                as="li"
                key={p.title}
                className="bg-surface border-line shadow-card rounded-card flex flex-col gap-3 border p-5"
              >
                <IconTile icon={p.icon} tone={p.tone} size={44} />
                <h2 className="text-card-title text-ink-900">{p.title}</h2>
                <p className="text-body-regular text-ink-600">{p.body}</p>
              </StaggerItem>
            ))}
          </Stagger>
        </section>

        <div className="bg-surface border-line border-y">
          <div className={`${CONTAINER} grid gap-12 py-16 lg:grid-cols-[220px_1fr] lg:py-24`}>
            <nav aria-label="On this page" className="hidden lg:block">
              <div className="sticky top-24">
                <p className="text-label-caps text-ink-500 uppercase">On this page</p>
                <ul className="mt-4 flex flex-col gap-1">
                  {TOC.map((t) => (
                    <li key={t.id}>
                      <a
                        href={`#${t.id}`}
                        aria-current={active === t.id ? "location" : undefined}
                        className={cx(
                          "text-body rounded-control block px-3 py-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600",
                          active === t.id
                            ? "bg-blue-100 font-semibold text-blue-600"
                            : "text-ink-600 hover:bg-nav-hover",
                        )}
                      >
                        {t.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </nav>

            <div className="flex min-w-0 flex-col gap-14">
              {SECTIONS.map((s) => (
                <SectionBlock key={s.id} id={s.id}>
                  <Heading id={s.id} eyebrow={s.eyebrow} title={s.title} lead={s.lead} />
                  {s.points && <Points points={s.points} />}

                  {s.id === "access" && (
                    <>
                      <div className="flex flex-wrap gap-2" aria-label="Roles in the system">
                        {ROLES.map((r) => (
                          <span
                            key={r}
                            className="bg-blue-100 text-blue-600 text-small rounded-pill px-3 py-1 font-semibold"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                      <TableShell caption="What stays private by design, and who can and cannot open it">
                        <thead className="bg-surface-muted">
                          <tr>
                            <th scope="col" className={TH}>
                              What
                            </th>
                            <th scope="col" className={TH}>
                              Who can open it
                            </th>
                            <th scope="col" className={TH}>
                              Who cannot
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {PRIVATE_BY_DESIGN.map((r) => (
                            <tr key={r.what} className="border-line border-t">
                              <th
                                scope="row"
                                className="text-body text-ink-900 px-4 py-4 text-left align-top"
                              >
                                {r.what}
                              </th>
                              <td className={TD}>{r.open}</td>
                              <td className={TD}>{r.closed}</td>
                            </tr>
                          ))}
                        </tbody>
                      </TableShell>
                    </>
                  )}

                  {s.id === "data-protection" && (
                    <div className="grid gap-6 lg:grid-cols-2">
                      <TableShell caption="Purposes for which patient information is used, and the basis for each">
                        <thead className="bg-surface-muted">
                          <tr>
                            <th scope="col" className={TH}>
                              Purpose
                            </th>
                            <th scope="col" className={TH}>
                              Basis
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {LAWFUL_BASES.map((r) => (
                            <tr key={r.purpose} className="border-line border-t">
                              <th
                                scope="row"
                                className="text-body text-ink-900 px-4 py-4 text-left align-top"
                              >
                                {r.purpose}
                              </th>
                              <td className={TD}>{r.basis}</td>
                            </tr>
                          ))}
                        </tbody>
                      </TableShell>
                      <TableShell caption="Patient rights the portal supports">
                        <thead className="bg-surface-muted">
                          <tr>
                            <th scope="col" className={TH}>
                              Patient right
                            </th>
                            <th scope="col" className={TH}>
                              What it means
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {RIGHTS.map((r) => (
                            <tr key={r.right} className="border-line border-t">
                              <th
                                scope="row"
                                className="text-body text-ink-900 px-4 py-4 text-left align-top"
                              >
                                {r.right}
                              </th>
                              <td className={TD}>{r.what}</td>
                            </tr>
                          ))}
                        </tbody>
                      </TableShell>
                    </div>
                  )}
                </SectionBlock>
              ))}

              <SectionBlock id="incidents">
                <Heading
                  id="incidents"
                  eyebrow="Incidents and recovery"
                  title="If something goes wrong, you are not starting from nothing"
                  lead="No system is immune to every problem. What matters is whether you can find out what happened and recover."
                />
                <Points points={INCIDENTS} />
              </SectionBlock>

              <SectionBlock id="responsibility">
                <Heading
                  id="responsibility"
                  eyebrow="Shared responsibility"
                  title="What we do, and what your hospital does"
                  lead="Strong software protects patients only alongside good practice. This is how the work is shared."
                />
                <TableShell caption="Security responsibilities shared between the platform and the hospital">
                  <thead className="bg-surface-muted">
                    <tr>
                      <th scope="col" className={TH}>
                        Area
                      </th>
                      <th scope="col" className={TH}>
                        The system does
                      </th>
                      <th scope="col" className={TH}>
                        Your hospital does
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {RESPONSIBILITY.map((r) => (
                      <tr key={r.area} className="border-line border-t">
                        <th
                          scope="row"
                          className="text-body text-ink-900 px-4 py-4 text-left align-top"
                        >
                          {r.area}
                        </th>
                        <td className={TD}>{r.us}</td>
                        <td className={TD}>{r.you}</td>
                      </tr>
                    ))}
                  </tbody>
                </TableShell>
              </SectionBlock>

              <SectionBlock id="assurance">
                <Heading
                  id="assurance"
                  eyebrow="Assurance and go-live"
                  title="What is built today, and what is completed before your patients are on it"
                  lead="We do not claim formal certifications we have not earned. Each item below is either already part of the product or is completed with you before real patient data is loaded."
                />
                <Stagger as="ul" className="flex flex-col gap-3">
                  {ASSURANCE.map((a) => (
                    <StaggerItem
                      as="li"
                      key={a.item}
                      className="bg-surface border-line rounded-card flex flex-col gap-2 border p-5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <h3 className="text-card-title text-ink-900">{a.item}</h3>
                        <p className="text-body-regular text-ink-600 mt-1">{a.note}</p>
                      </div>
                      {a.state === "built" ? (
                        <span className="bg-green-tint text-green-text text-pill rounded-tag inline-flex h-6 w-fit shrink-0 items-center gap-1.5 px-2 uppercase">
                          <CheckCircle aria-hidden size={14} weight="fill" />
                          Built in
                        </span>
                      ) : (
                        <span className="bg-amber-tint text-amber-text text-pill rounded-tag inline-flex h-6 w-fit shrink-0 items-center gap-1.5 px-2 uppercase">
                          <ClockCountdown aria-hidden size={14} weight="fill" />
                          Before go-live
                        </span>
                      )}
                    </StaggerItem>
                  ))}
                </Stagger>
              </SectionBlock>
            </div>
          </div>
        </div>

        <CtaBand
          title="Ready to put patient trust first?"
          body="Open an account for your hospital or clinic and see how access, audit and patient rights work in practice."
        />
      </main>
      <Footer />
    </div>
  );
}
