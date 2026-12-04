# Reddit setup

Social Pulse tracks **subreddit subscriber counts** through Reddit's app-only API. User profiles are not supported in this version.

1. Sign in to Reddit and open [reddit.com/prefs/apps](https://www.reddit.com/prefs/apps).
2. Click **create another app**.
3. Choose type **script**, give it a name, and set the redirect URI to `http://localhost:8080`. It is not used.
4. Copy the client ID (shown under the app name) and the secret.
5. Put them in `.env`:

   ```
   REDDIT_CLIENT_ID=your-client-id
   REDDIT_CLIENT_SECRET=your-secret
   REDDIT_USER_AGENT=social-pulse/0.1 by u/your-reddit-username
   ```

6. Restart the container: `docker compose up -d`.

Reddit's API terms apply to your use of this key.

## Fallback: read the public subreddit page (no app credentials)

Without `REDDIT_CLIENT_ID` and `REDDIT_CLIENT_SECRET`, you can still track a subreddit. In the add-account form, choose **Reddit** and enter `r/yoursubreddit` or its URL. Social Pulse reads the subscriber count from the public page on each sync. It does not log in.

- Reddit often blocks or rate-limits non-browser requests. If so, the card shows a **Sync error**. The API method with app credentials is more reliable.
- Set `SCRAPE_USER_AGENT` in `.env` to change the User-Agent sent with these requests.
