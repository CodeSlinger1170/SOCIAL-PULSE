import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  passwordHash: text("password_hash").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
});

export const sessions = sqliteTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
});

export const socialAccounts = sqliteTable("social_accounts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  platform: text("platform").notNull(),
  handle: text("handle").notNull(),
  profileUrl: text("profile_url"),
  externalId: text("external_id"),
  // 'public' = read via a public endpoint; 'manual' = user enters counts;
  // 'scrape' = follower count read from the public profile page; 'oauth' = signed-in API.
  authMode: text("auth_mode").notNull(),
  credentialsCiphertext: text("credentials_ciphertext"),
  status: text("status").notNull().default("public"),
  lastError: text("last_error"),
  lastSyncedAt: integer("last_synced_at", { mode: "timestamp_ms" }),
  // Dashboard order, set by drag and drop. Lower comes first.
  position: integer("position").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [uniqueIndex("social_accounts_platform_handle").on(t.platform, t.handle)]);

export const metricSnapshots = sqliteTable("metric_snapshots", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  accountId: integer("account_id").notNull().references(() => socialAccounts.id, { onDelete: "cascade" }),
  // Truncated to the hour so re-running a sync in the same hour is idempotent.
  capturedAt: integer("captured_at", { mode: "timestamp_ms" }).notNull(),
  followers: integer("followers"),
  following: integer("following"),
  posts: integer("posts"),
  // Cumulative lifetime views, when the platform reports them.
  viewsTotal: integer("views_total"),
  // Rolling-window views the platform reports natively (e.g. YouTube Analytics).
  views24h: integer("views_24h"),
  views48h: integer("views_48h"),
  source: text("source").notNull(),
  rawPayload: text("raw_payload"),
}, (t) => [
  uniqueIndex("metric_snapshots_account_hour").on(t.accountId, t.capturedAt),
  index("metric_snapshots_account_time").on(t.accountId, t.capturedAt),
]);

// Short-lived OAuth state: one row per in-progress connect, deleted on use.
export const oauthStates = sqliteTable("oauth_states", {
  state: text("state").primaryKey(),
  platform: text("platform").notNull(),
  codeVerifier: text("code_verifier").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
});

export const syncRuns = sqliteTable("sync_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  accountId: integer("account_id").notNull().references(() => socialAccounts.id, { onDelete: "cascade" }),
  startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
  status: text("status").notNull(),
  errorMessage: text("error_message"),
});

export type SocialAccount = typeof socialAccounts.$inferSelect;
export type MetricSnapshot = typeof metricSnapshots.$inferSelect;
