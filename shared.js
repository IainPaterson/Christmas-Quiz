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
    good: () => { tone(784, 0, 0.12); tone(1047, 0.09, 0.28); },
    bad: () => tone(196, 0, 0.4, { type: 'sawtooth', vol: 0.09, to: 130 }),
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
  XQ.sfx = (name) => { if (!actx || !SFX[name]) return; try { SFX[name](); } catch (e) {} };
  // A low, slow pulse under the tense moments (hot seat, head-to-heads)
  XQ.tension = (on) => {
    if (!actx) return;
    try {
      if (on && !bed) {
        const g = actx.createGain(); g.gain.value = 0.0001; g.connect(master);
        const o1 = actx.createOscillator(), o2 = actx.createOscillator(), o3 = actx.createOscillator(), g3 = actx.createGain(), lfo = actx.createOscillator(), lg = actx.createGain();
        o1.type = 'sine'; o1.frequency.value = 55; o2.type = 'triangle'; o2.frequency.value = 82.4;
        lfo.frequency.value = 1.1; lg.gain.value = 0.028; lfo.connect(lg).connect(g.gain);
        o3.type = 'triangle'; o3.frequency.value = 164.8; g3.gain.value = 0.6; o3.connect(g3).connect(g); o3.start(); // higher note, for speakers with no bass
        o1.connect(g); o2.connect(g); o1.start(); o2.start(); lfo.start();
        g.gain.setTargetAtTime(0.04, actx.currentTime, 1.2);
        bed = { g, lg, nodes: [o1, o2, o3, lfo] };
      } else if (!on && bed) {
        const b = bed; bed = null;
        b.g.gain.cancelScheduledValues(actx.currentTime); b.g.gain.setTargetAtTime(0.0001, actx.currentTime, 0.3); b.lg.gain.setTargetAtTime(0, actx.currentTime, 0.3);
        setTimeout(() => b.nodes.forEach((n) => { try { n.stop(); } catch (e) {} }), 1500);
      }
    } catch (e) {}
  };
})();
