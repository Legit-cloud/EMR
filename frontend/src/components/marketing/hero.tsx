"use client";

import { ArrowUpRight, CheckCircle, ShieldCheck } from "@phosphor-icons/react";
import { animate, motion, useInView, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { StatusPill } from "@/components/ui/status-pill";
import { APPOINTMENT_STATUS } from "@/lib/status-map";

import { Reveal } from "./motion";

/**
 * A licensed photograph for the hero, such as a clinician greeting a patient. Put the file in
 * `frontend/public` and set this to its path, for example "/hero.jpg". While it is null the hero
 * shows the brand gradient. Do not use stock photography without a licence.
 */
const HERO_PHOTO: string | null = null;

const HERO_PILL =
  "rounded-pill inline-flex h-12 items-center gap-3 pr-1.5 pl-5 text-body font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-surface";

/** A small, static picture of the day's queue, so the hero shows the product rather than describes it. */
function HeroPreview() {
  const still = useReducedMotion();
  const rows = [
    { name: "Amara Okafor", time: "09:00", status: APPOINTMENT_STATUS.in_consultation },
    { name: "Tunde Bello", time: "09:20", status: APPOINTMENT_STATUS.checked_in },
    { name: "Ngozi Eze", time: "09:40", status: APPOINTMENT_STATUS.confirmed },
    { name: "Ibrahim Musa", time: "10:00", status: APPOINTMENT_STATUS.booked },
  ];
  return (
    <motion.div
      initial={still ? false : { opacity: 0, y: 32 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="relative w-full min-w-0 max-w-[460px]"
    >
      <div
        role="img"
        aria-label="Illustration of the appointment queue, with four sample patients at different stages"
        className="bg-surface border-line shadow-card rounded-card w-full border p-5"
      >
        <div className="flex items-center justify-between">
          <p className="text-card-title text-ink-900">Today&apos;s queue</p>
          <span className="text-small text-ink-500">Sample data</span>
        </div>
        <ul className="mt-4 flex flex-col gap-2" aria-hidden>
          {rows.map((r, i) => (
            <motion.li
              key={r.name}
              initial={still ? false : { opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.45, delay: 0.5 + i * 0.12 }}
              className="bg-surface-muted rounded-control flex items-center justify-between gap-3 px-3 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="bg-blue-100 text-blue-600 text-small grid size-8 shrink-0 place-items-center rounded-full font-bold">
                  {r.name
                    .split(" ")
                    .map((p) => p[0])
                    .join("")}
                </span>
                <div className="min-w-0">
                  <p className="text-body text-ink-900 truncate">{r.name}</p>
                  <p className="text-small text-ink-500 tnum">{r.time}</p>
                </div>
              </div>
              <StatusPill status={r.status} />
            </motion.li>
          ))}
        </ul>
        <div className="bg-pink-tint border-pink/40 rounded-control mt-4 flex items-start gap-3 border p-3">
          <ShieldCheck aria-hidden size={20} weight="fill" className="text-pink mt-0.5 shrink-0" />
          <div>
            <p className="text-small text-pink-text font-semibold">Allergy alert</p>
            <p className="text-small text-ink-900">
              Penicillin allergy on file. The prescription needs a reason to continue.
            </p>
          </div>
        </div>
      </div>
      <motion.div
        aria-hidden
        animate={still ? undefined : { y: [0, -8, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        className="bg-surface border-line shadow-pop rounded-control absolute -right-3 -bottom-5 hidden items-center gap-2 border px-3 py-2 sm:flex"
      >
        <CheckCircle size={20} weight="fill" className="text-green" />
        <span className="text-small text-ink-900 font-semibold">Invoice updated automatically</span>
      </motion.div>
    </motion.div>
  );
}

/** The large rounded hero: headline over the brand gradient (or a photo), with the product beside it. */
export function Hero() {
  return (
    <section className="mx-auto w-full max-w-[1280px] px-4 pt-4">
      <div className="rounded-[28px] relative isolate overflow-hidden bg-linear-to-br from-blue-600 to-blue-700 text-surface">
        {HERO_PHOTO ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={HERO_PHOTO}
              alt=""
              className="absolute inset-0 -z-20 size-full object-cover"
            />
            <div
              aria-hidden
              className="absolute inset-0 -z-10 bg-linear-to-r from-blue-700/95 via-blue-700/70 to-transparent"
            />
          </>
        ) : (
          <>
            <div
              aria-hidden
              className="bg-sky-400/40 absolute -top-32 -right-24 -z-10 size-[420px] rounded-full blur-3xl"
            />
            <div
              aria-hidden
              className="bg-blue-500/60 absolute -bottom-40 -left-32 -z-10 size-[420px] rounded-full blur-3xl"
            />
          </>
        )}

        <div className="grid items-end gap-12 px-6 py-12 sm:px-10 lg:grid-cols-[1.15fr_1fr] lg:px-14 lg:py-20">
          <div className="flex min-w-0 flex-col items-start gap-6 lg:pb-4">
            <motion.span
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-surface/95 text-ink-900 text-small rounded-pill inline-flex items-center gap-2 px-3 py-1.5 font-semibold"
            >
              <CheckCircle aria-hidden size={16} weight="fill" className="text-blue-600" />
              The all-in-one system for clinics and hospitals
            </motion.span>
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.05 }}
              className="text-surface max-w-[640px] text-[44px] leading-[50px] font-bold tracking-[-0.02em] md:text-[64px] md:leading-[70px]"
            >
              Run a safer, faster and more profitable hospital.
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.15 }}
              className="text-blue-100 max-w-[520px] text-[17px] leading-[27px] font-medium"
            >
              Every patient, prescription, test and payment in one connected system. Fewer mistakes
              at the bedside, fewer missed charges at the till, and a team that finally stops
              chasing paper.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.25 }}
              className="flex flex-wrap items-center gap-3"
            >
              <Link
                href="/signup"
                className={`${HERO_PILL} bg-surface text-ink-900 hover:bg-blue-50`}
              >
                Open your hospital account
                <span className="bg-blue-600 text-surface grid size-9 place-items-center rounded-full">
                  <ArrowUpRight aria-hidden size={18} weight="bold" />
                </span>
              </Link>
              <Link
                href="/#how"
                className={`${HERO_PILL} border-surface/60 hover:bg-surface/10 border text-surface`}
              >
                See how it works
                <span className="bg-surface/20 grid size-9 place-items-center rounded-full">
                  <ArrowUpRight aria-hidden size={18} weight="bold" />
                </span>
              </Link>
            </motion.div>
          </div>
          <div className="flex min-w-0 justify-center lg:justify-end">
            <HeroPreview />
          </div>
        </div>
      </div>
    </section>
  );
}

/** A number that counts up the first time it scrolls into view. */
function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const still = useReducedMotion();
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!inView) return;
    if (still) return;
    const controls = animate(0, to, {
      duration: 1.4,
      ease: "easeOut",
      onUpdate: (v) => setValue(Math.round(v)),
    });
    return () => controls.stop();
  }, [inView, still, to]);
  return (
    <span ref={ref}>
      <span className="sr-only">{to}</span>
      <span aria-hidden>{still ? to : value}</span>
    </span>
  );
}

const STATS = [
  { value: 1, label: "record from front desk to ledger" },
  { value: 7, label: "appointment stages tracked live" },
  { value: 8, label: "areas of the hospital in one system" },
  { value: 30, label: "days to answer a patient's data request" },
];

/** Four facts about the product, under the hero. */
export function StatsBand() {
  return (
    <section aria-label="The system in numbers" className="mx-auto w-full max-w-[1280px] px-4 pt-4">
      <Reveal>
        <dl className="bg-ink-900 text-surface rounded-[28px] grid grid-cols-2 gap-y-10 px-6 py-12 lg:grid-cols-4 lg:px-14">
          {STATS.map((s, i) => (
            <div
              key={s.label}
              className={`flex flex-col items-center gap-2 px-4 text-center ${i > 0 ? "lg:border-surface/20 lg:border-l" : ""}`}
            >
              <dd className="tnum text-[44px] leading-[50px] font-bold md:text-[60px] md:leading-[66px]">
                <CountUp to={s.value} />
              </dd>
              <dt className="text-small text-ink-300 max-w-[200px]">{s.label}</dt>
            </div>
          ))}
        </dl>
      </Reveal>
    </section>
  );
}
