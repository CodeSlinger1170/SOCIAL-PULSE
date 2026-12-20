import { config } from "../config";
import { isOAuthPlatform, providerForPlatform } from "../oauth";
import { bluesky } from "./bluesky";
import { reddit } from "./reddit";
import { substack, xManual, redditManual } from "./manual";
import { SCRAPERS } from "./scrape";
import { youtube } from "./youtube";
import { PLATFORM_IDS, PlatformError, type PlatformAdapter, type PlatformId } from "./types";

export { NeedsReconnectError, PLATFORM_IDS, PlatformError, type FetchedMetrics, type PlatformAdapter, type PlatformId } from "./types";

export type AuthKind = "public" | "manual" | "oauth" | "unsupported";

/** How an account is tracked when it is added. */
export type EntryMode = "default" | "scrape" | "manual";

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
  reddit: { id: "reddit", name: "Reddit", auth: "public", setupHint: "Add REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET to .env for the API, or enter counts yourself." },
  substack: { id: "substack", name: "Substack", auth: "manual", setupHint: "" },
  facebook: { id: "facebook", name: "Facebook", auth: "oauth", setupHint: "Set META_APP_ID and META_APP_SECRET in .env." },
  instagram: { id: "instagram", name: "Instagram", auth: "oauth", setupHint: "Set META_APP_ID and META_APP_SECRET in .env. Needs a Business or Creator account linked to a Facebook Page." },
  threads: { id: "threads", name: "Threads", auth: "unsupported", setupHint: "The official API is not implemented yet." },
  tiktok: { id: "tiktok", name: "TikTok", auth: "oauth", setupHint: "Set TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET in .env." },
  pinterest: { id: "pinterest", name: "Pinterest", auth: "oauth", setupHint: "Set PINTEREST_APP_ID and PINTEREST_APP_SECRET in .env." },
  x: { id: "x", name: "X", auth: "unsupported", setupHint: "The official API needs a paid X API key and is not implemented yet." },
};

/** Platforms that can be tracked by typing in the count. Their adapter stores no fetched metrics. */
const MANUAL_ADAPTERS: Partial<Record<PlatformId, PlatformAdapter>> = {
  substack,
  x: xManual,
  reddit: redditManual,
};

export interface PlatformOption {
  id: PlatformId;
  name: string;
  auth: AuthKind;
  available: boolean;
  note: string;
  /** True when the platform can be tracked by reading its public profile page. */
  scrape: boolean;
  /** True when the platform can be tracked by entering counts yourself. */
  manual: boolean;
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

/**
 * Whether the platform's default method is usable with the current configuration.
 * Platforms where this is false can only be tracked through a fallback (public page or manual entry).
 */
export function defaultMethodReady(id: PlatformId): boolean {
  const auth = authFor(id);
  if (auth === "oauth") return !!providerForPlatform(id)?.isConfigured();
  if (auth === "unsupported") return false;
  if (id === "youtube") return !!config.youtubeApiKey;
  if (id === "reddit") return !!config.redditClientId && !!config.redditClientSecret;
  return true;
}

/**
 * How adding an account should track it. A requested mode is honored when the platform supports it.
 * Otherwise the default method is used when it is ready, and a fallback when it is not.
 */
export function entryModeFor(id: PlatformId, requested?: EntryMode): EntryMode {
  if (requested === "scrape" && SCRAPERS[id]) return "scrape";
  if (requested === "manual" && MANUAL_ADAPTERS[id]) return "manual";
  if (defaultMethodReady(id)) return "default";
  if (SCRAPERS[id]) return "scrape";
  if (MANUAL_ADAPTERS[id]) return "manual";
  return "default";
}

/** Adapter used to add an account with the given mode. Throws PlatformError if the mode is not available for the platform. */
export function adapterFor(id: PlatformId, requested?: EntryMode): PlatformAdapter {
  const mode = entryModeFor(id, requested);
  if (requested && requested !== "default" && mode !== requested) {
    throw new PlatformError(`${PLATFORM_INFO[id].name} cannot be tracked this way.`);
  }
  if (mode === "scrape") return SCRAPERS[id]!;
  if (mode === "manual") return MANUAL_ADAPTERS[id]!;
  if (authFor(id) === "oauth") throw new PlatformError(`${PLATFORM_INFO[id].name} must be connected with sign-in. Use Connect instead.`);
  return getAdapter(id);
}

/** What the add-account picker shows. Platforms whose credentials are missing are shown as unavailable unless a fallback exists. */
export function platformOptions(): PlatformOption[] {
  return PLATFORM_IDS.map((id) => {
    const info = PLATFORM_INFO[id];
    const auth = authFor(id);
    const scrape = !!SCRAPERS[id];
    const manual = !!MANUAL_ADAPTERS[id];
    const defaultReady = defaultMethodReady(id);
    const base = { id, name: info.name, auth, scrape, manual, defaultReady };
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
      if (manual) return { ...base, available: true, note: manualNoteFor(id) };
      return { ...base, available: false, note: info.setupHint };
    }
    return { ...base, available: true, note: noteFor(id) };
  });
}

function noteFor(id: PlatformId): string {
  switch (id) {
    case "youtube": return "Public subscriber count via API key. Connect your channel for views too.";
    case "bluesky": return "Public followers. No key needed.";
    case "reddit": return "Subreddit subscribers through Reddit's API. You can enter counts yourself instead.";
    case "substack": return "Enter counts yourself, or import a subscriber CSV export. Or read the public page.";
    default: return "";
  }
}

function manualNoteFor(id: PlatformId): string {
  switch (id) {
    case "x": return "Enter your follower count yourself. The official API is not implemented yet.";
    case "reddit": return "Enter a user profile's follower count yourself. No Reddit app credentials needed.";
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
