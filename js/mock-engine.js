/* =====================================================================
   mock-engine.js — full CSCA mock test (one section, 48 questions, 60 minutes).
   Needs: csca-store.js, catalog.js, and a data file defining MOCK = [ {d, t, q, o:[4], a:'A'..'D', e}, ... ].
   Saves every action (answers, flags, crossed-out options, timer, current question) to CscaStore;
   finished attempts go to the attempt history and are sent to the teacher.
   ===================================================================== */
function startMock(META, QUESTIONS) {
  'use strict';
  const $ = id => document.getElementById(id);
  const LETTERS = ['A', 'B', 'C', 'D'];
  const TEST_ID = META.id;
  const NQ = QUESTIONS.length;
  const MINUTES = META.minutes || 60;
  const Q = QUESTIONS.map(q => Object.assign(CscaStore.safeQuestion(q), { a: typeof q.a === 'string' ? 'ABCD'.indexOf(q.a) : q.a }));

  document.title = 'CSCA Mathematics · ' + META.title;
  document.querySelectorAll('.nq').forEach(e => { e.textContent = NQ; });
  $('intro-title').textContent = 'CSCA Mathematics · ' + META.title;
  $('x-sub').textContent = META.title;

  /* ---------- state ---------- */
  const S = { phase: 'intro', idx: 0, remaining: MINUTES * 60000, lastTick: 0, lastSave: 0, timerHidden: false, warned: false, timerId: null,
    ans: [], flag: [], elim: [], qt: [], auto: false, viewing: null, filter: 'wrong' };
  function resetAttempt() {
    S.idx = 0; S.warned = false; S.auto = false; S.remaining = MINUTES * 60000;
    S.ans = Array(NQ).fill(null); S.flag = Array(NQ).fill(false); S.elim = Array.from({ length: NQ }, () => []); S.qt = Array(NQ).fill(0);
  }
  resetAttempt();

  /* ---------- helpers ---------- */
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function math(el) {
    if (window.renderMathInElement) renderMathInElement(el, { delimiters: [{ left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }], throwOnError: false });
    else setTimeout(() => math(el), 200);
  }
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 4200); }
  function fmtDate(ts) { try { return new Date(ts).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return new Date(ts).toISOString().slice(0, 16).replace('T', ' '); } }
  function fmtClock(ms) { const s = Math.ceil(ms / 1000), m = Math.floor(s / 60); return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
  function fmtMin(sec) { const m = Math.floor(sec / 60), s = Math.round(sec % 60); return m + ':' + String(s).padStart(2, '0'); }
  function show(name) {
    ['intro', 'test', 'results'].forEach(n => { $('screen-' + n).hidden = (n !== name); });
    document.body.classList.toggle('testing', name === 'test');
    window.scrollTo(0, 0);
  }
  function modal(title, html, buttons, warn) {
    $('modal-h').textContent = title; $('modal-body').innerHTML = html;
    $('modal-box').classList.toggle('warn', !!warn);
    const row = $('modal-row'); row.innerHTML = '';
    buttons.forEach(b => {
      const el = document.createElement('button'); el.className = 'btn ' + (b.cls || ''); el.textContent = b.label;
      el.addEventListener('click', () => { $('modal').hidden = true; if (b.fn) b.fn(); });
      row.appendChild(el);
    });
    $('modal').hidden = false;
  }
  function score(correct) { return Math.round(correct / NQ * 100); }

  /* ---------- honest timer: counts only while the test is open and visible ---------- */
  const MAX_STEP = 5000;
  function account(force) {
    const now = Date.now();
    if (S.lastTick && S.phase === 'test' && (force || document.visibilityState === 'visible')) {
      const step = Math.min(MAX_STEP, Math.max(0, now - S.lastTick));
      S.remaining = Math.max(0, S.remaining - step);
      S.qt[S.idx] += step;
    }
    S.lastTick = now;
  }
  function snapshot() {
    account();
    return { v: 1, idx: S.idx, remaining: Math.round(S.remaining), ans: S.ans, flag: S.flag, elim: S.elim, qt: S.qt.map(Math.round), savedAt: Date.now() };
  }
  function save() { if (S.phase === 'test') CscaStore.setProgress(TEST_ID, snapshot()); }
  function validSnapshot(p) {
    const arr = (a, f) => Array.isArray(a) && a.length === NQ && a.every(f);
    return p && p.v === 1 && Number.isInteger(p.idx) && p.idx >= 0 && p.idx < NQ && typeof p.remaining === 'number' &&
      arr(p.ans, x => x === null || (Number.isInteger(x) && x >= 0 && x < 4)) && arr(p.flag, x => typeof x === 'boolean') && arr(p.elim, Array.isArray);
  }
  function tick() {
    if (S.phase !== 'test') return;
    account();
    const el = $('timer');
    el.textContent = S.timerHidden ? '— : —' : fmtClock(S.remaining);
    el.classList.toggle('low', S.remaining <= 300000);
    if (S.remaining <= 300000 && S.remaining > 0 && !S.warned) { S.warned = true; S.timerHidden = false; $('timer-toggle').textContent = 'Hide timer'; toast('5 minutes left'); }
    if (S.remaining <= 0) { finish(true); return; }
    if (Date.now() - S.lastSave >= 5000) { S.lastSave = Date.now(); save(); }
  }
  function persistNow(force) { if (S.phase !== 'test') return; account(force); save(); try { CscaStore.flush(); } catch (e) {} }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') persistNow(true); else S.lastTick = Date.now();
  });
  window.addEventListener('pagehide', () => persistNow(false));
  $('timer-toggle').addEventListener('click', () => {
    S.timerHidden = !S.timerHidden; $('timer-toggle').textContent = S.timerHidden ? 'Show timer' : 'Hide timer'; tick();
  });

  /* ---------- intro ---------- */
  function fillIntro() {
    const c = {}; Q.forEach(q => { c[q.d] = (c[q.d] || 0) + 1; });
    $('intro-mix').innerHTML = 'Questions in this paper by syllabus module: ' + DOMAIN_ORDER.filter(d => c[d]).map(d => '<b>' + DOMAINS[d] + '</b> ' + c[d]).join(' · ') + '.';
  }
  function renderHistory() {
    const at = CscaStore.getAttempts(TEST_ID).slice().reverse();
    $('history-card').hidden = !at.length;
    if (!at.length) return;
    const best = Math.max.apply(null, at.map(a => a.score));
    $('history-body').innerHTML = '<table class="hist"><tr><th>Date</th><th>Score</th><th>Correct</th><th>Time</th><th></th></tr>' +
      at.map(a => '<tr><td>' + esc(fmtDate(a.finishedAt)) + '</td><td class="sc">' + a.score + (a.score === best && at.length > 1 ? '<span class="best">best</span>' : '') + '</td><td>' + a.correct + '/' + NQ +
        '</td><td>' + fmtMin(a.used) + '</td><td class="go"><button class="btn ghost small" data-open="' + esc(a.id) + '">Review</button></td></tr>').join('') + '</table>';
    $('history-body').querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => {
      const a = CscaStore.getAttempts(TEST_ID).find(x => x.id === b.dataset.open);
      if (a) showResults(a, true);
    }));
  }
  function toIntro() { clearInterval(S.timerId); S.phase = 'intro'; S.viewing = null; renderHistory(); show('intro'); }
  $('btn-start').addEventListener('click', () => { resetAttempt(); enterTest(); save(); });

  /* ---------- test ---------- */
  function enterTest() {
    clearInterval(S.timerId);
    S.phase = 'test'; S.lastTick = Date.now(); S.lastSave = Date.now();
    S.timerId = setInterval(tick, 400);
    const u = CscaStore.user(); $('cand-name').textContent = u ? u.name + (u.cls ? ' · ' + u.cls : '') : '—';
    show('test'); renderQuestion(); renderSheet(); tick();
  }
  function renderQuestion() {
    const i = S.idx, q = Q[i];
    $('q-no').textContent = i + 1; $('q-of').textContent = 'of ' + NQ;
    $('q-stem').innerHTML = q.q;
    renderFlag(); renderOptions();
    $('btn-back').disabled = i === 0;
    $('btn-next').textContent = i === NQ - 1 ? 'Review & submit' : 'Next →';
    math($('q-stem'));
  }
  function renderFlag() {
    const on = S.flag[S.idx], b = $('flagbtn');
    b.classList.toggle('on', on); b.querySelector('span').textContent = on ? 'Flagged' : 'Flag';
  }
  function renderOptions() {
    const i = S.idx, q = Q[i], wrap = $('q-opts');
    wrap.innerHTML = '';
    q.o.forEach((txt, k) => {
      const row = document.createElement('div');
      row.className = 'opt' + (S.ans[i] === k ? ' sel' : '') + (S.elim[i].includes(k) ? ' elim' : '');
      row.innerHTML = '<button class="optmain" aria-label="Option ' + LETTERS[k] + '"><span class="letter">' + LETTERS[k] + '</span><span class="otext">' + txt + '</span></button>' +
        '<button class="strike" title="Cross out option ' + LETTERS[k] + '">' + LETTERS[k] + '</button>';
      row.querySelector('.optmain').addEventListener('click', () => choose(k));
      row.querySelector('.strike').addEventListener('click', () => strike(k));
      wrap.appendChild(row);
    });
    math(wrap);
  }
  function choose(k) {
    const i = S.idx;
    S.ans[i] = S.ans[i] === k ? null : k;
    S.elim[i] = S.elim[i].filter(x => x !== k);
    renderOptions(); renderSheet(); save();
  }
  function strike(k) {
    const i = S.idx, arr = S.elim[i];
    if (arr.includes(k)) S.elim[i] = arr.filter(x => x !== k);
    else { arr.push(k); if (S.ans[i] === k) S.ans[i] = null; }
    renderOptions(); renderSheet(); save();
  }
  function goTo(i) { account(); S.idx = i; renderQuestion(); renderSheet(); save(); closeSheet(); window.scrollTo(0, 0); }
  $('flagbtn').addEventListener('click', () => { S.flag[S.idx] = !S.flag[S.idx]; renderFlag(); renderSheet(); save(); });
  $('btn-back').addEventListener('click', () => { if (S.idx > 0) goTo(S.idx - 1); });
  $('btn-next').addEventListener('click', () => { if (S.idx < NQ - 1) goTo(S.idx + 1); else askSubmit(); });

  function renderSheet() {
    const g = $('sheet-grid'); g.innerHTML = '';
    for (let i = 0; i < NQ; i++) {
      const b = document.createElement('button');
      b.className = 'gq' + (S.ans[i] !== null ? ' ans' : '') + (S.flag[i] ? ' flag' : '') + (i === S.idx ? ' cur' : '');
      b.textContent = i + 1; b.title = 'Question ' + (i + 1);
      b.addEventListener('click', () => goTo(i));
      g.appendChild(b);
    }
    const a = S.ans.filter(x => x !== null).length, f = S.flag.filter(Boolean).length;
    $('sheet-count').textContent = 'Answered ' + a + ' of ' + NQ + (f ? ' · flagged ' + f : '');
    $('sheet-btn-count').textContent = a + '/' + NQ;
  }
  function openSheet() { $('sheet').classList.add('open'); $('sheet-scrim').hidden = false; }
  function closeSheet() { $('sheet').classList.remove('open'); $('sheet-scrim').hidden = true; }
  $('sheet-open').addEventListener('click', openSheet);
  $('sheet-scrim').addEventListener('click', closeSheet);

  document.addEventListener('keydown', e => {
    if (S.phase !== 'test' || !$('modal').hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    const k = 'abcd'.indexOf(e.key.toLowerCase());
    if (k >= 0 && e.key.length === 1) { e.preventDefault(); choose(k); }
    else if (e.key === 'ArrowRight' && S.idx < NQ - 1) { e.preventDefault(); goTo(S.idx + 1); }
    else if (e.key === 'ArrowLeft' && S.idx > 0) { e.preventDefault(); goTo(S.idx - 1); }
  });

  function askSubmit() {
    closeSheet();
    const blank = S.ans.filter(x => x === null).length, f = S.flag.filter(Boolean).length;
    const lines = [];
    if (blank) lines.push('<p><b>' + blank + '</b> question' + (blank > 1 ? 's are' : ' is') + ' not answered. Blank answers count as wrong, so a guess is better.</p>');
    if (f) lines.push('<p><b>' + f + '</b> question' + (f > 1 ? 's are' : ' is') + ' still flagged.</p>');
    lines.push('<p>Time left: <b>' + fmtClock(S.remaining) + '</b>. After you submit, you cannot change your answers.</p>');
    modal('Submit the test?', lines.join(''), [
      { label: 'Keep working', cls: 'ghost' },
      { label: 'Submit', cls: 'danger', fn: () => finish(false) }
    ], blank > 0);
  }
  $('btn-submit').addEventListener('click', askSubmit);
  $('btn-abort').addEventListener('click', () => {
    closeSheet();
    modal('Quit without saving?', '<p>All answers in this attempt will be deleted and no result will be saved or sent.</p>', [
      { label: 'Cancel', cls: 'ghost' },
      { label: 'Quit', cls: 'danger', fn: () => { CscaStore.clearProgress(TEST_ID); resetAttempt(); toIntro(); } }
    ], true);
  });

  /* ---------- finishing ---------- */
  function finish(auto) {
    if (S.phase !== 'test') return;
    clearInterval(S.timerId);
    account();
    const correct = Q.reduce((c, q, i) => c + (S.ans[i] === q.a ? 1 : 0), 0);
    const used = auto ? MINUTES * 60 : Math.min(MINUTES * 60, Math.round((MINUTES * 60000 - S.remaining) / 1000));
    const att = { id: String(Date.now()), finishedAt: Date.now(), minutes: MINUTES, ans: S.ans.slice(), flag: S.flag.slice(),
      qt: S.qt.map(x => Math.round(x / 1000)), used: used, auto: !!auto, correct: correct, score: score(correct) };
    S.phase = 'results';
    CscaStore.addAttempt(TEST_ID, att);       // also clears saved progress
    CscaStore.report(buildPayload(att));       // send to the teacher
    showResults(att, false);
    if (auto) toast('Time is up. Your test was submitted automatically.');
  }
  function buildPayload(a) {
    const items = Q.map((q, i) => {
      const y = a.ans[i];
      return { n: i + 1, d: DOMAINS[q.d], s: q.t, y: y === null ? '' : LETTERS[y], k: LETTERS[q.a], ok: y === q.a ? 1 : 0, f: a.flag && a.flag[i] ? 1 : 0, t: a.qt ? a.qt[i] : null };
    });
    return {
      id: CscaStore.attemptId(TEST_ID, a.id), kind: 'mock', test: META.title, testId: TEST_ID, type: 'Mock',
      score: a.score, correct: a.correct, total: NQ, minutes: Math.round(a.used / 6) / 10,
      summary: CscaStore.summarize(items), finishedAt: new Date(a.finishedAt).toISOString(),
      details: { v: 1, items: items, domains: CscaStore.domains(items), topics: CscaStore.domains(items, 's'), src: META.file, limit: MINUTES, auto: a.auto }
    };
  }

  /* ---------- results ---------- */
  function barCls(p) { return p >= 0.8 ? 'hi' : p >= 0.5 ? 'mid' : 'lo'; }
  function showResults(a, fromHistory) {
    S.viewing = a; S.phase = 'results';
    $('res-kicker').textContent = META.title + ' · Result';
    $('viewing-note').textContent = 'Attempt of ' + fmtDate(a.finishedAt) + (a.auto ? ' · time ran out, submitted automatically' : '');
    $('res-score').textContent = a.score;
    $('res-sub').textContent = a.score >= 85 ? 'Excellent. Review the few slips below.' : a.score >= 65 ? 'Good. Work through the wrong answers below.' : 'Go through every wrong answer below, then retake this paper in a few days.';
    $('res-correct').textContent = a.correct + '/' + NQ;
    $('res-wrong').textContent = NQ - a.correct;
    $('res-time').textContent = fmtMin(a.used);

    const st = {}; DOMAIN_ORDER.forEach(d => st[d] = { c: 0, n: 0 });
    const tp = {};
    Q.forEach((q, i) => {
      const ok = a.ans[i] === q.a;
      st[q.d].n++; if (ok) st[q.d].c++;
      tp[q.t] = tp[q.t] || { c: 0, n: 0 }; tp[q.t].n++; if (ok) tp[q.t].c++;
    });
    $('res-domains').innerHTML = DOMAIN_ORDER.filter(d => st[d].n).map(d => {
      const p = st[d].c / st[d].n;
      return '<div class="drow"><div class="dl"><span>' + DOMAINS[d] + '</span><b>' + st[d].c + ' / ' + st[d].n + '</b></div><div class="bar"><i class="' + barCls(p) + '" style="width:' + Math.round(p * 100) + '%"></i></div></div>';
    }).join('');
    const missed = Object.keys(tp).filter(t => tp[t].c < tp[t].n).sort((x, y) => (tp[y].n - tp[y].c) - (tp[x].n - tp[x].c) || tp[x].c / tp[x].n - tp[y].c / tp[y].n);
    $('res-topics').innerHTML = missed.length
      ? '<div class="chips">' + missed.slice(0, 14).map(t => '<span class="chip">' + esc(t) + ' <b>' + (tp[t].n - tp[t].c) + '/' + tp[t].n + '</b></span>').join('') +
        (missed.length > 14 ? '<span class="muted" style="font-size:13px; align-self:center;">and ' + (missed.length - 14) + ' more topics: see the review below</span>' : '') + '</div>'
      : '<p class="muted" style="margin:0;">No mistakes, nothing to review.</p>';
    CscaStore.sendBox($('res-send'), () => buildPayload(a));
    S.filter = a.correct < NQ ? 'wrong' : 'all';
    [...$('filters').children].forEach(x => x.classList.toggle('on', x.dataset.f === S.filter));
    renderReview();
    $('btn-again').textContent = fromHistory ? 'Take the test' : 'Take it again';
    show('results');
  }
  function renderReview() {
    const a = S.viewing; if (!a) return;
    const list = $('review-list'); list.innerHTML = '';
    Q.forEach((q, i) => {
      const y = a.ans[i], ok = y === q.a, skip = y === null, fl = a.flag && a.flag[i];
      if (S.filter === 'wrong' && ok) return;
      if (S.filter === 'flag' && !fl) return;
      const d = document.createElement('details'); d.className = 'rv';
      d.innerHTML = '<summary><span class="mark ' + (ok ? 'ok' : skip ? 'skip' : 'no') + '">' + (ok ? '✓' : skip ? '–' : '✕') + '</span>' +
        '<span>Question ' + (i + 1) + ' <span class="tp">· ' + esc(q.t) + (fl ? ' · ⚑' : '') + (a.qt && a.qt[i] ? ' · ' + fmtMin(a.qt[i]) : '') + '</span></span></summary>';
      d.addEventListener('toggle', () => {
        if (!d.open || d.dataset.built) return;
        d.dataset.built = 1;
        const body = document.createElement('div'); body.className = 'rvbody';
        body.innerHTML = '<div class="tagline">' + DOMAINS[q.d] + ' · ' + esc(q.t) + '</div><div class="stem">' + q.q + '</div>' +
          q.o.map((t, k) => '<div class="ro' + (k === q.a ? ' correct' : (k === y ? ' wrong' : '')) + '"><b>' + LETTERS[k] + '</b><span>' + t +
            (k === y ? ' <em class="muted">(your answer)</em>' : '') + '</span></div>').join('') +
          (skip ? '<p class="muted" style="font-size:13.5px;">You left this question blank.</p>' : '') +
          '<div class="expl"><b>Solution.</b> ' + q.e + '</div>';
        d.appendChild(body); math(body);
      });
      list.appendChild(d);
    });
    if (!list.children.length) list.innerHTML = '<p class="muted">Nothing here.</p>';
  }
  $('filters').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    S.filter = b.dataset.f;
    [...$('filters').children].forEach(x => x.classList.toggle('on', x === b));
    renderReview();
  });
  $('btn-again').addEventListener('click', () => { resetAttempt(); toIntro(); });
  $('btn-history').addEventListener('click', toIntro);

  /* ---------- sign-in and restore ---------- */
  CscaStore.onBeforeLogout = () => (S.phase === 'test' ? confirm('A test is in progress. Your progress is saved. Sign in under another name?') : true);
  fillIntro();
  CscaStore.requireLogin().then(() => {
    const p = CscaStore.getProgress(TEST_ID);
    if (p && validSnapshot(p)) {
      S.idx = p.idx; S.remaining = Math.min(MINUTES * 60000, Math.max(0, p.remaining));
      S.ans = p.ans; S.flag = p.flag; S.elim = p.elim; S.qt = Array.isArray(p.qt) && p.qt.length === NQ ? p.qt : Array(NQ).fill(0);
      S.warned = S.remaining <= 300000;
      if (S.remaining <= 0) { S.phase = 'test'; finish(true); return; }
      enterTest();
      toast('Progress restored: question ' + (S.idx + 1) + ' · ' + fmtClock(S.remaining) + ' left');
      return;
    }
    if (p) CscaStore.clearProgress(TEST_ID);
    toIntro();
  });
}
