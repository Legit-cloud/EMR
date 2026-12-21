"use client";

import {
  Bed,
  CalendarCheck,
  CheckCircle,
  Coins,
  Flask,
  IdentificationBadge,
  Lock,
  Package,
  Pill,
  ShieldCheck,
  Stethoscope,
  UserCircle,
  UsersThree,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";

import { LogoMark, PRODUCT_NAME } from "@/components/layout/logo";
import { IconTile } from "@/components/ui/icon-tile";
import { LinkButton } from "@/components/ui/link-button";
import { StatusPill } from "@/components/ui/status-pill";
import { APPOINTMENT_STATUS, type Tone } from "@/lib/status-map";

import { Faq } from "./faq";
import { Footer } from "./footer";
import { Reveal, Stagger, StaggerItem } from "./motion";

type Feature = { icon: Icon; tone: Tone; title: string; body: string };

const PAINS = [
  {
    problem: "Charges that never reach the invoice",
    fix: "Every consultation, drug, test and bed-night lands on the bill the moment it happens. Revenue stops slipping through the gaps.",
  },
  {
    problem: "Records scattered across books and spreadsheets",
    fix: "One chart per patient, found in seconds, with duplicates caught before they are created.",
  },
  {
    problem: "Worry about who opened what",
    fix: "Every view and every change is written to a tamper-proof log, so you can always answer the question.",
  },
];

const FEATURES: Feature[] = [
  {
    icon: UserCircle,
    tone: "blue",
    title: "One chart for every patient",
    body: "Vitals, diagnoses, allergies and notes in a single timeline. Register once and never hunt for a file again.",
  },
  {
    icon: CalendarCheck,
    tone: "teal",
    title: "A queue that runs itself",
    body: "No double-booking, instant check-in, and a live queue that puts the most urgent patient in front of the doctor.",
  },
  {
    icon: Pill,
    tone: "purple",
    title: "Prescribing with a safety net",
    body: "Allergies and drug interactions are checked before anything is signed. A serious alert cannot be waved through without a reason.",
  },
  {
    icon: Flask,
    tone: "sky",
    title: "Results that reach the right place",
    body: "Order tests and scans, get results straight into the chart, and see the charge on the invoice without anyone re-typing it.",
  },
  {
    icon: Bed,
    tone: "green",
    title: "Wards that bill themselves",
    body: "Admit to a bed, see occupancy at a glance, and let the daily ward charge post automatically until discharge.",
  },
  {
    icon: Coins,
    tone: "amber",
    title: "Billing and HMO or NHIS cover",
    body: "Part payments, payer approvals, claims and a ledger that always balances. Get paid faster, with fewer disputes.",
  },
  {
    icon: Package,
    tone: "pink",
    title: "Pharmacy and stock under control",
    body: "Stock is held the moment a prescription is authorised, so the pharmacy is never surprised by an empty shelf.",
  },
  {
    icon: UsersThree,
    tone: "blue",
    title: "A team that stays organised",
    body: "Licence-expiry alerts, shifts, leave requests and private staff messaging in the same place as the work.",
  },
];

const TEAMS = [
  {
    role: "Front desk",
    body: "Register in under a minute, with cover and your own patient number. Check patients in and keep the waiting room moving.",
  },
  {
    role: "Doctors and nurses",
    body: "A live queue, a complete chart and safe prescribing. More time with patients, less with forms.",
  },
  {
    role: "Pharmacy",
    body: "See what is authorised, what is in stock and what is dispensed, without a phone call.",
  },
  {
    role: "Billing and finance",
    body: "Invoices that build themselves, claims that are ready to send and accounts that reconcile.",
  },
  {
    role: "Hospital leaders",
    body: "See the whole facility in one view, from beds and queues to billing and the audit trail.",
  },
];

const STEPS = [
  {
    title: "Register once",
    body: "The front desk captures the patient and their HMO or NHIS cover a single time.",
  },
  {
    title: "Care without friction",
    body: "Doctors see the queue, record vitals and diagnoses, and prescribe or order tests safely.",
  },
  {
    title: "Get paid, accurately",
    body: "Charges flow to one invoice and the ledger as the work happens. Nothing is entered twice.",
  },
];

const SAFEGUARDS: { icon: Icon; title: string; body: string }[] = [
  {
    icon: ShieldCheck,
    title: "A log nobody can edit",
    body: "An append-only record shows who opened, changed or tried to open a patient's data, and why.",
  },
  {
    icon: IdentificationBadge,
    title: "Each person sees only their part",
    body: "Doctors, nurses, pharmacists, billing and admin staff get exactly what their job needs, enforced on the server.",
  },
  {
    icon: Lock,
    title: "Two-step sign-in for everyone",
    body: "A code from an authenticator app protects every account, with recovery codes if a phone is lost.",
  },
  {
    icon: Stethoscope,
    title: "Designed for data protection law",
    body: "Built around the Nigeria Data Protection Act 2023, including consent, retention and patients' rights over their data.",
  },
];

const CONTAINER = "mx-auto w-full max-w-[1152px] px-6";
const NAV_LINK =
  "text-body text-ink-600 hover:text-ink-900 rounded-tag px-2 py-1 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";

function SectionHeading({
  eyebrow,
  title,
  intro,
  center = false,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  center?: boolean;
}) {
  return (
    <Reveal
      className={`flex max-w-[680px] flex-col gap-3 ${center ? "mx-auto items-center text-center" : ""}`}
    >
      <p className="text-label-caps text-blue-600 uppercase">{eyebrow}</p>
      <h2 className="text-display text-ink-900 md:text-[36px] md:leading-[44px]">{title}</h2>
      {intro && <p className="text-body-regular text-ink-600">{intro}</p>}
    </Reveal>
  );
}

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
      className="relative w-full max-w-[460px]"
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
        className="bg-surface border-line shadow-pop rounded-control absolute -bottom-5 -left-4 hidden items-center gap-2 border px-3 py-2 sm:flex"
      >
        <CheckCircle size={20} weight="fill" className="text-green" />
        <span className="text-small text-ink-900 font-semibold">Invoice updated automatically</span>
      </motion.div>
    </motion.div>
  );
}

/** The public front page for the product. */
export function Landing() {
  return (
    <div className="bg-canvas text-ink-900 min-h-dvh">
      <a
        href="#main"
        className="bg-surface text-blue-600 rounded-control sr-only z-50 px-4 py-2 font-semibold focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <header className="bg-surface/90 border-line sticky top-0 z-40 border-b backdrop-blur">
        <div className={`${CONTAINER} flex h-16 items-center justify-between gap-4`}>
          <Link href="/" className="flex items-center gap-2" aria-label={`${PRODUCT_NAME} home`}>
            <LogoMark />
            <span className="text-page-title text-ink-900">{PRODUCT_NAME}</span>
          </Link>
          <nav aria-label="Page sections" className="hidden items-center gap-2 md:flex">
            <a className={NAV_LINK} href="#features">
              Features
            </a>
            <a className={NAV_LINK} href="#how">
              How it works
            </a>
            <a className={NAV_LINK} href="#security">
              Security
            </a>
            <a className={NAV_LINK} href="#faq">
              FAQ
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <LinkButton href="/login" variant="neutral">
              Sign in
            </LinkButton>
            <LinkButton href="/signup" className="hidden sm:inline-flex">
              Get started
            </LinkButton>
          </div>
        </div>
      </header>

      <main id="main">
        <section
          className={`${CONTAINER} grid items-center gap-14 py-16 lg:grid-cols-[1.1fr_1fr] lg:py-24`}
        >
          <div className="flex flex-col items-start gap-6">
            <motion.span
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-blue-100 text-blue-600 text-small rounded-pill px-3 py-1 font-semibold"
            >
              The all-in-one system for clinics and hospitals
            </motion.span>
            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.05 }}
              className="text-ink-900 text-[40px] leading-[48px] font-bold md:text-[52px] md:leading-[60px]"
            >
              Run a safer, faster and more profitable hospital.
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.15 }}
              className="text-ink-600 max-w-[540px] text-[17px] leading-[27px] font-medium"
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
              <LinkButton href="/signup">Open your hospital account</LinkButton>
              <LinkButton href="/login" variant="neutral">
                Sign in
              </LinkButton>
            </motion.div>
            <ul className="text-small text-ink-600 flex flex-wrap gap-x-5 gap-y-2">
              {["Two-step sign-in", "Tamper-proof audit trail", "Works on tablets"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <CheckCircle aria-hidden size={16} weight="fill" className="text-green" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex justify-center lg:justify-end">
            <HeroPreview />
          </div>
        </section>

        <section className="bg-surface border-line border-y py-16 lg:py-20">
          <div className={`${CONTAINER} flex flex-col gap-10`}>
            <SectionHeading
              center
              eyebrow="Sound familiar?"
              title="The everyday leaks that cost facilities money and trust"
            />
            <Stagger as="ul" className="grid gap-4 md:grid-cols-3">
              {PAINS.map((p) => (
                <StaggerItem
                  as="li"
                  key={p.problem}
                  className="border-line bg-surface-muted rounded-card flex flex-col gap-3 border p-6"
                >
                  <h3 className="text-card-title text-pink-text">{p.problem}</h3>
                  <p className="text-body-regular text-ink-600">{p.fix}</p>
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        </section>

        <section id="features" className={`${CONTAINER} scroll-mt-16 py-16 lg:py-24`}>
          <div className="flex flex-col gap-10">
            <SectionHeading
              eyebrow="What you get"
              title="One platform for the whole facility"
              intro="From the front desk to the ledger, every part of your hospital works from the same record."
            />
            <Stagger as="ul" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((f) => (
                <StaggerItem
                  as="li"
                  key={f.title}
                  className="bg-surface border-line shadow-card rounded-card flex flex-col gap-3 border p-5 transition-transform duration-200 hover:-translate-y-1"
                >
                  <IconTile icon={f.icon} tone={f.tone} size={44} />
                  <h3 className="text-card-title text-ink-900">{f.title}</h3>
                  <p className="text-body-regular text-ink-600">{f.body}</p>
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        </section>

        <section id="how" className="bg-surface border-line scroll-mt-16 border-y py-16 lg:py-24">
          <div className={`${CONTAINER} flex flex-col gap-10`}>
            <SectionHeading
              eyebrow="How it works"
              title="From front desk to ledger without retyping"
              intro="Enter information once. It follows the patient through the whole visit."
            />
            <Stagger as="ol" className="grid gap-4 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <StaggerItem
                  as="li"
                  key={s.title}
                  className="bg-surface-muted border-line rounded-card flex flex-col gap-3 border p-6"
                >
                  <span className="bg-blue-600 text-surface tnum grid size-9 place-items-center rounded-full font-bold">
                    {i + 1}
                  </span>
                  <h3 className="text-card-title text-ink-900">{s.title}</h3>
                  <p className="text-body-regular text-ink-600">{s.body}</p>
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        </section>

        <section id="teams" className={`${CONTAINER} scroll-mt-16 py-16 lg:py-24`}>
          <div className="flex flex-col gap-10">
            <SectionHeading
              eyebrow="Built for your people"
              title="Everyone on your team gets a better day"
            />
            <Stagger as="ul" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {TEAMS.map((t) => (
                <StaggerItem
                  as="li"
                  key={t.role}
                  className="bg-surface border-line shadow-card rounded-card border p-6"
                >
                  <h3 className="text-card-title text-blue-600">{t.role}</h3>
                  <p className="text-body-regular text-ink-600 mt-2">{t.body}</p>
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        </section>

        <section
          id="security"
          className="bg-surface border-line scroll-mt-16 border-y py-16 lg:py-24"
        >
          <div className={`${CONTAINER} flex flex-col gap-10`}>
            <SectionHeading
              eyebrow="Trust and security"
              title="Your patients' trust, protected by design"
              intro="Health data is the most sensitive data you hold. The system treats it that way from the first sign-in."
            />
            <Stagger as="ul" className="grid gap-8 sm:grid-cols-2">
              {SAFEGUARDS.map((s) => (
                <StaggerItem as="li" key={s.title} className="flex gap-4">
                  <span className="bg-blue-100 rounded-control grid size-11 shrink-0 place-items-center">
                    <s.icon aria-hidden size={24} weight="fill" className="text-blue-600" />
                  </span>
                  <div>
                    <h3 className="text-card-title text-ink-900">{s.title}</h3>
                    <p className="text-body-regular text-ink-600 mt-1">{s.body}</p>
                  </div>
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        </section>

        <section className={`${CONTAINER} py-16 lg:py-24`}>
          <Reveal>
            <div className="rounded-modal flex flex-col items-start gap-6 bg-linear-to-br from-blue-600 to-blue-700 px-8 py-14 md:flex-row md:items-center md:justify-between md:px-14">
              <div className="max-w-[560px]">
                <h2 className="text-display text-surface md:text-[36px] md:leading-[44px]">
                  See what a connected hospital feels like.
                </h2>
                <p className="text-body-regular text-surface mt-3">
                  Open an account for your hospital or clinic, invite your staff and register your
                  first patient today.
                </p>
              </div>
              <LinkButton href="/signup" variant="neutral">
                Get started
              </LinkButton>
            </div>
          </Reveal>
        </section>

        <Faq />
      </main>

      <Footer />
    </div>
  );
}
