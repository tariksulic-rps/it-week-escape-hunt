# Setup (about 30 minutes)

You need a Google account. A Google Workspace (school) account works too; read step 4 carefully if you use one.

## 1. Create the Apps Script project

1. Go to **[script.google.com](https://script.google.com)** → **New project**. Rename it, for example "LOCKDOWN Escape Hunt".
2. Open `Code.gs` in the editor, delete what is there and paste [`apps-script/Code.gs`](../apps-script/Code.gs).
3. Click **+** next to *Files* → **HTML** and create 4 files. The names must be exactly **App**, **Tv**, **Morse**, **Print** (the editor adds `.html`). Paste the matching file from [`apps-script/`](../apps-script/) into each one.
4. Optional: **Project Settings** (gear) → tick *Show "appsscript.json"* and paste [`appsscript.json`](../apps-script/appsscript.json). It sets the time zone (change `Europe/Sarajevo` to yours) and the web app access.
5. Click **Save** (the disk icon or Ctrl+S).

## 2. Settings at the top of Code.gs

| Setting | What to do |
|---|---|
| `ADMIN_KEY` | Change `change-me-please` to your own password. It protects the print page (which shows all codes). |
| `POSTER_HASH` | The layer 1 password, stored as a hash. The default is **PIXEL**. To change it: at the bottom of Code.gs find `makeHash`, type your word in `const WORD = '...'`, choose **makeHash** at the top and click **Run**, copy the hash from the log into `POSTER_HASH`, then delete the word again. |
| `GATES` | Where the QR cards go and the riddles students get. Change `place` and `where` to fit your school. |
| `HUNT_EMAIL` | Empty = your own address with `+hunt` (for example `you+hunt@school.edu`). |
| `HINT_PENALTY_MIN`, `WRONG_LIMIT`, `LOCK_SECONDS` | Hint cost (5 min), wrong answers before a lock (3), lock time (30 s). |

## 3. Run setup and give permission

1. At the top, choose the function **setup** and click **Run**.
2. Google asks for permission. Click **Review permissions**, choose your account and allow it. (If you see "Google hasn't verified this app": **Advanced → Go to project**.) The script needs Sheets (team data), Gmail (the email robot) and triggers.
3. The log shows the link to the new Google Sheet "LOCKDOWN Escape Hunt" with the tabs **Teams** and **Log**. A **Survey** tab appears when the first team finishes.

## 4. Deploy the web app

1. **Deploy → New deployment** → gear icon → **Web app**.
2. *Execute as*: **Me**. *Who has access*: **Anyone**. Click **Deploy** and copy the link (it ends with `/exec`).
3. **School (Google Workspace) accounts:** the normal link `https://script.google.com/macros/s/.../exec` can show *"Sorry, unable to open the file at this time"* on many phones. Use the school-domain version instead, which worked everywhere, also without any Google account:
   `https://script.google.com/a/macros/YOUR-DOMAIN/s/.../exec`
   Paste that link into `APP_URL` at the top of Code.gs, so the QR codes, the TV and the emails all use it. Save.
4. **After every change to the code**: **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. The link stays the same. (The email robot always uses the latest saved code, but the pages only change with a new version.)

## 5. Print

Open `YOUR_LINK?page=print&key=YOUR_ADMIN_KEY` in Chrome and click **PRINT** (More settings → **Background graphics ON**). The **SAVE INK** button makes white cards. You get:

- an **organiser sheet** with all codes and places (keep it, don't post it)
- a **start poster** with the QR code
- 5 **access point** QR cards (2 per page)
- the **CIPHER KEY** (layer 2) and the **SERVER LOG** (layer 3)
- 17 **stair letter cards** with binary numbers (2 per page)

Where to put them: see the organiser sheet. Put the stair cards on different staircases, in a random order.

## 6. TV

Open `YOUR_LINK?page=tv` in a browser on the TV and press **F11**. It shows the start QR code and the leaderboard and refreshes every 10 seconds. When a team finishes, the TV shows a confetti banner and their row turns gold.

## 7. Test before the students come (10 minutes)

1. Scan the TV QR with your phone, make a test team (2 members, each with name and surname), solve layer 1, and scan one printed card.
2. In the editor run **installMailTrigger** (the email robot checks the inbox every minute). From **another** email account, send an email to the address shown in layer 6 with the team code in the subject. A reply with the light link should arrive in 1–2 minutes.
3. Run **resetAllTeams** to delete the test teams (only works from the editor).

Then follow [HUNT-DAY.md](HUNT-DAY.md).
