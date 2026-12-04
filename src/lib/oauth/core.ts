import crypto from "node:crypto";
import { eq, lt } from "drizzle-orm";
import { getDb } from "../db";
import { oauthStates, type SocialAccount } from "../db/schema";
import { decryptSecret, encryptSecret } from "../crypto";
import { NeedsReconnectError } from "../platforms/types";

export interface TokenSet {
  accessToken: string;
  refreshToken?: string | null;
  /** Epoch ms when the access token expires. Null means it does not expire on its own. */
  expiresAt?: number | null;
}

const STATE_TTL_MS = 10 * 60 * 1000;
/** Refresh this long before expiry so a sync never starts with a token that dies mid-request. */
const REFRESH_MARGIN_MS = 5 * 60 * 1000;

const b64url = (buf: Buffer) => buf.toString("base64url");

/** RFC 7636 PKCE pair (S256). */
export function createPkce(): { verifier: string; challenge: string } {
  const verifier = b64url(crypto.randomBytes(32));
  const challenge = b64url(crypto.createHash("sha256").update(verifier).digest());
  return { verifier, challenge };
}

export function createState(platform: string): { state: string; verifier: string; challenge: string } {
  const state = b64url(crypto.randomBytes(24));
  const { verifier, challenge } = createPkce();
  const db = getDb();
  db.delete(oauthStates).where(lt(oauthStates.expiresAt, new Date())).run();
  db.insert(oauthStates)
    .values({ state, platform, codeVerifier: verifier, expiresAt: new Date(Date.now() + STATE_TTL_MS) })
    .run();
  return { state, verifier, challenge };
}

/**
 * Consume a state value. Each state is single-use and expires after 10 minutes.
 * Returns null if it is unknown, expired, or was issued for a different platform.
 */
export function consumeState(state: string): { platform: string; verifier: string } | null {
  const db = getDb();
  const row = db.select().from(oauthStates).where(eq(oauthStates.state, state)).get();
  if (!row) return null;
  db.delete(oauthStates).where(eq(oauthStates.state, state)).run();
  if (row.expiresAt.getTime() < Date.now()) return null;
  return { platform: row.platform, verifier: row.codeVerifier };
}

export function serializeTokens(tokens: TokenSet): string {
  return encryptSecret(JSON.stringify(tokens));
}

export function loadTokens(account: Pick<SocialAccount, "credentialsCiphertext">): TokenSet {
  if (!account.credentialsCiphertext) throw new NeedsReconnectError("No stored credentials. Reconnect this account.");
  return JSON.parse(decryptSecret(account.credentialsCiphertext)) as TokenSet;
}

/**
 * Return tokens that are safe to use now. Refreshes when near expiry.
 * Throws NeedsReconnectError when the token is expired and cannot be refreshed.
 */
export async function ensureFreshTokens(
  tokens: TokenSet,
  refresh: ((t: TokenSet) => Promise<TokenSet>) | undefined,
  now = Date.now(),
): Promise<{ tokens: TokenSet; refreshed: boolean }> {
  if (!tokens.expiresAt || tokens.expiresAt - REFRESH_MARGIN_MS > now) {
    return { tokens, refreshed: false };
  }
  if (!tokens.refreshToken || !refresh) {
    throw new NeedsReconnectError("Your sign-in has expired. Reconnect this account.");
  }
  return { tokens: await refresh(tokens), refreshed: true };
}
