/* Themen-Training: Software, Betriebssysteme & Cloud. Jede Runde erzeugt neue Aufgaben. */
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

  // ================================================================ 1. Cloud
  const SERVICE = ['IaaS', 'PaaS', 'SaaS'];
  const SERVICE_ITEMS = [
    ['Office-Programme laufen im Browser, bezahlt wird ein Abo pro Benutzer.', 'SaaS'],
    ['Ein Webmail-Dienst, bei dem sich der Kunde um nichts außer seinem Postfach kümmert.', 'SaaS'],
    ['Eine CRM-Software läuft komplett beim Anbieter, die Mitarbeitenden melden sich nur an.', 'SaaS'],
    ['Entwickler laden ihre Web-Anwendung hoch; Server, Betriebssystem und Laufzeitumgebung stellt der Anbieter.', 'PaaS'],
    ['Eine fertig betriebene Datenbank-Plattform, in der der Kunde nur Tabellen und Daten anlegt.', 'PaaS'],
    ['Virtuelle Server werden gemietet; Betriebssystem und Software installiert und pflegt der Kunde selbst.', 'IaaS'],
    ['Speicherplatz, virtuelle Netzwerke und Rechenleistung werden nach Bedarf gemietet.', 'IaaS'],
  ];
  const DEPLOY = ['Public Cloud', 'Private Cloud', 'Hybrid Cloud', 'Community Cloud'];
  const DEPLOY_ITEMS = [
    ['Die Infrastruktur wird von einem Anbieter für viele beliebige Kunden gleichzeitig betrieben.', 'Public Cloud'],
    ['Die Cloud-Infrastruktur wird ausschließlich für ein einzelnes Unternehmen betrieben.', 'Private Cloud'],
    ['Sensible Daten bleiben in der eigenen Cloud, Lastspitzen werden über einen öffentlichen Anbieter abgefangen.', 'Hybrid Cloud'],
    ['Mehrere Kliniken mit gleichen Datenschutzanforderungen teilen sich eine gemeinsame Cloud.', 'Community Cloud'],
  ];
  const swa = {
    id: 'a', title: '1. Cloud-Modelle',
    build(rng) {
      const s = rng.sample(SERVICE_ITEMS, 3);
      const d = rng.sample(DEPLOY_ITEMS, 2);
      const who = rng.pick([['IaaS', 'Kunde'], ['SaaS', 'Anbieter'], ['PaaS', 'Anbieter']]);
      return { parts: [
        part('a', '<p>Welches Servicemodell liegt vor?</p>', assign(s, SERVICE, 's'),
          assignExplain(s) + ul(['<strong>IaaS</strong> (Infrastructure): gemietete Hardware/VMs – Betriebssystem und Software betreut der Kunde', '<strong>PaaS</strong> (Platform): Plattform mit Laufzeitumgebung – der Kunde bringt nur seine Anwendung', '<strong>SaaS</strong> (Software): fertige Anwendung – der Kunde nutzt sie nur'])),
        part('b', '<p>Welches Bereitstellungsmodell passt?</p>', assign(d, DEPLOY, 'd'), assignExplain(d)),
        part('c', '<p>Verantwortung in der Cloud</p>', [f.select('w', `Wer spielt bei ${who[0]} die Sicherheitsupdates für das Betriebssystem ein?`, ['Kunde', 'Anbieter'], who[1] === 'Kunde' ? 0 : 1, 1)],
          `<p>Bei <strong>IaaS</strong> ist der Kunde ab dem Betriebssystem selbst verantwortlich. Bei <strong>PaaS</strong> und <strong>SaaS</strong> betreut der Anbieter das Betriebssystem. Für die eigenen Daten und Benutzerkonten bleibt der Kunde immer verantwortlich.</p>`),
      ] };
    },
  };

  // ================================================================ 2. Virtualisierung
  const VIRT_TF = [
    ['Ein Typ-1-Hypervisor (z. B. VMware ESXi, Hyper-V Server) läuft direkt auf der Hardware.', true, 'Man spricht von „Bare Metal“.'],
    ['Ein Typ-2-Hypervisor (z. B. VirtualBox) läuft als Programm auf einem vorhandenen Betriebssystem.', true, 'Typisch für Test- und Schulungsumgebungen auf dem Arbeitsplatz-PC.'],
    ['Container (z. B. Docker) bringen jeweils ein komplettes eigenes Betriebssystem mit.', false, 'Container teilen sich den Kernel des Host-Betriebssystems und sind deshalb schlanker als VMs.'],
    ['Ein Snapshot einer VM ersetzt die Datensicherung.', false, 'Snapshots liegen meist auf demselben Speicher und dienen als kurzfristiger Rücksetzpunkt, z. B. vor Updates.'],
    ['Fällt der Host-Server aus, sind ohne Hochverfügbarkeitslösung alle darauf laufenden VMs betroffen.', true, 'Deshalb werden Hosts oft im Cluster betrieben.'],
    ['Virtualisierung kann Energie und Stellfläche sparen, weil mehrere Server auf einer Hardware laufen.', true, 'Die vorhandene Hardware wird besser ausgelastet.'],
    ['VMs lassen sich als Dateien sichern, kopieren und auf einen anderen Host verschieben.', true, 'Das erleichtert Wiederherstellung und Migration.'],
    ['Jede VM benötigt eine eigene physische Netzwerkkarte.', false, 'VMs nutzen virtuelle Netzwerkkarten und virtuelle Switches.'],
  ];
  const VMS = [['Domänencontroller', [4, 8]], ['Dateiserver', [8, 16]], ['Mailserver', [8, 16, 32]], ['Datenbankserver', [16, 32, 64]], ['Webserver', [4, 8]], ['Terminalserver', [32, 64]], ['Backup-Server', [8, 16]], ['Druckserver', [2, 4]]];
  const SIZES = [32, 64, 96, 128, 192, 256, 384, 512];
  const swb = {
    id: 'b', title: '2. Virtualisierung',
    build(rng) {
      const tf = rng.sample(VIRT_TF, 3);
      const vms = rng.sample(VMS, rng.int(4, 5)).map(([n, opts]) => [n, rng.pick(opts)]);
      const reserve = rng.pick([4, 8]);
      const need = vms.reduce((s, v) => s + v[1], 0) + reserve;
      const size = SIZES.find((x) => x >= need);
      const opts = SIZES.map((x) => x + ' GB');
      return { parts: [
        part('a', '<p>Sind die Aussagen richtig oder falsch?</p>', tfFields(tf, 't'), tfExplain(tf)),
        part('b', `<p>Ein Host soll folgende virtuelle Maschinen ausführen. Für den Hypervisor selbst werden ${reserve} GB Arbeitsspeicher reserviert. Arbeitsspeicher soll nicht überbucht werden.</p>${ul(vms.map((v) => `${v[0]}: ${v[1]} GB RAM`))}`, [
          f.num('n', 'Benötigter Arbeitsspeicher insgesamt', need, 2, { unit: 'GB' }),
          f.select('g', 'Kleinste passende Ausbaustufe des Hosts', opts, opts.indexOf(size + ' GB'), 1),
        ], `<p>${vms.map((v) => v[1]).join(' + ')} + ${reserve} (Hypervisor) = <strong>${need} GB</strong> → kleinste passende Ausbaustufe: <strong>${size} GB</strong>. In der Praxis plant man zusätzlich Reserve für Wachstum ein.</p>`),
      ] };
    },
  };

  // ================================================================ 3. Betriebssystem und Dateisysteme
  const OS_FN = ['Prozessverwaltung', 'Speicherverwaltung', 'Dateiverwaltung', 'Geräteverwaltung', 'Benutzerverwaltung'];
  const OS_ITEMS = [
    ['Teilt die Rechenzeit der CPU auf die laufenden Programme auf.', OS_FN[0]],
    ['Startet und beendet Programme und vergibt Prioritäten.', OS_FN[0]],
    ['Weist Programmen Arbeitsspeicher zu und lagert bei Bedarf in die Auslagerungsdatei aus.', OS_FN[1]],
    ['Organisiert Ordner und Dateien auf dem Datenträger.', OS_FN[2]],
    ['Spricht über Treiber Drucker, Grafikkarte und andere Hardware an.', OS_FN[3]],
    ['Regelt Anmeldung, Benutzerkonten und Berechtigungen.', OS_FN[4]],
  ];
  const FS = ['FAT32', 'exFAT', 'NTFS', 'ext4', 'APFS'];
  const FS_ITEMS = [
    ['Einzelne Dateien dürfen höchstens 4 GB groß sein – ein 6-GB-Video lässt sich nicht kopieren.', 'FAT32'],
    ['Für USB-Sticks und Speicherkarten mit großen Dateien, lesbar unter Windows und macOS, ohne Rechteverwaltung.', 'exFAT'],
    ['Standard-Dateisystem von Windows mit Zugriffsrechten (ACL), Journaling und Verschlüsselung.', 'NTFS'],
    ['Verbreitetes Standard-Dateisystem vieler Linux-Distributionen.', 'ext4'],
    ['Standard-Dateisystem aktueller Apple-Geräte.', 'APFS'],
  ];
  const swc = {
    id: 'c', title: '3. Betriebssystem und Dateisysteme',
    build(rng) {
      const o = rng.sample(OS_ITEMS, 4);
      const fs = rng.sample(FS_ITEMS, 3);
      return { parts: [
        part('a', '<p>Welche Aufgabe des Betriebssystems wird beschrieben?</p>', assign(o, OS_FN, 'o'), assignExplain(o)),
        part('b', '<p>Welches Dateisystem wird beschrieben?</p>', assign(fs, FS, 'f'), assignExplain(fs)),
      ] };
    },
  };

  // ================================================================ 4. Vorgehensmodelle und Scrum
  const MODELS = ['Wasserfallmodell', 'V-Modell', 'Scrum', 'Kanban'];
  const MODEL_ITEMS = [
    ['Die Phasen werden streng nacheinander durchlaufen; jede Phase endet mit einem Dokument.', 'Wasserfallmodell'],
    ['Jeder Entwurfsphase steht eine passende Testphase gegenüber.', 'V-Modell'],
    ['Entwickelt wird in festen, kurzen Zeitabschnitten (Sprints) mit lauffähigem Ergebnis am Ende.', 'Scrum'],
    ['Aufgaben wandern auf einer Tafel durch Spalten; die Anzahl gleichzeitiger Aufgaben je Spalte ist begrenzt.', 'Kanban'],
    ['Geeignet, wenn die Anforderungen von Anfang an vollständig feststehen und sich kaum ändern.', 'Wasserfallmodell'],
  ];
  const ROLES = ['Product Owner', 'Scrum Master', 'Developers (Entwicklungsteam)'];
  const ROLE_ITEMS = [
    ['Pflegt und priorisiert das Product Backlog und vertritt die Wünsche der Kunden.', ROLES[0]],
    ['Achtet darauf, dass Scrum richtig gelebt wird, und hilft, Hindernisse zu beseitigen.', ROLES[1]],
    ['Setzt die Aufgaben des Sprints um und organisiert sich dabei selbst.', ROLES[2]],
    ['Entscheidet, welche Anforderungen den größten Nutzen bringen und zuerst umgesetzt werden.', ROLES[0]],
    ['Moderiert bei Bedarf die Scrum-Ereignisse, z. B. die Retrospektive.', ROLES[1]],
  ];
  const swd = {
    id: 'd', title: '4. Vorgehensmodelle und Scrum',
    build(rng) {
      const m = rng.sample(MODEL_ITEMS, 3);
      const r = rng.sample(ROLE_ITEMS, 3);
      return { parts: [
        part('a', '<p>Welches Vorgehensmodell wird beschrieben?</p>', assign(m, MODELS, 'm'), assignExplain(m)),
        part('b', '<p>Welche Rolle in Scrum ist gemeint?</p>', assign(r, ROLES, 'r'),
          assignExplain(r) + '<p>Weitere Begriffe: Sprint (meist 1–4 Wochen), Daily Scrum (tägliches Kurztreffen, 15 Minuten), Sprint Review (Ergebnis vorstellen), Retrospektive (Zusammenarbeit verbessern).</p>'),
      ] };
    },
  };

  // ================================================================ 5. Softwaretests
  const TESTS = ['Modultest (Unit-Test)', 'Integrationstest', 'Systemtest', 'Abnahmetest', 'Regressionstest'];
  const TEST_ITEMS = [
    ['Eine einzelne Funktion wird isoliert mit verschiedenen Eingabewerten geprüft.', TESTS[0]],
    ['Geprüft wird, ob mehrere Module über ihre Schnittstellen richtig zusammenarbeiten.', TESTS[1]],
    ['Das komplette System wird in einer Testumgebung gegen das Pflichtenheft geprüft.', TESTS[2]],
    ['Der Kunde prüft, ob die Software seine Anforderungen erfüllt, und bestätigt die Übergabe.', TESTS[3]],
    ['Nach einer Fehlerkorrektur werden bereits bestandene Tests wiederholt, um neue Fehler auszuschließen.', TESTS[4]],
  ];
  const BOX = ['Black-Box-Test', 'White-Box-Test'];
  const BOX_ITEMS = [
    ['Die Testfälle werden nur aus der Spezifikation abgeleitet, der Quellcode ist unbekannt.', BOX[0]],
    ['Die Testfälle sollen sicherstellen, dass jede Verzweigung im Quellcode mindestens einmal durchlaufen wird.', BOX[1]],
    ['Eine Testerin prüft die Eingabemaske mit gültigen, ungültigen und Grenzwerten, ohne den Code zu kennen.', BOX[0]],
    ['Der Entwickler prüft anhand des Codes, ob alle Schleifen korrekt abbrechen.', BOX[1]],
  ];
  const swe = {
    id: 'e', title: '5. Softwaretests',
    build(rng) {
      const t = rng.sample(TEST_ITEMS, 3);
      const b = rng.sample(BOX_ITEMS, 2);
      return { parts: [
        part('a', '<p>Welche Teststufe bzw. Testart ist gemeint?</p>', assign(t, TESTS, 't'), assignExplain(t)),
        part('b', '<p>Black-Box- oder White-Box-Test?</p>', assign(b, BOX, 'b'),
          assignExplain(b) + '<p><strong>Black Box</strong>: Sicht von außen, nur Ein- und Ausgaben. <strong>White Box</strong>: Testfälle aus dem Quellcode (z. B. Anweisungs- oder Zweigüberdeckung).</p>'),
      ] };
    },
  };

  AP1.registerSet({
    id: 'training-software', kind: 'training', order: 152,
    title: 'Training: Software & Betriebssysteme',
    subtitle: 'Cloud-Modelle, Virtualisierung, Betriebssystem und Dateisysteme, Vorgehensmodelle und Scrum, Softwaretests',
    tasks: [swa, swb, swc, swd, swe],
  });
})();
