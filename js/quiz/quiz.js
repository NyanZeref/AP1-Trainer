/*
 * Abkürzungs-Quiz mit Karteikasten-Prinzip (Leitner):
 * richtig → eine Box höher (max. 5), falsch → zurück in Box 1.
 * Begriffe aus niedrigen Boxen und neue Begriffe kommen häufiger dran.
 */
(function () {
  'use strict';
  const AP1 = (window.AP1 = window.AP1 || {});
  const { esc } = AP1.util;

  const MODES = {
    mc: { name: 'Langform wählen', desc: 'Abkürzung sehen, die richtige Langform aus vier Möglichkeiten wählen' },
    rev: { name: 'Abkürzung wählen', desc: 'Erklärung lesen, die passende Abkürzung aus vier Möglichkeiten wählen' },
    type: { name: 'Abkürzung eintippen', desc: 'Langform und Erklärung lesen, die Abkürzung selbst eintippen' },
    cards: { name: 'Karteikarten', desc: 'Abkürzung sehen, selbst überlegen, aufdecken und ehrlich bewerten' },
  };
  const BOX_W = { 0: 5, 1: 6, 2: 3, 3: 1.5, 4: 0.6, 5: 0.25 };

  let api = null; // { get: () => data, save: () => void }
  let session = null;
  let bound = false;

  // ------------------------------------------------------------ Daten
  const terms = () => AP1.quizTerms;
  const byId = (id) => terms().find((t) => t.id === id);
  function prog() {
    const d = api.get();
    if (!d.quiz) d.quiz = {};
    return d.quiz;
  }
  function settings() {
    const d = api.get();
    if (!d.quizSettings) d.quizSettings = { cats: Object.keys(AP1.quizCats), focus: 'all', mode: 'mc', n: 20 };
    return d.quizSettings;
  }
  const box = (id) => (prog()[id] ? prog()[id].box : 0);

  function pool(s) {
    return terms().filter((t) => s.cats.includes(t.cat) && (s.focus !== 'ap1' || t.ap1) && (s.focus !== 'weak' || (prog()[t.id] && box(t.id) <= 2)));
  }

  function pickItems(list, n) {
    const items = list.map((t) => ({ id: t.id, w: BOX_W[box(t.id)] * (0.6 + Math.random()) }));
    const out = [];
    while (out.length < n && items.length) {
      const total = items.reduce((a, x) => a + x.w, 0);
      let r = Math.random() * total;
      let i = 0;
      while (i < items.length - 1 && (r -= items[i].w) > 0) i++;
      out.push(items.splice(i, 1)[0].id);
    }
    return out;
  }

  function shuffle(a) {
    const b = a.slice();
    for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
    return b;
  }

  function distractors(t, key, k) {
    const seen = new Set([t[key].toLowerCase()]);
    const same = shuffle(terms().filter((x) => x.cat === t.cat && x.id !== t.id));
    const other = shuffle(terms().filter((x) => x.cat !== t.cat));
    const res = [];
    for (const x of same.concat(other)) {
      const v = x[key];
      if (!seen.has(v.toLowerCase())) { seen.add(v.toLowerCase()); res.push(v); }
      if (res.length === k) break;
    }
    return res;
  }

  const abbrRe = (t) => new RegExp('(?<![A-Za-z0-9])' + t.abbr.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') + '(?![A-Za-z0-9])', 'g');
  /** Abkürzung in der Erklärung verdecken, damit die Antwort nicht verraten wird */
  function mask(text, t) {
    return text.replace(abbrRe(t), '▢▢▢');
  }

  const norm = (s) => String(s || '').toLowerCase().replace(/[\s.\-_/]/g, '');
  function checkTyped(t, input) {
    const v = norm(input);
    return v !== '' && [t.abbr].concat(t.alt).some((a) => norm(a) === v);
  }

  function record(id, ok) {
    const p = prog();
    const e = p[id] || { box: 0, seen: 0, right: 0 };
    e.seen++;
    if (ok) { e.right++; e.box = Math.min(5, Math.max(1, e.box) + 1); } else e.box = 1;
    e.last = Date.now();
    p[id] = e;
    api.save();
  }

  // ------------------------------------------------------------ Sitzung
  function startSession(ids, mode) {
    session = { mode, ids, i: 0, results: [], q: null };
    buildQuestion();
    location.hash = '#/quiz/play';
  }

  function buildQuestion() {
    const t = byId(session.ids[session.i]);
    const q = { t, answered: false, ok: null, choice: null, revealed: false };
    if (session.mode === 'mc') {
      q.options = shuffle([t.long].concat(distractors(t, 'long', 3)));
      q.correct = q.options.indexOf(t.long);
    } else if (session.mode === 'rev') {
      q.options = shuffle([t.abbr].concat(distractors(t, 'abbr', 3)));
      q.correct = q.options.indexOf(t.abbr);
    }
    session.q = q;
  }

  function answer(ok, choice) {
    const q = session.q;
    if (q.answered) return;
    q.answered = true; q.ok = ok; q.choice = choice;
    record(q.t.id, ok);
    session.results.push({ id: q.t.id, ok });
  }

  function next() {
    session.i++;
    if (session.i >= session.ids.length) { session.q = null; } else buildQuestion();
  }

  // ------------------------------------------------------------ Darstellung
  function boxBadge(id) {
    const b = box(id);
    if (!prog()[id]) return '<span class="badge">neu</span>';
    return `<span class="badge ${b >= 4 ? 'ok' : b <= 1 ? 'wrong' : 'partial'}">Box ${b}</span>`;
  }

  function renderHome(app) {
    document.title = 'Begriffs-Quiz – AP1-Trainer';
    const s = settings();
    const all = terms();
    const stat = (list) => {
      const known = list.filter((t) => box(t.id) >= 4).length;
      const learning = list.filter((t) => prog()[t.id] && box(t.id) < 4).length;
      return { total: list.length, known, learning, fresh: list.length - known - learning };
    };
    const tot = stat(all);
    const bar = (st) => `<div class="qbar" title="${st.known} sicher, ${st.learning} in Arbeit, ${st.fresh} neu">
      <span class="k" style="width:${(st.known / st.total) * 100}%"></span><span class="l" style="width:${(st.learning / st.total) * 100}%"></span></div>`;
    const p = pool(s);
    const weakCount = terms().filter((t) => prog()[t.id] && box(t.id) <= 2).length;

    app.innerHTML = `${AP1.nav('#/quiz')}
      <div class="tabintro-row"><p class="tabintro">${terms().length} IT-Abkürzungen zum Lernen – mit Karteikasten-Prinzip.</p><a class="btn small" href="#/quiz/list">Begriffsliste ansehen</a></div>
      <section class="summary">
        <div class="score-head"><div class="big">${tot.known}<span> / ${tot.total} Begriffe sicher</span></div></div>
        ${bar(tot)}
        <p class="muted small"><span class="dot k"></span> sicher (mind. 3× in Folge gewusst) · <span class="dot l"></span> in Arbeit · <span class="dot n"></span> neu</p>
      </section>

      <h2>1. Themen auswählen</h2>
      <div class="qcats">${Object.entries(AP1.quizCats).map(([k, name]) => {
        const st = stat(all.filter((t) => t.cat === k));
        return `<label class="qcat"><input type="checkbox" data-qa="cat" value="${k}" ${s.cats.includes(k) ? 'checked' : ''}>
          <span><strong>${esc(name)}</strong><small>${st.known} / ${st.total} sicher</small>${bar(st)}</span></label>`;
      }).join('')}</div>

      <h2>2. Auswahl der Begriffe</h2>
      <div class="qseg">
        ${[['all', 'Alle Begriffe'], ['ap1', 'Nur aus AP1-Prüfungen'], ['weak', `Nur schwache Begriffe (${weakCount})`]].map(([v, l]) => `<label><input type="radio" name="focus" data-qa="focus" value="${v}" ${s.focus === v ? 'checked' : ''}> ${l}</label>`).join('')}
      </div>
      <div class="qseg">Anzahl Fragen:
        ${[10, 20, 40, 0].map((n) => `<label><input type="radio" name="qn" data-qa="n" value="${n}" ${s.n === n ? 'checked' : ''}> ${n || 'alle'}</label>`).join('')}
      </div>

      <h2>3. Abfrageart wählen und starten</h2>
      ${p.length ? '' : '<div class="notice warn">Mit dieser Auswahl gibt es keine Begriffe. Wählen Sie mehr Themen aus oder eine andere Auswahl.</div>'}
      <div class="cards">${Object.entries(MODES).map(([k, m]) => `
        <button class="btn qmode ${k === 'mc' ? 'primary' : ''}" data-qa="start" data-mode="${k}" ${p.length ? '' : 'disabled'}>${m.name}<small>${m.desc}</small></button>`).join('')}</div>
      <p class="muted small">${p.length} Begriffe in der Auswahl. Begriffe, die Sie noch nicht kennen oder oft falsch hatten, kommen häufiger dran.</p>
      <p class="row-actions"><button class="btn small ghost" data-qa="reset">Lernfortschritt im Quiz zurücksetzen</button></p>`;
  }

  function renderList(app) {
    document.title = 'Begriffe – AP1-Trainer';
    const q = (session && session.filter) || '';
    const rows = (filter) => {
      const f = filter.toLowerCase();
      return Object.entries(AP1.quizCats).map(([k, name]) => {
        const list = terms().filter((t) => t.cat === k && (!f || (t.abbr + ' ' + t.long + ' ' + t.info).toLowerCase().includes(f)));
        if (!list.length) return '';
        return `<h2>${esc(name)} <span class="muted">(${list.length})</span></h2><div class="table-wrap"><table class="data qlist">
          <thead><tr><th>Abkürzung</th><th>Langform</th><th>Erklärung</th><th></th></tr></thead><tbody>
          ${list.map((t) => `<tr><td><strong>${esc(t.abbr)}</strong>${t.ap1 ? ' <span class="badge" title="kam in AP1-Prüfungen vor">AP1</span>' : ''}</td><td>${esc(t.long)}</td><td>${esc(t.info)}</td><td>${boxBadge(t.id)}</td></tr>`).join('')}
          </tbody></table></div>`;
      }).join('') || '<p class="muted">Keine Treffer.</p>';
    };
    app.innerHTML = `${AP1.nav('#/quiz')}<div class="tabintro-row"><p class="tabintro"><a href="#/quiz">← Zurück zum Quiz</a> · Alle Begriffe (${terms().length})</p></div>
      <input type="search" class="qsearch" data-qa="search" placeholder="Suchen, z. B. DHCP oder Verschlüsselung" value="${esc(q)}">
      <div id="qrows">${rows(q)}</div>`;
    app.querySelector('[data-qa=search]').addEventListener('input', (e) => {
      document.getElementById('qrows').innerHTML = rows(e.target.value);
    });
  }

  function renderPlay(app) {
    if (!session) { location.hash = '#/quiz'; return; }
    if (!session.q) return renderSummary(app);
    const { q } = session;
    const t = q.t;
    const n = session.ids.length;
    const right = session.results.filter((r) => r.ok).length;
    let body = '';
    const solution = `<div class="qsol"><div class="qabbr-s">${esc(t.abbr)}</div><div><strong>${esc(t.long)}</strong><br>${esc(t.info)}</div></div>`;

    if (session.mode === 'mc' || session.mode === 'rev') {
      const prompt = session.mode === 'mc'
        ? `<div class="qabbr">${esc(t.abbr)}</div><p class="muted center">Wofür steht diese Abkürzung?</p>`
        : `<p class="qinfo">${esc(mask(t.info, t))}</p><p class="muted center">Welche Abkürzung ist gemeint?</p>`;
      body = `${prompt}<div class="qopts">${q.options.map((o, i) => {
        let cls = '';
        if (q.answered) cls = i === q.correct ? 'ok' : i === q.choice ? 'bad' : 'dim';
        return `<button class="qopt ${cls}" data-qa="opt" data-i="${i}" ${q.answered ? 'disabled' : ''}><span class="qkey">${i + 1}</span>${esc(o)}</button>`;
      }).join('')}</div>${q.answered ? solution : ''}`;
    } else if (session.mode === 'type') {
      body = `<p class="qlong">${esc(t.long)}</p><p class="qinfo">${esc(mask(t.info, t))}</p>
        <form data-qa="typeform" class="qtype"><input type="text" data-qa="typed" autocomplete="off" spellcheck="false" placeholder="Abkürzung eintippen" value="${esc(q.choice || '')}" ${q.answered ? 'disabled' : ''}>
        ${q.answered ? '' : '<button class="btn primary" type="submit">Prüfen</button>'}</form>
        ${q.answered ? `<div class="fb ${q.ok ? 'ok' : 'wrong'}">${q.ok ? '✓ Richtig' : `✗ Falsch – richtig ist <strong>${esc(t.abbr)}</strong>`}</div>${solution}` : '<p class="muted small center">Groß-/Kleinschreibung, Punkte und Bindestriche sind egal.</p>'}`;
    } else {
      body = `<div class="qabbr">${esc(t.abbr)}</div>
        ${q.revealed ? solution : '<p class="muted center">Überlegen Sie: Wofür steht die Abkürzung, und was bedeutet sie?</p>'}
        <div class="qcard-actions">${!q.revealed ? '<button class="btn primary" data-qa="reveal">Aufdecken <small>Leertaste</small></button>'
          : q.answered ? '' : '<button class="btn qno" data-qa="card" data-ok="0">Nicht gewusst <small>Taste 1</small></button><button class="btn qyes" data-qa="card" data-ok="1">Gewusst <small>Taste 2</small></button>'}</div>`;
    }

    app.innerHTML = `<div class="bar"><a href="#/quiz" class="back">← Quiz beenden</a><div class="bar-title">${esc(MODES[session.mode].name)} · Frage ${session.i + 1} von ${n}</div>
        <span class="badge ok">${right} richtig</span></div>
      <div class="qprog"><span style="width:${(session.i / n) * 100}%"></span></div>
      <section class="qcard">
        <div class="qmeta"><span class="badge">${esc(AP1.quizCats[t.cat])}</span>${t.ap1 ? '<span class="badge" title="kam in AP1-Prüfungen vor">AP1</span>' : ''}${boxBadge(t.id)}</div>
        ${body}
        ${q.answered ? `<div class="qnext"><button class="btn primary" data-qa="next">${session.i + 1 < n ? 'Weiter' : 'Auswertung'} <small>Enter</small></button></div>` : ''}
      </section>`;
    const inp = app.querySelector('[data-qa=typed]');
    if (inp && !q.answered) inp.focus();
  }

  function renderSummary(app) {
    const res = session.results;
    const right = res.filter((r) => r.ok).length;
    const wrong = res.filter((r) => !r.ok).map((r) => byId(r.id));
    const pct = res.length ? Math.round((right / res.length) * 100) : 0;
    app.innerHTML = `<div class="bar"><a href="#/quiz" class="back">← Quiz</a><div class="bar-title">Runde beendet</div></div>
      <section class="summary"><div class="score-head"><div class="big">${right}<span> / ${res.length} richtig</span></div><div class="pct">${pct} %</div></div>
      ${wrong.length ? `<h3 class="grade-head">Diese Begriffe sollten Sie wiederholen</h3><div class="table-wrap"><table class="data"><tbody>
        ${wrong.map((t) => `<tr><td><strong>${esc(t.abbr)}</strong></td><td>${esc(t.long)}</td><td class="muted">${esc(t.info)}</td></tr>`).join('')}</tbody></table></div>` : '<p>Alles richtig – sehr gut!</p>'}
      <div class="row-actions">${wrong.length ? `<button class="btn primary" data-qa="again-wrong">Falsche Begriffe wiederholen (${wrong.length})</button>` : ''}
        <button class="btn" data-qa="again">Neue Runde, gleiche Einstellungen</button><a class="btn" href="#/quiz">Einstellungen ändern</a></div></section>`;
  }

  // ------------------------------------------------------------ Ereignisse
  function onClick(e) {
    if (!(location.hash || '').startsWith('#/quiz')) return;
    const el = e.target.closest('[data-qa]');
    if (!el) return;
    const a = el.dataset.qa;
    const s = settings();
    if (a === 'start') {
      s.mode = el.dataset.mode; api.save();
      const p = pool(s);
      startSession(pickItems(p, s.n || p.length), s.mode);
    } else if (a === 'opt' && session && session.q && !session.q.answered) {
      const i = Number(el.dataset.i);
      answer(i === session.q.correct, i); rerender();
    } else if (a === 'reveal') {
      session.q.revealed = true; rerender();
    } else if (a === 'card' && !session.q.answered) {
      answer(el.dataset.ok === '1', null); rerender();
    } else if (a === 'next') {
      next(); rerender();
    } else if (a === 'again') {
      const p = pool(s);
      startSession(pickItems(p, s.n || p.length), session.mode); rerender();
    } else if (a === 'again-wrong') {
      startSession(shuffle(session.results.filter((r) => !r.ok).map((r) => r.id)), session.mode); rerender();
    } else if (a === 'reset') {
      if (el.dataset.confirm) {
        api.get().quiz = {}; api.save(); rerender();
      } else {
        el.dataset.confirm = '1'; el.textContent = 'Wirklich den gesamten Quiz-Fortschritt löschen?'; el.classList.add('danger');
      }
    }
  }

  function onChange(e) {
    if (!(location.hash || '').startsWith('#/quiz')) return;
    const el = e.target;
    const s = settings();
    if (el.dataset.qa === 'cat') {
      s.cats = Array.from(document.querySelectorAll('[data-qa=cat]:checked')).map((x) => x.value);
    } else if (el.dataset.qa === 'focus') s.focus = el.value;
    else if (el.dataset.qa === 'n') s.n = Number(el.value);
    else return;
    api.save(); rerender();
  }

  function onSubmit(e) {
    if (e.target.dataset.qa !== 'typeform') return;
    e.preventDefault();
    if (!session || !session.q || session.q.answered) return;
    const v = e.target.querySelector('[data-qa=typed]').value;
    if (!v.trim()) return;
    answer(checkTyped(session.q.t, v), v); rerender();
  }

  function onKey(e) {
    if (location.hash !== '#/quiz/play' || !session || !session.q) return;
    const q = session.q;
    const typing = e.target.tagName === 'INPUT';
    if (q.answered && e.key === 'Enter') { e.preventDefault(); next(); rerender(); return; }
    if (typing) return;
    if ((session.mode === 'mc' || session.mode === 'rev') && !q.answered && /^[1-4]$/.test(e.key)) {
      const i = Number(e.key) - 1; answer(i === q.correct, i); rerender();
    } else if (session.mode === 'cards') {
      if (!q.revealed && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); q.revealed = true; rerender(); }
      else if (q.revealed && !q.answered && (e.key === '1' || e.key === '2')) { answer(e.key === '2', null); rerender(); }
    }
  }

  let appEl = null;
  function rerender() { render(appEl, location.hash, api); }

  function render(app, hash, a) {
    appEl = app; api = a;
    if (!bound) {
      app.addEventListener('click', onClick);
      app.addEventListener('change', onChange);
      app.addEventListener('submit', onSubmit);
      document.addEventListener('keydown', onKey);
      bound = true;
    }
    if (hash === '#/quiz/list') renderList(app);
    else if (hash === '#/quiz/play') renderPlay(app);
    else renderHome(app);
  }

  /** Für den Selbsttest */
  function selfcheck() {
    const errs = [];
    const ids = new Set();
    terms().forEach((t) => {
      if (ids.has(t.id)) errs.push('Doppelte Abkürzung: ' + t.id);
      ids.add(t.id);
      if (!AP1.quizCats[t.cat]) errs.push('Unbekannte Kategorie bei ' + t.id);
      if (!t.long || !t.info) errs.push('Langform/Erklärung fehlt bei ' + t.id);
      if (!checkTyped(t, t.abbr) || !checkTyped(t, t.abbr.toLowerCase())) errs.push('Eingabeprüfung fehlerhaft bei ' + t.id);
      if (distractors(t, 'long', 3).length < 3 || distractors(t, 'abbr', 3).length < 3) errs.push('Zu wenige Ablenker bei ' + t.id);
      if (abbrRe(t).test(mask(t.info, t))) errs.push('Abkürzung nicht maskiert bei ' + t.id);
    });
    return { count: terms().length, errs };
  }

  AP1.quiz = { render, selfcheck };
})();
