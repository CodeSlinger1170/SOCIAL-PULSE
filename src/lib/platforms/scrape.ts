import { config } from "../config";
import { normalizeSubstack } from "./manual";
import { normalizeSubreddit } from "./reddit";
import { PlatformError, type PlatformAdapter, type PlatformId } from "./types";

/**
 * Fallback for platforms where the official API needs sign-in or app review:
 * fetch the public profile page and read the follower count from its HTML.
 *
 * This is best effort. These sites change their markup often and may return a
 * login wall to non-browser clients. Failures surface as a sync error on the card.
 */

const TIMEOUT_MS = 15_000;

/** Parses "1,234", "1.2K", "3.4 M", or "2B" into an integer. Returns null if the text is not a count. */
export function parseCount(raw: string): number | null {
  const m = /^(\d[\d.,]*)\s*([KMB])?$/i.exec(raw.trim());
  if (!m) return null;
  const suffix = m[2]?.toUpperCase();
  if (!suffix) return Number(m[1].replace(/[.,]/g, ""));
  const scale = { K: 1e3, M: 1e6, B: 1e9 }[suffix as "K" | "M" | "B"];
  const n = Number(m[1].replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * scale) : null;
}

/** Returns the first count matched by any pattern, trying patterns in order. Patterns must have the g flag and capture the count. */
function firstCount(html: string, patterns: RegExp[]): number | null {
  for (const pattern of patterns) {
    for (const m of html.matchAll(pattern)) {
      const n = parseCount(m[1]);
      if (n !== null) return n;
    }
  }
  return null;
}

// Structured JSON first, then visible text as a fallback. Visible text may have markup between the
// number and the label, e.g. "92M</span> <span>Followers", so allow tags as separators.
const TEXT_FOLLOWERS = /(\d[\d.,]*\s?[KMB]?)(?:\s|<[^>]*>)+followers\b/gi;

export function extractFacebookFollowers(html: string): number | null {
  return firstCount(html, [/"follower_?count":\s*(\d+)/g, TEXT_FOLLOWERS]);
}

export function extractInstagramFollowers(html: string): number | null {
  return firstCount(html, [/"edge_followed_by":\s*\{\s*"count":\s*(\d+)\s*\}/g, TEXT_FOLLOWERS]);
}

export function extractTikTokFollowers(html: string): number | null {
  return firstCount(html, [/"followerCount":\s*(\d+)/g, TEXT_FOLLOWERS]);
}

export function extractSubstackSubscribers(html: string): number | null {
  return firstCount(html, [
    /"subscriber_?[cC]ount":\s*(\d+)/g,
    /(\d[\d.,]*\s?[KMB]?)\s+subscribers\b/gi,
  ]);
}

async function fetchPage(name: string, url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      "user-agent": config.scrapeUserAgent,
      accept: "text/html,application/xhtml+xml",
      "accept-language": "en-US,en;q=0.9",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 404) throw new PlatformError(`${name} page not found. Check the handle.`);
  if (res.status === 429) throw new PlatformError(`${name} is rate limiting public page requests. Try again later.`);
  if (!res.ok) throw new PlatformError(`${name} returned HTTP ${res.status} for the public page.`);
  return res.text();
}

interface ScrapeSpec {
  id: PlatformId;
  name: string;
  /** Validates user input and returns the canonical slug used in the page URL. Throws PlatformError if invalid. */
  normalize(input: string): string;
  /** Display form of the handle, e.g. "@name". Defaults to the slug. */
  display?(slug: string): string;
  pageUrl(slug: string): string;
  extract(html: string): number | null;
  /** Count label shown in errors, e.g. "follower". */
  countWord: string;
}

async function scrapeCount(spec: ScrapeSpec, slug: string): Promise<number> {
  const html = await fetchPage(spec.name, spec.pageUrl(slug));
  const count = spec.extract(html);
  if (count === null) {
    throw new PlatformError(
      `Could not find a ${spec.countWord} count on the public ${spec.name} page. The page may need a sign-in or its layout may have changed.`,
    );
  }
  return count;
}

function scrapeAdapter(spec: ScrapeSpec): PlatformAdapter {
  return {
    id: spec.id,
    authMode: "scrape",
    async resolve(input) {
      const slug = spec.normalize(input);
      // Confirm the page exists and shows a count before saving the account.
      await scrapeCount(spec, slug);
      return {
        externalId: slug,
        handle: spec.display ? spec.display(slug) : slug,
        profileUrl: spec.pageUrl(slug),
      };
    },
    async fetchMetrics({ externalId }) {
      return { followers: await scrapeCount(spec, externalId), viewsTotal: null };
    },
  };
}

/** Strips a scheme, host, and optional leading "@" from a URL or handle, and returns the first path segment. */
function firstSegment(input: string, host: RegExp): string {
  let s = input.trim().replace(/^https?:\/\//i, "").replace(host, "");
  s = s.replace(/^@/, "");
  return s.split(/[/?#]/)[0] ?? "";
}

const FACEBOOK_HOST = /^(www\.|m\.|web\.)?facebook\.com\/?/i;
const INSTAGRAM_HOST = /^(www\.)?instagram\.com\/?/i;
const TIKTOK_HOST = /^(www\.)?tiktok\.com\/?/i;

export const facebookScraper = scrapeAdapter({
  id: "facebook",
  name: "Facebook",
  countWord: "follower",
  normalize(input) {
    const s = firstSegment(input, FACEBOOK_HOST);
    if (!/^[A-Za-z0-9.]{3,}$/.test(s)) {
      throw new PlatformError("Enter your Facebook Page username or URL, e.g. facebook.com/yourpage.");
    }
    return s;
  },
  pageUrl: (slug) => `https://www.facebook.com/${slug}`,
  extract: extractFacebookFollowers,
});

export const instagramScraper = scrapeAdapter({
  id: "instagram",
  name: "Instagram",
  countWord: "follower",
  normalize(input) {
    const s = firstSegment(input, INSTAGRAM_HOST).toLowerCase();
    if (!/^[a-z0-9._]{1,30}$/.test(s)) {
      throw new PlatformError("Enter an Instagram username or URL, e.g. @yourname.");
    }
    return s;
  },
  display: (slug) => `@${slug}`,
  pageUrl: (slug) => `https://www.instagram.com/${slug}/`,
  extract: extractInstagramFollowers,
});

export const tiktokScraper = scrapeAdapter({
  id: "tiktok",
  name: "TikTok",
  countWord: "follower",
  normalize(input) {
    const s = firstSegment(input, TIKTOK_HOST).toLowerCase();
    if (!/^[a-z0-9._]{2,24}$/.test(s)) {
      throw new PlatformError("Enter a TikTok username or URL, e.g. @yourname.");
    }
    return s;
  },
  display: (slug) => `@${slug}`,
  pageUrl: (slug) => `https://www.tiktok.com/@${slug}`,
  extract: extractTikTokFollowers,
});

export const substackScraper = scrapeAdapter({
  id: "substack",
  name: "Substack",
  countWord: "subscriber",
  normalize: normalizeSubstack,
  pageUrl: (slug) => `https://${slug}.substack.com`,
  extract: extractSubstackSubscribers,
});

export function extractRedditSubscribers(html: string): number | null {
  return firstCount(html, [
    /"subscribers":\s*(\d+)/g,
    /(\d[\d.,]*\s?[KMB]?)\s+(?:subscribers|members)\b/gi,
  ]);
}

export function extractPinterestFollowers(html: string): number | null {
  return firstCount(html, [/"follower_count":\s*(\d+)/g, TEXT_FOLLOWERS]);
}

// X embeds profile data in two forms: an unquoted JS object (followers:123) and escaped JSON
// inside a script tag (\"followers\":123). Match both, then fall back to visible text.
export function extractXFollowers(html: string): number | null {
  return firstCount(html, [/\\?"followers\\?"\s*:\s*(\d+)/g, /\bfollowers:\s*(\d+)/g, TEXT_FOLLOWERS]);
}

export function extractThreadsFollowers(html: string): number | null {
  return firstCount(html, [/"follower_count":\s*(\d+)/g, TEXT_FOLLOWERS]);
}

const PINTEREST_HOST = /^(www\.)?pinterest\.[a-z.]+\/?/i;
const X_HOST = /^(www\.|mobile\.)?(x|twitter)\.com\/?/i;
const THREADS_HOST = /^(www\.)?threads\.(net|com)\/?/i;

export const redditScraper = scrapeAdapter({
  id: "reddit",
  name: "Reddit",
  countWord: "subscriber",
  normalize: normalizeSubreddit,
  display: (slug) => `r/${slug}`,
  pageUrl: (slug) => `https://www.reddit.com/r/${slug}/`,
  extract: extractRedditSubscribers,
});

export const pinterestScraper = scrapeAdapter({
  id: "pinterest",
  name: "Pinterest",
  countWord: "follower",
  normalize(input) {
    const s = firstSegment(input, PINTEREST_HOST);
    if (!/^[A-Za-z0-9_-]{1,50}$/.test(s)) {
      throw new PlatformError("Enter a Pinterest username or URL, e.g. pinterest.com/yourname.");
    }
    return s;
  },
  display: (slug) => `@${slug}`,
  pageUrl: (slug) => `https://www.pinterest.com/${slug}/`,
  extract: extractPinterestFollowers,
});

export const xScraper = scrapeAdapter({
  id: "x",
  name: "X",
  countWord: "follower",
  normalize(input) {
    const s = firstSegment(input, X_HOST);
    if (!/^[A-Za-z0-9_]{1,15}$/.test(s)) {
      throw new PlatformError("Enter an X username or URL, e.g. @yourname.");
    }
    return s;
  },
  display: (slug) => `@${slug}`,
  pageUrl: (slug) => `https://x.com/${slug}`,
  extract: extractXFollowers,
});

export const threadsScraper = scrapeAdapter({
  id: "threads",
  name: "Threads",
  countWord: "follower",
  normalize(input) {
    const s = firstSegment(input, THREADS_HOST).toLowerCase();
    if (!/^[a-z0-9._]{1,30}$/.test(s)) {
      throw new PlatformError("Enter a Threads username or URL, e.g. @yourname.");
    }
    return s;
  },
  display: (slug) => `@${slug}`,
  pageUrl: (slug) => `https://www.threads.net/@${slug}`,
  extract: extractThreadsFollowers,
});

/** Platforms that can be tracked by reading their public page, keyed by platform id. */
export const SCRAPERS: Partial<Record<PlatformId, PlatformAdapter>> = {
  facebook: facebookScraper,
  instagram: instagramScraper,
  tiktok: tiktokScraper,
  substack: substackScraper,
  reddit: redditScraper,
  pinterest: pinterestScraper,
  x: xScraper,
  threads: threadsScraper,
};
