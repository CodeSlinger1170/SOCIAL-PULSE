export const PLATFORM_IDS = [
  "youtube",
  "instagram",
  "facebook",
  "threads",
  "tiktok",
  "reddit",
  "pinterest",
  "bluesky",
  "substack",
  "x",
] as const;

export type PlatformId = (typeof PLATFORM_IDS)[number];

/** Snapshot values an adapter returns. Null means the platform did not report it. */
export interface FetchedMetrics {
  followers: number | null;
  following?: number | null;
  posts?: number | null;
  viewsTotal?: number | null;
  /** Native rolling-window views, when the platform reports them. */
  views24h?: number | null;
  views48h?: number | null;
  raw?: unknown;
}

export interface ResolvedAccount {
  externalId: string;
  handle: string;
  profileUrl: string;
}

export interface PlatformAdapter {
  id: PlatformId;
  /** 'public' = fetched from a public endpoint; 'manual' = user enters counts; 'scrape' = read from the public profile page. */
  authMode: "public" | "manual" | "scrape";
  /** Validates and normalizes a user-entered handle. Throws a user-facing Error if invalid. */
  resolve(input: string): Promise<ResolvedAccount>;
  /** Fetches current metrics for an already-resolved account. */
  fetchMetrics(account: { externalId: string; handle: string }): Promise<FetchedMetrics>;
}

export class PlatformError extends Error {}

/** Thrown when a stored credential can no longer be used and the user must sign in again. */
export class NeedsReconnectError extends Error {}
