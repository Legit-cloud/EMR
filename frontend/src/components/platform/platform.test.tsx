import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/ui/toast";
import { ago, hospitalsCsv } from "@/lib/platform";
import { resetPlatformMocks } from "@/mocks/platform";
import { server } from "@/mocks/server";

import { ActivityScreen } from "./activity";
import { HospitalDetail } from "./hospital-detail";
import { HospitalList } from "./hospital-list";
import { PlatformOverview } from "./overview";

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
const OLD_MILL = "5b1f0000-0000-4000-8000-000000000007";
const RIVERBEND = "5b1f0000-0000-4000-8000-000000000006";

beforeEach(() => resetPlatformMocks());

describe("platform console", () => {
  it("shows the totals, the setup funnel and who needs a nudge", async () => {
    wrap(<PlatformOverview />);
    expect(await screen.findByRole("heading", { name: "Platform overview" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sign-up and setup" })).toBeInTheDocument();
    expect(screen.getByText("Awaiting email code")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Northgate Specialist Hospital" })).toBeInTheDocument();
    expect(screen.getByText("Unity Maternity Home")).toBeInTheDocument();
    expect(screen.getByText("Code expired")).toBeInTheDocument();
  });

  it("will not switch a hospital off without a reason, then switches it off with one", async () => {
    const user = userEvent.setup();
    wrap(<HospitalList />);
    await user.click(await screen.findByRole("button", { name: "Switch off Sunrise Clinic" }));
    const dialog = screen.getByRole("dialog", { name: "Switch off Sunrise Clinic?" });
    await user.click(within(dialog).getByRole("button", { name: "Switch off" }));
    expect(await within(dialog).findByText(/say why/i)).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText("Reason"), "Unpaid for ninety days");
    await user.click(within(dialog).getByRole("button", { name: "Switch off" }));
    expect(
      await screen.findByRole("button", { name: "Switch on Sunrise Clinic" }),
    ).toBeInTheDocument();
  });

  it("keeps a hospital on when the confirmation is cancelled", async () => {
    const user = userEvent.setup();
    wrap(<HospitalList />);
    await user.click(await screen.findByRole("button", { name: "Switch off Sunrise Clinic" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Switch off Sunrise Clinic" })).toBeInTheDocument();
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
    wrap(<HospitalDetail id={RIVERBEND} />);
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
      },
    ]);
    const [head, row] = csv.split("\n");
    expect(head).toContain('"Hospital"');
    expect(row).toContain('"St ""Mary"" Clinic"');
    expect(row).toContain('"Lagos, NG"');
    expect(row).toContain('"switched off"');
  });
});
