# Christmas Quiz Night: notes for Claude

A free family quiz for Christmas 2026. A web page on a laptop connected to the TV runs the game; everyone joins by scanning a QR code and answers on their own phone. Two games: **The Christmas Chase** and **Christmas Millionaire**. It works and has been tested, so prefer small, careful changes.

## Rules that matter most

1. **No spoilers. The owner is also a player.** Never show him a question, an answer, or anything that hints at one: not in chat, summaries, commit messages, pull request titles or descriptions, file names, code comments or screenshots. Talk about counts, categories and difficulty instead ("reworded 3 easy geography questions"). This also applies when you fix a mistake in a question. If he reports one himself, keep to that question.
2. **Never commit questions in readable form.** They live only in `questions.js`, scrambled. Keep any decoded copy in a temporary folder outside the repository. A pull request's changes are visible to him, so plain text there would be a spoiler.
3. **Don't overwrite or reset `config.js`.** It holds his own working Firebase settings. Only touch it if he asks.
4. **The live site updates when changes reach the published branch** (GitHub Pages). Work on a branch, open a pull request, and say in plain words what will change and what to check. Don't merge unless he asks.
5. **Keep it free and simple.** Static files only: no build step, no paid services, no accounts for players. Libraries and fonts are stored in `lib/` and `fonts/`; don't switch to CDN links.
6. This repository may be public. Don't add family members' names or personal details.

## Working with the owner

- Usually on an iPhone, so keep replies short and lead with the answer. British spelling, UK dates, pounds.
- Comfortable with SQL and Apps Script, still learning Python and web code. Explain what is going on and why in plain words.
- Prefers options with trade-offs plus a clear recommendation. Blunt disagreement is fine if you give the reason.
- If he corrects your understanding, drop the old idea and start again from his correction.
- Say honestly what you tested and what you couldn't (for example real phones, sound, or his live Firebase).

## Who plays

Up to 7 adults, from their 30s to early 70s, all in one house on the same Wi-Fi. Phones need large text and big buttons. Some people may arrive a day later and join the same room.

## Files

| File | What it does |
|---|---|
| `index.html` | TV page and its styles |
| `host.js` | The game engine and everything the TV draws. The TV is in charge of the game |
| `play.html`, `play.js` | Phone page. It only shows prompts and sends taps |
| `shared.js` | Helpers, Firebase and demo networking, question unscrambling, all sound (made in code, no audio files) |
| `questions.js` | Scrambled questions: 5,528 multiple choice and 80 Fastest Finger First |
| `config.js` | His Firebase settings |
| `README.md` | Setup and game-night guide. Update it when behaviour changes |

## How it works

- Firebase Realtime Database (free plan) is the live link. The TV publishes one state object to `/rooms/{code}/state`. Phones write themselves to `/rooms/{code}/players/{pid}` and add taps to `/rooms/{code}/events`.
- All game state is one object, `S`, in `host.js`. `tick()` runs every 200 ms: it handles deadlines, redraws, publishes if anything changed, and saves to the browser's localStorage so a refresh can carry on.
- `controls()` lists the quizmaster's buttons and `command(id)` carries them out. The same buttons appear on the TV and on the quizmaster's phone. `buildPublic()` and `promptFor()` decide what each phone sees. **Never publish the right answer to phones before the reveal.**
- `chaseStep` and `chaseIn` run The Chase; `millStep` and `millIn` run Millionaire. Clock lengths are in `T`, the Chasers in `CHASERS`, their lines in `LINES`, prizes in `LADDER`.

### Traps already fixed: don't bring them back

- Taps from different phones can arrive out of order. Each event is checked off a list (`seenEvts`, `S.recent`), never compared with "the last one".
- Firebase drops nulls, empty arrays and empty objects. Code reading published state must cope with missing fields.
- Every prompt has a key (`k`). Stale taps are ignored by comparing it, and phones reset their selection when it changes.
- Pausing must move every deadline on by the length of the pause (`resume()`). If you add a timer, add it there.
- "Answer for [name]" lasts the player's whole turn (`turnOwner`), but only takes over when they have something to tap (`activeFor`).
- Enter must not also fire the button that was last clicked.
- After a TV refresh the game comes back paused, on purpose.
- The CSS for the lobby is `section.lobby`, because `body` also gets a `lobby` class.
- Don't put two opening curly brackets together in any `.md` file: GitHub Pages can fail to build.

## Game decisions he has made

- In the head-to-heads and the hot seat, nothing is revealed until the quizmaster presses a button. Head-to-head: Reveal the answer, Reveal the Chaser's answer, Next question. Hot seat: Reveal the answer, then next.
- The Cash Builder, Fastest Finger First and the Final Chase run on the clock by themselves.
- In the Final Chase the team's first tap counts, right or wrong.
- Each Chaser has separate Final Chase settings (`fc` in `CHASERS`), quicker and sharper than in the head-to-heads because he found it too easy. The family has an even chance with about 19 steps (Jack Frost), 27 (Snow Queen), 33 (Krampus) or 40 (The Yeti, a deliberately brutal reserve).
- The quizmaster can pause, answer for someone whose phone has died, and pass the job on. Phones can't use TV-only commands (changing quizmaster, removing players, new room, resetting questions, sound).
- The lobby has "Start a brand-new room" (clears players and scores) and "Reset the questions" (lets used ones come up again).
- Used questions are remembered by ID in the TV browser (`xq-used-v1`). Demo mode shares this list.

## Sound

- Everything is made in code in `shared.js`. Effects are in `SFX`: `good` and `bad` are the short ones for the quick Chase rounds, `chaseRight` and `chaseWrong` are for head-to-head reveals, `millRight` (rises with the question number) and `millWrong` are for Millionaire.
- The tension music is two original tunes in `TUNES`, written as notes, one string per bar. `XQ.tension(mode, { level, n })` is called on every tick: `level` 2 means an answer is locked in, `n` is the Millionaire question number. Don't copy the real shows' music.
- He found the first version (a steady pulse) hypnotic and "like a hospital machine", so avoid plain repeating beeps.

## Questions

Unscrambled, `questions.js` is JSON with `mc` and `fff`:

- `mc`: `id`, `d` (difficulty 1 to 3), `cat`, `q`, `a` (right answer), `w` (three wrong answers), `src` (Wikipedia article title).
- `fff`: `id`, `q`, `items` (four `[text, value]` pairs **in the correct order**), `src` (a list of titles).
- Three-option rounds use only the first two wrong answers, so put the best two first.
- IDs are the first 8 characters of a SHA-1: of `q` for `mc`, and of `q` plus the first item's text for `fff`. Keep existing IDs when editing, so questions already played stay used.
- The quick rounds (Cash Builder and Final Chase) draw about 70% easy questions, so easy ones run out first. Add more easy than hard.
- Current mix: 2,554 easy, 2,254 medium, 720 hard. Categories: Arts & Books, Christmas, Food & Drink, Geography, History, Music, Pot Luck, Science & Nature, Space, Sport, TV & Film, Words.

To read and write it (Python; save this outside the repository):

```python
import base64, hashlib, json, re
KEY = b"mistletoe-and-wine"
def xor(b): return bytes(x ^ KEY[i % len(KEY)] for i, x in enumerate(b))
def load(path="questions.js"):
    return json.loads(xor(base64.b64decode(re.search(r'XQ_BANK="([^"]+)"', open(path).read()).group(1))))
def save(bank, path="questions.js"):
    data = json.dumps(bank, ensure_ascii=False, separators=(",", ":")).encode()
    open(path, "w").write("/* Question bank (scrambled so you can upload it without spoiling the answers). */\n"
        'window.XQ_BANK="' + base64.b64encode(xor(data)).decode() + '";\n')
def new_id(text): return hashlib.sha1(text.encode()).hexdigest()[:8]
```

Standards for new questions: one clearly right answer; no wrong option that could be argued; facts that won't go out of date, or a year in the question; the answer not hinted at in the wording; a real Wikipedia article as the source; no repeats. Check anything recent or uncertain online. Afterwards check for duplicate IDs, four different options, and `README.md` counts.

## Testing

- Serve the folder with `python3 -m http.server` and open `index.html?demo=1`. Demo mode needs no Firebase: phones are tabs in the same browser (`play.html?room=CODE&demo=1&pid=p1`).
- Add `&speed=5` to run every clock five times faster.
- Use a headless browser (Playwright) with 3 to 7 phone tabs. Before a pull request, play the affected round to the end, test pause and resume in it, refresh the TV mid-round, and check there are no page errors.
- Check the TV at 1920x1080 and about 1280x650, and phones at about 360 px wide.
- Demo mode delivers taps in perfect order, so it can't show network problems. Think those through separately.
- Screenshots can contain questions. Don't show them to him unless the screen has none.
