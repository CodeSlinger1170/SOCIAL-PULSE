import { describe, expect, it } from "vitest";
import { adapterFor, entryModeFor, platformOptions } from "@/lib/platforms";
import { PlatformError } from "@/lib/platforms/types";

describe("platform picker with scrape and manual fallbacks", () => {
  const byId = Object.fromEntries(platformOptions().map((p) => [p.id, p]));

  it("offers scrape-only platforms even without API credentials", () => {
    for (const id of ["threads", "facebook", "instagram", "tiktok"] as const) {
      expect(byId[id].available).toBe(true);
      expect(byId[id].scrape).toBe(true);
      expect(byId[id].defaultReady).toBe(false);
      expect(entryModeFor(id)).toBe("scrape");
    }
  });

  it("X has no public-page scrape and is tracked by entering counts", () => {
    expect(byId.x.scrape).toBe(false);
    expect(byId.x.manual).toBe(true);
    expect(byId.x.available).toBe(true);
    expect(entryModeFor("x")).toBe("manual");
    expect(adapterFor("x").authMode).toBe("manual");
  });

  it("Reddit falls back to manual entry when app credentials are missing", () => {
    expect(byId.reddit.manual).toBe(true);
    expect(byId.reddit.available).toBe(true);
    expect(entryModeFor("reddit", "manual")).toBe("manual");
    expect(adapterFor("reddit", "manual").authMode).toBe("manual");
  });

  it("rejects a requested mode the platform does not support", () => {
    expect(() => adapterFor("x", "scrape")).toThrow(PlatformError);
    expect(() => adapterFor("threads", "manual")).toThrow(PlatformError);
  });

  it("keeps API platforms on their default method", () => {
    expect(byId.bluesky.defaultReady).toBe(true);
    expect(byId.bluesky.scrape).toBe(false);
    expect(entryModeFor("bluesky")).toBe("default");
  });
});
