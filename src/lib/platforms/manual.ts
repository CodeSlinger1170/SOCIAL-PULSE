import { PlatformError, type PlatformAdapter, type PlatformId } from "./types";

/**
 * Manual-entry platform: the user types in counts themselves.
 * Used for Substack (no official read API without a publisher key) and as the
 * generic fallback for platforms whose connected-account flow is not built yet.
 */
export function manualAdapter(id: PlatformId, normalize: (s: string) => string, profileUrl: (h: string) => string): PlatformAdapter {
  return {
    id,
    authMode: "manual",
    async resolve(input) {
      const handle = normalize(input);
      return { externalId: handle, handle, profileUrl: profileUrl(handle) };
    },
    async fetchMetrics() {
      throw new PlatformError("Manual accounts are updated by entering counts in the dashboard.");
    },
  };
}

export function normalizeSubstack(input: string): string {
  let s = input.trim().toLowerCase();
  s = s.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  s = s.replace(/\.substack\.com$/, "");
  if (!/^[a-z0-9-]{1,63}$/.test(s)) {
    throw new PlatformError("Enter your Substack publication name, e.g. yourname or yourname.substack.com.");
  }
  return s;
}

export const substack = manualAdapter(
  "substack",
  normalizeSubstack,
  (h) => `https://${h}.substack.com`,
);
