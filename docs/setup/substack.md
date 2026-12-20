# Substack setup

Substack has no public read API, so Social Pulse does not scrape it. Subscriber counts are entered manually or imported from a CSV export.

## Option 1: Enter the count

Open the Substack card on the dashboard and type your current subscriber count. Each save records a point in history.

## Option 2: Import a subscriber CSV

1. In Substack, open your publication's settings and export your subscribers as CSV.
2. On the dashboard, use **Import subscriber CSV** on the Substack card and choose the file.

The file must have a header row with an `email` column. Each unique email counts as one subscriber. Duplicates are skipped.

## Option 3: Read the public page

In the add-account form, choose **Substack**, check **Read the public page instead of entering counts**, and enter `yourname.substack.com`. Social Pulse then reads the publication's subscriber count from its public page on each sync, and the author's follower count from the author's public profile. The card shows the sum of the two. It does not log in.

- The subscriber count is taken from the page's embedded data or its visible text. Substack may change this without notice, and a paywalled or private publication may not show a count.
- The follower count is the `followerCount` from `substack.com/api/v1/user/<author>/public_profile`, where the author is the publication's primary user. If that lookup fails, the sync reports an error instead of showing subscribers alone.
- Scraping may breach Substack's terms of service. Use it only for your own publication, and at your own risk.
- Set `SCRAPE_USER_AGENT` in `.env` to change the User-Agent sent with these requests.
