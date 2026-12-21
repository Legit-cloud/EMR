import { render, screen, within } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";

import { DataProtectionPage } from "./data-protection-page";
import { SECTIONS } from "./legal-content";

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

describe("Data protection statement", () => {
  it("numbers every section and links the contents list to it", () => {
    const { container } = render(<DataProtectionPage />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const toc = screen.getByRole("navigation", { name: "Contents" });
    const links = within(toc).getAllByRole("link");
    expect(links).toHaveLength(SECTIONS.length);
    for (const link of links) {
      const id = link.getAttribute("href")!.slice(1);
      expect(container.querySelector(`#${id}`), id).not.toBeNull();
    }
  });

  it("resolves every cross-reference to a real section number", () => {
    const { container } = render(<DataProtectionPage />);
    expect(container.textContent).not.toMatch(/\[\[|\]\]/);
    expect(container.textContent).not.toMatch(/section\s*[.,;]/);
  });

  it("covers the rights, lawful bases and the regulator", () => {
    render(<DataProtectionPage />);
    expect(screen.getByRole("table", { name: /rights of data subjects/i })).toBeInTheDocument();
    expect(screen.getByRole("table", { name: /lawful basis/i })).toBeInTheDocument();
    expect(screen.getAllByText(/Nigeria Data Protection Commission/).length).toBeGreaterThan(0);
  });

  it("sets list markers as plain letters, so (c) is never drawn as a copyright sign", () => {
    const { container } = render(<DataProtectionPage />);
    expect(container.textContent).toContain("(c)");
    expect(container.textContent).not.toContain("\u00a9 payment");
  });

  it("stays in legal language: no technical or hosting detail", () => {
    const { container } = render(<DataProtectionPage />);
    expect(container.textContent).not.toMatch(
      /server|database|encrypt|hash|TLS|HTTPS|API|token|authenticator|TOTP|trigger|hosting|certified|SOC ?2|ISO ?27001/i,
    );
  });
});
