import { config } from "../../config";
import type { FetchedMetrics } from "../../platforms/types";
import type { TokenSet } from "../core";
import { formBody, providerJson } from "../http";
import type { ConnectableAccount, OAuthProvider } from "../types";

const SCOPES = [
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/yt-analytics.readonly",
];
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const CHANNELS_URL = "https://www.googleapis.com/youtube/v3/channels";
const ANALYTICS_URL = "https://youtubeanalytics.googleapis.com/v2/reports";

interface GoogleToken {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}

function toTokenSet(t: GoogleToken, previousRefresh?: string | null): TokenSet {
  return {
    accessToken: t.access_token,
    refreshToken: t.refresh_token ?? previousRefresh ?? null,
    expiresAt: Date.now() + t.expires_in * 1000,
  };
}

async function refresh(tokens: TokenSet): Promise<TokenSet> {
  const t = await providerJson<GoogleToken>("Google", TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: formBody({
      grant_type: "refresh_token",
      refresh_token: tokens.refreshToken ?? undefined,
      client_id: config.googleClientId,
      client_secret: config.googleClientSecret,
    }),
  });
  return toTokenSet(t, tokens.refreshToken);
}

interface YtChannel {
  id: string;
  snippet?: { title?: string; customUrl?: string };
  statistics?: { subscriberCount?: string; hiddenSubscriberCount?: boolean; viewCount?: string };
}

export const google: OAuthProvider = {
  id: "google",
  platforms: ["youtube"],
  isConfigured: () => !!config.googleClientId && !!config.googleClientSecret,

  authorizeUrl({ state, challenge, redirectUri }) {
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({
      client_id: config.googleClientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: SCOPES.join(" "),
      state,
      code_challenge: challenge,
      code_challenge_method: "S256",
      // Offline access returns a refresh token so syncs keep working without a fresh login.
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: "true",
    }).toString();
    return url.toString();
  },

  async exchangeCode({ code, verifier, redirectUri }) {
    const t = await providerJson<GoogleToken>("Google", TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: formBody({
        code,
        client_id: config.googleClientId,
        client_secret: config.googleClientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        code_verifier: verifier,
      }),
    });
    const tokens = toTokenSet(t);
    const url = new URL(CHANNELS_URL);
    url.search = new URLSearchParams({ part: "snippet,statistics", mine: "true" }).toString();
    const json = await providerJson<{ items?: YtChannel[] }>("YouTube", url, {
      headers: { authorization: `Bearer ${tokens.accessToken}` },
    });
    // The first channel is the default channel for the signed-in Google account.
    return (json.items ?? []).slice(0, 1).map<ConnectableAccount>((c) => ({
      platform: "youtube",
      externalId: c.id,
      handle: c.snippet?.customUrl ?? c.snippet?.title ?? c.id,
      profileUrl: `https://www.youtube.com/channel/${c.id}`,
      tokens,
    }));
  },

  refresh,

  async fetchMetrics(_platform, { externalId, tokens }): Promise<FetchedMetrics> {
    const channelUrl = new URL(CHANNELS_URL);
    channelUrl.search = new URLSearchParams({ part: "statistics", id: externalId }).toString();
    const channels = await providerJson<{ items?: YtChannel[] }>("YouTube", channelUrl, {
      headers: { authorization: `Bearer ${tokens.accessToken}` },
    });
    const stats = channels.items?.[0]?.statistics ?? {};
    const subs = stats.subscriberCount !== undefined ? Number(stats.subscriberCount) : NaN;
    const views = stats.viewCount !== undefined ? Number(stats.viewCount) : NaN;

    // Day-level views for the last three UTC days. Windows are calendar-day approximations.
    const today = new Date();
    const start = new Date(today.getTime() - 2 * 24 * 60 * 60 * 1000);
    const analyticsUrl = new URL(ANALYTICS_URL);
    analyticsUrl.search = new URLSearchParams({
      ids: "channel==MINE",
      startDate: start.toISOString().slice(0, 10),
      endDate: today.toISOString().slice(0, 10),
      metrics: "views",
      dimensions: "day",
    }).toString();
    const report = await providerJson<{ rows?: [string, number][] }>("YouTube Analytics", analyticsUrl, {
      headers: { authorization: `Bearer ${tokens.accessToken}` },
    });
    const { views24h, views48h } = windowedViews(report.rows ?? [], today);

    return {
      followers: stats.hiddenSubscriberCount || Number.isNaN(subs) ? null : subs,
      viewsTotal: Number.isNaN(views) ? null : views,
      views24h,
      views48h,
    };
  },
};

/**
 * Sum day-level rows into 24h (yesterday + today, UTC) and 48h (last three UTC days) windows.
 * Exported for tests.
 */
export function windowedViews(rows: [string, number][], today: Date): { views24h: number | null; views48h: number | null } {
  if (rows.length === 0) return { views24h: null, views48h: null };
  const day = (offset: number) => new Date(today.getTime() - offset * 86_400_000).toISOString().slice(0, 10);
  const sumDays = (days: string[]) => rows.filter(([d]) => days.includes(d)).reduce((acc, [, v]) => acc + v, 0);
  return {
    views24h: sumDays([day(0), day(1)]),
    views48h: sumDays([day(0), day(1), day(2)]),
  };
}
