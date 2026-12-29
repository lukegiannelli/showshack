# Instagram shows: how they get in

Lots of SoCal shows (DIY, raves, pop-ups, community nights) only ever get posted on Instagram. Instagram blocks
scraping and Claude's web tools can't read it, so there are three ways in, from zero setup to automatic.

## 1. You see it → you add it (works today)
- **Flyer button** (in the app): screenshot the IG post, tap the flyer button, the phone reads it, you check the
  details. Goes live as "from a flyer · not verified yet".
- **＋ Add a show** (owner mode, `#owner`): paste the IG post link in **Link**. Published by the Add a show workflow.

## 2. Instagram inbox (automatic once set up, ~20 min, free)
`scripts/ig_watch.py` runs every morning (`.github/workflows/ig-watch.yml`), reads the last 12 posts of every
account in `ig-watch.json`, and writes the ones that mention an upcoming date to `ig-inbox.json`. The daily refresh
then reviews that inbox (see "Instagram inbox" in `scripts/refresh-extra.md`). Nothing goes on the site straight
from a caption.

It uses Meta's **Business Discovery** API, the only allowed way to read other accounts' posts:
- Works for **Business or Creator** accounts only (most promoters and venues). Personal accounts: no.
- Age-gated accounts (many bars/21+ venues set this) return nothing.

**One-time setup (Luke, on a laptop):**

Any Business or Creator account you own works; it only does the reading and never posts. Hivemind808 already has a
Facebook Page, so use that one now. Swap in the Show Shack account later if you like. With Hivemind808, start at step 2.

1. Switch your own Instagram to a **Creator or Business** account (free) and link it to a Facebook Page.
2. developers.facebook.com → create an app (type **Business**). Add the Instagram product ("API setup with
   Facebook login").
3. Graph API Explorer → your app → get a User token with `instagram_basic`,
   `instagram_manage_insights`, `pages_show_list`, `pages_read_engagement`, `business_management` (Meta's Business
   Discovery page lists the insights one as required). Exchange it for a long-lived token, then read
   `/me/accounts` → your Page's `access_token` (a Page token made from a long-lived user token shouldn't expire;
   if calls start failing after ~60 days, redo this step).
4. `/<page-id>?fields=instagram_business_account` → that id is **IG_USER_ID**.
5. GitHub → repo Settings → Secrets → Actions: add `IG_USER_ID` and `IG_TOKEN`.
6. Add handles to `ig-watch.json`:
   ```json
   {"handle": "somepromoter", "venue": null, "city": "Santa Ana", "kind": "club"}
   ```
   Set `venue` when the account is a venue (lets it skip nights we already list).

Not verified by Claude yet (needs your token to test): whether App Review is needed. Meta's docs say an app in
development mode can call the API for people with a role on the app, which covers a single-owner setup like this.

## 3. What won't work (so nobody wastes time on it)
- Scraping instagram.com or "Instagram viewer" sites: against Instagram's terms, breaks weekly, blocked from
  GitHub's servers anyway.
- Hashtag search (`#oclive`): needs App Review and only returns top/recent media for 24h; too noisy.
- Instagram Basic Display API: shut down by Meta in Dec 2024.
