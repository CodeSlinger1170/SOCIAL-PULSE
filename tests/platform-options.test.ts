import { describe, expect, it } from "vitest";
import { defaultsToScrape, platformOptions } from "@/lib/platforms";

describe("platform picker with scrape fallback", () => {
  const byId = Object.fromEntries(platformOptions().map((p) => [p.id, p]));

  it("offers scrape-only platforms even without API credentials", () => {
    for (const id of ["x", "threads", "reddit", "facebook", "instagram", "tiktok"] as const) {
      expect(byId[id].available).toBe(true);
      expect(byId[id].scrape).toBe(true);
      expect(byId[id].defaultReady).toBe(false);
      expect(defaultsToScrape(id)).toBe(true);
    }
  });

  it("keeps API platforms on their default method", () => {
    expect(byId.bluesky.defaultReady).toBe(true);
    expect(byId.bluesky.scrape).toBe(false);
    expect(defaultsToScrape("bluesky")).toBe(false);
  });
});
