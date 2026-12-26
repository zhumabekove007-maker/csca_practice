/* =====================================================================
   csca-store.js — sign-in (name + class), saved progress, and sending results to the teacher
   ---------------------------------------------------------------------
   Include on every page:  <script src="js/csca-store.js"></script>

     CscaStore.requireLogin().then(user => { ... });   // sign-in box if name/class not entered yet
     CscaStore.getProgress(id) / setProgress(id, obj) / clearProgress(id)
     CscaStore.getAttempts(id) / addAttempt(id, obj)
     CscaStore.report(payload)        // send a result to Google Sheets (queued if offline)
     CscaStore.sendBox(el, buildFn)   // "Sent to teacher ✓ / Send to teacher" panel

   ★ SETUP: paste your Google Apps Script web-app URL here (it ends in /exec). See SETUP.md.
   ===================================================================== */
var SHEETS_URL = 'https://script.google.com/macros/s/AKfycbxCgJFSPLa5gqe7MCBZZKL8KuYjvHDH_6w4mSqwp4Jy-cWJy5cLL0gO4Rnrq6SbQ0v_/exec';
/* ===================================================================== */

(function () {
  'use strict';
  var NS = 'cscaprep:v1:';
  var TEACHER_PAGE = 'teacher.html';

  /* ---------- storage backend (localStorage, with an in-memory fallback) ---------- */
  var mem = {};
  function lsOk() { try { var k = NS + '__t'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch (e) { return false; } }
  var HAS_LS = lsOk();
  var backend = {
    get: function (k) { try { return HAS_LS ? localStorage.getItem(k) : (k in mem ? mem[k] : null); } catch (e) { return null; } },
    set: function (k, v) { if (HAS_LS) localStorage.setItem(k, v); else mem[k] = v; },
    del: function (k) { try { if (HAS_LS) localStorage.removeItem(k); else delete mem[k]; } catch (e) {} },
    keys: function () {
      var out = [];
      try { if (HAS_LS) { for (var i = 0; i < localStorage.length; i++) out.push(localStorage.key(i)); } else out = Object.keys(mem); } catch (e) {}
      return out;
    }
  };
  function lsGet(k, def) { try { var v = backend.get(NS + k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
  function lsSet(k, v) { try { backend.set(NS + k, JSON.stringify(v)); } catch (e) {} }

  /* ---------- state ---------- */
  var user = null;      // { key, name, cls }
  var doc = null;       // { name, cls, created, lastSeen, tests: { [testId]: { progress, attempts: [] } } }
  var saveTimer = 0, dirty = false, warnedFail = false;

  function normKey(name) { return String(name).trim().replace(/\s+/g, ' ').toLowerCase(); }
  function cleanName(name) { return String(name || '').trim().replace(/\s+/g, ' ').slice(0, 40); }
  function cleanCls(c) { return String(c || '').trim().replace(/\s+/g, ' ').toUpperCase().slice(0, 20); }
  function userKey(k) { return NS + 'user:' + encodeURIComponent(k); }
  function T(id) {
    if (!doc) throw new Error('CscaStore: call requireLogin() first');
    if (!doc.tests[id]) doc.tests[id] = { progress: null, attempts: [] };
    return doc.tests[id];
  }

  function flush() {
    clearTimeout(saveTimer); saveTimer = 0;
    if (!dirty || !user) return;
    dirty = false;
    try { backend.set(userKey(user.key), JSON.stringify(doc)); warnedFail = false; }
    catch (e) {
      dirty = true;
      if (!warnedFail) { warnedFail = true; alert('Could not save your progress in this browser (storage is full or blocked). Your results may not be saved.'); }
    }
  }
  function persist(now) {
    dirty = true;
    if (now) { flush(); return; }
    if (!saveTimer) saveTimer = setTimeout(flush, 250);
  }
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });

  /* ---------- styles for the sign-in box, user bar, send panel and footer ---------- */
  function injectCss() {
    if (document.getElementById('cscastore-css')) return;
    var s = document.createElement('style'); s.id = 'cscastore-css';
    s.textContent =
      '.ss-ov{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;background:var(--bg,#F3F5F9);font-family:var(--sans,system-ui,sans-serif);color:var(--ink,#1A2233)}' +
      '.ss-box{width:100%;max-width:440px;background:var(--card,#fff);border:1px solid var(--line,#DCE2EC);border-radius:14px;padding:30px 28px;box-shadow:0 18px 50px rgba(16,32,64,.14);position:relative;overflow:hidden}' +
      '.ss-box::before{content:"";position:absolute;left:0;right:0;top:0;height:5px;background:linear-gradient(90deg,var(--brand,#1D4E89) 0 70%,var(--red,#C8102E) 70%)}' +
      '.ss-box h2{font-weight:800;font-size:24px;letter-spacing:-.02em;margin:0 0 6px;color:var(--head,#0F1B33)}' +
      '.ss-box p{margin:0 0 16px;font-size:14px;line-height:1.55;color:var(--muted,#5B6578)}' +
      '.ss-box label{display:block;font-size:12.5px;font-weight:700;color:var(--head,#0F1B33);margin:12px 0 6px}' +
      '.ss-box input[type=text]{width:100%;padding:12px 14px;font-size:16px;border-radius:8px;border:1.5px solid var(--line,#DCE2EC);background:var(--bg,#F3F5F9);color:var(--ink,#1A2233);font-family:inherit}' +
      '.ss-box input[type=text]:focus{outline:none;border-color:var(--brand,#1D4E89);box-shadow:0 0 0 3px var(--brand-bg,rgba(29,78,137,.12))}' +
      '.ss-btn{display:inline-block;border:0;border-radius:8px;padding:12px 26px;font-size:15px;font-weight:700;background:var(--brand,#1D4E89);color:#fff;font-family:inherit;cursor:pointer}' +
      '.ss-btn:disabled{opacity:.4;cursor:default}' +
      '.ss-row{display:flex;gap:10px;margin-top:18px;flex-wrap:wrap}' +
      '.ss-known{margin-top:18px;font-size:12.5px;color:var(--muted,#5B6578)}' +
      '.ss-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}' +
      '.ss-chip{border:1px solid var(--line,#DCE2EC);background:var(--brand-bg,rgba(29,78,137,.08));color:var(--brand,#1D4E89);font-weight:700;font-size:13px;padding:6px 14px;border-radius:20px;cursor:pointer;font-family:inherit}' +
      '.ss-chip small{font-weight:600;opacity:.7;margin-left:4px}' +
      '.ss-err{color:var(--bad,#C8102E);font-size:13px;margin-top:8px;min-height:1em}' +
      '.ss-bar{display:inline-flex;align-items:center;gap:8px;font-size:13px;color:var(--muted,#5B6578);flex-wrap:wrap}' +
      '.ss-bar b{color:var(--head,#0F1B33)}' +
      '.ss-bar .ss-cls{font-size:11px;font-weight:800;letter-spacing:.4px;color:var(--brand,#1D4E89);background:var(--brand-bg,rgba(29,78,137,.08));border-radius:6px;padding:2px 7px}' +
      '.ss-link{background:none;border:0;padding:0;font:inherit;font-size:13px;color:var(--brand,#1D4E89);cursor:pointer;text-decoration:underline}' +
      '.ss-send{display:flex;align-items:center;gap:12px;flex-wrap:wrap;border:1px solid var(--line,#DCE2EC);background:var(--card,#fff);border-radius:12px;padding:12px 16px;margin:0 0 14px;font-size:14px}' +
      '.ss-send .ic{flex:none;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;color:#fff;background:var(--muted,#5B6578)}' +
      '.ss-send.ok .ic{background:var(--good,#0E8A5F)} .ss-send.wait .ic{background:var(--gold,#C98B00)}' +
      '.ss-send .tx{flex:1;min-width:180px;line-height:1.4} .ss-send .tx small{display:block;color:var(--muted,#5B6578);font-size:12.5px}' +
      '.ss-send button{border:1.5px solid var(--brand,#1D4E89);color:var(--brand,#1D4E89);background:transparent;border-radius:8px;padding:8px 16px;font-weight:700;font-size:13.5px;font-family:inherit;cursor:pointer}' +
      '.ss-send button.pri{background:var(--brand,#1D4E89);color:#fff}' +
      '.ss-send button:disabled{opacity:.5;cursor:default}' +
      '.ss-foot{text-align:center;padding:26px 16px calc(26px + env(safe-area-inset-bottom,0px));font-size:12.5px;color:var(--muted,#5B6578)}' +
      '.ss-foot a{color:var(--muted,#5B6578);text-decoration:none;border:1px solid var(--line,#DCE2EC);border-radius:999px;padding:7px 16px;display:inline-flex;align-items:center;gap:6px;background:var(--card,#fff)}' +
      '.ss-foot a:hover{color:var(--brand,#1D4E89);border-color:var(--brand,#1D4E89)}';
    document.head.appendChild(s);
  }

  /* ---------- sign-in ---------- */
  function listUsers() {
    var pref = NS + 'user:';
    return backend.keys().filter(function (k) { return k && k.indexOf(pref) === 0; }).map(function (k) {
      try { var d = JSON.parse(backend.get(k)); return { name: d.name, cls: d.cls || '', last: d.lastSeen || d.created || 0 }; } catch (e) { return null; }
    }).filter(Boolean).sort(function (x, y) { return y.last - x.last; });
  }
  function loadUser(name, cls) {
    var key = normKey(name), d = null;
    try { var raw = backend.get(userKey(key)); d = raw ? JSON.parse(raw) : null; } catch (e) { d = null; }
    if (!d || typeof d !== 'object' || !d.tests) d = { name: cleanName(name), created: Date.now(), tests: {} };
    d.name = d.name || cleanName(name);
    if (cls) d.cls = cleanCls(cls);
    d.lastSeen = Date.now();
    user = { key: key, name: d.name, cls: d.cls || '' }; doc = d; dirty = true;
    try { backend.set(NS + 'current', key); } catch (e) {}
    flush();
    return user;
  }
  function showLogin(pre) {
    injectCss();
    pre = pre || {};
    var users = listUsers();
    return new Promise(function (resolve) {
      var ov = document.createElement('div'); ov.className = 'ss-ov';
      ov.innerHTML =
        '<div class="ss-box"><h2>' + (pre.name ? 'Add your class' : 'Welcome! Please sign in') + '</h2>' +
        '<p>' + (pre.name ? 'Add your class or group so your teacher can see your results.' :
          'Enter your name and class. No password is needed. Your progress is saved under your name, and your results are sent to your teacher.') + '</p>' +
        '<label for="ss-name">First and last name</label>' +
        '<input type="text" id="ss-name" maxlength="40" placeholder="e.g. Aigerim Kassymova" autocomplete="name" autocapitalize="words">' +
        '<label for="ss-cls">Class / group</label>' +
        '<input type="text" id="ss-cls" maxlength="20" placeholder="e.g. 11A or CSCA-1" autocomplete="off" autocapitalize="characters">' +
        '<div class="ss-err" id="ss-err"></div>' +
        '<div class="ss-row"><button class="ss-btn" id="ss-go" disabled>Sign in</button></div>' +
        (users.length && !pre.name ? '<div class="ss-known">Already used on this device:<div class="ss-chips" id="ss-chips"></div></div>' : '') +
        '<div class="ss-known">Always type your name the same way, so your progress is found.</div></div>';
      document.body.appendChild(ov);
      var inp = ov.querySelector('#ss-name'), cin = ov.querySelector('#ss-cls'), go = ov.querySelector('#ss-go'), err = ov.querySelector('#ss-err');
      if (pre.name) { inp.value = pre.name; inp.readOnly = true; }
      function ready() { return cleanName(inp.value).length >= 2 && cleanCls(cin.value).length >= 1; }
      function submit() {
        var name = cleanName(inp.value), cls = cleanCls(cin.value);
        if (name.length < 2) { err.textContent = 'Enter your name (at least 2 characters).'; inp.focus(); return; }
        if (!cls) { err.textContent = 'Enter your class or group.'; cin.focus(); return; }
        var u = loadUser(name, cls); ov.remove(); resolve(u);
      }
      [inp, cin].forEach(function (x) {
        x.addEventListener('input', function () { go.disabled = !ready(); err.textContent = ''; });
        x.addEventListener('keydown', function (e) { if (e.key === 'Enter') { if (x === inp && !cin.value) cin.focus(); else submit(); } });
      });
      go.addEventListener('click', submit);
      var chips = ov.querySelector('#ss-chips');
      if (chips) users.forEach(function (u) {
        var b = document.createElement('button'); b.className = 'ss-chip'; b.textContent = u.name;
        if (u.cls) { var sm = document.createElement('small'); sm.textContent = u.cls; b.appendChild(sm); }
        b.addEventListener('click', function () { inp.value = u.name; cin.value = u.cls || ''; go.disabled = !ready(); if (u.cls) submit(); else cin.focus(); });
        chips.appendChild(b);
      });
      setTimeout(function () { (pre.name ? cin : inp).focus(); }, 30);
    });
  }

  var loginPromise = null;
  function requireLogin() {
    if (loginPromise) return loginPromise;
    loginPromise = new Promise(function (resolve) {
      function go() {
        var d = null;
        try {
          var key = backend.get(NS + 'current');
          var raw = key ? backend.get(userKey(key)) : null;
          d = raw ? JSON.parse(raw) : null;
          if (d && !d.name) d = null;
        } catch (e) { d = null; }
        var p = !d ? showLogin() : !d.cls ? showLogin({ name: d.name }) : Promise.resolve(loadUser(d.name));
        p.then(function (u) { mountUserBar(); resolve(u); setTimeout(trySend, 800); });
      }
      if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
    });
    return loginPromise;
  }
  function logout() { flush(); backend.del(NS + 'current'); location.reload(); }

  /* ---------- "👤 Name · 11A · Switch" bar ---------- */
  function mountUserBar() {
    injectCss();
    document.querySelectorAll('[data-userbar]').forEach(function (el) {
      el.innerHTML = '';
      if (!user) return;
      var w = document.createElement('span'); w.className = 'ss-bar';
      w.innerHTML = '<span>👤 <b></b></span>';
      w.querySelector('b').textContent = user.name;
      if (user.cls) { var c = document.createElement('span'); c.className = 'ss-cls'; c.textContent = user.cls; w.appendChild(c); }
      var sw = document.createElement('button'); sw.className = 'ss-link'; sw.textContent = 'Switch'; sw.title = 'Sign in under another name';
      sw.addEventListener('click', function () {
        if (typeof CscaStore.onBeforeLogout === 'function' && CscaStore.onBeforeLogout() === false) return;
        logout();
      });
      var ex = document.createElement('button'); ex.className = 'ss-link'; ex.textContent = 'Backup'; ex.title = 'Download a file with all your results (to move them to another device)';
      ex.addEventListener('click', exportData);
      var im = document.createElement('button'); im.className = 'ss-link'; im.textContent = 'Restore'; im.title = 'Load a backup file';
      im.addEventListener('click', importData);
      w.appendChild(sw); w.appendChild(ex); w.appendChild(im);
      el.appendChild(w);
    });
  }

  /* ---------- moving between devices: backup file ---------- */
  function exportData() {
    flush();
    var blob = new Blob([JSON.stringify({ cscaprep: 1, user: doc }, null, 1)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'csca-progress-' + user.key.replace(/[^a-z0-9а-яё]+/gi, '_') + '.json';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function importData() {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          var d = JSON.parse(r.result).user;
          if (!d || !d.tests) throw new Error('bad');
          Object.keys(d.tests).forEach(function (id) {
            var src = d.tests[id], dst = T(id), have = {};
            dst.attempts.forEach(function (a) { have[a.id] = 1; });
            (src.attempts || []).forEach(function (a) { if (!have[a.id]) dst.attempts.push(a); });
            dst.attempts.sort(function (a, b) { return a.finishedAt - b.finishedAt; });
            if (src.progress && (!dst.progress || (src.progress.savedAt || 0) > (dst.progress.savedAt || 0))) dst.progress = src.progress;
          });
          persist(true); alert('Done: your results were loaded.'); location.reload();
        } catch (e) { alert('This file does not look like a progress backup.'); }
      };
      r.readAsText(f);
    });
    inp.click();
  }

  /* =====================================================================
     SENDING RESULTS TO THE TEACHER (Google Sheets via Apps Script)
     Each result goes into a queue (localStorage) and is sent; if there is no connection,
     it is retried the next time the site opens or when the connection comes back.
     The server overwrites a row with the same ID, so there are no duplicates.
     ===================================================================== */
  var sending = false, listeners = [];
  function outbox() { return lsGet('outbox', []); }
  function sentMap() { return lsGet('sent', {}); }
  function status(id) {
    if (sentMap()[id]) return 'sent';
    if (outbox().some(function (p) { return p.id === id; })) return 'pending';
    return 'none';
  }
  function notify() { listeners = listeners.filter(function (f) { try { return f() !== false; } catch (e) { return false; } }); }
  function report(p) {
    if (!p || !p.id) return Promise.resolve('none');
    if (user) { p.student = p.student || user.name; p.cls = p.cls || user.cls || ''; }
    p.v = 1; p.sentAt = new Date().toISOString();
    var ob = outbox().filter(function (x) { return x.id !== p.id; });
    ob.push(p); lsSet('outbox', ob);
    var sm = sentMap(); delete sm[p.id]; lsSet('sent', sm);
    notify();
    return trySend().then(function () { return status(p.id); });
  }
  function postOne(p) {
    return fetch(SHEETS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(p), redirect: 'follow' })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (!j || !j.ok) throw new Error((j && j.error) || 'bad response'); });
  }
  function trySend() {
    if (sending || !SHEETS_URL || !outbox().length) return Promise.resolve();
    sending = true;
    function next() {
      var ob = outbox(); if (!ob.length) return Promise.resolve();
      var p = ob[0];
      return postOne(p).then(function () {
        lsSet('outbox', outbox().filter(function (x) { return x.id !== p.id; }));
        var sm = sentMap(); sm[p.id] = Date.now(); lsSet('sent', sm);
        notify();
        return next();
      });
    }
    return next().catch(function (e) { console.warn('CscaStore: sending failed, will retry later', e); })
      .then(function () { sending = false; notify(); });
  }
  window.addEventListener('online', function () { trySend(); });

  function fmtTime(ts) { try { return new Date(ts).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } }
  // panel on a results screen. buildFn() must return a payload (with an id field).
  function sendBox(el, buildFn) {
    if (!el) return;
    injectCss();
    var p0 = buildFn(); if (!p0) { el.innerHTML = ''; return; }
    var id = p0.id;
    var box = document.createElement('div'); box.className = 'ss-send';
    el.innerHTML = ''; el.appendChild(box);
    function render() {
      if (!box.isConnected) return false;
      var st = status(id);
      var info = st === 'sent' ? ['ok', '✓', 'Result sent to your teacher', 'Sent ' + fmtTime(sentMap()[id]), 'Send again', '']
        : st === 'pending' ? ['wait', '…', SHEETS_URL ? 'Sending to your teacher…' : 'Result is waiting to be sent', SHEETS_URL ? 'If you are offline, it will be sent automatically when the connection is back.' : 'The teacher has not connected the Google Sheet yet. The result will be sent as soon as that is done.', 'Retry', '']
        : ['', '↗', 'Result not sent to your teacher yet', 'Press the button so your teacher sees this attempt.', 'Send to teacher', 'pri'];
      box.className = 'ss-send ' + info[0];
      box.innerHTML = '<span class="ic">' + info[1] + '</span><span class="tx"><b></b><small></small></span><button class="' + info[5] + '"></button>';
      box.querySelector('b').textContent = info[2];
      box.querySelector('small').textContent = info[3];
      var b = box.querySelector('button'); b.textContent = info[4];
      b.addEventListener('click', function () { b.disabled = true; report(buildFn()); });
      return true;
    }
    render();
    listeners.push(render);
  }

  /* ---------- helpers for building a report ---------- */
  function plain(html, max) {
    var s = String(html || '').replace(/<svg[\s\S]*?<\/svg>/gi, ' [figure] ').replace(/<table[\s\S]*?<\/table>/gi, ' [table] ')
      .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
    if (max && s.length > max) s = s.slice(0, max - 1) + '…';
    return s;
  }
  // items: [{n, d, s, y, k, ok}] → "Wrong/blank: 3, 7, 12 | Weakest: Functions 5/12"
  function summarize(items) {
    var miss = [], dom = {};
    items.forEach(function (it) {
      if (!it.ok) miss.push(it.n);
      var d = it.d || '—'; dom[d] = dom[d] || { c: 0, n: 0 }; dom[d].n++; if (it.ok) dom[d].c++;
    });
    var weak = Object.keys(dom).filter(function (k) { return dom[k].n >= 2; }).sort(function (a, b) { return dom[a].c / dom[a].n - dom[b].c / dom[b].n; })[0];
    return (miss.length ? 'Wrong/blank: ' + miss.join(', ') : 'No mistakes') + (weak && dom[weak].c < dom[weak].n ? ' | Weakest: ' + weak + ' ' + dom[weak].c + '/' + dom[weak].n : '');
  }
  function domains(items, key) {
    key = key || 'd';
    var dom = {}, order = [];
    items.forEach(function (it) { var d = it[key] || '—'; if (!dom[d]) { dom[d] = { name: d, c: 0, n: 0 }; order.push(d); } dom[d].n++; if (it.ok) dom[d].c++; });
    return order.map(function (k) { return dom[k]; });
  }

  /* ---------- "Teacher view" link at the bottom of every page ---------- */
  function mountFooter() {
    if (document.body.hasAttribute('data-no-footer') || document.querySelector('.ss-foot')) return;
    injectCss();
    var f = document.createElement('footer'); f.className = 'ss-foot';
    f.innerHTML = '<a href="' + TEACHER_PAGE + '" title="For the teacher only (PIN required)">🔒 Teacher view</a>';
    var host = document.querySelector('[data-footer-host]') || document.body;
    host.appendChild(f);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountFooter); else mountFooter();

  /* ---------- question text → safe HTML ----------
     Questions are inserted as HTML, so a formula such as \(a<b\) would be read as the start of a <b…> tag
     and the rest of the text would disappear. Escape < and > inside \( … \) and \[ … \]; KaTeX still gets the plain signs. */
  function safeMath(s) {
    return String(s === null || s === undefined ? '' : s).replace(/\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]/g, function (m) {
      return m.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    });
  }
  function safeQuestion(q) { return Object.assign({}, q, { q: safeMath(q.q), o: q.o.map(safeMath), e: safeMath(q.e) }); }

  /* ---------- API ---------- */
  var CscaStore = {
    requireLogin: requireLogin,
    mountUserBar: mountUserBar,
    user: function () { return user; },
    getProgress: function (id) { return T(id).progress; },
    setProgress: function (id, snap) { T(id).progress = snap; persist(false); },
    clearProgress: function (id) { T(id).progress = null; persist(true); },
    getAttempts: function (id) { return T(id).attempts.slice(); },
    addAttempt: function (id, att) { var t = T(id); t.attempts.push(att); t.progress = null; persist(true); },
    flush: flush,
    exportData: exportData,
    importData: importData,
    report: report,
    sendStatus: status,
    sendBox: sendBox,
    retrySend: trySend,
    attemptId: function (testId, attId) { return testId + ':' + (user ? user.key : 'anon') + ':' + attId; },
    plain: plain,
    safeQuestion: safeQuestion,
    summarize: summarize,
    domains: domains,
    sheetsUrl: function () { return SHEETS_URL; },
    onBeforeLogout: null
  };
  window.CscaStore = CscaStore;
})();
