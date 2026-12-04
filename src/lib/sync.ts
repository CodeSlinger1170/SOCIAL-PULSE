import { and, desc, eq, gte, inArray } from "drizzle-orm";
import { config } from "./config";
import { ensureFreshTokens, loadTokens, serializeTokens } from "./oauth/core";
import { providerForPlatform } from "./oauth";
import { getDb } from "./db";
import { metricSnapshots, socialAccounts, syncRuns, type SocialAccount } from "./db/schema";
import { hourBucket } from "./metrics";
import { getAdapter, getScrapeAdapter, NeedsReconnectError, PlatformError, type FetchedMetrics } from "./platforms";
import type { OAuthPlatformId } from "./oauth/types";

export class RateLimitedError extends Error {}

const inFlight = new Set<number>();

export type SnapshotSource = "native" | "manual" | "import";

/** Insert or update the snapshot for the current hour (idempotent within an hour). */
export function upsertSnapshot(
  accountId: number,
  values: Partial<Omit<FetchedMetrics, "raw">> & { followers: number | null; source: SnapshotSource; raw?: unknown },
  now = Date.now(),
): void {
  const row = {
    accountId,
    capturedAt: new Date(hourBucket(now)),
    followers: values.followers,
    following: values.following ?? null,
    posts: values.posts ?? null,
    viewsTotal: values.viewsTotal ?? null,
    views24h: values.views24h ?? null,
    views48h: values.views48h ?? null,
    source: values.source,
    rawPayload: values.raw === undefined ? null : JSON.stringify(values.raw),
  };
  const { accountId: _a, capturedAt: _c, ...updates } = row;
  getDb()
    .insert(metricSnapshots)
    .values(row)
    .onConflictDoUpdate({ target: [metricSnapshots.accountId, metricSnapshots.capturedAt], set: updates })
    .run();
}

function statusAfterSuccess(account: SocialAccount): string {
  switch (account.authMode) {
    case "manual": return "manual";
    case "oauth": return "connected";
    default: return "public";
  }
}

async function fetchForAccount(account: SocialAccount): Promise<FetchedMetrics> {
  if (account.authMode === "oauth") {
    const provider = providerForPlatform(account.platform);
    if (!provider) throw new PlatformError(`No sign-in provider for ${account.platform}.`);
    const stored = loadTokens(account);
    const { tokens, refreshed } = await ensureFreshTokens(stored, provider.refresh?.bind(provider));
    if (refreshed) {
      getDb()
        .update(socialAccounts)
        .set({ credentialsCiphertext: serializeTokens(tokens) })
        .where(eq(socialAccounts.id, account.id))
        .run();
    }
    return provider.fetchMetrics(account.platform as OAuthPlatformId, { externalId: account.externalId ?? "", tokens });
  }
  if (account.authMode === "scrape") {
    const adapter = getScrapeAdapter(account.platform);
    if (!adapter) throw new PlatformError(`${account.platform} does not support public page tracking.`);
    return adapter.fetchMetrics({ externalId: account.externalId ?? account.handle, handle: account.handle });
  }
  return getAdapter(account.platform).fetchMetrics({
    externalId: account.externalId ?? account.handle,
    handle: account.handle,
  });
}

/** Fetch and store one account's metrics. Errors are recorded on the account, not thrown. */
export async function syncAccount(accountId: number): Promise<{ ok: boolean; error?: string }> {
  if (inFlight.has(accountId)) return { ok: false, error: "A sync is already running for this account." };
  const db = getDb();
  const account = db.select().from(socialAccounts).where(eq(socialAccounts.id, accountId)).get();
  if (!account) return { ok: false, error: "Account not found." };
  if (account.authMode === "manual") return { ok: true };

  inFlight.add(accountId);
  const startedAt = Date.now();
  const run = db.insert(syncRuns).values({ accountId, startedAt: new Date(startedAt), status: "running" }).returning().get();
  try {
    const metrics = await fetchForAccount(account);
    upsertSnapshot(accountId, { ...metrics, source: "native" }, startedAt);
    db.update(socialAccounts)
      .set({ lastError: null, lastSyncedAt: new Date(startedAt), status: statusAfterSuccess(account) })
      .where(eq(socialAccounts.id, accountId))
      .run();
    db.update(syncRuns).set({ status: "ok", finishedAt: new Date() }).where(eq(syncRuns.id, run.id)).run();
    return { ok: true };
  } catch (err) {
    const needsReconnect = err instanceof NeedsReconnectError;
    let message = "Unknown error";
    if (err instanceof PlatformError || needsReconnect) message = err.message;
    else if (err instanceof Error) message = `Unexpected error: ${err.message}`;
    db.update(socialAccounts)
      .set({ status: needsReconnect ? "needs_reconnect" : "error", lastError: message })
      .where(eq(socialAccounts.id, accountId))
      .run();
    db.update(syncRuns).set({ status: "error", errorMessage: message, finishedAt: new Date() }).where(eq(syncRuns.id, run.id)).run();
    return { ok: false, error: message };
  } finally {
    inFlight.delete(accountId);
  }
}

/** Manual refresh from the UI, rate limited per account. */
export async function refreshAccount(accountId: number): Promise<{ ok: boolean; error?: string }> {
  const account = getDb().select().from(socialAccounts).where(eq(socialAccounts.id, accountId)).get();
  if (!account) return { ok: false, error: "Account not found." };
  const cooldownMs = config.manualRefreshCooldownMinutes * 60_000;
  if (account.lastSyncedAt && Date.now() - account.lastSyncedAt.getTime() < cooldownMs) {
    throw new RateLimitedError(`Refreshed recently. Try again in a few minutes.`);
  }
  return syncAccount(accountId);
}

const SCRAPE_BACKOFF_THRESHOLD = 3;
const SCRAPE_BACKOFF_MAX_MS = 24 * 60 * 60_000;

/**
 * Minimum wait before retrying a scraped account after `failures` consecutive failed runs.
 * Zero means no backoff. Each failure past the threshold doubles the wait, up to 24 hours.
 */
export function scrapeRetryDelayMs(failures: number, intervalMs: number): number {
  if (failures < SCRAPE_BACKOFF_THRESHOLD) return 0;
  return Math.min(intervalMs * 2 ** (failures - SCRAPE_BACKOFF_THRESHOLD + 1), SCRAPE_BACKOFF_MAX_MS);
}

/** Counts consecutive failed runs, newest first. Runs still in progress are ignored. */
export function failureStreak(runs: { status: string; startedAt: number }[]): { failures: number; lastAttemptAt: number | null } {
  let failures = 0;
  let lastAttemptAt: number | null = null;
  for (const run of runs) {
    if (run.status === "running") continue;
    lastAttemptAt ??= run.startedAt;
    if (run.status !== "error") break;
    failures++;
  }
  return { failures, lastAttemptAt };
}

/** True if a scraped account failed repeatedly and its backoff window has not passed yet. */
function scrapeBackedOff(accountId: number, intervalMs: number, now: number): boolean {
  const runs = getDb()
    .select({ status: syncRuns.status, startedAt: syncRuns.startedAt })
    .from(syncRuns)
    .where(eq(syncRuns.accountId, accountId))
    .orderBy(desc(syncRuns.id))
    .limit(20)
    .all();
  const { failures, lastAttemptAt } = failureStreak(runs.map((r) => ({ status: r.status, startedAt: r.startedAt.getTime() })));
  const delay = scrapeRetryDelayMs(failures, intervalMs);
  return delay > 0 && lastAttemptAt !== null && now - lastAttemptAt < delay;
}

/**
 * Sync every automatic account whose interval has elapsed. Accounts needing reconnection are skipped.
 * Scraped accounts that keep failing back off, so blocked pages are not hit every hour.
 * Returns the number of accounts synced.
 */
export async function syncDueAccounts(now = Date.now()): Promise<number> {
  const intervalMs = config.syncIntervalMinutes * 60_000;
  const due = getDb()
    .select({ id: socialAccounts.id, authMode: socialAccounts.authMode, lastSyncedAt: socialAccounts.lastSyncedAt })
    .from(socialAccounts)
    .where(and(inArray(socialAccounts.authMode, ["public", "oauth", "scrape"]), inArray(socialAccounts.status, ["public", "connected", "error"])))
    .all()
    .filter((a) => !a.lastSyncedAt || now - a.lastSyncedAt.getTime() >= intervalMs - 60_000);
  let synced = 0;
  for (const a of due) {
    if (a.authMode === "scrape" && scrapeBackedOff(a.id, intervalMs, now)) continue;
    await syncAccount(a.id);
    synced++;
  }
  return synced;
}

/** Snapshots newer than `since`, oldest first. */
export function recentSnapshots(accountId: number, since: number) {
  return getDb()
    .select()
    .from(metricSnapshots)
    .where(and(eq(metricSnapshots.accountId, accountId), gte(metricSnapshots.capturedAt, new Date(since))))
    .orderBy(metricSnapshots.capturedAt)
    .all();
}

export function latestSyncRun(accountId: number) {
  return getDb().select().from(syncRuns).where(eq(syncRuns.accountId, accountId)).orderBy(desc(syncRuns.id)).limit(1).get();
}
