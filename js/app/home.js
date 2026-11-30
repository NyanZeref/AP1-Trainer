/*
 * AP1-Trainer – Oberfläche: Startseite und Themen-Training: Listen, Willkommen, Einleitung, Lernplan.
 *
 * Die Dateien in js/app/ sind klassische Skripte und teilen sich einen gemeinsamen
 * Gültigkeitsbereich; die Reihenfolge steht in index.html (state.js zuerst, main.js zuletzt).
 */
'use strict';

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
