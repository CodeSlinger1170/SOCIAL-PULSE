import { config } from "../../config";
import type { FetchedMetrics } from "../../platforms/types";
import type { TokenSet } from "../core";
import { formBody, providerJson } from "../http";
import type { ConnectableAccount, OAuthProvider } from "../types";

const API = "https://api.pinterest.com/v5";

interface PinToken {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}

function toTokenSet(t: PinToken, previousRefresh?: string | null): TokenSet {
  return {
    accessToken: t.access_token,
    refreshToken: t.refresh_token ?? previousRefresh ?? null,
    expiresAt: Date.now() + t.expires_in * 1000,
  };
}

function basicAuth(): string {
  return `Basic ${Buffer.from(`${config.pinterestAppId}:${config.pinterestAppSecret}`).toString("base64")}`;
}

async function account(accessToken: string): Promise<{ username: string; follower_count?: number }> {
  return providerJson("Pinterest", `${API}/user_account`, { headers: { authorization: `Bearer ${accessToken}` } });
}

export const pinterest: OAuthProvider = {
  id: "pinterest",
  platforms: ["pinterest"],
  isConfigured: () => !!config.pinterestAppId && !!config.pinterestAppSecret,

  authorizeUrl({ state, redirectUri }) {
    const url = new URL("https://www.pinterest.com/oauth/");
    url.search = new URLSearchParams({
      client_id: config.pinterestAppId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "user_accounts:read",
      state,
    }).toString();
    return url.toString();
  },

  async exchangeCode({ code, redirectUri }) {
    const t = await providerJson<PinToken>("Pinterest", `${API}/oauth/token`, {
      method: "POST",
      headers: { authorization: basicAuth(), "content-type": "application/x-www-form-urlencoded" },
      body: formBody({ grant_type: "authorization_code", code, redirect_uri: redirectUri }),
    });
    const tokens = toTokenSet(t);
    const me = await account(tokens.accessToken);
    return [
      {
        platform: "pinterest",
        externalId: me.username,
        handle: `@${me.username}`,
        profileUrl: `https://www.pinterest.com/${me.username}/`,
        tokens,
      },
    ];
  },

  async refresh(tokens) {
    const t = await providerJson<PinToken>("Pinterest", `${API}/oauth/token`, {
      method: "POST",
      headers: { authorization: basicAuth(), "content-type": "application/x-www-form-urlencoded" },
      body: formBody({ grant_type: "refresh_token", refresh_token: tokens.refreshToken ?? undefined }),
    });
    return toTokenSet(t, tokens.refreshToken);
  },

  async fetchMetrics(_platform, { tokens }): Promise<FetchedMetrics> {
    const me = await account(tokens.accessToken);
    // Pinterest impression and click analytics are not wired yet; see docs/setup/pinterest.md.
    return { followers: me.follower_count ?? null, viewsTotal: null };
  },
};
