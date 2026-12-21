import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { resetAuthMocks } from "@/mocks/auth";

import PlatformLayout from "./layout";

const nav = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/platform",
  useRouter: () => ({ push: vi.fn(), replace: nav.replace }),
}));

function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PlatformLayout>
        <p>Console content</p>
      </PlatformLayout>
    </QueryClientProvider>,
  );
}

beforeEach(() => nav.replace.mockClear());

describe("platform console access (SEC-02)", () => {
  it("opens for the platform owner", async () => {
    resetAuthMocks("owner.platform");
    open();
    expect(await screen.findByText("Console content")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Hospitals" }).length).toBeGreaterThan(0);
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("sends hospital staff back to their own app and shows them nothing", async () => {
    resetAuthMocks("bisi.finance");
    open();
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/dashboard"));
    expect(screen.queryByText("Console content")).not.toBeInTheDocument();
  });

  it("sends someone who is signed out to sign in, then back here", async () => {
    resetAuthMocks(null);
    open();
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/login?next=%2Fplatform"));
    expect(screen.queryByText("Console content")).not.toBeInTheDocument();
  });
});
