import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { api } from "@/lib/api";
import { MOCK_OTP } from "@/mocks/auth";
import { server } from "@/mocks/server";

import { StepUpDialog } from "./step-up-dialog";

const RESET = "*/api/accounts/users/:id/reset-authenticator/";
const stepUpRefusal = () =>
  HttpResponse.json(
    { error: { code: "step_up_required", message: "Confirm your code.", details: {} } },
    { status: 403 },
  );

/** What a screen does: one request, and it only sees the final answer. */
const resetAuthenticator = () =>
  api.POST("/api/accounts/users/{id}/reset-authenticator/", {
    params: { path: { id: "8a5e2f8c-0000-4000-8000-000000000010" } },
  });

describe("confirming a code before a risky action", () => {
  it("asks for the code, then repeats the request so the screen just sees it succeed", async () => {
    const calls: string[] = [];
    server.use(
      http.post(RESET, () => {
        calls.push("reset");
        return calls.length === 1 ? stepUpRefusal() : HttpResponse.json({ id: "x" });
      }),
    );
    render(<StepUpDialog />);

    const result = resetAuthenticator();
    expect(await screen.findByRole("dialog", { name: "Confirm it is you" })).toBeVisible();
    await userEvent.type(screen.getByLabelText("Authenticator code"), MOCK_OTP);
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));

    expect((await result).response.status).toBe(200);
    expect(calls).toHaveLength(2);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("explains a wrong code and keeps asking", async () => {
    server.use(http.post(RESET, () => stepUpRefusal()));
    render(<StepUpDialog />);
    void resetAuthenticator();

    await userEvent.type(await screen.findByLabelText("Authenticator code"), "000000");
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That code is not valid");
    expect(screen.getByRole("dialog")).toBeVisible();
  });

  it("leaves the refusal in place when the person cancels", async () => {
    server.use(http.post(RESET, () => stepUpRefusal()));
    render(<StepUpDialog />);
    const result = resetAuthenticator();

    await userEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    const { response } = await result;
    expect(response.status).toBe(403);
  });

  it("does nothing special when no dialog is on screen", async () => {
    server.use(http.post(RESET, () => stepUpRefusal()));
    const { response } = await resetAuthenticator();
    expect(response.status).toBe(403);
  });
});
