# LOCKDOWN: IT Week Escape Hunt

A school-wide, escape-room style scavenger hunt for IT Week. Teams of 2–3 students use **one phone** to crack 9 "security layers" of a rogue AI called **BYTE**. The layers go from easy to hard, and they mix puzzles on the phone with things hidden around the school (QR codes, cipher cards, letters on the stairs, an email that answers with a Morse **light** message).

It runs as one **Google Apps Script web app** with a **Google Sheet** behind it. Students don't need an account: they scan a QR code on the school TV and start. A live leaderboard runs on the TV and celebrates every team that escapes.

Made for IT Week 2026 at Richmond Park International Secondary School, Sarajevo. About 25 teams played during break times on one school day.

![Layers 2, 3, 4 and 7 on a phone](docs/images/phone-layers.png)

## The 9 layers

| # | Layer | Level | What the team does | Physical part |
|---|---|---|---|---|
| 1 | Boot password | easy | find the password hidden in ASCII on the event poster | poster |
| 2 | Library cipher | easy | decode their secret word with the printed CIPHER KEY | QR card + key card in the library |
| 3 | Server log | easy | read letters by coordinates (line / word / letter) from a printed log | QR card + log poster in the canteen |
| 4 | Staircase bits | medium | find letter cards on the stairs by their **binary** numbers | 17 cards on the staircases |
| 5 | Python brain | medium | work out what a Python program prints (uses their layer 3 password) | QR card at the main entrance |
| 6 | Signal from the server | medium | email the robot, get a link, decode the **Morse light** on the screen | email |
| 7 | Terminal hack | hard | guess the password with "likeness" clues (Fallout style) | QR card in the IT lab |
| 8 | Infinite loop? | hard | trace a `while` loop (3n + 1) by hand | phone only |
| 9 | Final login | hard | master password = first letters of their passwords 2, 3, 4, 6, 7 | QR card in a teacher's office |

**Every team gets its own passwords**, made on the server when the team registers. Answers are checked only on the server and are never sent to the phone, so they can't be found in the page or shared between teams. Teams must write their passwords on paper, because the last layer needs them again.

## Features

- Sign-up with team name and members (name + surname, one student can only be in one team)
- Continue on another phone with team name + a member's name
- Layers must be done in order; QR cards for later layers show "ACCESS DENIED"
- Hints cost +5 minutes; 3 wrong answers in a row lock the team for 30 seconds
- Live TV leaderboard with a start QR code, live activity feed, gold rows and a confetti banner for every team that finishes
- Email robot (Gmail + time trigger) that answers with a personal Morse light page
- Print page: start poster, QR access cards, cipher key, server log, stair cards and an organiser sheet
- Short survey at the end (1–10 + comment), saved in the Sheet
- Tools for after the hunt: a fair-play report from the log, and an animated winners video for the TV

| TV leaderboard | A team escapes |
|---|---|
| ![TV leaderboard](docs/images/tv-leaderboard.png) | ![Finish celebration](docs/images/tv-finish.png) |

![Printable cards](docs/images/print-cards.png)

## Quick start

1. Make a new project on [script.google.com](https://script.google.com).
2. Copy the 5 files from [`apps-script/`](apps-script/) into it: `Code.gs` plus 4 HTML files named exactly **App**, **Tv**, **Morse**, **Print**.
3. Run `setup` once (it creates the Google Sheet), then **Deploy → New deployment → Web app**, execute as **Me**, access **Anyone**.
4. Open `YOUR_LINK?page=print&key=YOUR_ADMIN_KEY`, print, put the cards up, and open `YOUR_LINK?page=tv` on the TV.

The full guide, with every click, is in **[docs/SETUP.md](docs/SETUP.md)**.

## Documentation

| File | What's in it |
|---|---|
| [docs/SETUP.md](docs/SETUP.md) | Install, settings, deploy, print, TV, test |
| [docs/HUNT-DAY.md](docs/HUNT-DAY.md) | Morning checklist, during the hunt, fixing teams, after the hunt |
| [docs/CUSTOMIZE.md](docs/CUSTOMIZE.md) | Change places, poster password, texts, word lists, cards |
| [docs/LESSONS-LEARNED.md](docs/LESSONS-LEARNED.md) | What went well and wrong on the real day, cheating signs, fair scoring |

## Repository layout

```
apps-script/          the web app (copy these into Google Apps Script)
  Code.gs             server: levels, answers, sheet, email robot, settings at the top
  App.html            the game on the phone
  Tv.html             live leaderboard for the TV
  Morse.html          the Morse light page (layer 6)
  Print.html          printable cards + organiser sheet
  appsscript.json     manifest (time zone, web app access)
tools/
  analyze-log.js      fair-play report: active time, too-fast answers, play during lessons
  timetable.json      your break times for the report
  build_data.py       rebuilds word lists, cipher key and stair numbers
  sample-log.csv      fake example log to try the report
  test/               Node tests that run the server code with a fake Apps Script
extras/winners-video/ animated 10-second winners video for the TV
docs/                 guides and screenshots
```

## Run the tests

Needs only [Node.js](https://nodejs.org) (no packages):

```bash
node tools/test/flow.js      # plays a full game against a fake Apps Script + checks 5000 random teams
node tools/analyze-log.js tools/sample-log.csv
```

## License

MIT. Free to use and change for your own school. See [LICENSE](LICENSE).
