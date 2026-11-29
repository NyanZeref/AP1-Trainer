/*
 * Hilfe bei der Selbstbewertung von Freitext: Schlüsselbegriffe aus der Musterlösung
 * werden mit der eigenen Antwort abgeglichen.
 *
 * Bewusst einfach und transparent: Fachbegriffe, Abkürzungen und Substantive der
 * Musterlösung werden gesucht, Wortendungen und ä/ae-Schreibweisen werden toleriert.
 * Synonyme und Umschreibungen erkennt das nicht – die Punkte vergibt weiter der Mensch.
 */
(function () {
  'use strict';
  const AP1 = (window.AP1 = window.AP1 || {});

  // Wörter, die nichts über den Inhalt aussagen (klein geschrieben, nach Normalisierung)
  const STOP = new Set(`der die das den dem des ein eine einer eines einem einen und oder aber sondern denn doch als wie wenn dass weil damit ob
    ist sind war waren wird werden wurde wurden sein hat haben hatte kann koennen muss muessen soll sollen darf duerfen mag moechte
    mit ohne fuer von vom zu zum zur auf aus bei bis durch gegen in im ins an am um ueber unter vor nach seit zwischen neben hinter
    nicht kein keine keinen keiner auch nur noch schon sehr mehr weniger viel viele alle jeder jede jedes man sich es er sie wir ihr
    diese dieser dieses diesen dem dessen deren welche welcher welches was wer wo wann warum wozu dabei dafuer dadurch dazu darauf
    hier dort dann so etwa bzw usw etc z b zb ca je pro beim sowie bzw beispielsweise insbesondere eventuell zb also
    beispiel beispiele punkt punkte nennung nennungen antwort antworten loesung musterloesung moeglichkeit moeglichkeiten
    vorteil vorteile nachteil nachteile grund gruende massnahme massnahmen fall faelle teil teile art weise
    unternehmen firma kunde kunden kundin mitarbeiter mitarbeiterin mitarbeitende mitarbeitenden nutzer benutzer person personen
    system systeme geraet geraete daten bereich bereiche aufgabe aufgaben frage fragen ziel ziele beispielinhalt
    ausserdem zusaetzlich versehentlich absichtlich ebenfalls grundsaetzlich insgesamt mindestens hoechstens jeweils moeglichst
    beziehungsweise entsprechend entsprechende entsprechenden gleichzeitig ausschliesslich unterschiedlich unterschiedliche
    stattdessen trotzdem allerdings natuerlich wahrscheinlich tatsaechlich eigentlich vielleicht anschliessend
    umgekehrt ausserdem einfacher schneller besser weniger mehrere einzelne bestimmte bestimmten`.split(/\s+/));

  /** Kleinbuchstaben, ß→ss, Umlaute→ae/oe/ue (so passen auch Eingaben ohne Umlaute). */
  const norm = (s) => String(s).toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue');
  const words = (s) => String(s).split(/[^0-9A-Za-zÄÖÜäöüß]+/).filter(Boolean);
  /** Wortanfang, der verglichen wird – Endungen (-en, -ung, -er …) sollen nicht stören. */
  const stem = (w) => (w.length >= 7 ? w.slice(0, Math.max(5, w.length - 3)) : w);

  /** Schlüsselbegriffe eines Textes in Reihenfolge des Auftretens. */
  function terms(text) {
    const seen = new Set();
    const out = [];
    const re = /[0-9A-Za-zÄÖÜäöüß]+/g;
    let m;
    while ((m = re.exec(text))) {
      const raw = m[0];
      const n = norm(raw);
      if (n.length < 2 || STOP.has(n) || /^\d+$/.test(n)) continue;
      // Am Satz- bzw. Stichpunktanfang ist auch ein Adjektiv/Verb großgeschrieben („Bessere …“, „Prüfen …“)
      const before = text.slice(0, m.index).replace(/\s+$/, '');
      const atStart = !before || /[.!?:;•–(]$/.test(before);
      const acronym = /^[A-ZÄÖÜ0-9]{2,6}$/.test(raw) && /[A-Z]/.test(raw);
      const noun = /^[A-ZÄÖÜ]/.test(raw) && n.length >= 4 && !(atStart && /(e|er|es|en|em|ere|ste)$/.test(n) && !/(ung|heit|keit|ion|tion|taet|ismus|nis|schaft)$/.test(n));
      const long = n.length >= 11;
      if (!(acronym || noun || long)) continue;
      const key = acronym ? n : stem(n);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ text: raw, key, full: n, exact: acronym });
    }
    return out;
  }

  function hitIn(term, ans) {
    if (term.exact) return ans.tokens.includes(term.key);
    if (ans.tokens.some((t) => t.startsWith(term.key)) || (term.key.length >= 6 && ans.flat.includes(term.key))) return true;
    // Zusammengesetzte Wörter: „Netz der Firma“ passt zu „Firmennetz“, „Verschlüsselung“ zu „Festplattenverschlüsselung“
    return term.full.length >= 8 && ans.tokens.some((t) => t.length >= 4 && !STOP.has(t) && term.full.includes(stem(t)));
  }

  /** Text eines HTML-Schnipsels (ohne DOM-Abhängigkeit außerhalb des Browsers). */
  function textOf(html) {
    return String(html).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  }

  /**
   * Abgleich: liefert bei Aufzählungen je Stichpunkt Treffer, sonst Begriffe mit Treffer ja/nein.
   * { mode: 'list'|'terms', items: [{ text, terms, hit, found: [] }], terms: [{ text, hit }], hits, total }
   */
  function analyze(answer, solutionHtml) {
    const ans = { tokens: words(answer).map(norm), flat: norm(answer).replace(/[^0-9a-z]/g, '') };
    const lis = String(solutionHtml).match(/<li[^>]*>[\s\S]*?<\/li>/gi);
    if (lis && lis.length >= 2) {
      const items = lis.map((li) => {
        const text = textOf(li);
        const ts = terms(text);
        const found = ts.filter((t) => hitIn(t, ans)).map((t) => t.text);
        return { text, terms: ts.map((t) => t.text), hit: found.length > 0, found };
      }).filter((x) => x.terms.length);
      return { mode: 'list', items, hits: items.filter((x) => x.hit).length, total: items.length };
    }
    const ts = terms(textOf(solutionHtml)).slice(0, 14).map((t) => ({ text: t.text, hit: hitIn(t, ans) }));
    return { mode: 'terms', terms: ts, hits: ts.filter((t) => t.hit).length, total: ts.length };
  }

  AP1.kw = { analyze, terms, norm };
})();
