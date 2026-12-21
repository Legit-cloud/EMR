import { CheckCircle } from "@phosphor-icons/react";
import Link from "next/link";

import { LogoMark, PRODUCT_NAME } from "@/components/layout/logo";
import { FOCUS_RING } from "@/components/ui/focus";
import { LinkButton } from "@/components/ui/link-button";
import { cx } from "@/lib/cx";

const LINK = cx(
  "text-body-regular text-blue-100 hover:text-surface rounded-tag transition-colors duration-150",
  FOCUS_RING,
);

const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "/#features" },
      { label: "How it works", href: "/#how" },
      { label: "Security", href: "/#security" },
      { label: "Questions", href: "/#faq" },
    ],
  },
  {
    title: "For your team",
    links: [
      { label: "Front desk", href: "/#teams" },
      { label: "Doctors and nurses", href: "/#teams" },
      { label: "Pharmacy", href: "/#teams" },
      { label: "Billing and finance", href: "/#teams" },
      { label: "Hospital leaders", href: "/#teams" },
    ],
  },
  {
    title: "Get started",
    links: [
      { label: "Open an account", href: "/signup" },
      { label: "Sign in", href: "/login" },
      { label: "Patient portal", href: "/portal" },
    ],
  },
];

const ASSURANCES = [
  "Two-step sign-in for every user",
  "Tamper-proof audit trail",
  "Built around NDPA 2023",
];

/** The closing area of the landing page: a last call to action, the site map and the assurances. */
export function Footer() {
  return (
    <footer className="bg-linear-to-br from-blue-600 to-blue-700 text-surface">
      <div className="mx-auto w-full max-w-[1152px] px-6 pt-16 pb-8">
        <div className="border-surface/20 flex flex-col items-start justify-between gap-6 border-b pb-12 md:flex-row md:items-center">
          <div className="max-w-[560px]">
            <h2 className="text-display md:text-[32px] md:leading-[40px]">
              Give your team one system they will actually enjoy using.
            </h2>
            <p className="text-body-regular text-blue-100 mt-2">
              Open an account today and register your first patient in minutes.
            </p>
          </div>
          <LinkButton href="/signup" variant="neutral">
            Open your hospital account
          </LinkButton>
        </div>

        <div className="grid gap-10 py-12 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div className="flex max-w-[320px] flex-col gap-4">
            <Link
              href="/"
              className={cx("flex w-fit items-center gap-2", FOCUS_RING)}
              aria-label={`${PRODUCT_NAME} home`}
            >
              <span className="bg-surface rounded-control grid size-9 place-items-center">
                <LogoMark size={24} />
              </span>
              <span className="text-page-title">{PRODUCT_NAME}</span>
            </Link>
            <p className="text-body-regular text-blue-100">
              The patient record and the running of your facility, together. Built for clinics and
              hospitals that want fewer errors, fewer missed charges and calmer days.
            </p>
          </div>
          {COLUMNS.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <p className="text-label-caps text-blue-100 uppercase">{c.title}</p>
              <ul className="mt-4 flex flex-col gap-3">
                {c.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className={LINK}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="border-surface/20 text-small text-blue-100 flex flex-col gap-4 border-t pt-6 md:flex-row md:items-center md:justify-between">
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {ASSURANCES.map((a) => (
              <li key={a} className="flex items-center gap-1.5">
                <CheckCircle aria-hidden size={16} weight="fill" className="text-surface" />
                {a}
              </li>
            ))}
          </ul>
          <p>
            &copy; {new Date().getFullYear()} {PRODUCT_NAME}. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
