import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { AVATARS, PHOTOS } from "./photos";

const PUBLIC = join(process.cwd(), "public");
const CREDITS = readFileSync(join(process.cwd(), "..", "docs", "photo-credits.md"), "utf8");

describe("Landing photographs", () => {
  const files = [...Object.values(PHOTOS).map((p) => p.src), ...Object.values(AVATARS)];

  it("exist on disk, so no image on the page is broken", () => {
    for (const src of files) expect(existsSync(join(PUBLIC, src)), src).toBe(true);
  });

  it("each have their source and licence recorded", () => {
    for (const src of files) {
      expect(CREDITS, src).toContain(src.replace("/images/", ""));
    }
    expect(CREDITS).toMatch(/Pexels licence/);
  });

  it("every photograph has descriptive alt text", () => {
    for (const p of Object.values(PHOTOS)) expect(p.alt.length).toBeGreaterThan(15);
  });
});
