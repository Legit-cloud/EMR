import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import InsurersPage from "@/app/(app)/billing/insurers/page";
import { ApprovalDialog } from "@/components/coverage/approval-dialog";
import { CoverageTab } from "@/components/coverage/coverage-tab";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ApiRequestError } from "@/lib/api";
import { approvalNeedFrom, raiseApprovalNeed } from "@/lib/approval-need";
import { coverProblem, EMPTY_COVER, shareText, toEnrolBody } from "@/lib/coverage";
import { createQueryClient } from "@/lib/query";
import { SessionContext } from "@/lib/session";
import { MOCK_USERS, resetAuthMocks } from "@/mocks/auth";
import { cover, coverPatient, resetCoverageMocks } from "@/mocks/coverage";
import { server } from "@/mocks/server";

vi.setConfig({ testTimeout: 90_000 });

const PATIENT = "p-1";

function refusal(step = "laboratory") {
  return new ApiRequestError(409, {
    code: "approval_required",
    message: "Laboratory test approval is needed from Synthetic HMO.",
    details: {
      step,
      step_label: "Laboratory test",
      patient: PATIENT,
      insurer: "Synthetic HMO",
      member_number: "HYG-1001",
    },
  });
}

function renderWith(who: string, children: React.ReactNode) {
  resetAuthMocks(who);
  const client = createQueryClient(vi.fn());
  client.setDefaultOptions({ queries: { retry: false, staleTime: 0 } });
  return render(
    <ToastProvider>
      <QueryClientProvider client={client}>
        <TooltipProvider>
          <SessionContext.Provider value={MOCK_USERS[who]}>{children}</SessionContext.Provider>
        </TooltipProvider>
      </QueryClientProvider>
    </ToastProvider>,
  );
}

beforeEach(resetCoverageMocks);

describe("cover rules", () => {
  it("needs an insurer and a member number only when the patient is covered", () => {
    expect(coverProblem(EMPTY_COVER)).toBeNull();
    const draft = { ...EMPTY_COVER, kind: "insurer" as const };
    expect(coverProblem(draft)).toBe("Choose the HMO or NHIS.");
    expect(coverProblem({ ...draft, insurer: "i-1" })).toBe("Enter the member or NHIS number.");
    expect(coverProblem({ ...draft, insurer: "i-1", member_number: "A1" })).toBeNull();
    expect(coverProblem({ ...draft, insurer: "i-1", member_number: "A1", relation: "child" })).toBe(
      "Name the principal member this person depends on.",
    );
  });

  it("builds the enrolment from the form and shows a share as a percent", () => {
    const body = toEnrolBody("p-9", {
      ...EMPTY_COVER,
      kind: "insurer",
      insurer: "i-1",
      member_number: " A1 ",
    });
    expect(body).toMatchObject({ patient: "p-9", insurer: "i-1", member_number: "A1" });
    expect(body.expires_on).toBeNull();
    expect(shareText(9_000)).toBe("90%");
    expect(shareText(10_000)).toBe("100%");
    expect(shareText(8_250)).toBe("82.5%");
  });

  it("reads what the payer still needs from an approval_required refusal only", () => {
    expect(approvalNeedFrom(refusal())).toMatchObject({
      step: "laboratory",
      insurer: "Synthetic HMO",
      patient: PATIENT,
    });
    const other = new ApiRequestError(409, { code: "conflict", message: "No", details: {} });
    expect(approvalNeedFrom(other)).toBeNull();
    expect(approvalNeedFrom(new Error("x"))).toBeNull();
    expect(raiseApprovalNeed(refusal())).toBe(false); // no dialog on screen to open
  });
});

describe("approval dialog", () => {
  async function opened(who: string) {
    renderWith(who, <ApprovalDialog />);
    act(() => {
      expect(raiseApprovalNeed(refusal())).toBe(true);
    });
    return screen.findByRole("dialog", { name: /Laboratory test: approval needed/ });
  }

  it("opens for any refused step and records the code the payer gave", async () => {
    const dialog = await opened("tunde.desk");
    expect(dialog).toHaveTextContent("Synthetic HMO has not approved this step yet.");
    expect(dialog).toHaveTextContent("HYG-1001");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save code" }));
    expect(await within(dialog).findByText("Enter the code the payer gave.")).toBeInTheDocument();

    await userEvent.type(within(dialog).getByLabelText("Approval code from the payer"), "LAB-77");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save code" }));
    await waitFor(() => expect(cover.recorded).toHaveLength(1));
    expect(cover.recorded[0]).toMatchObject({
      patient: PATIENT,
      step: "laboratory",
      code: "LAB-77",
    });
    expect(await screen.findByText("Approval recorded")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("offers the front desk only the code, not an emergency or an override", async () => {
    const dialog = await opened("tunde.desk");
    expect(within(dialog).queryByRole("radio", { name: "Emergency" })).not.toBeInTheDocument();
    expect(
      within(dialog).queryByRole("radio", { name: "Go ahead, patient pays" }),
    ).not.toBeInTheDocument();
  });

  it("lets a doctor start in an emergency, with a real reason", async () => {
    const dialog = await opened("ada.doctor");
    await userEvent.click(within(dialog).getByRole("radio", { name: "Emergency" }));
    expect(within(dialog).queryByRole("radio", { name: "Go ahead, patient pays" })).toBeNull();
    await userEvent.type(within(dialog).getByLabelText("Why it cannot wait"), "no");
    await userEvent.click(within(dialog).getByRole("button", { name: "Start now" }));
    expect(
      await within(dialog).findByText("Give the reason in a sentence (at least 10 characters)."),
    ).toBeInTheDocument();
    await userEvent.clear(within(dialog).getByLabelText("Why it cannot wait"));
    await userEvent.type(
      within(dialog).getByLabelText("Why it cannot wait"),
      "Septic, bloods needed now",
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Start now" }));
    await waitFor(() => expect(cover.recorded).toHaveLength(1));
    expect(cover.recorded[0]).toMatchObject({
      step: "laboratory",
      emergency_reason: "Septic, bloods needed now",
      code: "",
    });
  });

  it("lets a billing officer allow it at the patient's cost, and says so", async () => {
    const dialog = await opened("ngozi.billing");
    await userEvent.click(within(dialog).getByRole("radio", { name: "Go ahead, patient pays" }));
    expect(dialog).toHaveTextContent("billed to the patient alone");
    await userEvent.type(
      within(dialog).getByLabelText("Reason"),
      "Payer line was down all morning",
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Allow" }));
    await waitFor(() => expect(cover.recorded).toHaveLength(1));
    expect(cover.recorded[0]).toMatchObject({ override_reason: "Payer line was down all morning" });
  });

  it("notes that the payer has been asked without a code", async () => {
    const dialog = await opened("tunde.desk");
    await userEvent.click(within(dialog).getByRole("button", { name: "I have asked the payer" }));
    await waitFor(() => expect(cover.recorded).toHaveLength(1));
    expect(cover.recorded[0]).toMatchObject({ step: "laboratory", code: "" });
    expect(await screen.findByText("Noted that the payer has been asked")).toBeInTheDocument();
  });
});

describe("cover tab", () => {
  it("says a patient with no cover pays for themselves and lets the front desk add it", async () => {
    renderWith("tunde.desk", <CoverageTab patientId={PATIENT} />);
    expect(await screen.findByText(/Self-pay\. Nothing is held/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add HMO or NHIS cover" })).toBeInTheDocument();
  });

  it("does not offer a doctor the buttons to change cover", async () => {
    renderWith("ada.doctor", <CoverageTab patientId={PATIENT} />);
    await screen.findByText(/Self-pay\. Nothing is held/);
    expect(screen.queryByRole("button", { name: "Add HMO or NHIS cover" })).toBeNull();
  });

  it("shows the member's details and where each approval stands", async () => {
    coverPatient("verified");
    renderWith("tunde.desk", <CoverageTab patientId={PATIENT} />);
    expect(await screen.findByText("HYG-1001")).toBeInTheDocument();
    expect(screen.getByText("Verified")).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
    const steps = await screen.findByRole("heading", { name: "Approvals from the payer" });
    const card = steps.closest("section")!;
    expect(within(card).getByText("Eligibility check")).toBeInTheDocument();
    expect(within(card).getAllByText("Not yet approved").length).toBeGreaterThan(0);
  });

  it("opens the approval dialog from a step that is not approved yet", async () => {
    coverPatient("verified");
    renderWith(
      "tunde.desk",
      <>
        <CoverageTab patientId={PATIENT} />
        <ApprovalDialog />
      </>,
    );
    const buttons = await screen.findAllByRole("button", { name: "Record approval" });
    await userEvent.click(buttons[0]);
    expect(await screen.findByRole("dialog", { name: /approval needed/ })).toBeInTheDocument();
  });

  it("verifies a new membership with the payer's code, and can end the cover", async () => {
    coverPatient("pending");
    renderWith("tunde.desk", <CoverageTab patientId={PATIENT} />);
    await userEvent.click(await screen.findByRole("button", { name: "Verify with the payer" }));
    const dialog = await screen.findByRole("dialog", { name: "Verify with the payer" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Mark as verified" }));
    expect(
      await within(dialog).findByText("Enter the payer's eligibility code."),
    ).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText("Eligibility code"), "ELIG-1");
    await userEvent.click(within(dialog).getByRole("button", { name: "Mark as verified" }));
    expect(await screen.findByText("Cover verified")).toBeInTheDocument();
    expect(cover.membership?.status).toBe("verified");

    await userEvent.click(await screen.findByRole("button", { name: "End cover" }));
    const ending = await screen.findByRole("dialog", { name: "End cover" });
    await userEvent.click(within(ending).getByRole("button", { name: "End cover" }));
    expect(await within(ending).findByText("Say why the cover is ending.")).toBeInTheDocument();
    await userEvent.type(within(ending).getByLabelText("Reason"), "Employer stopped the plan");
    await userEvent.click(within(ending).getByRole("button", { name: "End cover" }));
    await waitFor(() => expect(cover.membership?.status).toBe("ended"));
  });
});

describe("insurer rules", () => {
  it("lets the admin choose which steps need the payer's code and what share it pays", async () => {
    const sent: unknown[] = [];
    server.use(
      http.patch("*/api/billing/insurers/:id/", async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json({});
      }),
    );
    renderWith("ngozi.billing", <InsurersPage />);
    const row = await screen.findByTestId("insurer");
    expect(row).toHaveTextContent("Synthetic HMO");
    expect(row).toHaveTextContent("HMO · pays 100%");

    await userEvent.click(within(row).getByRole("button", { name: "Rules for Synthetic HMO" }));
    const drugs = within(row).getByRole("checkbox", { name: "Drugs" });
    expect(drugs).toBeChecked();
    expect(within(row).getByRole("checkbox", { name: "Imaging scan" })).not.toBeChecked();
    await userEvent.click(drugs);
    await userEvent.click(within(row).getByRole("checkbox", { name: "Imaging scan" }));
    await userEvent.clear(within(row).getByLabelText(/Share the payer pays/));
    await userEvent.type(within(row).getByLabelText(/Share the payer pays/), "90");
    await userEvent.click(within(row).getByRole("button", { name: "Save rules" }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toEqual({
      default_coverage_bp: 9_000,
      approval_steps: ["eligibility", "consultation", "laboratory", "imaging"],
    });
  });

  it("refuses a share outside 0 to 100 before asking the server", async () => {
    renderWith("ngozi.billing", <InsurersPage />);
    const row = await screen.findByTestId("insurer");
    await userEvent.click(within(row).getByRole("button", { name: "Rules for Synthetic HMO" }));
    await userEvent.clear(within(row).getByLabelText(/Share the payer pays/));
    await userEvent.type(within(row).getByLabelText(/Share the payer pays/), "120");
    await userEvent.click(within(row).getByRole("button", { name: "Save rules" }));
    expect(await within(row).findByText("Enter a share between 0 and 100.")).toBeInTheDocument();
  });
});
