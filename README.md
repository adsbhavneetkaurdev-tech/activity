# Guess Who? Christmas Edition

**Brar Mortgages Partner Appreciation Christmas Party** · Created by **Morus AI**

A big-screen, game-show style party game for a projector (1920×1080). It is plain HTML/CSS/JavaScript with no server, no internet and no build step. All sounds and the background music are generated inside the browser, so there are no music files and nothing copyrighted.

---

## 1. How to run it

**At the venue (offline):** copy the whole `guess-who` folder to the laptop and double-click `index.html`. Use **Google Chrome**.

1. Wait for the loading bar to show **"All set ✓"**.
2. Press **any key** (or a clicker button). This turns on sound and goes fullscreen.
3. Press **SPACE / →** to start.

**Online (GitHub + Vercel):**

1. Push this folder to a GitHub repo. `index.html` must be at the root of the repo.
2. In Vercel: **Add New → Project → import the repo**. Leave Framework Preset as **Other** and leave every build setting blank, then **Deploy**.
3. Every later `git push` redeploys automatically.

> ⚠️ Vercel file names are **case-sensitive**. Name files exactly as shown below (all lower-case).

**Before the event:** run through all 9 rounds once on the actual laptop and projector, with the sound system connected.

---

## 2. Host controls: printable cheat sheet

A one-page printable version is in **`CONTROLS-CHEATSHEET.html`** (open it, then Ctrl+P).

| Key (clicker) | What it does |
|---|---|
| **SPACE** / **→** / **Page Down** (clicker "next") | Next step: title card → clue → reveal → next round. If an animation is still running, the first press finishes it instantly. |
| **←** / **Page Up** (clicker "back") | Previous step (shown already finished, silently) |
| **T** | Start or restart the 15-second think-time timer (ticks in the last 5 seconds, buzzer at 0) |
| **P** | Play or replay the voice clip or video |
| **H** | Show the next hint (only if hints are set in the config) |
| **1 – 9** | Jump to that round's title card |
| **M** | Mute / unmute everything |
| **↑ / ↓** | Volume up / down (also controls the voice clips and the video) |
| **F** | Fullscreen on / off |
| **Home** | Back to the title / menu |
| **End** | Jump to the "Thanks for playing" screen |
| **K** | Show the controls bar again |

**Flow of every round:** title card ("ROUND 3 of 9") → **clue** → *(T for timer, while guests guess)* → **reveal** (drumroll, photo, name, confetti, fanfare, applause).
Round 4 has one extra step: **clue → eliminate wrong faces → reveal**.
Round 9 (the finale) closes the curtains during the drumroll and opens them on the Face Reveal poster.

**If something goes wrong:**
- **Accidental refresh:** the game remembers where you were. Press any key and it resumes at the start of that round.
- **No sound:** press any key on the start screen first, check **M** (mute), then check the laptop and projector volume.
- **Mouse:** the cursor hides automatically. Mouse clicks never advance the game.

---

## 3. File → round mapping

Everything lives in `assets/rounds/`.

| Round | Type | Files | Answer |
|---|---|---|---|
| 1 | Guess the Reel (comment) | `round-01-screenshot.png` (blurred post) · `round-01-comment.png` (reference only) · `round-01-answer-reel.png` (shown on reveal) · `round-01-answer-1.png`, `round-01-answer-2.png` | Twinkle Mann & Gurpreet Kaur |
| 2 | Guess the Voice | `round-02-voice.m4a` · `round-02-answer-1.png` | Tabraz Sadruddin |
| 3 | Guess the Reel (picture comment) | `round-03-screenshot.png` · `round-03-comment.png` (the picture shown big) · `round-03-answer-reel.png` · `round-03-answer-1.png` | Rav Gill |
| 4 | Guess Who? (A–F) | `round-04-face-a.png` … `round-04-face-f.png` · `round-04-answer-1.png` (Badal photo on reveal) | Sukhvir Singh (F) |
| 5 | Guess the Reel (video) | `round-05-video.mp4` · `round-05-video-poster.png` (backup still, shown only if the video file is missing) · `round-05-answer-1.png` | lovleenluxeliving |
| 6 | Guess the Reel (comment) | `round-06-screenshot.png` · `round-06-answer-reel.png` · `round-06-answer-1.png` | Sahil (Goodwill Inspections) |
| 7 | Guess the Reel (comment) | `round-07-screenshot.png` · `round-07-answer-1.png` | Love Estates |
| 8 | Guess the Voice | `round-08-voice.m4a` · `round-08-answer-1.png` | Lovepreet Singh |
| 9 | Mystery Teammate (finale) | `round-09-poster.png` (Guess Who poster with the hints) · `round-09-answer-1.png` (Face Reveal poster) | Jassi Chahal |

Brand logos are in `assets/brand/`: `brar-mortgages-logo.png` and `morus-ai-logo.webp`.

### Voice clips and video (included)
All three clips are in place. Slide 3's audio is round 2 and slide 15's audio is round 8; both were raised to a normal, consistent loudness. To swap one later, overwrite the file with exactly the same name:

- `round-02-voice.m4a` (Tabraz)
- `round-08-voice.m4a` (Lovepreet)
- `round-05-video.mp4` (lovleenluxeliving reel)

No code change is needed. If a file is ever missing, its round shows a polite "coming soon" note instead of breaking. The phone frame in the video round resizes to fit the video's shape automatically.
Use `.m4a`/`.mp3` audio and `.mp4` (H.264) video for Chrome. If your file is an `.mp3`, either rename the path in the config or convert it.

---

## 4. Editing the game: `assets/js/config.js`

All content is in **one file**, `assets/js/config.js`. Open it in any text editor (Notepad, VS Code). You never need to touch `app.js`.

### Replace an image
Overwrite the file in `assets/rounds/` with a new image that has the **same file name**. Done.
Answer photos are shown in a **circle**, so a square photo with the face in the middle works best.

### Change an answer
Find the round and edit the `name` (and the optional `subtitle`):
```js
answers: [
  { name: "Sahil", subtitle: "Goodwill Inspections", photo: "assets/rounds/round-06-answer-1.png" }
]
```
For two people, list two entries; they are revealed side by side.

### Reorder rounds
Cut a whole `{ type: ... }` block and paste it in a new position inside `ROUNDS: [ ... ]`. Keep the commas between blocks. Round numbers ("ROUND 3 of 9"), the **1–9** jump keys and the finale all renumber automatically.

### Remove a round
Delete its `{ ... },` block.

### Add a round
Copy an existing block of the type you want, paste it, change the file paths and the answer, and add the image files.

| `type` | Required fields | Optional |
|---|---|---|
| `"comment"` | `screenshot`, `zoom: {x, y}`, and **either** `comment` (text) **or** `commentImage` (picture), `answers` | `prompt`, `answerExtra` |
| `"video"` | `video`, `answers` | `poster`, `stat: {label, value, display, suffix}`, `prompt` |
| `"voice"` | `audio`, `answers` | `prompt` |
| `"choice"` | `introLines`, `question`, `faces` (up to 6), `correctFace` ("A"–"F"), `answers` | `answerExtra` |
| `"finale"` | `poster`, `revealPoster`, `answers` | `prompt` |

Optional on every round:
- `title`: changes the round-type label on the title card.
- `hints: ["…", "…"]`: shown one at a time with **H**.
- `timerSeconds: 20`: think time for this round only.

**Other settings at the top of the config:** `timerSeconds` (default think time, 15), `musicVolume`, `startVolume`, and `otherActivities`. Put the Christmas Challenge Spinner's path in `url` and a second tile appears on the title menu (use ← / → to choose).

**Comment text tips:**
- Type emojis directly (😂). They pop in as the comment types out.
- Use `{flag-ca}` and `{flag-in}` for the Canadian and Indian flags. Windows can't draw flag emojis, so these are images.
- Use `\n` for a new line.
- `zoom` is where the comment sits on the screenshot, from 0 to 1: `x` from the left, `y` from the top. The camera zooms there.

---

## 5. Project structure
```
index.html                 ← open this
CONTROLS-CHEATSHEET.html   ← printable host sheet
assets/
  js/config.js             ← ALL editable content
  js/app.js                ← game engine
  js/sound.js              ← generated sound effects & music
  css/style.css
  img/flag-ca.svg, flag-in.svg
  brand/                   ← Brar Mortgages + Morus AI logos
  rounds/                  ← all round images (+ voice clips & video)
```

Created by **Morus AI** for **Brar Mortgages**.
