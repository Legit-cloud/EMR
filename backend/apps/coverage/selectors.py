"""Read-only queries that other modules and the API use."""

from django.db.models import Q
from django.utils import timezone

from apps.billing import selectors as billing
from apps.core.payers import ApprovalStep

from .models import Approval, ApprovalStatus, ApprovalUse, Membership, MembershipStatus


def open_membership(patient_id) -> Membership | None:
    """The patient's membership that has not ended (it may still be unverified or suspended)."""
    return (
        Membership.objects.filter(patient_id=patient_id)
        .exclude(status=MembershipStatus.ENDED)
        .select_related("insurer")
        .first()
    )


def usable_membership(patient_id, today=None) -> Membership | None:
    """The membership that pays for care today: open, not suspended, and within its dates."""
    today = today or timezone.localdate()
    membership = open_membership(patient_id)
    if membership is None or membership.status == MembershipStatus.SUSPENDED:
        return None
    if membership.effective_from and membership.effective_from > today:
        return None
    if membership.expires_on and membership.expires_on < today:
        return None
    if not membership.insurer.is_active:
        return None
    return membership


def share_bp(membership: Membership) -> int:
    if membership.coverage_bp_override is not None:
        return membership.coverage_bp_override
    return membership.insurer.default_coverage_bp


def billing_terms(patient_id) -> dict | None:
    """The payer and share to start a covered patient's invoice with, or None for self-pay."""
    membership = usable_membership(patient_id)
    if membership is None:
        return None
    return {"insurer_id": membership.insurer_id, "coverage_bp": share_bp(membership)}


def is_self_pay(source: str, source_id) -> bool:
    """Whether a charge belongs to the patient alone because a supervisor overrode the payer."""
    return ApprovalUse.objects.filter(
        subject_type=source,
        subject_id=str(source_id),
        approval__status=ApprovalStatus.OVERRIDDEN,
    ).exists()


def valid_approval(patient_id, step: str, now=None) -> Approval | None:
    """The newest approved, unexpired approval of a step, or an emergency one awaiting its code."""
    now = now or timezone.now()
    live = Approval.objects.filter(patient_id=patient_id, step=step).filter(
        Q(valid_until__isnull=True) | Q(valid_until__gte=now)
    )
    # A real approval wins over a supervisor's override of the same step.
    return (
        live.filter(status__in=[ApprovalStatus.APPROVED, ApprovalStatus.EMERGENCY])
        .order_by("-created_at")
        .first()
        or live.filter(status=ApprovalStatus.OVERRIDDEN).order_by("-created_at").first()
    )


def approvals_for(patient_id, *, step: str | None = None, status: str | None = None):
    queryset = Approval.objects.filter(patient_id=patient_id)
    if step:
        queryset = queryset.filter(step=step)
    if status:
        queryset = queryset.filter(status=status)
    return queryset


def codes_for_claim(patient_id) -> list[dict]:
    """The payer's approval codes on the patient's file, for a claim to quote."""
    rows = (
        Approval.objects.filter(patient_id=patient_id, status=ApprovalStatus.APPROVED)
        .exclude(code="")
        .order_by("created_at")
        .values("step", "code", "decided_at")
    )
    return list(rows)


def required_steps(membership: Membership) -> list[str]:
    terms = billing.insurer_terms(membership.insurer_id) or {}
    return [s for s in terms.get("approval_steps", []) if s in ApprovalStep.values]


def step_states(patient_id, membership: Membership, now=None) -> list[dict]:
    """For each step the payer wants approved: where it stands for this patient right now."""
    now = now or timezone.now()
    states = []
    for step in required_steps(membership):
        if step == ApprovalStep.ELIGIBILITY and membership.status == MembershipStatus.VERIFIED:
            approval = valid_approval(patient_id, step, now)
            states.append(_state(step, "approved", approval))
            continue
        approval = valid_approval(patient_id, step, now)
        if approval is not None:
            states.append(_state(step, approval.status, approval))
            continue
        pending = approvals_for(patient_id, step=step, status=ApprovalStatus.PENDING).first()
        states.append(_state(step, "pending" if pending else "missing", pending))
    return states


def _state(step: str, state: str, approval: Approval | None) -> dict:
    return {
        "step": step,
        "label": ApprovalStep(step).label,
        "state": state,
        "code": approval.code if approval else "",
        "valid_until": approval.valid_until if approval else None,
        "approval": approval.pk if approval else None,
    }
