# 32. The platform console: the platform team's back office

Date: 2026-12-21
Status: Accepted (pending review of the "switch off" policy with the commercial lead)

## Context

The platform owner needs to run the business across customers: who has signed up, who got
stuck in setup, who is actually using the product, and the ability to switch a customer off (for
non-payment, or on request) and to set up an enterprise or custom customer by hand. Until now
the only tool was the Django admin, which bypasses the API's policy layer and shows every table.
CLAUDE.md Section 7 says the platform super admin gets no access to tenant data through the
policy layer, so the console cannot simply be a window onto the customer's records.

## Decision

**A `platform_admin` module (`apps/platform_admin`) and a console at `/platform`.** It is for a
super admin only: a superuser with no organisation, with the authenticator code satisfied, and a
recently confirmed code (step-up) for anything that changes something
(`PlatformAdminPermission`). Hospital staff, including tenant admins, are refused, and the
web app sends each kind of user to their own app.

**Counts and identities, never records.** The console shows, per hospital: name, city, setup
stage, number of staff accounts, number of patients on the active chart, appointments in the last
30 days, departments, areas in use, last sign-in, and the administrators' names and emails. It
never shows a patient, a chart, an invoice or a message. Each figure comes from a read-only
selector in the owning module (`patient_counts`, `staff_counts`, `appointment_counts`, ...), so
the module boundary test still holds. A test asserts a patient's name never appears in any
console response.

**What the team can do**

- *Switch a hospital off or on* (`Tenant.is_active`, already enforced on every request within a
  minute). A reason of at least five characters is required. Nothing is deleted.
- *Add a hospital by hand*: the organisation, its first administrator (no password; an emailed
  link to choose one) and the onboarding questions. Refused if the email is already in use.
- *Resend the invitation* to an administrator who has never signed in.
- *Keep internal notes* per hospital (`SupportNote`). They never hold patient information.
- *See the funnel*: sign-ups waiting for their emailed code, hospitals whose administrator has
  never signed in, hospitals setting up, and live ones; hospitals quiet in setup for five days or
  more are listed as needing a nudge.

**Every action is audited.** Each one is written to the platform's own (tenant-less) audit chain
with the actor, the hospital, the reason and what changed, under the resource
`platform.organisation.*`. The Activity screen reads it. The hospital app has no audit screen
(decided 2026-12-21); recording is unchanged.

**Out of scope for now** (needs decisions): plans, pricing and invoicing the customers, usage
limits, impersonating a hospital user (deliberately not offered: it would open patient data),
platform-staff roles below super admin, and a data export for a leaving customer.

## Consequences

- Platform staff are created with `python manage.py createsuperuser` (no organisation) and set up
  their authenticator at first sign-in, like everyone else.
- Because the console is read-only over counts, it cannot be used to browse customer data.
- Switching a hospital off is immediate for new requests and within about a minute for cached
  ones. Patients of a switched-off hospital cannot reach the portal either.
- If plans and billing are added, they belong in this module and need their own ADR.
