/* Shared helpers for the TV screen (index.html) and the phones (play.html).
   Networking has two modes:
   - Firebase Realtime Database (the real thing: TV and phones on different devices)
   - Demo mode (?demo=1): every tab in ONE browser talks through localStorage, for rehearsing on a laptop */
(function () {
  const XQ = (window.XQ = {});
  XQ.params = new URLSearchParams(location.search);
  XQ.demo = XQ.params.has('demo');

  XQ.shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  XQ.rand = (a, b) => a + Math.random() * (b - a);
  XQ.money = (n) => (n < 0 ? '−' : '') + '£' + Math.abs(Math.round(n)).toLocaleString('en-GB');
  XQ.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  XQ.id = (n = 10) => { const c = 'abcdefghijkmnpqrstuvwxyz23456789'; let s = ''; for (const x of crypto.getRandomValues(new Uint8Array(n))) s += c[x % c.length]; return s; };
  XQ.roomCode = () => { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; let s = ''; for (const x of crypto.getRandomValues(new Uint8Array(4))) s += c[x % c.length]; return s; };
  XQ.srcUrl = (t) => 'https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent(t) + '&title=Special%3ASearch&go=Go';
  XQ.LETTERS = ['A', 'B', 'C', 'D'];
  XQ.ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
  };

  /* ---------- Question bank ---------- */
  XQ.loadBank = () => {
    const key = new TextEncoder().encode('mistletoe-and-wine');
    const raw = atob(window.XQ_BANK || '');
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i) ^ key[i % key.length];
    return JSON.parse(new TextDecoder().decode(bytes));
  };

  /* ---------- Networking ---------- */
  XQ.firebaseReady = () => {
    const c = window.FIREBASE_CONFIG || {};
    return !!(c.apiKey && c.databaseURL && !/PASTE-YOUR|YOUR-PROJECT/.test(c.apiKey + c.databaseURL));
  };

  XQ.connect = () => (XQ.demo ? demoNet() : firebaseNet());

  function firebaseNet() {
    if (!XQ.firebaseReady()) throw new Error('not-configured');
    if (!firebase.apps.length) firebase.initializeApp(window.FIREBASE_CONFIG);
    const db = firebase.database();
    let offset = 0;
    db.ref('.info/serverTimeOffset').on('value', (s) => (offset = s.val() || 0));
    return {
      kind: 'firebase',
      now: () => Date.now() + offset,
      onConnection(cb) { db.ref('.info/connected').on('value', (s) => cb(!!s.val())); },
      room(code) {
        const base = db.ref('rooms/' + code);
        return {
          setState: (v) => base.child('state').set(v),
          onState: (cb) => base.child('state').on('value', (s) => cb(s.val())),
          setPlayer: (pid, v) => base.child('players/' + pid).update(v),
          markOnline(pid) { const r = base.child('players/' + pid + '/online'); r.onDisconnect().set(false); r.set(true); },
          onPlayers: (cb) => base.child('players').on('value', (s) => cb(s.val() || {})),
          send: (ev) => base.child('events').push({ ...ev, at: firebase.database.ServerValue.TIMESTAMP }),
          onEvent(after, cb) {
            let q = base.child('events').orderByKey();
            if (after) q = q.startAfter(after);
            q.on('child_added', (s) => cb(s.key, s.val()));
          },
        };
      },
    };
  }

  function demoNet() {
    const P = 'xqdemo:';
    const listeners = new Set();
    const fire = (key) => setTimeout(() => listeners.forEach((l) => l(key)), 0);
    addEventListener('storage', (e) => { if (e.key && e.key.startsWith(P)) fire(e.key.slice(P.length)); });
    const get = (k) => { try { const v = localStorage.getItem(P + k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
    // Mimic Firebase: it never stores null, empty lists or empty objects, so readers must cope with them missing
    const fb = (v) => {
      if (Array.isArray(v)) { const a = v.map(fb); return a.every((x) => x === undefined) ? undefined : a; }
      if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) { const y = fb(x); if (y !== undefined) o[k] = y; } return Object.keys(o).length ? o : undefined; }
      return v == null ? undefined : v;
    };
    const put = (k, v) => { localStorage.setItem(P + k, JSON.stringify(fb(v) ?? null)); fire(k); };
    const keys = (prefix) => { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(P + prefix)) out.push(k.slice(P.length)); } return out.sort(); };
    let n = 0;
    const pushKey = () => Date.now().toString(36).padStart(9, '0') + (n++ % 1296).toString(36).padStart(2, '0') + XQ.id(4);
    return {
      kind: 'demo',
      now: () => Date.now(),
      onConnection(cb) { cb(true); },
      room(code) {
        const r = 'rooms/' + code + '/';
        return {
          setState: (v) => put(r + 'state', v),
          onState(cb) { cb(get(r + 'state')); listeners.add((k) => { if (k === r + 'state') cb(get(r + 'state')); }); },
          setPlayer: (pid, v) => put(r + 'players/' + pid, { ...(get(r + 'players/' + pid) || {}), ...v }),
          markOnline(pid) { put(r + 'players/' + pid, { ...(get(r + 'players/' + pid) || {}), online: true }); },
          onPlayers(cb) {
            const all = () => { const o = {}; for (const k of keys(r + 'players/')) o[k.slice((r + 'players/').length)] = get(k); return o; };
            cb(all());
            listeners.add((k) => { if (k.startsWith(r + 'players/')) cb(all()); });
          },
          send: (ev) => put(r + 'events/' + pushKey(), { ...ev, at: Date.now() }),
          onEvent(after, cb) {
            const seen = new Set();
            const scan = () => { for (const k of keys(r + 'events/')) { const id = k.slice((r + 'events/').length); if (seen.has(id) || (after && id <= after)) continue; seen.add(id); cb(id, get(k)); } };
            scan();
            listeners.add((k) => { if (k.startsWith(r + 'events/')) scan(); });
          },
        };
      },
    };
  }

  /* ---------- Sound effects and tension music (all synthesised, no audio files) ---------- */
  let actx = null, master = null, noiseBuf = null, bed = null;
  XQ.unlockAudio = () => {
    try {
      if (!actx) { actx = new (window.AudioContext || window.webkitAudioContext)(); master = actx.createGain(); master.gain.value = 2.6;
        const lim = actx.createDynamicsCompressor(); // louder overall, with the peaks held back so nothing distorts
        lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.15;
        master.connect(lim).connect(actx.destination); }
      if (actx.state !== 'running') actx.resume(); // Safari also has 'interrupted'
      XQ.audioReady = true;
    } catch (e) {}
  };
  function tone(f, at, dur, o = {}) {
    const { type = 'triangle', vol = 0.16, to = null, attack = 0.015 } = o;
    const t0 = actx.currentTime + at, osc = actx.createOscillator(), g = actx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(f, t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(master); osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  function noise(at, dur, o = {}) {
    const { freq = 7000, q = 8, vol = 0.1 } = o;
    if (!noiseBuf) { noiseBuf = actx.createBuffer(1, actx.sampleRate / 2, actx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const t0 = actx.currentTime + at, s = actx.createBufferSource(), bp = actx.createBiquadFilter(), g = actx.createGain();
    s.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(bp).connect(g).connect(master); s.start(t0); s.stop(t0 + dur + 0.05);
  }
  const chord = (notes, at, dur, o) => notes.forEach((f) => tone(f, at, dur, o));
  function bells(at) {
    for (let i = 0; i < 12; i++) {
      const t = at + i * 0.1 + (i % 2) * 0.03;
      noise(t, 0.14, { freq: 6000 + (i % 3) * 1100, q: 9, vol: 0.32 });
      tone(2637 + (i % 2) * 400, t, 0.12, { type: 'sine', vol: 0.06 });
    }
  }
  const SFX = {
    // The Chase, quick rounds: short and snappy, because they come every few seconds
    good: () => { tone(880, 0, 0.09, { vol: 0.13 }); tone(1319, 0.07, 0.24, { vol: 0.13 }); noise(0.07, 0.1, { freq: 7500, q: 6, vol: 0.12 }); },
    bad: () => { tone(233, 0, 0.14, { type: 'square', vol: 0.09 }); tone(165, 0.13, 0.3, { type: 'square', vol: 0.11 }); },
    // The Chase, head-to-head reveal: a brassy leap up, or a thud and a slide down
    chaseRight: () => {
      [[587, 0], [740, 0.1], [880, 0.2]].forEach(([f, a]) => { tone(f, a, 0.16, { type: 'sawtooth', vol: 0.05 }); tone(f, a, 0.2, { vol: 0.1 }); });
      chord([587, 740, 880, 1175], 0.32, 0.9, { vol: 0.065 }); noise(0.32, 0.25, { freq: 6500, q: 5, vol: 0.16 });
    },
    chaseWrong: () => {
      tone(90, 0, 0.5, { type: 'sine', vol: 0.32, to: 45 }); noise(0, 0.14, { freq: 300, q: 1, vol: 0.18 });
      [[311, 0.04], [294, 0.24], [277, 0.44]].forEach(([f, a]) => tone(f, a, 0.22, { type: 'sawtooth', vol: 0.09 }));
      tone(262, 0.64, 0.8, { type: 'sawtooth', vol: 0.1, to: 185 });
    },
    // Millionaire: a warm run of bells that climbs as the prize does (n = question number), or a dark chord sinking away
    millRight: (n = 1) => {
      const k = Math.pow(2, Math.min(7, Math.floor(n / 2)) / 12);
      [523, 659, 784, 1047].forEach((f, i) => { tone(f * k, i * 0.09, 0.9, { type: 'sine', vol: 0.1 }); tone(f * k * 2, i * 0.09, 0.4, { type: 'sine', vol: 0.03 }); });
      chord([262, 330, 392, 523].map((f) => f * k), 0.38, 1.7, { vol: 0.045, attack: 0.12 });
    },
    millWrong: () => {
      tone(65, 0, 1.8, { type: 'sine', vol: 0.32, to: 41 });
      [[262, 247], [311, 294], [392, 370]].forEach(([f, to]) => tone(f, 0, 0.75, { vol: 0.08, to }));
      [[196, 131], [233, 156], [277, 185]].forEach(([f, to]) => tone(f, 0.6, 1.7, { type: 'sawtooth', vol: 0.035, attack: 0.08, to }));
    },
    tick: () => tone(1500, 0, 0.045, { type: 'square', vol: 0.07 }),
    tock: () => tone(1050, 0, 0.045, { type: 'square', vol: 0.07 }),
    sting: () => { chord([392, 494, 587], 0, 0.5, { vol: 0.07 }); chord([523, 659, 784], 0.18, 0.8, { vol: 0.07 }); },
    whoosh: () => noise(0, 0.45, { freq: 2500, q: 0.6, vol: 0.12 }),
    lock: () => { chord([110, 164.8], 0, 1.3, { type: 'sawtooth', vol: 0.05 }); tone(55, 0, 1.6, { type: 'sine', vol: 0.22 }); },
    step: () => { tone(660, 0, 0.1, { vol: 0.1 }); tone(880, 0.07, 0.16, { vol: 0.1 }); },
    cstep: () => { tone(85, 0, 0.4, { type: 'sine', vol: 0.35, to: 48 }); noise(0, 0.16, { freq: 220, q: 1, vol: 0.14 }); },
    win: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3)); chord([523, 659, 784, 1047], 0.48, 1.2, { vol: 0.06 }); bells(0.3); },
    fanfare: () => {
      [[523, 0], [523, 0.14], [523, 0.28], [659, 0.42], [784, 0.7], [659, 0.92], [784, 1.06]].forEach(([f, a]) => tone(f, a, 0.24, { type: 'square', vol: 0.05 }));
      chord([523, 659, 784, 1047], 1.3, 2.2, { vol: 0.06 }); bells(1.1);
    },
    caught: () => { tone(220, 0, 0.3, { type: 'sawtooth', vol: 0.11, to: 110 }); tone(110, 0.25, 1, { type: 'sawtooth', vol: 0.11, to: 52 }); tone(42, 0.2, 1.1, { type: 'sine', vol: 0.3 }); },
    bells: () => bells(0),
  };
  XQ.sfx = (name, arg) => { if (!actx || !SFX[name]) return; try { SFX[name](arg); } catch (e) {} };

  /* ---------------- tension music ----------------
     Two original tunes, played live from the notes below. Each is 16 bars long, one string per bar.
     Melody notes are "beat:note:length". It carries on from where it stopped, so each question doesn't start the same way. */
  const TUNES = {
    // A chase through the snow: quick plucked strings under a minor-key tune
    chase: {
      bpm: 104,
      chords: 'D2 F A|D2 F A|Bb1 D F|A1 C# E|D2 F A|F2 A C|G1 Bb D|A1 C# E|Bb1 D F|C2 E G|D2 F A|D2 F A|G1 Bb D|Bb1 D F|E2 G Bb|A1 C# E'.split('|'),
      tune: '0:D5:1.5 1.5:E5:.5 2:F5:2|0:A4:1 1:D5:1 2:C#5:1 3:D5:1|0:F5:1.5 1.5:E5:.5 2:D5:1 3:Bb4:1|0:A4:1 1:C#5:1 2:E5:2|0:F5:1.5 1.5:G5:.5 2:A5:2|0:C5:1 1:F5:1 2:A5:1 3:G5:1|0:Bb5:1.5 1.5:A5:.5 2:G5:1 3:D5:1|0:E5:1 1:C#5:1 2:A4:2|0:D5:2 2:F5:2|0:E5:2 2:G5:2|0:A5:3 3:G5:.5 3.5:F5:.5|0:D5:4|0:Bb4:.5 .5:D5:.5 1:G5:1 2:F5:1 3:D5:1|0:F5:1 1:D5:1 2:Bb4:1 3:F5:1|0:G5:1.5 1.5:F5:.5 2:E5:1 3:Bb4:1|0:C#5:2 2:E5:1 3:A5:1'.split('|'),
    },
    // Alone in the hot seat: slow, spacious bells over dark strings
    mill: {
      bpm: 76,
      chords: 'C2 Eb G|C2 Eb G|Ab1 C Eb|F1 Ab C|C2 Eb G|Eb2 G Bb|F1 Ab C|G1 B D|Ab1 C Eb|Bb1 D F|C2 Eb G|F1 Ab C|Ab1 C Eb|F1 Ab C|D2 F Ab|G1 B D'.split('|'),
      tune: '0:G4:2 2:Eb5:2|0:D5:3 3:C5:1|0:C5:2 2:Ab4:1 3:Bb4:1|0:C5:4|0:G4:1 1:C5:1 2:Eb5:2|0:G5:2 2:F5:1 3:Eb5:1|0:F5:2 2:Ab5:2|0:G5:2 2:D5:1 3:B4:1|0:Eb5:3 3:D5:1|0:D5:2 2:F5:2|0:Eb5:2 2:G5:2|0:Ab5:1 1:G5:1 2:F5:2|0:C5:1 1:Eb5:1 2:Ab5:2|0:G5:1 1:F5:1 2:C5:2|0:D5:1 1:F5:1 2:Ab5:2|0:G5:3 3:B4:1'.split('|'),
    },
  };
  const SEMI = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
  const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
  const midi = (name, oct) => { const m = /^([A-G][b#]?)(\d?)$/.exec(name); return SEMI[m[1]] + 12 * ((m[2] ? +m[2] : oct) + 1); };
  const place = { chase: 0, mill: 0 }; // which half-beat each tune has reached
  let hall = null;

  function reverb() { // a made-up concert hall, so the notes ring instead of beeping
    if (hall) return hall;
    const len = Math.floor(actx.sampleRate * 1.9), buf = actx.createBuffer(2, len, actx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    hall = actx.createConvolver(); hall.buffer = buf; hall.connect(master);
    return hall;
  }
  // One note: a few oscillators through a filter, shaped by attack and decay
  function note(out, f, t0, dur, o) {
    const g = actx.createGain(), lp = actx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(o.bright, t0); lp.frequency.exponentialRampToValueAtTime(o.dull || o.bright, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(o.vol, t0 + o.attack);
    if (o.hold) g.gain.setValueAtTime(o.vol, t0 + Math.max(o.attack, dur * o.hold));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.waves.forEach(([type, mult, vol]) => {
      const osc = actx.createOscillator(), v = actx.createGain();
      osc.type = type; osc.frequency.value = f * mult; v.gain.value = vol;
      osc.connect(v).connect(lp); osc.start(t0); osc.stop(t0 + dur + 0.05);
    });
    lp.connect(g).connect(out);
  }
  const PLUCK = { waves: [['sawtooth', 1, 0.6], ['sawtooth', 1.006, 0.5], ['triangle', 0.5, 0.5]], bright: 2200, dull: 420, attack: 0.006 };
  const BELL = { waves: [['sine', 1, 1], ['sine', 2, 0.35], ['sine', 3.01, 0.14]], bright: 6000, attack: 0.006 };
  const STRING = { waves: [['sawtooth', 0.997, 0.5], ['sawtooth', 1.004, 0.5]], bright: 1500, dull: 1100, attack: 0.09, hold: 0.7 };
  const PAD = { waves: [['sawtooth', 0.996, 0.5], ['sawtooth', 1.005, 0.5], ['triangle', 1, 0.5]], bright: 620, dull: 900, attack: 0.5, hold: 0.75 };
  const BOOM = { waves: [['sine', 1, 1], ['triangle', 2, 0.3]], bright: 500, dull: 90, attack: 0.008 };

  // Everything that starts on half-beat number `step`
  function playStep(b, step, t0) {
    const T = TUNES[b.mode], beat = 60 / T.bpm, bar = Math.floor(step / 8) % 16, pass = Math.floor(step / 128) % 2, s = step % 8;
    const names = T.chords[bar].split(' '), key = b.key, out = b.g;
    const root = midi(names[0], 2) + key, low = names.map((n, i) => (i ? midi(n.replace(/\d/, ''), 3) + key : root + 12));
    const N = (m, at, dur, o, vol) => note(out, hz(m), t0 + at * beat, dur * beat, { ...o, vol });
    const waiting = b.level === 2; // answer locked in: the tune stops and everyone holds their breath
    if (b.mode === 'chase') {
      if (waiting) {
        for (let i = 0; i < 2; i++) N(low[0], i * 0.25, 0.3, PLUCK, 0.05 + 0.02 * ((s * 2 + i) % 4 === 0)); // tremolo
        if (s === 0) { low.forEach((m) => N(m + 12, 0, 4.2, PAD, 0.035)); N(root, 0, 1.6, BOOM, 0.24); }
        if (s === 5) N(root, 0, 1, BOOM, 0.12);
      } else {
        const hit = [1, 0, 0, 1, 0, 0, 1, 0][s];
        N(low[[0, 0, 2, 0, 1, 0, 2, 1][s]], 0, hit ? 0.6 : 0.36, PLUCK, hit ? 0.12 : 0.06);
        if (s === 0) { N(root, 0, 1.4, BOOM, 0.2); low.forEach((m) => N(m + 12, 0, 4.2, PAD, 0.02)); }
        if (s === 6 && bar % 2) N(root, 0, 0.9, BOOM, 0.13);
      }
    } else {
      if (s === 0) { low.forEach((m) => N(m + 12, 0, 4.5, PAD, waiting ? 0.05 : 0.036)); N(root, 0, 2.4, BOOM, waiting ? 0.26 : 0.17); }
      if (waiting) { for (let i = 0; i < 2; i++) N(low[2] + 24, i * 0.25, 0.3, STRING, 0.012 + 0.002 * s); if (s === 4) N(root, 0, 1.6, BOOM, 0.14); }
      else {
        if (s === 3) N(low[0], 0, 0.9, PLUCK, 0.06);
        if (b.tier > 0) N(low[[0, 1, 2, 1, 0, 2, 1, 2][s]] + 12, 0, 0.8, PLUCK, 0.034); // more movement as the money grows
        if (b.tier > 1 && s % 2 === 0) N(low[0], 0, 0.5, PLUCK, 0.07);
      }
    }
    if (waiting) return;
    T.tune[bar].split(' ').forEach((x) => {
      const [at, n, len] = x.split(':');
      if (Math.floor(at * 2) !== s) return;
      const m = midi(n) + key;
      if (b.mode === 'chase') { // first time on strings with bells on top, second time lower
        N(m - (pass ? 12 : 0), at % 0.5, len * 0.95, STRING, pass ? 0.06 : 0.04);
        if (!pass || +at === 0) N(m + (pass ? 12 : 0), at % 0.5, Math.max(1.4, +len), BELL, 0.05);
      } else {
        N(m, at % 0.5, Math.max(2, +len * 1.3), BELL, 0.085);
        if (pass) N(m - 12, at % 0.5, len * 0.95, STRING, 0.03);
      }
    });
  }

  // Called about five times a second while the moment is tense. o.level: 1 thinking, 2 locked in. o.n: Millionaire question number.
  XQ.tension = (mode, o = {}) => {
    if (!actx) return;
    try {
      const t = actx.currentTime;
      if (bed && bed.mode !== mode) {
        const b = bed; bed = null;
        place[b.mode] = Math.ceil(b.step / 32) * 32; // pick up at the next phrase
        b.g.gain.cancelScheduledValues(t); b.g.gain.setTargetAtTime(0.0001, t, 0.18);
        setTimeout(() => { try { b.g.disconnect(); } catch (e) {} }, 1500);
      }
      if (!mode) return;
      if (!bed) {
        const g = actx.createGain(), wet = actx.createGain();
        g.gain.setValueAtTime(0.0001, t); g.gain.setTargetAtTime(mode === 'mill' ? 0.55 : 0.75, t, 0.25); wet.gain.value = 0.16;
        g.connect(master); g.connect(wet).connect(reverb());
        bed = { mode, g, step: place[mode], next: t + 0.08 };
      }
      const n = o.n || 1;
      bed.level = o.level || 1; bed.tier = n > 10 ? 2 : n > 5 ? 1 : 0; bed.key = mode === 'mill' ? bed.tier : 0;
      if (bed.next < t) bed.next = t + 0.05; // the tab was asleep: carry on from now
      const half = 30 / TUNES[mode].bpm, ahead = document.hidden ? 1.4 : 0.6;
      while (bed.next < t + ahead) { playStep(bed, bed.step, bed.next); bed.step++; bed.next += half; }
    } catch (e) {}
  };
})();
