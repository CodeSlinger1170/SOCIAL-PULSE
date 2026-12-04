import { config } from "../config";
import { PlatformError, type PlatformAdapter } from "./types";

// Reddit tracks subreddit subscriber counts via app-only OAuth (client credentials).
// User-profile tracking is not supported in this version.
let tokenCache: { token: string; expiresAt: number } | null = null;

async function getToken(): Promise<string> {
  if (!config.redditClientId || !config.redditClientSecret) {
    throw new PlatformError("REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET are not set in .env.");
  }
  if (tokenCache && tokenCache.expiresAt > Date.now() + 60_000) return tokenCache.token;
  const basic = Buffer.from(`${config.redditClientId}:${config.redditClientSecret}`).toString("base64");
  const res = await fetch("https://www.reddit.com/api/v1/access_token", {
    method: "POST",
    headers: {
      authorization: `Basic ${basic}`,
      "content-type": "application/x-www-form-urlencoded",
      "user-agent": config.redditUserAgent,
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) throw new PlatformError(`Reddit auth failed with HTTP ${res.status}.`);
  const json = (await res.json()) as { access_token: string; expires_in: number };
  tokenCache = { token: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return json.access_token;
}

export function normalizeSubreddit(input: string): string {
  let s = input.trim();
  s = s.replace(/^https?:\/\/(www\.|old\.)?reddit\.com\/r\//i, "");
  s = s.replace(/^\/?r\//i, "").replace(/\/+$/, "");
  if (!/^[A-Za-z0-9_]{2,21}$/.test(s)) {
    throw new PlatformError("Enter a subreddit name such as r/programming.");
  }
  return s;
}

async function about(name: string) {
  const token = await getToken();
  const res = await fetch(`https://oauth.reddit.com/r/${encodeURIComponent(name)}/about`, {
    headers: { authorization: `Bearer ${token}`, "user-agent": config.redditUserAgent },
  });
  if (res.status === 404 || res.status === 403) {
    throw new PlatformError("Subreddit not found or private.");
  }
  if (!res.ok) throw new PlatformError(`Reddit returned HTTP ${res.status}.`);
  const json = (await res.json()) as { data: { display_name: string; subscribers?: number } };
  return json.data;
}

export const reddit: PlatformAdapter = {
  id: "reddit",
  authMode: "public",
  async resolve(input) {
    const name = normalizeSubreddit(input);
    const d = await about(name);
    return {
      externalId: d.display_name,
      handle: `r/${d.display_name}`,
      profileUrl: `https://www.reddit.com/r/${d.display_name}`,
    };
  },
  async fetchMetrics({ externalId }) {
    const d = await about(externalId);
    return { followers: d.subscribers ?? null, viewsTotal: null };
  },
};
