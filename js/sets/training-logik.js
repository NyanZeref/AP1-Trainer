/* Themen-Trainings: Netzplan, SQL, Programmabläufe (Schreibtischtest). */
(function () {
  'use strict';
  const { f, util, fig, pm } = AP1;
  const { fmt, eur, round, esc } = util;
  const ul = (items) => '<ul>' + items.map((i) => `<li>${i}</li>`).join('') + '</ul>';
  const num = (n, d) => n.toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: d == null ? 2 : d });
  const part = (id, prompt, fields, explanation, figure) => ({ id, label: '', prompt, fields, explanation, figure });
  const code = (s) => `<pre class="sql">${esc(s)}</pre>`;

  // ================================================================ Netzplan
  function makePlan(rng) {
    for (let tries = 0; tries < 500; tries++) {
      const n = rng.int(6, 9);
      const ids = 'ABCDEFGHIJ'.slice(0, n).split('');
      const nodes = ids.map((id, i) => {
        let pred = [];
        if (i > 0 && i < n - 1) {
          const cand = ids.slice(Math.max(0, i - 3), i);
          pred = rng.sample(cand, Math.min(cand.length, rng.chance(0.3) ? 2 : 1)).sort();
        }
        return { id, dur: rng.int(1, 8), pred };
      });
      const hasSucc = new Set(nodes.flatMap((x) => x.pred));
      nodes[n - 1].pred = ids.slice(0, n - 1).filter((id) => !hasSucc.has(id));
      const r = pm.netzplan(nodes);
      const slack = nodes.filter((x) => r.byId[x.id].gp > 0);
      if (slack.length >= 2 && nodes[n - 1].pred.length >= 2) return { nodes, r };
    }
    throw new Error('Netzplan konnte nicht erzeugt werden');
  }

  const npa = {
    id: 'a', title: '1. Vorwärtsrechnung',
    build(rng, ctx) {
      const { nodes, r } = ctx.plan;
      const show = (id, c) => (c === 'faz' || c === 'fez' ? (id === 'A' ? r.byId[id][c] : '?') : '');
      return { parts: [part('a', '<p>Berechnen Sie die frühesten Anfangs- und Endzeitpunkte (Angaben in Tagen, Projektstart = 0).</p>',
        nodes.filter((x) => x.id !== 'A').flatMap((x) => [f.num('faz' + x.id, `${x.id}: FAZ`, r.byId[x.id].faz, 0.5), f.num('fez' + x.id, `${x.id}: FEZ`, r.byId[x.id].fez, 0.5)]),
        '<p>FAZ = <strong>größter</strong> FEZ aller Vorgänger, FEZ = FAZ + Dauer.</p>' + pm.netzplanTable(nodes, (id, c) => (c === 'faz' || c === 'fez' ? r.byId[id][c] : ''), 'Tage'),
        pm.netzplanTable(nodes, show, 'Tage'))] };
    },
  };
  const npb = {
    id: 'b', title: '2. Rückwärtsrechnung',
    build(rng, ctx) {
      const { nodes, r } = ctx.plan;
      const last = nodes[nodes.length - 1].id;
      const show = (id, c) => (c === 'faz' || c === 'fez' ? r.byId[id][c] : (c === 'saz' || c === 'sez') ? (id === last ? r.byId[id][c] : '?') : '');
      return { parts: [part('b', `<p>Berechnen Sie die spätesten Anfangs- und Endzeitpunkte. Das Projektende (${r.end} Tage) soll nicht verschoben werden.</p>`,
        nodes.filter((x) => x.id !== last).flatMap((x) => [f.num('saz' + x.id, `${x.id}: SAZ`, r.byId[x.id].saz, 0.5), f.num('sez' + x.id, `${x.id}: SEZ`, r.byId[x.id].sez, 0.5)]),
        '<p>Rückwärts vom Ende: SEZ = <strong>kleinster</strong> SAZ aller Nachfolger, SAZ = SEZ − Dauer.</p>' + pm.netzplanTable(nodes, (id, c) => (c === 'gp' || c === 'fp' ? '' : r.byId[id][c]), 'Tage'),
        pm.netzplanTable(nodes, show, 'Tage'))] };
    },
  };
  const npc = {
    id: 'c', title: '3. Puffer und kritischer Pfad',
    build(rng, ctx) {
      const { nodes, r } = ctx.plan;
      const ids = nodes.map((x) => x.id);
      const show = (id, c) => (c === 'gp' || c === 'fp' ? '?' : r.byId[id][c]);
      return { parts: [part('c', '<p>Ermitteln Sie Gesamtpuffer und freien Puffer sowie den kritischen Pfad.</p>', [
        ...nodes.flatMap((x) => [f.num('gp' + x.id, `${x.id}: GP`, r.byId[x.id].gp, 0.5), f.num('fp' + x.id, `${x.id}: FP`, r.byId[x.id].fp, 0.5)]),
        f.multi('krit', 'Vorgänge auf dem kritischen Pfad', ids, ids.map((id, i) => (r.critical.includes(id) ? i : -1)).filter((i) => i >= 0), 2),
      ], '<p>GP = SAZ − FAZ. FP = kleinster FAZ der Nachfolger − eigener FEZ. Kritisch sind alle Vorgänge mit GP = 0.</p>' + pm.netzplanTable(nodes, (id, c) => r.byId[id][c], 'Tage') + `<p>Kritischer Pfad: <strong>${r.critical.join(' → ')}</strong></p>`,
      pm.netzplanTable(nodes, show, 'Tage'))] };
    },
  };
  const npd = {
    id: 'd', title: '4. Verzögerungen bewerten',
    build(rng, ctx) {
      const { nodes, r } = ctx.plan;
      const cands = rng.sample(nodes.filter((x) => r.byId[x.id].gp > 0), 1).concat(rng.sample(nodes.filter((x) => r.byId[x.id].gp === 0), 1));
      const cases = rng.shuffle(cands).map((x) => {
        const gp = r.byId[x.id].gp;
        const d = gp > 0 ? (rng.chance(0.5) ? rng.int(1, gp) : gp + rng.int(1, 3)) : rng.int(1, 4);
        return { x, d, ext: Math.max(0, d - gp) };
      });
      return { parts: [part('d', '<p>Um wie viele Tage verschiebt sich das Projektende jeweils (einzeln betrachtet)?</p>',
        cases.map((c, i) => f.num('v' + i, `Vorgang ${c.x.id} verzögert sich um ${c.d} Tag${c.d > 1 ? 'e' : ''}`, c.ext, 1.5, { unit: 'Tage' })),
        ul(cases.map((c) => `Vorgang ${c.x.id}: GP ${r.byId[c.x.id].gp} → Verschiebung max(0, ${c.d} − ${r.byId[c.x.id].gp}) = <strong>${c.ext}</strong>`)),
        pm.netzplanTable(nodes, (id, c) => r.byId[id][c], 'Tage'))] };
    },
  };
  AP1.registerSet({
    id: 'training-netzplan', kind: 'training', order: 140,
    title: 'Training: Netzplan',
    subtitle: 'Vorwärts- und Rückwärtsrechnung, Puffer, kritischer Pfad, Verzögerungen',
    context(rng) { return { plan: makePlan(rng) }; },
    intro(ctx) { return `<p>Alle Aufgaben beziehen sich auf denselben Netzplan mit ${ctx.plan.nodes.length} Vorgängen. Arbeiten Sie die Aufgaben der Reihe nach ab.</p>`; },
    tasks: [npa, npb, npc, npd],
  });

  // ================================================================ SQL
  const KUNDEN = ['Albers', 'Brandt', 'Celik', 'Dorn'];
  const KAT = ['Hardware', 'Software', 'Service'];
  function makeTable(rng) {
    const rows = Array.from({ length: rng.int(8, 10) }, (_, i) => ({
      nr: 101 + i, kunde: rng.pick(KUNDEN), kat: rng.pick(KAT), betrag: rng.step(50, 900, 10), menge: rng.int(1, 9), status: rng.pick(['offen', 'erledigt', 'erledigt']),
    }));
    return rows;
  }
  const tableHtml = (rows) => fig.table(['AuftragNr', 'Kunde', 'Kategorie', 'Betrag', 'Menge', 'Status'], rows.map((r) => [r.nr, r.kunde, r.kat, r.betrag, r.menge, `'${r.status}'`]));

  const sqa = {
    id: 'a', title: '1. Ergebnisse bestimmen',
    build(rng, ctx) {
      const R = ctx.rows;
      const kat = rng.pick(KAT.filter((k) => R.some((r) => r.kat === k)));
      const kunde = rng.pick(R).kunde;
      const m = rng.pick(R).menge;
      const b = rng.pick(R).betrag;
      const q4rows = R.filter((r) => r.kat !== kat && r.menge >= m);
      const qs = [
        [`SELECT COUNT(*) FROM Auftrag WHERE Status = 'offen';`, R.filter((r) => r.status === 'offen').length],
        [`SELECT SUM(Menge) FROM Auftrag WHERE Kategorie = '${kat}';`, R.filter((r) => r.kat === kat).reduce((a, r) => a + r.menge, 0)],
        [`SELECT AVG(Betrag) FROM Auftrag WHERE Kunde = '${kunde}';`, round(R.filter((r) => r.kunde === kunde).reduce((a, r) => a + r.betrag, 0) / R.filter((r) => r.kunde === kunde).length, 2)],
        q4rows.length ? [`SELECT MAX(Betrag) FROM Auftrag WHERE Kategorie <> '${kat}' AND Menge >= ${m};`, Math.max(...q4rows.map((r) => r.betrag))] : [`SELECT MIN(Betrag) FROM Auftrag;`, Math.min(...R.map((r) => r.betrag))],
        [`SELECT COUNT(DISTINCT Kunde) FROM Auftrag WHERE Betrag > ${b};`, new Set(R.filter((r) => r.betrag > b).map((r) => r.kunde)).size],
      ];
      return { parts: [part('a', '<p>Welchen Wert liefern die Abfragen? (Durchschnitt auf zwei Nachkommastellen)</p>',
        qs.map((q, i) => f.num('q' + i, q[0], q[1], 1, { tol: 0.01, wide: true })),
        ul(['COUNT(*) zählt Zeilen, COUNT(DISTINCT x) verschiedene Werte', 'SUM, AVG, MIN, MAX rechnen über die Zeilen, die nach WHERE übrig bleiben', '&lt;&gt; bedeutet „ungleich“']),
        tableHtml(R))] };
    },
  };
  const sqb = {
    id: 'b', title: '2. GROUP BY und HAVING',
    build(rng, ctx) {
      const R = ctx.rows;
      const sums = KAT.map((k) => R.filter((r) => r.kat === k).reduce((a, r) => a + r.betrag, 0));
      const cnt = KUNDEN.map((k) => R.filter((r) => r.kunde === k).length);
      const k = rng.pick([2, 3]);
      const having = cnt.filter((c) => c >= k).length;
      return { parts: [part('b', `${code('SELECT Kategorie, SUM(Betrag) AS Umsatz\nFROM Auftrag\nGROUP BY Kategorie;')}<p>Welche Umsätze liefert die Abfrage? (0, wenn eine Kategorie nicht vorkommt – sie erscheint dann gar nicht.)</p>`, [
        ...KAT.map((kt, i) => f.num('s' + i, `Umsatz ${kt}`, sums[i], 1)),
        f.num('h', `Wie viele Zeilen liefert: SELECT Kunde, COUNT(*) FROM Auftrag GROUP BY Kunde HAVING COUNT(*) >= ${k};`, having, 2, { wide: true }),
      ], `<p>GROUP BY bildet eine Gruppe je Wert, die Aggregatfunktion rechnet je Gruppe. HAVING filtert die <em>Gruppen</em> (WHERE filtert vorher die Zeilen).</p>${ul(KUNDEN.map((ku, i) => `${ku}: ${cnt[i]} Aufträge`))}`,
      tableHtml(R))] };
    },
  };
  const REQ = [
    (x) => ['Anzahl der Aufträge je Kunde', [
      'SELECT Kunde, COUNT(*) FROM Auftrag GROUP BY Kunde;',
      'SELECT Kunde, COUNT(*) FROM Auftrag;',
      'SELECT Kunde, SUM(Menge) FROM Auftrag GROUP BY Kunde;',
      'SELECT Kunde, COUNT(*) FROM Auftrag GROUP BY Kategorie;']],
    (x) => ['Summe der Beträge aller erledigten Aufträge', [
      "SELECT SUM(Betrag) FROM Auftrag WHERE Status = 'erledigt';",
      "SELECT COUNT(Betrag) FROM Auftrag WHERE Status = 'erledigt';",
      "SELECT SUM(Betrag) FROM Auftrag WHERE Status = 'offen';",
      "SELECT SUM(Betrag) FROM Auftrag HAVING Status = 'erledigt';"]],
    (x) => [`Alle Aufträge mit einem Betrag über ${x} EUR, der höchste zuerst`, [
      `SELECT * FROM Auftrag WHERE Betrag > ${x} ORDER BY Betrag DESC;`,
      `SELECT * FROM Auftrag WHERE Betrag > ${x} ORDER BY Betrag ASC;`,
      `SELECT * FROM Auftrag WHERE Betrag >= ${x} ORDER BY Betrag DESC;`,
      `SELECT * FROM Auftrag WHERE Betrag > ${x} ORDER BY Menge DESC;`]],
    (x) => ['Kunden mit mehr als zwei Aufträgen', [
      'SELECT Kunde FROM Auftrag GROUP BY Kunde HAVING COUNT(*) > 2;',
      'SELECT Kunde FROM Auftrag WHERE COUNT(*) > 2 GROUP BY Kunde;',
      'SELECT Kunde FROM Auftrag GROUP BY Kunde HAVING COUNT(*) >= 2;',
      'SELECT DISTINCT Kunde FROM Auftrag WHERE Menge > 2;']],
    (x) => ['Durchschnittlicher Betrag je Kategorie', [
      'SELECT Kategorie, AVG(Betrag) FROM Auftrag GROUP BY Kategorie;',
      'SELECT Kategorie, SUM(Betrag) FROM Auftrag GROUP BY Kategorie;',
      'SELECT AVG(Betrag) FROM Auftrag;',
      'SELECT Kategorie, AVG(Betrag) FROM Auftrag ORDER BY Kategorie;']],
  ];
  const sqc = {
    id: 'c', title: '3. Passende Abfrage wählen',
    build(rng) {
      const reqs = rng.sample(REQ, 3).map((r) => r(rng.step(200, 600, 50)));
      return { parts: [part('c', '<p>Welche Abfrage erfüllt die Anforderung?</p>', reqs.map((q, i) => {
        const opts = rng.shuffle(q[1]);
        return f.select('r' + i, q[0], opts, opts.indexOf(q[1][0]), 2);
      }), '<p>Typische Fehler: Aggregat ohne GROUP BY, WHERE statt HAVING bei Bedingungen auf COUNT/SUM, &gt; statt &gt;=, falsche Sortierrichtung (DESC = absteigend).</p>')] };
    },
  };
  AP1.registerSet({
    id: 'training-sql', kind: 'training', order: 145,
    title: 'Training: SQL',
    subtitle: 'Ergebnisse von SELECT-Abfragen bestimmen, GROUP BY und HAVING, passende Abfrage wählen',
    context(rng) { return { rows: makeTable(rng) }; },
    intro(ctx) { return `<p>Alle Aufgaben beziehen sich auf dieselbe Tabelle <strong>Auftrag</strong> mit ${ctx.rows.length} Datensätzen. Sie wird bei jeder Aufgabe angezeigt.</p>`; },
    tasks: [sqa, sqb, sqc],
  });

  // ================================================================ Programmabläufe
  const pa = {
    id: 'a', title: '1. Zählschleife',
    build(rng) {
      const a = rng.int(1, 5), b = rng.int(18, 40), s = rng.pick([1, 2, 3]), k = rng.pick([2, 3, 4, 5]);
      let sum = 0, cnt = 0, it = 0;
      for (let i = a; i <= b; i += s) { it++; if (i % k === 0) { sum += i; cnt++; } }
      return { parts: [part('a', code(`summe = 0\nanzahl = 0\nFÜR i VON ${a} BIS ${b} SCHRITT ${s}\n    WENN i MOD ${k} = 0 DANN\n        summe = summe + i\n        anzahl = anzahl + 1\n    ENDE WENN\nENDE FÜR`) + '<p>MOD liefert den Rest einer ganzzahligen Division. Welche Werte haben die Variablen am Ende?</p>', [
        f.num('it', 'Wie oft wird der Schleifenkörper durchlaufen?', it, 1),
        f.num('a', 'anzahl', cnt, 1), f.num('s', 'summe', sum, 2),
      ], `<p>i nimmt die Werte ${a}, ${a + s}, ${a + 2 * s} … bis höchstens ${b} an (${it} Durchläufe). Durch ${k} teilbar sind: ${(() => { const v = []; for (let i = a; i <= b; i += s) if (i % k === 0) v.push(i); return v.join(', ') || '–'; })()} → anzahl = ${cnt}, summe = ${sum}.</p>`)] };
    },
  };
  const pb = {
    id: 'b', title: '2. Verzweigungen',
    build(rng) {
      const m1 = rng.pick([50, 100]), m2 = rng.pick([10, 20]), p1 = rng.pick([1.5, 2, 2.5]), p2 = rng.pick([3, 3.5, 4]), p3 = rng.pick([4.5, 5, 6]);
      const g = rng.pick([100, 150, 200]), rab = rng.pick([0.9, 0.95]);
      const fn = (menge, stamm) => {
        const e = menge >= m1 ? p1 : menge >= m2 ? p2 : p3;
        let gC = Math.round(menge * e * 100);
        if (stamm && gC > g * 100) gC = Math.round(gC * rab);
        return gC / 100;
      };
      const calls = [[rng.int(m1, m1 + 60), rng.chance(0.5)], [rng.int(m2, m1 - 1), true], [rng.int(1, m2 - 1), rng.chance(0.5)], [m2, rng.chance(0.5)]];
      const pick = rng.sample(calls, 3);
      const src = `FUNKTION preis(menge, stammkunde)\n    WENN menge >= ${m1} DANN\n        einzel = ${num(p1)}\n    SONST WENN menge >= ${m2} DANN\n        einzel = ${num(p2)}\n    SONST\n        einzel = ${num(p3)}\n    ENDE WENN\n    gesamt = menge * einzel\n    WENN stammkunde UND gesamt > ${g} DANN\n        gesamt = gesamt * ${num(rab)}\n    ENDE WENN\n    RÜCKGABE gesamt`;
      return { parts: [part('b', code(src) + '<p>Welche Rückgabewerte liefern die Aufrufe? (zwei Nachkommastellen)</p>',
        pick.map((c, i) => f.num('c' + i, `preis(${c[0]}, ${c[1] ? 'WAHR' : 'FALSCH'})`, fn(c[0], c[1]), 2, { tol: 0.01 })),
        ul(pick.map((c) => { const e = c[0] >= m1 ? p1 : c[0] >= m2 ? p2 : p3; const gs = c[0] * e; return `preis(${c[0]}, ${c[1] ? 'WAHR' : 'FALSCH'}): einzel = ${num(e)}, gesamt = ${num(gs)}${c[1] && gs > g ? ` > ${g} und Stammkunde → × ${num(rab)} = ${num(fn(c[0], c[1]))}` : ''} → <strong>${num(fn(c[0], c[1]))}</strong>`; })) + '<p>Achtung bei Grenzwerten: „&gt;=“ schließt den Grenzwert ein.</p>')] };
    },
  };
  const pc = {
    id: 'c', title: '3. Lineare Suche',
    build(rng) {
      const len = rng.int(6, 9);
      const arr = rng.sample(Array.from({ length: 60 }, (_, i) => i + 3), len);
      const found = rng.chance(0.6);
      const target = found ? arr[rng.int(0, len - 1)] : rng.pick(Array.from({ length: 60 }, (_, i) => i + 3).filter((x) => !arr.includes(x)));
      const idx = arr.indexOf(target);
      const cmp = found ? idx + 1 : len;
      const src = `FUNKTION suche(liste, ziel)\n    i = 0\n    SOLANGE i < LÄNGE(liste) UND liste[i] <> ziel\n        i = i + 1\n    ENDE SOLANGE\n    WENN i = LÄNGE(liste) DANN\n        RÜCKGABE -1\n    SONST\n        RÜCKGABE i\n    ENDE WENN`;
      return { parts: [part('c', code(src) + `<p>Aufruf: <code>suche([${arr.join(', ')}], ${target})</code>. Der Index beginnt bei 0. Ist die erste Bedingung falsch, wird die zweite nicht mehr geprüft.</p>`, [
        f.num('r', 'Rückgabewert', found ? idx : -1, 2),
        f.num('v', 'Wie oft wird „liste[i] <> ziel“ ausgewertet?', cmp, 2),
      ], `<p>${found ? `Der Wert ${target} steht an Index ${idx}. Verglichen werden die Elemente an den Indizes 0 bis ${idx} (${cmp} Vergleiche), dann bricht die Schleife ab.` : `Der Wert ${target} kommt nicht vor. Alle ${len} Elemente werden verglichen; danach ist i = ${len}, die erste Bedingung ist falsch, und es wird -1 zurückgegeben.`}</p>`)] };
    },
  };
  const pd = {
    id: 'd', title: '4. Kopfgesteuerte Schleife',
    build(rng) {
      const s = rng.int(2, 6), fct = rng.pick([2, 3]), c = rng.int(-1, 4), g = rng.pick([50, 100, 200, 500]);
      let x = s, n = 0;
      while (x < g) { x = x * fct + c; n++; }
      const steps = (() => { const v = [s]; let y = s; while (y < g) { y = y * fct + c; v.push(y); } return v; })();
      return { parts: [part('d', code(`x = ${s}\nn = 0\nSOLANGE x < ${g}\n    x = x * ${fct} ${c < 0 ? '-' : '+'} ${Math.abs(c)}\n    n = n + 1\nENDE SOLANGE\nAUSGABE x, n`) + '<p>Welche Werte werden ausgegeben?</p>', [
        f.num('x', 'x', x, 2), f.num('n', 'n', n, 2),
      ], `<p>Werte von x: ${steps.join(' → ')}. Die Bedingung wird vor jedem Durchlauf geprüft; sobald x ≥ ${g} ist, endet die Schleife nach ${n} Durchläufen.</p>`)] };
    },
  };
  AP1.registerSet({
    id: 'training-programm', kind: 'training', order: 150,
    title: 'Training: Programmabläufe',
    subtitle: 'Schreibtischtests mit Schleifen, Verzweigungen und Suche in Pseudocode',
    intro() { return '<p>Gehen Sie den Pseudocode Schritt für Schritt durch und notieren Sie sich die Werte der Variablen (Schreibtischtest).</p>'; },
    tasks: [pa, pb, pc, pd],
  });
})();
