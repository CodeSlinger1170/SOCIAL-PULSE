import { asc } from "drizzle-orm";
import { getDb } from "./db";
import { socialAccounts, type SocialAccount } from "./db/schema";
import { delta, HOUR_MS, latestValue, type Point } from "./metrics";
import { PLATFORM_INFO } from "./platforms";
import { recentSnapshots } from "./sync";

export type WindowHours = 24 | 48;

export interface AccountCard {
  id: number;
  platform: string;
  platformName: string;
  handle: string;
  profileUrl: string | null;
  authMode: string;
  followers: number | null;
  newFollowers: number | null;
  views: number | null;
  viewsSource: "native" | "derived" | null;
  badge: { label: string; tone: "ok" | "warn" | "error" | "muted" };
  lastSyncedAt: number | null;
  lastError: string | null;
  /** Set when the account needs a fresh sign-in; the card links to reconnect. */
  reconnectUrl: string | null;
}

export interface DashboardData {
  window: WindowHours;
  cards: AccountCard[];
  totals: { followers: number | null; newFollowers: number | null; views: number | null };
}

const HISTORY_HOURS = 7 * 24 + 1;

function badgeFor(account: SocialAccount, collecting: boolean): AccountCard["badge"] {
  if (account.status === "needs_reconnect") return { label: "Reconnect needed", tone: "error" };
  if (account.status === "error") return { label: "Sync error", tone: "error" };
  if (account.authMode === "manual") return { label: "Manual", tone: "muted" };
  if (account.authMode === "scrape") return { label: "Public page", tone: "muted" };
  if (account.authMode === "oauth") return collecting ? { label: "Integration", tone: "warn" } : { label: "Connected", tone: "ok" };
  if (collecting) return { label: "Integration", tone: "warn" };
  return { label: "Public", tone: "ok" };
}

function toPoints(rows: { capturedAt: Date; followers: number | null; viewsTotal: number | null }[], field: "followers" | "viewsTotal"): Point[] {
  return rows.map((r) => ({ capturedAt: r.capturedAt.getTime(), value: r[field] }));
}

export function buildCard(account: SocialAccount, windowHours: WindowHours, now: number): AccountCard {
  const rows = recentSnapshots(account.id, now - HISTORY_HOURS * HOUR_MS);
  const followerPoints = toPoints(rows, "followers");
  const viewPoints = toPoints(rows, "viewsTotal");

  const newFollowers = delta(followerPoints, now, windowHours);

  // Prefer native rolling-window views when the platform reports them; otherwise derive
  // the window from the cumulative total.
  const latest = rows[rows.length - 1];
  const nativeViews = windowHours === 24 ? latest?.views24h : latest?.views48h;
  let views: number | null = null;
  let viewsSource: AccountCard["viewsSource"] = null;
  if (nativeViews !== null && nativeViews !== undefined) {
    views = nativeViews;
    viewsSource = "native";
  } else if (viewPoints.some((p) => p.value !== null)) {
    views = delta(viewPoints, now, windowHours);
    viewsSource = views === null ? null : "derived";
  }

  const collecting = newFollowers === null;
  const info = PLATFORM_INFO[account.platform as keyof typeof PLATFORM_INFO];
  const needsReconnect = account.status === "needs_reconnect";

  return {
    id: account.id,
    platform: account.platform,
    platformName: info?.name ?? account.platform,
    handle: account.handle,
    profileUrl: account.profileUrl,
    authMode: account.authMode,
    followers: latestValue(followerPoints),
    newFollowers,
    views,
    viewsSource,
    badge: badgeFor(account, collecting),
    lastSyncedAt: account.lastSyncedAt?.getTime() ?? null,
    lastError: account.lastError,
    reconnectUrl: needsReconnect ? `/api/oauth/${account.platform}/start` : null,
  };
}

export function getDashboard(windowHours: WindowHours, now = Date.now()): DashboardData {
  const accounts = getDb().select().from(socialAccounts).orderBy(asc(socialAccounts.position), asc(socialAccounts.createdAt), asc(socialAccounts.id)).all();
  const cards = accounts.map((a) => buildCard(a, windowHours, now));
  // A total is null when no card reports that metric, so the UI can show "—" instead of 0.
  const sum = (xs: (number | null)[]): number | null => {
    const known = xs.filter((x): x is number => x !== null);
    return known.length ? known.reduce((a, b) => a + b, 0) : null;
  };
  return {
    window: windowHours,
    cards,
    totals: {
      followers: sum(cards.map((c) => c.followers)),
      newFollowers: sum(cards.map((c) => c.newFollowers)),
      views: sum(cards.map((c) => c.views)),
    },
  };
}
