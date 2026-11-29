/*
 * Prüfungsmix: Aufgabe 1 bis 4 stammen aus vier verschiedenen Prüfungsvarianten
 * (Aufgabe 1 aus Prüfung A, Aufgabe 2 aus Prüfung B, …). So bleiben Nummerierung und
 * Punkteverteilung wie in einer echten AP1. Jede Aufgabe bringt die Ausgangssituation
 * ihrer Prüfung mit.
 *
 * Zusammenstellung und Zahlen hängen vom Startwert ab. „Fehler wiederholen“ übergibt
 * att.mixOf, damit die Zusammenstellung gleich bleibt, die Zahlen aber neu sind.
 */
(function () {
  'use strict';
  const { createRng, esc } = AP1.util;

  const sources = () => AP1.sets.filter((s) => s.kind === 'exam' && !s.mix && s.tasks.length >= 4);
  const short = (title) => title.replace(/^AP1 – /, '');

  AP1.registerSet({
    id: 'ap1-mix', kind: 'exam', mix: true, order: 1,
    title: 'AP1 – Prüfungsmix',
    subtitle: 'Vier Aufgaben aus vier verschiedenen Prüfungen · 100 Punkte · jede Runde neu zusammengestellt',
    durationMin: 90,
    tasks: [],
    generate(seed, att) {
      const comp = createRng((att && att.mixOf != null ? att.mixOf : seed) + ':mix');
      // Zusammenstellung mit genau 100 Punkten bevorzugen (wie in der echten AP1), sonst die nächstliegende
      const pts = (ps) => ps.reduce((sum, e, i) => sum + (e.tasks[i].points || 0), 0);
      let picks = null;
      for (let n = 0; n < 60; n++) {
        const cand = comp.shuffle(sources()).slice(0, 4);
        if (!picks || Math.abs(pts(cand) - 100) < Math.abs(pts(picks) - 100)) picks = cand;
        if (pts(picks) === 100) break;
      }
      const tasks = picks.map((exam, i) => {
        const src = AP1.generate(exam, seed);
        const t = src.tasks[i];
        const head = `<p class="mixsrc">🔀 Prüfungsmix · Diese Aufgabe stammt aus <strong>${esc(short(exam.title))}</strong>.</p>`
          + (src.intro ? `<div class="mixctx"><span>Ausgangssituation dieser Aufgabe</span>${src.intro}</div>` : '');
        return Object.assign({}, t, { id: exam.id + '~' + t.id, intro: head + (t.intro || ''), src: exam.id });
      });
      return {
        setId: 'ap1-mix',
        title: 'AP1 – Prüfungsmix',
        intro: '',
        mix: picks.map((e) => short(e.title)),
        durationMin: 90,
        tasks,
        maxPoints: tasks.reduce((s, t) => s + t.points, 0),
      };
    },
  });
})();
