import type { FetchedMetrics, PlatformId } from "../platforms/types";
import type { TokenSet } from "./core";

export type OAuthPlatformId = Extract<PlatformId, "youtube" | "facebook" | "instagram" | "tiktok" | "pinterest">;

/** An account a user can connect, discovered during the OAuth exchange. */
export interface ConnectableAccount {
  platform: OAuthPlatformId;
  externalId: string;
  handle: string;
  profileUrl: string | null;
  tokens: TokenSet;
}

export interface OAuthProvider {
  id: string;
  platforms: OAuthPlatformId[];
  isConfigured(): boolean;
  authorizeUrl(args: { state: string; challenge: string; redirectUri: string }): string;
  exchangeCode(args: { code: string; verifier: string; redirectUri: string }): Promise<ConnectableAccount[]>;
  /** Present only when the platform issues refresh tokens. */
  refresh?(tokens: TokenSet): Promise<TokenSet>;
  fetchMetrics(platform: OAuthPlatformId, account: { externalId: string; tokens: TokenSet }): Promise<FetchedMetrics>;
}
