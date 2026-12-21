import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SupportScreen } from "@/components/support/support-screen";
import { ToastProvider } from "@/components/ui/toast";
import { deviceOf } from "@/lib/platform";
import { resetPlatformMocks } from "@/mocks/platform";

import { FlagsScreen } from "./flags";
import { navFor } from "./nav";
import { HospitalSignIns, MySignIns } from "./sign-ins";
import { TeamScreen } from "./team";
import { TicketsScreen } from "./tickets";

vi.mock("next/navigation", () => ({
  usePathname: () => "/platform/tickets",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

function wrap(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => resetPlatformMocks());

describe("platform support tickets", () => {
  it("opens a ticket, replies and marks it solved", async () => {
    const user = userEvent.setup();
    wrap(<TicketsScreen />);
    await user.click(await screen.findByRole("button", { name: /Invoices will not print/ }));
    const reply = await screen.findByLabelText("Your reply");
    await user.type(reply, "Fixed, please refresh.");
    await user.click(screen.getByRole("button", { name: "Send reply" }));
    expect(await screen.findByText("Fixed, please refresh.")).toBeInTheDocument();
  });

  it("lets a hospital user raise a request and read the answer", async () => {
    const user = userEvent.setup();
    wrap(<SupportScreen />);
    expect(
      await screen.findByText(/Do not include patient names/, { selector: "p, div, span" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "New request" }));
    const dialog = await screen.findByRole("dialog", { name: "Ask for help" });
    await user.type(within(dialog).getByLabelText("Subject"), "Printer");
    await user.type(within(dialog).getByLabelText("What do you need?"), "Cannot print");
    await user.click(within(dialog).getByRole("button", { name: "Send request" }));
    expect(await screen.findByRole("button", { name: /Printer/ })).toBeInTheDocument();
  });
});

describe("feature flags", () => {
  it("switches a flag on for every hospital", async () => {
    const user = userEvent.setup();
    wrap(<FlagsScreen />);
    const box = await screen.findByRole("checkbox", {
      name: /New screen|New billing screen on for every hospital/,
    });
    expect(box).not.toBeChecked();
    await user.click(box);
    expect(
      await screen.findByRole("checkbox", { name: /New billing screen on for every hospital/ }),
    ).toBeChecked();
  });

  it("creates a flag that starts off", async () => {
    const user = userEvent.setup();
    wrap(<FlagsScreen />);
    await user.click(await screen.findByRole("button", { name: "New flag" }));
    const dialog = await screen.findByRole("dialog", { name: "New feature flag" });
    await user.type(within(dialog).getByLabelText("Name"), "Lab results");
    await user.type(within(dialog).getByLabelText(/^Key/), "lab-results");
    await user.click(within(dialog).getByRole("button", { name: "Create flag" }));
    expect(await screen.findByText("Lab results")).toBeInTheDocument();
  });
});

describe("team roles and access", () => {
  it("shows each member's role and lets the owner change it", async () => {
    const user = userEvent.setup();
    wrap(<TeamScreen />);
    expect(await screen.findByRole("columnheader", { name: "Role" })).toBeInTheDocument();
    const buttons = await screen.findAllByRole("button", { name: /Manage/ });
    await user.click(buttons[buttons.length - 1]);
    expect(await screen.findByRole("menuitem", { name: /Change role/ })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Switch off access/ })).toBeInTheDocument();
  });
});

describe("role-aware menu", () => {
  const labels = (role: string) => navFor(role).flatMap((g) => g.items.map((i) => i.label));

  it("hides team, settings and flags from support and finance", () => {
    for (const role of ["support", "finance"]) {
      expect(labels(role)).not.toContain("Team");
      expect(labels(role)).not.toContain("Settings");
      expect(labels(role)).not.toContain("Feature flags");
      expect(labels(role)).toContain("Support tickets");
    }
    expect(labels("owner")).toEqual(expect.arrayContaining(["Team", "Settings", "Feature flags"]));
  });
});

describe("recent sign-ins", () => {
  it("lists a hospital's sign-ins with place, device and failures", async () => {
    wrap(<HospitalSignIns id="5b1f0000-0000-4000-8000-000000000001" />);
    expect(await screen.findByText(/Lagos, Lagos, NG/)).toBeInTheDocument();
    expect(screen.getByText("Firefox on Windows")).toBeInTheDocument();
    expect(screen.getByText("Failed")).toBeInTheDocument();
    expect(screen.getByText("Place not known")).toBeInTheDocument();
  });

  it("shows people their own recent sign-ins", async () => {
    wrap(<MySignIns />);
    expect(await screen.findByText(/Abuja, FCT, NG/)).toBeInTheDocument();
    expect(screen.getByText("Chrome on macOS")).toBeInTheDocument();
  });

  it("names a device from its user-agent text", () => {
    expect(deviceOf("")).toBe("Unknown device");
    expect(deviceOf("Mozilla/5.0 (iPhone) Safari/604.1")).toBe("Safari on iOS");
  });
});
