# Tech Spec: Social Pulse

**Status:** Draft v1
**License:** MIT
**Written for:** the maintainer and open-source contributors.

## 1. Overview

Social Pulse is a self-hosted web dashboard. A single user adds the social media accounts they own across major platforms. Each platform appears as a card showing the handle, total followers or subscribers, new followers in the last 24-48 hours, and views in the last 24-48 hours.

The app runs as a Docker container on the user's own machine or home server. It is open source under the MIT license.

**Goals**
- Add and remove accounts for supported platforms in a few clicks.
- Show one comparable summary across all accounts.
- Refresh metrics automatically every hour, with a manual refresh option.
- Run with zero recurring cost for the maintainer and for the user.
- Make it easy for contributors to add platforms.

**Non-goals (MVP)**
- Access from outside the home network (no tunnels, VPN setup, or public exposure). Access from devices on the home LAN is supported.
- Multi-user accounts or hosted SaaS operation.
- Posting or scheduling content.
- Competitor analysis or audience demographics.
- Native mobile apps.
- Unofficial or scraped data sources.
- Telemetry of any kind.

## 2. Users and Operating Model

- **Single user per installation.** Each person runs their own copy.
- **The user owns every account they add.** OAuth connections are only made to accounts the user controls.
- **The user supplies their own platform credentials.** The project ships no OAuth client IDs or secrets. Each user registers developer apps on each platform and enters the credentials in `.env`.
- **Data stays local.** The only outbound traffic is calls to platform APIs that the user configured.

## 3. Platform Data Access

| Platform | Access path | Total followers/subs | Views in period | MVP status |
|---|---|---|---|---|
| YouTube | YouTube Data API v3 and YouTube Analytics API (OAuth) | Yes | Yes | Included |
| Instagram | Meta Graph API, Business/Creator accounts | Yes | Yes (Insights) | Included |
| Facebook Pages | Meta Graph API, Page insights | Yes | Yes | Included |
| Threads | Threads API | To verify | To verify | Included if fields confirmed in M0 |
| TikTok | TikTok for Developers API | Yes | Partial (aggregated per video) | Included |
| Reddit | Reddit Data API (OAuth) | Subreddit subscribers, user karma | Limited | Included |
| Pinterest | Pinterest API v5 | Yes | Yes | Included |
| Bluesky | AT Protocol public API | Yes | No | Included (no auth needed) |
| Substack | Publisher API (publisher API key); CSV import as fallback | Yes | Proxy only (reactions and comments) | Included |
| X | X API (paid) | Yes | Limited | Optional adapter, user supplies a paid key |

**Metric derivation**
- Where a platform provides a period metric natively, store it as native.
- Otherwise compute new followers from snapshots: `new_followers_24h = followers(now) - followers(now - 24h)`.
- Every metric shows its source (native or derived) and freshness.

**Cold start.** Deltas for the first 24-48 hours after an account is added are unavailable until enough history exists. Backfill from native analytics where possible. Otherwise show "Collecting data" with the hours remaining.

## 4. Functional Requirements

**FR-1 Accounts**
- Add an account by choosing a platform and entering a handle or profile URL.
- Validate the handle against the platform and store the canonical external ID.
- Connect an account via OAuth where the platform requires it.
- Remove an account, including its stored tokens and history.

**FR-2 Dashboard**
- Grid of cards, one per account.
- Each card shows: platform name and logo, handle, avatar, total followers or subscribers, new followers (24h and 48h), views (24h and 48h), last synced time, and a status badge.
- Status badges: `Connected`, `Public`, `Collecting data`, `Needs reconnect`, `Sync error`.
- A 24h / 48h toggle applies to all cards.
- Summary row: total followers, total new followers, total views.

**FR-3 Sync**
- Automatic sync every hour per account.
- Manual refresh per account, rate-limited.
- Failures are recorded per account and shown on that card only.

**FR-4 History**
- Clicking a card shows a chart of followers and views over 7-30 days.

**FR-5 Local authentication**
- On first start, the user creates a local password.
- All pages and API routes require an authenticated session, even on the LAN.

## 5. Security

**Credentials and tokens**
- OAuth tokens and API keys are encrypted at rest with AES-256-GCM before being written to the database.
- The encryption key is stored **separately from the database**, in `./secrets/master.key` with `0600` permissions. It is not stored in `./data`.
- Tokens are never logged.
- Platform passwords are never requested. Logged-in pages are never scraped.
- Minimum OAuth scopes per platform.

**Repository hygiene**
- `.gitignore` excludes: `data/`, `secrets/`, `.env`, `*.db`, `*.db-wal`, `*.db-shm`, `backups/`.
- `.dockerignore` excludes the same paths, so no local data or `.env` can be baked into a published image.
- `gitleaks` runs as a pre-commit hook and in CI.
- The repository contains no user data. Test fixtures use fake tokens.

**Backups**
- Backups include the encrypted database. The key is not included by default.
- Backups are stored in `./data/backups`. The documentation states that a backup, together with the key, gives access to the user's accounts, so both must be protected.

**Threat model.** This protects against leaked or copied database files. It does not protect against malware running as the user on the host. The README states this plainly.

**Network**
- The container listens on port 3000. `docker-compose.yml` publishes it on the host's LAN interface, so other devices on the home network can open the dashboard.
- The LAN port is configurable in `.env`. It is not exposed to the internet by default, and the docs do not describe router port forwarding, tunnels, or VPN setup.
- Traffic between LAN devices and the host is plain HTTP in MVP. The local password and session cookie therefore travel unencrypted on the LAN. See open item 4 in section 17.

## 6. Architecture

```
Host machine (user's own)
┌────────────────────────────────────────────┐
│ docker compose                             │
│  ┌──────────────────────────────────────┐  │
│  │ social-pulse container               │  │
│  │  - Next.js UI and API (port 3000)    │  │
│  │  - in-process hourly sync (cron)     │  │
│  │  - SQLite database file              │  │
│  └──────────────┬───────────────────────┘  │
│                 ▼                          │
│   ./data (database, backups)               │
│   ./secrets (master.key)                   │
└────────────────────────────────────────────┘
Devices on home LAN ──► http://<host-ip>:3000
Container ──► platform APIs (outbound HTTPS only)
```

**Adapter interface.** Each platform is a self-contained module.

```ts
interface PlatformAdapter {
  platform: Platform;
  validateHandle(handle: string): Promise<{ externalId: string; canonicalHandle: string } | null>;
  fetchPublic?(externalId: string): Promise<MetricSnapshot>;
  fetchConnected?(account: ConnectedAccount): Promise<MetricSnapshot>;
  refreshToken?(account: ConnectedAccount): Promise<TokenSet>;
}
```

Adding a platform means adding one adapter, with recorded fixture tests and no changes to the core.

## 7. Technology Stack

**Frontend**
- React with TypeScript, via Next.js (App Router).
- Tailwind CSS with shadcn/ui.
- Recharts for sparklines and history charts.
- TanStack Query for data fetching and caching.
- React Hook Form with Zod for forms.

**Backend**
- Node.js 22 LTS with TypeScript. Next.js route handlers serve the API.
- SQLite, with Drizzle ORM and migrations.
- Session-based local auth with httpOnly cookies.
- In-process cron (node-cron) for hourly sync.
- Zod schemas shared between client and server.
- Structured logging. Tokens redacted from logs.

**Tooling**
- pnpm workspace.
- Vitest for unit and integration tests.
- MSW for recorded platform fixtures.
- Playwright for end-to-end tests.
- ESLint and Prettier.

## 8. Data Model

```
users
  id, password_hash, created_at

social_accounts
  id, platform, handle, profile_url,
  external_id,
  auth_mode,              -- 'public' | 'oauth' | 'api_key'
  credentials_ciphertext, -- encrypted tokens or keys (nullable)
  token_expires_at,
  status,                 -- connected | public | needs_reconnect | error
  last_synced_at, created_at

metric_snapshots
  id, account_id, captured_at,
  followers, following, posts,
  views_total,            -- cumulative, when the platform provides it
  raw_payload (json)      -- pruned after 30 days

daily_metrics
  account_id, date,
  followers_end, new_followers, views,
  source                  -- 'native' | 'derived'

sync_runs
  id, account_id, started_at, finished_at, status, error_message
```

Indexes: `(account_id, captured_at)` on snapshots; `(account_id, date)` on daily metrics.

## 9. API Surface

```
POST   /api/setup                          create local password (first run only)
POST   /api/session                        log in
DELETE /api/session                        log out

GET    /api/accounts                       list accounts with latest metrics
POST   /api/accounts                       add account { platform, handle }
DELETE /api/accounts/:id                   remove account
POST   /api/accounts/:id/sync              manual refresh (rate-limited)
GET    /api/accounts/:id/history?days=30   time series

GET    /api/dashboard?window=24h|48h       cards and summary totals
GET    /api/oauth/:platform/start          begin OAuth
GET    /api/oauth/:platform/callback       complete OAuth, store encrypted tokens
```

## 10. Ingestion Pipeline

```
Hourly cron (in-process)
   └─> for each account due for sync, run its job
         1. Refresh token if near expiry
         2. Fetch profile and insights from the adapter
         3. Normalize to the common shape
         4. Insert metric_snapshot
         5. Recompute today's daily_metrics
         6. Update account status and last_synced_at
```

**Resilience**
- Exponential backoff on 429 and 5xx responses.
- Track quota use per platform. YouTube's daily unit quota is the most likely to limit sync.
- Idempotent jobs: re-running a sync for the same hour creates no duplicate snapshot.
- One failing platform never blocks the others.

## 11. Distribution and Deployment

- **Images:** multi-arch (`linux/amd64`, `linux/arm64`), built by GitHub Actions and published to GitHub Container Registry.
- **Install:**
  1. Download `docker-compose.yml` and `.env.example`.
  2. Copy `.env.example` to `.env` and enter the platform credentials the user wants to use.
  3. Run `docker compose up -d`.
  4. Open `http://localhost:3000` on the host, or `http://<host-ip>:3000` from another device on the LAN, and create the local password.
- **Updates:** `docker compose pull && docker compose up -d`. Migrations run on startup.
- **Cost:** $0 for the maintainer (public repo, GitHub Actions, GHCR) and $0 for the user, apart from any paid platform API the user chooses.

## 12. Open-Source Project

- **License:** MIT, Copyright (c) 2026 Asian Dad Energy. The `LICENSE` file is in the repository root.
- **Documentation:** `README.md` (overview, install, privacy statement), `docs/setup/<platform>.md` (how to register a developer app for each platform), `CONTRIBUTING.md` (adapter guide and test fixtures), `SECURITY.md` (how to report vulnerabilities).
- **CI (GitHub Actions):** lint, type-check, unit and integration tests, end-to-end tests, image build for both architectures, `gitleaks` scan.
- **Dependency management:** Dependabot enabled. Dependency licenses checked for MIT compatibility.
- **Issue and PR templates:** bug report, platform request, adapter contribution.

## 13. Testing Strategy

- **Adapter contract tests:** each adapter tested against recorded fixtures, so contributors can run them without live credentials.
- **Delta logic:** unit tests for 24h and 48h calculations, including snapshot gaps and cold start.
- **Crypto:** tests for encrypt and decrypt round trips, and for a missing or wrong key.
- **Integration:** sync pipeline against a temporary SQLite file.
- **End-to-end:** Playwright tests for setup, login, add account, dashboard, and error states.

## 14. Non-Functional Requirements

- **Freshness:** hourly sync for all accounts, plus manual refresh.
- **Performance:** dashboard loads in under 2 seconds with 15 accounts, read from the local database only.
- **Accessibility:** WCAG 2.1 AA.
- **Footprint:** the container should run comfortably on a Raspberry Pi 4 with 2 GB RAM.

## 15. Milestones

| Phase | Scope | Exit criteria |
|---|---|---|
| **M0: API spike (1 week)** | Confirm access path, fields, quotas, and redirect-URI rules for each platform. Start app-review applications. Confirm Threads fields. | Written access matrix. Go/no-go per platform. |
| **M1: Core (2-3 weeks)** | Project scaffold, SQLite and migrations, local auth, encryption module, public-lookup adapters (Bluesky, YouTube public, Reddit), account CRUD, dashboard cards, hourly sync. | Public accounts show followers and derived deltas. |
| **M2: Connected accounts (2-3 weeks)** | OAuth for YouTube, Meta, TikTok, Pinterest. Native views. Token refresh and reconnect flow. Substack Publisher API key and CSV import. | Native views appear for connected accounts. |
| **M3: History and polish (1-2 weeks)** | History charts, 24h/48h toggle, summary row, error states, backups. | Feature-complete for private testing. |
| **M4: Packaging (1 week)** | Dockerfile, multi-arch build, `docker-compose.yml`, `.env.example`, setup docs per platform. | Fresh machine install works from the README alone. |
| **M5: Open-source release (1 week)** | `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, CI, templates, secret scanning. | Public repo and first GHCR release published. |

## 16. Decisions

| Decision | Choice |
|---|---|
| License | MIT |
| Deployment | Self-hosted Docker on the user's machine or home server |
| LinkedIn | Dropped from scope |
| Access | LAN access supported. Access from outside the home network not supported. |
| Database | SQLite |
| Scheduler | In-process hourly cron |
| Substack | Publisher API key, CSV import as fallback. No scraping. |
| X | Optional adapter, user supplies a paid key |
| Authentication | Local password, created on first run |
| Encryption key location | `./secrets/master.key`, separate from the database |

## 17. Remaining Items

1. **Threads fields and approval**, to confirm in M0.
2. **Per-platform redirect-URI rules** for localhost and LAN addresses, to confirm in M0 and document in `docs/setup/`. Some platforms may require HTTPS redirect URIs, which would conflict with plain-HTTP LAN access.
3. **Substack Publisher API** availability and terms, to confirm in M0.
4. **LAN transport encryption.** Choose one before M2: (a) accept plain HTTP on the trusted home LAN and document the risk; (b) serve HTTPS with a self-signed certificate generated on first run and stored in `./secrets`; or (c) require HTTPS through a reverse proxy the user configures. Option (b) is the recommended default.

**Verification note:** platform APIs, quotas, and review rules change often. Confirm each row in section 3 against current developer documentation during M0.
