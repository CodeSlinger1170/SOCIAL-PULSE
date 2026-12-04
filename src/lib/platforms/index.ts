import { config } from "../config";
import { isOAuthPlatform, providerForPlatform } from "../oauth";
import { bluesky } from "./bluesky";
import { reddit } from "./reddit";
import { substack } from "./manual";
import { SCRAPERS } from "./scrape";
import { youtube } from "./youtube";
import { PLATFORM_IDS, PlatformError, type PlatformAdapter, type PlatformId } from "./types";

export { NeedsReconnectError, PLATFORM_IDS, PlatformError, type FetchedMetrics, type PlatformAdapter, type PlatformId } from "./types";

export type AuthKind = "public" | "manual" | "oauth" | "unsupported";

export interface PlatformInfo {
  id: PlatformId;
  name: string;
  auth: AuthKind;
  /** Shown under the platform in the picker when it is not configured. */
  setupHint: string;
}

export const PLATFORM_INFO: Record<PlatformId, PlatformInfo> = {
  youtube: { id: "youtube", name: "YouTube", auth: "oauth", setupHint: "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env (recommended), or YOUTUBE_API_KEY for public lookups." },
  bluesky: { id: "bluesky", name: "Bluesky", auth: "public", setupHint: "" },
  reddit: { id: "reddit", name: "Reddit", auth: "public", setupHint: "Needs REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET in .env." },
  substack: { id: "substack", name: "Substack", auth: "manual", setupHint: "" },
  facebook: { id: "facebook", name: "Facebook", auth: "oauth", setupHint: "Set META_APP_ID and META_APP_SECRET in .env." },
  instagram: { id: "instagram", name: "Instagram", auth: "oauth", setupHint: "Set META_APP_ID and META_APP_SECRET in .env. Needs a Business or Creator account linked to a Facebook Page." },
  threads: { id: "threads", name: "Threads", auth: "unsupported", setupHint: "The official API is not implemented yet." },
  tiktok: { id: "tiktok", name: "TikTok", auth: "oauth", setupHint: "Set TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET in .env." },
  pinterest: { id: "pinterest", name: "Pinterest", auth: "oauth", setupHint: "Set PINTEREST_APP_ID and PINTEREST_APP_SECRET in .env." },
  x: { id: "x", name: "X", auth: "unsupported", setupHint: "The official API needs a paid X API key and is not implemented yet." },
};

export interface PlatformOption {
  id: PlatformId;
  name: string;
  auth: AuthKind;
  available: boolean;
  note: string;
  /** True when the platform can be tracked by reading its public profile page. */
  scrape: boolean;
  /** True when the platform's default method (sign-in, API key, or manual entry) can be used now. */
  defaultReady: boolean;
}

/**
 * Effective auth mode for a platform, given the current configuration.
 * YouTube uses OAuth when Google credentials exist (exact counts and views for your own channels),
 * and falls back to a public API-key lookup otherwise.
 */
export function authFor(id: PlatformId): AuthKind {
  if (id === "youtube") return providerForPlatform("youtube")?.isConfigured() ? "oauth" : "public";
  return PLATFORM_INFO[id].auth;
}

/** What the add-account picker shows. Platforms whose credentials are missing are shown as unavailable. */
/**
 * Whether the platform's default method is usable with the current configuration.
 * Platforms where this is false can only be tracked through the scrape fallback, if one exists.
 */
export function defaultMethodReady(id: PlatformId): boolean {
  const auth = authFor(id);
  if (auth === "oauth") return !!providerForPlatform(id)?.isConfigured();
  if (auth === "unsupported") return false;
  if (id === "youtube") return !!config.youtubeApiKey;
  if (id === "reddit") return !!config.redditClientId && !!config.redditClientSecret;
  return true;
}

/** True when adding this platform should read the public page: the default method is unavailable and a scraper exists. */
export function defaultsToScrape(id: PlatformId): boolean {
  return !defaultMethodReady(id) && !!SCRAPERS[id];
}

export function platformOptions(): PlatformOption[] {
  return PLATFORM_IDS.map((id) => {
    const info = PLATFORM_INFO[id];
    const auth = authFor(id);
    const scrape = !!SCRAPERS[id];
    const defaultReady = defaultMethodReady(id);
    const base = { id, name: info.name, auth, scrape, defaultReady };
    if (auth === "oauth") {
      let note = info.setupHint;
      if (defaultReady) note = "Connect your account. You will sign in and approve access.";
      else if (scrape) note = "Sign-in is not configured. Track the public page instead.";
      return { ...base, available: defaultReady || scrape, note };
    }
    if (!defaultReady) {
      if (scrape) {
        const note = [info.setupHint, "Reads the public profile page, which is less reliable than an API."].filter(Boolean).join(" ");
        return { ...base, available: true, note };
      }
      return { ...base, available: false, note: info.setupHint };
    }
    return { ...base, available: true, note: noteFor(id) };
  });
}

function noteFor(id: PlatformId): string {
  switch (id) {
    case "youtube": return "Public subscriber count via API key. Connect your channel for views too.";
    case "bluesky": return "Public followers. No key needed.";
    case "reddit": return "Subreddit subscribers. Needs Reddit app credentials.";
    case "substack": return "Enter counts yourself, or import a subscriber CSV export. Or read the public page.";
    default: return "";
  }
}

const adapters: Partial<Record<PlatformId, PlatformAdapter>> = {
  bluesky,
  youtube,
  reddit,
  substack,
};

/** Adapter that reads the public profile page. Used when the account is added with the scrape option. */
export function getScrapeAdapter(id: string): PlatformAdapter | undefined {
  return SCRAPERS[id as PlatformId];
}

/** Adapter for public-lookup and manual platforms. OAuth platforms use their provider instead. */
export function getAdapter(id: string): PlatformAdapter {
  const adapter = adapters[id as PlatformId];
  if (!adapter) {
    const name = PLATFORM_INFO[id as PlatformId]?.name ?? id;
    if (isOAuthPlatform(id)) {
      throw new PlatformError(`${name} must be connected with sign-in. Use Connect instead.`);
    }
    throw new PlatformError(`${name} is not available yet.`);
  }
  return adapter;
}
