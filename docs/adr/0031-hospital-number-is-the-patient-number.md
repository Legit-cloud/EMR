# 31. The hospital number is the patient's number

Date: 2026-12-17
Status: Accepted (replaces the "optional" rule in ADR 0029; pending review by the front desk lead)

## Context

ADR 0029 added the hospital's own patient number as an optional extra beside the generated MRN.
Hospitals already know their patients by the number in their book or folder, and the MRN meant
nothing to the front desk. The product owner asked that the hospital number be the number used
for the patient, entered by the front desk: either the number already in the book, or a new one.

## Decision

**A new patient needs a hospital number.** Registration refuses a missing or blank number. The
front desk types the number from the patient's book, or presses **Use next number** for a new
patient. The number is stored in upper case, is unique among a hospital's active patient
records, and cannot be removed once set. Older patients without one keep working; staff add the
number from the chart ("Add patient number").

**The next number follows the hospital's own format.** `GET /api/patients/patients/next-number/`
reads the most recently added number that ends in digits, keeps its prefix and width, and adds
one to the highest number with that prefix (`OYO-00041` gives `OYO-00042`; `B-99` gives `B-100`).
With no numbers yet it starts at `00001`. It is a suggestion only: two clerks can be offered the
same number, and the second save is refused as already in use. Anyone who may register patients
may ask for it. There is no setting for a prefix; the format comes from the numbers already there.

**What people see.** Screens, invoices, claims, test orders and admissions show the hospital
number, or the MRN for a record that has none. The register sorts and searches by it. The MRN is
unchanged underneath: generated, never supplied, never changed (ADR 0004). API fields keep their
names (`mrn`, `patient_mrn`) so other modules do not change; `patients.selectors.summaries`
returns the number people see under the `mrn` key.

## Consequences

- Two clerks registering at the same moment can be offered the same suggestion; the second must
  press the button again.
- A mistyped number can be changed from the chart, but not blanked.
- The duplicate-review screens and the data-subject export still show the generated MRN.
- The hospital number is still not used when looking for duplicate registrations.
