import { CheckCircle, EnvelopeSimple, Gear, PauseCircle, UserPlus } from "@phosphor-icons/react";

import type { Hospital, SetupStage } from "@/lib/platform-demo";
import type { StatusSpec } from "@/lib/status-map";

export const SETUP_STATUS: Record<SetupStage, StatusSpec> = {
  signed_up: { label: "Signed up", tone: "grey", icon: UserPlus },
  verified: { label: "Email verified", tone: "sky", icon: EnvelopeSimple },
  setting_up: { label: "Setting up", tone: "amber", icon: Gear },
  live: { label: "Live", tone: "green", icon: CheckCircle },
};

export const SWITCHED_OFF: StatusSpec = { label: "Switched off", tone: "pink", icon: PauseCircle };

/** A switched-off hospital shows that, whatever stage it reached. */
export function statusOf(hospital: Hospital): StatusSpec {
  return hospital.active ? SETUP_STATUS[hospital.stage] : SWITCHED_OFF;
}
