/* Themen-Training: Kunden, Arbeitsplatz & Wirtschaft. Jede Runde erzeugt neue Aufgaben. */
(function () {
  'use strict';
  const { f, util } = AP1;
  const { fmt } = util;
  const ul = (items) => '<ul>' + items.map((i) => `<li>${i}</li>`).join('') + '</ul>';
  const part = (id, prompt, fields, explanation, figure) => ({ id, label: '', prompt, fields, explanation, figure });
  const TF = ['richtig', 'falsch'];
  const tfFields = (items, prefix) => items.map((x, i) => f.select(prefix + i, x[0], TF, x[1] ? 0 : 1, 1));
  const tfExplain = (items) => ul(items.map((x) => `<strong>${x[1] ? 'Richtig' : 'Falsch'}:</strong> ${x[0]}${x[2] ? ` – ${x[2]}` : ''}`));
  const assign = (items, opts, prefix) => items.map((x, i) => f.select(prefix + i, x[0], opts, opts.indexOf(x[1]), 1));
  const assignExplain = (items) => ul(items.map((x) => `${x[0]} → <strong>${x[1]}</strong>`));

  // ================================================================ 1. Ergonomie
  const ERGO_TF = [
    ['Die oberste Bildschirmzeile sollte etwa auf oder leicht unter Augenhöhe liegen.', true, 'So bleibt der Kopf leicht geneigt und der Nacken entspannt.'],
    ['Der Sehabstand zum Bildschirm sollte etwa 50 bis 80 cm betragen.', true, 'Bei sehr großen Bildschirmen darf er größer sein.'],
    ['Ideal ist es, den Bildschirm direkt vor ein Fenster zu stellen, damit viel Tageslicht auf den Arbeitsplatz fällt.', false, 'Das blendet. Die Blickrichtung sollte parallel zur Fensterfront verlaufen.'],
    ['Beim Tippen sollten die Unterarme etwa waagerecht liegen, der Winkel zwischen Ober- und Unterarm mindestens 90° betragen.', true, ''],
    ['Die Füße sollten flach auf dem Boden stehen; reicht das nicht, hilft eine Fußstütze.', true, ''],
    ['Ein Notebook ohne externe Tastatur, Maus und Bildschirm eignet sich gut für dauerhafte Bildschirmarbeit.', false, 'Bildschirm und Tastatur sind nicht getrennt einstellbar – für Dauerarbeit braucht man Dockingstation, externen Monitor und Tastatur.'],
    ['Regelmäßige Kurzpausen oder Tätigkeitswechsel entlasten Augen und Rücken.', true, ''],
    ['Die Anforderungen an Bildschirmarbeitsplätze sind in der Arbeitsstättenverordnung (ArbStättV) geregelt.', true, 'Konkretisiert u. a. in der Technischen Regel ASR A6 „Bildschirmarbeit“.'],
    ['Dunkle Schrift auf hellem Hintergrund (Positivdarstellung) gilt als augenschonend, weil Spiegelungen weniger stören.', true, ''],
    ['Ein Bürostuhl muss nur in der Höhe verstellbar sein.', false, 'Er sollte u. a. auch eine verstellbare Rückenlehne und eine stabile Fünf-Rollen-Basis haben.'],
  ];
  const wia = {
    id: 'a', title: '1. Ergonomie am Bildschirmarbeitsplatz',
    build(rng) {
      const items = rng.sample(ERGO_TF, 6);
      return { parts: [part('a', '<p>Sind die Aussagen richtig oder falsch?</p>', tfFields(items, 'e'), tfExplain(items))] };
    },
  };

  // ================================================================ 2. Marktformen
  const MARKETS = ['Polypol', 'Angebotsoligopol', 'Angebotsmonopol', 'Nachfrageoligopol', 'Nachfragemonopol', 'Bilaterales Oligopol', 'Bilaterales Monopol'];
  const MARKET_ITEMS = [
    ['Sehr viele Onlinehändler verkaufen USB-Sticks an sehr viele Privatkunden.', 'Polypol'],
    ['Drei große Hersteller teilen sich den Markt für Grafikchips, Käufer gibt es sehr viele.', 'Angebotsoligopol'],
    ['Ein Unternehmen hält das Patent und ist der einzige Anbieter einer Spezialsoftware, viele Firmen fragen sie nach.', 'Angebotsmonopol'],
    ['Viele kleine Zulieferer bieten Bauteile an, abgenommen werden sie nur von wenigen großen Autoherstellern.', 'Nachfrageoligopol'],
    ['Viele Firmen bewerben sich um einen Auftrag, Auftraggeber ist nur eine einzige Behörde.', 'Nachfragemonopol'],
    ['Wenige Flugzeughersteller verkaufen an wenige große Fluggesellschaften.', 'Bilaterales Oligopol'],
    ['Ein einziger Hersteller von Spezialtechnik verkauft an einen einzigen Abnehmer, das Militär des Landes.', 'Bilaterales Monopol'],
  ];
  const wib = {
    id: 'b', title: '2. Marktformen',
    build(rng) {
      const items = rng.sample(MARKET_ITEMS, 4);
      return { parts: [part('b', '<p>Welche Marktform liegt vor?</p>', assign(items, MARKETS, 'm'),
        assignExplain(items) + `<table class="data"><thead><tr><th>Anbieter ↓ / Nachfrager →</th><th>viele</th><th>wenige</th><th>einer</th></tr></thead><tbody>
          <tr><th>viele</th><td>Polypol</td><td>Nachfrageoligopol</td><td>Nachfragemonopol</td></tr>
          <tr><th>wenige</th><td>Angebotsoligopol</td><td>Bilaterales Oligopol</td><td>–</td></tr>
          <tr><th>einer</th><td>Angebotsmonopol</td><td>–</td><td>Bilaterales Monopol</td></tr></tbody></table>`)] };
    },
  };

  // ================================================================ 3. Kommunikation mit Kunden
  const SIDES = ['Sachinhalt', 'Selbstkundgabe', 'Beziehung', 'Appell'];
  const MESSAGES = [
    ['„Der Drucker druckt schon wieder nicht!“', ['Der Drucker funktioniert gerade nicht.', 'Ich bin genervt und stehe unter Zeitdruck.', 'Sie haben das beim letzten Mal nicht ordentlich repariert.', 'Kümmern Sie sich sofort darum!']],
    ['„Bei Ihrem Mitbewerber ist der Support auch nachts erreichbar.“', ['Ein anderer Anbieter bietet einen Nachtsupport an.', 'Ich bin unzufrieden mit den Erreichbarkeitszeiten.', 'Sie bieten weniger als die Konkurrenz.', 'Bieten Sie auch einen Nachtsupport an!']],
    ['„Das Angebot liegt seit zwei Wochen bei Ihnen.“', ['Das Angebot wurde vor zwei Wochen verschickt.', 'Ich warte ungeduldig auf eine Entscheidung.', 'Sie nehmen uns als Lieferanten nicht ernst.', 'Entscheiden Sie sich endlich!']],
    ['„Die neue Software ist ziemlich kompliziert.“', ['Die Bedienung der Software hat viele Schritte.', 'Ich fühle mich unsicher und überfordert.', 'Sie haben uns nicht gut genug eingewiesen.', 'Bieten Sie uns eine Schulung an!']],
  ];
  const QUESTIONS = ['offene Frage', 'geschlossene Frage', 'Alternativfrage', 'Suggestivfrage'];
  const Q_ITEMS = [
    ['„Wie arbeiten Ihre Mitarbeitenden heute mit den Kundendaten?“', QUESTIONS[0]],
    ['„Welche Anforderungen hat Ihr Team an das neue System?“', QUESTIONS[0]],
    ['„Haben Sie den Rechner schon neu gestartet?“', QUESTIONS[1]],
    ['„Ist die Fehlermeldung seit dem Update aufgetreten?“', QUESTIONS[1]],
    ['„Passt Ihnen der Termin am Dienstag oder lieber am Donnerstag?“', QUESTIONS[2]],
    ['„Möchten Sie die Geräte kaufen oder leasen?“', QUESTIONS[2]],
    ['„Sie wollen doch sicher auch die Premium-Wartung, oder?“', QUESTIONS[3]],
    ['„Sie sind doch bestimmt mit unserem Service zufrieden?“', QUESTIONS[3]],
  ];
  const wic = {
    id: 'c', title: '3. Kommunikation mit Kunden',
    build(rng) {
      const [msg, sides] = rng.pick(MESSAGES);
      const order = rng.shuffle([0, 1, 2, 3]);
      const q = rng.sample(Q_ITEMS, 3);
      return { parts: [
        part('a', `<p>Ein Kunde sagt am Telefon: <strong>${msg}</strong></p><p>Ordnen Sie die möglichen Deutungen den Seiten des Vier-Seiten-Modells (Schulz von Thun) zu.</p>`,
          order.map((k, i) => f.select('s' + i, sides[k], SIDES, k, 1)),
          ul(order.map((k) => `${sides[k]} → <strong>${SIDES[k]}</strong>`)) + '<p>Jede Nachricht hat vier Seiten: was gesagt wird (<strong>Sachinhalt</strong>), was der Sprecher über sich verrät (<strong>Selbstkundgabe</strong>), wie er zum Gegenüber steht (<strong>Beziehung</strong>) und wozu er es veranlassen will (<strong>Appell</strong>). Im Kundengespräch hilft es, ruhig auf der Sachebene zu antworten und den Appell aufzugreifen.</p>'),
        part('b', '<p>Um welche Frageart handelt es sich?</p>', assign(q, QUESTIONS, 'q'),
          assignExplain(q) + '<p>Offene Fragen (W-Fragen) eignen sich für die Bedarfsermittlung, geschlossene Fragen für die gezielte Fehlersuche. Suggestivfragen wirken manipulativ und sollten vermieden werden.</p>'),
      ] };
    },
  };

  // ================================================================ 4. Prüfzeichen und Umweltlabel
  const LABELS = ['CE-Kennzeichnung', 'GS-Zeichen', 'Blauer Engel', 'Energy Star', 'TCO Certified', 'EU-Energielabel', 'Durchgestrichene Mülltonne'];
  const LABEL_ITEMS = [
    ['Der Hersteller erklärt selbst, dass das Produkt die geltenden EU-Vorschriften erfüllt – kein Qualitätssiegel.', LABELS[0]],
    ['„Geprüfte Sicherheit“ – vergeben von einer unabhängigen Prüfstelle.', LABELS[1]],
    ['Umweltzeichen der Bundesregierung für besonders umweltfreundliche Produkte.', LABELS[2]],
    ['Ursprünglich US-amerikanisches Label für energieeffiziente Bürogeräte.', LABELS[3]],
    ['Nachhaltigkeitszertifikat für IT-Produkte, das auch Ergonomie und soziale Bedingungen in der Herstellung prüft.', LABELS[4]],
    ['Zeigt die Energieeffizienzklasse von A bis G, z. B. bei Monitoren.', LABELS[5]],
    ['Das Gerät darf nicht in den Hausmüll, sondern muss getrennt als Elektroschrott entsorgt werden.', LABELS[6]],
  ];
  const GREEN_TF = [
    ['Gebrauchte, professionell aufbereitete Geräte (Refurbished) können die Umweltbilanz verbessern, weil keine neue Herstellung nötig ist.', true, ''],
    ['Bei IT-Geräten entsteht ein großer Teil der Umweltbelastung schon bei der Herstellung.', true, 'Deshalb ist eine lange Nutzungsdauer wichtig.'],
    ['Händler von Elektrogeräten müssen unter bestimmten Bedingungen Altgeräte kostenlos zurücknehmen.', true, 'Geregelt im Elektro- und Elektronikgerätegesetz (ElektroG).'],
    ['Ein Gerät im Stand-by-Betrieb verbraucht keinen Strom.', false, 'Auch im Stand-by fließt Strom – über das Jahr kommt einiges zusammen.'],
  ];
  const wid = {
    id: 'd', title: '4. Prüfzeichen und Green IT',
    build(rng) {
      const l = rng.sample(LABEL_ITEMS, 4);
      const g = rng.sample(GREEN_TF, 2);
      return { parts: [
        part('a', '<p>Welches Zeichen bzw. Label wird beschrieben?</p>', assign(l, LABELS, 'l'), assignExplain(l)),
        part('b', '<p>Sind die Aussagen richtig oder falsch?</p>', tfFields(g, 'g'), tfExplain(g)),
      ] };
    },
  };

  // ================================================================ 5. IT-Support und SLA
  const LEVELS = ['First-Level-Support', 'Second-Level-Support', 'Third-Level-Support'];
  const LEVEL_ITEMS = [
    ['Nimmt Anfragen an, erfasst sie im Ticketsystem und löst Standardfälle wie das Zurücksetzen eines Passworts.', LEVELS[0]],
    ['Fachleute übernehmen Fälle, die der erste Kontakt nicht lösen konnte, z. B. komplexe Netzwerkprobleme.', LEVELS[1]],
    ['Hersteller oder Entwickler beheben einen Fehler im Programmcode.', LEVELS[2]],
    ['Ist zentrale Anlaufstelle (Single Point of Contact) für alle Anwender.', LEVELS[0]],
  ];
  const wie = {
    id: 'e', title: '5. IT-Support und Verfügbarkeit (SLA)',
    build(rng) {
      const lv = rng.sample(LEVEL_ITEMS, 3);
      const avail = rng.pick([99, 99.5, 99.8, 99.9, 99.95]);
      const year = rng.chance(0.5);
      const hours = year ? 365 * 24 : 30 * 24;
      const down = hours * (100 - avail) / 100;
      const ans = year ? Math.round(down * 100) / 100 : Math.round(down * 60 * 10) / 10;
      const unit = year ? 'Stunden' : 'Minuten';
      return { parts: [
        part('a', '<p>Welche Support-Stufe ist gemeint?</p>', assign(lv, LEVELS, 'l'), assignExplain(lv)),
        part('b', `<p>Im Service Level Agreement (SLA) mit einem Rechenzentrum ist eine Verfügbarkeit von <strong>${fmt(avail)} %</strong> ${year ? 'pro Jahr (365 Tage)' : 'pro Monat (30 Tage)'} vereinbart. Der Betrieb läuft rund um die Uhr.</p>`, [
          f.num('d', `Wie lange darf das System höchstens ausfallen? (in ${unit}${year ? ', zwei Nachkommastellen' : ', eine Nachkommastelle'})`, ans, 2, { unit, tol: year ? 0.01 : 0.1 }),
        ], `<p>${year ? '365 × 24' : '30 × 24'} = ${fmt(hours)} Stunden; erlaubte Ausfallzeit: ${fmt(hours)} h × ${fmt(Math.round((100 - avail) * 100) / 100)} % = ${fmt(Math.round(down * 10000) / 10000)} h${year ? '' : ` = ${fmt(Math.round(down * 600) / 10)} Minuten`} → <strong>${fmt(ans)} ${unit}</strong>.</p>`),
      ] };
    },
  };

  AP1.registerSet({
    id: 'training-wirtschaft', kind: 'training', order: 165,
    title: 'Training: Kunden, Arbeitsplatz & Wirtschaft',
    subtitle: 'Ergonomie, Marktformen, Kundenkommunikation und Fragetechnik, Prüfzeichen und Green IT, Support und SLA',
    tasks: [wia, wib, wic, wid, wie],
  });
})();
