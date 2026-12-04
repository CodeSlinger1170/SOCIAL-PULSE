import path from "node:path";

// All paths are relative to the working directory unless overridden.
// In Docker, these point at bind-mounted volumes.
export const config = {
  dataDir: process.env.APP_DATA_DIR ?? path.resolve(process.cwd(), "data"),
  secretsDir: process.env.APP_SECRETS_DIR ?? path.resolve(process.cwd(), "secrets"),
  syncIntervalMinutes: Number(process.env.SYNC_INTERVAL_MINUTES ?? 60),
  youtubeApiKey: process.env.YOUTUBE_API_KEY ?? "",
  redditClientId: process.env.REDDIT_CLIENT_ID ?? "",
  redditClientSecret: process.env.REDDIT_CLIENT_SECRET ?? "",
  redditUserAgent: process.env.REDDIT_USER_AGENT ?? "social-pulse/0.1 (self-hosted)",
  /** Sent when fetching public profile pages for the scrape fallback. */
  scrapeUserAgent: process.env.SCRAPE_USER_AGENT ?? "social-pulse/0.1 (self-hosted)",
  /** Public base URL used to build OAuth redirect URIs. Must match what you register with each platform. */
  appBaseUrl: process.env.APP_BASE_URL ?? `http://localhost:${process.env.PORT ?? 3000}`,
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
  metaAppId: process.env.META_APP_ID ?? "",
  metaAppSecret: process.env.META_APP_SECRET ?? "",
  tiktokClientKey: process.env.TIKTOK_CLIENT_KEY ?? "",
  tiktokClientSecret: process.env.TIKTOK_CLIENT_SECRET ?? "",
  pinterestAppId: process.env.PINTEREST_APP_ID ?? "",
  pinterestAppSecret: process.env.PINTEREST_APP_SECRET ?? "",
  /** Minimum minutes between manual refreshes of one account. */
  manualRefreshCooldownMinutes: 5,
} as const;

export const dbPath = () => path.join(config.dataDir, "social-pulse.db");
export const masterKeyPath = () => path.join(config.secretsDir, "master.key");
