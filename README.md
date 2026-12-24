# Christmas Quiz Night

Two quiz shows for the family TV, played on your phones:

- **The Christmas Chase.** Each player builds cash in 60 seconds, then goes head-to-head against a computer Chaser (Jack Frost, the Snow Queen, Krampus or the Yeti). Whoever gets home plays the Final Chase together.
- **Christmas Millionaire.** Fastest Finger First decides who takes the hot seat. Then it's 15 questions to £1,000,000, with 50:50, Ask the Audience (everyone else votes on their phone) and Phone a Friend (the friend answers on their phone).

The TV shows the game. Everyone scans the QR code and plays on their own phone. Nobody needs to install anything.

Setup takes about 20 minutes: a free Firebase database (step 1) and free hosting on GitHub Pages (step 2).

---

## 1. Create the free Firebase database (about 10 minutes)

The database is how the phones and the TV talk to each other live. The free "Spark" plan is plenty: it allows 100 devices at once.

1. Go to **console.firebase.google.com** and sign in with your personal Google account.
2. **Create a project** and name it something like `christmas-quiz`. You can switch Google Analytics off; it isn't needed.
3. Open **Realtime Database** from the left-hand menu (it may be under *Build*; you can also use the search box), then click **Create database**.
   - Location: **Belgium (europe-west1)**.
   - Security rules: choose **Start in locked mode**.
4. Open the **Rules** tab, replace everything with the rules below, and click **Publish**:

   ```json
   {
     "rules": {
       "rooms": {
         "$room": { ".read": true, ".write": true }
       }
     }
   }
   ```

5. Go to **Project settings** (the cog icon). Under **Your apps**, click the **Web** icon `</>`, give it a nickname, and click **Register app**. You don't need Firebase Hosting.
6. Firebase now shows a block of code containing `const firebaseConfig = { ... }`. Open **config.js** from this folder in a text editor and copy each value across: `apiKey`, `authDomain`, `databaseURL`, `projectId` and so on.
   - **`databaseURL` must be filled in.** If it's missing from Firebase's code block, copy the address shown at the top of the Realtime Database page. It ends in `firebasedatabase.app`.

## 2. Put the quiz online with GitHub Pages (about 5 minutes)

1. Sign in at **github.com** (a free account is fine) and create a **New repository**: name it `christmas-quiz` and set it to **Public**.
2. On the new, empty repository page, click **uploading an existing file**. Drag in **everything inside this folder**: the HTML and JS files, the edited `config.js`, and the `lib` and `fonts` folders. Click **Commit changes**. Use Chrome or Edge for this step, because Safari won't drag folders. Once the upload finishes, check that `lib` and `fonts` appear as folders in the repository.
3. Go to **Settings > Pages**. Under *Build and deployment*, set **Source: Deploy from a branch** and **Branch: main / (root)**, then click **Save**.
4. After a minute or two, refresh the page. It will say your site is live at an address like `https://YOUR-USERNAME.github.io/christmas-quiz/`. That's the TV screen.

*If you'd rather use the Firebase command line:* `npm install -g firebase-tools`, then `firebase login`, then `firebase init hosting` in this folder (public directory `.`), then `firebase deploy`.

## 3. Try it before Christmas Day

- **Real test:** open the site on the laptop and scan the QR code with your phone. You should appear on the TV within a second or two.
  - If the TV says **Connect Firebase**, `config.js` isn't filled in properly.
  - If it shows a **red banner about saving**, the database rules weren't published, or `databaseURL` is wrong.
- **Demo mode, no phones needed:** add `?demo=1` to the address, for example `https://YOUR-USERNAME.github.io/christmas-quiz/?demo=1`. Then click **open a phone in a new tab** a few times. Each tab acts as a player. Rehearse on the laptop you'll use on the night: any question that appears during a rehearsal is retired on that laptop, so the real game won't repeat it.

## 4. On the night

*If you've rehearsed for real (not in demo mode), click **Start a brand-new room** in the lobby first. That clears the test players and scores.*

1. Connect the laptop to the TV with an HDMI cable, then open the site in Chrome, Edge or Safari.
2. Press **F** for full screen, and **click once anywhere** on the TV page. Browsers only allow sound after a click. You'll hear sleigh bells if it's working. To test it again, click **Sound on** twice (off, then on).
3. Everyone joins your Wi-Fi and scans the QR code. Mobile data works too.
4. **The first person to join becomes the quizmaster.** That should be you. Your phone gets the buttons that run the show, so you can sit on the sofa and play too. You can hand the job to someone else from the lobby (**Make quizmaster**).
5. Pick a game. It's best to keep phone screens on between turns. If a phone locks, just unlock it: the page picks up where it was.

**Laptop shortcuts:** Enter = the main button, 1–9 = the buttons along the bottom, P = pause or resume, F = full screen, M = sound on or off.

**Quizmaster tools** (on your phone during a game):
- **Reveal the answer:** in the head-to-heads and the hot seat, nothing is revealed until you tap this, so take your time and milk it. In a head-to-head, the same button then becomes **Reveal [Chaser]'s answer**, then **Next question**. Enter on the laptop does the same. The Cash Builder, Fastest Finger First and the Final Chase are against the clock, so they still run by themselves.
- **Pause:** freezes the clock and puts "Paused" on every screen, for the doorbell or a top-up. **Resume** carries on with the time that was left.
- **Answer for [name]:** if someone's phone dies or they're struggling with it, tap this and your phone answers for them. A gold banner shows who you're answering for. Tap **Stop answering for [name]** to switch back, or it switches back by itself when their turn ends. During Ask the Audience you still vote as yourself.
- **Change quizmaster:** the "change" link at the bottom of the TV passes the job to the next person, in case your phone is the one that dies.
- **Tension music:** each game has its own tune: quick strings for the head-to-heads, slow bells for the hot seat. The tune drops away to a held chord once an answer is locked in. Turn it off with **Tension music on** at the bottom of the TV if it gets too much. In the lobby, turning it off and on again plays about eight seconds of each tune.
- **Right and wrong sounds:** each game has its own, so you can tell what happened without looking.

## How the games work

**The Christmas Chase**
- **Cash Builder:** 60 seconds of quick-fire questions with three options each, worth £1,000 per right answer. The questions appear on the TV and on the player's phone.
- **Head-to-head:** the Chaser offers a higher and a lower amount. Take the higher offer and you start a step closer to the Chaser; take the lower one and you start a step further away. You and the Chaser both answer each question. A right answer moves you a step towards home; a right answer from the Chaser moves it a step towards you. If you get home, your money goes into the team pot; if the Chaser catches you, the money's gone. Everyone else can play along on their phones for **armchair points**.
- **Final Chase:** everyone who got home plays as a team for two minutes, with a one-step head start per player. The team's first tap on each question counts: right moves you up a step, wrong just moves on to the next question. Then the Chaser gets two minutes to catch the team's total. Every time the Chaser gets one wrong, the team can **push it back** by getting that question right, but again only the first tap counts. Beat the Chaser and the pot is shared. If nobody made it home, everyone plays the Final Chase for bragging rights.
- Chasers: **Jack Frost** (gentle, about 60% right), **The Snow Queen** (about 72%), **Krampus** (ruthless, about 82%) and **The Yeti** (only if it's all been too easy, about 93%). They are quicker and a little sharper in the Final Chase. For an even chance there, you need roughly 19 steps against Jack Frost, 27 against the Snow Queen, 33 against Krampus and 40 against the Yeti.

**Christmas Millionaire**
- **Fastest Finger First:** tap four answers into the right order. The fastest correct player takes the hot seat, and everyone gets one turn per game. If nobody gets it right, try another question or pick someone at random.
- **Hot seat:** 15 questions from £100 to £1,000,000, with safe havens at £1,000 and £32,000. The hot-seat player confirms each "final answer" on their phone, and can walk away with what they've banked at any point.
- **Lifelines:** 50:50; Ask the Audience (everyone else votes, and the results appear as a bar chart); Phone a Friend (the friend picks an answer and says how sure they are, and you're all in the same room, so talk it through!).
- Everyone else plays along on their phones for armchair points.

The **Scoreboard** adds up everyone's winnings from both games, plus their armchair points.

## The questions

- 5,988 multiple-choice questions plus 84 Fastest Finger First questions. They cover history, geography, science, space, books and art, music, TV and film, sport, food and drink, Christmas, words and pot luck, with some Irish and Korean questions too. They're written to work for everyone from their 30s to their 70s.
- Each question has a source. The TV shows "Source: Wikipedia, '…'" when the answer is revealed, and each phone gets a **Check it** link that opens the right Wikipedia page, so any arguments can be settled on the spot.
- The questions are **scrambled** inside `questions.js`, so you can upload them without seeing the answers.
- The same laptop won't repeat a question until it has used the whole bank. A five-player Chase game uses about 150 questions, and a Millionaire game uses about 30 to 75. That's enough for around 35 Chase games before anything has to come round again.

## If something goes wrong

- **The TV page crashed or got refreshed:** open the same address on the same laptop. The game comes back paused with the clock as it was, and the phones reconnect by themselves. Press **Resume** when you're ready.
- **A phone shows "Looking for the game…":** check that the room code on the phone matches the TV, then rescan the small QR code at the top right of the TV.
- **Someone switched phones:** they join as a new player. You can remove the old one in the lobby between games.
- **To start completely fresh:** use **Start a brand-new room** in the lobby. That clears the players and scores, but questions already asked still won't come back. To allow those again too, click **Reset the questions** just below it. The lobby shows how many are left.
- **Someone's phone died mid-turn:** pause, tap **Answer for [name]**, then resume and let them tell you their answers.
- **Someone joined during a game:** they can watch and vote, and they'll play properly in the next game.

## After Christmas

The database only holds quiz data, but anyone who knew its address could write to it. Once you're done, either delete the Firebase project (*Project settings > General > Delete project*) or change both `true`s in the rules to `false`. You can delete the GitHub repository too.
