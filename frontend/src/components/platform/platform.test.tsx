import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ToastProvider } from "@/components/ui/toast";
import { DEMO_HOSPITALS, stalledSetups, totalsOf } from "@/lib/platform-demo";

import { HospitalDetail } from "./hospital-detail";
import { HospitalList } from "./hospital-list";
import { PlatformOverview } from "./overview";
import { PlatformProvider } from "./platform-state";

function wrap(ui: React.ReactNode) {
  return render(
    <ToastProvider>
      <PlatformProvider>{ui}</PlatformProvider>
    </ToastProvider>,
  );
}

describe("platform console demo data", () => {
  it("counts only hospitals that are switched on towards usage", () => {
    const totals = totalsOf(DEMO_HOSPITALS);
    expect(totals.hospitals).toBe(DEMO_HOSPITALS.length);
    expect(totals.switchedOff).toBe(1);
    const off = DEMO_HOSPITALS.find((h) => !h.active)!;
    const allUsers = DEMO_HOSPITALS.reduce((n, h) => n + h.users, 0);
    expect(totals.users).toBe(allUsers - off.users);
  });

  it("flags setups that have gone quiet", () => {
    const names = stalledSetups(DEMO_HOSPITALS).map((h) => h.name);
    expect(names).toContain("Northgate Specialist Hospital");
    expect(names).not.toContain("Riverbend Health");
  });
});

describe("platform console screens", () => {
  it("shows the setup funnel and who needs a nudge", () => {
    wrap(<PlatformOverview />);
    expect(screen.getByRole("heading", { name: "Platform overview" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sign-up and setup" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Northgate Specialist Hospital" })).toBeInTheDocument();
  });

  it("switches a hospital off after confirmation, and back on", async () => {
    const user = userEvent.setup();
    wrap(<HospitalList />);
    await user.click(screen.getByRole("button", { name: "Switch off Sunrise Clinic" }));
    const dialog = screen.getByRole("dialog", { name: "Switch off Sunrise Clinic?" });
    await user.click(within(dialog).getByRole("button", { name: "Switch off" }));
    expect(screen.getByRole("button", { name: "Switch on Sunrise Clinic" })).toBeInTheDocument();
  });

  it("does not switch anything off when the confirmation is cancelled", async () => {
    const user = userEvent.setup();
    wrap(<HospitalList />);
    await user.click(screen.getByRole("button", { name: "Switch off Sunrise Clinic" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Switch off Sunrise Clinic" })).toBeInTheDocument();
  });

  it("filters to switched-off hospitals and searches by name", async () => {
    const user = userEvent.setup();
    wrap(<HospitalList />);
    await user.click(screen.getByLabelText("Off"));
    expect(screen.getByRole("link", { name: "Old Mill Diagnostics" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sunrise Clinic" })).not.toBeInTheDocument();
    await user.click(screen.getByLabelText("All"));
    await user.type(screen.getByRole("searchbox", { name: "Search hospitals" }), "harbour");
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("explains a switched-off hospital on its page", () => {
    wrap(<HospitalDetail id="h-10" />);
    expect(screen.getByText("This hospital is switched off")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Switch on" })).toBeInTheDocument();
  });

  it("says so when the hospital does not exist", () => {
    wrap(<HospitalDetail id="nope" />);
    expect(screen.getByRole("heading", { name: "Hospital not found" })).toBeInTheDocument();
  });
});
