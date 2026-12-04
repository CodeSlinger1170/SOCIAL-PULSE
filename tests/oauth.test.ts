import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { ensureFreshTokens, type TokenSet } from "@/lib/oauth/core";
import { windowedViews } from "@/lib/oauth/providers/google";
import { NeedsReconnectError } from "@/lib/platforms/types";

describe("PKCE S256", () => {
  // RFC 7636 appendix B test vector.
  it("derives the documented challenge from the documented verifier", () => {
    const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
    const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
    expect(challenge).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  });
});

describe("ensureFreshTokens", () => {
  const now = Date.UTC(2026, 11, 2, 12, 0, 0);
  const refresh = async (t: TokenSet): Promise<TokenSet> => ({ ...t, accessToken: "new", expiresAt: now + 3600_000 });

  it("returns tokens unchanged when they are not near expiry", async () => {
    const t: TokenSet = { accessToken: "a", refreshToken: "r", expiresAt: now + 60 * 60_000 };
    const out = await ensureFreshTokens(t, refresh, now);
    expect(out).toEqual({ tokens: t, refreshed: false });
  });

  it("refreshes when inside the 5-minute margin", async () => {
    const t: TokenSet = { accessToken: "a", refreshToken: "r", expiresAt: now + 2 * 60_000 };
    const out = await ensureFreshTokens(t, refresh, now);
    expect(out.refreshed).toBe(true);
    expect(out.tokens.accessToken).toBe("new");
  });

  it("never expires tokens that have no expiry (Meta page tokens)", async () => {
    const t: TokenSet = { accessToken: "a", expiresAt: null };
    expect((await ensureFreshTokens(t, refresh, now)).refreshed).toBe(false);
  });

  it("requires reconnect when expired and there is no refresh token", async () => {
    const t: TokenSet = { accessToken: "a", refreshToken: null, expiresAt: now - 1000 };
    await expect(ensureFreshTokens(t, refresh, now)).rejects.toBeInstanceOf(NeedsReconnectError);
  });

  it("requires reconnect when the platform has no refresh path", async () => {
    const t: TokenSet = { accessToken: "a", refreshToken: "r", expiresAt: now - 1000 };
    await expect(ensureFreshTokens(t, undefined, now)).rejects.toBeInstanceOf(NeedsReconnectError);
  });
});

describe("windowedViews (YouTube day rows)", () => {
  const today = new Date(Date.UTC(2026, 11, 2, 15, 0, 0));

  it("sums yesterday and today for the 24h window", () => {
    const rows: [string, number][] = [
      ["2026-11-30", 900],
      ["2026-12-01", 100],
      ["2026-12-02", 40],
    ];
    // 48h covers three calendar days, so the 900 from Nov 30 is included there only.
    expect(windowedViews(rows, today)).toEqual({ views24h: 140, views48h: 1040 });
  });

  it("sums three calendar days for the 48h window", () => {
    const rows: [string, number][] = [
      ["2026-11-30", 50],
      ["2026-12-01", 100],
      ["2026-12-02", 40],
    ];
    expect(windowedViews(rows, today)).toEqual({ views24h: 140, views48h: 190 });
  });

  it("returns null when the report has no rows", () => {
    expect(windowedViews([], today)).toEqual({ views24h: null, views48h: null });
  });
});
