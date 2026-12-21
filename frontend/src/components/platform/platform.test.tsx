import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/ui/toast";
import { ago, hospitalsCsv, moneyLines } from "@/lib/platform";
import { resetPlatformMocks } from "@/mocks/platform";
import { server } from "@/mocks/server";

import { ActivityScreen } from "./activity";
import { AnnouncementsScreen } from "./announcements";
import { HospitalDetail } from "./hospital-detail";
import { HospitalList } from "./hospital-list";
import { PlatformNotices } from "./notice-banner";
import { PlatformOverview } from "./overview";
import { PlansScreen } from "./plans";
import { RegionsScreen } from "./regions";
import { SettingsScreen } from "./settings";
import { PlatformShell } from "./shell";
import { SystemHealthScreen } from "./system-health";
import { TeamScreen } from "./team";

function wrap(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

const nav = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/platform/hospitals",
  useRouter: () => ({ push: nav.push, replace: vi.fn() }),
}));

const SUNRISE = "5b1f0000-0000-4000-8000-000000000001";
const OLD_MILL = "5b1f0000-0000-4000-8000-000000000011";
const TABLE_BAY = "5b1f0000-0000-4000-8000-000000000010";

beforeEach(() => resetPlatformMocks());

describe("platform console", () => {
  it("shows revenue per currency, growth, risk, regions and sign-ups", async () => {
    wrap(<PlatformOverview />);
    expect(await screen.findByRole("heading", { name: "Overview" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Hospital growth" })).toBeInTheDocument();
    expect(screen.getByText("Awaiting email code")).toBeInTheDocument();
    // Two currencies stay on separate lines: never summed.
    expect(screen.getAllByText(/^₦/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/GHS /).length).toBeGreaterThan(0);
    const risk = screen.getByRole("region", { name: "At risk" });
    expect(within(risk).getByRole("link", { name: "Cedar Family Practice" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Northgate Specialist Hospital" })).toBeInTheDocument();
    expect(screen.getByText("Unity Maternity Home")).toBeInTheDocument();
    expect(screen.getByText("Expired")).toBeInTheDocument();
  });

  it("will not switch a hospital off without a reason, then switches it off with one", async () => {
    const user = userEvent.setup();
    wrap(<HospitalList />);
    await user.click(await screen.findByRole("button", { name: "Actions for Sunrise Clinic" }));
    await user.click(await screen.findByRole("menuitem", { name: "Switch off" }));
    const dialog = screen.getByRole("dialog", { name: "Switch off Sunrise Clinic?" });
    await user.click(within(dialog).getByRole("button", { name: "Switch off" }));
    expect(await within(dialog).findByText(/say why/i)).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText("Reason"), "Unpaid for ninety days");
    await user.click(within(dialog).getByRole("button", { name: "Switch off" }));
    await user.click(await screen.findByRole("button", { name: "Actions for Sunrise Clinic" }));
    expect(await screen.findByRole("menuitem", { name: "Switch on" })).toBeInTheDocument();
  });

  it("keeps a hospital on when the confirmation is cancelled", async () => {
    const user = userEvent.setup();
    wrap(<HospitalList />);
    await user.click(await screen.findByRole("button", { name: "Actions for Sunrise Clinic" }));
    await user.click(await screen.findByRole("menuitem", { name: "Switch off" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("filters to switched-off hospitals and searches by name", async () => {
    const user = userEvent.setup();
    wrap(<HospitalList />);
    await screen.findByRole("link", { name: "Sunrise Clinic" });
    await user.click(screen.getByLabelText("Off"));
    expect(await screen.findByRole("link", { name: "Old Mill Diagnostics" })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: "Sunrise Clinic" })).not.toBeInTheDocument(),
    );
    await user.click(screen.getByLabelText("All"));
    await user.type(screen.getByRole("searchbox", { name: "Search hospitals" }), "harbour");
    await waitFor(() => expect(screen.getAllByRole("link")).toHaveLength(1));
    expect(screen.getByRole("link", { name: "Harbour Medical Centre" })).toBeInTheDocument();
  });

  it("adds a hospital by hand and says an invitation was sent", async () => {
    const user = userEvent.setup();
    wrap(<HospitalList />);
    await user.click(await screen.findByRole("button", { name: "Add hospital" }));
    const dialog = screen.getByRole("dialog", { name: "Add a hospital" });
    await user.type(within(dialog).getByLabelText("Hospital name"), "Palm Grove Clinic");
    await user.type(within(dialog).getByLabelText("Administrator's first name"), "Osas");
    await user.type(within(dialog).getByLabelText("Administrator's last name"), "Igbinedion");
    await user.type(
      within(dialog).getByLabelText("Administrator's email"),
      "osas@palmgrove.example.test",
    );
    await user.click(within(dialog).getByRole("button", { name: "Add hospital" }));
    expect(await screen.findByText(/invitation was emailed/i)).toBeInTheDocument();
    expect(nav.push).toHaveBeenCalledWith(expect.stringMatching(/^\/platform\/hospitals\//));
  });

  it("shows a refusal from the server instead of pretending it worked", async () => {
    server.use(
      http.post("*/api/platform/hospitals/", () =>
        HttpResponse.json(
          {
            error: {
              code: "platform_error",
              message: "That email address already belongs to another account.",
              details: {},
            },
          },
          { status: 400 },
        ),
      ),
    );
    const user = userEvent.setup();
    wrap(<HospitalList />);
    await user.click(await screen.findByRole("button", { name: "Add hospital" }));
    const dialog = screen.getByRole("dialog", { name: "Add a hospital" });
    await user.type(within(dialog).getByLabelText("Hospital name"), "Another");
    await user.click(within(dialog).getByRole("button", { name: "Add hospital" }));
    expect(
      await within(dialog).findByText(/already belongs to another account/),
    ).toBeInTheDocument();
  });

  it("explains a switched-off hospital on its page", async () => {
    wrap(<HospitalDetail id={OLD_MILL} />);
    expect(await screen.findByText("This hospital is switched off")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Switch on" })).toBeInTheDocument();
  });

  it("offers to resend the invitation only to an administrator who has not signed in", async () => {
    const user = userEvent.setup();
    wrap(<HospitalDetail id={TABLE_BAY} />);
    expect(await screen.findByText("Has not signed in yet")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Resend invitation to/ }));
    expect(await screen.findByText("Invitation sent")).toBeInTheDocument();

    wrap(<HospitalDetail id={SUNRISE} />);
    await screen.findAllByText("Sunrise Clinic");
    expect(screen.getAllByRole("button", { name: /Resend invitation/ })).toHaveLength(1);
  });

  it("keeps internal notes and lists what was done on the activity page", async () => {
    const user = userEvent.setup();
    wrap(<HospitalDetail id={SUNRISE} />);
    await user.click(await screen.findByRole("tab", { name: "Notes" }));
    await user.type(screen.getByLabelText("Add a note"), "Asked for a bed module demo");
    await user.click(screen.getByRole("button", { name: "Save note" }));
    expect(await screen.findByText("Asked for a bed module demo")).toBeInTheDocument();

    wrap(<ActivityScreen />);
    expect(await screen.findByText(/added a note on/)).toBeInTheDocument();
  });

  it("says so when the hospital does not exist", async () => {
    wrap(<HospitalDetail id="00000000-0000-4000-8000-000000000000" />);
    expect(await screen.findByRole("heading", { name: "Hospital not found" })).toBeInTheDocument();
  });
});

describe("platform helpers", () => {
  it("says how long ago something happened", () => {
    const now = Date.parse("2026-12-21T12:00:00Z");
    expect(ago("2026-12-21T01:00:00Z", now)).toBe("today");
    expect(ago("2026-12-20T01:00:00Z", now)).toBe("yesterday");
    expect(ago("2026-12-11T12:00:00Z", now)).toBe("10 days ago");
    expect(ago(null, now)).toBe("never");
  });

  it("writes a spreadsheet-safe CSV", () => {
    const csv = hospitalsCsv([
      {
        id: "1",
        name: 'St "Mary" Clinic',
        slug: "s",
        city: "Lagos, NG",
        facility_type: "",
        is_active: false,
        stage: "live",
        created_at: "2026-12-01T00:00:00Z",
        last_active: null,
        staff: 3,
        patients: 4,
        appointments_30d: 5,
        departments: 1,
        modules: [],
        country: "NG",
        country_name: "Nigeria",
        timezone: "Africa/Lagos",
        currency: "NGN",
        plan_name: "Clinic",
        subscription_status: "cancelled",
        renews_on: null,
        health: 0,
        health_label: "off",
      },
    ]);
    const [head, row] = csv.split("\n");
    expect(head).toContain('"Hospital"');
    expect(row).toContain('"St ""Mary"" Clinic"');
    expect(row).toContain('"Lagos, NG"');
    expect(row).toContain('"switched off"');
  });
});

describe("global platform screens", () => {
  it("lists the countries with their own currency", async () => {
    wrap(<RegionsScreen />);
    expect(await screen.findByText("Ghana")).toBeInTheDocument();
    expect(screen.getByText("Africa/Nairobi")).toBeInTheDocument();
  });

  it("sets a plan's price in whole units and stores minor units", async () => {
    const user = userEvent.setup();
    wrap(<PlansScreen />);
    expect(await screen.findByText("Hospital (Ghana)")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "New plan" }));
    const dialog = screen.getByRole("dialog", { name: "New plan" });
    await user.type(within(dialog).getByLabelText("Name"), "Teaching");
    await user.type(within(dialog).getByLabelText("Code"), "teaching");
    await user.clear(within(dialog).getByLabelText("Currency"));
    await user.type(within(dialog).getByLabelText("Currency"), "NGN");
    await user.type(within(dialog).getByLabelText("Price a month"), "250000.50");
    await user.click(within(dialog).getByRole("button", { name: "Create plan" }));
    expect(await screen.findByText("₦250,000.50")).toBeInTheDocument();
  });

  it("refuses a price that is not a number", async () => {
    const user = userEvent.setup();
    wrap(<PlansScreen />);
    await user.click(await screen.findByRole("button", { name: "New plan" }));
    const dialog = screen.getByRole("dialog", { name: "New plan" });
    await user.type(within(dialog).getByLabelText("Price a month"), "lots");
    await user.click(within(dialog).getByRole("button", { name: "Create plan" }));
    expect(await within(dialog).findByText(/Enter the monthly price/)).toBeInTheDocument();
  });

  it("publishes an announcement with a preview, then ends it", async () => {
    const user = userEvent.setup();
    wrap(<AnnouncementsScreen />);
    expect(await screen.findByText("Planned maintenance on Sunday")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Title"), "New billing screen");
    await user.type(screen.getByLabelText("Message"), "Invoices now show payer splits.");
    expect(screen.getAllByText("New billing screen").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Publish" }));
    expect(await screen.findByText("Announcement published")).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "End New billing screen" }));
    expect(await screen.findByText("Announcement ended")).toBeInTheDocument();
  });

  it("shows each system check and flags the one that is degraded", async () => {
    wrap(<SystemHealthScreen />);
    expect(await screen.findByText("Something is degraded")).toBeInTheDocument();
    expect(screen.getByText("Database")).toBeInTheDocument();
    expect(screen.getByText(/Degraded/)).toBeInTheDocument();
  });

  it("shows who has no authenticator yet", async () => {
    wrap(<TeamScreen />);
    expect(await screen.findByText("owner@example.test")).toBeInTheDocument();
    expect(screen.getByText("Not set up")).toBeInTheDocument();
  });

  it("writes money per currency and never adds them", () => {
    expect(
      moneyLines([
        { currency: "NGN", minor: 5_000_000 },
        { currency: "GHS", minor: 90_000 },
      ]),
    ).toBe("₦50,000.00 and GHS 900.00");
  });
});

describe("hospital notices", () => {
  it("shows a live notice to staff and lets them dismiss it", async () => {
    const user = userEvent.setup();
    wrap(<PlatformNotices enabled />);
    expect(await screen.findByText("Planned maintenance on Sunday")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Dismiss Planned/ }));
    expect(screen.queryByText("Planned maintenance on Sunday")).not.toBeInTheDocument();
  });
});

describe("platform settings and password", () => {
  it("saves settings and refuses a trial that is too long", async () => {
    const user = userEvent.setup();
    wrap(<SettingsScreen />);
    const days = await screen.findByLabelText(/Trial length/);
    await user.clear(days);
    await user.type(days, "400");
    await user.click(screen.getByRole("button", { name: "Save settings" }));
    expect(await screen.findByText(/0 to 90 whole days/)).toBeInTheDocument();
    await user.clear(days);
    await user.type(days, "30");
    await user.click(screen.getByRole("button", { name: "Save settings" }));
    expect(await screen.findByText("Settings saved")).toBeInTheDocument();
  });

  async function fill(user: ReturnType<typeof userEvent.setup>, v: Record<string, string>) {
    await user.click(await screen.findByRole("tab", { name: "Password and security" }));
    await user.type(await screen.findByLabelText("Current password"), v.current);
    await user.type(screen.getByLabelText("New password"), v.next);
    await user.type(screen.getByLabelText("Repeat the new password"), v.again);
    await user.type(screen.getByLabelText("Authenticator code"), v.code);
    await user.click(screen.getByRole("button", { name: "Change password" }));
  }
  const GOOD = "a-new-synthetic-pass-7";

  it("will not change the password without a good authenticator code", async () => {
    const user = userEvent.setup();
    wrap(<SettingsScreen />);
    await fill(user, { current: "synthetic-password-1", next: GOOD, again: GOOD, code: "000000" });
    expect(await screen.findByText(/That code is not valid/)).toBeInTheDocument();
    expect(screen.queryByText("Password changed")).not.toBeInTheDocument();
  });

  it("checks the repeat locally, then changes the password with the code", async () => {
    const user = userEvent.setup();
    wrap(<SettingsScreen />);
    await fill(user, {
      current: "synthetic-password-1",
      next: GOOD,
      again: "different",
      code: "123456",
    });
    expect(await screen.findByText(/do not match/)).toBeInTheDocument();
    await user.clear(screen.getByLabelText("Repeat the new password"));
    await user.type(screen.getByLabelText("Repeat the new password"), GOOD);
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("Password changed")).toBeInTheDocument();
  });

  it("says when the current password is wrong", async () => {
    const user = userEvent.setup();
    wrap(<SettingsScreen />);
    await fill(user, { current: "nope", next: GOOD, again: GOOD, code: "123456" });
    expect(await screen.findByText("Your current password is not right.")).toBeInTheDocument();
  });
});

describe("team invitations and the sidebar", () => {
  it("invites a team member and lists them as not yet signed in", async () => {
    const user = userEvent.setup();
    wrap(<TeamScreen />);
    await user.click(await screen.findByRole("button", { name: "Invite team member" }));
    const dialog = screen.getByRole("dialog", { name: "Invite a team member" });
    await user.type(within(dialog).getByLabelText("First name"), "Ife");
    await user.type(within(dialog).getByLabelText("Last name"), "Bello");
    await user.type(within(dialog).getByLabelText("Work email"), "ife@example.test");
    await user.click(within(dialog).getByRole("button", { name: "Send invitation" }));
    expect(await screen.findByText("Ife Bello invited")).toBeInTheDocument();
    expect(await screen.findByText("ife@example.test")).toBeInTheDocument();
  });

  it("refuses an email that is already on the team", async () => {
    const user = userEvent.setup();
    wrap(<TeamScreen />);
    await user.click(await screen.findByRole("button", { name: "Invite team member" }));
    const dialog = screen.getByRole("dialog", { name: "Invite a team member" });
    await user.type(within(dialog).getByLabelText("First name"), "A");
    await user.type(within(dialog).getByLabelText("Last name"), "B");
    await user.type(within(dialog).getByLabelText("Work email"), "owner@example.test");
    await user.click(within(dialog).getByRole("button", { name: "Send invitation" }));
    expect(
      await within(dialog).findByText(/already belongs to another account/),
    ).toBeInTheDocument();
  });

  it("resends an invitation only to someone who has not signed in", async () => {
    const user = userEvent.setup();
    wrap(<TeamScreen />);
    await screen.findByText("New Engineer");
    expect(screen.getAllByRole("button", { name: /Resend invitation to/ })).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: /Resend invitation to New Engineer/ }));
    expect(await screen.findByText("Invitation sent")).toBeInTheDocument();
  });

  it("also has the team in settings", async () => {
    const user = userEvent.setup();
    wrap(<SettingsScreen />);
    await user.click(await screen.findByRole("tab", { name: "Team" }));
    expect(await screen.findByRole("button", { name: "Invite team member" })).toBeInTheDocument();
  });

  it("collapses the sidebar to icons and remembers it", async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    wrap(
      <PlatformShell name="Platform Owner" onSignOut={() => {}}>
        <p>Page</p>
      </PlatformShell>,
    );
    expect(screen.getAllByText("Hospitals").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Collapse the sidebar" }));
    expect(screen.getByRole("button", { name: "Expand the sidebar" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Hospitals" })).toBeInTheDocument();
    expect(screen.queryByText("Platform console")).not.toBeInTheDocument();
    expect(window.localStorage.getItem("platform-sidebar")).toBe("collapsed");
  });
});
