/* Phone controller: joins a room, shows whatever the TV asks this player to do, sends answers back. */
(function () {
  const { esc, LETTERS } = XQ;
  const $ = (s) => document.querySelector(s);
  const code = (XQ.params.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  // Demo mode runs several "phones" as tabs in one browser, so each tab needs its own identity.
  const store = XQ.demo ? sessionStorage : localStorage;
  const sget = (k) => { try { return store.getItem(k); } catch (e) { return null; } };
  const sset = (k, v) => { try { store.setItem(k, v); } catch (e) {} };
  let pid = XQ.params.get('pid') || sget('xq-pid');
  if (!pid) { pid = XQ.id(10); sset('xq-pid', pid); }

  let net, room, P = null, joining = false, renaming = false, lastHtml = '', netErr = '';
  let L = { key: null };
  let wake = null;

  function boot() {
    document.addEventListener('click', onClick);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && wake) keepAwake(); });
    if (!code) return show(codeView());
    try { net = XQ.connect(); } catch (e) { return show(card('watch', 'Not set up yet', 'The quiz’s Firebase settings haven’t been added to config.js yet. Ask whoever set it up!')); }
    room = net.room(code);
    room.onState((s) => { P = s; stayOnline(); render(); });
    net.onConnection((ok) => { if (ok && sget('xq-name') && P && P.prompts && P.prompts[pid]) room.markOnline(pid); });
    setTimeout(() => { if (!P) render(); }, 4000);
    setInterval(clocks, 200);
    render();
  }

  // If the TV has us down as offline but we can hear it, say we're here
  let lastOn = 0;
  function stayOnline() {
    const me = P && (P.players || []).find((x) => x.pid === pid);
    if (me && me.off && Date.now() - lastOn > 3000) { lastOn = Date.now(); room.markOnline(pid); }
  }

  /* ---------------- rendering ---------------- */
  function show(html) {
    if (html === lastHtml) return;
    lastHtml = html;
    const next = document.createElement('div');
    next.id = 'app';
    next.innerHTML = html;
    morphdom($('#app'), next, { onBeforeElUpdated: (from) => !(from.tagName === 'INPUT' && from === document.activeElement) });
    clocks();
  }

  function render() {
    if (!code) return show(codeView());
    if (!P) return show(top() + card('watch', 'Looking for the game…', `Room ${esc(code)}. Make sure the TV is showing the quiz. If this doesn’t change, check the room code on the TV.`));
    const pr = P.prompts && P.prompts[pid];
    if (!pr || renaming) return show(joinView(!!pr));
    // Whose prompt it is matters too: the quizmaster can take over a question they've already answered as themselves
    const key = (pr.proxyFor || '') + '|' + (pr.k ? pr.kind + ':' + pr.k : pr.kind + ':' + (pr.title || '') + (pr.msg || ''));
    if (key !== L.key) {
      const actionable = ['mc', 'order', 'choice'].includes(pr.kind) && pr.picked == null && !pr.done;
      L = { key, sel: null, sent: false, order: [], armed: null, lifeSent: {} };
      if (actionable && navigator.vibrate) navigator.vibrate(35);
    }
    if (pr.kind === 'mc' && L.sel != null && (pr.removed || []).includes(L.sel)) { L.sel = null; L.sent = false; } // 50:50 just took it away
    fffClock(pr);
    const proxy = pr.proxyFor ? `<p class="proxy">You’re answering for <b>${esc(pr.proxyFor)}</b></p>` : '';
    show(top() + (netErr ? `<p class="err">${esc(netErr)}</p>` : '') + timerBar() + proxy + promptView(pr) + controlsView());
  }

  // Fastest Finger stopwatch: stops while the game is paused instead of starting again
  let F = null;
  function fffClock(pr) {
    const t = performance.now();
    if (pr.kind === 'order') {
      if (!F || F.k !== pr.k) F = { k: pr.k, t0: t, off: null };
      else if (F.off != null) { F.t0 += t - F.off; F.off = null; }
    } else if (F && F.off == null) F.off = t;
  }

  function top() {
    const name = sget('xq-name');
    const me = P && P.controller === pid;
    return `<div class="top"><span class="logo">Christmas Quiz</span><span class="who">${name ? `<button class="link" data-act="rename">${esc(name)}</button>` : ''}${me ? '<em class="qm">Quizmaster</em>' : ''}<span class="room">${esc(code)}</span></span></div>`;
  }

  function timerBar() {
    const t = P && P.timer;
    if (!t) return '';
    if (t.paused != null) return `<div class="timer"><span class="bar"><i style="width:${((100 * t.paused) / t.total).toFixed(1)}%"></i></span><b>${Math.ceil(t.paused / 1000)}</b></div>`;
    const ends = t.ends - net.now() + Date.now(); // convert to this phone's clock
    return `<div class="timer"><span class="bar"><i data-ends="${Math.round(ends)}" data-total="${t.total}"></i></span><b data-ends="${Math.round(ends)}"></b></div>`;
  }

  function card(tone, title, msg, extra = '') {
    return `<section class="card ${tone}"><h1>${esc(title)}</h1>${msg ? `<p>${esc(msg)}</p>` : ''}${extra}</section>`;
  }
  const srcLink = (src) => (src && src.u ? `<a class="src" href="${esc(src.u)}" target="_blank" rel="noopener">Check it: Wikipedia, “${esc(src.t)}”</a>` : '');

  function promptView(pr) {
    switch (pr.kind) {
      case 'watch': return card('watch', pr.title || 'Watch the TV', pr.msg || '');
      case 'result': return card(pr.tone || 'info', pr.title, pr.msg, srcLink(pr.src));
      case 'choice': return choiceView(pr);
      case 'mc': return mcView(pr);
      case 'order': return orderView(pr);
    }
    return card('watch', 'Watch the TV', '');
  }

  function choiceView(pr) {
    const sent = L.sent;
    return `<section class="card ${pr.tone || 'act'}"><h1>${esc(pr.title)}</h1>${pr.msg ? `<p>${esc(pr.msg)}</p>` : ''}${srcLink(pr.src)}
      <div class="choices">${pr.options.map((o) => `<button class="big ${sent && L.sel === o.id ? 'chosen' : ''}" data-act="choice" data-v="${esc(o.id)}" ${sent ? 'disabled' : ''}>${esc(o.label)}${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</button>`).join('')}</div>
      ${sent ? '<p class="note">Sent! Watch the TV.</p>' : ''}</section>`;
  }

  function mcView(pr) {
    const locked = pr.picked != null || L.sent;
    const shown = pr.picked != null ? pr.picked : L.sel;
    let body = '';
    if (pr.confirm && L.sel != null && !locked) {
      body = `<div class="confirm"><p>Is that your final answer?</p><div class="pick">${LETTERS[L.sel]}: ${esc(pr.opts[L.sel])}</div>
        <button class="big go" data-act="final">Final answer</button><button class="big quiet" data-act="unsel">Change my mind</button></div>`;
    } else if (pr.conf && L.sel != null && !locked) {
      body = `<div class="confirm"><p>You picked <b>${LETTERS[L.sel]}: ${esc(pr.opts[L.sel])}</b>. How sure are you?</p>
        <button class="big go" data-act="conf" data-v="sure">I’m sure</button><button class="big" data-act="conf" data-v="think">I think so</button><button class="big quiet" data-act="conf" data-v="guess">It’s a guess</button></div>`;
    } else {
      body = `<div class="opts">${pr.opts.map((t, i) => {
        const gone = (pr.removed || []).includes(i);
        return `<button class="opt ${shown === i ? 'sel' : ''} ${gone ? 'gone' : ''}" data-act="opt" data-v="${i}" ${locked || gone ? 'disabled' : ''}><span class="l">${LETTERS[i]}</span><span class="t">${gone ? '' : esc(t)}</span></button>`;
      }).join('')}</div>${locked ? `<p class="note">${pr.fast ? 'Sent!' : 'Locked in. Watch the TV.'}</p>` : ''}`;
    }
    const info = (pr.info || []).map((x) => `<p class="info">${esc(x)}</p>`).join('');
    const life = pr.extras && !locked && L.sel == null ? `<div class="life">${pr.extras.map((x) => {
      const armed = L.armed === 'life:' + x.id;
      return `<button class="${armed ? 'armed' : ''}" data-act="life" data-v="${x.id}" ${x.off || L.lifeSent[x.id] ? 'disabled' : ''}>${armed ? 'Tap again to use' : esc(x.label)}</button>`;
    }).join('')}</div>` : '';
    const walk = pr.walk && !locked && L.sel == null ? `<button class="walk ${L.armed === 'walk' ? 'armed' : ''}" data-act="walk">${L.armed === 'walk' ? 'Tap again to take the money' : esc(pr.walk.label)}</button>` : '';
    return `<section class="card act ${pr.fast ? 'fast' : ''}">${pr.title ? `<div class="kicker">${esc(pr.title)}</div>` : ''}<div class="cat">${esc(pr.cat)}</div>
      <h2 class="q">${esc(pr.q)}</h2>${info}${body}${life}${walk}${pr.note ? `<p class="note">${esc(pr.note)}</p>` : ''}</section>`;
  }

  function orderView(pr) {
    const done = pr.done || L.sent;
    if (done) return card('watch', 'Answer sent!', 'Fingers crossed. Watch the TV for the results.');
    const picked = L.order;
    return `<section class="card act"><div class="kicker">Fastest Finger First</div><h2 class="q">${esc(pr.q)}</h2>
      <p class="note">Tap the answers in order.</p>
      <div class="opts">${pr.items.map((t, d) => {
        const n = picked.indexOf(d);
        return `<button class="opt ${n >= 0 ? 'sel' : ''}" data-act="ord" data-v="${d}" ${n >= 0 ? 'disabled' : ''}><span class="l">${n >= 0 ? n + 1 : LETTERS[d]}</span><span class="t">${esc(t)}</span></button>`;
      }).join('')}</div>
      <div class="row2"><button class="big quiet" data-act="ord-undo" ${picked.length ? '' : 'disabled'}>Undo</button>
      <button class="big go" data-act="ord-send" ${picked.length === 4 ? '' : 'disabled'}>Lock it in</button></div></section>`;
  }

  function controlsView() {
    if (!P || P.controller !== pid || !P.controls || !P.controls.length) return '';
    return `<section class="qm-panel"><div class="kicker">Quizmaster controls</div><div class="qm-btns">${P.controls.map((c) => {
      const armed = L.armed === 'cmd:' + c.id;
      return `<button class="${c.danger ? 'danger' : c.main ? 'main' : ''} ${armed ? 'armed' : ''}" data-act="cmd" data-v="${esc(c.id)}">${armed ? 'Tap again to confirm' : esc(c.label)}</button>`;
    }).join('')}</div></section>`;
  }

  function joinView(already) {
    const name = sget('xq-name') || '';
    return top() + `<section class="card act"><h1>${already ? 'Change your name' : 'Join the quiz'}</h1>
      <form id="join"><label for="nm">Your name</label><input id="nm" name="nm" maxlength="18" autocomplete="nickname" autocapitalize="words" value="${esc(name)}" placeholder="e.g. Mum" required>
      <button class="big go" type="submit">${joining ? 'Joining…' : already ? 'Save' : 'Join the game'}</button></form>
      ${already ? '<button class="big quiet" data-act="cancel-rename">Cancel</button>' : '<p class="note">Keep this page open while you play. If your phone locks, just come back to it.</p>'}</section>`;
  }

  function codeView() {
    return `<section class="card act"><h1>Christmas Quiz</h1><p>Type the 4-letter room code shown on the TV.</p>
      <form id="code"><input id="rc" maxlength="4" autocapitalize="characters" autocomplete="off" placeholder="ABCD" required><button class="big go" type="submit">Go</button></form></section>`;
  }

  /* ---------------- input ---------------- */
  function send(ev) { Promise.resolve(room.send({ pid, ...ev })).catch((e) => { netErr = 'Couldn’t send that. Check your Wi-Fi and try again.'; L.sent = false; lastHtml = ''; render(); }); if (netErr) { netErr = ''; } }
  function keepAwake() { try { navigator.wakeLock && navigator.wakeLock.request('screen').then((w) => (wake = w)).catch(() => {}); } catch (e) {} }

  function onSubmit(e) {
    e.preventDefault();
    if (e.target.id === 'code') { const c = $('#rc').value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length === 4) location.search = '?room=' + c + (XQ.demo ? '&demo=1' : ''); return; }
    if (e.target.id === 'join') {
      const name = $('#nm').value.trim().replace(/\s+/g, ' ').slice(0, 18);
      if (!name) return;
      sset('xq-name', name);
      joining = true; renaming = false;
      room.setPlayer(pid, { name, at: net.now() });
      room.markOnline(pid);
      keepAwake();
      lastHtml = '';
      render();
    }
  }

  function onClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    keepAwake();
    const pr = P && P.prompts && P.prompts[pid];
    const act = b.dataset.act, v = b.dataset.v;
    switch (act) {
      case 'rename': renaming = true; break;
      case 'cancel-rename': renaming = false; break;
      case 'opt': {
        if (!pr || pr.kind !== 'mc' || pr.picked != null || L.sent) return;
        const i = +v;
        L.sel = i; L.armed = null;
        if (!pr.confirm && !pr.conf) { L.sent = true; send({ type: 'in', k: pr.k, v: i }); }
        break;
      }
      case 'unsel': L.sel = null; break;
      case 'final': if (pr && L.sel != null && !L.sent) { L.sent = true; send({ type: 'in', k: pr.k, v: L.sel }); } break;
      case 'conf': if (pr && L.sel != null && !L.sent) { L.sent = true; send({ type: 'in', k: pr.k, v: L.sel, conf: v }); } break;
      case 'life':
        if (!pr) return;
        if (L.armed !== 'life:' + v) { L.armed = 'life:' + v; break; }
        L.armed = null; L.lifeSent[v] = true; send({ type: 'in', k: pr.k, life: v });
        break;
      case 'walk':
        if (!pr) return;
        if (L.armed !== 'walk') { L.armed = 'walk'; break; }
        L.armed = null; L.sent = true; send({ type: 'in', k: pr.k, walk: true });
        break;
      case 'choice': if (pr && !L.sent) { L.sent = true; L.sel = v; send({ type: 'in', k: pr.k, v }); } break;
      case 'ord': if (L.order.length < 4 && !L.order.includes(+v)) L.order.push(+v); break;
      case 'ord-undo': L.order.pop(); break;
      case 'ord-send':
        if (pr && L.order.length === 4 && !L.sent) { L.sent = true; send({ type: 'in', k: pr.k, v: L.order, ms: Math.round(performance.now() - F.t0) }); }
        break;
      case 'cmd': {
        const c = (P.controls || []).find((x) => x.id === v);
        if (!c) return;
        if (c.danger && L.armed !== 'cmd:' + v) { L.armed = 'cmd:' + v; setTimeout(() => { if (L.armed === 'cmd:' + v) { L.armed = null; lastHtml = ''; render(); } }, 3000); break; }
        L.armed = null; send({ type: 'cmd', id: v });
        break;
      }
    }
    lastHtml = '';
    render();
  }

  function clocks() {
    const t = Date.now();
    document.querySelectorAll('[data-ends]').forEach((el) => {
      const left = Math.max(0, +el.dataset.ends - t);
      if (el.dataset.total) { el.style.width = (100 * left) / +el.dataset.total + '%'; el.parentElement.classList.toggle('low', left < 10000); }
      else el.textContent = Math.ceil(left / 1000);
    });
  }

  window.addEventListener('DOMContentLoaded', boot);
})();
