import { PlatformError, type PlatformAdapter, type PlatformId, type ResolvedAccount } from "./types";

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

/**
 * Manual-entry adapter whose handle is validated and displayed by `resolve`.
 * The user types the count on the card, as with Substack.
 */
export function manualAccount(id: PlatformId, resolve: (input: string) => ResolvedAccount): PlatformAdapter {
  return {
    id,
    authMode: "manual",
    async resolve(input) {
      return resolve(input);
    },
    async fetchMetrics() {
      throw new PlatformError("Manual accounts are updated by entering counts in the dashboard.");
    },
  };
}

/** Strips a scheme, host, and optional leading "@" from an X URL or handle. Validates the username. */
export function normalizeX(input: string): string {
  const s = input
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^(www\.|mobile\.)?(x|twitter)\.com\/?/i, "")
    .replace(/^@/, "")
    .split(/[/?#]/)[0] ?? "";
  if (!/^[A-Za-z0-9_]{1,15}$/.test(s)) {
    throw new PlatformError("Enter an X username or URL, e.g. @yourname.");
  }
  return s;
}

export const xManual = manualAccount("x", (input) => {
  const slug = normalizeX(input);
  return { externalId: slug, handle: `@${slug}`, profileUrl: `https://x.com/${slug}` };
});

/**
 * Strips a scheme, host, and "u/" or "user/" prefix from a Reddit user URL or handle, and validates the username.
 * Reddit usernames are 3 to 20 letters, digits, underscores, or hyphens.
 */
export function normalizeRedditUser(input: string): string {
  const s = input
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^(www\.|old\.|new\.)?reddit\.com\/?/i, "")
    .replace(/^\/?(u|user)\//i, "")
    .replace(/^@/, "")
    .split(/[/?#]/)[0] ?? "";
  if (!/^[A-Za-z0-9_-]{3,20}$/.test(s)) {
    throw new PlatformError("Enter a Reddit user name or profile URL, e.g. u/yourname.");
  }
  return s;
}

export const redditManual = manualAccount("reddit", (input) => {
  const name = normalizeRedditUser(input);
  return { externalId: name, handle: `u/${name}`, profileUrl: `https://www.reddit.com/user/${name}` };
});
