/* Grundlegende Hilfsfunktionen: Zufallszahlen mit Startwert, Formatierung, Escaping. */
(function () {
  'use strict';
  const AP1 = (window.AP1 = window.AP1 || {});

  // --- Zufall mit Startwert (seed), damit eine Klausur nach dem Neuladen identisch bleibt ---
  function hashString(str) {
    let h1 = 0xdeadbeef ^ 0, h2 = 0x41c6ce57 ^ 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h1 ^ h2) >>> 0;
  }

  function createRng(seed) {
    let a = (typeof seed === 'number' ? seed : hashString(String(seed))) >>> 0;
    const next = function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const rng = {
      next,
      /** ganze Zahl von min bis max (beide inklusive) */
      int(min, max) { return min + Math.floor(next() * (max - min + 1)); },
      /** ganze Zahl in Schritten, z. B. step(200, 500, 10) */
      step(min, max, step) { return min + step * Math.floor(next() * (Math.floor((max - min) / step) + 1)); },
      pick(arr) { return arr[Math.floor(next() * arr.length)]; },
      chance(p) { return next() < p; },
      shuffle(arr) {
        const a2 = arr.slice();
        for (let i = a2.length - 1; i > 0; i--) {
          const j = Math.floor(next() * (i + 1));
          [a2[i], a2[j]] = [a2[j], a2[i]];
        }
        return a2;
      },
      /** n verschiedene Elemente */
      sample(arr, n) { return rng.shuffle(arr).slice(0, n); },
    };
    return rng;
  }

  function randomSeed() {
    try {
      const b = new Uint32Array(1);
      crypto.getRandomValues(b);
      return b[0];
    } catch (e) {
      return Math.floor(Math.random() * 4294967296);
    }
  }

  // --- Formatierung (deutsch) ---
  function fmt(n, decimals) {
    if (typeof n !== 'number' || !isFinite(n)) return String(n);
    const d = decimals == null ? (Number.isInteger(n) ? 0 : 2) : decimals;
    return n.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function eur(n) { return fmt(n, 2) + ' EUR'; }
  function round(n, d) { const f = Math.pow(10, d || 0); return Math.round((n + Number.EPSILON) * f) / f; }

  function fmtDate(d) {
    return d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function fmtDateTime(ts) {
    return new Date(ts).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  AP1.util = { hashString, createRng, randomSeed, fmt, eur, round, fmtDate, fmtDateTime, esc };
})();
