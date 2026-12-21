"use client";

import type { Icon } from "@phosphor-icons/react";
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
import Link from "next/link";

import { LogoMark, PRODUCT_NAME } from "@/components/layout/logo";
import { IconTile } from "@/components/ui/icon-tile";
import { LinkButton } from "@/components/ui/link-button";
import { StatusPill } from "@/components/ui/status-pill";
import { APPOINTMENT_STATUS, type Tone } from "@/lib/status-map";

type Feature = { icon: Icon; tone: Tone; title: string; body: string };

const FEATURES: Feature[] = [
  {
    icon: UserCircle,
    tone: "blue",
    title: "Patient records",
    body: "One chart per patient with vitals, diagnoses, allergies and notes. Near-duplicates are flagged before a second record is created.",
  },
  {
    icon: CalendarCheck,
    tone: "teal",
    title: "Appointments and queue",
    body: "Book without double-booking, check patients in, and watch the doctor's queue update live by arrival and urgency.",
  },
  {
    icon: Pill,
    tone: "purple",
    title: "Safe prescribing",
    body: "Every prescription is checked against allergies and known interactions before it is signed. Overrides need a reason.",
  },
  {
    icon: Flask,
    tone: "sky",
    title: "Lab and imaging",
    body: "Order tests and scans, record results to the chart, and have the charges land on the invoice without re-keying.",
  },
  {
    icon: Bed,
    tone: "green",
    title: "Wards and beds",
    body: "Admit to a bed, track occupancy across wards, and add the daily ward charge automatically until discharge.",
  },
  {
    icon: Coins,
    tone: "amber",
    title: "Billing and cover",
    body: "Invoices, part payments, HMO and NHIS cover with approval steps, claims, and an accounting ledger that always balances.",
  },
  {
    icon: Package,
    tone: "pink",
    title: "Pharmacy and stock",
    body: "Formulary, stock levels and dispensing in one place. Stock is reserved when a prescription is authorised.",
  },
  {
    icon: UsersThree,
    tone: "blue",
    title: "Staff and leave",
    body: "Licence expiry reminders, shifts, leave requests and private staff messaging.",
  },
];

const SAFEGUARDS: { icon: Icon; title: string; body: string }[] = [
  {
    icon: ShieldCheck,
    title: "Every access is logged",
    body: "An append-only audit log records who opened, changed or tried to open a patient's data, and why.",
  },
  {
    icon: IdentificationBadge,
    title: "Access by role",
    body: "Doctors, nurses, pharmacists, billing and admin staff each see only what their job needs, enforced on the server.",
  },
  {
    icon: Lock,
    title: "Two-step sign-in",
    body: "Every user signs in with a code from an authenticator app, with recovery codes for lost phones.",
  },
  {
    icon: Stethoscope,
    title: "Built for data protection law",
    body: "Designed around the Nigeria Data Protection Act 2023, with consent, retention and data-subject requests in mind.",
  },
];

const STEPS = [
  {
    title: "Register",
    body: "The front desk registers the patient once, with HMO or NHIS cover if they have it.",
  },
  {
    title: "Consult",
    body: "The doctor sees the queue, records vitals and diagnoses, and prescribes or orders tests.",
  },
  {
    title: "Pay",
    body: "Charges flow to one invoice and the ledger as the work happens. Nothing is entered twice.",
  },
];

const DEPLOYMENTS = [
  {
    name: "Cloud",
    body: "We host it for you. Each hospital's data is kept separate, with backups and updates handled.",
  },
  {
    name: "Your servers",
    body: "The same software installed on your own infrastructure for a single hospital or group.",
  },
  {
    name: "Tailored",
    body: "Need a custom set-up or integration? Talk to us about what your facility requires.",
  },
];

const CONTAINER = "mx-auto w-full max-w-[1152px] px-6";
const NAV_LINK =
  "text-body text-ink-600 hover:text-ink-900 rounded-tag px-2 py-1 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";

function SectionHeading({
  eyebrow,
  title,
  intro,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
}) {
  return (
    <header className="flex max-w-[640px] flex-col gap-2">
      <p className="text-label-caps text-blue-600 uppercase">{eyebrow}</p>
      <h2 className="text-display text-ink-900">{title}</h2>
      {intro && <p className="text-body-regular text-ink-600">{intro}</p>}
    </header>
  );
}

/** A small, static picture of the day's queue, so the hero shows the product rather than describes it. */
function HeroPreview() {
  const rows = [
    { name: "Amara Okafor", time: "09:00", status: APPOINTMENT_STATUS.in_consultation },
    { name: "Tunde Bello", time: "09:20", status: APPOINTMENT_STATUS.checked_in },
    { name: "Ngozi Eze", time: "09:40", status: APPOINTMENT_STATUS.confirmed },
    { name: "Ibrahim Musa", time: "10:00", status: APPOINTMENT_STATUS.booked },
  ];
  return (
    <div
      role="img"
      aria-label="Illustration of the appointment queue, with four sample patients at different stages"
      className="bg-surface border-line shadow-card rounded-card w-full max-w-[460px] border p-5"
    >
      <div className="flex items-center justify-between">
        <p className="text-card-title text-ink-900">Today&apos;s queue</p>
        <span className="text-small text-ink-500">Sample data</span>
      </div>
      <ul className="mt-4 flex flex-col gap-2" aria-hidden>
        {rows.map((r) => (
          <li
            key={r.name}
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
          </li>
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
            <a className={NAV_LINK} href="#deploy">
              Hosting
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
          className={`${CONTAINER} grid items-center gap-12 py-16 lg:grid-cols-[1.1fr_1fr] lg:py-24`}
        >
          <div className="flex flex-col items-start gap-6">
            <span className="bg-blue-100 text-blue-600 text-small rounded-pill px-3 py-1 font-semibold">
              For clinics and hospitals
            </span>
            <h1 className="text-ink-900 text-[40px] leading-[48px] font-bold md:text-[48px] md:leading-[56px]">
              One patient record. One bill. One calm place to work.
            </h1>
            <p className="text-ink-600 max-w-[520px] text-[16px] leading-[26px] font-medium">
              {PRODUCT_NAME} brings the clinical chart and the running of your facility together.
              Register a patient once and it flows through the consultation, the pharmacy, the
              invoice and the ledger.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <LinkButton href="/signup">Open your hospital account</LinkButton>
              <LinkButton href="/login" variant="neutral">
                Sign in
              </LinkButton>
            </div>
            <ul className="text-small text-ink-600 flex flex-wrap gap-x-5 gap-y-2">
              {["Two-step sign-in", "Full audit trail", "Works on tablets"].map((t) => (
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

        <section
          id="features"
          className="bg-surface border-line scroll-mt-16 border-y py-16 lg:py-20"
        >
          <div className={`${CONTAINER} flex flex-col gap-10`}>
            <SectionHeading
              eyebrow="What it does"
              title="Everything a facility runs on"
              intro="The clinical record and the day-to-day running of the hospital, in one system."
            />
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((f) => (
                <li
                  key={f.title}
                  className="bg-surface border-line shadow-card rounded-card flex flex-col gap-3 border p-5"
                >
                  <IconTile icon={f.icon} tone={f.tone} size={44} />
                  <h3 className="text-card-title text-ink-900">{f.title}</h3>
                  <p className="text-body-regular text-ink-600">{f.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="how" className={`${CONTAINER} scroll-mt-16 py-16 lg:py-20`}>
          <div className="flex flex-col gap-10">
            <SectionHeading
              eyebrow="How it works"
              title="From front desk to ledger without re-typing"
            />
            <ol className="grid gap-4 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li
                  key={s.title}
                  className="bg-surface border-line shadow-card rounded-card flex flex-col gap-2 border p-5"
                >
                  <span className="bg-blue-100 text-blue-600 grid size-9 place-items-center rounded-full font-bold tnum">
                    {i + 1}
                  </span>
                  <h3 className="text-card-title text-ink-900">{s.title}</h3>
                  <p className="text-body-regular text-ink-600">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section
          id="security"
          className="bg-surface border-line scroll-mt-16 border-y py-16 lg:py-20"
        >
          <div className={`${CONTAINER} flex flex-col gap-10`}>
            <SectionHeading
              eyebrow="Security and privacy"
              title="Patient data is handled with care"
            />
            <ul className="grid gap-6 sm:grid-cols-2">
              {SAFEGUARDS.map((s) => (
                <li key={s.title} className="flex gap-4">
                  <span className="bg-blue-100 rounded-control grid size-11 shrink-0 place-items-center">
                    <s.icon aria-hidden size={24} weight="fill" className="text-blue-600" />
                  </span>
                  <div>
                    <h3 className="text-card-title text-ink-900">{s.title}</h3>
                    <p className="text-body-regular text-ink-600 mt-1">{s.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="deploy" className={`${CONTAINER} scroll-mt-16 py-16 lg:py-20`}>
          <div className="flex flex-col gap-10">
            <SectionHeading
              eyebrow="Hosting"
              title="Run it our way or yours"
              intro="The same software, however you want it delivered."
            />
            <ul className="grid gap-4 md:grid-cols-3">
              {DEPLOYMENTS.map((d) => (
                <li
                  key={d.name}
                  className="bg-surface border-line shadow-card rounded-card flex flex-col gap-2 border p-5"
                >
                  <h3 className="text-card-title text-ink-900">{d.name}</h3>
                  <p className="text-body-regular text-ink-600">{d.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className={`${CONTAINER} pb-16 lg:pb-24`}>
          <div className="bg-blue-600 rounded-modal flex flex-col items-start gap-5 px-8 py-12 md:flex-row md:items-center md:justify-between">
            <div className="max-w-[560px]">
              <h2 className="text-display text-surface">Ready to see it with your own team?</h2>
              <p className="text-body-regular text-surface mt-2">
                Open an account for your hospital or clinic and invite your staff.
              </p>
            </div>
            <LinkButton href="/signup" variant="neutral">
              Get started
            </LinkButton>
          </div>
        </section>
      </main>

      <footer className="bg-surface border-line border-t">
        <div
          className={`${CONTAINER} text-small text-ink-600 flex flex-col gap-3 py-8 sm:flex-row sm:items-center sm:justify-between`}
        >
          <div className="flex items-center gap-2">
            <LogoMark size={24} />
            <span className="text-ink-900 font-bold">{PRODUCT_NAME}</span>
          </div>
          <nav aria-label="Account" className="flex gap-4">
            <Link className="hover:underline" href="/login">
              Sign in
            </Link>
            <Link className="hover:underline" href="/signup">
              Get started
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
