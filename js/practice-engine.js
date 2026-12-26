/* =====================================================================
   practice-engine.js — topic practice set (homework): check each answer, see the solution, submit.
   Needs: csca-store.js, catalog.js, and a data file defining
   PRACTICE_SET = [ {t:'subtopic', lv:1|2|3, q, o:[4], a:'A'..'D', e}, ... ].
   ===================================================================== */
function startPractice(META, QUESTIONS) {
  'use strict';
  const $ = id => document.getElementById(id);
  const LETTERS = ['A', 'B', 'C', 'D'];
  const ID = META.testId;
  const Q = QUESTIONS.map(q => Object.assign(CscaStore.safeQuestion(q), { a: typeof q.a === 'string' ? 'ABCD'.indexOf(q.a) : q.a }));
  const N = Q.length;

  document.title = 'CSCA Mathematics · ' + META.title + ' practice';
  $('set-title').textContent = META.title;
  $('set-blurb').textContent = META.blurb + '.';
  $('kicker').textContent = 'Practice set · ' + DOMAINS[META.d] + ' · ' + N + ' questions';

  let st = fresh(), viewing = null, filter = 'all';
  function fresh() { return { v: 1, ans: Array(N).fill(null), checked: Array(N).fill(false) }; }
  function valid(p) { return p && p.v === 1 && Array.isArray(p.ans) && p.ans.length === N && Array.isArray(p.checked) && p.checked.length === N; }
  function save() {
    if (viewing) return;
    const any = st.ans.some(x => x !== null) || st.checked.some(Boolean);
    CscaStore.setProgress(ID, any ? Object.assign({ savedAt: Date.now() }, st) : null);
  }

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function math(el) {
    if (window.renderMathInElement) renderMathInElement(el, { delimiters: [{ left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }], throwOnError: false });
    else setTimeout(() => math(el), 200);
  }
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 3500); }
  function fmtDate(ts) { try { return new Date(ts).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } }
  function modal(title, html, buttons) {
    $('modal-h').textContent = title; $('modal-body').innerHTML = html;
    const row = $('modal-row'); row.innerHTML = '';
    buttons.forEach(b => {
      const el = document.createElement('button'); el.className = 'btn ' + (b.cls || ''); el.textContent = b.label;
      el.addEventListener('click', () => { $('modal').hidden = true; if (b.fn) b.fn(); });
      row.appendChild(el);
    });
    $('modal').hidden = false;
  }
  const curAns = i => viewing ? viewing.ans[i] : st.ans[i];
  const isLocked = i => viewing ? true : st.checked[i];
  const ok = i => curAns(i) === Q[i].a;

  /* ---------- render ---------- */
  function cardHTML(i) {
    const q = Q[i], a = curAns(i), locked = isLocked(i);
    const body = q.o.map((t, k) => {
      let cls = 'popt';
      if (locked) { if (k === q.a) cls += ' correct'; else if (k === a) cls += ' wrong'; }
      else if (k === a) cls += ' sel';
      return '<button class="' + cls + '" data-k="' + k + '"' + (locked ? ' disabled' : '') + '><span class="l">' + LETTERS[k] + '</span><span>' + t + '</span></button>';
    }).join('');
    let foot;
    if (locked) {
      const skip = a === null;
      foot = '<div class="qfoot"><span class="verdict ' + (ok(i) ? 'ok' : 'no') + '">' +
        (ok(i) ? '✓ Correct' : (skip ? '– No answer' : '✕ Wrong') + ' · correct answer: ' + LETTERS[q.a]) + '</span></div>' +
        '<div class="expl"><b>Solution.</b> ' + q.e + '</div>';
    } else {
      foot = '<div class="qfoot"><button class="btn small" data-check' + (a === null ? ' disabled' : '') + '>Check</button></div>';
    }
    return '<div class="qhead"><span class="qno">' + (i + 1) + '</span><span class="qtag">' + esc(q.t) + '</span>' +
      (q.lv ? '<span class="lv">L' + q.lv + '</span>' : '') + '</div><div class="qtext">' + q.q + '</div>' + body + foot;
  }
  function renderCard(i) {
    const el = $('q' + i);
    el.className = 'pq' + (isLocked(i) ? (ok(i) ? ' done-ok' : ' done-no') : '');
    el.innerHTML = cardHTML(i);
    if (!isLocked(i)) {
      el.querySelectorAll('.popt').forEach(b => b.addEventListener('click', () => {
        const k = +b.dataset.k; st.ans[i] = st.ans[i] === k ? null : k; save(); renderCard(i);
      }));
      const chk = el.querySelector('[data-check]');
      chk.addEventListener('click', () => { if (st.ans[i] === null) return; st.checked[i] = true; save(); renderCard(i); updProgress(); });
    }
    math(el);
    applyFilter();
  }
  function renderAll() {
    const list = $('qlist'); list.innerHTML = '';
    for (let i = 0; i < N; i++) { const d = document.createElement('div'); d.id = 'q' + i; list.appendChild(d); renderCard(i); }
    $('submit-row').hidden = !!viewing;
    $('intro-card').hidden = !!viewing;
    updProgress();
  }
  function updProgress() {
    let done = 0, good = 0;
    for (let i = 0; i < N; i++) if (isLocked(i)) { done++; if (ok(i)) good++; }
    $('prog-left').innerHTML = viewing ? 'Viewing a submitted attempt' : 'Checked: <b>' + done + ' / ' + N + '</b>';
    $('prog-right').innerHTML = 'Correct: <b>' + good + '</b>' + (done - good ? ' · mistakes: <b>' + (done - good) + '</b>' : '');
    $('tr-ok').style.width = (good / N * 100) + '%';
    $('tr-no').style.width = ((done - good) / N * 100) + '%';
  }
  function applyFilter() {
    let shown = 0;
    for (let i = 0; i < N; i++) {
      const el = $('q' + i); if (!el) continue;
      const vis = filter === 'all' || (filter === 'open' && !isLocked(i)) || (filter === 'wrong' && isLocked(i) && !ok(i));
      el.hidden = !vis; if (vis) shown++;
    }
    $('empty-note').hidden = shown > 0;
  }
  $('filters').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    filter = b.dataset.f; [...$('filters').children].forEach(x => x.classList.toggle('on', x === b)); applyFilter();
  });

  /* ---------- report to the teacher ---------- */
  function payload(a) {
    const items = Q.map((q, i) => {
      const v = a.ans[i];
      return { n: i + 1, d: q.t, s: q.t, lv: q.lv || null, y: v === null ? '' : LETTERS[v], k: LETTERS[q.a], ok: v === q.a ? 1 : 0 };
    });
    return {
      id: CscaStore.attemptId(ID, a.id), kind: 'hw', test: META.title, testId: ID, type: 'Practice set',
      score: Math.round(a.correct / a.total * 100), correct: a.correct, total: a.total, minutes: null,
      summary: CscaStore.summarize(items), finishedAt: new Date(a.finishedAt).toISOString(),
      details: { v: 1, items: items, domains: CscaStore.domains(items), src: META.file }
    };
  }

  /* ---------- submit / results / history ---------- */
  function showResult(a) {
    viewing = a;
    const pct = Math.round(a.correct / a.total * 100);
    $('res-date').textContent = 'Submitted ' + fmtDate(a.finishedAt);
    $('res-score').textContent = a.correct + '/' + a.total;
    $('res-sub').textContent = pct + '% · ' + (pct >= 85 ? 'Excellent work!' : pct >= 60 ? 'Good. Go through the mistakes below.' : 'Go through the solutions below, then solve the set again.');
    const s = {}, order = [];
    Q.forEach((q, i) => { if (!s[q.t]) { s[q.t] = { c: 0, n: 0 }; order.push(q.t); } s[q.t].n++; if (a.ans[i] === q.a) s[q.t].c++; });
    $('res-topics').innerHTML = order.map(t => {
      const p = s[t].c / s[t].n;
      return '<div class="drow"><div class="dl"><span>' + esc(t) + '</span><b>' + s[t].c + ' / ' + s[t].n + '</b></div><div class="bar"><i class="' + (p >= .8 ? 'hi' : p >= .5 ? 'mid' : 'lo') + '" style="width:' + Math.round(p * 100) + '%"></i></div></div>';
    }).join('');
    $('result-card').hidden = false;
    CscaStore.sendBox($('res-send'), () => payload(a));
    $('btn-redo').textContent = (st.ans.some(x => x !== null) || st.checked.some(Boolean)) ? 'Back to my current attempt' : 'Solve again';
    filter = a.correct < a.total ? 'wrong' : 'all';
    [...$('filters').children].forEach(x => x.classList.toggle('on', x.dataset.f === filter));
    renderAll();
    window.scrollTo(0, 0);
  }
  function backToWork() {
    viewing = null; $('result-card').hidden = true;
    filter = 'all'; [...$('filters').children].forEach(x => x.classList.toggle('on', x.dataset.f === 'all'));
    renderAll(); renderHistory();
  }
  $('btn-submit').addEventListener('click', () => {
    const open = st.checked.filter(c => !c).length;
    modal('Submit the set?', (open ? '<p><b>' + open + '</b> question' + (open > 1 ? 's are' : ' is') + ' not checked yet. They will be checked now; a question without an answer counts as wrong.</p>' : '') +
      '<p>Your result will be saved and sent to your teacher.</p>', [
      { label: 'Keep working', cls: 'ghost' },
      { label: 'Submit', fn: () => {
        const correct = Q.reduce((c, q, i) => c + (st.ans[i] === q.a ? 1 : 0), 0);
        const att = { id: String(Date.now()), finishedAt: Date.now(), ans: st.ans.slice(), correct: correct, total: N, score: correct + '/' + N };
        CscaStore.addAttempt(ID, att);
        CscaStore.report(payload(att));
        st = fresh(); renderHistory(); showResult(att);
      } }
    ]);
  });
  $('btn-reset').addEventListener('click', () => {
    modal('Start over?', '<p>All answers in this attempt will be erased.</p>', [
      { label: 'Cancel', cls: 'ghost' },
      { label: 'Erase', cls: 'danger', fn: () => { st = fresh(); CscaStore.clearProgress(ID); renderAll(); window.scrollTo(0, 0); } }
    ]);
  });
  $('btn-redo').addEventListener('click', () => { backToWork(); window.scrollTo(0, 0); });
  function renderHistory() {
    const at = CscaStore.getAttempts(ID).slice().reverse();
    $('history-card').hidden = !at.length;
    if (!at.length) return;
    $('history-body').innerHTML = '<table class="hist"><tr><th>Date</th><th>Result</th><th></th></tr>' +
      at.map(a => '<tr><td>' + esc(fmtDate(a.finishedAt)) + '</td><td class="sc">' + a.correct + '/' + a.total + '</td>' +
        '<td class="go"><button class="btn ghost small" data-open="' + esc(a.id) + '">Review</button></td></tr>').join('') + '</table>';
    $('history-body').querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => {
      const a = CscaStore.getAttempts(ID).find(x => x.id === b.dataset.open);
      if (a) showResult(a);
    }));
  }

  /* ---------- sign-in and restore ---------- */
  CscaStore.requireLogin().then(() => {
    const p = CscaStore.getProgress(ID);
    if (valid(p)) {
      st = { v: 1, ans: p.ans, checked: p.checked.map(Boolean) };
      const n = st.checked.filter(Boolean).length;
      if (n) toast('Progress restored: ' + n + ' of ' + N + ' checked');
    } else if (p) CscaStore.clearProgress(ID);
    renderAll(); renderHistory();
  });
}
