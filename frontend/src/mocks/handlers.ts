import type { HttpHandler } from "msw";

import { accountingHandlers } from "./accounting";
import { appointmentHandlers } from "./appointments";
import { authHandlers } from "./auth";
import { billingHandlers } from "./billing";
import { chartHandlers } from "./chart";
import { claimHandlers } from "./claims";
import { coverageHandlers } from "./coverage";
import { dashboardHandlers } from "./dashboard";
import { dataRequestHandlers } from "./data-requests";
import { diagnosticsHandlers } from "./diagnostics";
import { inpatientHandlers } from "./inpatient";
import { inventoryHandlers } from "./inventory";
import { leaveHandlers } from "./leave";
import { messageHandlers } from "./messages";
import { onboardingHandlers } from "./onboarding";
import { patientHandlers } from "./patients";
import { peopleHandlers } from "./people";
import { pharmacyHandlers } from "./pharmacy";
import { platformHandlers } from "./platform";
import { portalHandlers } from "./portal";
import { staffHandlers } from "./staff";
import { stockHandlers } from "./stock";
import { termHandlers } from "./terms";

/**
 * Mock API handlers, shaped like the OpenAPI schema (src/lib/schema.d.ts).
 *
 * Release 1 screens use the real API. Handlers here serve unit tests and let sign-in run
 * without a backend. Screens whose backend is planned (inpatient) are built against a mock
 * that states the contract; their pages say so when the API answers 404 (docs/adr/0020).
 */
export const handlers: HttpHandler[] = [
  ...accountingHandlers,
  ...appointmentHandlers,
  ...authHandlers,
  ...billingHandlers,
  ...claimHandlers,
  ...chartHandlers,
  ...coverageHandlers,
  ...dashboardHandlers,
  ...dataRequestHandlers,
  ...diagnosticsHandlers,
  ...inpatientHandlers,
  ...inventoryHandlers,
  ...leaveHandlers,
  ...messageHandlers,
  ...onboardingHandlers,
  ...peopleHandlers,
  ...patientHandlers,
  ...portalHandlers,
  ...pharmacyHandlers,
  ...platformHandlers,
  ...staffHandlers,
  ...stockHandlers,
  ...termHandlers,
];
