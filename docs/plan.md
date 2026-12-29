# The Show Shack plan

Written 2026-12-29 from the repo's own numbers and `docs/repos-50.md`. One idea per step, biggest payoff first. Stars and
licenses were checked on GitHub that day; none of these tools has been tried here yet.

**Where we are:** 3,280 upcoming shows, 2 accounts. Since Nov 28 the welcome screen was seen 83 times and step 2 was
reached 9 times (some of the 83 may be bots or repeat visits). The list is strong. Nobody is using it yet.

## 1. Get people in (first)

| Step | Why | Done when |
|---|---|---|
| Cut the walkthrough from 8 screens to 1 | About 1 in 9 get past the first screen | A new visitor sees shows after one tap |
| Get 10 friends to use it for a week | Real use beats guesses | 10 people opened it on 2 different days |
| Weekly "This weekend in OC" post: Claude picks shows and lays it out in Canva, Luke approves | Gives people a reason to come back and share | 4 posts in 4 weeks |

## 2. Make it faster

| Step | Helped by | Why | Done when |
|---|---|---|---|
| Load the next 30 days first, the rest after | No tool needed | The show list is 243 KB zipped; the next 30 days are 75 KB, a third of that | First shows appear sooner on a slow phone, measured before and after |
| Shrink the pictures | [lovell/sharp](https://github.com/lovell/sharp) (33k stars, Apache-2.0) | The background and header pictures add up to about 800 KB | Same look, half the size |
| Speed check on every change | [GoogleChrome/lighthouse-ci](https://github.com/GoogleChrome/lighthouse-ci) | Catches a slowdown before it goes live | A pull request that slows the site gets flagged |

## 3. Find shows nobody else lists

| Step | Helped by | Why | Done when |
|---|---|---|---|
| Turn on the Instagram watch | Keys from Luke | Kitsch Bar, The Copper Door and DIY nights only post there | First real show added from a post |
| Read dates off flyer pictures | [RapidAI/RapidOCR](https://github.com/RapidAI/RapidOCR) (Apache-2.0) | Many posts put the date only in the picture | 8 of 10 test flyers read correctly |

## 4. New things worth adding

| Step | Helped by | Why | Done when |
|---|---|---|---|
| One calendar link for starred shows | [adamgibbons/ics](https://github.com/adamgibbons/ics) (790 stars, ISC) | Starred shows appear in people's own calendar by themselves | A starred show turns up in Google and Apple Calendar |
| Tilt the phone, slosh the ramen | No tool needed | Fun, and people show their friends. iPhones ask permission first, so only after a tap on the bowl | Works on Luke's phone |

## 5. Keep it safe

| Step | Helped by | Why | Done when |
|---|---|---|---|
| Weekly database backup to a **private** place | [supabase/setup-cli](https://github.com/supabase/setup-cli) (MIT) | We have no backup job for accounts and saved nights. This repo is public, so never here | A backup has been restored once as a test |

## Looked at and skipped

- [sirxemic/jquery.ripples](https://github.com/sirxemic/jquery.ripples): needs jQuery, untouched since 2021.
- [PavelDoGreat/WebGL-Fluid-Simulation](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation): lovely, but would drain phones for a soup bowl.
- [motiondivision/motion](https://github.com/motiondivision/motion): the browser already does what we need without it.
