# Reddit setup

Social Pulse tracks **subreddit subscriber counts** through Reddit's app-only API. It tracks **user profile follower counts** by manual entry.

## Option 1: Use the API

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

## Option 2: Enter the follower count yourself

Without app credentials, choose **Reddit** in the add-account form and enter `u/yourname` or your profile URL. Then type the follower count from your profile on the card. Each save records a point in history.

With credentials set, check **Track a user profile by entering its follower count** to add a user profile this way. Subreddits still use the API.
