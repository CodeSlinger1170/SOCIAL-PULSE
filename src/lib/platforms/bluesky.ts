import { PlatformError, type PlatformAdapter } from "./types";

// Public AppView: no authentication required for profile lookups.
const BASE = "https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile";

interface BskyProfile {
  did: string;
  handle: string;
  followersCount?: number;
  followsCount?: number;
  postsCount?: number;
}

async function getProfile(actor: string): Promise<BskyProfile> {
  const res = await fetch(`${BASE}?actor=${encodeURIComponent(actor)}`, {
    headers: { accept: "application/json" },
  });
  if (res.status === 400) throw new PlatformError("No Bluesky account found with that handle.");
  if (!res.ok) throw new PlatformError(`Bluesky returned HTTP ${res.status}.`);
  return (await res.json()) as BskyProfile;
}

export function normalizeBlueskyHandle(input: string): string {
  let s = input.trim();
  s = s.replace(/^https?:\/\/bsky\.app\/profile\//i, "");
  s = s.replace(/^@/, "").replace(/\/+$/, "");
  if (!s) throw new PlatformError("Enter a Bluesky handle, e.g. name.bsky.social.");
  return s.toLowerCase();
}

export const bluesky: PlatformAdapter = {
  id: "bluesky",
  authMode: "public",
  async resolve(input) {
    const handle = normalizeBlueskyHandle(input);
    const p = await getProfile(handle);
    return {
      externalId: p.did,
      handle: p.handle,
      profileUrl: `https://bsky.app/profile/${p.handle}`,
    };
  },
  async fetchMetrics({ externalId }) {
    const p = await getProfile(externalId);
    return {
      followers: p.followersCount ?? null,
      following: p.followsCount ?? null,
      posts: p.postsCount ?? null,
      viewsTotal: null,
      raw: { did: p.did },
    };
  },
};
