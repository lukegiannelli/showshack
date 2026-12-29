# The Show Shack to-do list

Updated 2026-12-29. Top of each list = do first. Tick a box with `[x]`.

## Only Luke can do these

- [ ] **Check the Instagram watch list** (5 min): 22 accounts in `ig-watch.json`. Say which to drop and which are missing.
- [ ] **Make the Show Shack Instagram** (Business or Creator) and link it to a Facebook Page.
- [ ] **Add `IG_USER_ID` and `IG_TOKEN`** (about 20 min, on a laptop): steps in `docs/instagram.md`.
- [ ] **Decide on three open pull requests** from early December:
  - [ ] #53 Restricted festival: adds the Apr 24 and 25 nights. Still missing from the site.
  - [ ] #46 Data-source audit: which sources are OK to use once the site earns money. Docs only.
  - [ ] #54 Ramen soup physics and the galaxy on venue cards. Merge or close.
- [ ] **Ask SeatGeek** if we may use their prices next to other sellers' in a public file. Don't add the key until they say yes.
- [ ] Confirm in Google Cloud that the Maps key is locked to our site and has a daily limit.

## Claude can do these now (say the word)

- [ ] **Segerstrom duplicates:** about 20 shows (Book of Mormon, Jersey Boys and others) are listed in both halls.
- [ ] **Add venues we don't cover yet:** Kitsch Bar, Tiki Bar, The Copper Door, Campus JAX, the Muckenthaler and Casa
      Romantica. No Instagram key needed if their websites have calendars.
- [ ] **Alex's Bar gaps:** the refresh saw January dates we may be missing.
- [ ] **Validate the show list** before it goes live, so a broken file can't reach the site (jsonschema).
- [ ] **Load the effects after the shows** so the list appears sooner. Measure first (#26).

## After the Instagram keys are in

- [ ] Run the Instagram job once and drop any account it can't read.
- [ ] "Tag us to get listed": tagged posts go into the review pile.
- [ ] Read dates off flyer pictures, not just captions.
- [ ] Weekly "This weekend in OC" post, approved by Luke each time.

## Later

- [ ] One calendar link for all your starred shows (#26).
- [ ] Affiliate ticket links at about 100 regular users, after the data sources are cleared (#45).

## Done

- [x] 2026-12-29: Security checks for leaked keys and unsafe workflows, on every pull request and every Monday.
- [x] 2026-12-29: Instagram watch list drafted. Each handle came from the venue's or group's own page or link page.
