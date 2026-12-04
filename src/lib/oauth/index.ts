import { google } from "./providers/google";
import { meta } from "./providers/meta";
import { pinterest } from "./providers/pinterest";
import { tiktok } from "./providers/tiktok";
import type { OAuthPlatformId, OAuthProvider } from "./types";

export const OAUTH_PROVIDERS: OAuthProvider[] = [google, meta, tiktok, pinterest];

export function providerForPlatform(platform: string): OAuthProvider | undefined {
  return OAUTH_PROVIDERS.find((p) => p.platforms.includes(platform as OAuthPlatformId));
}

export function isOAuthPlatform(platform: string): platform is OAuthPlatformId {
  return !!providerForPlatform(platform);
}
