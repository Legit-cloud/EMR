import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it } from "vitest";

import { FAQS } from "./faq";
import { Landing } from "./landing";

// jsdom has no IntersectionObserver, which framer-motion uses to reveal sections on scroll.
beforeAll(() => {
  globalThis.IntersectionObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  } as unknown as typeof IntersectionObserver;
});

describe("Landing page", () => {
  it("leads with a call to open an account and a way to sign in", () => {
    render(<Landing />);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /open your hospital account/i })[0]).toHaveAttribute(
      "href",
      "/signup",
    );
    expect(screen.getAllByRole("link", { name: "Sign in" })[0]).toHaveAttribute("href", "/login");
  });

  it("says nothing about hosting", () => {
    const { container } = render(<Landing />);
    expect(container.textContent).not.toMatch(/hosting|your own servers|on-?premise/i);
  });

  it("shows the questions before the footer, one answer open at a time", async () => {
    const user = userEvent.setup();
    const { container } = render(<Landing />);
    const buttons = screen
      .getAllByRole("button", { expanded: false })
      .concat(screen.getAllByRole("button", { expanded: true }));
    expect(buttons.length).toBe(FAQS.length);
    const faq = container.querySelector("#faq")!;
    const footer = container.querySelector("footer")!;
    expect(faq.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const first = screen.getByRole("button", { name: FAQS[0].q });
    const second = screen.getByRole("button", { name: FAQS[1].q });
    expect(first).toHaveAttribute("aria-expanded", "true");
    await user.click(second);
    expect(second).toHaveAttribute("aria-expanded", "true");
    expect(first).toHaveAttribute("aria-expanded", "false");
  });

  it("links to the data protection statement from the footer and not the header", () => {
    const { container } = render(<Landing />);
    const link = (root: Element) => root.querySelector('a[href="/data-protection"]');
    expect(link(container.querySelector("header")!)).toBeNull();
    expect(link(container.querySelector("footer")!)).not.toBeNull();
  });

  it("explains HMO and NHIS cover, and switches between the two examples", async () => {
    const user = userEvent.setup();
    const { container } = render(<Landing />);
    const cover = container.querySelector("#cover")!;
    expect(cover).toBeTruthy();
    expect(cover.textContent).toMatch(/HMO/);
    expect(cover.textContent).toMatch(/NHIS/);
    expect(screen.getByRole("link", { name: "HMO and NHIS" })).toHaveAttribute("href", "/#cover");
    expect(cover.textContent).not.toMatch(/Referral/);
    await user.click(screen.getByRole("radio", { name: "NHIS patient" }));
    expect(cover.textContent).toMatch(/Referral/);
  });
});
