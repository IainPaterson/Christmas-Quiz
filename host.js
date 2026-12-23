/* TV screen: runs the game. Everything the phones see is published from here as one "public state". */
(function () {
  const { esc, money, shuffle, rand, LETTERS } = XQ;
  const $ = (s) => document.querySelector(s);

  // acc = chance of a right answer in the head-to-heads. fc = the Final Chase, where they are sharper and quicker
  // (think = seconds per question). Tuned so the family has an even chance with about 19, 27, 33 and 40 steps on the board.
  const CHASERS = {
    frost: { id: 'frost', name: 'Jack Frost', blurb: 'Gentle. A good warm-up.', acc: 0.6, fc: { acc: 0.66, think: [2.8, 4.4] } },
    queen: { id: 'queen', name: 'The Snow Queen', blurb: 'Cold and clever. A fair fight.', acc: 0.72, fc: { acc: 0.75, think: [2.4, 3.8] } },
    krampus: { id: 'krampus', name: 'Krampus', blurb: 'Ruthless. Bring your A-game.', acc: 0.82, fc: { acc: 0.83, think: [2.2, 3.6] } },
    yeti: { id: 'yeti', name: 'The Yeti', blurb: 'A mountain of knowledge. You’ve been warned.', acc: 0.93, fc: { acc: 0.9, think: [2.1, 3.4] } },
  };
  // Original lines for each Chaser, picked at random at key moments
  const LINES = {
    frost: {
      intro: ['I’ll nip at your heels, not your nose. Probably.', 'A little chill never hurt anyone. Much.', 'Wrap up warm. You’ll need it.', 'Cold hands, cold heart, cold hard facts.', 'Let’s see whose brain freezes first.'],
      offer: ['Go on, take the big money. I’m only a light frost.', 'The high road is icy. Mind how you go.', 'Play it safe, or skate on thin ice?'],
      caught: ['Frostbitten! Better luck next winter.', 'Got you. Pop the kettle on and warm up.', 'Iced! No hard feelings.'],
      home: ['Well, that’s a thaw I didn’t see coming.', 'Home and toasty. Well played.', 'You slipped past me. Respect.'],
      fc: ['Two minutes to freeze you out. Here I come.', 'Not bad. Now watch me nip at your heels.'],
      push: ['Brr! You’ve warmed up.', 'Ooh, that stung a little.'],
      cwin: ['Snowed under! Thanks for playing.', 'Frost wins this round. Mince pie, anyone?'],
      twin: ['Melted! Fair play to you all.', 'You lot are too hot for me. Merry Christmas!'],
    },
    queen: {
      intro: ['You may approach the throne. Briefly.', 'I have frozen better players than you.', 'My heart is ice. So is my general knowledge.', 'Do try to keep up.', 'How quaint. Another challenger.'],
      offer: ['My offer is generous. My patience is not.', 'Choose wisely. I never forgive, and rarely forget.', 'Greed suits you. Take the money.'],
      caught: ['Ice to meet you. Now leave.', 'Frozen solid. Next!', 'To the palace dungeon with you.'],
      home: ['Hmph. A rare lapse on my part.', 'Enjoy your little victory. It won’t last.', 'The ice cracked. It shan’t happen again.'],
      fc: ['Your little team has built a snowman. I shall knock it down.', 'Two minutes. More than enough.'],
      push: ['An irritation. Nothing more.', 'How very tiresome.'],
      cwin: ['The kingdom remains mine.', 'Winter is eternal. So is my winning streak.'],
      twin: ['This is merely a temporary thaw.', 'Impossible. Enjoy it while it lasts.'],
    },
    krampus: {
      intro: ['I’ve checked my list. You’re on the naughty side.', 'Ho ho… no.', 'Santa gives presents. I take them back.', 'I can smell fear. And mince pies.', 'Let’s see how naughty your general knowledge is.'],
      offer: ['Go on. Be greedy. I love greedy.', 'Big money? Big sack. Your choice.', 'Take the low offer, little elf. If you dare.'],
      caught: ['Into the sack with you!', 'Naughty list. Permanently.', 'Coal for you this year!'],
      home: ['You got lucky. Krampus doesn’t forget.', 'Grr. Enjoy it while it lasts.', 'Fine. Keep your money. For now.'],
      fc: ['Two minutes. Count your steps while you still can.', 'Run, little elves. Run!'],
      push: ['GRRR. Enjoy it while it lasts.', 'You’ll pay for that one.'],
      cwin: ['Back to the mountains with a full sack!', 'Naughty, every last one of you.'],
      twin: ['Fine. FINE. Same time next year.', 'This isn’t over. I’ll be back next Christmas.'],
    },
    yeti: {
      intro: ['I read encyclopaedias. Then I eat them.', 'You climbed all this way just to lose?', 'I’ve had snacks that were tougher than you.', 'The mountain always wins. I am the mountain.', 'Is this everyone? I was promised a challenge.'],
      offer: ['Aim high. It’s a longer way to fall.', 'Take the money. You’ll need it for the bus home.', 'Any offer you like. The ending’s the same.'],
      caught: ['Avalanche!', 'Flattened. Who’s next?', 'I barely left a footprint.'],
      home: ['Impressive. That almost never happens.', 'You reached the summit. I’ll remember your face.', 'Hmm. I must be getting slow in my old age.'],
      fc: ['Two minutes? I’ll be done in one.', 'A lovely score. I’ll be standing on it shortly.'],
      push: ['ROOOAR! Who told you that?', 'A snowball. How sweet.'],
      cwin: ['Buried. See you at the spring thaw.', 'The summit is mine. It always was.'],
      twin: ['Beaten? By you lot? Nobody will ever believe you.', 'The mountain has fallen. Take a photo.'],
    },
  };
  const LADDER = [100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 1000000];
  const SP = Math.max(1, +XQ.params.get('speed') || 1); // testing only: ?speed=10 runs every clock 10x faster
  const D = (ms) => ms / SP;
  const T = { cb: 60, h2h: 30, fc: 120, push: 10, fff: 30, ata: 20, paf: 30 };
  for (const k in T) T[k] /= SP;
  const HOME = 8; // board rows 0..8: Chaser starts on 0, home is 8
  const STORE = 'xq-host-v1' + (XQ.demo ? '-demo' : '');
  const BEAT = 'xq-beat' + (XQ.demo ? '-demo' : ''); // when the TV page was last running
  const USED = 'xq-used-v1'; // shared with demo mode, so anything seen in a rehearsal is retired on this laptop

  let BANK, net, room, now, S;
  let used = new Set(XQ.ls.get(USED, []));
  let previewTill = 0; // a few seconds of the tension music when it's switched on from the lobby
  const seenEvts = new Set();
  let dead = false; // set while the page is reloading into a new room
  let lastPub = '', lastSave = '', lastHtml = '', armed = null, lastTickSec = null, netErr = '', wakeLock = null;

  /* ---------------- boot ---------------- */
  function boot() {
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    try { BANK = XQ.loadBank(); } catch (e) { return fatal('The question file (questions.js) is missing or damaged.'); }
    try { net = XQ.connect(); } catch (e) { return setupNeeded(); }
    now = net.now;
    S = XQ.ls.get(STORE, null);
    if (!S || S.ver !== 1) S = fresh(XQ.roomCode());
    if (!S.recent) { S.recent = []; S.evFrom = S.lastEvt || ''; }
    S.recent.forEach((k) => seenEvts.add(k));
    // The TV page was closed or refreshed mid-game: come back paused, with the clock as it was
    const beat = XQ.ls.get(BEAT, 0);
    if (beat && inGame() && !S.paused) S.paused = { at: beat };
    room = net.room(S.code);
    room.onPlayers(syncPlayers);
    room.onEvent(S.evFrom, onEvent);
    setInterval(tick, 200);
    tick();
  }

  function fresh(code) {
    return { ver: 1, code, players: {}, joinOrder: [], controller: null, screen: 'lobby', seq: 0, recent: [], evFrom: '', totals: {}, chase: null, mill: null, sound: true, music: true, paused: null, proxy: null };
  }

  /* ---------------- helpers ---------------- */
  const nm = (p) => (S.players[p] && S.players[p].name) || 'Someone';
  const activePids = () => S.joinOrder.filter((p) => S.players[p] && !S.players[p].out);
  const nk = () => (++S.seq).toString(36);
  const tot = (p) => (S.totals[p] = S.totals[p] || { chase: 0, mill: 0, arm: 0 });
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const sfx = (n, arg) => S.sound && XQ.sfx(n, arg);
  const unseen = () => BANK.mc.filter((q) => !used.has(q.id)).length.toLocaleString('en-GB');
  const saveUsed = () => XQ.ls.set(USED, [...used]);
  const inGame = () => (S.screen === 'chase' && S.chase && S.chase.phase !== 'fc-done') || (S.screen === 'mill' && S.mill && S.mill.phase !== 'over');

  /* ---------------- pause / resume ---------------- */
  function pause() { if (!S.paused && inGame()) { S.paused = { at: now() }; XQ.tension(false); sfx('tock'); } }
  const viewNow = () => (S.paused ? S.paused.at : now()); // what the TV draws stands still while paused
  function resume() {
    if (!S.paused) return;
    const d = now() - S.paused.at;
    S.paused = null;
    const shift = (o, keys) => o && keys.forEach((k) => { if (typeof o[k] === 'number') o[k] += d; });
    const c = S.chase, m = S.mill;
    if (c) { shift(c.cb, ['ends']); shift(c.h2h, ['ends', 'cAt', 'rev']); shift(c.fc, ['ends', 'due', 'pends']); }
    if (m) { shift(m.fff, ['start', 'ends', 'rev']); if (m.hs) { shift(m.hs, ['ataEnds', 'lockAt', 'rev']); shift(m.hs.paf, ['ends']); } }
    sfx('tick');
  }

  /* ---------------- quizmaster answering for someone else ---------------- */
  function activeFor() {
    const c = S.chase, m = S.mill;
    if (S.screen === 'chase' && c && (['cb-ready', 'cb', 'offer'].includes(c.phase) || (c.phase === 'h2h' && c.h2h.stage === 'ask'))) return c.order[c.idx];
    if (S.screen === 'mill' && m && m.hs) {
      if (['hs-intro', 'hs-q', 'hs-paf-pick', 'hs-reveal'].includes(m.phase)) return m.hs.pid;
      if (m.phase === 'hs-paf' && m.hs.paf) return m.hs.paf.friend;
    }
    return null;
  }
  // Whose turn it is overall, including the moments when they have nothing to tap
  function turnOwner() {
    const c = S.chase, m = S.mill;
    if (S.screen === 'chase' && c && ['cb-ready', 'cb', 'cb-done', 'offer', 'h2h'].includes(c.phase)) return c.order[c.idx];
    if (S.screen === 'mill' && m && m.hs && ['hs-intro', 'hs-q', 'hs-lock', 'hs-ata', 'hs-paf-pick', 'hs-paf', 'hs-reveal'].includes(m.phase)) return m.hs.pid;
    return null;
  }
  // The override lasts all turn, but only takes over the quizmaster's phone when that player has something to tap
  const proxyNow = () => (S.proxy && S.proxy === activeFor() ? S.proxy : null);

  /* ---------------- atmosphere: Chaser lines and on-screen effects ---------------- */
  function say(e) {
    const pool = (LINES[S.chase.chaser] || {})[e] || [];
    if (pool.length) S.chase.say = { e, text: pool[Math.floor(Math.random() * pool.length)], at: now() };
  }
  function fx(type) {
    try {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const box = document.getElementById('fx');
      if (!box) return;
      if (type === 'flash') { const d = document.createElement('div'); d.className = 'flash'; box.appendChild(d); setTimeout(() => d.remove(), 1000); return; }
      const n = type === 'big' ? 170 : 80, cols = ['#f6c94f', '#e8414f', '#8fd8ff', '#ffffff', '#2fbf6a'];
      for (let i = 0; i < n; i++) {
        const c = document.createElement('i');
        c.className = 'conf';
        c.style.left = Math.random() * 100 + 'vw';
        c.style.background = cols[i % cols.length];
        c.style.animationDelay = Math.random() * (type === 'big' ? 1.6 : 0.8) + 's';
        c.style.animationDuration = 2.4 + Math.random() * 2 + 's';
        box.appendChild(c);
        setTimeout(() => c.remove(), 6000);
      }
    } catch (e) {}
  }

  function pickQ(diffs) {
    for (const d of [...diffs, 1, 2, 3]) {
      const pool = BANK.mc.filter((q) => q.d === d && !used.has(q.id));
      if (pool.length) { const q = pool[Math.floor(Math.random() * pool.length)]; used.add(q.id); saveUsed(); return q; }
    }
    used = new Set(); saveUsed(); // every question has been used: start again
    return pickQ(diffs);
  }
  function makeQ(q, n) {
    const opts = shuffle([q.a, ...q.w.slice(0, n - 1)]);
    return { id: q.id, d: q.d, cat: q.cat, text: q.q, opts, ans: opts.indexOf(q.a), src: q.src };
  }
  function pickFFF() {
    let pool = BANK.fff.filter((f) => !used.has(f.id));
    if (!pool.length) { BANK.fff.forEach((f) => used.delete(f.id)); pool = BANK.fff; }
    const f = pool[Math.floor(Math.random() * pool.length)];
    used.add(f.id); saveUsed();
    return f;
  }
  function chaserPick(q, base) {
    const acc = base + ({ 1: 0.08, 2: 0, 3: -0.1 }[q.d] || 0);
    if (Math.random() < acc) return q.ans;
    const wrong = q.opts.map((_, i) => i).filter((i) => i !== q.ans);
    return wrong[Math.floor(Math.random() * wrong.length)];
  }

  /* ---------------- players & events ---------------- */
  function syncPlayers(obj) {
    for (const [pid, v] of Object.entries(obj || {})) {
      if (!v || !v.name) continue;
      const known = S.players[pid];
      S.players[pid] = { name: String(v.name).slice(0, 18), online: v.online !== false, out: known ? !!known.out : false };
      if (!S.joinOrder.includes(pid)) { S.joinOrder.push(pid); sfx('step'); }
      tot(pid);
    }
    if (!S.controller || !S.players[S.controller] || S.players[S.controller].out) S.controller = activePids()[0] || null;
  }

  function onEvent(key, ev) {
    // Answers sent at almost the same moment can arrive out of order, so check each one off a list
    if (!ev || seenEvts.has(key) || (S.evFrom && key <= S.evFrom)) return;
    seenEvts.add(key); S.recent.push(key);
    if (S.recent.length > 200) { S.recent.sort(); S.evFrom = S.recent.shift(); }
    let pid = ev.pid;
    if (!pid || !S.players[pid]) return;
    if (ev.type === 'cmd') { if (pid === S.controller && !/^(ctl|out|newroom|resetq|sound|music|nextctl)\b/.test(ev.id)) command(ev.id); return; }
    if (ev.type !== 'in' || S.paused) return;
    if (pid === S.controller) pid = proxyNow() || pid;
    if (S.screen === 'chase') chaseIn(pid, ev);
    else if (S.screen === 'mill') millIn(pid, ev);
  }

  /* ---------------- commands (TV buttons + quizmaster's phone) ---------------- */
  function command(id) {
    const [a, b] = String(id).split(':');
    const c = S.chase, m = S.mill;
    if (S.paused && !['resume', 'menu', 'sound', 'music', 'nextctl', 'ctl', 'proxy', 'unproxy'].includes(a)) return;
    switch (a) {
      case 'pause': pause(); break;
      case 'resume': resume(); break;
      case 'proxy': { const af = activeFor(); if (af && af !== S.controller) S.proxy = af; break; }
      case 'unproxy': S.proxy = null; break;
      case 'chase': if (S.screen === 'lobby' && activePids().length) S.screen = 'chase-setup'; break;
      case 'chaser': if (S.screen === 'chase-setup' && CHASERS[b]) chaseStart(b); break;
      case 'mill': if (S.screen === 'lobby') millStart(); break;
      case 'scores': if (!inGame()) S.screen = 'scores'; break;
      case 'menu': S.screen = 'lobby'; S.chase = null; S.mill = null; S.paused = null; S.proxy = null; break;
      case 'cb-go': if (S.screen === 'chase' && c.phase === 'cb-ready') cbGo(); break;
      case 'cb-stop': if (S.screen === 'chase' && c.phase === 'cb') cbEnd(); break;
      case 'skip': if (S.screen === 'chase' && c.phase === 'cb-ready') { c.res[cur()] = { cash: 0, home: false, skipped: true }; nextPlayer(); } break;
      case 'offer': if (S.screen === 'chase' && c.phase === 'cb-done') offerStart(); break;
      case 'pick': if (S.screen === 'chase' && c.phase === 'offer') h2hStart(b); break;
      case 'next': if (S.screen === 'chase' && c.phase === 'h2h-done') nextPlayer(); break;
      case 'fc-go': if (S.screen === 'chase' && c.phase === 'fc-intro') fcGo(); break;
      case 'fc-chase': if (S.screen === 'chase' && c.phase === 'fc-team-done') fcChase(); break;
      case 'fff': if (S.screen === 'mill' && ['intro', 'fff-reveal', 'hs-end'].includes(m.phase)) fffStart(); break;
      case 'fff-end': if (S.screen === 'mill' && m.phase === 'fff') fffReveal(); break;
      case 'hs': if (S.screen === 'mill' && m.phase === 'fff-reveal' && m.fff.winner) hsIntro(m.fff.winner); break;
      case 'hs-random': if (S.screen === 'mill' && m.phase === 'fff-reveal' && !m.fff.winner && m.remaining.length) hsIntro(m.remaining[Math.floor(Math.random() * m.remaining.length)]); break;
      case 'hs-go': if (S.screen === 'mill' && m.phase === 'hs-intro') hsNext(); break;
      case 'ata-end': if (S.screen === 'mill' && m.phase === 'hs-ata') ataClose(); break;
      case 'paf-end': if (S.screen === 'mill' && m.phase === 'hs-paf') { m.hs.paf.done = true; m.phase = 'hs-q'; } break;
      case 'h2h-reveal': if (S.screen === 'chase' && c.phase === 'h2h') h2hReveal(); break;
      case 'h2h-chaser': if (S.screen === 'chase' && c.phase === 'h2h') h2hChaser(); break;
      case 'h2h-next': if (S.screen === 'chase' && c.phase === 'h2h' && c.h2h.cv && !tooSoon(c.h2h.cv)) h2hAdvance(); break;
      case 'hs-reveal': if (S.screen === 'mill' && m.phase === 'hs-lock') hsReveal(); break;
      case 'hs-next': if (S.screen === 'mill' && m.phase === 'hs-reveal' && !tooSoon(m.hs.rev)) hsAfterReveal(); break;
      case 'mill-over': if (S.screen === 'mill' && m.phase === 'hs-end') m.phase = 'over'; break;
      // TV-only lobby actions
      case 'ctl': if (S.players[b]) S.controller = b; break;
      case 'out': if (S.players[b] && S.screen === 'lobby') { S.players[b].out = !S.players[b].out; if (S.controller === b) S.controller = activePids()[0] || null; } break;
      case 'newroom': dead = true; XQ.ls.set(STORE, fresh(XQ.roomCode())); location.reload(); break;
      case 'resetq': if (S.screen === 'lobby') { used = new Set(); saveUsed(); } break;
      case 'sound': S.sound = !S.sound; sfx('sting'); break; // so you can hear it's working
      case 'music': S.music = S.music === false; previewTill = S.music && !inGame() ? Date.now() + 16000 : 0; break;
      case 'nextctl': { const a2 = activePids(); if (a2.length) { S.controller = a2[(a2.indexOf(S.controller) + 1) % a2.length]; S.proxy = null; } break; }
    }
  }

  function controls() {
    const L = [];
    const add = (id, label, opt = {}) => L.push({ id, label, ...opt });
    const c = S.chase, m = S.mill;
    if (S.paused) { add('resume', 'Resume the game'); proxyControls(add); add('menu', 'Quit to menu', { quiet: true, danger: true }); return L; }
    if (S.screen === 'lobby') {
      if (activePids().length) { add('chase', 'Play The Christmas Chase'); add('mill', 'Play Christmas Millionaire'); }
      add('scores', 'Scoreboard', { quiet: true });
    } else if (S.screen === 'chase-setup') {
      for (const k of Object.keys(CHASERS)) add('chaser:' + k, 'Face ' + CHASERS[k].name);
      add('menu', 'Back', { quiet: true });
    } else if (S.screen === 'scores') {
      add('menu', 'Back to the menu');
    } else if (S.screen === 'chase') {
      const p = c.phase;
      if (p === 'cb-ready') { add('cb-go', 'Start the Cash Builder'); add('skip', `Skip ${nm(cur())}`, { quiet: true }); }
      if (p === 'cb') add('cb-stop', 'Stop the clock', { quiet: true, danger: true });
      if (p === 'cb-done') add('offer', 'On to the head-to-head');
      if (p === 'h2h' && c.h2h.stage === 'reveal') {
        const h = c.h2h;
        if (!h.rv) add('h2h-reveal', 'Reveal the answer');
        else if (!h.cv) add('h2h-chaser', `Reveal ${chaser().name}’s answer`);
        else add('h2h-next', h.nc >= h.np || h.np >= HOME ? 'Continue' : 'Next question');
      }
      if (p === 'h2h-done') add('next', c.idx + 1 < c.order.length ? `Next up: ${nm(c.order[c.idx + 1])}` : 'On to the Final Chase');
      if (p === 'fc-intro') add('fc-go', 'Start the team’s two minutes');
      if (p === 'fc-team-done') add('fc-chase', `Start ${chaser().name}’s two minutes`);
      if (p === 'fc-done') { add('scores', 'Scoreboard'); add('menu', 'Back to the menu'); }
      if (p !== 'fc-done') { gameExtras(add); add('menu', 'Quit to menu', { quiet: true, danger: true }); }
    } else if (S.screen === 'mill') {
      const p = m.phase;
      if (p === 'intro') add('fff', 'Fastest Finger First');
      if (p === 'fff') add('fff-end', 'Stop the clock', { quiet: true });
      if (p === 'fff-reveal') { if (m.fff.winner) add('hs', `${nm(m.fff.winner)} to the hot seat`); else { add('fff', 'Try another question'); add('hs-random', 'Pick someone at random', { quiet: true }); } }
      if (p === 'hs-intro') add('hs-go', 'Let’s play');
      if (p === 'hs-ata') add('ata-end', 'Close the vote', { quiet: true });
      if (p === 'hs-paf') add('paf-end', 'Hang up', { quiet: true });
      if (p === 'hs-lock') add('hs-reveal', 'Reveal the answer');
      if (p === 'hs-reveal') add('hs-next', m.hs.ok && m.hs.n < 15 ? `Next question for ${money(LADDER[m.hs.n])}` : 'Continue');
      if (p === 'hs-end') m.remaining.length ? add('fff', m.remaining.length === 1 ? `Next: ${nm(m.remaining[0])} to the hot seat` : 'Next: Fastest Finger First') : add('mill-over', 'Final results');
      if (p === 'over') { add('scores', 'Scoreboard'); add('menu', 'Back to the menu'); }
      if (p !== 'over') { gameExtras(add); add('menu', 'Quit to menu', { quiet: true, danger: true }); }
    }
    return L;
  }
  function proxyControls(add) {
    const af = activeFor();
    if (af && af !== S.controller && af !== S.proxy) add('proxy', `Answer for ${nm(af)}`, { quiet: true });
    if (S.proxy) add('unproxy', `Stop answering for ${nm(S.proxy)}`, { quiet: true });
  }
  function gameExtras(add) {
    proxyControls(add);
    add('pause', 'Pause', { quiet: true });
  }

  /* ================= THE CHASE ================= */
  const ch = () => S.chase;
  const chaser = () => CHASERS[S.chase.chaser];
  const cur = () => S.chase.order[S.chase.idx];

  function chaseStart(cid) {
    const order = shuffle(activePids());
    if (!order.length) return;
    S.chase = { chaser: cid, order, idx: 0, phase: 'cb-ready', res: {}, pot: 0, k: nk() };
    S.screen = 'chase';
    say('intro'); sfx('bells');
  }
  function cbGo() {
    const c = ch();
    c.phase = 'cb';
    c.cb = { cash: 0, right: 0, wrong: 0, ends: now() + T.cb * 1000, toast: null };
    cbNext(); sfx('sting');
  }
  function cbNext() { const b = ch().cb; b.q = makeQ(pickQ(Math.random() < 0.7 ? [1, 2] : [2, 1]), 3); b.k = nk(); }
  function cbEnd() { const c = ch(); c.phase = 'cb-done'; c.res[cur()] = { cash: c.cb.cash }; c.cb.q = null; sfx('sting'); }
  function offerStart() {
    const c = ch(), cash = c.res[cur()].cash;
    const hi = Math.max(10000, Math.round((cash * rand(3, 6)) / 1000) * 1000);
    const lo = cash < 2000 ? -1000 : Math.max(500, Math.round((cash * rand(0.1, 0.4)) / 500) * 500);
    c.h2h = { offers: { hi, mid: cash, lo } };
    c.phase = 'offer'; c.k = nk();
    say('offer'); sfx('sting');
  }
  function h2hStart(choice) {
    const c = ch(), h = c.h2h;
    if (!(choice in h.offers)) return;
    h.choice = choice; h.amount = h.offers[choice];
    h.pos = { hi: 2, mid: 3, lo: 4 }[choice]; h.cpos = 0;
    c.phase = 'h2h'; sfx('sting');
    h2hNext();
  }
  function h2hNext() {
    const h = ch().h2h;
    h.q = makeQ(pickQ(Math.random() < 0.6 ? [2, 3] : [3, 2]), 3);
    h.k = nk(); h.pick = null; h.arm = {}; h.cpick = chaserPick(h.q, chaser().acc);
    h.stage = 'ask'; h.ends = now() + T.h2h * 1000; h.cAt = now() + D(rand(1.5, 5) * 1000);
    h.rev = null; h.rv = null; h.cv = null;
  }
  function h2hLock() {
    const h = ch().h2h;
    h.stage = 'reveal'; h.rev = now();
    h.np = h.pos + (h.pick === h.q.ans ? 1 : 0);
    h.nc = h.cpos + (h.cpick === h.q.ans ? 1 : 0);
    sfx('lock');
  }
  // The quizmaster paces the reveal: the right answer, then the Chaser's answer, then the next question.
  // A second tap straight after the first is ignored, so a double tap can't spoil the suspense.
  const tooSoon = (at) => now() - at < D(700);
  function h2hReveal() {
    const h = ch().h2h;
    if (h.stage !== 'reveal' || h.rv) return;
    h.rv = now(); sfx(h.pick === h.q.ans ? 'chaseRight' : 'chaseWrong');
  }
  function h2hChaser() {
    const h = ch().h2h;
    if (h.stage !== 'reveal' || !h.rv || h.cv || tooSoon(h.rv)) return;
    h.cv = now();
    if (h.nc > h.cpos) sfx('cstep'); else if (h.np > h.pos) sfx('step'); else sfx('tock');
  }
  function h2hAdvance() {
    const c = ch(), h = c.h2h;
    for (const [p, v] of Object.entries(h.arm)) if (v === h.q.ans) tot(p).arm++;
    h.pos = h.np; h.cpos = h.nc;
    if (h.cpos >= h.pos) h2hDone(false);
    else if (h.pos >= HOME) h2hDone(true);
    else h2hNext();
  }
  function h2hDone(home) {
    const c = ch(), h = c.h2h;
    c.phase = 'h2h-done';
    Object.assign(c.res[cur()], { home, amount: h.amount });
    if (home) c.pot += h.amount;
    say(home ? 'home' : 'caught'); sfx(home ? 'win' : 'caught'); fx(home ? 'confetti' : 'flash');
  }
  function nextPlayer() {
    const c = ch();
    c.idx++; c.cb = null; c.h2h = null; c.k = nk();
    if (c.idx >= c.order.length) fcIntro(); else { c.phase = 'cb-ready'; say('intro'); }
  }
  function fcIntro() {
    const c = ch();
    c.idx = c.order.length - 1;
    const home = c.order.filter((p) => c.res[p] && c.res[p].home);
    const team = home.length ? home : [...c.order];
    c.fc = { team, pride: !home.length, pot: Math.max(0, c.pot), steps: team.length, head: team.length, cs: 0 };
    c.phase = 'fc-intro';
  }
  function fcGo() { const c = ch(), f = c.fc; c.phase = 'fc-team'; f.ends = now() + T.fc * 1000; fcNext(); sfx('sting'); }
  function fcNext() { const f = ch().fc; f.q = makeQ(pickQ(Math.random() < 0.75 ? [1, 2] : [2, 1]), 3); f.k = nk(); }
  function fcChase() { const c = ch(), f = c.fc; c.phase = 'fc-chaser'; f.ends = now() + T.fc * 1000; f.cs = 0; f.toast = null; fcCNext(); sfx('sting'); }
  function fcCNext() {
    const f = ch().fc;
    f.q = makeQ(pickQ(Math.random() < 0.75 ? [1, 2] : [2, 1]), 3);
    f.k = nk(); f.cpick = chaserPick(f.q, chaser().fc.acc); f.due = now() + D(rand(...chaser().fc.think) * 1000); f.stage = 'think';
  }
  function fcResume() { const f = ch().fc; f.ends = now() + f.left; f.stage = 'think'; fcCNext(); }
  function fcEnd(won) {
    const c = ch(), f = c.fc;
    c.phase = 'fc-done'; f.won = won; f.q = null; f.leftMs = Math.max(0, f.ends - now());
    if (won && f.pot > 0) { f.share = f.pot / f.team.length; for (const p of f.team) tot(p).chase += f.share; }
    say(won ? 'twin' : 'cwin'); sfx(won ? 'fanfare' : 'caught'); fx(won ? 'big' : 'flash');
  }

  function chaseIn(pid, ev) {
    const c = ch();
    if (!c) return;
    if (c.phase === 'cb-ready' && pid === cur() && ev.k === c.k) return cbGo();
    if (c.phase === 'cb' && pid === cur() && ev.k === c.cb.k) {
      const b = c.cb, ok = ev.v === b.q.ans;
      if (ok) { b.cash += 1000; b.right++; } else b.wrong++;
      b.toast = { ok, a: b.q.opts[b.q.ans], at: now() };
      sfx(ok ? 'good' : 'bad');
      return cbNext();
    }
    if (c.phase === 'offer' && pid === cur() && ev.k === c.k) return h2hStart(ev.v);
    if (c.phase === 'h2h' && c.h2h.stage === 'ask' && ev.k === c.h2h.k && typeof ev.v === 'number') {
      const h = c.h2h;
      if (pid === cur()) { h.pick = ev.v; h2hLock(); } else if (!(pid in h.arm)) h.arm[pid] = ev.v;
      return;
    }
    const f = c.fc;
    if (!f || !f.team.includes(pid) || typeof ev.v !== 'number') return;
    if (c.phase === 'fc-team' && ev.k === f.k) {
      const ok = ev.v === f.q.ans;
      if (ok) f.steps++;
      f.toast = { ok, who: pid, a: f.q.opts[f.q.ans], at: now() };
      sfx(ok ? 'good' : 'bad');
      fcNext();
    } else if (c.phase === 'fc-chaser' && f.stage === 'push' && ev.k === f.pk && ev.v !== f.cpick) {
      const ok = ev.v === f.q.ans;
      if (ok) { if (f.cs > 0) f.cs--; else f.steps++; say('push'); }
      f.toast = { ok, who: pid, push: true, a: f.q.opts[f.q.ans], at: now() };
      sfx(ok ? 'good' : 'bad');
      fcResume();
    }
  }

  function chaseStep(t) {
    const c = ch();
    if (c.phase === 'cb' && t >= c.cb.ends) cbEnd();
    if (c.phase === 'h2h') {
      const h = c.h2h;
      if (h.stage === 'ask' && t >= h.ends) { h.pick = null; h2hLock(); }
    }
    if (c.phase === 'fc-team' && t >= c.fc.ends) { c.phase = 'fc-team-done'; c.fc.q = null; say('fc'); sfx('sting'); }
    if (c.phase === 'fc-chaser') {
      const f = c.fc;
      if (f.stage === 'think') {
        if (t >= f.ends) return fcEnd(true);
        if (t >= f.due) {
          if (f.cpick === f.q.ans) {
            f.cs++; f.toast = { chaser: true, ok: true, a: f.q.opts[f.q.ans], at: t }; sfx('cstep');
            if (f.cs >= f.steps) return fcEnd(false);
            fcCNext();
          } else {
            f.stage = 'push'; f.left = Math.max(0, f.ends - t); f.pk = nk(); f.pends = t + T.push * 1000;
            f.toast = { chaser: true, ok: false, a: f.q.opts[f.cpick], at: t }; sfx('bad');
          }
        }
      } else if (f.stage === 'push' && t >= f.pends) { f.toast = { push: true, none: true, at: t }; fcResume(); }
    }
  }

  /* ================= MILLIONAIRE ================= */
  const mi = () => S.mill;
  const audience = () => activePids().filter((p) => S.mill && S.mill.hs && p !== S.mill.hs.pid);

  function millStart() {
    const r = shuffle(activePids());
    if (!r.length) return;
    S.mill = { remaining: r, res: {}, phase: 'intro', played: [] };
    S.screen = 'mill'; sfx('bells');
  }
  function fffStart() {
    const m = mi();
    if (!m.remaining.length) return;
    if (m.remaining.length === 1) return hsIntro(m.remaining[0]);
    const f = pickFFF();
    m.fff = { id: f.id, q: f.q, items: f.items, src: f.src, disp: shuffle([0, 1, 2, 3]), k: nk(), start: now(), ends: now() + T.fff * 1000, subs: {}, elig: [...m.remaining] };
    m.phase = 'fff'; sfx('sting');
  }
  function fffReveal() {
    const m = mi(), f = m.fff;
    m.phase = 'fff-reveal'; f.rev = now();
    const right = f.elig.filter((p) => f.subs[p] && f.subs[p].ok).sort((a, b) => f.subs[a].ms - f.subs[b].ms);
    f.winner = right[0] || null;
    sfx(f.winner ? 'win' : 'millWrong'); if (f.winner) fx('confetti');
  }
  function hsIntro(pid) {
    const m = mi();
    m.remaining = m.remaining.filter((p) => p !== pid);
    m.hs = { pid, n: 0, life: { fifty: true, ata: true, paf: true }, banked: 0, ik: nk() };
    m.phase = 'hs-intro'; sfx('sting');
  }
  function hsNext() {
    const m = mi(), h = m.hs;
    h.n++;
    const d = h.n <= 5 ? [1, 2] : h.n <= 10 ? [2, 3] : [3, 2];
    h.q = makeQ(pickQ(d), 4);
    Object.assign(h, { k: nk(), removed: [], pick: null, arm: {}, ata: null, paf: null, walked: false, ok: null, rev: null });
    m.phase = 'hs-q'; sfx('whoosh');
  }
  function ataClose() {
    const m = mi(), h = m.hs;
    const counts = [0, 0, 0, 0];
    for (const v of Object.values(h.votes || {})) if (counts[v] != null) counts[v]++;
    const n = counts.reduce((a, b) => a + b, 0);
    h.ata = { pct: counts.map((x) => (n ? Math.round((100 * x) / n) : 0)), n };
    m.phase = 'hs-q';
  }
  function hsReveal() {
    const m = mi(), h = m.hs;
    m.phase = 'hs-reveal'; h.rev = now(); h.nk2 = nk();
    h.ok = !h.walked && h.pick === h.q.ans;
    for (const [p, v] of Object.entries(h.arm)) if (v === h.q.ans) tot(p).arm++;
    if (h.walked) { h.final = h.banked; sfx('sting'); }
    else if (h.ok) {
      h.banked = LADDER[h.n - 1]; if (h.n === 15) h.final = 1000000;
      sfx(h.n === 15 ? 'fanfare' : h.n === 5 || h.n === 10 ? 'win' : 'millRight', h.n);
      if (h.n === 15) fx('big'); else if (h.n === 5 || h.n === 10) fx('confetti');
    }
    else { h.final = h.n > 10 ? 32000 : h.n > 5 ? 1000 : 0; sfx('millWrong'); }
  }
  function hsAfterReveal() { const h = mi().hs; if (h.ok && h.n < 15) hsNext(); else hsEnd(); }
  function hsEnd() {
    const m = mi(), h = m.hs;
    m.phase = 'hs-end'; m.res[h.pid] = h.final; m.played.push(h.pid);
    tot(h.pid).mill += h.final;
  }

  function millIn(pid, ev) {
    const m = mi();
    if (!m) return;
    const h = m.hs;
    if (m.phase === 'fff') {
      const f = m.fff;
      if (ev.k !== f.k || !f.elig.includes(pid) || f.subs[pid]) return;
      const order = (Array.isArray(ev.v) ? ev.v : []).map((d) => f.disp[d]);
      // The phone times itself (so slow Wi-Fi isn't penalised), but a refreshed phone restarts its stopwatch: then use the TV's
      let ms = +ev.ms || T.fff * 1000;
      const tv = now() - f.start;
      if (tv - ms > 2500) ms = tv;
      f.subs[pid] = { ok: order.length === 4 && order.every((x, i) => x === i), ms: Math.max(0, Math.min(ms, T.fff * 1000)) };
      if (f.elig.every((p) => f.subs[p])) fffReveal();
      return;
    }
    if (!h) return;
    if (m.phase === 'hs-intro' && pid === h.pid && ev.k === h.ik) return hsNext();
    if (m.phase === 'hs-q' && ev.k === h.k) {
      if (pid !== h.pid) { if (typeof ev.v === 'number' && !(pid in h.arm)) h.arm[pid] = ev.v; return; }
      if (ev.life === 'fifty' && h.life.fifty) { h.life.fifty = false; h.removed = shuffle([0, 1, 2, 3].filter((i) => i !== h.q.ans)).slice(0, 2); sfx('tick'); return; }
      if (ev.life === 'ata' && h.life.ata && audience().length) { h.life.ata = false; m.phase = 'hs-ata'; h.ataK = nk(); h.votes = {}; h.ataEnds = now() + T.ata * 1000; sfx('sting'); return; }
      if (ev.life === 'paf' && h.life.paf && audience().length) { h.life.paf = false; m.phase = 'hs-paf-pick'; h.pk = nk(); return; }
      if (ev.walk) { h.walked = true; h.pick = null; m.phase = 'hs-lock'; h.lockAt = now(); sfx('lock'); return; }
      if (typeof ev.v === 'number' && !h.removed.includes(ev.v)) { h.pick = ev.v; m.phase = 'hs-lock'; h.lockAt = now(); sfx('lock'); }
      return;
    }
    if (m.phase === 'hs-ata' && ev.k === h.ataK && pid !== h.pid && !(pid in h.votes) && typeof ev.v === 'number') {
      h.votes[pid] = ev.v;
      if (audience().every((p) => p in h.votes)) ataClose();
      return;
    }
    if (m.phase === 'hs-paf-pick' && pid === h.pid && ev.k === h.pk && audience().includes(ev.v)) {
      m.phase = 'hs-paf'; h.paf = { friend: ev.v, k: nk(), ends: now() + T.paf * 1000, v: null, conf: null };
      return;
    }
    if (m.phase === 'hs-paf' && h.paf && pid === h.paf.friend && ev.k === h.paf.k && typeof ev.v === 'number') {
      h.paf.v = ev.v; h.paf.conf = ['sure', 'think', 'guess'].includes(ev.conf) ? ev.conf : null; h.paf.done = true;
      m.phase = 'hs-q';
      return;
    }
    if (m.phase === 'hs-reveal' && pid === h.pid && ev.k === h.nk2) return hsAfterReveal();
  }

  function millStep(t) {
    const m = mi(), h = m.hs;
    if (m.phase === 'fff' && t >= m.fff.ends) fffReveal();
    if (m.phase === 'hs-ata' && t >= h.ataEnds) ataClose();
    if (m.phase === 'hs-paf' && t >= h.paf.ends) { h.paf.done = true; m.phase = 'hs-q'; }
  }

  /* ---------------- tick: deadlines, render, publish, save ---------------- */
  function tick() {
    if (dead) return;
    const t = now();
    try {
      if (!S.paused) {
        if (S.screen === 'chase' && S.chase) chaseStep(t);
        if (S.screen === 'mill' && S.mill) millStep(t);
      }
      if (S.proxy && (S.proxy === S.controller || (S.proxy !== activeFor() && S.proxy !== turnOwner()))) S.proxy = null;
      const c = S.chase, m = S.mill;
      const tense = !S.paused && ((S.screen === 'chase' && c && c.phase === 'h2h' && !c.h2h.cv) || (S.screen === 'mill' && m && ['hs-q', 'hs-ata', 'hs-paf', 'hs-paf-pick', 'hs-lock'].includes(m.phase)));
      const left = previewTill - Date.now(); // in the lobby: eight seconds of each game's tune
      const tune = tense ? S.screen : left > 8000 ? 'chase' : left > 0 && !inGame() ? 'mill' : false;
      const locked = tense && (S.screen === 'chase' ? c.h2h.stage === 'reveal' : m.phase === 'hs-lock');
      XQ.tension(S.sound && S.music !== false && tune, { level: locked ? 2 : 1, n: tense && S.screen === 'mill' ? m.hs.n : 1 });
    } catch (e) { console.error(e); }
    renderTV();
    const pub = JSON.stringify(buildPublic());
    if (pub !== lastPub) { lastPub = pub; Promise.resolve(room.setState(JSON.parse(pub))).then(() => { if (netErr) { netErr = ''; lastHtml = ''; } }, (e) => { netErr = 'Can’t save to Firebase: ' + (e && e.message ? e.message : e) + '. Check the database rules (README step 1).'; lastHtml = ''; lastPub = ''; }); }
    const s = JSON.stringify(S);
    if (s !== lastSave) { lastSave = s; XQ.ls.set(STORE, S); }
    XQ.ls.set(BEAT, t);
    clocks();
  }

  /* ---------------- public state for the phones ---------------- */
  function timerInfo() {
    const t = timerRaw();
    if (t && S.paused) return { paused: Math.max(0, t.ends - S.paused.at), total: t.total };
    return t;
  }
  function timerRaw() {
    const c = S.chase, m = S.mill;
    if (S.screen === 'chase' && c) {
      if (c.phase === 'cb') return { ends: c.cb.ends, total: T.cb * 1000 };
      if (c.phase === 'h2h' && c.h2h.stage === 'ask') return { ends: c.h2h.ends, total: T.h2h * 1000 };
      if (c.phase === 'fc-team') return { ends: c.fc.ends, total: T.fc * 1000 };
      if (c.phase === 'fc-chaser') return c.fc.stage === 'push' ? { ends: c.fc.pends, total: T.push * 1000 } : { ends: c.fc.ends, total: T.fc * 1000 };
    }
    if (S.screen === 'mill' && m) {
      if (m.phase === 'fff') return { ends: m.fff.ends, total: T.fff * 1000 };
      if (m.phase === 'hs-ata') return { ends: m.hs.ataEnds, total: T.ata * 1000 };
      if (m.phase === 'hs-paf') return { ends: m.hs.paf.ends, total: T.paf * 1000 };
    }
    return null;
  }

  function buildPublic() {
    const P = {
      v: 1, code: S.code, screen: S.screen, controller: S.controller,
      players: activePids().map((p) => ({ pid: p, name: nm(p), off: !S.players[p].online })),
      timer: timerInfo(), controls: controls().map(({ id, label, danger, quiet }) => ({ id, label, danger: !!danger, main: !danger && !quiet })), prompts: {},
    };
    for (const p of S.joinOrder) {
      if (S.players[p].out) P.prompts[p] = watch('Sitting out', 'The quizmaster has taken you out of the game.');
      else if (S.paused) P.prompts[p] = watch('Paused', 'The quizmaster has paused the game. Hang tight!');
      else if (p === S.controller && proxyNow()) P.prompts[p] = { ...promptFor(S.proxy), proxyFor: nm(S.proxy) };
      else P.prompts[p] = promptFor(p);
    }
    return P;
  }

  const watch = (title, msg, extra = {}) => ({ kind: 'watch', title, msg, ...extra });
  function mcPrompt(q, k, o = {}) {
    return { kind: 'mc', k, cat: q.cat, q: q.text, opts: q.opts, removed: o.removed || [], picked: o.picked ?? null, note: o.note || '', confirm: !!o.confirm, conf: !!o.conf, extras: o.extras || null, info: o.info || null, title: o.title || '', walk: o.walk || null, fast: !!o.fast };
  }
  function revealPrompt(q, picked, arm) {
    const ans = q.opts[q.ans], src = { t: q.src, u: XQ.srcUrl(q.src) };
    if (picked == null) return { kind: 'result', tone: 'info', title: 'The answer was…', msg: ans, src };
    if (picked === q.ans) return { kind: 'result', tone: 'good', title: 'Correct!', msg: ans + (arm ? ' · +1 armchair point' : ''), src };
    return { kind: 'result', tone: 'bad', title: 'Not this time', msg: `You said ${q.opts[picked]}. The answer was ${ans}.`, src };
  }

  function promptFor(p) {
    if (S.screen === 'lobby') return watch('You’re in!', p === S.controller ? 'You’re the quizmaster. Pick a game with the buttons below.' : 'Waiting for the quizmaster to pick a game…');
    if (S.screen === 'scores') return watch('Scoreboard', 'Have a look at the TV.');
    if (S.screen === 'chase-setup') return watch('The Christmas Chase', 'The quizmaster is choosing who you’ll face…');
    if (S.screen === 'chase' && S.chase) return chasePrompt(p);
    if (S.screen === 'mill' && S.mill) return millPrompt(p);
    return watch('', '');
  }

  function chasePrompt(p) {
    const c = ch(), cz = chaser().name;
    if (!c.order.includes(p)) return watch('Next game', 'You joined mid-game, so you’ll play in the next one. Enjoy the show!');
    const me = p === cur(), who = nm(cur());
    switch (c.phase) {
      case 'cb-ready': return me ? { kind: 'choice', k: c.k, title: 'You’re up!', msg: `60 seconds of quick-fire questions, £1,000 for each right answer. Then you face ${cz}.`, options: [{ id: 'go', label: 'Start my Cash Builder' }] } : watch(`${who} is up next`, 'Watch the Cash Builder on the TV.');
      case 'cb': return me ? mcPrompt(c.cb.q, c.cb.k, { note: `Banked ${money(c.cb.cash)}`, fast: true }) : watch(`${who}’s Cash Builder`, `${money(c.cb.cash)} banked so far`);
      case 'cb-done': return { kind: 'result', tone: 'info', title: `${me ? 'You' : who} banked ${money(c.res[cur()].cash)}`, msg: `Next: the head-to-head against ${cz}.` };
      case 'offer': {
        const o = c.h2h.offers;
        return me ? { kind: 'choice', k: c.k, title: `${cz} makes you an offer`, msg: 'Pick where you start on the board.', options: [
          { id: 'hi', label: `Higher offer: ${money(o.hi)}`, sub: 'Start a step closer to the Chaser (6 to get home)' },
          { id: 'mid', label: `Keep ${money(o.mid)}`, sub: 'Start three steps ahead (5 to get home)' },
          { id: 'lo', label: `Lower offer: ${money(o.lo)}`, sub: 'Start a step further away (4 to get home)' },
        ] } : watch(`${who} is choosing an offer`, 'Shout your advice!');
      }
      case 'h2h': {
        const h = c.h2h;
        if (h.stage === 'ask') {
          if (me) return mcPrompt(h.q, h.k, { picked: h.pick, note: `Playing for ${money(h.amount)} · ${plural(HOME - h.pos, 'step')} from home` });
          return mcPrompt(h.q, h.k, { picked: h.arm[p] ?? null, note: 'Play along for armchair points' });
        }
        if (!h.rv) return watch(h.pick == null ? 'Time’s up!' : me ? 'Locked in…' : `${who} has answered`, 'Eyes on the TV for the reveal…');
        return revealPrompt(h.q, me ? h.pick : h.arm[p] ?? null, !me);
      }
      case 'h2h-done': {
        const r = c.res[cur()];
        return { kind: 'result', tone: r.home ? 'good' : 'bad', title: r.home ? `${me ? 'You’re' : who + ' is'} home!` : `${me ? 'You were' : who + ' was'} caught!`, msg: r.home ? `${money(r.amount)} goes into the team pot.` : `${cz} takes the ${money(r.amount)}.` };
      }
      case 'fc-intro': case 'fc-team-done': {
        const f = c.fc, mine = f.team.includes(p);
        if (c.phase === 'fc-intro') return mine ? watch('You’re in the Final Chase', `Questions appear on your phone. The team’s first tap counts, right or wrong. Head start: ${plural(f.head, 'step')}.`) : watch('The Final Chase', 'You were caught, so cheer on the team!');
        return watch(`The team made ${plural(f.steps, 'step')}`, mine ? `Now ${cz} chases. When the Chaser gets one wrong, you can push them back. Get ready!` : `${cz} needs ${f.steps} in two minutes.`);
      }
      case 'fc-team': {
        const f = c.fc;
        return f.team.includes(p) ? mcPrompt(f.q, f.k, { note: `Team: ${plural(f.steps, 'step')} · first tap counts!`, fast: true }) : watch('The Final Chase', `The team has ${plural(f.steps, 'step')}.`);
      }
      case 'fc-chaser': {
        const f = c.fc, mine = f.team.includes(p);
        if (f.stage === 'push' && mine) return mcPrompt(f.q, f.pk, { removed: [f.cpick], title: 'Push back!', note: `${cz} got it wrong. Get it right to push them back. First tap counts!`, fast: true });
        return watch(`${cz} is chasing`, `${f.cs} of ${f.steps}. ${mine ? 'Be ready to push back!' : ''}`);
      }
      case 'fc-done': {
        const f = c.fc, mine = f.team.includes(p);
        if (f.won) return { kind: 'result', tone: 'good', title: f.pride ? 'You beat the Chaser!' : 'You beat the Chaser!', msg: f.pride ? 'Bragging rights only this time.' : mine ? `${money(f.share)} each!` : `The team shares ${money(f.pot)}.` };
        return { kind: 'result', tone: 'bad', title: `${cz} caught the team`, msg: f.pot ? `${money(f.pot)} goes back to the North Pole.` : 'Better luck next time!' };
      }
    }
    return watch('', '');
  }

  function millPrompt(p) {
    const m = mi(), h = m.hs;
    const inGame = m.remaining.includes(p) || m.played.includes(p) || (h && h.pid === p);
    // Late arrivals can still vote in Ask the Audience and be phoned as a friend
    const helping = h && ((m.phase === 'hs-ata' && p !== h.pid) || (m.phase === 'hs-paf' && h.paf && h.paf.friend === p));
    if (!inGame && !helping) return watch('Next game', 'You joined mid-game, so you’ll play in the next one. You can still vote when the audience is asked.');
    switch (m.phase) {
      case 'intro': return watch('Christmas Millionaire', 'First up: Fastest Finger First. Get your finger ready!');
      case 'fff': {
        const f = m.fff;
        if (!f.elig.includes(p)) return watch('Fastest Finger First', 'You’ve had your turn. Watch the others race!');
        return { kind: 'order', k: f.k, q: f.q, items: f.disp.map((i) => f.items[i][0]), done: !!f.subs[p] };
      }
      case 'fff-reveal': {
        const f = m.fff, s = f.subs[p];
        if (!f.elig.includes(p)) return watch('Fastest Finger First', f.winner ? `${nm(f.winner)} wins!` : 'Nobody got it!');
        if (f.winner === p) return { kind: 'result', tone: 'good', title: 'You’re fastest!', msg: `Head to the hot seat. (${(s.ms / 1000).toFixed(2)} seconds)` };
        if (s && s.ok) return { kind: 'result', tone: 'info', title: 'Right, but not fastest', msg: `${(s.ms / 1000).toFixed(2)} seconds. ${f.winner ? nm(f.winner) + ' beat you to it.' : ''}` };
        return { kind: 'result', tone: 'bad', title: s ? 'Wrong order' : 'Too slow!', msg: f.winner ? `${nm(f.winner)} goes to the hot seat.` : 'Nobody got it. Try another!' };
      }
      case 'hs-intro': return p === h.pid ? { kind: 'choice', k: h.ik, title: 'You’re in the hot seat!', msg: '15 questions to £1,000,000. Safe havens at £1,000 and £32,000. Three lifelines.', options: [{ id: 'go', label: 'Let’s play' }] } : watch(`${nm(h.pid)} is in the hot seat`, 'You can play along on every question.');
      case 'hs-q': case 'hs-paf-pick': case 'hs-paf': case 'hs-ata': case 'hs-lock': {
        const val = money(LADDER[h.n - 1]);
        if (p === h.pid) {
          if (m.phase === 'hs-paf-pick') return { kind: 'choice', k: h.pk, title: 'Phone a Friend', msg: 'Who do you want to call?', options: audience().map((a) => ({ id: a, label: nm(a) })) };
          if (m.phase === 'hs-paf') return watch(`Calling ${nm(h.paf.friend)}…`, 'They have 30 seconds to answer on their phone.');
          if (m.phase === 'hs-ata') return watch('Asking the audience…', 'Their votes will appear on the TV.');
          if (m.phase === 'hs-lock' && h.walked) return watch('You’re walking away…', `${money(h.banked)} is yours. The quizmaster will show you what the answer was.`);
          if (m.phase === 'hs-lock') return watch('Final answer…', `${LETTERS[h.pick]}: ${h.q.opts[h.pick]}`);
          const info = [];
          if (h.ata) info.push('Audience: ' + h.ata.pct.map((x, i) => (h.removed.includes(i) ? null : `${LETTERS[i]} ${x}%`)).filter(Boolean).join(' · '));
          if (h.paf && h.paf.done) info.push(h.paf.v == null ? `${nm(h.paf.friend)} didn’t answer in time.` : `${nm(h.paf.friend)} says ${LETTERS[h.paf.v]} (${{ sure: 'sure', think: 'thinks so', guess: 'guessing' }[h.paf.conf] || 'no idea how sure'})`);
          return mcPrompt(h.q, h.k, {
            title: `Question ${h.n} for ${val}`, removed: h.removed, confirm: true, info,
            extras: [{ id: 'fifty', label: '50:50', off: !h.life.fifty }, { id: 'ata', label: 'Ask the Audience', off: !h.life.ata || !audience().length }, { id: 'paf', label: 'Phone a Friend', off: !h.life.paf || !audience().length }],
            walk: h.banked > 0 ? { label: `Walk away with ${money(h.banked)}` } : null,
          });
        }
        if (m.phase === 'hs-ata') return mcPrompt(h.q, h.ataK, { title: 'Ask the Audience', note: `${nm(h.pid)} needs your vote!`, removed: h.removed, picked: h.votes[p] ?? null });
        if (m.phase === 'hs-paf' && p === h.paf.friend) return mcPrompt(h.q, h.paf.k, { title: `${nm(h.pid)} is calling you!`, note: 'Pick an answer, then say how sure you are.', removed: h.removed, conf: true });
        if (m.phase === 'hs-lock' && h.walked) return watch(`${nm(h.pid)} is walking away`, `With ${money(h.banked)}. But what was the answer?`);
        if (m.phase === 'hs-lock') return watch(`${nm(h.pid)} says final answer…`, `${LETTERS[h.pick]}: ${h.q.opts[h.pick]}`);
        return mcPrompt(h.q, h.k, { title: `For ${val}`, note: 'Play along for armchair points', removed: h.removed, picked: h.arm[p] ?? null });
      }
      case 'hs-reveal': {
        if (p === h.pid) {
          if (h.walked) return { kind: 'result', tone: 'info', title: `You walk away with ${money(h.final)}`, msg: `The answer was ${h.q.opts[h.q.ans]}.`, src: { t: h.q.src, u: XQ.srcUrl(h.q.src) } };
          if (h.ok && h.n < 15) return { kind: 'choice', k: h.nk2, title: `Correct! ${money(LADDER[h.n - 1])}`, msg: h.q.opts[h.q.ans], src: { t: h.q.src, u: XQ.srcUrl(h.q.src) }, options: [{ id: 'next', label: `Next question for ${money(LADDER[h.n])}` }], tone: 'good' };
          if (h.ok) return { kind: 'result', tone: 'good', title: 'You’re a Christmas Millionaire!', msg: '£1,000,000!', src: { t: h.q.src, u: XQ.srcUrl(h.q.src) } };
          return { kind: 'result', tone: 'bad', title: `Wrong… you leave with ${money(h.final)}`, msg: `The answer was ${h.q.opts[h.q.ans]}.`, src: { t: h.q.src, u: XQ.srcUrl(h.q.src) } };
        }
        return revealPrompt(h.q, h.arm[p] ?? null, true);
      }
      case 'hs-end': return { kind: 'result', tone: 'info', title: `${p === h.pid ? 'You' : nm(h.pid)} won ${money(h.final)}`, msg: m.remaining.length > 1 ? 'Next: Fastest Finger First.' : m.remaining.length ? `Last up: ${nm(m.remaining[0])}.` : 'That’s everyone!' };
      case 'over': return watch('Game over', 'Results are on the TV.');
    }
    return watch('', '');
  }

  /* ================= TV RENDERING ================= */
  function renderTV() {
    let html;
    try { html = view(); } catch (e) { console.error(e); html = `<main class="banner"><h1>Something went wrong</h1><p>${esc(e.message)}</p></main>`; }
    const c = S.chase, m = S.mill;
    const tenseLook = !S.paused && ((S.screen === 'mill' && m && m.phase === 'hs-lock') || (S.screen === 'chase' && c && c.phase === 'h2h' && c.h2h.stage === 'reveal' && !c.h2h.cv));
    const cls = ({ 'chase-setup': 'chase', chase: 'chase', mill: 'mill' }[S.screen] || 'lobby') + (tenseLook ? ' tense' : '');
    if (document.body.className !== cls) document.body.className = cls;
    if (html === lastHtml) return;
    lastHtml = html;
    const next = document.createElement('div');
    next.id = 'app';
    next.innerHTML = html;
    morphdom($('#app'), next);
  }

  function view() {
    const body = S.screen === 'lobby' ? lobbyView() : S.screen === 'scores' ? scoresView() : S.screen === 'chase-setup' ? chaserPickView() : S.screen === 'chase' ? chaseView() : millView();
    const paused = S.paused ? `<div class="paused-ov"><b>Paused</b><p>Press Resume when everyone’s ready.</p></div>` : '';
    return header() + `<main>${netErr ? `<div class="neterr">${esc(netErr)}</div>` : ''}${body}${paused}</main>` + footer();
  }

  function joinUrl() {
    const u = new URL('play.html', location.href);
    u.search = ''; u.hash = '';
    u.searchParams.set('room', S.code);
    if (XQ.demo) u.searchParams.set('demo', '1');
    return u.toString();
  }
  let qrCache = {};
  function qrSvg(text) {
    if (qrCache[text]) return qrCache[text];
    const qr = qrcode(0, 'M'); qr.addData(text); qr.make();
    return (qrCache[text] = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true }));
  }

  function header() {
    const t = timerInfo();
    const title = { lobby: 'Christmas Quiz Night', scores: 'Scoreboard', 'chase-setup': 'The Christmas Chase', chase: 'The Christmas Chase', mill: 'Christmas Millionaire' }[S.screen];
    return `<header>
      <div class="brand">${esc(title)}</div>
      <div class="clock ${t ? '' : 'off'}">${!t ? '' : t.paused != null ? `<span class="secs">${fmtSecs(Math.ceil(t.paused / 1000))}</span><span class="bar ${t.paused < 10000 ? 'low' : ''}"><i style="width:${((100 * t.paused) / t.total).toFixed(1)}%"></i></span>` : `<span class="secs" data-ends="${t.ends}"></span><span class="bar"><i data-ends="${t.ends}" data-total="${t.total}"></i></span>`}</div>
      ${S.screen === 'lobby' ? '' : `<div class="mini-join"><div class="mini-qr">${qrSvg(joinUrl())}</div><div>Join<br><b>${esc(S.code)}</b></div></div>`}
    </header>`;
  }

  const fmtSecs = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s));
  function footer() {
    const ctl = controls();
    const who = S.controller ? `Quizmaster: <b>${esc(nm(S.controller))}</b>${S.screen !== 'lobby' && activePids().length > 1 ? ` (<button class="link" data-cmd="nextctl">change</button>)` : ''}` : 'Quizmaster: the first person to join';
    return `<footer>
      <div class="ctl">${ctl.map((c, i) => `<button data-cmd="${esc(c.id)}" class="${c.quiet ? 'quiet' : 'go'}${c.danger ? ' danger' : ''}${armed === c.id ? ' armed' : ''}">${armed === c.id ? 'Press again to confirm' : esc(c.label)}<small>${i < 9 ? i + 1 : ''}</small></button>`).join('')}</div>
      <div class="meta">${who} · ${!XQ.audioReady && S.sound ? '<b class="demo">Click anywhere on this screen to turn the sound on</b>' : `<button class="link" data-cmd="sound">${S.sound ? 'Sound on' : 'Sound off'}</button>`} · <button class="link" data-cmd="music">${S.music === false ? 'Tension music off' : 'Tension music on'}</button> · <button class="link" data-act="fs">Full screen</button>${XQ.demo ? ' · <b class="demo">Demo mode</b>' : ''}</div>
    </footer>`;
  }

  function playerChips(list, mark = () => '') {
    return list.map((p) => `<span class="chip ${S.players[p].online ? '' : 'offline'}">${esc(nm(p))}${mark(p)}</span>`).join('');
  }

  function lobbyView() {
    const url = joinUrl();
    const ps = S.joinOrder;
    return `<section class="lobby">
      <div class="join-card">
        <div class="qr">${qrSvg(url)}</div>
        <div class="join-text">
          <h1>Scan to join</h1>
          <p>Point your phone camera at the code, type your name, and you’re in.</p>
          <p class="room">Room <b>${esc(S.code)}</b></p>
          ${XQ.demo ? `<p class="demo-link">Demo mode: <a href="${esc(url)}" target="_blank" rel="noopener">open a phone in a new tab</a></p>` : `<p class="url">${esc(url)}</p>`}
        </div>
      </div>
      <div class="roster">
        <h2>${ps.length ? plural(activePids().length, 'player') : 'Waiting for players…'}</h2>
        <ul class="${ps.length > 8 ? 'many' : ''}">${ps.map((p) => `<li class="${S.players[p].out ? 'out' : ''}">
          <span class="nm">${esc(nm(p))}${S.controller === p ? ' <em class="crown">Quizmaster</em>' : ''}${S.players[p].online ? '' : ' <em class="off">offline</em>'}</span>
          <span class="acts">${S.controller !== p && !S.players[p].out ? `<button class="link" data-cmd="ctl:${p}">Make quizmaster</button>` : ''}<button class="link" data-cmd="out:${p}">${S.players[p].out ? 'Bring back' : 'Remove'}</button></span>
        </li>`).join('')}</ul>
        ${ps.length > 5 ? '' : `<p class="hint">The first person to join becomes the quizmaster: their phone gets the buttons that run the show. Questions stay hidden until they appear on screen.</p>`}
        <p class="hint"><button class="link danger" data-cmd="newroom">${armed === 'newroom' ? 'Click again to confirm' : 'Start a brand-new room'}</button> (clears players and scores; everyone scans again).</p>
        <p class="hint">${unseen()} of ${BANK.mc.length.toLocaleString('en-GB')} questions not used yet. <button class="link danger" data-cmd="resetq">${armed === 'resetq' ? 'Click again to confirm' : 'Reset the questions'}</button> (they can all come up again).</p>
      </div>
    </section>`;
  }

  function scoresView() {
    const rows = activePids().map((p) => ({ p, ...tot(p), all: tot(p).chase + tot(p).mill })).sort((a, b) => b.all - a.all || b.arm - a.arm);
    return `<section class="scores ${rows.length > 8 ? 'many' : ''}">
      <h1>Tonight’s winnings</h1>
      <table class="${rows.length > 8 ? 'many' : ''}"${rows.length > 14 ? ` style="font-size:${(17 / rows.length).toFixed(2)}rem"` : ''}><thead><tr><th></th><th>Player</th><th>The Chase</th><th>Millionaire</th><th>Total</th><th>Armchair points</th></tr></thead>
      <tbody>${rows.map((r, i) => `<tr class="${i === 0 && r.all + r.arm > 0 ? 'lead' : ''}"><td>${i + 1}</td><td>${esc(nm(r.p))}</td><td>${money(r.chase)}</td><td>${money(r.mill)}</td><td><b>${money(r.all)}</b></td><td>${r.arm}</td></tr>`).join('')}</tbody></table>
      <p class="hint">Armchair points: one for every right answer while playing along from the sofa.</p>
    </section>`;
  }

  const ICON = {
    frost: '<svg viewBox="0 0 64 64" class="ico"><g stroke="currentColor" stroke-width="4" stroke-linecap="round" fill="none"><path d="M32 6v52M9.5 19l45 26M9.5 45l45-26"/><path d="M24 10l8 8 8-8M24 54l8-8 8 8M8 30l11 2-4 10M56 30l-11 2 4 10M8 34l11-2-4-10M56 34l-11-2 4-10"/></g></svg>',
    queen: '<svg viewBox="0 0 64 64" class="ico"><path d="M8 48l4-30 12 14 8-20 8 20 12-14 4 30z" fill="currentColor"/><rect x="8" y="51" width="48" height="6" rx="2" fill="currentColor"/></svg>',
    krampus: '<svg viewBox="0 0 64 64" class="ico"><path d="M14 8c-6 14 0 26 10 28M50 8c6 14 0 26-10 28" stroke="currentColor" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="32" cy="40" rx="15" ry="16" fill="currentColor"/><circle cx="26" cy="37" r="3" fill="#0a1430"/><circle cx="38" cy="37" r="3" fill="#0a1430"/></svg>',
    yeti: '<svg viewBox="0 0 64 64" class="ico"><g fill="currentColor"><circle cx="21" cy="13" r="4.500"/><circle cx="43" cy="13" r="4.500"/><path d="M13 36L5 24l-3-9 3 1 0-5 3 4 2-5 2 5 3-2-1 8 6 8zM51 36l8-12 3-9-3 1 0-5-3 4-2-5-2 5-3-2 1 8-6 8z"/><path d="M32 7l3 2 4-1 2 4 4 2 0 5 3 4-1 5 4 5 0 7 2 6-3 4 1 6-5 0-1 5H36l-1-5h-6l-1 5H19l-1-5-5 0 1-6-3-4 2-6 0-7 4-5-1-5 3-4 0-5 4-2 2-4 4 1z"/></g><path d="M22 20q10-7 20 0v8q0 11-10 11T22 28z" fill="#0a1430"/><path d="M24 20l6 3M40 20l-6 3" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/><circle cx="27.500" cy="26" r="2" fill="#fff"/><circle cx="36.500" cy="26" r="2" fill="#fff"/><path d="M26 35.500l2-5 2 5zM34 35.500l2-5 2 5z" fill="#fff"/></svg>',
  };

  function chaserPickView() {
    return `<section class="chaser-pick"><h1>Who will you face?</h1><div class="cards">${Object.values(CHASERS).map((c, i) => `
      <button class="card ${c.id}" data-cmd="chaser:${c.id}">${ICON[c.id]}<b>${esc(c.name)}</b><span>${esc(c.blurb)}</span><small>Gets about ${Math.round(c.acc * 100)}% right, and quicker in the Final Chase</small></button>`).join('')}</div>
      <p class="hint">Everyone plays: each of you builds cash, faces the Chaser alone, then whoever gets home plays the Final Chase together.</p></section>`;
  }

  function qCard(q, o = {}) {
    // o: sel (index), right (bool show answer), marks {i: html}, removed [], cls
    return `<div class="qcard ${o.cls || ''}">
      <div class="qmeta">${esc(q.cat)}${o.label ? ' · ' + esc(o.label) : ''}</div>
      <div class="qtext">${esc(q.text)}</div>
      <div class="opts n${q.opts.length}">${q.opts.map((t, i) => {
        const cls = [(o.removed || []).includes(i) ? 'gone' : '', o.sel === i ? 'sel' : '', o.right && i === q.ans ? 'right' : '', o.right && o.sel === i && i !== q.ans ? 'wrong' : '', o.cross === i ? 'cross' : ''].join(' ');
        return `<div class="opt ${cls}"><span class="l">${LETTERS[i]}</span><span class="t">${(o.removed || []).includes(i) ? '' : esc(t)}</span>${o.marks && o.marks[i] ? `<span class="tags">${o.marks[i]}</span>` : ''}</div>`;
      }).join('')}</div>
      ${o.right && o.src !== false ? `<div class="src">Source: Wikipedia, “${esc(q.src)}”</div>` : ''}
    </div>`;
  }

  function sayHtml(events, maxAge) {
    const c = S.chase, s = c && c.say;
    if (!s || !events.includes(s.e) || (maxAge && viewNow() - s.at > maxAge)) return '';
    const cz = chaser();
    return `<div class="say ${cz.id}">${ICON[cz.id]}<span>“${esc(s.text)}”</span></div>`;
  }
  function toastHtml(x, text) {
    if (!x || viewNow() - x.at > 1600) return '';
    return `<div class="toast ${x.ok ? 'ok' : 'no'}">${text}</div>`;
  }

  function chaseView() {
    const c = ch(), cz = chaser(), who = nm(cur());
    const czTag = `<span class="cz-tag ${cz.id}">${ICON[cz.id]}${esc(cz.name)}</span>`;
    switch (c.phase) {
      case 'cb-ready': return `<section class="banner"><div class="kicker">Player ${c.idx + 1} of ${c.order.length}</div><h1>${esc(who)}</h1><p>Cash Builder: 60 seconds, £1,000 for every right answer.<br>Then a head-to-head against ${czTag}</p>${sayHtml(['intro'])}</section>`;
      case 'cb': {
        const b = c.cb;
        return `<section class="cb"><div class="cb-side"><div class="kicker">${esc(who)}’s Cash Builder</div><div class="big-money">${money(b.cash)}</div><div class="tally">${b.right} right · ${b.wrong} wrong</div></div>
          <div class="cb-main">${qCard(b.q)}${toastHtml(b.toast, b.toast ? (b.toast.ok ? '+£1,000' : 'It was ' + esc(b.toast.a)) : '')}</div></section>`;
      }
      case 'cb-done': return `<section class="banner"><div class="kicker">${esc(who)} banked</div><h1 class="gold">${money(c.res[cur()].cash)}</h1><p>Now for the head-to-head against ${czTag}</p></section>`;
      case 'offer': case 'h2h': case 'h2h-done': return h2hView();
      case 'fc-intro': {
        const f = c.fc;
        return `<section class="banner"><div class="kicker">The Final Chase</div><h1>${f.pride ? 'Playing for pride' : money(f.pot)}</h1>
          <p>${f.pride ? 'Nobody made it home, so everyone plays for bragging rights.' : `${f.team.map(nm).map(esc).join(', ')} made it home.`}</p>
          <p>Two minutes. Questions appear here and on the team’s phones: the team’s first tap counts, right or wrong.<br>Head start: <b>${plural(f.head, 'step')}</b>.</p></section>`;
      }
      case 'fc-team': {
        const f = c.fc, t = f.toast;
        return `<section class="fc"><div class="fc-score"><div class="kicker">Team</div><div class="big-money">${f.steps}</div><div class="tally">steps</div><div class="team">${playerChips(f.team)}</div></div>
          <div class="cb-main">${qCard(f.q)}${toastHtml(t, t ? (t.ok ? `${esc(nm(t.who))}: right!` : `${esc(nm(t.who))}: it was ${esc(t.a)}`) : '')}</div></section>`;
      }
      case 'fc-team-done': {
        const f = c.fc;
        return `<section class="banner"><div class="kicker">The team set a target of</div><h1 class="gold">${plural(f.steps, 'step')}</h1><p>${czTag} has two minutes to catch you.<br>When the Chaser gets one wrong, the team can push them back.</p>${sayHtml(['fc'])}</section>`;
      }
      case 'fc-chaser': {
        const f = c.fc, t = f.toast;
        const pct = Math.min(100, (f.cs / Math.max(1, f.steps)) * 100);
        let tt = '';
        if (t) tt = t.none ? 'No push-back' : t.chaser ? (t.ok ? `${esc(cz.name)}: right` : `${esc(cz.name)} said ${esc(t.a)}… wrong!`) : t.ok ? `${esc(nm(t.who))} pushed back!` : `${esc(nm(t.who))}: no, it was ${esc(t.a)}`;
        return `<section class="fc"><div class="fc-score">
            <div class="race"><div class="lane team"><span>Team</span><b>${f.steps}</b></div><div class="lane chaser"><span>${esc(cz.name)}</span><b>${f.cs}</b></div><div class="track"><i style="width:${pct}%"></i></div></div>
            <div class="tally">${f.stage === 'push' ? '<b class="push">PUSH BACK! Team, tap now!</b>' : `${esc(cz.name)} is answering…`}</div>${sayHtml(['push'], 3500)}</div>
          <div class="cb-main">${qCard(f.q, f.stage === 'push' ? { cross: f.cpick } : {})}${toastHtml(t ? { ...t, ok: t.chaser ? !t.ok : t.ok } : null, tt)}</div></section>`;
      }
      case 'fc-done': {
        const f = c.fc;
        return `<section class="banner ${f.won ? '' : 'lost'}"><div class="kicker">${f.won ? 'The team wins!' : 'Caught!'}</div>
          <h1 class="${f.won ? 'gold' : 'red'}">${f.won ? (f.pride ? 'Bragging rights!' : money(f.pot)) : `${esc(cz.name)} wins`}</h1>
          <p>${f.won ? (f.pride ? `You held off ${esc(cz.name)} with ${plural(f.steps - f.cs, 'step')} to spare.` : `${money(f.share)} each for ${f.team.map(nm).map(esc).join(', ')}.`) : `${esc(cz.name)} caught you with ${fmtLeft(f)} left.`}</p>${sayHtml(['cwin', 'twin'])}</section>`;
      }
    }
    return '';
  }
  function fmtLeft(f) { const s = Math.round((f.leftMs || 0) / 1000); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s} seconds`; }

  function h2hView() {
    const c = ch(), h = c.h2h, cz = chaser(), who = nm(cur());
    let pos = h.pos, cpos = h.cpos, q = '';
    if (c.phase === 'offer') {
      const o = h.offers;
      const rows = [];
      for (let i = 0; i <= HOME; i++) {
        let cls = 'row', txt = '';
        if (i === 0) { cls += ' chaser'; txt = esc(cz.name); }
        else if (i === 2) { cls += ' offer'; txt = `Higher offer <b>${money(o.hi)}</b>`; }
        else if (i === 3) { cls += ' offer mid'; txt = `Cash Builder <b>${money(o.mid)}</b>`; }
        else if (i === 4) { cls += ' offer'; txt = `Lower offer <b>${money(o.lo)}</b>`; }
        else if (i === HOME) { cls += ' home'; txt = 'HOME'; }
        rows.push(`<div class="${cls}">${txt}</div>`);
      }
      return `<section class="h2h"><div class="board">${rows.join('')}</div><div class="h2h-main"><div class="kicker">${esc(who)}, pick your offer</div><h1>${esc(cz.name)} makes an offer</h1><p>Choose on your phone. Higher money means starting closer to the Chaser.</p>${sayHtml(['offer'])}</div></section>`;
    }
    let showAns = false, showChaser = false;
    if (c.phase === 'h2h' && h.stage === 'reveal') {
      showAns = !!h.rv; showChaser = !!h.cv;
      if (showChaser) { pos = h.np; cpos = h.nc; }
    }
    const rows = [];
    for (let i = 0; i <= HOME; i++) {
      let cls = 'row', txt = '';
      if (i < cpos) cls += ' passed';
      if (i === cpos) { cls += ' chaser'; txt = esc(cz.name); }
      if (i === pos && pos < HOME && cpos !== pos) { cls += ' player'; txt = `${esc(who)} <b>${money(h.amount)}</b>`; }
      if (i === pos && cpos === pos) { cls += ' caught'; txt = 'CAUGHT'; }
      if (i === HOME) { cls += ' home'; txt = pos >= HOME ? `${esc(who)} is HOME` : 'HOME'; if (pos >= HOME) cls += ' safe'; }
      rows.push(`<div class="${cls}">${txt}</div>`);
    }
    if (c.phase === 'h2h') {
      const marks = {};
      const addM = (i, html) => (marks[i] = (marks[i] || '') + html);
      if (h.stage === 'reveal' && h.pick != null) addM(h.pick, `<em class="tag p">${esc(who)}</em>`);
      if (showChaser) addM(h.cpick, `<em class="tag c">${esc(cz.name)}</em>`);
      const armN = Object.keys(h.arm).length;
      q = qCard(h.q, { sel: h.stage === 'reveal' ? h.pick : null, right: showAns, marks, label: h.stage === 'ask' ? `${plural(HOME - h.pos, 'step')} from home` : '' })
        + `<div class="status">${h.stage === 'ask' ? `${esc(who)} is answering on their phone${now() >= h.cAt ? ` · ${esc(cz.name)} has locked in` : ''}${armN ? ` · ${armN} playing along` : ''}` : showChaser ? `${esc(cz.name)} got it ${h.nc > h.cpos ? 'right' : 'wrong!'}`
          : showAns ? `${h.pick == null ? 'No answer in time.' : h.pick === h.q.ans ? 'Correct!' : 'Wrong!'} What did ${esc(cz.name)} say?`
          : h.pick == null ? 'Time’s up! No answer.' : `${esc(who)} has locked in. Is it right?`}</div>`;
    } else {
      const r = c.res[cur()];
      q = `<div class="h2h-main"><div class="kicker">${r.home ? 'Home and dry' : 'Caught by ' + esc(cz.name)}</div><h1 class="${r.home ? 'gold' : 'red'}">${money(r.amount)}</h1><p>${r.home ? `goes into the team pot. Pot so far: <b>${money(c.pot)}</b>` : 'is lost.'}</p>${sayHtml(['home', 'caught'])}</div>`;
    }
    return `<section class="h2h"><div class="board">${rows.join('')}</div><div class="h2h-q">${q}</div></section>`;
  }

  function ladder(n, banked) {
    return `<ol class="ladder">${LADDER.map((v, i) => i).reverse().map((i) => `<li class="${i + 1 === n ? 'now' : ''} ${i + 1 < n ? 'won' : ''} ${i === 4 || i === 9 ? 'safe' : ''}"><span>${i + 1}</span>${money(LADDER[i])}</li>`).join('')}</ol>`;
  }
  function lifelines(h) {
    return `<div class="life"><span class="${h.life.fifty ? '' : 'used'}">50:50</span><span class="${h.life.ata ? '' : 'used'}">Audience</span><span class="${h.life.paf ? '' : 'used'}">Friend</span></div>`;
  }

  function millView() {
    const m = mi(), h = m.hs;
    switch (m.phase) {
      case 'intro': return `<section class="banner mill-b"><div class="kicker">Christmas Millionaire</div><h1 class="gold">Fastest Finger First</h1><p>Put four answers in the right order on your phone. Fastest correct player takes the hot seat.<br>Everyone gets one turn in the hot seat.</p><div class="team">${playerChips(m.remaining)}</div></section>`;
      case 'fff': {
        const f = m.fff, done = f.elig.filter((p) => f.subs[p]);
        return `<section class="banner mill-b fffq"><div class="kicker">Fastest Finger First</div><h1>${esc(f.q)}</h1>
          <div class="fff-items">${f.disp.map((i, d) => `<div class="opt"><span class="l">${LETTERS[d]}</span><span class="t">${esc(f.items[i][0])}</span></div>`).join('')}</div>
          <p>${done.length} of ${f.elig.length} answered</p><div class="team">${playerChips(f.elig, (p) => (f.subs[p] ? ' ✓' : ''))}</div></section>`;
      }
      case 'fff-reveal': {
        const f = m.fff;
        const rows = f.elig.map((p) => ({ p, s: f.subs[p] })).sort((a, b) => (b.s && b.s.ok) - (a.s && a.s.ok) || ((a.s && a.s.ms) || 1e9) - ((b.s && b.s.ms) || 1e9));
        return `<section class="fff-rev mill-b"><div><div class="kicker">The correct order</div><ol class="order">${f.items.map(([t, v]) => `<li><span class="t">${esc(t)}</span><b>${esc(v)}</b></li>`).join('')}</ol>
          <div class="src">Sources: Wikipedia, ${f.src.map((s) => '“' + esc(s) + '”').join(', ')}</div></div>
          <div><div class="kicker">Times</div><ul class="times">${rows.map(({ p, s }) => `<li class="${f.winner === p ? 'win' : ''} ${s && s.ok ? 'ok' : 'no'}"><span>${esc(nm(p))}</span><b>${s ? (s.ok ? (s.ms / 1000).toFixed(2) + 's' : 'wrong') : 'no answer'}</b></li>`).join('')}</ul>
          <h2>${f.winner ? `${esc(nm(f.winner))} takes the hot seat!` : 'Nobody got it. Try another!'}</h2></div></section>`;
      }
      case 'hs-intro': return `<section class="banner mill-b"><div class="kicker">In the hot seat</div><h1 class="gold">${esc(nm(h.pid))}</h1><p>15 questions to £1,000,000. Safe havens at £1,000 and £32,000.<br>Lifelines: 50:50, Ask the Audience (everyone else votes), and Phone a Friend (one of you answers on their phone).</p></section>`;
      case 'hs-end': return `<section class="banner mill-b"><div class="kicker">${esc(nm(h.pid))} leaves with</div><h1 class="gold">${money(h.final)}</h1><p>${h.final === 1000000 ? 'A Christmas Millionaire!' : m.remaining.length ? `Still to play: ${m.remaining.map(nm).map(esc).join(', ')}` : 'Everyone has had their turn.'}</p></section>`;
      case 'over': {
        const rows = m.played.map((p) => ({ p, v: m.res[p] || 0 })).sort((a, b) => b.v - a.v);
        return `<section class="scores mill-b"><h1>Christmas Millionaire results</h1><table><tbody>${rows.map((r, i) => `<tr class="${i === 0 ? 'lead' : ''}"><td>${i + 1}</td><td>${esc(nm(r.p))}</td><td><b>${money(r.v)}</b></td></tr>`).join('')}</tbody></table></section>`;
      }
    }
    // hot-seat question views
    const val = money(LADDER[h.n - 1]);
    let overlay = '', o = { removed: h.removed, label: `Question ${h.n} for ${val}` };
    if (m.phase === 'hs-lock') { o.sel = h.pick; o.cls = 'locked'; }
    if (m.phase === 'hs-reveal') { o.sel = h.pick; o.right = true; }
    if (m.phase === 'hs-ata') overlay = `<div class="overlay"><b>Ask the Audience</b><p>${Object.keys(h.votes).length} of ${audience().length} voted. Vote on your phones!</p></div>`;
    if (m.phase === 'hs-paf-pick') overlay = `<div class="overlay"><b>Phone a Friend</b><p>${esc(nm(h.pid))} is choosing who to call…</p></div>`;
    if (m.phase === 'hs-paf') overlay = `<div class="overlay"><b>Calling ${esc(nm(h.paf.friend))}…</b><p>They have 30 seconds to answer on their phone. Talk it through out loud!</p></div>`;
    let side = '';
    if (h.ata) side += `<div class="ata">${h.ata.pct.map((x, i) => `<div class="bar ${h.removed.includes(i) ? 'gone' : ''}"><b>${x}%</b><i style="height:${(x * 0.06).toFixed(2)}rem"></i><span>${LETTERS[i]}</span></div>`).join('')}</div>`;
    if (h.paf && h.paf.done) side += `<div class="paf">${h.paf.v == null ? `${esc(nm(h.paf.friend))} ran out of time` : `${esc(nm(h.paf.friend))} says <b>${LETTERS[h.paf.v]}</b> <em>${{ sure: '“I’m sure”', think: '“I think so”', guess: '“It’s a guess”' }[h.paf.conf] || ''}</em>`}</div>`;
    let status = '';
    if (m.phase === 'hs-q') status = `${esc(nm(h.pid))} is thinking… ${Object.keys(h.arm).length ? `· ${Object.keys(h.arm).length} playing along` : ''}`;
    if (m.phase === 'hs-lock') status = h.walked ? `${esc(nm(h.pid))} is walking away with ${money(h.banked)}. But what was the answer?` : 'Final answer… is it right?';
    if (m.phase === 'hs-reveal') status = h.walked ? `${esc(nm(h.pid))} walks away with ${money(h.final)}` : h.ok ? (h.n === 15 ? 'A CHRISTMAS MILLIONAIRE!' : h.n === 5 ? `Correct! ${val} is safe, whatever happens` : h.n === 10 ? `Correct! ${val} is guaranteed` : `Correct! ${esc(nm(h.pid))} has ${val}`) : `Wrong! ${esc(nm(h.pid))} leaves with ${money(h.final)}`;
    return `<section class="hs mill-b"><div class="hs-main"><div class="hs-top"><div class="kicker">${esc(nm(h.pid))} · banked ${money(h.banked)}</div>${lifelines(h)}</div>
      ${qCard(h.q, o)}<div class="status ${m.phase === 'hs-reveal' ? (h.ok ? 'good' : 'bad') : ''}">${status}</div>${side ? `<div class="aids">${side}</div>` : ''}${overlay}</div>${ladder(h.n, h.banked)}</section>`;
  }

  /* ---------------- clocks & input ---------------- */
  function clocks() {
    const t = now();
    let tickSec = null;
    document.querySelectorAll('[data-ends]').forEach((el) => {
      const left = Math.max(0, +el.dataset.ends - t);
      if (el.dataset.total) { el.style.width = (100 * left) / +el.dataset.total + '%'; el.parentElement.classList.toggle('low', left < 10000); }
      else { const s = Math.ceil(left / 1000); el.textContent = fmtSecs(s); tickSec = s; }
    });
    if (tickSec != null && tickSec <= 10 && tickSec > 0 && tickSec !== lastTickSec && !S.paused) sfx(tickSec % 2 ? 'tick' : 'tock');
    lastTickSec = tickSec;
  }

  function press(id, el) {
    XQ.unlockAudio();
    if (el && el.classList.contains('danger') && armed !== id) { armed = id; lastHtml = ''; setTimeout(() => { if (armed === id) { armed = null; lastHtml = ''; } }, 3000); return; }
    armed = null; lastHtml = '';
    command(id);
    tick();
  }
  function onClick(e) {
    const first = !XQ.audioReady;
    XQ.unlockAudio();
    if (first && !inGame()) sfx('bells'); // proof that the sound is on
    try { if (navigator.wakeLock && !wakeLock) navigator.wakeLock.request('screen').then((w) => { wakeLock = w; w.addEventListener('release', () => (wakeLock = null)); }).catch(() => {}); } catch (err) {}
    const b = e.target.closest('[data-cmd],[data-act]');
    if (!b) return;
    if (b.dataset.act === 'fs') { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); return; }
    if (b.dataset.cmd) press(b.dataset.cmd, b);
  }
  function onKey(e) {
    if (e.target.closest('input,textarea') || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.key === 'Enter') e.preventDefault(); // or the last button clicked would fire as well
    const ctl = controls();
    if (e.key === 'f' || e.key === 'F') { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); return; }
    if (e.key === 'm' || e.key === 'M') return press('sound');
    if ((e.key === 'p' || e.key === 'P') && (S.paused || inGame())) return press(S.paused ? 'resume' : 'pause');
    let i = -1;
    if (/^[1-9]$/.test(e.key)) i = +e.key - 1;
    else if (e.key === 'Enter') i = ctl.findIndex((c) => !c.quiet);
    if (i >= 0 && ctl[i]) press(ctl[i].id, document.querySelector(`footer [data-cmd="${CSS.escape(ctl[i].id)}"]`));
  }

  /* ---------------- setup messages ---------------- */
  function setupNeeded() {
    document.body.className = 'lobby';
    $('#app').innerHTML = `<main><section class="banner"><div class="kicker">One more step</div><h1>Connect Firebase</h1>
      <p>This screen needs your free Firebase database so the phones can talk to it. ${(window.FIREBASE_CONFIG || {}).apiKey && !/PASTE/.test((window.FIREBASE_CONFIG || {}).apiKey) ? 'Your config.js has an apiKey but no <b>databaseURL</b>. Copy the address shown at the top of the Realtime Database page (it ends in firebasedatabase.app) into databaseURL.' : 'Open <b>config.js</b>, paste in your Firebase settings, and upload it again.'} The README has step-by-step instructions.</p>
      <p>Want to try it first? <a href="?demo=1">Open demo mode</a> to play with phones in other tabs of this browser.</p></section></main>`;
  }
  function fatal(msg) { $('#app').innerHTML = `<main><section class="banner"><h1>Can’t start</h1><p>${esc(msg)}</p></section></main>`; }

  window.addEventListener('DOMContentLoaded', boot);
})();
