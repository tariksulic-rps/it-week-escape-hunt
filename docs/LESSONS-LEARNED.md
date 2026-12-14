# Lessons learned (IT Week, 10 December 2026)

About 25 teams played during the breaks of one school day. 10 teams finished all 9 layers; the first finished at 11:18.

## What worked

- **One phone per team, no accounts.** Scan the TV QR code and play.
- **Personal passwords per team.** Sharing answers was useless, except for layer 1, which is the same for everyone and spread by word of mouth within minutes.
- **The live TV leaderboard** and the confetti banner when a team escaped.
- **Physical + digital mix.** Walking to the library, canteen and stairs made it feel like a real hunt.
- **The last QR card in the teacher's office** gave a natural "final check" before a team could finish.

## What went wrong (and the fix)

| Problem | Fix |
|---|---|
| The normal web app link (`/macros/s/...`) showed *"Sorry, unable to open the file at this time"* on many phones | Use the school-domain link (`/a/macros/<domain>/s/...`) in `APP_URL` (see [SETUP.md](SETUP.md)) |
| Emails you send yourself arrive already "read", so the robot ignored test emails | The robot now remembers message ids instead of using "unread" |
| Students emailed the normal address without `+hunt` | Tell teams to copy the address from the game; consider a separate Gmail account just for the hunt |
| One student registered alone with his own name 3 times | Fixed: every member must be a different person |
| The phone screen "glitched" on answers | Removed the full-screen loading layer and the shake animation; the page re-syncs by itself |
| Some teams played during lessons | Decide the rule before the day and say it at the start, for example "only in breaks, the log shows the times" |

## Signs of cheating we found in the log

- **The loop (layer 8) in under a minute** with no mistakes. Tracing 9–20 steps of 3n + 1 by hand takes longer; a phone running Python or an AI is faster.
- **The terminal (layer 7) on the first tap.** Possible by luck (about 1 in 12), but three teams did it.
- **A sudden speed-up**: struggling all morning (9 wrong answers on the easy cipher), then solving the two hardest layers in about a minute.
- **Wrong answers that can't come from the puzzle**, for example a stairs answer with a letter that isn't on any card (another team's word).
- **Brute-forcing numbers**: 8 wrong numbers in a row on the loop.

None of these is proof on its own. The fair check was: *"before you scan the last card, explain one layer to me."* Honest teams can do it in seconds.

## Fair scoring

Teams had different free time (some had a free lesson), so finish time alone wasn't fair. The final ranking used:

> **score = active playing time + 5 minutes per hint**
> Active time counts the time between a team's actions; gaps longer than 10 minutes count as a pause of 5 minutes.

`tools/analyze-log.js` calculates this from the Log tab, and also lists answers that were too fast and play during lessons (from `tools/timetable.json`):

```bash
node tools/analyze-log.js Log.csv tools/timetable.json
```

Try it with the fake example: `node tools/analyze-log.js tools/sample-log.csv`.

We also gave a **special award** ("Most Determined Hackers") to a team that usually doesn't join school activities and kept going through 20 wrong answers. Rewarding effort, not only speed, was well received.

## Ideas for next time

- Put the loop and the Python layer on a printed card (the code only on paper), so a screenshot to an AI isn't enough.
- A separate Gmail account for the email robot.
- Make the stair cards part of a bigger route so a photo of all cards isn't enough.
- Show the fair-play rules on the TV from the start.
