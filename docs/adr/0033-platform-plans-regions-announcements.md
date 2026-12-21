# 33. Plans, regions, announcements and health in the platform console

Date: 2026-12-21
Status: Accepted (prices and per-country data-residency terms are still open decisions)

## Context

ADR 0032 gave the platform team a console for hospitals. Running the platform in several
countries also needs: where each hospital is, what it pays, a way to tell every hospital
something, and a view of whether the platform itself is healthy.

## Decision

- **Regions.** A hospital has a country, a time zone and a currency, defaulted from a short list
  of countries in `apps/platform_admin/countries.py`. The Regions screen counts hospitals,
  staff, patients and appointments per country. Counts only, as before.
- **Plans and subscriptions.** The platform team defines plans (code, name, monthly price in
  integer minor units, ISO currency, included staff) and sets one subscription per hospital
  (trial, active, past due, cancelled, and a renewal date). **No prices are built in**: pricing is
  an open decision (CLAUDE.md Section 12, item 8). Revenue is shown per currency and is never
  added across currencies. Payment itself stays with Paystack (ADR 0023); this records state only.
- **Health score.** A 0 to 100 score from recent sign-in, staff count, appointments in 30 days
  and setup progress, labelled healthy, steady, at risk, onboarding or off. It is a prompt to
  call a customer, not a measure of clinical quality.
- **Announcements.** A notice (information, maintenance or warning) to every hospital or one
  country, with an optional end time. Hospital staff see it as a dismissible banner. Text must
  never contain patient information.
- **System health.** Checks database, cache and queue, and email delivery, live.
- **Team.** Lists platform super admins and whether each has set up an authenticator.

Every change is written to the platform audit chain with who did it, as in ADR 0032. Staff
roles below super admin, feature flags, support tickets and customer data export were added the
same day; see the last section.

## Settings and password (added the same day)

- **Settings** (`/platform/settings`): support email, default country for new hospitals, default
  trial length (used when a trial has no end date) and whether hospitals may sign themselves up
  (when off, new sign-ups are refused; existing hospitals are untouched). Saving needs the
  recent authenticator code (step-up) and is written to the platform audit chain with the names
  of the fields that changed.
- **Change password** (`POST /api/accounts/auth/change-password/`, for any signed-in user): needs
  the current password and an authenticator code sent in the same request, so a borrowed session
  cannot change it. Other tokens and sessions stop working; the current one stays. Audited.

## Roles, tickets, flags and export (added the same day)

- **Platform roles** on `User.platform_role` (tenant-less, non-superuser): `owner` is the super
  admin and may do everything; `support` reads everything and answers tickets, adds notes and
  resends invitations; `finance` reads everything and manages plans and subscriptions. The team
  list and settings are owner-only. Owners can change a member's role or switch their access
  off or on (reason required); never their own, and never the last active owner. Tokens are
  revoked when access is switched off or the role changes.
- **Support tickets**: staff of a hospital open and answer tickets from the Support page.
  Ordinary staff see their own; the tenant admin and clinical director see the hospital's.
  Patients cannot. The platform team answers from `/platform/tickets`. Tickets never hold
  patient information and the screens say so.
- **Feature flags**: a flag has a default and per-hospital overrides; an override wins. Owner only.
- **Export**: the owner can download a hospital's account record (profile, subscription, people,
  notes, tickets, counts). It never includes patient or clinical data. It is a POST so the
  step-up rule applies, and it is audited.
- The support email in settings is shown on the hospital Support page.
