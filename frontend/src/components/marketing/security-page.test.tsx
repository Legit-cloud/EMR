import { render, screen, within } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";

import { SecurityPage } from "./security-page";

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

describe("Security page", () => {
  it("has one main heading and a contents list that points at real sections", () => {
    const { container } = render(<SecurityPage />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const toc = screen.getByRole("navigation", { name: "On this page" });
    const links = within(toc).getAllByRole("link");
    expect(links.length).toBeGreaterThanOrEqual(10);
    for (const link of links) {
      const id = link.getAttribute("href")!.slice(1);
      expect(container.querySelector(`#${id}`), id).not.toBeNull();
    }
  });

  it("covers sign-in, access, audit, patient rights and shared responsibility", () => {
    render(<SecurityPage />);
    for (const name of [
      /only the right people get in/i,
      /each person sees only their part/i,
      /record of every access/i,
      /nigeria data protection act 2023/i,
      /what we do, and what your hospital does/i,
    ]) {
      expect(screen.getByRole("heading", { name })).toBeInTheDocument();
    }
    expect(screen.getByRole("table", { name: /private by design/i })).toBeInTheDocument();
    expect(screen.getByRole("table", { name: /patient rights/i })).toBeInTheDocument();
  });

  it("claims no certification or hosting detail it cannot back up", () => {
    const { container } = render(<SecurityPage />);
    expect(container.textContent).not.toMatch(
      /SOC ?2|ISO ?27001|HIPAA[- ]certified|certified|guarantee|100%|hosting|unbreakable/i,
    );
  });
});
