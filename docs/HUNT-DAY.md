# Hunt day

## Before school (20–30 minutes)

1. **Print everything** at once from the print page and sort the piles.
2. **TV**: open the TV link, press F11.
3. **resetAllTeams** in the Apps Script editor (removes test teams).
4. **installMailTrigger**, if it isn't on yet.
5. Put up **layers 1–3** first: the poster (layer 1), library card + CIPHER KEY (layer 2), canteen card + SERVER LOG (layer 3).

## During the first lesson

6. Stair cards (layer 4). This takes the longest, so do it first.
7. Main entrance card (layer 5), IT lab card (layer 7), office card (layer 9).

If a team reaches a place before its card is up, they only see the locked screen with the riddle. Nothing breaks.

## During the hunt

- **Help a team**: Sheet → tab **Teams** → column **Answers (organiser)** shows that team's passwords.
- **Remove a fake team from the TV**: column **Hidden** = `TRUE`.
- **Move a team back or forward**: edit these cells in their row, then the team refreshes the page.

  | Column | What to write |
  |---|---|
  | Level | number of layers **done** (back to the start of layer 4 = `3`) |
  | Unlocked | `FALSE` if that layer starts with a QR card (2, 3, 5, 7, 9), otherwise `TRUE` |
  | Finished | empty, if the team had finished |
  | Wrong / Lock until | empty, to clear a lock |
  | Morse key | empty only if they must email again |

  Never change **Data** or **Answers (organiser)**: the team keeps the same passwords.
- **Time penalty**: each +1 in **Hints** adds 5 minutes (the TV updates by itself). Change it only **after** the team finishes, because a hint used later would reset the number.
- **Email layer**: students must send to the address **with `+hunt`**. Phones often autocomplete the normal address, and the robot ignores those emails. Tell teams to copy the address from the game screen.
- **Last layer in your office**: the last QR card is with you, so you decide when a team may scan it. Ask suspicious teams to explain one layer first (for example "show me the first 3 steps of the loop").

## After the hunt

1. Run **removeMailTrigger**.
2. Sheet → tab **Log** → File → Download → CSV. Then run the fair-play report (see [LESSONS-LEARNED.md](LESSONS-LEARNED.md)):
   ```bash
   node tools/analyze-log.js Log.csv tools/timetable.json
   ```
3. Put your winners into [`extras/winners-video/winners.html`](../extras/winners-video/winners.html) and make the TV video:
   ```bash
   cd extras/winners-video && npm i playwright && npx playwright install chromium && node render.js
   ```
   (needs ffmpeg). You get `winners.mp4` (10 s, full HD) and `winners.png`.
4. The **Survey** tab has every team's rating and comment.
