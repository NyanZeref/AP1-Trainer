/* Oberfläche: Übersicht, Bearbeitung (Klausur-/Übungsmodus), Auswertung. */
(function () {
  'use strict';
  const { esc, fmt, fmtDateTime, randomSeed } = AP1.util;
  const S = AP1.scoring;
  const pts = (n) => Number(n).toLocaleString('de-DE', { maximumFractionDigits: 2 });

  const app = document.getElementById('app');
  let data = AP1.storage.load();
  const instances = new Map();
  let timerHandle = null;
  let flash = '';

  // ------------------------------------------------------------ Daten
  function save() { AP1.storage.save(data); }

  function getInstance(att) {
    if (!instances.has(att.id)) {
      const set = AP1.getSet(att.setId);
      if (!set) return null;
      const inst = AP1.generate(set, att.seed, att);
      instances.set(att.id, att.only ? filterInstance(inst, att.only) : inst);
    }
    return instances.get(att.id);
  }

  /**
   * Fehler-Wiederholung: nur die angegebenen Teilaufgaben ('t1.aa', …) behalten.
   * Vorherige Teilaufgaben derselben Aufgabe bleiben als reiner „Zusammenhang“ erhalten
   * (ohne Antwortfelder), weil spätere Teilaufgaben oft auf deren Angaben aufbauen.
   */
  function filterInstance(inst, only) {
    const want = new Set(only);
    const tasks = inst.tasks.map((t, ti) => {
      const idx = t.parts.map((p, i) => (want.has(t.id + '.' + p.id) ? i : -1)).filter((i) => i >= 0);
      if (!idx.length) return null;
      const last = Math.max(...idx);
      const parts = t.parts.slice(0, last + 1)
        .map((p, i) => (idx.includes(i) ? p : Object.assign({}, p, { contextOnly: true, fields: [], points: 0, explanation: '' })));
      return Object.assign({}, t, { parts, num: ti + 1, points: parts.reduce((s, p) => s + p.points, 0) });
    }).filter(Boolean);
    return Object.assign({}, inst, { tasks, maxPoints: tasks.reduce((s, t) => s + t.points, 0), durationMin: null });
  }

  /** Wiederholungen (nur Teil einer Prüfung) zählen nicht für Bestwerte, Verlauf und Lernplan. */
  const isReview = (a) => !!(a && a.only);

  function newAttempt(setId, mode, extra) {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const set = AP1.getSet(setId);
    if (mode === 'exam' && set && set.durationMin && extraPct() && !(extra && extra.only)) extra = Object.assign({ extraTime: extraPct() }, extra);
    data.attempts[id] = Object.assign({
      id, setId, mode, seed: randomSeed(), startedAt: Date.now(), finishedAt: null,
      answers: {}, self: {}, checked: {}, ui: { task: 0 },
    }, extra || {});
    save();
    location.hash = '#/a/' + id;
  }

  /** Teilaufgaben mit Punktabzug (ohne noch nicht selbst bewertete Freitexte). */
  function wrongParts(att, inst) {
    const keys = [];
    let pending = 0;
    inst.tasks.forEach((t) => t.parts.forEach((p) => {
      if (p.contextOnly) return;
      const r = partResult(att, t, p);
      if (r.pending) { pending++; return; }
      if (r.score < r.max) keys.push(t.id + '.' + p.id);
    }));
    return { keys, pending };
  }

  /** Neuester angefangene, noch fortsetzbare Durchgang zu Aufgabensatz und Modus (abgelaufene Klausuren zählen nicht). */
  function resumable(setId, mode) {
    return Object.values(data.attempts)
      .filter((a) => a.setId === setId && a.mode === mode && !a.finishedAt && !isReview(a))
      .filter((a) => { const inst = getInstance(a); const dl = inst && deadline(a, inst); return inst && (!dl || Date.now() < dl); })
      .sort((a, b) => b.startedAt - a.startedAt)[0] || null;
  }

  /** Startet einen Durchgang – oder fragt nach, ob ein angefangener fortgesetzt werden soll. */
  function startOrResume(setId, mode, random) {
    const old = resumable(setId, mode);
    if (!old) { newAttempt(setId, mode); return; }
    const set = AP1.getSet(setId);
    const inst = getInstance(old);
    let done = 0, total = 0;
    inst.tasks.forEach((t) => { const p = progress(old, t); done += p.done; total += p.total; });
    const dl = deadline(old, inst);
    const rest = dl ? Math.max(0, Math.floor((dl - Date.now()) / 60000)) : null;
    const modeName = mode === 'exam' ? (set.kind === 'exam' ? 'Klausur' : 'Test') : 'Übung';
    showDialog({
      title: `${modeName} fortsetzen?`,
      body: `<p>${random ? `Zufällig ausgewählt wurde <strong>${esc(set.title)}</strong>. ` : ''}Sie haben ${random ? 'diese' : `<strong>${esc(set.title)}</strong>`} im ${mode === 'exam' ? (set.kind === 'exam' ? 'Klausurmodus' : 'Testmodus') : 'Übungsmodus'} bereits angefangen und können dort weitermachen.</p>
        <ul class="dlg-facts">
          <li>Begonnen: ${fmtDateTime(old.startedAt)}</li>
          <li>Ausgefüllt: ${done} von ${total} Antwortfeldern</li>
          ${rest !== null ? `<li>Verbleibende Zeit: <strong>${rest} Minuten</strong> – die Zeit läuft seit dem Start weiter.</li>` : ''}
        </ul>`,
      buttons: [
        { label: 'Weitermachen', primary: true, run: () => { location.hash = '#/a/' + old.id; } },
        { label: 'Neu beginnen', sub: 'angefangener Durchgang wird verworfen', run: () => { delete data.attempts[old.id]; instances.delete(old.id); save(); newAttempt(setId, mode); } },
        { label: 'Abbrechen', ghost: true, run: () => {} },
      ],
    });
  }

  /** Einfacher modaler Dialog (ohne Browser-confirm). Esc oder Klick auf den Hintergrund schließt. */
  function showDialog({ title, body, buttons }) {
    const prev = document.activeElement;
    const wrap = document.createElement('div');
    wrap.className = 'dlg-backdrop';
    wrap.innerHTML = `<div class="dlg" role="dialog" aria-modal="true" aria-labelledby="dlg-title">
      <h2 id="dlg-title">${title}</h2>${body}
      <div class="dlg-actions">${buttons.map((b, i) => `<button class="btn ${b.primary ? 'primary' : ''} ${b.ghost ? 'ghost' : ''}" data-i="${i}">${b.label}${b.sub ? `<small>${b.sub}</small>` : ''}</button>`).join('')}</div>
    </div>`;
    const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); if (prev && prev.focus) prev.focus(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) { close(); return; }
      const btn = e.target.closest('button[data-i]');
      if (!btn) return;
      const b = buttons[Number(btn.dataset.i)];
      if (!b.keep) close();
      b.run(wrap);
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(wrap);
    (wrap.querySelector('button.primary') || wrap.querySelector('button')).focus();
    return { wrap, close };
  }

  /** Deutlicher Hinweis, dass es sich um einen Prüfungsmix handelt. */
  function mixNote(inst) {
    if (!inst.mix) return '';
    const from = (t) => ((AP1.getSet(t.src) || {}).title || '').replace(/^AP1 – /, '');
    const items = inst.tasks.map((t) => `<li>${esc(t.title.split(' – ')[0])}: aus <strong>${esc(from(t))}</strong></li>`).join('');
    return `<div class="mixnote"><strong>🔀 Prüfungsmix</strong> – diese Prüfung ist aus Aufgaben verschiedener Prüfungsvarianten zusammengestellt. Jede Aufgabe hat deshalb ihre eigene Ausgangssituation (steht direkt über der Aufgabe).<ul>${items}</ul></div>`;
  }

  // ------------------------------------------------------------ Gruppen-Links (gleiche Variante für alle)
  const variantCode = (seed) => (seed >>> 0).toString(36).toUpperCase();
  function groupUrl(setId, seed, mode) {
    return location.href.split('#')[0] + `#/g/${encodeURIComponent(setId)}/${(seed >>> 0).toString(36)}${mode ? '/' + mode : ''}`;
  }

  /** Link-Feld mit Kopieren-Knopf (Clipboard-API, sonst markieren und kopieren). */
  function linkBox(url) {
    return `<div class="linkbox"><input type="text" readonly value="${esc(url)}" aria-label="Link" onfocus="this.select()">
      <button class="btn small primary" type="button" data-copy>Kopieren</button></div>`;
  }
  function bindCopy(root) {
    root.querySelectorAll('[data-copy]').forEach((b) => {
      b.addEventListener('click', async (e) => {
        e.stopPropagation();
        const inp = b.parentElement.querySelector('input');
        let ok = false;
        try { await navigator.clipboard.writeText(inp.value); ok = true; } catch (err) {
          inp.select(); try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
        }
        if (!ok) { inp.focus(); inp.select(); }
        b.textContent = ok ? '✓ Kopiert' : 'Strg + C';
        b.title = ok ? '' : 'Der Link ist markiert – mit Strg + C (Mac: ⌘ + C) kopieren';
        setTimeout(() => { b.textContent = 'Kopieren'; }, 2500);
      });
    });
  }

  function groupDialog(preset) {
    const opts = (kind) => AP1.sets.filter((s) => (kind === 'exam' ? s.kind === 'exam' : s.kind !== 'exam'))
      .map((s) => `<option value="${esc(s.id)}" ${preset === s.id ? 'selected' : ''}>${esc(s.title)}</option>`).join('');
    const d = showDialog({
      title: '👥 Gemeinsame Prüfung für eine Gruppe',
      body: `<p class="small">Alle, die den Link öffnen, bekommen <strong>dieselbe Variante</strong> – gleiche Ausgangssituation, gleiche Zahlen. So können Sie die Aufgaben anschließend gemeinsam besprechen. Ergebnisse werden dabei nicht übertragen; jede Person sieht nur ihre eigenen.</p>
        <label class="dlg-field">Prüfung oder Training
          <select data-g="set"><optgroup label="Prüfungen">${opts('exam')}</optgroup><optgroup label="Themen-Trainings">${opts('training')}</optgroup></select></label>
        <fieldset class="dlg-field"><legend>Modus</legend>
          <label><input type="radio" name="gmode" value="" checked> Teilnehmende wählen selbst</label>
          <label><input type="radio" name="gmode" value="exam"> Nur Klausur bzw. Test (mit Zeitlimit)</label>
          <label><input type="radio" name="gmode" value="practice"> Nur Üben (Lösung nach jeder Teilaufgabe)</label></fieldset>
        <div data-g="out"></div>`,
      buttons: [
        { label: 'Link erzeugen', primary: true, keep: true, run: (w) => {
          const setId = w.querySelector('[data-g=set]').value;
          const mode = (w.querySelector('input[name=gmode]:checked') || {}).value || '';
          const seed = randomSeed();
          const url = groupUrl(setId, seed, mode);
          w.querySelector('[data-g=out]').innerHTML = `<p class="small"><strong>Variante ${variantCode(seed)}</strong> – diesen Link an die Gruppe weitergeben (z. B. per Teams oder E-Mail):</p>${linkBox(url)}
            <p class="muted small">„Neue Variante erzeugen“ erstellt einen anderen Link mit anderen Zahlen.</p>`;
          w.querySelector('.dlg-actions button.primary').firstChild.textContent = 'Neue Variante erzeugen';
          bindCopy(w);
        } },
        { label: 'Schließen', ghost: true, run: () => {} },
      ],
    });
    return d;
  }

  function shareDialog(att) {
    const set = AP1.getSet(att.setId);
    const d = showDialog({
      title: '🔗 Diese Variante teilen',
      body: `<p class="small">Mit diesem Link erhalten andere genau dieselbe Variante <strong>${variantCode(att.seed)}</strong> von <strong>${esc(set.title)}</strong> – z. B. um die Aufgaben gemeinsam zu besprechen. Ihre Antworten und Ihr Ergebnis werden nicht geteilt.</p>
        ${linkBox(groupUrl(att.setId, att.seed, ''))}`,
      buttons: [{ label: 'Schließen', ghost: true, run: () => {} }],
    });
    bindCopy(d.wrap);
  }

  /** Startseite eines Gruppen-Links. */
  function renderGroup(setId, seed, mode) {
    const set = AP1.getSet(setId);
    if (!set || !(seed >= 0)) {
      app.innerHTML = `${AP1.nav('')}<div class="notice warn"><strong>Dieser Link ist ungültig oder veraltet.</strong> Die angegebene Prüfung gibt es nicht (mehr). Bitten Sie um einen neuen Link.</div><p><a class="btn" href="#/">← Zur Übersicht</a></p>`;
      return;
    }
    document.title = `Gruppe: ${set.title} – AP1-Trainer`;
    const code = variantCode(seed);
    const mine = Object.values(data.attempts).filter((a) => a.setId === setId && a.seed === seed && !isReview(a))
      .sort((a, b) => b.startedAt - a.startedAt);
    const list = mine.map((a) => {
      const inst = getInstance(a);
      const r = a.finishedAt && inst ? attemptResult(a, inst) : null;
      return `<li>${a.mode === 'exam' ? (set.kind === 'exam' ? 'Klausur' : 'Test') : 'Übung'} vom ${fmtDateTime(a.startedAt)} – ${r ? `${pts(r.percent)} %${set.kind === 'exam' && a.mode === 'exam' ? ` · Note ${r.grade.note}` : ''} <a class="btn small" href="#/r/${a.id}">Auswertung</a>` : `angefangen <a class="btn small primary" href="#/a/${a.id}">Weitermachen</a>`}</li>`;
    }).join('');
    const modes = mode ? [mode] : ['exam', 'practice'];
    const btn = (m) => `<button class="btn ${m === 'exam' ? 'primary' : ''}" data-act="group-start" data-set="${esc(setId)}" data-seed="${seed}" data-mode="${m}">${m === 'exam' ? (set.kind === 'exam' ? 'Klausur starten' : 'Test starten') : 'Üben'}<small>${m === 'exam' ? (set.durationMin ? withExtra(set.durationMin, extraPct()) + ' Minuten, Auswertung am Ende' : 'Auswertung am Ende') : 'Lösung nach jeder Teilaufgabe'}</small></button>`;
    app.innerHTML = `${AP1.nav('')}
      <section class="groupcard">
        <p class="muted small">👥 Gemeinsame Prüfung</p>
        <h1>${esc(set.title)}</h1>
        <p class="groupcode">Variante <strong>${code}</strong></p>
        ${set.mix ? '<p class="mixsrc">🔀 Dies ist ein <strong>Prüfungsmix</strong>: Die vier Aufgaben stammen aus vier verschiedenen Prüfungsvarianten. Alle in der Gruppe bekommen dieselbe Zusammenstellung.</p>' : ''}
        <p>Sie haben einen Link zu einer gemeinsamen Variante erhalten: Alle in Ihrer Gruppe bekommen dieselbe Ausgangssituation und dieselben Zahlen. Ihre Antworten und Ihr Ergebnis bleiben trotzdem nur in Ihrem Browser.</p>
        ${mode ? `<p class="small">Vorgegebener Modus: <strong>${mode === 'exam' ? (set.kind === 'exam' ? 'Klausur' : 'Test') : 'Üben'}</strong></p>` : ''}
        ${mine.length ? `<h2>Ihre Durchgänge mit dieser Variante</h2><ul class="grouplist">${list}</ul>` : ''}
        <div class="card-actions">${modes.map(btn).join('')}</div>
      </section>`;
  }

  const key = (t, p, fd) => t.id + '.' + p.id + '.' + fd.id;
  const pkey = (t, p) => t.id + '.' + p.id;

  function fieldResult(att, t, p, fd) {
    const k = key(t, p, fd);
    return S.scoreField(fd, att.answers[k], att.self[k]);
  }

  function partResult(att, t, p) {
    let score = 0, max = 0, pending = 0;
    p.fields.forEach((fd) => {
      const r = fieldResult(att, t, p, fd);
      score += r.score; max += r.max;
      if (r.state === 'pending') pending++;
    });
    return { score, max, pending };
  }

  function attemptResult(att, inst) {
    let score = 0, pending = 0;
    const tasks = inst.tasks.map((t) => {
      let ts = 0, tp = 0;
      t.parts.forEach((p) => { const r = partResult(att, t, p); ts += r.score; tp += r.pending; });
      score += ts; pending += tp;
      return { id: t.id, title: t.title, score: ts, max: t.points, pending: tp };
    });
    const percent = inst.maxPoints ? (score / inst.maxPoints) * 100 : 0;
    return { score, max: inst.maxPoints, percent, pending, tasks, grade: S.grade(percent) };
  }

  function progress(att, t) {
    let done = 0, total = 0;
    t.parts.forEach((p) => p.fields.forEach((fd) => { total++; if (!S.isEmpty(fd, att.answers[key(t, p, fd)])) done++; }));
    return { done, total };
  }

  // ------------------------------------------------------------ Zeiterfassung je Aufgabe (Klausur mit Zeitlimit)
  // Gezählt wird nur, solange die Seite sichtbar ist. Gespeichert in att.time = { aufgabenId: Millisekunden }.
  const tracker = { att: null, taskId: null, since: 0 };
  function trackPause() {
    if (!tracker.since) return false;
    const dt = Date.now() - tracker.since;
    tracker.since = 0;
    if (dt <= 0 || dt > 4 * 3600000) return false;
    const a = tracker.att;
    a.time = a.time || {};
    a.time[tracker.taskId] = (a.time[tracker.taskId] || 0) + dt;
    return true;
  }
  function trackResume() {
    if (tracker.att && !tracker.att.finishedAt && !document.hidden) tracker.since = Date.now();
  }
  function trackSet(att, taskId) {
    const changed = trackPause();
    tracker.att = att; tracker.taskId = taskId;
    trackResume();
    if (changed) save();
  }
  function trackEnd() {
    const changed = trackPause();
    tracker.att = null; tracker.taskId = null;
    return changed;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (trackPause()) save(); } else trackResume();
  });
  // Beim Verlassen/Neuladen nur die Zeit in den gespeicherten Stand übernehmen (alles andere ist bereits gespeichert)
  window.addEventListener('pagehide', () => {
    if (!trackPause()) return;
    const d = AP1.storage.load();
    const a = d.attempts && d.attempts[tracker.att.id];
    if (a && !a.finishedAt) { a.time = tracker.att.time; AP1.storage.save(d); }
  });

  // ------------------------------------------------------------ Nachteilsausgleich (Zeitverlängerung)
  // Einstellung in data.settings.extraTime (Prozent). Jeder Klausur-Durchgang speichert beim Start
  // seinen eigenen Wert in att.extraTime – spätere Änderungen betreffen laufende Klausuren nicht.
  const EXTRA_OPTS = [0, 10, 20, 25, 30, 40, 50];
  const extraPct = () => { const v = Number((data.settings || {}).extraTime); return EXTRA_OPTS.includes(v) ? v : 0; };
  const withExtra = (min, pct) => Math.ceil(min * (100 + (pct || 0)) / 100);
  /** Bearbeitungszeit eines Durchgangs in Minuten (inkl. Zeitverlängerung) oder null. */
  const examMinutes = (att, inst) => (inst.durationMin ? withExtra(inst.durationMin, att.extraTime) : null);
  const extraBadge = (att) => (att.extraTime ? ` <span class="badge" title="Nachteilsausgleich: ${att.extraTime} % mehr Bearbeitungszeit">⏱ +${att.extraTime} %</span>` : '');

  let extraNote = ''; // Bestätigung direkt unter der Auswahl (einmalig)
  function extraSettingHtml() {
    const p = extraPct();
    const note = extraNote; extraNote = '';
    return `<section class="settingcard">
      <h3>⏱ Nachteilsausgleich</h3>
      <label class="small muted" for="extratime">Zeitverlängerung für Klausuren</label>
      <select id="extratime" data-act="extratime">${EXTRA_OPTS.map((v) => `<option value="${v}"${v === p ? ' selected' : ''}>${v ? `+${v} % (${withExtra(90, v)} statt 90 Minuten)` : 'keine Verlängerung'}</option>`).join('')}</select>
      ${note ? `<p class="okline small" role="status">✓ ${note}</p>` : ''}
      <p class="small muted">Wurde Ihnen für die Abschlussprüfung eine Zeitverlängerung genehmigt, stellen Sie hier dieselbe Verlängerung ein. Sie gilt für alle ab jetzt gestarteten Klausuren; laufende behalten ihre Zeit. Die Angabe bleibt nur in diesem Browser.</p>
    </section>`;
  }

  /** Bereich „Einstellungen & Daten“ am Ende von „Fortschritt & Einstellungen“. */
  function settingsHtml(hasData) {
    const s = data.settings || {};
    let plan;
    if (s.examDate) {
      const [y, m, d] = s.examDate.split('-').map(Number);
      const txt = new Date(y, m - 1, d).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      const days = daysLeft(s.examDate);
      plan = `<p>Ihre AP1: <strong>${txt}</strong>${days >= 0 ? ` – noch ${days} ${days === 1 ? 'Tag' : 'Tage'}` : ''}.</p><p class="small muted">Countdown und Lernplan stehen auf der Startseite.</p>
        <p><button class="btn small" data-act="plan-show">Datum ändern</button></p>`;
    } else {
      plan = `<p>${planHidden() ? 'Countdown und Lernplan sind ausgeblendet.' : 'Noch kein Prüfungstermin eingetragen.'}</p><p class="small muted">Mit Termin zeigt die Startseite die verbleibenden Tage und jeden Tag einen passenden Lernplan.</p>
        <p><button class="btn small" data-act="plan-show">Prüfungstermin eintragen</button></p>`;
    }
    const cur = AP1.display.read();
    const touch = AP1.calc.isTouch();
    return `<h2>Einstellungen & Daten</h2>
      <div class="settings-grid">
        ${extraSettingHtml()}
        <section class="settingcard"><h3>📅 Prüfungstermin</h3>${plan}</section>
        <section class="settingcard"><h3>Aa Anzeige</h3>
          <p>Aktuell: <strong>${THEME_LABELS[cur.theme][0]}</strong> · Schrift <strong>${SIZE_LABELS[cur.size]}</strong>${touch ? ` · Taschenrechner <strong>${calcOn() ? 'an' : 'aus'}</strong>` : ''}</p>
          <p class="small muted">Farbschema, Schriftgröße${touch ? ' und Taschenrechner' : ''} ändern Sie jederzeit über den Knopf „Aa“ oben rechts – auch während einer Prüfung.</p>
          <p><button class="btn small" data-display>Anzeige einstellen</button></p></section>
        <section class="settingcard"><h3>💾 Datensicherung</h3>
          <p class="small muted">Ihr Fortschritt liegt nur in diesem Browser. Wenn Sie die Browserdaten löschen oder das Gerät wechseln, ist er weg – sichern Sie ihn deshalb ab und zu als Datei.</p>
          <div class="row-actions">
            <button class="btn small" data-act="export" ${hasData ? '' : 'disabled'}>Fortschritt exportieren</button>
            <label class="btn small">Fortschritt importieren<input type="file" accept="application/json,.json" data-act="import" hidden></label>
          </div></section>
        ${appSectionHtml()}
      </div>`;
  }

  function deadline(att, inst) {
    if (att.mode !== 'exam' || !inst.durationMin) return null;
    return att.startedAt + examMinutes(att, inst) * 60000;
  }

  function finish(att) {
    if (tracker.att === att) trackEnd();
    if (!att.finishedAt) { att.finishedAt = Date.now(); save(); }
    location.hash = '#/r/' + att.id;
  }

  // ------------------------------------------------------------ Routing
  function route() {
    clearInterval(timerHandle);
    AP1.calc.close();
    document.body.classList.remove('has-calcfab');
    if (trackEnd()) save();
    const h = location.hash || '#/';
    if (h === '#/info') { renderInfo(); window.scrollTo(0, 0); return; }
    const g = h.match(/^#\/g\/([^/]+)\/([0-9a-z]{1,7})(?:\/(exam|practice))?$/i);
    if (g) { renderGroup(decodeURIComponent(g[1]), parseInt(g[2], 36), g[3] || ''); window.scrollTo(0, 0); return; }
    if (h.startsWith('#/quiz')) {
      AP1.quiz.render(app, h, { get: () => data, save });
      window.scrollTo(0, 0);
      return;
    }
    const m = h.match(/^#\/(a|r)\/([\w-]+)/);
    if (m) {
      const att = data.attempts[m[2]];
      if (!att || !getInstance(att)) { location.hash = '#/verlauf'; return; }
      if (m[1] === 'a' && !att.finishedAt) renderAttempt(att);
      else renderResult(att);
    } else {
      renderHome();
    }
    window.scrollTo(0, 0);
  }

  // ------------------------------------------------------------ Übersicht
  const TABS = [
    ['#/', 'Prüfungssimulation'],
    ['#/training', 'Themen-Training'],
    ['#/quiz', 'Begriffs-Quiz'],
    ['#/verlauf', 'Fortschritt & Einstellungen'],
  ];

  // Logo: Katze auf dem Monitor (gleiche Grafik wie icons/icon.svg)
  const LOGO_SVG = '<svg class="brand-logo" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><rect width="100" height="100" rx="22" fill="#1f5fbf"/><rect x="16" y="42" width="68" height="40" rx="5" fill="none" stroke="#fff" stroke-width="5"/><rect x="45" y="82" width="10" height="6" fill="#fff"/><rect x="34" y="88" width="32" height="4" rx="2" fill="#fff"/><path d="M27 56 L34 61.5 L27 67" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><rect x="37.5" y="65.3" width="9" height="3.4" rx="1.4" fill="#fff"/><path d="M51 21 L52 12 L57 18 Z M63 21 L62 12 L57 18 Z" fill="#fff"/><circle cx="57" cy="24" r="7.5" fill="#fff"/><path d="M49 42 C48 33 52 29 58 29 C65 29 68 34 67 42 Z" fill="#fff"/><path d="M66 41 C71 44 72 52 69 58" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/></svg>';

  /** Kopfbereich mit Reitern – wird auch vom Quiz verwendet. */
  AP1.nav = function (active) {
    return `<header class="topnav">
      <a class="brand" href="#/">${LOGO_SVG}<span>AP1-Trainer</span><span class="netbadge" title="Keine Internetverbindung – die App läuft aus dem Offline-Speicher">offline</span></a>
      <nav class="maintabs">${TABS.map(([href, label]) => `<a href="${href}" class="${href === active ? 'active' : ''}">${label}</a>`).join('')}</nav>
      ${displayBtn()}
    </header>`;
  };

  // ------------------------------------------------------------ Anzeige (Hell/Dunkel, Schriftgröße)
  const displayBtn = () => `<button type="button" class="dispbtn" data-display title="Anzeige: Hell/Dunkel und Schriftgröße" aria-label="Anzeige: Hell/Dunkel und Schriftgröße">Aa</button>`;
  const THEME_LABELS = { auto: ['Automatisch', 'wie im System eingestellt'], light: ['Hell', ''], dark: ['Dunkel', ''] };
  const SIZE_LABELS = { s: 'Klein', m: 'Normal', l: 'Groß', xl: 'Sehr groß' };

  // Taschenrechner: nur auf Touch-Geräten, nur wenn eingeschaltet, nur bei Aufgaben mit Zahlenfeldern
  const calcOn = () => AP1.calc.isTouch() && !!(data.settings && data.settings.calc);
  const hasNumbers = (t) => t.parts.some((p) => !p.contextOnly && p.fields.some((fd) => fd.type === 'number'));
  app.addEventListener('focusin', (e) => {
    if (e.target.matches && e.target.matches('input[inputmode="decimal"][data-k]')) AP1.calc.setTarget(e.target);
  });

  function displayDialog() {
    const cur = AP1.display.read();
    const radios = (name, list, label) => list.map((v) => `<label class="seg${cur[name] === v ? ' on' : ''}${name === 'size' ? ' fs-' + v : ''}">
        <input type="radio" name="disp-${name}" value="${v}"${cur[name] === v ? ' checked' : ''}>${label(v)}</label>`).join('');
    const dlg = showDialog({
      title: 'Anzeige',
      body: `<fieldset class="dlg-field"><legend>Farbschema</legend><div class="segs">${radios('theme', AP1.display.THEMES, (v) => THEME_LABELS[v][0] + (THEME_LABELS[v][1] ? `<small>${THEME_LABELS[v][1]}</small>` : ''))}</div></fieldset>
        <fieldset class="dlg-field"><legend>Schriftgröße</legend><div class="segs">${radios('size', AP1.display.SIZES, (v) => `<span class="fs-demo">Aa</span>${SIZE_LABELS[v]}`)}</div></fieldset>
        ${AP1.calc.isTouch() ? `<fieldset class="dlg-field"><legend>🧮 Taschenrechner bei Rechenaufgaben</legend><div class="segs">
          <label class="seg${calcOn() ? '' : ' on'}"><input type="radio" name="disp-calc" value="off"${calcOn() ? '' : ' checked'}>Aus</label>
          <label class="seg${calcOn() ? ' on' : ''}"><input type="radio" name="disp-calc" value="on"${calcOn() ? ' checked' : ''}>An<small>Knopf unten rechts</small></label></div></fieldset>` : ''}
        <p class="small muted">Die Einstellung gilt nur in diesem Browser. Zusätzlich können Sie ${AP1.calc.isTouch() ? 'mit zwei Fingern' : 'mit Strg + Mausrad bzw. Strg + Plus/Minus'} zoomen.</p>`,
      buttons: [{ label: 'Fertig', primary: true, run: () => {} }],
    });
    dlg.wrap.addEventListener('change', (e) => {
      const r = e.target.closest('input[type=radio]');
      if (!r) return;
      if (r.name === 'disp-calc') {
        data.settings = Object.assign({}, data.settings, { calc: r.value === 'on' });
        if (!data.settings.calc) delete data.settings.calc;
        save();
        dlg.wrap.querySelectorAll('input[name="disp-calc"]').forEach((x) => x.closest('.seg').classList.toggle('on', x.checked));
        const att = currentAttempt();
        if (att && !att.finishedAt && /^#\/a\//.test(location.hash)) renderAttempt(att);
        return;
      }
      const key = r.name === 'disp-theme' ? 'theme' : 'size';
      const pref = Object.assign(AP1.display.read(), { [key]: r.value });
      data.settings = Object.assign({}, data.settings, { display: pref });
      save();
      AP1.display.apply(pref);
      fitNav();
      dlg.wrap.querySelectorAll(`input[name="${r.name}"]`).forEach((x) => x.closest('.seg').classList.toggle('on', x.checked));
    });
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-display]')) { e.preventDefault(); displayDialog(); }
  });

  /** Kopfzeile an den Platz anpassen: zweireihig bzw. als Raster, wenn die Reiter nicht in eine Reihe passen. */
  function fitNav() {
    const nav = app.querySelector('.topnav');
    if (!nav) return;
    nav.classList.remove('nav-stack', 'nav-grid');
    const tabs = nav.querySelector('.maintabs'), brand = nav.querySelector('.brand'), aa = nav.querySelector('.dispbtn');
    if (!tabs || !brand || getComputedStyle(tabs).display === 'grid') return; // Handy: Raster per CSS
    const overflow = () => tabs.scrollWidth > tabs.clientWidth + 1;
    const wrapped = (el) => el && el.offsetTop > brand.offsetTop + brand.offsetHeight / 2;
    if (!overflow() && !wrapped(tabs) && !wrapped(aa)) return;
    nav.classList.add('nav-stack');
    if (overflow()) nav.classList.add('nav-grid');
  }
  new MutationObserver(fitNav).observe(app, { childList: true });
  window.addEventListener('resize', fitNav);

  function currentTab() {
    const h = location.hash || '#/';
    return TABS.some(([t]) => t === h) ? h : '#/';
  }

  /** Bestes abgeschlossenes Ergebnis und laufender Durchgang je Aufgabensatz. */
  function setStatus(set) {
    let best = null, running = null;
    Object.values(data.attempts).forEach((att) => {
      if (att.setId !== set.id || isReview(att)) return;
      const inst = getInstance(att);
      if (!inst) return;
      if (att.finishedAt) {
        const r = attemptResult(att, inst);
        if (!best || r.percent > best.percent) best = r;
      } else if (!running || att.startedAt > running.startedAt) running = att;
    });
    return { best, running };
  }

  /** Gruppen der Themen-Trainings. Ein neues Training ohne Eintrag landet unter „Weitere Trainings“. */
  const TRAINING_GROUPS = [
    { icon: 'netz', name: 'Netzwerk', ids: ['training-subnetting', 'training-ipv6', 'training-netzwerk', 'training-zahlensysteme'] },
    { icon: 'chip', name: 'Hardware & Rechnen', ids: ['training-hardware', 'training-peripherie', 'training-datenmengen', 'training-raid', 'training-energie', 'training-kaufmaennisch'] },
    { icon: 'code', name: 'Projekt & Software', ids: ['training-netzplan', 'training-sql', 'training-programm', 'training-software'] },
    { icon: 'schild', name: 'Sicherheit, Recht & Wirtschaft', ids: ['training-sicherheit', 'training-recht', 'training-wirtschaft'] },
  ];
  // Linien-Symbole der Trainingsgruppen (Farbe über currentColor)
  const GROUP_ICONS = {
    netz: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M12 7.5v4M12 11.5 6.8 17M12 11.5l5.2 5.5"/>',
    chip: '<rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/>',
    code: '<path d="M8 7 3 12l5 5M16 7l5 5-5 5M14 4l-4 16"/>',
    schild: '<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
  };
  const groupIcon = (k) => `<svg class="gicon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${GROUP_ICONS[k] || GROUP_ICONS.plus}</svg>`;

  function trainingGroups() {
    const all = AP1.sets.filter((s) => s.kind !== 'exam');
    const groups = TRAINING_GROUPS.map((g) => ({ icon: g.icon, name: g.name, sets: g.ids.map((id) => all.find((s) => s.id === id)).filter(Boolean) }));
    const known = new Set(TRAINING_GROUPS.flatMap((g) => g.ids));
    const rest = all.filter((s) => !known.has(s.id));
    if (rest.length) groups.push({ icon: 'plus', name: 'Weitere Trainings', sets: rest });
    return groups.filter((g) => g.sets.length);
  }

  /** Thema eines Trainings, wenn es laut Analyse eine Schwachstelle ist. */
  function weakTopicOf(setId, stats) {
    const x = stats.find((st) => st.topic.trainings.includes(setId));
    return x && x.rated && x.percent < 50 ? x : null;
  }

  /** Willkommen beim ersten Besuch: solange noch nichts begonnen wurde und nicht ausgeblendet. */
  function welcomeHtml() {
    const s = data.settings || {};
    if (s.welcomeHidden || Object.keys(data.attempts || {}).length) return '';
    const dateDone = !!s.examDate;
    const step = (n, done, title, text) => `<li class="${done ? 'done' : ''}"><span class="welcome-no" aria-hidden="true">${done ? '✓' : n}</span><div><strong>${title}</strong><span>${text}</span></div></li>`;
    return `<section class="welcome" aria-labelledby="welcome-title">
      <div class="welcome-head">
        <h1 id="welcome-title">Willkommen beim AP1-Trainer</h1>
        <button class="welcome-x" data-act="welcome-hide" aria-label="Willkommen ausblenden" title="Ausblenden">✕</button>
      </div>
      <p>Kostenlose Vorbereitung auf Teil 1 der Abschlussprüfung in den IT-Berufen – ohne Anmeldung, Ihr Fortschritt bleibt in diesem Browser.</p>
      <ol class="welcome-steps">
        ${step(1, dateDone, 'Prüfungstermin eintragen', dateDone ? 'Erledigt – Countdown und Lernplan stehen unten.' : 'Direkt hier darunter. Dann gibt es einen Countdown und jeden Tag einen Lernplan.')}
        ${step(2, false, 'Prüfung oder Training wählen', 'Eine <a href="#prueflist">Prüfungssimulation</a> unter Echtbedingungen oder gezielt ein <a href="#/training">Themen-Training</a>.')}
        ${step(3, false, 'Fortschritt ansehen', 'Noten, Stärken und Schwächen finden Sie unter <a href="#/verlauf">Fortschritt & Einstellungen</a>.')}
      </ol>
      <button class="btn small ghost" data-act="welcome-hide">Verstanden, ausblenden</button>
    </section>`;
  }

  /** Einleitung eines Reiters: eine Zeile, die Modi als Kacheln, darunter der Gruppenlink. */
  function introHtml(lead, modes, groupLabel) {
    return `<div class="intro">
      <p class="intro-lead">${lead}</p>
      <div class="intro-modes">${modes.map(([icon, name, points]) => `<div class="intro-mode"><strong><span aria-hidden="true">${icon}</span> ${name}</strong><ul>${points.map((x) => `<li>${x}</li>`).join('')}</ul></div>`).join('')}</div>
      <button class="btn small ghost intro-group" data-act="group-new">${groupLabel}<small>alle bekommen per Link dieselbe Variante</small></button>
    </div>`;
  }

  /** Untertitel: bei Prüfungen die vier Aufgabenthemen (aus den Aufgabentiteln), sonst die Beschreibung. */
  function setSubtitle(set) {
    if (set.kind === 'exam' && !set.mix) {
      const themes = set.tasks.map((t) => String(t.title || '').split(' – ')[1]).filter(Boolean);
      if (themes.length) return themes.join(' · ');
    }
    return set.subtitle || '';
  }

  /** Abzeichen mit dem besten Ergebnis: Note bei Prüfungen, Prozent bei Trainings. */
  function resultBadge(best, exam) {
    if (!best) return '';
    const cls = exam ? (best.grade.note <= 2 ? 'ok' : best.grade.note <= 4 ? 'partial' : 'wrong')
      : (best.percent >= 75 ? 'ok' : best.percent >= 50 ? 'partial' : 'wrong');
    return `<span class="badge ${cls}" title="Bestes Ergebnis">${cls === 'ok' ? '✓ ' : ''}${exam ? `Note ${best.grade.note} · ` : ''}${Math.round(best.percent)} %</span>`;
  }

  function setRow(set, weak) {
    const { best, running } = setStatus(set);
    const exam = set.kind === 'exam';
    const badges = [
      resultBadge(best, exam),
      running ? `<a href="#/a/${running.id}" class="badge warn">angefangen – fortsetzen</a>` : '',
      weak ? `<span class="badge wrong" title="Ihre bisherigen Ergebnisse (Prüfungen und Trainings) im Thema „${esc(weak.topic.label)}“ liegen bei ${Math.round(weak.percent)} % – dieses Training hilft dabei.">⚠ ${best ? '' : 'Empfohlen: '}Thema bei ${Math.round(weak.percent)} %</span>` : '',
    ].filter(Boolean).join(' ');
    return `<article class="setrow${set.mix ? ' setrow-mix' : ''}">
      <div class="setrow-main"><div class="setrow-head"><h3>${set.mix ? '🔀 Prüfungsmix' : esc(exam ? set.title : set.title.replace(/^Training:\s*/, ''))}</h3>${badges}</div><p class="muted small setrow-sub">${esc(setSubtitle(set))}</p></div>
      <div class="setrow-actions">
        <button class="btn primary" data-act="start" data-set="${esc(set.id)}" data-mode="exam">${exam ? 'Klausur' : 'Test'}<small>${set.durationMin ? withExtra(set.durationMin, extraPct()) + ' Min.' : 'ohne Zeitlimit'}</small></button>
        <button class="btn" data-act="start" data-set="${esc(set.id)}" data-mode="practice">Üben<small>mit Feedback</small></button>
      </div></article>`;
  }

  // ------------------------------------------------------------ Über & Datenschutz
  function storedSummary() {
    const atts = Object.values(data.attempts || {});
    const quiz = Object.keys(data.quiz || {}).length;
    const parts = [];
    parts.push(`${atts.length} ${atts.length === 1 ? 'Durchgang' : 'Durchgänge'} (Prüfungen und Trainings) mit Ihren Antworten und Bearbeitungszeiten`);
    parts.push(`Lernstand für ${quiz} ${quiz === 1 ? 'Begriff' : 'Begriffe'} im Begriffs-Quiz`);
    if (data.settings && data.settings.examDate) parts.push('Ihr Prüfungstermin');
    parts.push('Einstellungen (z. B. Quiz-Auswahl, ausgeblendete Hinweise, Hell/Dunkel und Schriftgröße, Zeitverlängerung)');
    return parts;
  }

  function renderInfo() {
    document.title = 'Über & Datenschutz – AP1-Trainer';
    app.innerHTML = `${AP1.nav('')}
      <article class="info">
        <h1>Über den AP1-Trainer & Datenschutz</h1>
        <div class="info-unofficial"><strong>Inoffizielles Lernprojekt.</strong> Der AP1-Trainer ist ein privates, kostenloses Projekt von Azubis für Azubis. Er ist <strong>kein Angebot der IHK</strong> und steht mit ihr, der ZPA oder Prüfungsausschüssen in keiner Verbindung. Alle Aufgaben sind eigene Übungsvarianten – ohne Gewähr für ihre Richtigkeit.</div>

        <h2>Was ist der AP1-Trainer?</h2>
        <p>Eine kostenlose Lernhilfe zur Vorbereitung auf Teil 1 der Abschlussprüfung in den IT-Berufen. Sie bietet Prüfungssimulationen mit Klausur- und Übungsmodus, Themen-Trainings und ein Begriffs-Quiz. Die Rechenaufgaben werden bei jedem Durchgang mit neuen Zahlen erzeugt.</p>

        <h2>Datenschutz in Kürze</h2>
        <ul class="info-checks">
          <li><strong>Keine Anmeldung:</strong> Es gibt keine Benutzerkonten. Sie müssen weder Namen noch E-Mail-Adresse angeben.</li>
          <li><strong>Keine Übertragung Ihrer Eingaben:</strong> Antworten, Ergebnisse und Lernstand werden nicht an einen Server gesendet. Die gesamte Auswertung läuft in Ihrem Browser.</li>
          <li><strong>Kein Tracking:</strong> Keine Cookies, keine Analyse- oder Statistikdienste, keine Werbung.</li>
          <li><strong>Keine fremden Inhalte:</strong> Es werden keine Schriften, Skripte oder Bilder von anderen Anbietern nachgeladen.</li>
        </ul>

        <h2>Was wird wo gespeichert?</h2>
        <p>Damit Sie Ihren Fortschritt nicht verlieren, speichert die Seite folgende Daten im <strong>lokalen Speicher Ihres Browsers</strong> (localStorage) – nur auf diesem Gerät und nur in diesem Browser:</p>
        <ul>${storedSummary().map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
        <p>Für die Offline-Nutzung legt der Browser außerdem eine Kopie der Programmdateien (HTML, CSS, JavaScript, Icons) ab. Darin sind keine persönlichen Daten enthalten.</p>
        <p>Niemand außer Ihnen – auch nicht die Betreiber der Seite – kann diese Daten einsehen. Sie verschwinden, wenn Sie die Browserdaten für diese Seite löschen. Mit <a href="#/verlauf">„Fortschritt exportieren“</a> können Sie sie als Datei sichern.</p>
        <div class="info-delete">
          <button class="btn small" data-act="wipe">Alle meine Daten in diesem Browser löschen</button>
          <span class="muted small">Löscht Durchgänge, Quiz-Fortschritt, Prüfungstermin und Einstellungen. Kann nicht rückgängig gemacht werden.</span>
        </div>

        <h2>Hosting</h2>
        <p>Die Seite wird über <strong>GitHub Pages</strong> (GitHub, Inc.) bereitgestellt. Wie bei jeder Website erhält der Server beim Aufruf technisch notwendige Verbindungsdaten wie Ihre IP-Adresse, den Zeitpunkt und die angeforderte Datei. GitHub verarbeitet diese Daten zur Bereitstellung und Absicherung des Dienstes. Näheres steht in der <a href="https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener noreferrer">Datenschutzerklärung von GitHub</a>. Nach der Installation als App bzw. nach dem ersten Besuch funktioniert die Seite auch ohne weitere Aufrufe des Servers.</p>

        <h2>Inhalte und Urheberrecht</h2>
        <p>Die Aufgaben sind <strong>eigenständig erstellte Übungsvarianten</strong>. Sie orientieren sich an Themen und Aufbau früherer Prüfungen, verwenden aber eigene Szenarien, Formulierungen, Grafiken und Zahlenwerte. Originalaufgaben oder -lösungen werden nicht wiedergegeben.</p>
        <p>Der AP1-Trainer ist ein privates Lernangebot und steht in <strong>keiner Verbindung zur IHK, zur ZPA oder zu Prüfungsausschüssen</strong>. Es handelt sich nicht um offizielle Prüfungsaufgaben.</p>

        <h2>Keine Gewähr</h2>
        <p>Die Inhalte wurden sorgfältig erstellt und automatisch geprüft. Trotzdem können Fehler vorkommen. Die Ergebnisse und Noten sind eine Orientierung und keine Prognose für die echte Prüfung. Wenn Ihnen ein Fehler auffällt, freuen wir uns über eine Meldung (siehe unten).</p>

        <h2>Fehler melden & Feedback</h2>
        <p>Unter jeder gelösten Teilaufgabe steht der Link <strong>„Fehler in dieser Teilaufgabe melden“</strong>. Er öffnet auf GitHub eine vorausgefüllte Meldung mit Aufgabe und Variante, damit sich der Fehler genau nachstellen lässt. Ihre Antworten und persönliche Daten werden dabei <strong>nicht</strong> übernommen, und es wird nichts automatisch gesendet – Sie sehen die Meldung vorher und schicken sie selbst ab.</p>
        <p>Für Meldungen ist ein kostenloses GitHub-Konto nötig; dort gelten die Datenschutzbestimmungen von GitHub. Allgemeines Feedback und Ideen sind ebenfalls willkommen: <a href="https://github.com/NyanZeref/AP1-Trainer/issues" target="_blank" rel="noopener">github.com/NyanZeref/AP1-Trainer/issues</a></p>

        <p class="muted small">Stand dieser Hinweise: 30.11.2026</p>
        <p><a class="btn" href="#/">← Zurück zur Übersicht</a></p>
      </article>`;
  }

  // ------------------------------------------------------------ App-Installation & Offline
  let installPrompt = null;
  const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const swSupported = () => 'serviceWorker' in navigator && /^https?:$/.test(location.protocol);

  function appSectionHtml() {
    let status;
    if (!swSupported()) status = '<span class="muted">Die Offline-Nutzung ist nur auf der Website verfügbar, nicht beim direkten Öffnen der Datei.</span>';
    else if (navigator.serviceWorker.controller) status = '<span class="okline">✓ Offline verfügbar – alle Prüfungen, Trainings und das Quiz funktionieren auch ohne Internet.</span>';
    else status = '<span class="muted">Wird für die Offline-Nutzung vorbereitet … (nach dem nächsten Neuladen bereit)</span>';

    let install;
    if (isStandalone()) install = '<p class="okline">✓ Sie nutzen den AP1-Trainer gerade als installierte App.</p>';
    else if (installPrompt) install = '<p><button class="btn primary" data-act="install">📲 Als App installieren</button></p>';
    else if (isIOS()) install = '<p class="small">Auf dem iPhone/iPad: In Safari unten auf <strong>Teilen</strong> <span aria-hidden="true">⬆︎</span> tippen und <strong>„Zum Home-Bildschirm“</strong> wählen.</p>';
    else install = '<p class="small">Installieren: In Chrome oder Edge oben in der Adressleiste auf das Installieren-Symbol klicken, auf dem Android-Handy im Browsermenü <strong>„App installieren“</strong> bzw. <strong>„Zum Startbildschirm hinzufügen“</strong> wählen.</p>';

    return `<section class="settingcard settingwide"><h3>📲 App & Offline-Nutzung</h3>
        <p>${status}</p>
        ${install}
        <p class="muted small">Die installierte App startet ohne Browserleiste und mit eigenem Symbol. Updates kommen automatisch, sobald Sie online sind.${isIOS() ? ' Hinweis für iPhone/iPad: Die App vom Home-Bildschirm hat einen eigenen Speicher – Fortschritt aus Safari bei Bedarf über Exportieren/Importieren übertragen.' : ''}</p>
      </section>`;
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e;
    if (location.hash === '#/verlauf') renderHome();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    flash = 'Der AP1-Trainer wurde als App installiert.';
    if (location.hash === '#/verlauf') renderHome();
  });
  const updateNet = () => document.body.classList.toggle('is-offline', !navigator.onLine);
  window.addEventListener('online', updateNet);
  window.addEventListener('offline', updateNet);
  updateNet();
  if (swSupported()) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (location.hash === '#/verlauf') renderHome(); });
  }

  // ------------------------------------------------------------ Countdown & Lernplan
  const DAY = 864e5;
  const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
  const todayKey = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  function isoToday() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function daysLeft(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return Math.round((new Date(y, m - 1, d).getTime() - startOfDay(Date.now())) / DAY);
  }

  /** Bestes Ergebnis (Prozent) je Aufgabensatz über abgeschlossene Durchgänge, optional nur ein Modus. */
  function bestPercent(setId, mode) {
    let best = null;
    Object.values(data.attempts).forEach((a) => {
      if (a.setId !== setId || !a.finishedAt || isReview(a) || (mode && a.mode !== mode)) return;
      const inst = getInstance(a);
      if (!inst) return;
      const p = attemptResult(a, inst).percent;
      if (best === null || p > best) best = p;
    });
    return best;
  }

  /** Wählt aus einer Liste stabil für den heutigen Tag (ändert sich nicht beim Neuladen). */
  const pickToday = (list, salt) => list[(todayKey() + salt) % list.length];

  // ------------------------------------------------------------ Schwächenanalyse nach Themen
  const TOPIC_RECENT = 25;   // je Thema zählen die letzten 25 Teilaufgaben (Fortschritt wird sichtbar)
  const TOPIC_MIN = 3;       // erst ab 3 Teilaufgaben gibt es eine Einschätzung
  const topicLevel = (pct) => (pct < 50 ? { cls: 'weak', label: 'Schwachstelle' } : pct < 75 ? { cls: 'mid', label: 'ausbaufähig' } : { cls: 'good', label: 'sicher' });

  const hasAnswer = (att, t, p) => p.fields.some((fd) => {
    const v = att.answers[key(t, p, fd)];
    return Array.isArray(v) ? v.length > 0 : v != null && String(v).trim() !== '';
  });

  /**
   * Ergebnis je Thema aus allen abgeschlossenen Durchgängen (Prüfungen, Trainings, Wiederholungen).
   * Im Klausurmodus zählen leere Teilaufgaben mit 0 Punkten, beim Üben werden sie übersprungen.
   * Freitext ohne Selbstbewertung zählt nicht.
   */
  function topicStats() {
    const per = {};
    Object.values(data.attempts).filter((a) => a.finishedAt).sort((a, b) => b.finishedAt - a.finishedAt).forEach((att) => {
      const inst = AP1.getSet(att.setId) && getInstance(att);
      if (!inst) return;
      inst.tasks.forEach((t) => t.parts.forEach((p) => {
        if (p.contextOnly) return;
        const topic = AP1.topics.of(att.setId, t.id, p.id);
        if (!topic) return;
        const r = partResult(att, t, p);
        if (r.pending || !r.max) return;
        if (att.mode !== 'exam' && !hasAnswer(att, t, p)) return;
        (per[topic] = per[topic] || []).push(r);
      }));
    });
    return AP1.topics.list.map((topic) => {
      const all = per[topic.id] || [];
      const recent = all.slice(0, TOPIC_RECENT);
      const score = recent.reduce((s, r) => s + r.score, 0), max = recent.reduce((s, r) => s + r.max, 0);
      return { topic, n: all.length, percent: max ? (score / max) * 100 : null, rated: all.length >= TOPIC_MIN && max > 0 };
    });
  }

  /** Schwächstes Training laut Themenanalyse (nur bei Thema unter 75 %). */
  function weakTrainingPick(stats) {
    const weak = stats.filter((x) => x.rated && x.percent < 75 && x.topic.trainings.length).sort((a, b) => a.percent - b.percent)[0];
    if (!weak) return null;
    const set = weak.topic.trainings.map((id) => AP1.getSet(id)).filter(Boolean)
      .sort((a, b) => (bestPercent(a.id) == null ? -1 : bestPercent(a.id)) - (bestPercent(b.id) == null ? -1 : bestPercent(b.id)))[0];
    return set ? { set, stat: weak } : null;
  }

  /** Knöpfe je Thema: passendes Training; bei schwachen/ausbaufähigen Themen zusätzlich Begriffs-Quiz. */
  function topicActions(topic, level) {
    const cls = level === 'weak' ? 'btn small primary' : 'btn small';
    const tr = topic.trainings.map((id) => AP1.getSet(id)).filter(Boolean).map((set) =>
      `<button class="${cls}" data-act="start" data-set="${esc(set.id)}" data-mode="practice">${topic.trainings.length > 1 ? esc(set.title.replace('Training: ', '').replace(' & Übertragung', '')) : 'Training starten'}</button>`).join('');
    const quiz = `<button class="btn small" data-act="quiz-topic" data-cats="${esc(topic.quiz.join(','))}" title="Begriffs-Quiz mit den passenden Abkürzungen starten">Begriffe üben</button>`;
    return tr + (!tr || level !== 'good' ? quiz : '');
  }

  function topicsHtml() {
    const stats = topicStats();
    const head = '<h2>Stärken & Schwächen nach Themen</h2>';
    if (!stats.some((x) => x.n)) {
      return `${head}<p class="muted">Sobald Sie eine Prüfung oder ein Training abgeschlossen haben, sehen Sie hier, welche Themen Ihnen liegen und wo Sie noch üben sollten.</p>`;
    }
    const rated = stats.filter((x) => x.rated).sort((a, b) => a.percent - b.percent);
    const few = stats.filter((x) => x.n && !x.rated);
    const none = stats.filter((x) => !x.n);
    const row = (x) => {
      const lvl = topicLevel(x.percent);
      const p = Math.round(x.percent);
      return `<div class="topic-row lvl-${lvl.cls}">
        <div class="topic-name">${esc(x.topic.label)}<small>${x.n > TOPIC_RECENT ? `letzte ${TOPIC_RECENT} von ${x.n}` : x.n} Teilaufgaben</small></div>
        <div class="topic-bar" role="img" aria-label="${p} Prozent"><span style="width:${Math.max(p, 1)}%"></span></div>
        <div class="topic-pct"><strong>${p} %</strong><small>${lvl.label}</small></div>
        <div class="topic-act">${topicActions(x.topic, lvl.cls)}</div>
      </div>`;
    };
    return `${head}
      <p class="tabintro small">Ausgewertet werden alle abgeschlossenen Prüfungen, Trainings und Wiederholungen – je Thema die letzten ${TOPIC_RECENT} Teilaufgaben, damit Fortschritte sichtbar werden. Unter 50 % gilt ein Thema als Schwachstelle, ab 75 % als sicher.</p>
      ${rated.length ? `<div class="topics">${rated.map(row).join('')}</div>` : ''}
      ${few.length ? `<p class="small muted">Noch zu wenig Aufgaben für eine Einschätzung: ${few.map((x) => `${esc(x.topic.label)} (${x.n})`).join(', ')}</p>` : ''}
      ${none.length ? `<p class="small muted">Noch nicht bearbeitet: ${none.map((x) => esc(x.topic.label)).join(', ')}</p>` : ''}`;
  }

  function planItems(days) {
    const today = startOfDay(Date.now());
    const atts = Object.values(data.attempts).filter((a) => a.finishedAt && !isReview(a));
    const exams = AP1.sets.filter((s) => s.kind === 'exam' && !s.mix);
    const trainings = AP1.sets.filter((s) => s.kind !== 'exam');
    const kindOf = (a) => (AP1.getSet(a.setId) || {}).kind;
    const examToday = atts.find((a) => a.mode === 'exam' && kindOf(a) === 'exam' && a.finishedAt >= today);
    const lastExam = Math.max(0, ...atts.filter((a) => a.mode === 'exam' && kindOf(a) === 'exam').map((a) => a.finishedAt));
    const trainingToday = atts.find((a) => kindOf(a) === 'training' && a.finishedAt >= today);
    const quizToday = Object.values(data.quiz || {}).filter((q) => q.last >= today).length;

    // Prüfung: zuerst noch nie im Klausurmodus abgeschlossene, sonst die schwächste
    const notDone = exams.filter((s) => bestPercent(s.id, 'exam') === null);
    const exam = notDone.length ? pickToday(notDone, 0)
      : exams.slice().sort((a, b) => bestPercent(a.id, 'exam') - bestPercent(b.id, 'exam'))[0];
    // Training: zuerst nie gemachte, sonst das schwächste
    // – es sei denn, die Themenanalyse zeigt eine Schwachstelle: dann das passende Training
    const weakPick = weakTrainingPick(topicStats());
    const trNotDone = trainings.filter((s) => bestPercent(s.id) === null);
    const training = weakPick ? weakPick.set : trNotDone.length ? pickToday(trNotDone, 3)
      : trainings.slice().sort((a, b) => bestPercent(a.id) - bestPercent(b.id))[0];

    const items = [];
    const examDue = days <= 14 ? true : days <= 42 ? (today - lastExam) >= 3 * DAY : (today - lastExam) >= 7 * DAY;
    if (examToday) {
      items.push({ done: true, text: `Klausur abgegeben: ${esc(AP1.getSet(examToday.setId).title)}`, action: `<a class="btn small" href="#/r/${examToday.id}">Auswertung</a>` });
    } else if (examDue) {
      const why = bestPercent(exam.id, 'exam') === null ? 'noch nicht im Klausurmodus bearbeitet' : `bisher bestes Ergebnis ${pts(bestPercent(exam.id, 'exam'))} %`;
      items.push({ done: false, text: `Eine Klausur unter Prüfungsbedingungen: <strong>${esc(exam.title)}</strong> <span class="muted small">(${why})</span>`, action: `<button class="btn small primary" data-act="start" data-set="${esc(exam.id)}" data-mode="exam">Klausur starten</button>` });
    }
    if (days > 14 || !examDue || examToday) {
      if (trainingToday) {
        items.push({ done: true, text: `Themen-Training abgeschlossen: ${esc(AP1.getSet(trainingToday.setId).title.replace('Training: ', ''))}` });
      } else {
        const why = weakPick ? `Thema „${esc(weakPick.stat.topic.label)}“ liegt bei ${Math.round(weakPick.stat.percent)} %`
          : bestPercent(training.id) === null ? 'noch nicht bearbeitet' : `bisher bestes Ergebnis ${pts(bestPercent(training.id))} %`;
        items.push({ done: false, text: `Themen-Training: <strong>${esc(training.title.replace('Training: ', ''))}</strong> <span class="muted small">(${why})</span>`, action: `<button class="btn small" data-act="start" data-set="${esc(training.id)}" data-mode="practice">Üben</button>` });
      }
    }
    const goal = days <= 14 ? 30 : 20;
    const weak = days <= 14 ? ' – vor allem schwache Begriffe' : '';
    items.push({ done: quizToday >= goal, text: `${goal} Abkürzungen im Begriffs-Quiz üben${weak} <span class="muted small">(heute: ${Math.min(quizToday, goal)} / ${goal})</span>`, action: quizToday >= goal ? '' : '<a class="btn small" href="#/quiz">Zum Quiz</a>' });
    return items;
  }

  /** Erinnerung an den Prüfungstermin ausgeblendet? ('never' = dauerhaft, Zahl = bis zu diesem Zeitpunkt) */
  function planHidden() {
    const h = data.settings && data.settings.planHidden;
    return h === 'never' || (typeof h === 'number' && Date.now() < h);
  }

  function planHtml() {
    const iso = data.settings && data.settings.examDate;
    const editing = data.settings && data.settings.editDate;
    if (!iso && !editing && planHidden()) return '';
    if (!iso || editing) {
      return `<section class="plan plan-setup">
        <div><strong>📅 Wann ist Ihre AP1?</strong><p class="muted small">Tragen Sie Ihren Prüfungstermin ein. Dann sehen Sie hier die verbleibenden Tage und jeden Tag einen passenden Lernplan.</p></div>
        <div class="plan-form"><input type="date" data-act="examdate" min="${isoToday()}" value="${iso || ''}" aria-label="Prüfungstermin">
        ${iso || editing ? '<button class="btn small ghost" data-act="plan-cancel">Abbrechen</button>' : ''}</div>
        ${iso || editing ? '' : `<div class="plan-skip"><button class="linkbtn" data-act="plan-skip">Erst einmal überspringen</button><button class="linkbtn" data-act="plan-never">Nicht mehr erinnern</button></div>`}
      </section>`;
    }
    const days = daysLeft(iso);
    const [y, m, d] = iso.split('-').map(Number);
    const dateText = new Date(y, m - 1, d).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const actions = `<button class="btn small ghost" data-act="plan-edit">Datum ändern</button><button class="btn small ghost" data-act="plan-clear">Entfernen</button>`;
    if (days < 0) {
      return `<section class="plan"><div class="plan-head"><div><strong>Ihre Prüfung am ${dateText} ist vorbei.</strong><p class="muted small">Wir hoffen, es lief gut! Tragen Sie einen neuen Termin ein, falls noch eine Prüfung ansteht.</p></div><div class="plan-actions">${actions}</div></div></section>`;
    }
    if (days === 0) {
      return `<section class="plan plan-today"><div class="plan-head"><div><strong>🍀 Heute ist Prüfungstag – viel Erfolg!</strong><p class="muted small">Nicht mehr lernen, sondern ausgeruht in die Prüfung gehen. Taschenrechner, Ausweis und Stifte nicht vergessen.</p></div><div class="plan-actions">${actions}</div></div></section>`;
    }
    const phase = days <= 14 ? 'Endspurt' : days <= 42 ? 'Prüfungstraining' : 'Grundlagen';
    const examsDone = AP1.sets.filter((s) => s.kind === 'exam' && !s.mix && bestPercent(s.id, 'exam') !== null).length;
    const examCount = AP1.sets.filter((s) => s.kind === 'exam' && !s.mix).length;
    const items = planItems(days);
    const done = items.filter((i) => i.done).length;
    return `<section class="plan">
      <div class="plan-head">
        <div class="plan-count"><strong>${days}</strong><span>${days === 1 ? 'Tag' : 'Tage'} bis zur AP1</span></div>
        <div class="plan-meta"><span class="muted small">${dateText}</span>
          <span class="small">Phase: <strong>${phase}</strong> · ${examsDone} von ${examCount} Prüfungen im Klausurmodus geschafft</span></div>
        <div class="plan-actions">${actions}</div>
      </div>
      <h3 class="plan-title">Ihr Lernplan für heute <span class="muted small">(${done} von ${items.length} erledigt)</span></h3>
      <ul class="plan-list">${items.map((i) => `<li class="${i.done ? 'done' : ''}"><span class="plan-check" aria-hidden="true">${i.done ? '✓' : ''}</span><span class="plan-text">${i.text}</span>${i.action ? `<span class="plan-act">${i.action}</span>` : ''}</li>`).join('')}</ul>
      ${done === items.length ? '<p class="plan-done">🎉 Alles für heute erledigt. Gut gemacht!</p>' : ''}
    </section>`;
  }

  // ------------------------------------------------------------ Notenverlauf
  /** Abgeschlossene Klausuren (Klausurmodus, Prüfungen) in zeitlicher Reihenfolge. */
  function examHistory() {
    return Object.values(data.attempts)
      .filter((a) => a.finishedAt && a.mode === 'exam' && !isReview(a))
      .map((a) => {
        const set = AP1.getSet(a.setId);
        const inst = set && set.kind === 'exam' ? getInstance(a) : null;
        return inst ? { att: a, set, r: attemptResult(a, inst) } : null;
      })
      .filter(Boolean)
      .sort((x, y) => x.att.finishedAt - y.att.finishedAt);
  }

  const GRADE_LINES = [[92, 'Note 1'], [81, 'Note 2'], [67, 'Note 3'], [50, 'Note 4'], [30, 'Note 5']];

  function gradeHistoryHtml() {
    const h = examHistory();
    if (!h.length) {
      return `<h2>Notenverlauf</h2><p class="muted">Hier erscheint Ihr Notenverlauf, sobald Sie die erste Prüfung im <strong>Klausurmodus</strong> abgegeben haben.</p>`;
    }
    const pcts = h.map((x) => x.r.percent);
    const avg = pcts.reduce((a, b) => a + b, 0) / pcts.length;
    const best = h.reduce((a, b) => (b.r.percent > a.r.percent ? b : a));
    const last = h[h.length - 1];
    const pending = h.some((x) => x.r.pending);
    let trend = '';
    if (h.length >= 4) {
      const k = Math.min(3, Math.floor(h.length / 2));
      const first = pcts.slice(0, k).reduce((a, b) => a + b, 0) / k;
      const recent = pcts.slice(-k).reduce((a, b) => a + b, 0) / k;
      const d = recent - first;
      trend = `<div class="stat"><span>Trend</span><strong>${d >= 0 ? '▲ +' : '▼ −'}${pts(Math.abs(Math.round(d * 10) / 10))}</strong><small>Prozentpunkte: letzte ${k} gegenüber den ersten ${k} Klausuren</small></div>`;
    }
    return `<h2>Notenverlauf</h2>
      <div class="stats">
        <div class="stat"><span>Klausuren</span><strong>${h.length}</strong><small>im Klausurmodus abgegeben</small></div>
        <div class="stat"><span>Letzte Note</span><strong>${last.r.grade.note}</strong><small>${pts(last.r.percent)} % · ${esc(last.set.title.replace('AP1 – Variante ', ''))}</small></div>
        <div class="stat"><span>Beste Note</span><strong>${best.r.grade.note}</strong><small>${pts(best.r.percent)} % · ${esc(best.set.title.replace('AP1 – Variante ', ''))}</small></div>
        <div class="stat"><span>Durchschnitt</span><strong>${pts(Math.round(avg * 10) / 10)} %</strong><small>Note ${S.grade(avg).note}</small></div>
        ${trend}
      </div>
      <div class="gchart-wrap" id="gchart">${gradeChartSvg(h)}<div class="gtip" hidden></div></div>
      <p class="muted small">Ergebnis jeder abgegebenen Klausur in Prozent der Punkte, in zeitlicher Reihenfolge. Gestrichelt: Notengrenzen des IHK-Schlüssels; ab der Linie „Note 4“ (50 %) gilt Teil 1 als ausreichend.${pending ? ' Hohle Punkte sind vorläufig – dort sind Freitext-Antworten noch nicht selbst bewertet.' : ''} Übungsdurchgänge zählen hier nicht.</p>`;
  }

  function gradeChartSvg(h) {
    const narrow = window.innerWidth < 640;
    const W = narrow ? 380 : 720, H = narrow ? 260 : 280, L = narrow ? 38 : 44, R = narrow ? 54 : 64, T = 14, B = 34;
    const iw = W - L - R, ih = H - T - B;
    const n = h.length;
    const x = (i) => L + (n === 1 ? iw / 2 : (i * iw) / (n - 1));
    const y = (p) => T + ih - (p / 100) * ih;
    const grid = [0, 25, 50, 75, 100].map((v) => `<line x1="${L}" x2="${L + iw}" y1="${y(v)}" y2="${y(v)}" class="g-grid"/><text x="${L - 8}" y="${y(v) + 4}" class="g-axis" text-anchor="end">${v} %</text>`).join('');
    const bands = GRADE_LINES.map(([v, label]) => `<line x1="${L}" x2="${L + iw}" y1="${y(v)}" y2="${y(v)}" class="g-ref${v === 50 ? ' pass' : ''}"/><text x="${L + iw + 6}" y="${y(v) + 4}" class="g-axis">${label}</text>`).join('');
    const step = Math.max(1, Math.ceil(n / (narrow ? 4 : 10)));
    const xlabels = h.map((e, i) => (i % step === 0 || i === n - 1)
      ? `<text x="${x(i)}" y="${T + ih + 20}" class="g-axis" text-anchor="middle">${new Date(e.att.finishedAt).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}</text>` : '').join('');
    const path = h.map((e, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(e.r.percent).toFixed(1)}`).join(' ');
    const dots = h.map((e, i) => `<circle cx="${x(i)}" cy="${y(e.r.percent)}" r="5" class="g-dot${e.r.pending ? ' pending' : ''}" data-i="${i}"/>`).join('');
    const last = h[n - 1];
    // Beschriftung des letzten Punkts auf die Seite legen, auf der die Linie nicht verläuft
    const below = n > 1 && h[n - 2].r.percent > last.r.percent;
    const ly = y(last.r.percent) + (below ? 22 : -12);
    const lastLabel = `<text x="${x(n - 1) - (n === 1 ? 0 : 4)}" y="${Math.min(Math.max(ly, T + 12), T + ih - 4)}" class="g-val" text-anchor="${n === 1 ? 'middle' : 'end'}">${pts(last.r.percent)} %</text>`;
    const tipData = h.map((e) => ({
      title: e.set.title.replace('AP1 – Variante ', 'AP1 '),
      date: fmtDateTime(e.att.finishedAt),
      line: `${pts(e.r.score)} / ${e.r.max} Punkte · ${pts(e.r.percent)} %`,
      grade: `Note ${e.r.grade.note} (${e.r.grade.text})${e.r.pending ? ' · vorläufig' : ''}`,
      id: e.att.id,
    }));
    return `<svg viewBox="0 0 ${W} ${H}" class="gchart" role="img" aria-label="Notenverlauf: ${n} Klausuren, zuletzt ${pts(last.r.percent)} Prozent, Note ${last.r.grade.note}" data-tips='${esc(JSON.stringify(tipData))}' data-xs='${JSON.stringify(h.map((_, i) => +x(i).toFixed(1)))}' data-ys='${JSON.stringify(h.map((e) => +y(e.r.percent).toFixed(1)))}'>
      ${grid}${bands}${xlabels}
      <line x1="${L}" x2="${L + iw}" y1="${T + ih}" y2="${T + ih}" class="g-base"/>
      <line class="g-cross" x1="0" x2="0" y1="${T}" y2="${T + ih}" visibility="hidden"/>
      ${n > 1 ? `<path d="${path}" class="g-line"/>` : ''}
      ${dots}${lastLabel}
      <rect x="${L - 10}" y="${T}" width="${iw + 20}" height="${ih}" class="g-hit"/>
    </svg>`;
  }

  /** Hover/Tipp auf dem Diagramm: nächster Durchgang zur Maus- bzw. Fingerposition. */
  function bindGradeChart() {
    const wrap = document.getElementById('gchart');
    if (!wrap) return;
    const svg = wrap.querySelector('svg');
    const tip = wrap.querySelector('.gtip');
    const xs = JSON.parse(svg.dataset.xs), ys = JSON.parse(svg.dataset.ys), tips = JSON.parse(svg.dataset.tips);
    const VW = svg.viewBox.baseVal.width, VH = svg.viewBox.baseVal.height;
    const cross = svg.querySelector('.g-cross');
    const dots = svg.querySelectorAll('.g-dot');
    let current = -1;
    const show = (clientX) => {
      const box = svg.getBoundingClientRect();
      const vx = ((clientX - box.left) / box.width) * VW;
      let i = 0;
      xs.forEach((v, k) => { if (Math.abs(v - vx) < Math.abs(xs[i] - vx)) i = k; });
      if (i === current) return;
      current = i;
      dots.forEach((d, k) => d.classList.toggle('active', k === i));
      cross.setAttribute('x1', xs[i]); cross.setAttribute('x2', xs[i]); cross.setAttribute('visibility', 'visible');
      const t = tips[i];
      tip.innerHTML = `<strong>${esc(t.title)}</strong><span>${esc(t.date)}</span><span>${esc(t.line)}</span><span>${esc(t.grade)}</span><a href="#/r/${esc(t.id)}">Auswertung ansehen →</a>`;
      tip.hidden = false;
      const px = (xs[i] / VW) * box.width, py = (ys[i] / VH) * box.height;
      const tw = tip.offsetWidth;
      tip.style.left = Math.min(Math.max(px - tw / 2, 0), box.width - tw) + 'px';
      tip.style.top = Math.max(py - tip.offsetHeight - 14, 0) + 'px';
    };
    const hide = () => { current = -1; tip.hidden = true; cross.setAttribute('visibility', 'hidden'); dots.forEach((d) => d.classList.remove('active')); };
    svg.addEventListener('pointermove', (e) => show(e.clientX));
    svg.addEventListener('pointerdown', (e) => show(e.clientX));
    wrap.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
  }

  function renderHome() {
    const tab = currentTab();
    document.title = (TABS.find(([t]) => t === tab) || TABS[0])[1] + ' – AP1-Trainer';
    const notices = `${flash ? `<div class="notice">${flash}</div>` : ''}
      ${AP1.storage.isAvailable() ? '' : '<div class="notice warn">Ihr Browser erlaubt keine lokale Speicherung (z. B. im privaten Modus). Der Fortschritt geht beim Schließen verloren.</div>'}`;
    flash = '';

    if (tab === '#/') {
      app.innerHTML = `${AP1.nav(tab)}${notices}
        ${welcomeHtml()}
        ${planHtml()}
        ${introHtml('Prüfungen nach Themen und Aufbau früherer AP1 – jeder Durchgang mit neuen Zahlenwerten.', [
          ['📝', 'Klausur', [`${withExtra(90, extraPct())} Minuten mit Timer${extraPct() ? ` (inkl. ${extraPct()} % Nachteilsausgleich)` : ''}`, 'Auswertung mit Note nach IHK-Schlüssel']],
          ['💡', 'Üben', ['ohne Zeitlimit', 'Lösung und Lösungsweg nach jeder Teilaufgabe']],
        ], '👥 Gemeinsame Prüfung für eine Gruppe erstellen')}
        <div class="setlist" id="prueflist">
          <article class="setrow setrow-random">
            <div class="setrow-main"><h3>🎲 Zufällige Prüfung</h3><p class="muted small">Eine der ${AP1.sets.filter((s) => s.kind === 'exam' && !s.mix).length} Prüfungen wird zufällig ausgewählt – bevorzugt eine, die Sie noch nicht abgeschlossen haben.</p></div>
            <div class="setrow-actions">
              <button class="btn primary" data-act="start-random" data-mode="exam">Klausur<small>${withExtra(90, extraPct())} Min.</small></button>
              <button class="btn" data-act="start-random" data-mode="practice">Üben<small>mit Feedback</small></button>
            </div></article>
          ${AP1.sets.filter((s) => s.mix).map((set) => setRow(set)).join('')}
          ${AP1.sets.filter((s) => s.kind === 'exam' && !s.mix).map((set) => setRow(set)).join('')}</div>`;
      return;
    }
    if (tab === '#/training') {
      const stats = topicStats();
      app.innerHTML = `${AP1.nav(tab)}${notices}
        ${introHtml('Gezieltes Training einzelner Prüfungsthemen – jede Runde mit neuen Aufgaben.', [
          ['📝', 'Test', ['ohne Zeitlimit', 'Auswertung am Ende']],
          ['💡', 'Üben', ['Lösung und Lösungsweg nach jeder Teilaufgabe']],
        ], '👥 Gemeinsames Training für eine Gruppe erstellen')}
        ${trainingGroups().map((g) => `<h2 class="setgroup">${groupIcon(g.icon)} ${esc(g.name)}</h2>
          <div class="setlist">${g.sets.map((set) => setRow(set, weakTopicOf(set.id, stats))).join('')}</div>`).join('')}`;
      return;
    }

    const atts = Object.values(data.attempts).sort((a, b) => b.startedAt - a.startedAt);
    const rows = atts.map((att) => {
      const set = AP1.getSet(att.setId);
      const inst = set ? getInstance(att) : null;
      let status = '', scoreCell = '–';
      if (!inst) status = '<span class="muted">Aufgabensatz nicht mehr vorhanden</span>';
      else if (att.finishedAt) {
        const r = attemptResult(att, inst);
        status = 'abgeschlossen';
        scoreCell = `${pts(r.score)} / ${r.max} (${pts(r.percent)} %)${set.kind === 'exam' ? ` · <strong>Note ${r.grade.note}</strong>` : ''}${r.pending ? ' <span class="badge warn" title="Freitext noch nicht selbst bewertet">vorläufig</span>' : ''}`;
      } else {
        const dl = deadline(att, inst);
        status = dl ? (Date.now() > dl ? 'Zeit abgelaufen' : 'läuft') : 'in Bearbeitung';
      }
      return `<tr>
        <td>${set ? esc(set.title) : esc(att.setId)}${inst && inst.mix ? `<br><span class="muted small">🔀 Mix aus ${inst.mix.map(esc).join(', ')}</span>` : ''}${att.group ? `<br><span class="muted small">👥 Variante ${variantCode(att.seed)}</span>` : ''}</td>
        <td data-label="Modus">${isReview(att) ? 'Fehler wiederholen' : att.mode === 'exam' ? 'Klausur' : 'Übung'}</td>
        <td data-label="Gestartet">${fmtDateTime(att.startedAt)}</td>
        <td data-label="Status">${status}</td>
        <td data-label="Punkte">${scoreCell}</td>
        <td class="actions">${inst ? `<a class="btn small" href="#/${att.finishedAt ? 'r' : 'a'}/${att.id}">${att.finishedAt ? 'Ansehen' : 'Fortsetzen'}</a>` : ''}
          <button class="btn small ghost" data-act="delete" data-id="${att.id}">Löschen</button></td>
      </tr>`;
    }).join('');

    const known = AP1.quizTerms.filter((t) => data.quiz && data.quiz[t.id] && data.quiz[t.id].box >= 4).length;
    app.innerHTML = `${AP1.nav(tab)}${notices}
      <section>
        <p class="tabintro">Begriffs-Quiz: <strong>${known} von ${AP1.quizTerms.length}</strong> Abkürzungen sicher gelernt.</p>
        ${gradeHistoryHtml()}
        ${topicsHtml()}
        <h2>Meine Durchgänge</h2>
        ${atts.length ? `<div class="table-wrap"><table class="data list"><thead><tr><th>Aufgabensatz</th><th>Modus</th><th>Gestartet</th><th>Status</th><th>Punkte</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="muted">Noch keine Durchgänge.</p>'}
        ${settingsHtml(atts.length || Object.keys(data.quiz || {}).length)}
      </section>`;
    bindGradeChart();
  }

  // ------------------------------------------------------------ Felder
  /** Abgleich der eigenen Freitext-Antwort mit Schlüsselbegriffen der Musterlösung (Hilfe zur Selbstbewertung). */
  function kwHtml(fd, p, answer) {
    // „Siehe Musterlösung bei Vorteil 1“ → mit der Lösung des ersten Feldes vergleichen
    const ref = /^\s*<p>\s*Siehe Musterlösung/i.test(fd.solution)
      ? (p.fields.find((x) => x.type === 'free' && !/^\s*<p>\s*Siehe Musterlösung/i.test(x.solution)) || fd) : fd;
    const a = AP1.kw.analyze(answer, ref.solution);
    if (!a.total) return '';
    const cut = (x) => (x.length > 110 ? x.slice(0, 107).replace(/\s+\S*$/, '') + ' …' : x);
    const body = a.mode === 'list'
      ? `<ul class="kw-items">${a.items.map((x) => `<li class="${x.hit ? 'hit' : 'miss'}"><span class="kw-mark" aria-hidden="true">${x.hit ? '✓' : '○'}</span><span>${esc(cut(x.text))}${x.hit ? `<small>gefunden: ${x.found.map(esc).join(', ')}</small>` : ''}</span></li>`).join('')}</ul>`
      : `<div class="kw-chips">${a.terms.map((x) => `<span class="kw ${x.hit ? 'hit' : 'miss'}">${x.hit ? '✓ ' : ''}${esc(x.text)}</span>`).join('')}</div>`;
    const what = a.mode === 'list' ? (a.total === 1 ? 'Stichpunkt' : 'Stichpunkten') : (a.total === 1 ? 'Schlüsselbegriff' : 'Schlüsselbegriffen');
    return `<div class="kwmatch">
      <div class="kw-head"><strong>🔍 Abgleich mit der Musterlösung</strong><span>${a.hits} von ${a.total} ${what} in Ihrer Antwort gefunden</span></div>
      ${body}
      <p class="small muted">Nur eine Orientierung: Erkannt werden gleiche Begriffe, keine Umschreibungen oder Synonyme. Entscheidend ist, ob Ihre Antwort inhaltlich stimmt – die Punkte vergeben Sie selbst.</p>
    </div>`;
  }

  function renderField(att, t, p, fd, checked) {
    const k = key(t, p, fd);
    const v = att.answers[k];
    const dis = checked ? 'disabled' : '';
    const id = 'f-' + k.replace(/\./g, '-');
    let input = '';
    switch (fd.type) {
      case 'number':
      case 'text':
        input = `<div class="inp"><input id="${id}" type="text" data-k="${k}" value="${esc(v)}" ${dis}
          ${fd.type === 'number' ? 'inputmode="decimal"' : ''} autocomplete="off" spellcheck="false" placeholder="${esc(fd.placeholder || '')}">
          ${fd.unit ? `<span class="unit">${esc(fd.unit)}</span>` : ''}</div>`;
        break;
      case 'select':
        input = `<select id="${id}" data-k="${k}" ${dis}><option value="">– bitte wählen –</option>
          ${fd.options.map((o, i) => `<option value="${i}" ${String(v) === String(i) ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
        break;
      case 'multi': {
        const sel = new Set((v || []).map(String));
        const right = new Set(fd.answer.map(String));
        input = `<div class="checks">${fd.options.map((o, i) => {
          let cls = '';
          if (checked) cls = right.has(String(i)) ? (sel.has(String(i)) ? 'ok' : 'missed') : sel.has(String(i)) ? 'bad' : '';
          return `<label class="${cls}"><input type="checkbox" data-k="${k}" value="${i}" ${sel.has(String(i)) ? 'checked' : ''} ${dis}> ${esc(o)}</label>`;
        }).join('')}</div>`;
        break;
      }
      case 'free':
        input = `<textarea id="${id}" data-k="${k}" rows="${fd.rows || 4}" ${dis}>${esc(v)}</textarea>`;
        break;
    }

    let fb = '';
    if (checked) {
      const r = S.scoreField(fd, v, att.self[k]);
      if (fd.type === 'free') {
        const opts = [];
        for (let x = 0; x <= fd.points; x += 0.5) opts.push(x);
        fb = `<div class="solution"><div class="sol-head">Musterlösung</div>${fd.solution}</div>
          ${S.isEmpty(fd, v) ? '<div class="fb wrong">Keine Antwort, 0 Punkte</div>' : `
          ${kwHtml(fd, p, v)}
          <label class="self">Ihre Selbstbewertung:
            <select data-self="${k}"><option value="">– Punkte wählen –</option>
            ${opts.map((x) => `<option value="${x}" ${att.self[k] != null && Number(att.self[k]) === x ? 'selected' : ''}>${fmt(x, x % 1 ? 1 : 0)} von ${fd.points}</option>`).join('')}
            </select></label>`}`;
      } else if (r.state === 'correct') {
        fb = `<div class="fb ok">✓ Richtig (${pts(r.score)} P.)</div>`;
      } else {
        const label = r.state === 'empty' ? 'Keine Antwort' : r.state === 'partial' ? `Teilweise richtig (${pts(r.score)} P.)` : '✗ Falsch';
        fb = `<div class="fb ${r.state === 'partial' ? 'partial' : 'wrong'}">${label}. Richtig: <strong>${esc(S.correctText(fd))}</strong></div>`;
      }
    }

    const labelTag = fd.type === 'multi' ? 'div' : 'label';
    const wide = fd.type === 'free' || fd.type === 'multi' || fd.wide ||
      (fd.type === 'select' && Math.max(...fd.options.map((o) => o.length)) > 26) ||
      (fd.type === 'text' && String(fd.display || '').length > 24);
    return `<div class="fld fld-${fd.type}${wide ? ' wide' : ''}">
      <${labelTag} class="fld-label" ${labelTag === 'label' ? `for="${id}"` : ''}>${esc(fd.label)} <span class="pts">${pts(fd.points)} P.</span></${labelTag}>
      ${input}${fb}</div>`;
  }

  /** Rendert die Teilaufgaben einer Aufgabe; aufeinanderfolgende Zusammenhang-Teile werden zu einem Kasten gebündelt. */
  function renderParts(att, t, forceChecked) {
    const out = [];
    let ctx = [];
    const flush = () => {
      if (!ctx.length) return;
      const labels = ctx.map((p) => p.label).filter(Boolean);
      const range = labels.length > 1 ? `${labels[0]} bis ${labels[labels.length - 1]}` : labels[0] || '';
      out.push(`<details class="part ctxpart"><summary><strong>Zusammenhang${range ? ': Teilaufgabe' + (labels.length > 1 ? 'n ' : ' ') + esc(range) : ''}</strong> – hatten Sie richtig. Aufklappen, falls die folgende Teilaufgabe darauf aufbaut.</summary>
        ${ctx.map((p) => `<div class="ctxitem"><span class="plabel">${esc(p.label)}</span><div class="prompt">${p.prompt}</div>${p.figure ? `<div class="figure">${p.figure}</div>` : ''}</div>`).join('')}
      </details>`);
      ctx = [];
    };
    t.parts.forEach((p) => { if (p.contextOnly) ctx.push(p); else { flush(); out.push(renderPart(att, t, p, forceChecked)); } });
    flush();
    return out.join('');
  }

  function renderPart(att, t, p, forceChecked) {
    const checked = forceChecked || !!att.checked[pkey(t, p)];
    const r = partResult(att, t, p);
    const scoreBadge = checked
      ? `<span class="badge ${r.score >= r.max ? 'ok' : r.score > 0 ? 'partial' : 'wrong'}">${pts(r.score)} / ${pts(r.max)} P.${r.pending ? ' · Selbstbewertung offen' : ''}</span>`
      : '';
    const flagged = isFlagged(att, t, p);
    const flagBtn = att.finishedAt
      ? (flagged ? '<span class="badge warn" title="Diese Teilaufgabe hatten Sie als unsicher markiert">⚑ markiert</span>' : '')
      : `<button class="flagbtn ${flagged ? 'on' : ''}" data-act="flag" data-t="${t.id}" data-p="${p.id}" aria-pressed="${flagged}" title="Als unsicher markieren, um später darauf zurückzukommen">⚑ ${flagged ? 'Markiert' : 'Markieren'}</button>`;
    return `<section class="part ${flagged ? 'flagged' : ''}" id="part-${t.id}-${p.id}" data-t="${t.id}" data-p="${p.id}">
      <header><span class="plabel">${esc(p.label)}</span><span class="muted">${pts(p.points)} ${p.points === 1 ? 'Punkt' : 'Punkte'}</span>${scoreBadge}<span class="flagslot">${flagBtn}</span></header>
      <div class="prompt">${p.prompt}</div>
      ${p.figure ? `<div class="figure">${p.figure}</div>` : ''}
      <div class="fields">${p.fields.map((fd) => renderField(att, t, p, fd, checked)).join('')}</div>
      ${!checked && att.mode === 'practice' ? `<div class="part-actions"><button class="btn primary" data-act="check" data-t="${t.id}" data-p="${p.id}">Antwort prüfen</button></div>` : ''}
      ${checked && p.explanation ? `<div class="explain"><div class="sol-head">Lösungsweg</div>${p.explanation}</div>` : ''}
      ${checked ? `<p class="report"><a href="${esc(reportUrl(att, t, p))}" target="_blank" rel="noopener" title="Öffnet GitHub mit einer vorausgefüllten Fehlermeldung (GitHub-Konto nötig)">⚠ Fehler in dieser Teilaufgabe melden</a></p>` : ''}
    </section>`;
  }

  /**
   * Vorausgefüllte Fehlermeldung auf GitHub. Enthält nur, was zum Nachstellen nötig ist
   * (Aufgabensatz, Aufgabe, Teilaufgabe, Variante) – keine Antworten, keine persönlichen Daten.
   */
  const ISSUES_URL = 'https://github.com/NyanZeref/AP1-Trainer/issues';
  function reportUrl(att, t, p) {
    const set = AP1.getSet(att.setId) || { title: att.setId };
    const title = `Fehler: ${set.title} – ${t.title}${p.label ? ` ${p.label}` : ''}`;
    const body = [
      '**Wo?**',
      `- Aufgabensatz: ${set.title} (\`${att.setId}\`)`,
      `- Aufgabe: ${t.title} (\`${t.id}\`)`,
      `- Teilaufgabe: ${p.label || '–'} (\`${p.id}\`)`,
      `- Variante: ${variantCode(att.seed)} (Startwert \`${att.seed}\`${att.mixOf != null ? `, Mix \`${att.mixOf}\`` : ''})`,
      `- Modus: ${modeBadge(att)}`,
      '',
      '**Was ist falsch?**',
      '<!-- z. B. „Die Musterlösung sagt 25, richtig wäre 24, weil …“ -->',
      '',
      '',
      '_Vorbereitet im AP1-Trainer. Es wurden keine Antworten und keine persönlichen Daten übernommen._',
    ].join('\n');
    return `${ISSUES_URL}/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
  }

  // ------------------------------------------------------------ Markierungen
  const isFlagged = (att, t, p) => !!(att.flags && att.flags[pkey(t, p)]);
  function toggleFlag(att, tid, pid) {
    att.flags = att.flags || {};
    const k = tid + '.' + pid;
    if (att.flags[k]) delete att.flags[k]; else att.flags[k] = true;
    save();
  }
  const partEmpty = (att, t, p) => p.fields.every((fd) => S.isEmpty(fd, att.answers[key(t, p, fd)]));
  const partIncomplete = (att, t, p) => p.fields.some((fd) => S.isEmpty(fd, att.answers[key(t, p, fd)]));
  const flagCount = (att, t) => t.parts.filter((p) => isFlagged(att, t, p)).length;
  const taskNo = (t, ti) => t.num || ti + 1;
  const partName = (t, p, ti) => `Aufgabe ${taskNo(t, ti)}${p.label ? ' ' + p.label : ''}`;

  /** Liste der markierten und unvollständigen Teilaufgaben mit Sprunglinks. */
  function reviewHtml(att, inst) {
    const flagged = [], open = [];
    inst.tasks.forEach((t, ti) => t.parts.forEach((p) => {
      const link = (extra) => `<button class="linkbtn" data-act="goto" data-i="${ti}" data-t="${t.id}" data-p="${p.id}">${esc(partName(t, p, ti))}${extra || ''}</button>`;
      if (isFlagged(att, t, p)) flagged.push(link());
      if (partIncomplete(att, t, p)) open.push(link(partEmpty(att, t, p) ? '' : ' <span class="muted small">(teilweise)</span>'));
    }));
    return `<div class="review">
      <div><strong>⚑ Markiert (${flagged.length})</strong>${flagged.length ? `<div class="review-list">${flagged.join('')}</div>` : '<p class="muted small">Keine Teilaufgaben markiert.</p>'}</div>
      <div><strong>Nicht oder nicht vollständig beantwortet (${open.length})</strong>${open.length ? `<div class="review-list">${open.join('')}</div>` : '<p class="muted small">Alles ausgefüllt.</p>'}</div>
    </div>`;
  }

  function findPart(inst, tid, pid) {
    const t = inst.tasks.find((x) => x.id === tid);
    return { t, p: t && t.parts.find((x) => x.id === pid) };
  }

  function rerenderPart(att, tid, pid, forceChecked) {
    const inst = getInstance(att);
    const { t, p } = findPart(inst, tid, pid);
    const el = document.getElementById(`part-${tid}-${pid}`);
    if (el && t && p) el.outerHTML = renderPart(att, t, p, forceChecked);
  }

  // ------------------------------------------------------------ Bearbeitung
  function backLink(att) {
    const set = AP1.getSet(att.setId);
    return set && set.kind !== 'exam' ? '#/training' : '#/';
  }

  function renderAttempt(att) {
    const inst = getInstance(att);
    const dl = deadline(att, inst);
    if (dl && Date.now() >= dl) { att.timeUp = true; finish(att); return; }
    document.title = inst.title + ' – AP1-Trainer';
    const ti = Math.min(att.ui.task || 0, inst.tasks.length - 1);
    const t = inst.tasks[ti];

    const tabs = inst.tasks.map((x, i) => {
      const pr = progress(att, x);
      const fc = flagCount(att, x);
      return `<button class="tab ${i === ti ? 'active' : ''}" data-act="tab" data-i="${i}">Aufgabe ${taskNo(x, i)}${fc ? ` <span class="tabflag" title="${fc} markiert">⚑ ${fc}</span>` : ''}<small>${pr.done}/${pr.total} · ${x.points} P.</small></button>`;
    }).join('');

    app.innerHTML = `
      <div class="bar">
        <a href="${backLink(att)}" class="back">← Übersicht</a>
        <div class="bar-title">${esc(inst.title)} <span class="badge">${modeBadge(att)}</span>${extraBadge(att)}${inst.mix ? ' <span class="badge mixbadge" title="Aufgaben aus verschiedenen Prüfungen">🔀 Mix</span>' : ''}${att.group ? ` <span class="badge" title="Gemeinsame Variante – alle in der Gruppe haben dieselben Aufgaben">👥 ${variantCode(att.seed)}</span>` : ''}</div>
        ${displayBtn()}
        ${dl ? '<div class="timer" id="timer" aria-live="off"></div>' : ''}
        <button class="btn primary" data-act="ask-finish">${att.mode === 'exam' ? 'Abgeben' : 'Beenden & auswerten'}</button>
      </div>
      <div id="confirm"></div>
      <nav class="tabs">${tabs}</nav>
      ${mixNote(inst)}
      ${inst.intro ? `<details class="scenario" ${ti === 0 ? 'open' : ''}><summary>Ausgangssituation</summary>${inst.intro}</details>` : ''}
      <h2 class="task-title">${esc(t.title)} <span class="muted">(${t.points} Punkte)</span></h2>
      ${t.intro ? `<div class="task-intro">${t.intro}</div>` : ''}
      ${renderParts(att, t, false)}
      <div class="pager">
        ${ti > 0 ? `<button class="btn" data-act="tab" data-i="${ti - 1}">← Aufgabe ${taskNo(inst.tasks[ti - 1], ti - 1)}</button>` : '<span></span>'}
        ${ti < inst.tasks.length - 1 ? `<button class="btn primary" data-act="tab" data-i="${ti + 1}">Aufgabe ${taskNo(inst.tasks[ti + 1], ti + 1)} →</button>` : `<button class="btn primary" data-act="ask-finish">${att.mode === 'exam' ? 'Abgeben' : 'Beenden & auswerten'}</button>`}
      </div>
      <p class="muted small center">Dezimalzahlen mit Komma oder Punkt eingeben, z. B. 44,53. Tausenderpunkte sind erlaubt, wenn ein Komma folgt (1.234,50). Antworten werden automatisch gespeichert.</p>`;

    if (dl && !att.finishedAt) trackSet(att, t.id); else trackEnd();
    const fab = calcOn() && !att.finishedAt && hasNumbers(t);
    document.body.classList.toggle('has-calcfab', fab);
    if (fab) app.insertAdjacentHTML('beforeend', '<button type="button" class="calcfab" data-act="calc" aria-label="Taschenrechner öffnen oder schließen" title="Taschenrechner">🧮</button>');
    else AP1.calc.close();
    if (dl) {
      const el = document.getElementById('timer');
      let n = 0;
      const tick = () => {
        if (++n % 15 === 0 && tracker.since) { trackPause(); trackResume(); save(); }
        const rem = dl - Date.now();
        if (rem <= 0) { clearInterval(timerHandle); att.timeUp = true; finish(att); return; }
        const m = Math.floor(rem / 60000), s = Math.floor((rem % 60000) / 1000);
        el.textContent = `⏱ ${m}:${String(s).padStart(2, '0')}`;
        el.classList.toggle('warn', rem < 5 * 60000);
      };
      tick();
      timerHandle = setInterval(tick, 1000);
    }
  }

  function showConfirm(att) {
    const inst = getInstance(att);
    let done = 0, total = 0;
    inst.tasks.forEach((t) => { const p = progress(att, t); done += p.done; total += p.total; });
    const box = document.getElementById('confirm');
    box.innerHTML = `<div class="notice confirm">
      <p><strong>${att.mode === 'exam' ? 'Klausur abgeben?' : 'Übung beenden?'}</strong> Sie haben ${done} von ${total} Antwortfeldern ausgefüllt. Danach können Sie die Antworten nicht mehr ändern.</p>
      ${reviewHtml(att, inst)}
      <div class="row-actions"><button class="btn primary" data-act="finish">${att.mode === 'exam' ? 'Ja, abgeben' : 'Ja, auswerten'}</button>
      <button class="btn" data-act="cancel-finish">Weiter bearbeiten</button></div></div>`;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // ------------------------------------------------------------ Auswertung
  function summaryHtml(att, inst) {
    const r = attemptResult(att, inst);
    const set = AP1.getSet(att.setId);
    const graded = set && set.kind === 'exam' && !isReview(att);
    return `<div class="score-head">
        <div class="big">${pts(r.score)}<span> / ${r.max} Punkte</span></div>
        <div class="pct">${pts(r.percent)} %</div>
        ${graded ? `<div class="grade">Note ${r.grade.note} <span>(${r.grade.text})</span></div>` : ''}
      </div>
      ${isReview(att) ? '<p class="muted small">Fehler-Wiederholung: Es wurden nur die Teilaufgaben abgefragt, bei denen vorher Punkte gefehlt haben. Deshalb gibt es hier keine Note, und das Ergebnis zählt nicht in Bestwerte und Notenverlauf.</p>' : ''}
      ${retryHtml(att, inst)}
      ${r.pending ? `<div class="notice warn">Noch <strong>${r.pending}</strong> Freitext-Antwort(en) ohne Selbstbewertung. Das Ergebnis ist vorläufig. Vergleichen Sie Ihre Antworten unten mit der Musterlösung und vergeben Sie die Punkte selbst.</div>` : ''}
      ${att.timeUp ? '<div class="notice">Die Bearbeitungszeit ist abgelaufen. Die Klausur wurde automatisch abgegeben.</div>' : ''}
      <div class="table-wrap"><table class="data"><thead><tr><th>Aufgabe</th><th>Punkte</th></tr></thead><tbody>
        ${r.tasks.map((x) => `<tr><td><a href="#task-${x.id}" data-act="jump" data-id="${x.id}">${esc(x.title)}</a></td><td>${pts(x.score)} / ${x.max}${x.pending ? ' <span class="badge warn">offen: ' + x.pending + '</span>' : ''}</td></tr>`).join('')}
      </tbody></table></div>
      ${timeHtml(att, inst, r)}
      ${flaggedSummary(att, inst)}
      ${graded ? gradeTable(r) : ''}`;
  }

  /** Zeiteinteilung: Bearbeitungszeit je Aufgabe im Vergleich zum Richtwert nach Punkten. */
  function timeHtml(att, inst, r) {
    if (att.mode !== 'exam' || !inst.durationMin || !att.time || isReview(att)) return '';
    const MIN = 60000;
    const minutes = examMinutes(att, inst);
    const total = minutes * MIN;
    const fmtMin = (ms) => (ms < 30000 && ms > 0 ? '< 1' : String(Math.round(ms / MIN)));
    const rows = inst.tasks.map((t, i) => {
      const used = att.time[t.id] || 0;
      const target = total * t.points / inst.maxPoints;
      const res = r.tasks[i];
      const pct = res.max ? res.score / res.max * 100 : 0;
      let v;
      if (used > target * 1.3 && used - target > 3 * MIN) v = { cls: 'wrong', text: 'deutlich zu lang' };
      else if (used > target * 1.1 && used - target > MIN) v = { cls: 'partial', text: 'etwas zu lang' };
      else if (used < target * 0.5 && pct < 70 && !res.pending) v = { cls: 'partial', text: 'sehr schnell', tip: 'Wenig Zeit und unter 70 % der Punkte – vielleicht zu flüchtig bearbeitet?' };
      else v = { cls: 'ok', text: 'im Rahmen' };
      return { t, i, used, target, pct, v };
    });
    const sum = rows.reduce((s, x) => s + x.used, 0);
    const elapsed = Math.min((att.finishedAt || Date.now()) - att.startedAt, total);
    const away = elapsed - sum;
    const scale = Math.max(...rows.map((x) => Math.max(x.used, x.target))) || 1;
    const worst = rows.filter((x) => x.v.cls === 'wrong').sort((a, b) => (b.used - b.target) - (a.used - a.target))[0];
    const tips = [];
    const rushed = rows.filter((x) => x.v.text.startsWith('sehr schnell')).sort((a, b) => a.pct - b.pct)[0];
    if (worst) {
      tips.push(`In der <strong>${esc(worst.t.title.split(' – ')[0])}</strong> haben Sie rund ${fmtMin(worst.used - worst.target)} Minuten länger gebraucht als vorgesehen.`
        + (rushed ? ` Diese Zeit hat vermutlich in der <strong>${esc(rushed.t.title.split(' – ')[0])}</strong> gefehlt (${fmtMin(rushed.used)} statt ${fmtMin(rushed.target)} Minuten, ${Math.round(rushed.pct)} % der Punkte).` : '')
        + ' Tipp: Bleiben Sie nicht an einer Teilaufgabe hängen – markieren (⚑) und später zurückkehren.');
    }
    if (att.timeUp) tips.push('Die Zeit hat nicht gereicht. Planen Sie am Anfang grob ein: etwa <strong>' + Math.round(total / MIN / inst.maxPoints * 25) + ' Minuten je 25 Punkte</strong>, und lassen Sie ein paar Minuten zum Kontrollieren übrig.');
    else if (!worst && rows.every((x) => x.v.cls === 'ok')) tips.push('Gute Zeiteinteilung – alle Aufgaben lagen im Rahmen.');
    return `<h3 class="grade-head">⏱ Zeiteinteilung</h3>
      <p class="small muted">Richtwert: Zeit anteilig nach Punkten (${minutes} Minuten für ${inst.maxPoints} Punkte${att.extraTime ? `, inkl. ${att.extraTime} % Nachteilsausgleich` : ''}). Der schwarze Strich markiert den Richtwert. Gezählt wird nur die Zeit, in der die Aufgabe geöffnet und die Seite sichtbar war.</p>
      <div class="timing">${rows.map((x) => `<div class="timing-row">
          <div class="timing-name">${esc(x.t.title.split(' – ')[0])}<small>${pts(r.tasks[x.i].score)} / ${r.tasks[x.i].max} Punkte</small></div>
          <div class="timing-bar" role="img" aria-label="${fmtMin(x.used)} von ${fmtMin(x.target)} Minuten"><span class="used ${x.v.cls}" style="width:${(x.used / scale * 100).toFixed(1)}%"></span><span class="target" style="left:${(x.target / scale * 100).toFixed(1)}%" title="Richtwert"></span></div>
          <div class="timing-val"><strong>${fmtMin(x.used)} Min.</strong><small>Richtwert ${fmtMin(x.target)} Min.</small></div>
          <div class="timing-verdict"><span class="badge ${x.v.cls}"${x.v.tip ? ` title="${x.v.tip}"` : ''}>${x.v.text}</span></div>
        </div>`).join('')}</div>
      <p class="small">Insgesamt <strong>${fmtMin(sum)} von ${minutes} Minuten</strong> an den Aufgaben gearbeitet${att.timeUp ? ' – Zeit abgelaufen' : `, abgegeben nach ${fmtMin(elapsed)} Minuten (${fmtMin(Math.max(0, total - elapsed))} Minuten Puffer)`}.${away > 2 * MIN ? ` Rund ${fmtMin(away)} Minuten war die Seite im Hintergrund oder die Übersicht geöffnet.` : ''}</p>
      ${tips.map((x) => `<p class="small timing-tip">💡 ${x}</p>`).join('')}`;
  }

  /** Kasten „Fehler wiederholen“ in der Auswertung. */
  function retryHtml(att, inst) {
    const { keys, pending } = wrongParts(att, inst);
    const note = pending ? `<p class="muted small">${pending} Freitext-Antwort(en) sind noch nicht selbst bewertet und werden erst berücksichtigt, wenn Sie unten Punkte vergeben haben.</p>` : '';
    if (!keys.length) {
      return pending ? `<div class="retry">${note}</div>` : '<div class="retry retry-ok"><strong>✓ Keine Fehler zum Wiederholen</strong> – alle Teilaufgaben mit voller Punktzahl.</div>';
    }
    return `<div class="retry">
      <div><strong>Fehler gezielt üben</strong><p class="muted small">Bei ${keys.length} ${keys.length === 1 ? 'Teilaufgabe' : 'Teilaufgaben'} fehlten Punkte. Üben Sie genau diese noch einmal – mit neuen Zahlen und Lösung nach jeder Teilaufgabe.</p>${note}</div>
      <button class="btn primary" data-act="retry-wrong">Fehler wiederholen<small>${keys.length} ${keys.length === 1 ? 'Teilaufgabe' : 'Teilaufgaben'}</small></button>
    </div>`;
  }

  function modeBadge(att) {
    if (isReview(att)) return 'Fehler wiederholen';
    return att.mode === 'exam' ? 'Klausurmodus' : 'Übungsmodus';
  }

  function flaggedSummary(att, inst) {
    const items = [];
    inst.tasks.forEach((t, ti) => t.parts.forEach((p) => {
      if (!isFlagged(att, t, p)) return;
      const pr = partResult(att, t, p);
      const cls = pr.pending ? 'warn' : pr.score >= pr.max ? 'ok' : pr.score > 0 ? 'partial' : 'wrong';
      items.push(`<button class="linkbtn" data-act="jumppart" data-t="${t.id}" data-p="${p.id}">${esc(partName(t, p, ti))} <span class="badge ${cls}">${pts(pr.score)} / ${pts(pr.max)}</span></button>`);
    }));
    if (!items.length) return '';
    return `<h3 class="grade-head">⚑ Ihre markierten Teilaufgaben</h3><div class="review-list">${items.join('')}</div>`;
  }

  /** IHK-Punkte-Noten-Schlüssel mit hervorgehobener eigener Note. */
  function gradeTable(r) {
    const rows = [
      [1, 'sehr gut', '100 – 92'], [2, 'gut', 'unter 92 – 81'], [3, 'befriedigend', 'unter 81 – 67'],
      [4, 'ausreichend', 'unter 67 – 50'], [5, 'mangelhaft', 'unter 50 – 30'], [6, 'ungenügend', 'unter 30 – 0'],
    ];
    const scale = r.max === 100 ? 'Punkte' : '% der Punkte';
    return `<h3 class="grade-head">IHK-Notenschlüssel</h3>
      <div class="table-wrap"><table class="data grade-table"><thead><tr><th>Note</th><th></th><th>${scale}</th></tr></thead><tbody>
      ${rows.map(([n, t, range]) => `<tr class="${n === r.grade.note ? 'mine' : ''}"><td><strong>${n}</strong></td><td>${t}</td><td>${range}${n === r.grade.note ? ' ← Ihr Ergebnis' : ''}</td></tr>`).join('')}
      </tbody></table></div>
      ${r.pending ? '<p class="muted small">Die Note ist vorläufig, bis alle Freitext-Antworten selbst bewertet sind.</p>' : ''}
      <p class="muted small">Teil 1 der Abschlussprüfung zählt 20 % zur Gesamtnote. Bestehen oder Nichtbestehen entscheidet sich erst zusammen mit Teil 2.</p>`;
  }

  function renderResult(att) {
    const inst = getInstance(att);
    document.title = 'Auswertung – ' + inst.title;
    app.innerHTML = `
      <div class="bar">
        <a href="${backLink(att)}" class="back">← Übersicht</a>
        <div class="bar-title">Auswertung: ${esc(inst.title)} <span class="badge">${modeBadge(att)}</span>${extraBadge(att)}${inst.mix ? ' <span class="badge mixbadge" title="Aufgaben aus verschiedenen Prüfungen">🔀 Mix</span>' : ''}${att.group ? ` <span class="badge">👥 ${variantCode(att.seed)}</span>` : ''}</div>
        ${displayBtn()}
        ${isReview(att) ? '' : '<button class="btn" data-act="share">🔗 Variante teilen</button>'}
        <button class="btn" data-act="start" data-set="${esc(att.setId)}" data-mode="${att.mode}">Neuer Durchgang</button>
      </div>
      <section id="summary" class="summary">${summaryHtml(att, inst)}</section>
      ${mixNote(inst)}
      ${inst.intro ? `<details class="scenario"><summary>Ausgangssituation</summary>${inst.intro}</details>` : ''}
      ${inst.tasks.map((t) => `
        <h2 class="task-title" id="task-${t.id}">${esc(t.title)} <span class="muted">(${t.points} Punkte)</span></h2>
        ${t.intro ? `<div class="task-intro">${t.intro}</div>` : ''}
        ${renderParts(att, t, true)}`).join('')}`;
  }

  // ------------------------------------------------------------ Ereignisse
  function currentAttempt() {
    const m = (location.hash || '').match(/^#\/(a|r)\/([\w-]+)/);
    return m ? data.attempts[m[2]] : null;
  }

  app.addEventListener('input', (e) => {
    const el = e.target;
    const att = currentAttempt();
    if (!att || att.finishedAt || !el.dataset.k) return;
    if (el.type === 'checkbox') {
      const boxes = app.querySelectorAll(`input[type=checkbox][data-k="${el.dataset.k}"]`);
      att.answers[el.dataset.k] = Array.from(boxes).filter((b) => b.checked).map((b) => b.value);
    } else {
      att.answers[el.dataset.k] = el.value;
    }
    save();
    const ti = att.ui.task || 0;
    const tab = app.querySelectorAll('.tab')[ti];
    if (tab) {
      const inst = getInstance(att);
      const pr = progress(att, inst.tasks[ti]);
      tab.querySelector('small').textContent = `${pr.done}/${pr.total} · ${inst.tasks[ti].points} P.`;
    }
  });

  app.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.act === 'extratime') {
      data.settings = Object.assign({}, data.settings, { extraTime: Number(el.value) });
      if (!data.settings.extraTime) delete data.settings.extraTime;
      save();
      extraNote = data.settings.extraTime ? `Gespeichert: Klausuren dauern jetzt ${withExtra(90, data.settings.extraTime)} statt 90 Minuten.` : 'Gespeichert: Klausuren dauern wieder 90 Minuten.';
      renderHome();
      const sel = app.querySelector('[data-act=extratime]'); if (sel) sel.focus();
      return;
    }
    if (el.dataset.act === 'examdate') {
      if (/^\d{4}-\d{2}-\d{2}$/.test(el.value)) {
        data.settings = Object.assign({}, data.settings, { examDate: el.value });
        delete data.settings.editDate;
        delete data.settings.planHidden;
        save(); renderHome();
      }
      return;
    }
    if (el.dataset.act === 'import' && el.files && el.files[0]) {
      el.files[0].text().then((txt) => {
        try {
          const r = AP1.storage.importJson(data, txt);
          instances.clear();
          save();
          flash = `${r.attempts} Durchgang/Durchgänge${r.terms ? ` und Quiz-Fortschritt für ${r.terms} Begriffe` : ''} importiert.`;
        } catch (err) {
          flash = 'Import fehlgeschlagen: ' + esc(err.message);
        }
        renderHome();
      });
      return;
    }
    const att = currentAttempt();
    if (!att) return;
    if (el.dataset.self) {
      att.self[el.dataset.self] = el.value === '' ? null : Number(el.value);
      save();
      const [tid, pid] = el.dataset.self.split('.');
      const scrollY = window.scrollY;
      rerenderPart(att, tid, pid, !!att.finishedAt);
      const sum = document.getElementById('summary');
      if (sum) sum.innerHTML = summaryHtml(att, getInstance(att));
      window.scrollTo(0, scrollY);
      return;
    }
    if (el.tagName === 'SELECT' && el.dataset.k && !att.finishedAt) {
      att.answers[el.dataset.k] = el.value;
      save();
    }
  });

  app.addEventListener('click', (e) => {
    const jump = e.target.closest('a[href="#prueflist"]');
    if (jump) {
      e.preventDefault();
      const list = document.getElementById('prueflist');
      if (list) list.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const el = e.target.closest('[data-act]');
    if (!el || el.tagName === 'INPUT') return;
    const act = el.dataset.act;
    const att = currentAttempt();

    if (act === 'start') { startOrResume(el.dataset.set, el.dataset.mode); return; }
    if (act === 'plan-edit' || act === 'plan-cancel') {
      data.settings = Object.assign({}, data.settings);
      if (act === 'plan-edit') data.settings.editDate = true; else delete data.settings.editDate;
      save(); renderHome();
      if (act === 'plan-edit') { const inp = app.querySelector('[data-act=examdate]'); if (inp) inp.focus(); }
      return;
    }
    if (act === 'install' && installPrompt) {
      const p = installPrompt;
      installPrompt = null;
      p.prompt();
      p.userChoice.finally(() => renderHome());
      return;
    }
    if (act === 'calc') { AP1.calc.toggle(); return; }
    if (act === 'quiz-topic') {
      const cats = el.dataset.cats.split(',');
      data.quizSettings = Object.assign({ focus: 'all', mode: 'mc', n: 20 }, data.quizSettings, { cats });
      save();
      location.hash = '#/quiz';
      return;
    }
    if (act === 'group-new') { groupDialog(); return; }
    if (act === 'share' && att) { shareDialog(att); return; }
    if (act === 'group-start') {
      const seed = Number(el.dataset.seed), setId = el.dataset.set, mode = el.dataset.mode;
      const open = Object.values(data.attempts).find((a) => a.setId === setId && a.seed === seed && a.mode === mode && !a.finishedAt && !isReview(a));
      if (open) { location.hash = '#/a/' + open.id; return; }
      newAttempt(setId, mode, { seed, group: true });
      return;
    }
    if (act === 'retry-wrong' && att) {
      const { keys } = wrongParts(att, getInstance(att));
      if (keys.length) newAttempt(att.setId, 'practice', { only: keys, from: att.id, mixOf: att.mixOf != null ? att.mixOf : (AP1.getSet(att.setId).mix ? att.seed : undefined) });
      return;
    }
    if (act === 'wipe') {
      showDialog({
        title: 'Alle Daten löschen?',
        body: `<p>Damit werden in diesem Browser gelöscht:</p><ul class="dlg-facts">${storedSummary().map((s) => `<li>${esc(s)}</li>`).join('')}</ul><p>Das lässt sich nicht rückgängig machen. Sichern Sie Ihren Fortschritt vorher bei Bedarf über „Fortschritt exportieren“.</p>`,
        buttons: [
          { label: 'Ja, alles löschen', run: () => {
            data = { version: 1, attempts: {} };
            AP1.display.apply({ theme: 'auto', size: 'm' });
            instances.clear();
            save();
            flash = 'Alle Daten in diesem Browser wurden gelöscht.';
            location.hash = '#/verlauf';
          } },
          { label: 'Abbrechen', primary: true, run: () => {} },
        ],
      });
      return;
    }
    if (act === 'welcome-hide') {
      data.settings = Object.assign({}, data.settings, { welcomeHidden: true });
      save(); renderHome();
      return;
    }
    if (act === 'plan-skip' || act === 'plan-never') {
      data.settings = Object.assign({}, data.settings, { planHidden: act === 'plan-never' ? 'never' : Date.now() + 7 * DAY });
      save(); renderHome();
      return;
    }
    if (act === 'plan-show') {
      data.settings = Object.assign({}, data.settings, { editDate: true });
      delete data.settings.planHidden;
      save(); location.hash = '#/';
      return;
    }
    if (act === 'plan-clear') {
      if (el.dataset.confirm) {
        if (data.settings) { delete data.settings.examDate; delete data.settings.editDate; }
        save(); renderHome();
      } else {
        el.dataset.confirm = '1'; el.textContent = 'Wirklich entfernen?'; el.classList.add('danger');
      }
      return;
    }
    if (act === 'start-random') {
      const exams = AP1.sets.filter((s) => s.kind === 'exam' && !s.mix);
      const done = new Set(Object.values(data.attempts).filter((a) => a.finishedAt && !isReview(a)).map((a) => a.setId));
      const open = exams.filter((s) => !done.has(s.id));
      const pool = open.length ? open : exams;
      startOrResume(pool[Math.floor(Math.random() * pool.length)].id, el.dataset.mode, true);
      return;
    }
    if (act === 'tab' && att) {
      att.ui.task = Number(el.dataset.i); save();
      renderAttempt(att); window.scrollTo(0, 0); return;
    }
    if (act === 'check' && att) {
      att.checked[el.dataset.t + '.' + el.dataset.p] = true; save();
      rerenderPart(att, el.dataset.t, el.dataset.p);
      return;
    }
    if (act === 'ask-finish' && att) { showConfirm(att); return; }
    if (act === 'cancel-finish') { document.getElementById('confirm').innerHTML = ''; return; }
    if (act === 'flag' && att && !att.finishedAt) {
      toggleFlag(att, el.dataset.t, el.dataset.p);
      rerenderPart(att, el.dataset.t, el.dataset.p);
      const inst = getInstance(att);
      const ti = att.ui.task || 0;
      const tab = app.querySelectorAll('.tab')[ti];
      if (tab) {
        const fc = flagCount(att, inst.tasks[ti]);
        const old = tab.querySelector('.tabflag');
        if (old) old.remove();
        if (fc) tab.querySelector('small').insertAdjacentHTML('beforebegin', `<span class="tabflag" title="${fc} markiert">⚑ ${fc}</span>`);
      }
      return;
    }
    if (act === 'jumppart') {
      const target = document.getElementById(`part-${el.dataset.t}-${el.dataset.p}`);
      if (target) { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); target.classList.add('pulse'); setTimeout(() => target.classList.remove('pulse'), 1500); }
      return;
    }
    if (act === 'goto' && att && !att.finishedAt) {
      att.ui.task = Number(el.dataset.i); save();
      renderAttempt(att);
      const target = document.getElementById(`part-${el.dataset.t}-${el.dataset.p}`);
      if (target) { target.scrollIntoView({ block: 'start' }); target.classList.add('pulse'); setTimeout(() => target.classList.remove('pulse'), 1500); }
      return;
    }
    if (act === 'finish' && att) { clearInterval(timerHandle); finish(att); return; }
    if (act === 'jump') {
      e.preventDefault();
      const target = document.getElementById('task-' + el.dataset.id);
      if (target) target.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (act === 'delete') {
      if (el.dataset.confirm) {
        delete data.attempts[el.dataset.id];
        instances.delete(el.dataset.id);
        save(); renderHome();
      } else {
        el.dataset.confirm = '1';
        el.textContent = 'Wirklich löschen?';
        el.classList.add('danger');
      }
      return;
    }
    if (act === 'export') {
      const blob = new Blob([AP1.storage.exportJson(data)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'ap1-trainer-sicherung-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }
  });

  // Änderungen aus einem anderen Tab übernehmen
  window.addEventListener('storage', (e) => {
    if (e.key && e.key.startsWith('ap1-trainer')) { data = AP1.storage.load(); }
  });

  const params = new URLSearchParams(location.search);
  if (params.has('selftest')) {
    AP1.selftest(Number(params.get('runs')) || 300);
    return;
  }

  // Notenverlauf bei Wechsel zwischen schmaler und breiter Ansicht neu zeichnen
  let wasNarrow = window.innerWidth < 640, resizeT = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => {
      const nowNarrow = window.innerWidth < 640;
      if (nowNarrow !== wasNarrow && location.hash === '#/verlauf') renderHome();
      wasNarrow = nowNarrow;
    }, 150);
  });

  window.addEventListener('hashchange', route);
  route();
})();
