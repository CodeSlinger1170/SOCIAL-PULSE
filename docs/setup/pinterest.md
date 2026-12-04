# Pinterest setup

> **Status: not verified against a live Pinterest app.** The flow follows Pinterest API v5. Confirm the scopes and fields with a real app first.

1. Create an app at [developers.pinterest.com](https://developers.pinterest.com/) and add the redirect URI `<APP_BASE_URL>/api/oauth/callback`.
2. Request the `user_accounts:read` scope.
3. Put the credentials in `.env`:

   ```
   PINTEREST_APP_ID=your-app-id
   PINTEREST_APP_SECRET=your-app-secret
   ```

Only the follower count is reported. Impression and click analytics are not wired yet.

## Fallback: read the public profile (no sign-in)

If you do not want to set up a Pinterest app, or it is not configured, you can track an account from its public profile. In the add-account form, choose **Pinterest** and enter `@yourname` or the profile URL.

- Social Pulse reads the follower count from the public page on each sync. It does not log in.
- Pinterest may block automated requests or change its page data without notice.
- Scraping may breach Pinterest's terms of service. Use it only for accounts you run, and at your own risk.
