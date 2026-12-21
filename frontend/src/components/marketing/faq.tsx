"use client";

import { ChatsCircle, Minus, Plus } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useId, useState } from "react";

import { FOCUS_RING } from "@/components/ui/focus";
import { LinkButton } from "@/components/ui/link-button";
import { cx } from "@/lib/cx";

import { Reveal } from "./motion";

export const FAQS = [
  {
    q: "Will it work for a small clinic as well as a hospital?",
    a: "Yes. A clinic can start with patients, appointments, prescribing and billing, and switch on wards, lab and imaging, claims and accounts as it grows. Nothing has to be rebuilt along the way.",
  },
  {
    q: "How do you keep patient records private?",
    a: "Every user signs in with a code from an authenticator app. Each role sees only what its job needs, enforced on the server rather than just hidden on screen. Every time a record is opened or changed, it is written to an audit log that cannot be edited or deleted.",
  },
  {
    q: "Does it handle HMO and NHIS patients?",
    a: "Yes. Cover is taken at registration, and each payer's approval steps are tracked, so a consultation, test or admission is held until the code is recorded. Claims and the patient's own share are worked out for you. A billing officer can override with a reason when the patient will pay.",
  },
  {
    q: "What stops a wrong prescription going out?",
    a: "Before a prescription is signed, it is checked against the patient's recorded allergies and known drug interactions. A serious alert cannot be skipped: the prescriber has to give a reason, and that reason is logged. Signed prescriptions are tamper-evident.",
  },
  {
    q: "Can my patients see their own information?",
    a: "Yes. The patient portal shows their appointments, prescriptions, results and invoices in plain language, and lets them make data-protection requests about their own records.",
  },
  {
    q: "We already have patient numbers. Do we have to change them?",
    a: "No. Your hospital's own number is the one staff see and search by. The system suggests the next number in your format, and keeps its own identifier underneath.",
  },
  {
    q: "How do we get started?",
    a: "Open an account, confirm your email with a code, then add your facility and invite your staff.",
  },
];

function Item({
  q,
  a,
  open,
  onToggle,
}: {
  q: string;
  a: string;
  open: boolean;
  onToggle: () => void;
}) {
  const id = useId();
  const still = useReducedMotion();
  return (
    <li
      className={cx(
        "rounded-card border transition-colors duration-150",
        open ? "border-blue-100 bg-blue-50" : "border-line bg-surface hover:bg-surface-muted",
      )}
    >
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          id={`${id}-button`}
          onClick={onToggle}
          className={cx(
            "rounded-card text-card-title text-ink-900 flex w-full items-center justify-between gap-4 px-5 py-4 text-left",
            FOCUS_RING,
          )}
        >
          {q}
          {open ? (
            <Minus aria-hidden size={20} className="text-blue-600 shrink-0" />
          ) : (
            <Plus aria-hidden size={20} className="text-ink-500 shrink-0" />
          )}
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="panel"
            id={`${id}-panel`}
            role="region"
            aria-labelledby={`${id}-button`}
            initial={still ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={still ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <p className="text-body-regular text-ink-600 px-5 pb-5">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

/** Questions a hospital owner asks before signing up. The first answer starts open. */
export function Faq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  return (
    <section id="faq" className="mx-auto w-full max-w-[1152px] scroll-mt-16 px-6 py-16 lg:py-24">
      <Reveal className="mx-auto flex max-w-[640px] flex-col items-center gap-3 text-center">
        <p className="text-label-caps text-blue-600 uppercase">Questions, answered</p>
        <h2 className="text-display text-ink-900 md:text-[36px] md:leading-[44px]">
          Everything you want to know before you start
        </h2>
        <p className="text-body-regular text-ink-600">
          Straight answers on privacy, cover, prescribing and getting your team set up.
        </p>
      </Reveal>
      <div className="mt-12 grid gap-6 lg:grid-cols-[minmax(0,380px)_1fr]">
        <Reveal>
          <aside className="rounded-modal flex h-full flex-col justify-between gap-8 bg-linear-to-br from-blue-600 to-blue-700 p-8 text-surface">
            <div className="flex flex-col gap-4">
              <span className="bg-surface/15 rounded-control grid size-12 place-items-center">
                <ChatsCircle aria-hidden size={28} weight="fill" />
              </span>
              <h3 className="text-display">Still have questions?</h3>
              <p className="text-body-regular">
                Tell us about your facility and we will show you how it would run on the system.
              </p>
            </div>
            <LinkButton href="/signup" variant="neutral" className="w-full">
              Open your account
            </LinkButton>
          </aside>
        </Reveal>
        <ul className="flex flex-col gap-3">
          {FAQS.map((f, i) => (
            <Item
              key={f.q}
              q={f.q}
              a={f.a}
              open={openIndex === i}
              onToggle={() => setOpenIndex(openIndex === i ? null : i)}
            />
          ))}
        </ul>
      </div>
    </section>
  );
}
