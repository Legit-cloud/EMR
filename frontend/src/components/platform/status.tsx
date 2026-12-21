import { CheckCircle, EnvelopeSimple, Gear, PauseCircle } from "@phosphor-icons/react";

import type { Hospital } from "@/lib/platform";
import type { StatusSpec } from "@/lib/status-map";

export const STAGE_STATUS: Record<Hospital["stage"], StatusSpec> = {
  not_started: { label: "Not signed in yet", tone: "grey", icon: EnvelopeSimple },
  setting_up: { label: "Setting up", tone: "amber", icon: Gear },
  live: { label: "Live", tone: "green", icon: CheckCircle },
};

export const SWITCHED_OFF: StatusSpec = { label: "Switched off", tone: "pink", icon: PauseCircle };

/** A switched-off hospital shows that, whatever stage it reached. */
export function statusOf(hospital: Pick<Hospital, "is_active" | "stage">): StatusSpec {
  return hospital.is_active ? STAGE_STATUS[hospital.stage] : SWITCHED_OFF;
}
