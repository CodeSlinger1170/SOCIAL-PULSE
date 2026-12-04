import { config } from "../../config";
import type { FetchedMetrics } from "../../platforms/types";
import type { TokenSet } from "../core";
import { formBody, providerJson } from "../http";
import type { ConnectableAccount, OAuthProvider } from "../types";

const TOKEN_URL = "https://open.tiktokapis.com/v2/oauth/token/";
const USER_URL = "https://open.tiktokapis.com/v2/user/info/";

interface TikTokToken {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  open_id: string;
}

// TikTok wraps some responses in { data }, and token responses may be bare. Accept both.
function unwrap<T>(json: unknown): T {
  const j = json as { data?: T } & T;
  return (j.data ?? j) as T;
}

function toTokenSet(t: TikTokToken, previousRefresh?: string | null): TokenSet {
  return {
    accessToken: t.access_token,
    refreshToken: t.refresh_token ?? previousRefresh ?? null,
    expiresAt: Date.now() + t.expires_in * 1000,
  };
}

async function userInfo(accessToken: string): Promise<{ open_id: string; display_name?: string; follower_count?: number }> {
  const url = new URL(USER_URL);
  url.search = new URLSearchParams({ fields: "open_id,display_name,follower_count" }).toString();
  const json = await providerJson<unknown>("TikTok", url, { headers: { authorization: `Bearer ${accessToken}` } });
  const user = (unwrap<{ user?: { open_id: string; display_name?: string; follower_count?: number } }>(json).user ?? {}) as {
    open_id: string;
    display_name?: string;
    follower_count?: number;
  };
  return user;
}

export const tiktok: OAuthProvider = {
  id: "tiktok",
  platforms: ["tiktok"],
  isConfigured: () => !!config.tiktokClientKey && !!config.tiktokClientSecret,

  authorizeUrl({ state, challenge, redirectUri }) {
    const url = new URL("https://www.tiktok.com/v2/auth/authorize/");
    url.search = new URLSearchParams({
      client_key: config.tiktokClientKey,
      scope: "user.info.basic,user.info.stats",
      response_type: "code",
      redirect_uri: redirectUri,
      state,
      code_challenge: challenge,
      code_challenge_method: "S256",
    }).toString();
    return url.toString();
  },

  async exchangeCode({ code, verifier, redirectUri }) {
    const json = await providerJson<unknown>("TikTok", TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: formBody({
        client_key: config.tiktokClientKey,
        client_secret: config.tiktokClientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
        code_verifier: verifier,
      }),
    });
    const t = unwrap<TikTokToken>(json);
    const tokens = toTokenSet(t);
    const user = await userInfo(tokens.accessToken);
    return [
      {
        platform: "tiktok",
        externalId: user.open_id ?? t.open_id,
        handle: user.display_name ?? t.open_id,
        profileUrl: null,
        tokens,
      } satisfies ConnectableAccount,
    ];
  },

  async refresh(tokens) {
    const json = await providerJson<unknown>("TikTok", TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: formBody({
        client_key: config.tiktokClientKey,
        client_secret: config.tiktokClientSecret,
        grant_type: "refresh_token",
        refresh_token: tokens.refreshToken ?? undefined,
      }),
    });
    return toTokenSet(unwrap<TikTokToken>(json), tokens.refreshToken);
  },

  async fetchMetrics(_platform, { tokens }): Promise<FetchedMetrics> {
    const user = await userInfo(tokens.accessToken);
    // Views are per-video on TikTok, so no account-level total is reported yet.
    return { followers: user.follower_count ?? null, viewsTotal: null };
  },
};
