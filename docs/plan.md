# The Show Shack plan

Written 2026-12-29 from the repo's own numbers and `docs/repos-50.md`. One idea per step, biggest payoff first. Stars and
licenses were checked on GitHub that day; none of these tools has been tried here yet.

**Done 2026-12-29:** first shows on a slow phone in about 3 seconds instead of 7, lighter pictures, a speed check on every
change, a calendar link for starred shows, tilt-to-slosh ramen, a weekly private backup (`docs/backup.md`), and shared
links that open the right show.

**Where we are:** 3,280 upcoming shows, 2 accounts. Since Nov 28 the welcome screen was seen 83 times and step 2 was
reached 9 times (some of the 83 may be bots or repeat visits). The list is strong. Nobody is using it yet.

## 1. Get people in (first)

| Step | Why | Done when |
|---|---|---|
| Cut the walkthrough from 8 screens to 1 | About 1 in 9 get past the first screen | A new visitor sees shows after one tap |
| Get 10 friends to use it for a week | Real use beats guesses | 10 people opened it on 2 different days |
| Weekly "This weekend in OC" post: Claude picks shows and lays it out in Canva, Luke approves | Gives people a reason to come back and share | 4 posts in 4 weeks |

## 2. Find shows nobody else lists

| Step | Helped by | Why | Done when |
|---|---|---|---|
| Turn on the Instagram watch | Keys from Luke | Kitsch Bar, The Copper Door and DIY nights only post there | First real show added from a post |
| Read dates off flyer pictures | [RapidAI/RapidOCR](https://github.com/RapidAI/RapidOCR) (Apache-2.0) | Many posts put the date only in the picture | 8 of 10 test flyers read correctly |

## Looked at and skipped

- [sirxemic/jquery.ripples](https://github.com/sirxemic/jquery.ripples): needs jQuery, untouched since 2021.
- [PavelDoGreat/WebGL-Fluid-Simulation](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation): lovely, but would drain phones for a soup bowl.
- [motiondivision/motion](https://github.com/motiondivision/motion): the browser already does what we need without it.
