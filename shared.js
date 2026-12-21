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

  /* ---------- Small sound effects (synthesised, no files) ---------- */
  let actx = null;
  XQ.unlockAudio = () => { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); XQ.audioReady = true; } catch (e) {} };
  XQ.sfx = (name) => {
    if (!actx) return;
    const seq = {
      good: [[660, 0, 0.12], [880, 0.1, 0.18]],
      bad: [[220, 0, 0.25], [180, 0.12, 0.3]],
      tick: [[1200, 0, 0.05]],
      sting: [[392, 0, 0.18], [523, 0.15, 0.18], [659, 0.3, 0.35]],
      lock: [[300, 0, 0.4]],
      win: [[523, 0, 0.15], [659, 0.15, 0.15], [784, 0.3, 0.15], [1047, 0.45, 0.5]],
      caught: [[200, 0, 0.2], [150, 0.2, 0.2], [100, 0.4, 0.6]],
    }[name];
    if (!seq) return;
    const t0 = actx.currentTime;
    for (const [f, at, dur] of seq) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = name === 'bad' || name === 'caught' ? 'sawtooth' : 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + at);
      g.gain.exponentialRampToValueAtTime(0.18, t0 + at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g).connect(actx.destination);
      o.start(t0 + at); o.stop(t0 + at + dur + 0.05);
    }
  };
})();
