import { getDb } from "./db";
import { socialAccounts } from "./db/schema";
import { HOUR_MS } from "./metrics";
import { recentSnapshots } from "./sync";
import { eq } from "drizzle-orm";

export interface HistoryPoint {
  capturedAt: number;
  followers: number | null;
  viewsTotal: number | null;
  source: string;
}

export function getAccountHistory(accountId: number, days: number, now = Date.now()) {
  const account = getDb().select().from(socialAccounts).where(eq(socialAccounts.id, accountId)).get();
  if (!account) return null;
  const points: HistoryPoint[] = recentSnapshots(accountId, now - days * 24 * HOUR_MS).map((r) => ({
    capturedAt: r.capturedAt.getTime(),
    followers: r.followers,
    viewsTotal: r.viewsTotal,
    source: r.source,
  }));
  // Never return stored credentials to the browser.
  const { credentialsCiphertext: _omit, ...safeAccount } = account;
  return { account: safeAccount, points };
}
