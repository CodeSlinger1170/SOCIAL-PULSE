# X setup

X's official API needs a paid developer plan, so Social Pulse does not use it yet. The only option is the public profile fallback.

In the add-account form, choose **X** and enter `@yourname` or the profile URL. Social Pulse reads the follower count from the public page on each sync. It does not log in.

- X often requires a sign-in to view profiles. In that case the card shows a **Sync error** with the reason.
- X may change its page data without notice.
- Scraping may breach X's terms of service. Use it only for accounts you run, and at your own risk.
- Set `SCRAPE_USER_AGENT` in `.env` to change the User-Agent sent with these requests.
