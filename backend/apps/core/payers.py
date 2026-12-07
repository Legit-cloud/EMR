"""Payer kinds and the steps of care an insurer may ask to approve first.

Shared by billing (what an insurer is and which steps it wants approved) and coverage (the
approvals themselves). Both the defaults here and each insurer's own list are editable: the
rules differ between HMOs, and NHIS arrangements differ between states and schemes.
"""

from django.db import models


class PayerKind(models.TextChoices):
    HMO = "hmo", "HMO"
    NHIS = "nhis", "NHIS (NHIA)"


class ApprovalStep(models.TextChoices):
    ELIGIBILITY = "eligibility", "Eligibility check"
    REFERRAL = "referral", "Referral from the primary provider"
    CONSULTATION = "consultation", "Consultation"
    LABORATORY = "laboratory", "Laboratory test"
    IMAGING = "imaging", "Imaging scan"
    DRUGS = "drugs", "Drugs"
    ADMISSION = "admission", "Admission"


S = ApprovalStep

# Steps an insurer of each kind asks for by default. The tenant admin changes them per insurer.
DEFAULT_APPROVAL_STEPS = {
    PayerKind.HMO: [S.ELIGIBILITY, S.CONSULTATION, S.LABORATORY, S.IMAGING, S.DRUGS, S.ADMISSION],
    # NHIS: enrolment is checked, secondary care follows a referral from the enrollee's primary
    # provider, and the costlier steps still need their own approval.
    PayerKind.NHIS: [S.ELIGIBILITY, S.REFERRAL, S.IMAGING, S.ADMISSION],
}

# The share of a bill the payer pays, in basis points (10 000 = 100%), until changed.
DEFAULT_COVERAGE_BP = {PayerKind.HMO: 10_000, PayerKind.NHIS: 9_000}

# How long an approval stays valid when the payer gives no expiry, in hours.
DEFAULT_VALIDITY_HOURS = {
    S.ELIGIBILITY: 24 * 30,
    S.REFERRAL: 24 * 30,
    S.CONSULTATION: 24,
    S.LABORATORY: 24 * 3,
    S.IMAGING: 24 * 3,
    S.DRUGS: 24 * 3,
    S.ADMISSION: 24 * 14,
}

FULL_SHARE_BP = 10_000
