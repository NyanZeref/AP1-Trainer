/* Bewertung von Antworten und Notenschlüssel. */
(function () {
  'use strict';
  const AP1 = (window.AP1 = window.AP1 || {});
  const { fmt } = AP1.util;

  /**
   * Wandelt eine Eingabe in eine Zahl um. Akzeptiert Komma oder Punkt als Dezimaltrennzeichen.
   * "1.234,56" -> 1234.56 | "1234.56" -> 1234.56 | "1.234.567" -> 1234567 | "45 KiB" -> 45
   */
  function parseNumber(str) {
    if (str == null) return NaN;
    let s = String(str).trim().replace(/[\s ']/g, '');
    s = s.replace(/^[^\d\-+,.]+/, '').replace(/[^\d,.]+$/, '');
    if (!s) return NaN;
    if (s.includes(',')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else if ((s.match(/\./g) || []).length > 1) {
      s = s.replace(/\./g, '');
    }
    if (!/^[+-]?\d*\.?\d+$/.test(s)) return NaN;
    return Number(s);
  }

  /**
   * "46.080" ist mehrdeutig (46080 mit Tausenderpunkt oder 46,08 mit Dezimalpunkt).
   * In diesem Fall werden beide Lesarten geprüft.
   */
  function numberCandidates(str) {
    const first = parseNumber(str);
    const s = String(str == null ? '' : str).trim().replace(/[\s ']/g, '').replace(/[^\d,.+-]+$/, '');
    if (/^[+-]?\d{1,3}\.\d{3}$/.test(s)) return [first, Number(s.replace('.', ''))];
    return [first];
  }

  function defaultNorm(s) {
    return String(s == null ? '' : s).trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function isEmpty(field, value) {
    if (field.type === 'multi') return !Array.isArray(value) || value.length === 0;
    return value == null || String(value).trim() === '';
  }

  /**
   * Bewertet ein Feld.
   * @returns {{score:number, max:number, state:'correct'|'partial'|'wrong'|'empty'|'pending'}}
   */
  function scoreField(field, value, selfScore) {
    const max = field.points || 0;
    if (field.type === 'free') {
      if (selfScore == null || selfScore === '') {
        return { score: 0, max, state: isEmpty(field, value) ? 'empty' : 'pending' };
      }
      const s = Math.max(0, Math.min(max, Number(selfScore)));
      return { score: s, max, state: s >= max ? 'correct' : s > 0 ? 'partial' : 'wrong' };
    }
    if (isEmpty(field, value)) return { score: 0, max, state: 'empty' };

    let ok = false;
    switch (field.type) {
      case 'number': {
        const tol = field.tol != null ? field.tol : Number.isInteger(field.answer) ? 0 : 0.01;
        ok = numberCandidates(value).some((v) => isFinite(v) && Math.abs(v - field.answer) <= tol + 1e-9);
        break;
      }
      case 'text': {
        if (typeof field.check === 'function') ok = !!field.check(String(value));
        else {
          const norm = field.normalize || defaultNorm;
          ok = (field.accept || []).some((a) => norm(a) === norm(value));
        }
        break;
      }
      case 'select':
        ok = String(value) === String(field.answer);
        break;
      case 'multi': {
        const correct = new Set(field.answer.map(String));
        const chosen = value.map(String);
        const hits = chosen.filter((v) => correct.has(v)).length;
        const wrong = chosen.length - hits;
        const raw = Math.max(0, hits - wrong) / correct.size;
        const s = Math.round(raw * max * 4) / 4;
        return { score: s, max, state: s >= max ? 'correct' : s > 0 ? 'partial' : 'wrong' };
      }
      default:
        ok = false;
    }
    return { score: ok ? max : 0, max, state: ok ? 'correct' : 'wrong' };
  }

  /** Lesbare richtige Antwort für die Anzeige. */
  function correctText(field) {
    switch (field.type) {
      case 'number': return fmt(field.answer, field.decimals) + (field.unit ? ' ' + field.unit : '');
      case 'text': return field.display || (field.accept || [])[0] || '';
      case 'select': return field.options[Number(field.answer)];
      case 'multi': return field.answer.map((i) => field.options[i]).join(', ');
      default: return '';
    }
  }

  /** IHK-Punkte-Noten-Schlüssel (bezogen auf Prozent der erreichbaren Punkte). */
  function grade(percent) {
    if (percent >= 92) return { note: 1, text: 'sehr gut' };
    if (percent >= 81) return { note: 2, text: 'gut' };
    if (percent >= 67) return { note: 3, text: 'befriedigend' };
    if (percent >= 50) return { note: 4, text: 'ausreichend' };
    if (percent >= 30) return { note: 5, text: 'mangelhaft' };
    return { note: 6, text: 'ungenügend' };
  }

  AP1.scoring = { parseNumber, numberCandidates, scoreField, correctText, grade, isEmpty };
})();
