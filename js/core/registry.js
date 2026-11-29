/*
 * Registrierung der Aufgabensätze (Prüfungen und Trainings).
 *
 * Ein Satz wird in einer eigenen Datei unter js/sets/ mit AP1.registerSet({...}) angelegt.
 * Aufbau:
 *   {
 *     id: 'eindeutige-id', kind: 'exam' | 'training',
 *     title, subtitle, durationMin (optional), order (Sortierung),
 *     context(rng) -> Objekt mit gemeinsamen Werten (Firmenname usw.), optional
 *     intro(ctx) -> HTML der Ausgangssituation, optional
 *     tasks: [{ id, title, points, build(rng, ctx) -> { intro?, parts: [...] } }]
 *   }
 * Eine Teilaufgabe (part): { id, label, prompt (HTML), figure? (HTML), fields: [...], explanation? (HTML) }
 * Feldtypen: number | text | select | multi | free  (siehe README.md)
 */
(function () {
  'use strict';
  const AP1 = (window.AP1 = window.AP1 || {});
  const { createRng } = AP1.util;

  AP1.sets = [];

  AP1.registerSet = function (def) {
    if (!def || !def.id || !Array.isArray(def.tasks)) throw new Error('Ungültiger Aufgabensatz');
    if (AP1.sets.some((s) => s.id === def.id)) throw new Error('Doppelte Satz-ID: ' + def.id);
    AP1.sets.push(def);
    AP1.sets.sort((a, b) => (a.order || 0) - (b.order || 0));
  };

  AP1.getSet = function (id) {
    return AP1.sets.find((s) => s.id === id) || null;
  };

  /** Erzeugt aus Satz + Startwert eine konkrete Klausur. Gleicher Startwert = gleiche Aufgaben. */
  AP1.generate = function (set, seed, att) {
    if (set.generate) return set.generate(seed, att); // z. B. Prüfungsmix
    const ctx = set.context ? set.context(createRng(seed + ':context')) : {};
    const tasks = set.tasks.map((t) => {
      const rng = createRng(seed + ':' + t.id);
      const built = t.build(rng, ctx);
      const parts = built.parts.map((p) => ({
        ...p,
        points: p.fields.reduce((s, f) => s + (f.points || 0), 0),
      }));
      const sum = parts.reduce((s, p) => s + p.points, 0);
      if (t.points != null && Math.abs(sum - t.points) > 1e-9 && window.console) {
        console.warn('Punktsumme passt nicht: ' + set.id + '/' + t.id + ' erwartet ' + t.points + ', ist ' + sum);
      }
      return { id: t.id, title: t.title, intro: built.intro || '', parts, points: sum };
    });
    return {
      setId: set.id,
      title: set.title,
      intro: set.intro ? set.intro(ctx) : '',
      durationMin: set.durationMin || null,
      tasks,
      maxPoints: tasks.reduce((s, t) => s + t.points, 0),
    };
  };
})();
