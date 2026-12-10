# Setup: connecting Google Sheets (about 5 minutes)

## 1. Create the Sheet and the script
1. Create a new Google Sheet, for example "CSCA Results".
2. Open **Extensions → Apps Script**.
3. Delete everything in `Code.gs`, paste in the contents of `apps-script/Code.gs`, and save (Ctrl+S).
4. **Change the PIN** on the line `const PIN = 'csca2026';`. teacher.html asks for this PIN.
5. In the function dropdown at the top, choose **setup** and click **Run**. Google asks for permission; allow it.
   This creates two tabs: **Mocks** and **Homework**.

## 2. Publish it as a web app
1. Click **Deploy → New deployment**, then the gear icon → **Web app**.
2. Set **Execute as:** *Me* and **Who has access:** *Anyone*. This is required so students can send results without signing in to Google.
3. Click **Deploy** and copy the **Web app URL** (it ends in `/exec`).

## 3. Paste the URL into the site
At the top of `js/csca-store.js`:
```js
var SHEETS_URL = 'https://script.google.com/macros/s/XXXX/exec';
```
Commit the change to the GitHub repo. That's it.

## 4. Publish the site with GitHub Pages
1. Push this folder to a new GitHub repository (the files must be at the repository root).
2. In the repo, open **Settings → Pages**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and save.
3. After a minute the site is live at `https://<your-username>.github.io/<repo-name>/`.

## Good to know
- **Teacher view:** the "🔒 Teacher view" link at the bottom of every page, or `teacher.html`. It shows every student, each attempt question by question (with the full question text and solution), and a per-question heatmap for each test.
- **If you edit `Code.gs` later:** go to Deploy → Manage deployments → ✏️ → Version: *New version* → Deploy. The URL stays the same.
- **Where results go:** mock tests → **Mocks** tab; practice sets → **Homework** tab.
- **One attempt = one row.** Sending the same attempt again overwrites its row, so there are no duplicates.
- **No internet:** the result waits on the student's device and is sent automatically the next time they open the site.
- **Before the URL is set:** results wait in a queue on each device and are sent as soon as the URL is filled in and the student opens the site again.
- The hidden **Details (JSON)** column holds per-question data for the teacher view. Do not edit it by hand.
- Progress is stored in each student's browser under their name. A student who changes devices can use **Backup / Restore** in the top bar.

## Adding content
- **A new practice set for an existing topic:** create `data/practice-<id>-<n>-data.js` defining `PRACTICE_SET = [...]` (copy an existing file for the format) and raise `SETS_PER_TOPIC` in `js/catalog.js`. Every topic needs a file for every set number.
- **A new topic:** create its set files and add one line to `TOPICS` in `js/catalog.js`.
- **A new mock:** create `data/mock8-data.js` defining `MOCK = [...]` with 48 questions, then add one line to `MOCKS` in `js/catalog.js`.
- Question format: `{ d:'si'|'fn'|'ga'|'ps', t:'Topic', q:'stem', o:['A','B','C','D'], a:'B', e:'solution' }`. Use `\( … \)` for maths (KaTeX). Practice questions also take `lv: 1|2|3`.
