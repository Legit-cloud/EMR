"use client";

import { ArrowUpRight, CheckCircle, ShieldCheck } from "@phosphor-icons/react";
import { animate, motion, useInView, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Reveal } from "./motion";
import { CareScene } from "./people";

/**
 * A licensed photograph for the hero, such as a clinician greeting a patient. Put the file in
 * `frontend/public` and set this to its path, for example "/hero.jpg". While it is null the hero
 * shows the brand gradient. Do not use stock photography without a licence.
 */
const HERO_PHOTO: string | null = null;

const HERO_PILL =
  "rounded-pill inline-flex h-12 items-center gap-3 pr-1.5 pl-5 text-body font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-surface";

/** The hero picture: the care team, with a few cards from the product floating over it. */
function HeroVisual() {
  const still = useReducedMotion();
  return (
    <motion.div
      initial={still ? false : { opacity: 0, y: 32 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="border-surface/25 bg-surface/10 relative isolate h-[440px] w-full max-w-[480px] min-w-0 overflow-hidden rounded-[24px] border sm:h-[470px]"
    >
      <div
        aria-hidden
        className="bg-surface/15 absolute top-24 left-1/2 -z-10 size-[320px] -translate-x-1/2 rounded-full"
      />
      <CareScene className="absolute bottom-0 left-1/2 h-auto w-[118%] max-w-none -translate-x-1/2" />

      <motion.div
        animate={still ? undefined : { y: [0, -6, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        className="bg-surface shadow-pop rounded-control absolute top-4 left-4 flex max-w-[270px] items-start gap-3 p-3"
        role="img"
        aria-label="Illustration of an allergy alert on a prescription"
      >
        <ShieldCheck aria-hidden size={20} weight="fill" className="text-pink mt-0.5 shrink-0" />
        <div aria-hidden>
          <p className="text-small text-pink-text font-semibold">Allergy alert</p>
          <p className="text-small text-ink-900">
            Penicillin allergy on file. A reason is needed to continue.
          </p>
        </div>
      </motion.div>

      <motion.div
        aria-hidden
        animate={still ? undefined : { y: [0, 6, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        className="bg-surface shadow-pop rounded-control absolute top-[96px] right-4 flex items-center gap-2 px-3 py-2"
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
            <HeroVisual />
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
        <dl className="rounded-[28px] grid bg-linear-to-tr from-blue-700 to-blue-600 text-surface grid-cols-2 gap-y-10 px-6 py-12 lg:grid-cols-4 lg:px-14">
          {STATS.map((s, i) => (
            <div
              key={s.label}
              className={`flex flex-col items-center gap-2 px-4 text-center ${i > 0 ? "lg:border-surface/20 lg:border-l" : ""}`}
            >
              <dd className="tnum text-[44px] leading-[50px] font-bold md:text-[60px] md:leading-[66px]">
                <CountUp to={s.value} />
              </dd>
              <dt className="text-small text-blue-100 max-w-[200px]">{s.label}</dt>
            </div>
          ))}
        </dl>
      </Reveal>
    </section>
  );
}
