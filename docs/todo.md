# The Show Shack to-do list

Updated 2026-12-29. Top of each list = do first. Tick a box with `[x]`.

## Only Luke can do these

- [ ] **Merge the new pull request** (hall fix, two new venues, safety checks). Nothing below "Done" is live until then.
- [ ] **Get the Instagram keys using Hivemind808** (about 20 min, on a laptop): `docs/instagram.md`, start at step 2. No need
      to wait for the Show Shack account's Facebook Page.
- [ ] **Look at alexsbar.com/events** (30 seconds) and say if these January shows are right. The ticket seller blocks Claude,
      so they aren't on the site yet: Jan 2 Sublime/Offspring/Blink tributes, Jan 3 Funstravaganza, Jan 7 Them Dogs,
      Jan 8 Spiders From Gnars (Bowie), Jan 10 Cadillac Hearse (2 PM), Jan 17 Fragile Porcelain Mice (8 PM).
- [ ] **Decide on three old pull requests.** All three now clash with newer changes, so Claude has to redo any you want:
  - [ ] #46 Data-source audit. Suggest: yes, needed before the site earns money.
  - [ ] #53 Two more Restricted festival nights. Suggest: yes, after re-checking them.
  - [ ] #54 Ramen soup physics and drifting galaxy. Your taste; suggest closing it, it doesn't help anyone find a show.
- [ ] **Send 5-10 promoters you follow** for the Instagram watch list. The 22 there now are mostly venues.
- [ ] Ask SeatGeek if we may use their prices next to other sellers' in a public file. No key until they say yes.
- [ ] Confirm in Google Cloud that the Maps key is locked to our site and has a daily limit.
- [ ] Show Shack Instagram: connect its Facebook Page when Meta lets you.

## Claude does these once the Instagram keys are in

- [ ] Run the Instagram job once and drop any account it can't read.
- [ ] Read dates off flyer pictures, not just captions.
- [ ] "Tag us to get listed" and the weekly "This weekend in OC" post. These need the Show Shack account connected.

## Later

- [ ] One calendar link for all your starred shows (#26).
- [ ] Affiliate ticket links at about 100 regular users, after the data sources are cleared (#45).

## Done 2026-12-29

- [x] Segerstrom: Broadway and ballet moved to the right hall, double listings merged, and the cause fixed.
- [x] New venues: Tiki Bar and Campus JAX fill in by themselves from their own calendars. Casa Romantica and the Muckenthaler
      are on the daily refresh's list. Kitsch Bar and The Copper Door have no readable calendar, so they wait for Instagram.
- [x] The show list is checked before it's saved, so a broken file can't empty the site.
- [x] Effects after the shows (#26): measured, not worth doing. They delay the first show card by well under the 200 ms bar.
- [x] Security checks for leaked keys and unsafe workflows.
- [x] Instagram watch list drafted. Show Shack Instagram account made (Luke).
