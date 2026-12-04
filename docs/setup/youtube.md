# YouTube setup

Social Pulse can read your YouTube channel in two ways:

- **Connect (recommended):** sign in with Google and approve read access. You get exact subscriber counts and views for the last 24 and 48 hours. This needs a Google OAuth client.
- **API key (public lookup):** any public channel's subscriber count. No sign-in, but no views, and counts can be rounded by YouTube.

## Option 1: Connect your channel (OAuth)

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and create a project.
2. Enable **YouTube Data API v3** and **YouTube Analytics API** for that project.
3. Go to **APIs & Services → OAuth consent screen**.
   - User type: **External**.
   - Add the scopes `youtube.readonly` and `yt-analytics.readonly`.
   - While the app is in *Testing*, add your own Google account under **Test users**.
4. Go to **APIs & Services → Credentials → Create credentials → OAuth client ID**.
   - Application type: **Web application**.
   - Authorized redirect URI: `http://localhost:3000/api/oauth/callback`
     (use your `APP_BASE_URL` plus `/api/oauth/callback` if you changed it).
5. Copy the client ID and secret into `.env`:

   ```
   GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=your-client-secret
   ```

6. Restart the container: `docker compose up -d`.
7. Open `http://localhost:3000`, choose **YouTube → Connect YouTube**, and approve access.

**Notes**
- Connect from `http://localhost:3000` on the host. Google does not accept plain-HTTP redirect URIs on LAN addresses, and your login cookie is only valid for the host name you signed in with.
- Your first channel is used if the Google account owns several.
- YouTube Analytics data can lag by a day or two, so the most recent days may show lower views.
- Refresh tokens are stored encrypted. If Google revokes access, the card shows **Reconnect needed**.

## Option 2: API key (public lookup)

1. In the same Google Cloud project, go to **APIs & Services → Credentials → Create credentials → API key**.
2. Optionally restrict it to the YouTube Data API v3.
3. Put it in `.env`:

   ```
   YOUTUBE_API_KEY=your-key-here
   ```

**Quota:** the default daily quota is 10,000 units. Hourly syncs use only a few units.
