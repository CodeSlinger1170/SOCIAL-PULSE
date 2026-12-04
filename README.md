# Social Pulse

A self-hosted dashboard that tracks your social media accounts in one place. Each platform is a card showing followers, new followers, and views over the last 24 or 48 hours.

Social Pulse runs on your own machine or home server, in Docker. Your data stays with you. The app makes no calls except to the platform APIs you configure.

## Features

- Add accounts by handle or URL, then see them on a single dashboard.
- Hourly automatic sync, plus a manual refresh button (5-minute cooldown per account).
- Sign-in connections with refresh tokens stored encrypted. Expired or revoked access shows **Reconnect needed**.
- 24h and 48h windows for new followers and views.
- History page with follower and view charts for 7, 30, or 90 days.
- Local password protection. Accessible from your home network.

## Supported platforms

| Platform | How it connects | Followers | Views (24h / 48h) | Setup |
|---|---|---|---|---|
| YouTube | Sign in with Google (recommended), or public API key | Yes | Yes, when signed in | [guide](docs/setup/youtube.md) |
| Facebook Page | Sign in with Meta | Yes | Not yet | [guide](docs/setup/meta.md) (unverified) |
| Instagram | Sign in with Meta (linked Business/Creator account) | Yes | Not yet | [guide](docs/setup/meta.md) (unverified) |
| TikTok | Sign in with TikTok | Yes | Not yet | [guide](docs/setup/tiktok.md) (unverified) |
| Pinterest | Sign in with Pinterest | Yes | Not yet | [guide](docs/setup/pinterest.md) (unverified) |
| Bluesky | Public lookup | Yes | No | None |
| Reddit | Public, subreddits only | Subscribers | No | [guide](docs/setup/reddit.md) |
| Substack | Manual entry or CSV import | Yes | No | [guide](docs/setup/substack.md) |
| Threads | Not implemented | | | |
| X | Optional, needs your own paid API key. Not implemented | | | |

"Unverified" means the integration follows the platform's documentation but has not been tested against a live app.

## Quick start (Docker)

Requirements: Docker with Compose v2.

```sh
git clone <this-repo-url> social-pulse
cd social-pulse
cp .env.example .env        # then fill in only the platforms you use
docker compose up -d
```

Open `http://localhost:3000` on the host, or `http://<host-ip>:3000` from another device on your home network. The first visit asks you to create a password.

Your data is stored in:

- `./data`: the SQLite database and backups.
- `./secrets`: the encryption key (`master.key`).

Keep both private. Do not commit them to git. They are listed in `.gitignore` and `.dockerignore`.

### Updating

```sh
git pull
docker compose up -d --build
```

### Backups

Copy the `data/` and `secrets/` folders together. The database holds your account list and history, and the key is needed to read any stored credentials. Store the copy somewhere safe, because it gives access to your accounts.

### Linux file permissions

The container runs as user `node` (UID 1000). If your host user has a different UID, the container may be unable to write to `./data` or `./secrets`. Fix it with:

```sh
sudo chown -R 1000:1000 data secrets
```

## Configuration

All settings are optional except where a platform needs them. See [.env.example](.env.example).

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | Port on the host |
| `SYNC_INTERVAL_MINUTES` | `60` | How often accounts sync |
| `APP_BASE_URL` | `http://localhost:3000` | OAuth redirect base. Connect from localhost. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | | YouTube sign-in |
| `META_APP_ID`, `META_APP_SECRET` | | Facebook and Instagram sign-in |
| `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` | | TikTok sign-in |
| `PINTEREST_APP_ID`, `PINTEREST_APP_SECRET` | | Pinterest sign-in |
| `YOUTUBE_API_KEY` | | YouTube public lookup |
| `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET`, `REDDIT_USER_AGENT` | | Reddit accounts |

## Privacy and security

- No telemetry, analytics, or third-party tracking.
- Only the platform APIs you configure are contacted.
- Passwords are hashed with scrypt. Sessions are random tokens, stored only as hashes.
- Stored credentials are encrypted with AES-256-GCM. The key is kept separate from the database.
- The dashboard is served over plain HTTP on your LAN. Your password and session cookie cross the network unencrypted, so use it only on a network you trust. Do not forward the port to the internet.
- If someone gets both your `data/` and `secrets/` folders, they can read your data. Protect the whole folder.

## Development

Requirements: Node.js 22 or newer.

```sh
npm ci
npm run dev        # http://localhost:3000
npm test           # unit tests
npm run typecheck
npm run build && npm start
```

Project layout:

- `src/lib/platforms/`: one adapter per platform. Add a platform by writing one adapter and registering it in `index.ts`.
- `src/lib/metrics.ts`: window and delta math. Pure, and covered by tests.
- `src/lib/sync.ts`: fetching, snapshot storage, and refresh rules.
- `src/app/`: pages and API routes.

## License

MIT. See [LICENSE](LICENSE).
