/* Kurzschreibweisen für Antwortfelder – damit Aufgabensätze kompakt bleiben. */
(function () {
  'use strict';
  const AP1 = (window.AP1 = window.AP1 || {});

  AP1.f = {
    /** Zahlenfeld. opts: { unit, tol, decimals, hint } */
    num(id, label, answer, points, opts) {
      return Object.assign({ id, type: 'number', label, answer, points }, opts || {});
    },
    /** Textfeld mit exakter Prüfung. accept: Liste erlaubter Antworten ODER check: (eingabe) => bool */
    text(id, label, points, opts) {
      return Object.assign({ id, type: 'text', label, points }, opts || {});
    },
    /** Auswahlliste, answer = Index der richtigen Option */
    select(id, label, options, answer, points) {
      return { id, type: 'select', label, options, answer, points };
    },
    /** Mehrfachauswahl, answer = Array der richtigen Indizes */
    multi(id, label, options, answer, points) {
      return { id, type: 'multi', label, options, answer, points };
    },
    /** Freitext mit Musterlösung zur Selbstbewertung */
    free(id, label, points, solution, opts) {
      return Object.assign({ id, type: 'free', label, points, solution, rows: 4 }, opts || {});
    },
  };
})();
