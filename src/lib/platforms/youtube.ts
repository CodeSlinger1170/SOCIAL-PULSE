import { config } from "../config";
import { PlatformError, type PlatformAdapter } from "./types";

// YouTube Data API v3, public channel statistics via API key (no OAuth).
const BASE = "https://www.googleapis.com/youtube/v3/channels";

interface YtChannel {
  id: string;
  snippet?: { customUrl?: string; title?: string };
  statistics?: {
    subscriberCount?: string;
    hiddenSubscriberCount?: boolean;
    viewCount?: string;
  };
}

function requireKey(): string {
  if (!config.youtubeApiKey) throw new PlatformError("YOUTUBE_API_KEY is not set in .env.");
  return config.youtubeApiKey;
}

async function call(params: Record<string, string>): Promise<YtChannel[]> {
  const url = new URL(BASE);
  for (const [k, v] of Object.entries({ ...params, key: requireKey() })) url.searchParams.set(k, v);
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text();
    throw new PlatformError(`YouTube API returned HTTP ${res.status}: ${body.slice(0, 200)}`);
  }
  const json = (await res.json()) as { items?: YtChannel[] };
  return json.items ?? [];
}

export function normalizeYoutubeHandle(input: string): string {
  let s = input.trim();
  // Accept https://www.youtube.com/@name or /channel/UC... URLs.
  const m = s.match(/youtube\.com\/(@[^/?#]+|channel\/[^/?#]+)/i);
  if (m) s = m[1].replace(/^channel\//, "");
  if (!s) throw new PlatformError("Enter a YouTube handle such as @name.");
  if (s.startsWith("UC") && s.length === 24) return s;
  return s.startsWith("@") ? s : `@${s}`;
}

function toMetrics(c: YtChannel) {
  const stats = c.statistics ?? {};
  const subs = stats.subscriberCount !== undefined ? Number(stats.subscriberCount) : NaN;
  const views = stats.viewCount !== undefined ? Number(stats.viewCount) : NaN;
  return {
    // Hidden subscriber counts are reported as null, never as 0.
    followers: stats.hiddenSubscriberCount || Number.isNaN(subs) ? null : subs,
    viewsTotal: Number.isNaN(views) ? null : views,
    raw: { hiddenSubscriberCount: !!stats.hiddenSubscriberCount },
  };
}

export const youtube: PlatformAdapter = {
  id: "youtube",
  authMode: "public",
  async resolve(input) {
    const h = normalizeYoutubeHandle(input);
    const items = h.startsWith("UC")
      ? await call({ part: "snippet,statistics", id: h })
      : await call({ part: "snippet,statistics", forHandle: h });
    const c = items[0];
    if (!c) throw new PlatformError("No YouTube channel found with that handle.");
    return {
      externalId: c.id,
      handle: c.snippet?.customUrl ?? h,
      profileUrl: `https://www.youtube.com/channel/${c.id}`,
    };
  },
  async fetchMetrics({ externalId }) {
    const items = await call({ part: "statistics", id: externalId });
    if (!items[0]) throw new PlatformError("YouTube channel not found.");
    return toMetrics(items[0]);
  },
};
