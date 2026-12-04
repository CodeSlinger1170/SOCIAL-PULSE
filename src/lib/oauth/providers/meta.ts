import { config } from "../../config";
import type { FetchedMetrics } from "../../platforms/types";
import type { TokenSet } from "../core";
import { providerJson } from "../http";
import type { ConnectableAccount, OAuthProvider } from "../types";

// Pinned Graph API version. Bump deliberately and re-check the field names below.
const GRAPH = "https://graph.facebook.com/v23.0";
const SCOPES = ["pages_show_list", "pages_read_engagement", "instagram_basic"];

interface GraphPage {
  id: string;
  name: string;
  access_token: string;
  instagram_business_account?: { id: string; username?: string };
}

async function graph<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(`${GRAPH}${path}`);
  url.search = new URLSearchParams(params).toString();
  return providerJson<T>("Meta", url);
}

export const meta: OAuthProvider = {
  id: "meta",
  platforms: ["facebook", "instagram"],
  isConfigured: () => !!config.metaAppId && !!config.metaAppSecret,

  authorizeUrl({ state, redirectUri }) {
    const url = new URL("https://www.facebook.com/v23.0/dialog/oauth");
    url.search = new URLSearchParams({
      client_id: config.metaAppId,
      redirect_uri: redirectUri,
      state,
      response_type: "code",
      scope: SCOPES.join(","),
    }).toString();
    return url.toString();
  },

  async exchangeCode({ code, redirectUri }) {
    const short = await graph<{ access_token: string }>("/oauth/access_token", {
      client_id: config.metaAppId,
      client_secret: config.metaAppSecret,
      redirect_uri: redirectUri,
      code,
    });
    // Exchange for a long-lived user token. Page tokens derived from it do not expire on their own.
    const long = await graph<{ access_token: string }>("/oauth/access_token", {
      grant_type: "fb_exchange_token",
      client_id: config.metaAppId,
      client_secret: config.metaAppSecret,
      fb_exchange_token: short.access_token,
    });
    const pages = await graph<{ data?: GraphPage[] }>("/me/accounts", {
      fields: "id,name,access_token,instagram_business_account{id,username}",
      access_token: long.access_token,
    });

    const out: ConnectableAccount[] = [];
    for (const page of pages.data ?? []) {
      const tokens: TokenSet = { accessToken: page.access_token, expiresAt: null, refreshToken: null };
      out.push({
        platform: "facebook",
        externalId: page.id,
        handle: page.name,
        profileUrl: `https://www.facebook.com/${page.id}`,
        tokens,
      });
      const ig = page.instagram_business_account;
      if (ig) {
        out.push({
          platform: "instagram",
          externalId: ig.id,
          handle: ig.username ? `@${ig.username}` : ig.id,
          profileUrl: ig.username ? `https://www.instagram.com/${ig.username}` : null,
          tokens,
        });
      }
    }
    return out;
  },

  async fetchMetrics(platform, { externalId, tokens }): Promise<FetchedMetrics> {
    if (platform === "facebook") {
      const d = await graph<{ followers_count?: number; fan_count?: number }>(`/${externalId}`, {
        fields: "followers_count,fan_count",
        access_token: tokens.accessToken,
      });
      return { followers: d.followers_count ?? d.fan_count ?? null, viewsTotal: null };
    }
    const d = await graph<{ followers_count?: number }>(`/${externalId}`, {
      fields: "followers_count",
      access_token: tokens.accessToken,
    });
    // Instagram view insights are not wired yet; see docs/setup/meta.md.
    return { followers: d.followers_count ?? null, viewsTotal: null };
  },
};
