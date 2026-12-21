"use client";

import {
  Bed,
  CalendarCheck,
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

import { IconTile } from "@/components/ui/icon-tile";
import type { Tone } from "@/lib/status-map";

import { CoverSection } from "./cover";
import { CtaBand } from "./cta-band";
import { Faq } from "./faq";
import { Footer } from "./footer";
import { Hero, StatsBand } from "./hero";
import { Lift, Reveal, ScrollProgress, Stagger, StaggerItem } from "./motion";
import { Photo, PHOTOS } from "./photos";
import { CONTAINER, SiteHeader } from "./site-header";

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

const TEAMS: { role: string; body: string; photo: keyof typeof PHOTOS }[] = [
  {
    photo: "frontDesk",
    role: "Front desk",
    body: "Register in under a minute, with cover and your own patient number. Check patients in and keep the waiting room moving.",
  },
  {
    photo: "doctor",
    role: "Doctors and nurses",
    body: "A live queue, a complete chart and safe prescribing. More time with patients, less with forms.",
  },
  {
    photo: "pharmacy",
    role: "Pharmacy",
    body: "See what is authorised, what is in stock and what is dispensed, without a phone call.",
  },
  {
    photo: "finance",
    role: "Billing and finance",
    body: "Invoices that build themselves, claims that are ready to send and accounts that reconcile.",
  },
  {
    photo: "leader",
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

      <ScrollProgress />
      <SiteHeader />

      <main id="main">
        <Hero />
        <StatsBand />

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
                <StaggerItem as="li" key={f.title}>
                  <Lift className="bg-surface border-line shadow-card rounded-card flex h-full flex-col gap-3 border p-5">
                    <IconTile icon={f.icon} tone={f.tone} size={44} />
                    <h3 className="text-card-title text-ink-900">{f.title}</h3>
                    <p className="text-body-regular text-ink-600">{f.body}</p>
                  </Lift>
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        </section>

        <div className="border-line border-y bg-blue-50">
          <CoverSection />
        </div>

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
                  className="bg-surface border-line shadow-card rounded-card overflow-hidden border"
                >
                  <Photo photo={PHOTOS[t.photo]} className="aspect-[4/3] w-full object-cover" />
                  <div className="p-6">
                    <h3 className="text-card-title text-blue-600">{t.role}</h3>
                    <p className="text-body-regular text-ink-600 mt-2">{t.body}</p>
                  </div>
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

        <Faq />

        <CtaBand />
      </main>

      <Footer />
    </div>
  );
}
