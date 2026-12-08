# 29. One role per person, and the hospital's own patient number

Date: 2026-12-08
Status: Accepted

## Context

Administrators could stack several roles on one person, which made it hard to say what that
person may do. Hospitals moving onto the system already know their patients by a folder or card
number, and had nowhere to record it.

## Decision

**One role per person.** The role-assignment API refuses a second role until the first is
removed. Assignments that already exist are left alone; an administrator decides which to keep.
There is no database constraint yet.

**`Patient.hospital_number`.** Optional, typed by those who register patients, stored in upper
case, unique among a hospital's active patient records, and searchable. The generated MRN stays
the system's own identifier and still cannot be supplied or changed.

## Consequences

Changing someone's role takes two steps. A database constraint for one role can follow once no
hospital has people with more than one. The hospital number is not yet used when looking for
duplicate registrations.
