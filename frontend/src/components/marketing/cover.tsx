"use client";

import {
  Bank,
  CheckCircle,
  ClipboardText,
  FirstAid,
  IdentificationCard,
  Receipt,
  ShieldCheck,
  Siren,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { AnimatePresence, LayoutGroup, motion, useInView, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { Lift, Reveal, Stagger, StaggerItem } from "./motion";
import { CONTAINER } from "./site-header";

type Payer = "hmo" | "nhis";

/** The steps a payer commonly wants approved. Each payer's own list is set in the system. */
const STEPS: Record<Payer, string[]> = {
  hmo: ["Consultation", "Test", "Scan", "Drugs", "Admission"],
  nhis: ["Referral", "Consultation", "Test", "Scan", "Admission"],
};

const PAYERS: { value: Payer; label: string }[] = [
  { value: "hmo", label: "HMO patient" },
  { value: "nhis", label: "NHIS patient" },
];

const BENEFITS: { icon: Icon; title: string; body: string }[] = [
  {
    icon: IdentificationCard,
    title: "Cover captured at registration",
    body: "Take the patient's HMO or NHIS membership once, at the front desk. It follows them into every visit and invoice.",
  },
  {
    icon: ShieldCheck,
    title: "No step goes ahead unapproved",
    body: "Each payer lists the steps it wants approved. Staff record the payer's code, and the step is held until they do. Fewer refused claims for a missing code.",
  },
  {
    icon: Siren,
    title: "Emergencies never wait",
    body: "A doctor or nurse can start care straight away and add the code afterwards. The patient is treated first and the paperwork catches up.",
  },
  {
    icon: ClipboardText,
    title: "Overrides need a reason",
    body: "Billing officers, administrators and clinical directors can proceed without a code, with a written reason. The patient is billed, and the decision is on record.",
  },
  {
    icon: Receipt,
    title: "Invoices split between payer and patient",
    body: "A covered patient's bill starts with their insurer's share and the patient's part, so the front desk never works it out by hand.",
  },
  {
    icon: Bank,
    title: "Claims that carry the codes",
    body: "Claims list the approval codes on the patient's file, so what you send an insurer matches what was approved.",
  },
];

/** A looping walk-through of one patient's steps being approved, one after another. */
function ApprovalFlow({ payer }: { payer: Payer }) {
  const still = useReducedMotion();
  const ref = useRef<HTMLOListElement>(null);
  const inView = useInView(ref, { margin: "-80px" });
  const steps = STEPS[payer];
  const [done, setDone] = useState(0);

  useEffect(() => {
    if (still) return;
    const reset = setTimeout(() => setDone(0), 0);
    if (!inView) return () => clearTimeout(reset);
    const timer = setInterval(() => {
      setDone((n) => (n >= steps.length + 1 ? 0 : n + 1));
    }, 1100);
    return () => {
      clearTimeout(reset);
      clearInterval(timer);
    };
  }, [inView, still, steps.length, payer]);

  const approved = still ? steps.length : Math.min(done, steps.length);

  return (
    <ol ref={ref} className="relative flex flex-col gap-3">
      <span
        aria-hidden
        className="bg-line absolute top-6 bottom-6 left-[21px] w-0.5 rounded-full"
      />
      <motion.span
        aria-hidden
        className="absolute top-6 left-[21px] w-0.5 origin-top rounded-full bg-blue-600"
        style={{ height: "calc(100% - 3rem)" }}
        animate={{ scaleY: steps.length > 1 ? approved / steps.length : 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      />
      {steps.map((step, i) => {
        const ok = i < approved;
        return (
          <motion.li
            key={`${payer}-${step}`}
            layout
            initial={still ? false : { opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, delay: still ? 0 : i * 0.06 }}
            className="bg-surface border-line rounded-control relative flex items-center gap-4 border p-3 pr-4"
          >
            <motion.span
              animate={ok ? { scale: [1, 1.25, 1] } : { scale: 1 }}
              transition={{ duration: 0.4 }}
              className={`grid size-[30px] shrink-0 place-items-center rounded-full ${ok ? "bg-green text-surface" : "bg-search-fill text-ink-500"}`}
            >
              {ok ? (
                <CheckCircle aria-hidden size={20} weight="fill" />
              ) : (
                <span aria-hidden className="tnum text-small font-bold">
                  {i + 1}
                </span>
              )}
            </motion.span>
            <span className="text-body text-ink-900 grow font-semibold">{step}</span>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={ok ? "ok" : "wait"}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className={`text-pill rounded-tag h-6 px-2 leading-6 uppercase ${ok ? "bg-green-tint text-green-text" : "bg-amber-tint text-amber-text"}`}
              >
                {ok ? "Code recorded" : "Held for code"}
              </motion.span>
            </AnimatePresence>
          </motion.li>
        );
      })}
    </ol>
  );
}

/** The HMO and NHIS section of the front page. */
export function CoverSection() {
  const [payer, setPayer] = useState<Payer>("hmo");
  return (
    <section id="cover" className="scroll-mt-16 py-16 lg:py-24">
      <div className={`${CONTAINER} flex flex-col gap-12`}>
        <Reveal className="flex max-w-[720px] flex-col gap-3">
          <p className="text-label-caps text-blue-600 uppercase">HMO and NHIS patients</p>
          <h2 className="text-display text-ink-900 md:text-[36px] md:leading-[44px]">
            Insured patients, handled right from the front desk
          </h2>
          <p className="text-body-regular text-ink-600">
            Many of your patients are covered by someone else. The system keeps track of who pays,
            what the payer has approved and what is still waiting, so fewer claims come back
            refused.
          </p>
        </Reveal>

        <div className="grid items-start gap-10 lg:grid-cols-[1fr_1.05fr]">
          <Reveal className="flex flex-col gap-5">
            <LayoutGroup>
              <div
                role="radiogroup"
                aria-label="Type of cover"
                className="rounded-pill bg-search-fill inline-flex w-fit items-center gap-1 p-1"
              >
                {PAYERS.map((p) => (
                  <label
                    key={p.value}
                    className="text-body relative flex h-9 cursor-pointer items-center px-5 font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-blue-600 rounded-pill"
                  >
                    <input
                      type="radio"
                      name="cover-type"
                      value={p.value}
                      checked={payer === p.value}
                      onChange={() => setPayer(p.value)}
                      className="sr-only"
                    />
                    {payer === p.value && (
                      <motion.span
                        layoutId="cover-pill"
                        className="bg-surface shadow-card rounded-pill absolute inset-0"
                        transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      />
                    )}
                    <span
                      className={`relative ${payer === p.value ? "text-ink-900" : "text-ink-600"}`}
                    >
                      {p.label}
                    </span>
                  </label>
                ))}
              </div>
            </LayoutGroup>

            <div className="bg-surface-muted border-line rounded-card flex flex-col gap-4 border p-5">
              <div className="flex items-center gap-3">
                <span className="bg-blue-100 rounded-control grid size-10 place-items-center">
                  <FirstAid aria-hidden size={22} weight="fill" className="text-blue-600" />
                </span>
                <p className="text-card-title text-ink-900">
                  {payer === "hmo" ? "An HMO patient's visit" : "An NHIS patient's visit"}
                </p>
              </div>
              <ApprovalFlow payer={payer} />
              <p className="text-small text-ink-500">
                An example. Each insurer sets which steps need an approval code.
              </p>
            </div>
          </Reveal>

          <Stagger as="ul" className="grid gap-4 sm:grid-cols-2">
            {BENEFITS.map((b) => (
              <StaggerItem as="li" key={b.title}>
                <Lift className="bg-surface border-line shadow-card rounded-card flex h-full flex-col gap-3 border p-5">
                  <span className="bg-blue-100 rounded-control grid size-10 place-items-center">
                    <b.icon aria-hidden size={22} weight="fill" className="text-blue-600" />
                  </span>
                  <h3 className="text-card-title text-ink-900">{b.title}</h3>
                  <p className="text-body-regular text-ink-600">{b.body}</p>
                </Lift>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </div>
    </section>
  );
}
