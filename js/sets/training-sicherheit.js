/* Themen-Trainings: IT-Sicherheit sowie Datenschutz & Recht. Jede Runde erzeugt neue Aufgaben. */
(function () {
  'use strict';
  const { f, util } = AP1;
  const { fmt, eur } = util;
  const ul = (items) => '<ul>' + items.map((i) => `<li>${i}</li>`).join('') + '</ul>';
  const part = (id, prompt, fields, explanation, figure) => ({ id, label: '', prompt, fields, explanation, figure });
  const TF = ['richtig', 'falsch'];
  const tfFields = (items, prefix) => items.map((x, i) => f.select(prefix + i, x[0], TF, x[1] ? 0 : 1, 1));
  const tfExplain = (items) => ul(items.map((x) => `<strong>${x[1] ? 'Richtig' : 'Falsch'}:</strong> ${x[0]}${x[2] ? ` – ${x[2]}` : ''}`));
  /** Zuordnungsaufgabe: items = [Text, Antwort], opts = Antwortliste */
  const assign = (items, opts, prefix) => items.map((x, i) => f.select(prefix + i, x[0], opts, opts.indexOf(x[1]), 1));
  const assignExplain = (items) => ul(items.map((x) => `${x[0]} → <strong>${x[1]}</strong>`));

  // ================================================================ IT-Sicherheit
  const GOALS = ['Vertraulichkeit', 'Integrität', 'Verfügbarkeit', 'Authentizität'];
  const GOAL_ITEMS = [
    ['Festplattenverschlüsselung auf allen Notebooks', 'Vertraulichkeit'],
    ['Unterbrechungsfreie Stromversorgung (USV) für den Server', 'Verfügbarkeit'],
    ['Hashwert prüfen, bevor eine heruntergeladene Datei installiert wird', 'Integrität'],
    ['Digitale Signatur, mit der der Empfänger den Absender sicher feststellen kann', 'Authentizität'],
    ['Tägliche Datensicherung auf ein externes System', 'Verfügbarkeit'],
    ['Zugriffsrechte nach dem Need-to-know-Prinzip', 'Vertraulichkeit'],
    ['Ein Angreifer ändert unbemerkt die Kontonummer in einer Rechnung', 'Integrität'],
    ['Ein DDoS-Angriff legt den Webshop lahm', 'Verfügbarkeit'],
    ['Ein Besucher liest vertrauliche Gehaltsdaten auf einem fremden Bildschirm mit', 'Vertraulichkeit'],
    ['Zwei-Faktor-Anmeldung stellt sicher, dass sich wirklich die berechtigte Person anmeldet', 'Authentizität'],
    ['Das Zertifikat eines Webservers bestätigt, dass die Seite wirklich zur Bank gehört', 'Authentizität'],
    ['Blickschutzfilter auf dem Notebook-Display', 'Vertraulichkeit'],
    ['Zweite Internetanbindung über einen anderen Anbieter', 'Verfügbarkeit'],
    ['Prüfsummen erkennen, ob eine Datei bei der Übertragung verändert wurde', 'Integrität'],
  ];
  const sea = {
    id: 'a', title: '1. Schutzziele zuordnen',
    build(rng) {
      const items = rng.sample(GOAL_ITEMS, 6);
      return { parts: [part('a', '<p>Welches Schutzziel ist jeweils hauptsächlich betroffen bzw. wird durch die Maßnahme unterstützt?</p>', assign(items, GOALS, 'z'),
        assignExplain(items) + ul(['<strong>Vertraulichkeit</strong>: nur Berechtigte können Daten lesen', '<strong>Integrität</strong>: Daten sind vollständig und unverändert', '<strong>Verfügbarkeit</strong>: Systeme und Daten sind nutzbar, wenn sie gebraucht werden', '<strong>Authentizität</strong>: Absender bzw. Kommunikationspartner ist echt']))] };
    },
  };

  const ATTACKS = [
    ['Gefälschte E-Mails im Namen einer Bank locken Empfänger auf eine nachgemachte Anmeldeseite.', 'Phishing'],
    ['Schadsoftware verschlüsselt alle Dateien und verlangt Lösegeld für den Schlüssel.', 'Ransomware'],
    ['Ein scheinbar nützliches Programm installiert im Hintergrund unbemerkt eine Hintertür.', 'Trojaner'],
    ['Ein Schadprogramm verbreitet sich selbstständig über Sicherheitslücken von Rechner zu Rechner.', 'Wurm'],
    ['Software zeichnet unbemerkt alle Tastatureingaben auf, z. B. Passwörter.', 'Keylogger'],
    ['Viele gekaperte Rechner überlasten gleichzeitig einen Webserver mit Anfragen.', 'DDoS-Angriff'],
    ['Ein Angreifer schaltet sich im öffentlichen WLAN zwischen Notebook und Router und liest den Datenverkehr mit.', 'Man-in-the-Middle-Angriff'],
    ['Ein Programm probiert automatisiert alle möglichen Passwörter durch.', 'Brute-Force-Angriff'],
    ['Ein Anrufer gibt sich als IT-Support aus und bittet einen Mitarbeiter um sein Passwort.', 'Social Engineering'],
    ['Über ein Eingabefeld einer Webseite wird Datenbankcode eingeschleust, um fremde Datensätze auszulesen.', 'SQL-Injection'],
    ['Software späht das Surfverhalten aus und sendet die Daten unbemerkt an Dritte.', 'Spyware'],
    ['Schadsoftware nistet sich tief im System ein und verbirgt ihre eigene Existenz vor Virenscannern.', 'Rootkit'],
  ];
  const seb = {
    id: 'b', title: '2. Angriffe und Schadsoftware erkennen',
    build(rng) {
      const items = rng.sample(ATTACKS, 5);
      return { parts: [part('b', '<p>Um welche Angriffsart bzw. Schadsoftware handelt es sich?</p>', assign(items, ATTACKS.map((x) => x[1]), 'g'), assignExplain(items))] };
    },
  };

  const PAIRS = [['Anna', 'Ben'], ['Cem', 'Dana'], ['Elif', 'Finn'], ['Greta', 'Hamid'], ['Ida', 'Jonas']];
  const CRYPTO_TF = [
    ['Bei symmetrischer Verschlüsselung verwenden Sender und Empfänger denselben Schlüssel.', true, 'Problem: Der Schlüssel muss vorher sicher ausgetauscht werden.'],
    ['Asymmetrische Verfahren sind schneller als symmetrische, deshalb werden große Datenmengen asymmetrisch verschlüsselt.', false, 'Umgekehrt: Asymmetrische Verfahren sind deutlich langsamer.'],
    ['Bei hybrider Verschlüsselung (z. B. TLS) wird ein symmetrischer Sitzungsschlüssel mithilfe asymmetrischer Verfahren ausgetauscht.', true, 'So verbindet man den sicheren Schlüsselaustausch mit schneller Verschlüsselung.'],
    ['Aus einem Hashwert lässt sich die ursprüngliche Datei wiederherstellen.', false, 'Hashfunktionen sind Einwegfunktionen.'],
    ['Schon eine winzige Änderung an einer Datei ergibt einen völlig anderen Hashwert.', true, 'Deshalb eignen sich Hashwerte zur Integritätsprüfung.'],
    ['Ein öffentlicher Schlüssel darf bedenkenlos weitergegeben werden.', true, 'Geheim bleiben muss nur der private Schlüssel.'],
    ['Eine digitale Signatur verhindert, dass eine Nachricht unterwegs mitgelesen wird.', false, 'Sie sichert Integrität und Authentizität, nicht die Vertraulichkeit – dafür muss zusätzlich verschlüsselt werden.'],
    ['AES ist ein symmetrisches, RSA ein asymmetrisches Verfahren.', true, ''],
  ];
  const sec = {
    id: 'c', title: '3. Verschlüsselung und Signatur',
    build(rng) {
      const [a, b] = rng.pick(PAIRS);
      const keys = [`öffentlichen Schlüssel von ${a}`, `privaten Schlüssel von ${a}`, `öffentlichen Schlüssel von ${b}`, `privaten Schlüssel von ${b}`];
      const qs = [
        [`${a} verschlüsselt die Nachricht mit dem …`, 2],
        [`${b} entschlüsselt die Nachricht mit dem …`, 3],
        [`${a} signiert die Nachricht mit dem …`, 1],
        [`${b} prüft die Signatur mit dem …`, 0],
      ];
      const tf = rng.sample(CRYPTO_TF, 3);
      return { parts: [
        part('a', `<p>${a} schickt ${b} eine vertrauliche Nachricht. Sie nutzen ein asymmetrisches Verfahren und haben ihre öffentlichen Schlüssel ausgetauscht. ${a} verschlüsselt und signiert die Nachricht.</p>`,
          qs.map((q, i) => f.select('k' + i, q[0], keys, q[1], 1)),
          `<p><strong>Verschlüsseln</strong> mit dem öffentlichen Schlüssel des <em>Empfängers</em> – nur dessen privater Schlüssel kann entschlüsseln. <strong>Signieren</strong> mit dem eigenen privaten Schlüssel (genauer: der Hashwert wird damit verschlüsselt) – jeder kann mit dem öffentlichen Schlüssel des <em>Absenders</em> prüfen.</p>`),
        part('b', '<p>Sind die Aussagen richtig oder falsch?</p>', tfFields(tf, 't'), tfExplain(tf)),
      ] };
    },
  };

  const CONTROL = ['Zutrittskontrolle', 'Zugangskontrolle', 'Zugriffskontrolle'];
  const CONTROL_ITEMS = [
    ['Transponder-Schließsystem am Serverraum', 'Zutrittskontrolle'],
    ['Anmeldung am PC mit Passwort und zweitem Faktor', 'Zugangskontrolle'],
    ['Azubis dürfen den Ordner „Personal“ nicht öffnen', 'Zugriffskontrolle'],
    ['Besucher werden am Empfang registriert und begleitet', 'Zutrittskontrolle'],
    ['Automatische Bildschirmsperre nach fünf Minuten', 'Zugangskontrolle'],
    ['Schreibrechte auf die Kundendatenbank nur für den Vertrieb', 'Zugriffskontrolle'],
    ['Videoüberwachung am Eingang des Rechenzentrums', 'Zutrittskontrolle'],
    ['Benutzerkonto wird nach mehreren Fehlversuchen gesperrt', 'Zugangskontrolle'],
  ];
  const TOM = [
    ['Firewall', 'technisch'], ['Schulung der Mitarbeitenden zum Erkennen von Phishing', 'organisatorisch'], ['Clean-Desk-Richtlinie', 'organisatorisch'],
    ['Virenschutzprogramm', 'technisch'], ['Schriftlich festgelegte Passwortrichtlinie', 'organisatorisch'], ['Festplattenverschlüsselung', 'technisch'],
    ['Vier-Augen-Prinzip bei Überweisungen', 'organisatorisch'], ['Automatische Updates', 'technisch'], ['Notfallplan mit Ansprechpartnern', 'organisatorisch'],
    ['Zwei-Faktor-Authentisierung', 'technisch'],
  ];
  const sed = {
    id: 'd', title: '4. Zutritt, Zugang, Zugriff und TOM',
    build(rng) {
      const c = rng.sample(CONTROL_ITEMS, 4);
      const t = rng.sample(TOM, 4);
      return { parts: [
        part('a', '<p>Ordnen Sie die Maßnahmen zu.</p>', assign(c, CONTROL, 'c'),
          assignExplain(c) + ul(['<strong>Zutritt</strong>: räumlich – wer kommt in den Raum?', '<strong>Zugang</strong>: wer kann das IT-System benutzen (Anmeldung)?', '<strong>Zugriff</strong>: wer darf welche Daten lesen oder ändern (Rechte)?'])),
        part('b', '<p>Handelt es sich um eine technische oder eine organisatorische Maßnahme (TOM)?</p>', assign(t, ['technisch', 'organisatorisch'], 'm'),
          assignExplain(t) + '<p>Technisch = durch Hard- oder Software umgesetzt, organisatorisch = durch Regeln, Abläufe und Schulung.</p>'),
      ] };
    },
  };

  const DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag'];
  const RULE321 = [
    'Mindestens 3 Kopien der Daten, auf 2 verschiedenen Speichermedien, davon 1 Kopie außer Haus',
    '3 Sicherungen pro Tag, 2 davon verschlüsselt, 1 in der Cloud',
    '3 Festplatten im RAID, 2 davon gespiegelt, 1 als Ersatz',
    'Sicherungen 3 Wochen aufbewahren, 2-mal prüfen, 1-mal im Jahr wiederherstellen',
  ];
  const see = {
    id: 'e', title: '5. Datensicherung: voll, differenziell, inkrementell',
    build(rng) {
      const full = rng.step(200, 800, 50);
      const ch = DAYS.map(() => rng.int(4, 30));
      const k = rng.int(2, 5); // Ausfall vor der Sicherung an diesem Tag (Index), d. h. k Tagessicherungen liegen vor
      const failDay = k < 5 ? `am ${DAYS[k]}, bevor die Sicherung des Tages läuft` : 'am Samstag';
      const lastDay = DAYS[k - 1];
      const diffSize = ch.slice(0, k).reduce((s, x) => s + x, 0);
      const incSum = ch.reduce((s, x) => s + x, 0);
      const opts = rng.shuffle(RULE321);
      return {
        intro: `<p>Ein Dateiserver wird am Sonntag vollständig gesichert (${fmt(full)} GB). An den Werktagen wird abends zusätzlich gesichert. Täglich werden andere Dateien geändert bzw. neu angelegt:</p>
          <table class="data"><thead><tr>${DAYS.map((d) => `<th>${d}</th>`).join('')}</tr></thead><tbody><tr>${ch.map((x) => `<td>${x} GB</td>`).join('')}</tr></tbody></table>`,
        parts: [
          part('a', `<p>Der Server fällt ${failDay} aus. Wie viele Sicherungen müssen Sie zurückspielen?</p>`, [
            f.num('i', 'bei inkrementeller Sicherung', 1 + k, 1),
            f.num('d', 'bei differenzieller Sicherung', 2, 1),
          ], `<p><strong>Inkrementell</strong>: Vollsicherung + jede Tagessicherung bis ${lastDay} = 1 + ${k} = <strong>${1 + k}</strong>. <strong>Differenziell</strong>: Vollsicherung + nur die letzte differenzielle Sicherung (${lastDay}) = <strong>2</strong>.</p>`),
          part('b', '<p>Berechnen Sie den Speicherbedarf.</p>', [
            f.num('ds', `Größe der differenziellen Sicherung am ${lastDay}`, diffSize, 2, { unit: 'GB' }),
            f.num('is', 'Summe aller inkrementellen Sicherungen von Montag bis Freitag', incSum, 2, { unit: 'GB' }),
          ], `<p>Differenziell sichert alles, was sich <em>seit der letzten Vollsicherung</em> geändert hat: ${ch.slice(0, k).join(' + ')} = <strong>${diffSize} GB</strong>. Inkrementell sichert nur die Änderungen <em>seit der letzten Sicherung</em>: ${ch.join(' + ')} = <strong>${incSum} GB</strong>.</p>`),
          part('c', '<p>Was besagt die 3-2-1-Regel der Datensicherung?</p>', [f.select('r', '3-2-1-Regel', opts, opts.indexOf(RULE321[0]), 1)],
            `<p>${RULE321[0]} – so überstehen die Daten auch Brand, Diebstahl oder Ransomware am Standort.</p>`),
        ],
      };
    },
  };

  const CHARSETS = [
    ['nur Kleinbuchstaben (26 Zeichen)', 26],
    ['Klein- und Großbuchstaben (52 Zeichen)', 52],
    ['Klein- und Großbuchstaben sowie Ziffern (62 Zeichen)', 62],
    ['Klein- und Großbuchstaben, Ziffern und 32 Sonderzeichen (94 Zeichen)', 94],
  ];
  const big = (n) => n.toLocaleString('de-DE');
  function combosCheck(n, len) {
    const target = BigInt(n) ** BigInt(len);
    return (s) => {
      const t = String(s).replace(/\s/g, '').replace(/hoch/gi, '^').replace(/\*\*/g, '^');
      const m = t.match(/^(\d+)\^(\d+)$/);
      if (m) return BigInt(m[1]) ** BigInt(m[2]) === target;
      const d = t.replace(/\./g, '');
      return /^\d+$/.test(d) && BigInt(d) === target;
    };
  }
  const sef = {
    id: 'f', title: '6. Passwortsicherheit berechnen',
    build(rng) {
      // Kombination mit sinnvoller Dauer (10 Minuten bis rund 10 Jahre)
      let desc, n, len, rate, secs;
      do {
        [desc, n] = rng.pick(CHARSETS);
        len = rng.int(6, 10);
        rate = rng.pick([1e9, 1e10, 5e10, 1e11]);
        secs = Math.pow(n, len) / rate;
      } while (secs < 600 || secs > 3e8);
      const combos = BigInt(n) ** BigInt(len);
      const unit = secs < 2 * 3600 ? ['Minuten', 60, 'Minuten'] : secs < 3 * 86400 ? ['Stunden', 3600, 'Stunden'] : ['Tage', 86400, 'Tagen'];
      const t = secs / unit[1];
      const tR = Math.round(t * 100) / 100;
      const rateTxt = rate === 1e9 ? 'eine Milliarde' : fmt(rate / 1e9) + ' Milliarden';
      return { parts: [
        part('a', `<p>Ein Passwort besteht aus <strong>${len} Zeichen</strong>, erlaubt sind <strong>${desc}</strong>. Ein Angreifer kann mit spezieller Hardware <strong>${rateTxt} Passwörter pro Sekunde</strong> ausprobieren.</p>`, [
          f.text('c', 'Anzahl möglicher Passwörter (z. B. als Potenz „a^b“)', 2, { check: combosCheck(n, len), example: `${n}^${len}`, display: `${n}^${len} = ${big(combos)}` }),
          f.num('t', `Maximale Dauer, um alle Passwörter auszuprobieren (in ${unit[2]}, zwei Nachkommastellen)`, tR, 2, { unit: unit[0], tol: Math.max(0.01, tR * 0.005) }),
        ], `<p>Kombinationen: ${n}<sup>${len}</sup> = ${big(combos)}. Dauer: ${big(combos)} ÷ ${fmt(rate)} = ${fmt(Math.round(secs * 100) / 100)} s = <strong>${fmt(tR)} ${unit[0]}</strong>.</p>`),
        part('b', '<p>Jedes zusätzliche Zeichen macht das Passwort sicherer.</p>', [
          f.num('fz', 'Um welchen Faktor steigt die Anzahl der Kombinationen durch ein Zeichen mehr?', n, 1),
        ], `<p>Faktor = Anzahl der möglichen Zeichen = <strong>${n}</strong>. Länge wirkt im Exponenten – deshalb sind lange Passphrasen besonders sicher.</p>`),
      ] };
    },
  };

  AP1.registerSet({
    id: 'training-sicherheit', kind: 'training', order: 155,
    title: 'Training: IT-Sicherheit',
    subtitle: 'Schutzziele, Angriffsarten, Verschlüsselung und Signatur, Zutritt/Zugang/Zugriff, Datensicherung, Passwörter',
    tasks: [sea, seb, sec, sed, see, sef],
  });

  // ================================================================ Datenschutz & Recht
  const PD = ['keine personenbezogenen Daten', 'personenbezogene Daten', 'besondere Kategorie (Art. 9 DSGVO)'];
  const PD_ITEMS = [
    ['Name und private Anschrift eines Kunden', PD[1]],
    ['Diagnose auf einer Krankmeldung', PD[2]],
    ['IP-Adresse eines Webseitenbesuchers', PD[1]],
    ['Religionszugehörigkeit in der Lohnabrechnung', PD[2]],
    ['Fingerabdruck-Merkmale zur Anmeldung am Zeiterfassungsterminal', PD[2]],
    ['Gewerkschaftszugehörigkeit eines Mitarbeiters', PD[2]],
    ['Umsatz einer Filiale im letzten Quartal', PD[0]],
    ['Durchschnittstemperatur im Serverraum', PD[0]],
    ['Personalnummer mit den zugehörigen Arbeitszeiten', PD[1]],
    ['E-Mail-Adresse der Form vorname.nachname@firma.de', PD[1]],
    ['Anonymisierte Statistik: 12 % der Kunden zahlen per Rechnung', PD[0]],
    ['Ethnische Herkunft einer Bewerberin', PD[2]],
  ];
  const RIGHTS = ['Recht auf Auskunft', 'Recht auf Berichtigung', 'Recht auf Löschung', 'Recht auf Einschränkung der Verarbeitung', 'Recht auf Datenübertragbarkeit', 'Widerspruchsrecht'];
  const RIGHT_ITEMS = [
    ['Eine Kundin möchte wissen, welche Daten das Unternehmen über sie gespeichert hat.', RIGHTS[0]],
    ['Ein Kunde ist umgezogen, im System steht noch die alte Adresse.', RIGHTS[1]],
    ['Ein ehemaliger Kunde verlangt, dass seine Daten entfernt werden, weil der Zweck entfallen ist.', RIGHTS[2]],
    ['Ein Kunde bestreitet die Richtigkeit seiner Daten; bis zur Klärung dürfen sie nur gespeichert, aber nicht genutzt werden.', RIGHTS[3]],
    ['Eine Kundin will ihre Daten in einem gängigen, maschinenlesbaren Format, um zu einem anderen Anbieter zu wechseln.', RIGHTS[4]],
    ['Ein Kunde möchte nicht mehr, dass seine Daten für Werbung genutzt werden.', RIGHTS[5]],
  ];
  const PRINC = ['Zweckbindung', 'Datenminimierung', 'Speicherbegrenzung', 'Richtigkeit', 'Integrität und Vertraulichkeit', 'Transparenz'];
  const PRINC_ITEMS = [
    ['Im Bewerbungsformular wird nur abgefragt, was für die Stelle wirklich nötig ist.', PRINC[1]],
    ['Adressen, die für den Versand erhoben wurden, dürfen nicht ohne Weiteres für Werbung verwendet werden.', PRINC[0]],
    ['Unterlagen abgelehnter Bewerber werden nach einigen Monaten gelöscht.', PRINC[2]],
    ['Personaldaten werden verschlüsselt gespeichert, nur Berechtigte haben Zugriff.', PRINC[4]],
    ['Eine Datenschutzerklärung beschreibt verständlich, welche Daten wofür verarbeitet werden.', PRINC[5]],
    ['Veraltete Kundendaten werden regelmäßig geprüft und korrigiert.', PRINC[3]],
  ];
  const ra = {
    id: 'a', title: '1. Personenbezogene Daten',
    build(rng) {
      const items = rng.sample(PD_ITEMS, 5);
      return { parts: [part('a', '<p>Ordnen Sie die Daten ein.</p>', assign(items, PD, 'd'),
        assignExplain(items) + '<p><strong>Personenbezogen</strong> sind alle Daten, die sich einer Person zuordnen lassen – auch über Umwege (z. B. IP-Adresse, Personalnummer). <strong>Besondere Kategorien</strong> nach Art. 9 DSGVO sind u. a. Gesundheit, Religion, ethnische Herkunft, politische Meinung, Gewerkschaftszugehörigkeit und biometrische Daten zur Identifizierung – sie sind besonders geschützt.</p>')] };
    },
  };
  const rb = {
    id: 'b', title: '2. Rechte und Grundsätze der DSGVO',
    build(rng) {
      const r = rng.sample(RIGHT_ITEMS, 4);
      const p = rng.sample(PRINC_ITEMS, 3);
      return { parts: [
        part('a', '<p>Auf welches Betroffenenrecht beruft sich die Person?</p>', assign(r, RIGHTS, 'r'),
          assignExplain(r) + '<p>Auskunft (Art. 15), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung (Art. 18), Datenübertragbarkeit (Art. 20), Widerspruch (Art. 21). Anfragen müssen in der Regel innerhalb eines Monats beantwortet werden.</p>'),
        part('b', '<p>Welcher Grundsatz der Datenverarbeitung (Art. 5 DSGVO) wird umgesetzt?</p>', assign(p, PRINC, 'p'), assignExplain(p)),
      ] };
    },
  };

  const CONTRACTS = ['Kaufvertrag', 'Werkvertrag', 'Dienstvertrag', 'Mietvertrag', 'Leasingvertrag', 'Leihvertrag'];
  const CONTRACT_ITEMS = [
    ['Ein Systemhaus programmiert eine individuelle Webanwendung; geschuldet ist die funktionierende Anwendung.', 'Werkvertrag'],
    ['Ein externer Berater unterstützt 20 Stunden bei der Projektplanung; bezahlt wird die Zeit, nicht ein bestimmtes Ergebnis.', 'Dienstvertrag'],
    ['Das Unternehmen erwirbt 20 Notebooks und wird Eigentümer.', 'Kaufvertrag'],
    ['Für eine Messe werden drei Beamer eine Woche lang gegen Entgelt überlassen.', 'Mietvertrag'],
    ['Ein Druckersystem wird 48 Monate gegen monatliche Raten genutzt; die Leasinggesellschaft bleibt Eigentümerin.', 'Leasingvertrag'],
    ['Ein Partnerunternehmen überlässt kostenlos für einen Tag ein Netzwerk-Messgerät.', 'Leihvertrag'],
    ['Ein IT-Dienstleister repariert einen defekten Server zum Festpreis; geschuldet ist der Erfolg.', 'Werkvertrag'],
    ['Eine externe Hotline wird für die Beantwortung von Anfragen bezahlt, ohne dass eine Lösung zugesagt wird.', 'Dienstvertrag'],
  ];
  const DISTURB = ['Lieferungsverzug', 'Annahmeverzug', 'Zahlungsverzug', 'Mangelhafte Lieferung'];
  const DISTURB_ITEMS = [
    ['Die zum 15. fest bestellten Monitore sind am 20. noch nicht da.', DISTURB[0]],
    ['Der Kunde verweigert ohne Grund die Annahme der pünktlich gelieferten Drucker.', DISTURB[1]],
    ['Der Kunde hat die Rechnung trotz Fälligkeit und Mahnung nicht bezahlt.', DISTURB[2]],
    ['Statt 30 wurden nur 25 Tastaturen geliefert.', DISTURB[3]],
    ['Die Notebooks haben deutsche statt der bestellten englischen Tastaturen.', DISTURB[3]],
    ['Ein geliefertes Netzteil ist von Anfang an defekt.', DISTURB[3]],
  ];
  const BUY_TF = [
    ['Bei mangelhafter Lieferung muss der Käufer dem Verkäufer zuerst Gelegenheit zur Nacherfüllung (Reparatur oder Ersatz) geben.', true, 'Erst wenn die Nacherfüllung scheitert, kommen Rücktritt oder Minderung in Frage.'],
    ['Die gesetzliche Gewährleistung beim Kauf neuer Ware beträgt zwei Jahre.', true, 'Sie gilt ab Übergabe der Ware.'],
    ['Gewährleistung und Garantie sind dasselbe und beide gesetzlich vorgeschrieben.', false, 'Die Gewährleistung ist gesetzlich, eine Garantie ist eine freiwillige Zusage des Herstellers oder Händlers.'],
    ['Zeigt sich beim Verbrauchsgüterkauf innerhalb eines Jahres nach Übergabe ein Mangel, wird vermutet, dass er schon bei Übergabe vorlag.', true, 'Beweislastumkehr – danach muss der Käufer den Mangel nachweisen.'],
    ['Verbraucher haben bei Online-Käufen in der Regel ein Widerrufsrecht von 14 Tagen.', true, ''],
    ['Auch Unternehmen haben beim Online-Kauf von Firmen-Hardware ein gesetzliches Widerrufsrecht von 14 Tagen.', false, 'Das Widerrufsrecht gilt nur für Verbraucher.'],
    ['Ein „freibleibendes“ Angebot ist für den Anbieter unverbindlich.', true, 'Erst eine Bestellung und deren Annahme (z. B. Auftragsbestätigung) führen dann zum Vertrag.'],
    ['Ein Kaufvertrag kommt durch zwei übereinstimmende Willenserklärungen (Antrag und Annahme) zustande.', true, ''],
    ['Ein Kaufvertrag über Computer muss immer schriftlich geschlossen werden.', false, 'Kaufverträge sind grundsätzlich formfrei, auch mündlich oder per E-Mail.'],
  ];
  const rc = {
    id: 'c', title: '3. Vertragsarten',
    build(rng) {
      const items = rng.sample(CONTRACT_ITEMS, 4);
      return { parts: [part('c', '<p>Welche Vertragsart liegt vor?</p>', assign(items, CONTRACTS, 'v'),
        assignExplain(items) + '<p>Merkhilfe: Beim <strong>Werkvertrag</strong> wird ein Erfolg geschuldet, beim <strong>Dienstvertrag</strong> nur die Tätigkeit. <strong>Miete</strong> ist entgeltlich, <strong>Leihe</strong> unentgeltlich.</p>')] };
    },
  };
  const rd = {
    id: 'd', title: '4. Kaufvertrag und Störungen',
    build(rng) {
      const items = rng.sample(DISTURB_ITEMS, 3);
      const tf = rng.sample(BUY_TF, 4);
      return { parts: [
        part('a', '<p>Welche Störung des Kaufvertrags liegt vor?</p>', assign(items, DISTURB, 's'), assignExplain(items)),
        part('b', '<p>Sind die Aussagen richtig oder falsch?</p>', tfFields(tf, 't'), tfExplain(tf)),
      ] };
    },
  };

  const LIC = ['OEM-Lizenz', 'Volumenlizenz', 'Abonnement (Subscription)', 'Open Source mit Copyleft (z. B. GPL)', 'Freeware', 'Shareware'];
  const LIC_ITEMS = [
    ['Die Lizenz ist an das Gerät gebunden, auf dem die Software beim Kauf vorinstalliert war.', LIC[0]],
    ['Ein Unternehmen erwirbt mit einem Vertrag 250 Lizenzen zum Staffelpreis und verwaltet sie zentral.', LIC[1]],
    ['Bezahlt wird monatlich; endet die Zahlung, darf die Software nicht mehr genutzt werden.', LIC[2]],
    ['Der Quellcode darf verändert und weitergegeben werden, abgeleitete Programme müssen aber unter derselben Lizenz stehen.', LIC[3]],
    ['Die Software darf kostenlos genutzt werden, der Quellcode ist aber nicht offen.', LIC[4]],
    ['Die Software darf zunächst kostenlos getestet werden, für die dauerhafte Nutzung wird eine Gebühr fällig.', LIC[5]],
  ];
  const re = {
    id: 'e', title: '5. Softwarelizenzen',
    build(rng) {
      const items = rng.sample(LIC_ITEMS, 4);
      const staff = rng.step(60, 240, 10);
      const conc = Math.round(staff * rng.pick([0.2, 0.25, 0.3, 0.4]));
      const named = rng.step(30, 90, 5);
      const concP = named * rng.pick([2, 2.5, 3, 4]);
      const kN = staff * named, kC = conc * concP;
      const cheaper = kN < kC ? 0 : kN > kC ? 1 : 2;
      const copts = ['Named-User-Lizenzen', 'Concurrent-User-Lizenzen', 'beide gleich teuer'];
      return { parts: [
        part('a', '<p>Um welche Lizenzart handelt es sich?</p>', assign(items, LIC, 'l'), assignExplain(items)),
        part('b', `<p>Eine Software soll für <strong>${staff} Mitarbeitende</strong> lizenziert werden, gleichzeitig arbeiten höchstens <strong>${conc}</strong> damit. Eine <strong>Named-User-Lizenz</strong> (fest einer Person zugeordnet) kostet ${eur(named)} pro Jahr, eine <strong>Concurrent-User-Lizenz</strong> (Anzahl gleichzeitiger Nutzer) ${eur(concP)} pro Jahr.</p>`, [
          f.num('n', 'Jährliche Kosten mit Named-User-Lizenzen', kN, 1, { unit: 'EUR' }),
          f.num('c', 'Jährliche Kosten mit Concurrent-User-Lizenzen', kC, 1, { unit: 'EUR' }),
          f.select('w', 'Günstiger ist …', copts, cheaper, 1),
        ], `<p>Named User: ${staff} × ${eur(named)} = <strong>${eur(kN)}</strong>. Concurrent User: ${conc} × ${eur(concP)} = <strong>${eur(kC)}</strong>. Günstiger: <strong>${copts[cheaper]}</strong>.</p>`),
      ] };
    },
  };

  AP1.registerSet({
    id: 'training-recht', kind: 'training', order: 160,
    title: 'Training: Datenschutz & Recht',
    subtitle: 'Personenbezogene Daten, DSGVO-Rechte und -Grundsätze, Vertragsarten, Kaufvertragsstörungen, Lizenzen',
    tasks: [ra, rb, rc, rd, re],
  });
})();
