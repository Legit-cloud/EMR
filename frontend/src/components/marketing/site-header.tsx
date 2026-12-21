import Link from "next/link";

import { LogoMark, PRODUCT_NAME } from "@/components/layout/logo";
import { LinkButton } from "@/components/ui/link-button";

export const CONTAINER = "mx-auto w-full max-w-[1152px] px-6";
const NAV_LINK =
  "text-body text-ink-600 hover:text-ink-900 rounded-tag px-2 py-1 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";

const LINKS = [
  { label: "Features", href: "/#features" },
  { label: "How it works", href: "/#how" },
  { label: "Data protection", href: "/data-protection" },
  { label: "FAQ", href: "/#faq" },
];

/** The bar across the top of every public page. */
export function SiteHeader() {
  return (
    <header className="bg-surface/90 border-line sticky top-0 z-40 border-b backdrop-blur">
      <div className={`${CONTAINER} flex h-16 items-center justify-between gap-4`}>
        <Link href="/" className="flex items-center gap-2" aria-label={`${PRODUCT_NAME} home`}>
          <LogoMark />
          <span className="text-page-title text-ink-900">{PRODUCT_NAME}</span>
        </Link>
        <nav aria-label="Page sections" className="hidden items-center gap-2 md:flex">
          {LINKS.map((l) => (
            <Link key={l.label} className={NAV_LINK} href={l.href}>
              {l.label}
            </Link>
          ))}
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
  );
}
