# 28. HMO and NHIS cover, and the payer's approval for each step of care

Date: 2026-12-03
Status: Accepted (pending finance review; NHIS rules to be confirmed with the first NHIS client)

## Context

Billing already splits an invoice between an insurer and the patient and sends a claim after
the bill. Nothing recorded who a patient's HMO or NHIS is, taken at registration, and nothing
asked the payer to approve a step before it happened. In Nigeria an HMO usually gives an
approval code for a consultation, a test, a scan, drugs or an admission, and NHIS adds a
referral from the enrollee's primary care provider before secondary care. Claims are paid
against those codes, so a step done without one is often refused.

## Decision

**A `coverage` module (`apps/coverage`).** `Membership` is a patient's enrolment with an
insurer: member or NHIS number, plan, relationship to the principal member, primary provider,
dates, and a status (not yet verified, verified, suspended, ended). A patient has one open
membership; enrolling again ends the old one and keeps it in the history. `Approval` is the
payer's code for one step: eligibility, referral, consultation, laboratory, imaging, drugs or
admission. It has a status (waiting, approved, declined, overridden, emergency), the code, an
expiry, and an optional ceiling, which is recorded and shown but not yet enforced.

**Staff type the code in.** No HMO or NHIS system is called. Staff ask the payer and record
the code. A live connection can be added per HMO later behind the same service.

**Each payer decides which steps need a code.** `Insurer` gains a kind (HMO or NHIS), the share
it pays, and the list of steps it wants approved. A new insurer starts from the usual rules for
its kind (HMO: eligibility, consultation, laboratory, imaging, drugs, admission; NHIS:
eligibility, referral, imaging, admission; NHIS share 90%); the tenant admin edits them. These
defaults are a starting point and must be confirmed against each payer's own rules.

**The check other modules call.** `coverage.services.authorise(patient, step)` runs before a
consultation starts, a test or scan is ordered, a prescription is signed and a patient is
admitted. A self-pay patient, or a step the payer does not ask for, passes. Otherwise it needs
a valid approval, after the eligibility check and, for NHIS, the referral. A refusal is the
error `approval_required` (409) and nothing is saved. One approval covers several items of its
step until it expires.

**Going ahead without a code is recorded first, and audited.** A billing officer, the tenant
admin or the clinical director records an *override* with a reason: the step goes ahead and is
billed to the patient alone (`billing.add_line` reads the override). A doctor or nurse records
an *emergency*: the payer is still billed and the code is entered afterwards, filling the same
record. An emergency appointment starts without waiting. Both need a written reason and appear
in the audit log. A real code always wins over an override of the same step.

**Billing and claims.** A covered patient's invoice starts with their payer and its share. A
claim lists the approval codes on the patient's file.

**One dialog for the refusal.** The staff app opens a single approval dialog whenever a request
is refused for want of approval, so no screen handles it itself. The patient chart has a Cover
tab, and registration has a Cover step.

**Doctors' lists.** ICD-10 has a working list of about 170 everyday diagnoses with the most
common marked and shown first (the full licensed set is still to be loaded before go-live). A
`ClinicalTerm` vocabulary (complaints, findings, history, procedures, advice) is seeded per
organisation and kept by the tenant admin and the clinical director; doctors pick from it when
writing notes. A starter drug list of about 90 generic medicines arrives unpriced and off the
formulary, with active ingredients and classes filled in so the allergy and interaction checks
work; the pharmacist prices each one before it can be prescribed. Doctors never see prices.

## Consequences

- A covered patient's care can be held up for a code. Overrides and emergencies are the
  safety valve and are reviewable in the audit log; the clinical director and billing should
  review them.
- Dispensing is not held: drugs are approved when the prescription is signed.
- Approval codes are only as good as the staff entering them. There is no check with the payer.
- The NHIS share and steps, and which HMO steps matter, vary by scheme and state and must be
  set with each client.
- Enrolment at registration is saved after the patient; if it fails, the registration stands
  and staff add the cover on the chart.
