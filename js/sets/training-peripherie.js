/* Themen-Training: Hardware-Praxis (Drucker, Netzteil, Notebook, UEFI, Monitor, Scanner). Jede Runde erzeugt neue Aufgaben. */
(function () {
  'use strict';
  const { f, util } = AP1;
  const { fmt, eur } = util;
  const ul = (items) => '<ul>' + items.map((i) => `<li>${i}</li>`).join('') + '</ul>';
  const part = (id, prompt, fields, explanation, figure) => ({ id, label: '', prompt, fields, explanation, figure });
  const TF = ['richtig', 'falsch'];
  const tfFields = (items, prefix) => items.map((x, i) => f.select(prefix + i, x[0], TF, x[1] ? 0 : 1, 1));
  const tfExplain = (items) => ul(items.map((x) => `<strong>${x[1] ? 'Richtig' : 'Falsch'}:</strong> ${x[0]}${x[2] ? ` – ${x[2]}` : ''}`));
  const assign = (items, opts, prefix) => items.map((x, i) => f.select(prefix + i, x[0], opts, opts.indexOf(x[1]), 1));
  const assignExplain = (items) => ul(items.map((x) => `${x[0]} → <strong>${x[1]}</strong>`));
  const r2 = (x) => Math.round(x * 100) / 100;

  // ================================================================ 1. Druckertechnik
  const PRINTERS = ['Laserdrucker', 'Tintenstrahldrucker', 'Thermodrucker', 'Nadeldrucker'];
  const PRINTER_ITEMS = [
    ['Ein Laser belichtet eine Bildtrommel, Tonerpulver wird übertragen und mit Hitze auf dem Papier fixiert.', PRINTERS[0]],
    ['Bei hohem Druckaufkommen im Büro meist schnell und günstig pro Seite.', PRINTERS[0]],
    ['Kann Feinstaub abgeben und sollte deshalb nicht direkt neben dem Arbeitsplatz stehen.', PRINTERS[0]],
    ['Feine Düsen spritzen Farbtröpfchen auf das Papier – gut für Fotodruck.', PRINTERS[1]],
    ['Wird das Gerät selten benutzt, kann der Druckkopf eintrocknen.', PRINTERS[1]],
    ['Kassenbons und Versandetiketten werden ohne Tinte oder Toner auf Spezialpapier gedruckt.', PRINTERS[2]],
    ['Ausdrucke verblassen mit der Zeit und verfärben sich bei Wärme.', PRINTERS[2]],
    ['Druckt Lieferscheine mit Durchschlag auf mehrlagiges Papier.', PRINTERS[3]],
    ['Sehr laut, aber robust und günstig im Verbrauch – heute vor allem in Lager und Logistik.', PRINTERS[3]],
  ];
  const PRINT_TF = [
    ['„Duplexdruck“ bedeutet, dass automatisch beidseitig gedruckt wird.', true, ''],
    ['Die Angabe „ppm“ (pages per minute) beschreibt die Druckgeschwindigkeit.', true, ''],
    ['Die Auflösung eines Druckers wird in dpi (dots per inch) angegeben.', true, ''],
    ['Ein Netzwerkdrucker kann nur von einem einzigen PC aus genutzt werden.', false, 'Er hängt direkt im Netzwerk und steht allen berechtigten Nutzern zur Verfügung.'],
    ['Die Reichweite von Tonern und Tintenpatronen wird nach ISO-Normen ermittelt, damit Angebote vergleichbar sind.', true, 'Gemessen mit einer Normseite mit etwa 5 % Deckung.'],
    ['„Follow-Me-Printing“ (Druck erst nach Anmeldung am Gerät) verhindert, dass vertrauliche Ausdrucke im Ausgabefach liegen bleiben.', true, ''],
  ];
  const pea = {
    id: 'a', title: '1. Druckertechnik',
    build(rng) {
      const items = rng.sample(PRINTER_ITEMS, 4);
      const tf = rng.sample(PRINT_TF, 3);
      return { parts: [
        part('a', '<p>Welche Druckertechnik ist gemeint?</p>', assign(items, PRINTERS, 'p'), assignExplain(items)),
        part('b', '<p>Sind die Aussagen richtig oder falsch?</p>', tfFields(tf, 't'), tfExplain(tf)),
      ] };
    },
  };

  // ================================================================ 2. Druckkosten
  const peb = {
    id: 'b', title: '2. Druckkosten vergleichen',
    build(rng) {
      // Verbrauchskosten je Seite in Cent so gewählt, dass Preis ÷ Reichweite glatt aufgeht
      const lReach = rng.pick([3000, 5000, 6000, 8000]);
      const lCpp = rng.pick([1.5, 1.8, 2, 2.4, 2.5]);
      const lPrice = lReach * lCpp / 100;
      const iReach = rng.pick([400, 500, 800, 1000]);
      const iCpp = rng.pick([4, 5, 6, 7.5]);
      const iPrice = iReach * iCpp / 100;
      const lDev = rng.step(250, 450, 10);
      const iDev = rng.step(60, 150, 10);
      const paper = rng.pick([0.8, 1, 1.2]); // Cent je Blatt
      const pages = rng.step(2000, 8000, 500);
      const years = rng.int(2, 4);
      const n = pages * years;
      const lPage = r2(lCpp + paper), iPage = r2(iCpp + paper);
      const lTot = r2(lDev + n * lPage / 100), iTot = r2(iDev + n * iPage / 100);
      // ganzzahlig rechnen (Zehntel-Cent), damit Math.ceil nicht an Rundungsfehlern scheitert
      const diffTenth = Math.round((iCpp - lCpp) * 10);
      const be = Math.ceil(((lDev - iDev) * 1000) / diffTenth);
      const cheaper = lTot < iTot ? 0 : 1;
      return {
        intro: `<p>Für ein Büro werden zwei Drucker verglichen. Gedruckt werden etwa <strong>${fmt(pages)} Seiten pro Jahr</strong>, das Gerät soll <strong>${years} Jahre</strong> genutzt werden. Papier kostet ${fmt(paper)} Cent je Blatt.</p>
          <table class="data"><thead><tr><th></th><th>Laserdrucker</th><th>Tintenstrahldrucker</th></tr></thead><tbody>
          <tr><td>Anschaffungspreis</td><td>${eur(lDev)}</td><td>${eur(iDev)}</td></tr>
          <tr><td>Toner bzw. Tinte</td><td>${eur(lPrice)} für ${fmt(lReach)} Seiten</td><td>${eur(iPrice)} für ${fmt(iReach)} Seiten</td></tr></tbody></table>`,
        parts: [
          part('a', '<p>Berechnen Sie die Kosten je gedruckter Seite (Verbrauchsmaterial und Papier).</p>', [
            f.num('l', 'Laserdrucker', lPage, 1, { unit: 'Cent' }),
            f.num('i', 'Tintenstrahldrucker', iPage, 1, { unit: 'Cent' }),
          ], `<p>Laser: ${eur(lPrice)} ÷ ${fmt(lReach)} = ${fmt(lCpp)} Cent + ${fmt(paper)} Cent Papier = <strong>${fmt(lPage)} Cent</strong>. Tinte: ${eur(iPrice)} ÷ ${fmt(iReach)} = ${fmt(iCpp)} Cent + ${fmt(paper)} Cent = <strong>${fmt(iPage)} Cent</strong>.</p>`),
          part('b', `<p>Berechnen Sie die Gesamtkosten über ${years} Jahre (${fmt(n)} Seiten) einschließlich Anschaffung.</p>`, [
            f.num('lt', 'Laserdrucker', lTot, 1, { unit: 'EUR' }),
            f.num('it', 'Tintenstrahldrucker', iTot, 1, { unit: 'EUR' }),
            f.select('w', 'Wirtschaftlicher ist …', ['der Laserdrucker', 'der Tintenstrahldrucker'], cheaper, 1),
          ], `<p>Laser: ${eur(lDev)} + ${fmt(n)} × ${fmt(lPage)} Cent = <strong>${eur(lTot)}</strong>. Tinte: ${eur(iDev)} + ${fmt(n)} × ${fmt(iPage)} Cent = <strong>${eur(iTot)}</strong>.</p>`),
          part('c', '<p>Ab wie vielen Seiten insgesamt ist der Laserdrucker günstiger? (auf ganze Seiten aufrunden)</p>', [f.num('b', 'Break-even', be, 2, { unit: 'Seiten' })],
            `<p>Mehrpreis Laser: ${eur(lDev)} − ${eur(iDev)} = ${eur(lDev - iDev)}. Ersparnis je Seite: ${fmt(iCpp)} − ${fmt(lCpp)} = ${fmt(r2(iCpp - lCpp))} Cent (das Papier kostet bei beiden gleich viel). ${eur(lDev - iDev)} ÷ ${fmt(r2(iCpp - lCpp))} Cent ≈ <strong>${fmt(be)} Seiten</strong>.</p>`),
        ],
      };
    },
  };

  // ================================================================ 3. Netzteil
  const PLUS = ['80 PLUS (Standard)', '80 PLUS Bronze', '80 PLUS Silver', '80 PLUS Gold', '80 PLUS Platinum', '80 PLUS Titanium'];
  const PSU_TF = [
    ['Die Nennleistung eines Netzteils (z. B. 650 W) ist die Leistung, die es ständig aus der Steckdose zieht.', false, 'Sie ist die höchste Dauerleistung, die es an die Komponenten abgeben kann. Aufgenommen wird nur, was gerade gebraucht wird – plus Verluste.'],
    ['Ein Netzteil mit höherem Wirkungsgrad erzeugt weniger Abwärme.', true, 'Die Verlustleistung wird fast vollständig zu Wärme.'],
    ['Grafikkarte und Prozessor werden hauptsächlich über die 12-V-Schiene versorgt.', true, ''],
    ['Bei einem modularen Netzteil werden nur die benötigten Kabel angesteckt – das verbessert den Luftstrom im Gehäuse.', true, ''],
    ['Der Wirkungsgrad eines Netzteils ist bei jeder Auslastung gleich.', false, 'Er ist meist bei mittlerer Auslastung (um 50 %) am höchsten und bei sehr geringer Last am schlechtesten.'],
  ];
  const pec = {
    id: 'c', title: '3. Netzteil und Wirkungsgrad',
    build(rng) {
      const out = rng.step(180, 480, 20);
      const eta = rng.pick([82, 85, 87, 88, 90, 92]);
      const input = r2(out / (eta / 100));
      const loss = r2(input - out);
      const pick = rng.sample(PLUS, 4).sort((a, b) => PLUS.indexOf(a) - PLUS.indexOf(b));
      const opts = rng.shuffle(pick);
      const tf = rng.sample(PSU_TF, 2);
      return { parts: [
        part('a', `<p>Die Komponenten eines PCs benötigen unter Last <strong>${out} W</strong>. Das Netzteil hat bei dieser Last einen Wirkungsgrad von <strong>${eta} %</strong>.</p>`, [
          f.num('p', 'Leistungsaufnahme aus dem Stromnetz', input, 2, { unit: 'W', tol: 0.05 }),
          f.num('v', 'Verlustleistung (Abwärme)', loss, 1, { unit: 'W', tol: 0.05 }),
        ], `<p>Aufnahme = Abgabe ÷ Wirkungsgrad = ${out} W ÷ ${fmt(eta / 100)} = <strong>${fmt(input)} W</strong>. Verlust = ${fmt(input)} W − ${out} W = <strong>${fmt(loss)} W</strong>.</p>`),
        part('b', '<p>Ordnen Sie die Effizienzstufen nach steigendem Wirkungsgrad.</p>', pick.map((x, i) => f.select('s' + i, `Platz ${i + 1}${i === 0 ? ' (niedrigster)' : i === pick.length - 1 ? ' (höchster)' : ''}`, opts, opts.indexOf(x), 1)),
          `<p>${pick.join(' → ')}</p><p>Gesamte Reihenfolge: ${PLUS.join(' → ')}.</p>`),
        part('c', '<p>Sind die Aussagen richtig oder falsch?</p>', tfFields(tf, 't'), tfExplain(tf)),
      ] };
    },
  };

  // ================================================================ 4. Notebook und Docking
  const NB_TF = [
    ['Über eine USB-C- bzw. Thunderbolt-Dockingstation lassen sich Monitore, Netzwerk, Peripherie und Stromversorgung mit einem einzigen Kabel anschließen.', true, 'Voraussetzung: Der Anschluss unterstützt Bildausgabe und USB Power Delivery.'],
    ['Bei vielen dünnen Notebooks ist der Arbeitsspeicher fest verlötet und kann nicht aufgerüstet werden.', true, 'Deshalb vor dem Kauf auf ausreichend RAM achten.'],
    ['Die Akkukapazität wird für den Vergleich verschiedener Geräte sinnvollerweise in Wattstunden (Wh) angegeben.', true, 'mAh allein sagt ohne die Spannung nichts über die Energiemenge.'],
    ['Akkus bis 100 Wh dürfen im Handgepäck ohne Genehmigung der Fluggesellschaft mitgenommen werden.', true, 'Zwischen 100 und 160 Wh ist eine Genehmigung nötig.'],
    ['Lithium-Ionen-Akkus halten am längsten, wenn sie dauerhaft bei 100 % Ladung am Netzteil hängen.', false, 'Dauerhaft volle Ladung und Wärme lassen sie schneller altern. Viele Notebooks bieten eine Ladebegrenzung, z. B. auf 80 %.'],
    ['Ein Notebook-Netzteil mit zu geringer Leistung kann dazu führen, dass der Akku unter Last trotzdem entladen wird.', true, ''],
  ];
  const ped = {
    id: 'd', title: '4. Notebook, Akku und Docking',
    build(rng) {
      const mAh = rng.step(3500, 6500, 100);
      const volt = rng.pick([7.7, 11.1, 11.4, 11.55, 15.2, 15.4]);
      const wh = r2(mAh * volt / 1000);
      const avgW = rng.pick([6, 7, 8, 9, 10, 12]);
      const hours = r2(wh / avgW);
      const tf = rng.sample(NB_TF, 3);
      return { parts: [
        part('a', `<p>Im Datenblatt eines Notebook-Akkus steht: <strong>${fmt(mAh)} mAh, ${fmt(volt)} V</strong>. Im Büroalltag benötigt das Notebook durchschnittlich <strong>${avgW} W</strong>.</p>`, [
          f.num('e', 'Energiemenge des Akkus (zwei Nachkommastellen)', wh, 2, { unit: 'Wh', tol: 0.05 }),
          f.num('h', 'Theoretische Akkulaufzeit (zwei Nachkommastellen)', hours, 2, { unit: 'Stunden', tol: 0.02 }),
        ], `<p>Energie = Ladung × Spannung = ${fmt(mAh)} mAh × ${fmt(volt)} V = ${fmt(mAh * volt)} mWh = <strong>${fmt(wh)} Wh</strong>. Laufzeit = ${fmt(wh)} Wh ÷ ${avgW} W ≈ <strong>${fmt(hours)} Stunden</strong>. In der Praxis ist sie kürzer, weil der Akku altert und der Verbrauch schwankt.</p>`),
        part('b', '<p>Sind die Aussagen richtig oder falsch?</p>', tfFields(tf, 't'), tfExplain(tf)),
      ] };
    },
  };

  // ================================================================ 5. UEFI-Einstellungen
  const UEFI = ['Bootreihenfolge / Bootmenü', 'Secure Boot', 'Hardware-Virtualisierung (VT-x / AMD-V)', 'TPM aktivieren', 'Firmware-Passwort', 'Wake on LAN', 'XMP / EXPO'];
  const UEFI_ITEMS = [
    ['Windows soll von einem USB-Stick neu installiert werden.', UEFI[0]],
    ['Es dürfen nur digital signierte Bootloader starten, damit sich keine Schadsoftware vor dem Betriebssystem einnisten kann.', UEFI[1]],
    ['VirtualBox meldet, dass keine Hardware-Virtualisierung zur Verfügung steht.', UEFI[2]],
    ['Die Windows-11-Installation bricht ab, weil kein Sicherheitschip für BitLocker und Co. gefunden wird.', UEFI[3]],
    ['Azubis sollen die Firmware-Einstellungen der Schulungs-PCs nicht verändern können.', UEFI[4]],
    ['Die PCs sollen nachts zentral über das Netzwerk eingeschaltet werden, damit Updates installiert werden.', UEFI[5]],
    ['Neue RAM-Module laufen nur mit dem Standardtakt statt mit dem auf der Verpackung beworbenen Takt.', UEFI[6]],
  ];
  const UEFI_TF = [
    ['UEFI kann von Datenträgern mit GPT-Partitionierung starten, die größer als 2 TB sind.', true, 'Das klassische BIOS mit MBR ist auf etwa 2 TiB begrenzt.'],
    ['Beim Einschalten prüft die Firmware im POST (Power-On Self-Test) die wichtigsten Komponenten.', true, ''],
    ['Ein Firmware-Update sollte während eines Gewitters oder bei schwachem Notebook-Akku durchgeführt werden.', false, 'Fällt währenddessen der Strom aus, kann das Mainboard unbrauchbar werden – immer mit stabiler Stromversorgung aktualisieren.'],
    ['Die Einstellung „CSM“ bzw. „Legacy“ ermöglicht das Starten älterer Betriebssysteme im BIOS-Modus.', true, 'Secure Boot funktioniert dann nicht.'],
  ];
  const pee = {
    id: 'e', title: '5. UEFI-Einstellungen',
    build(rng) {
      const items = rng.sample(UEFI_ITEMS, 4);
      const tf = rng.sample(UEFI_TF, 2);
      return { parts: [
        part('a', '<p>Welche Firmware-Einstellung (UEFI) müssen Sie anpassen?</p>', assign(items, UEFI, 'u'), assignExplain(items)),
        part('b', '<p>Sind die Aussagen richtig oder falsch?</p>', tfFields(tf, 't'), tfExplain(tf)),
      ] };
    },
  };

  // ================================================================ 6. Monitor und Scanner
  const PANELS = ['TN-Panel', 'IPS-Panel', 'VA-Panel', 'OLED'];
  const PANEL_ITEMS = [
    ['Sehr kurze Reaktionszeit und günstig, aber Farben verfälschen sich bei seitlichem Blick.', PANELS[0]],
    ['Farbtreu und blickwinkelstabil – gut für Bildbearbeitung und Büro.', PANELS[1]],
    ['Unter den LCD-Techniken der höchste Kontrast mit sattem Schwarz.', PANELS[2]],
    ['Jedes Pixel leuchtet selbst, Schwarz ist wirklich schwarz; bei lange gleichen Bildinhalten droht Einbrennen.', PANELS[3]],
  ];
  const SCAN = ['Automatischer Dokumenteneinzug (ADF)', 'Duplex-Scan', 'Texterkennung (OCR)', 'Optische Auflösung', 'Flachbettscanner'];
  const SCAN_ITEMS = [
    ['Ein Stapel von 50 Blättern soll ohne Auflegen jeder einzelnen Seite eingescannt werden.', SCAN[0]],
    ['Vorder- und Rückseite sollen in einem Durchgang erfasst werden.', SCAN[1]],
    ['Aus dem eingescannten Brief soll ein durchsuchbares und kopierbares PDF entstehen.', SCAN[2]],
    ['Diese Angabe in dpi beschreibt, wie fein der Sensor tatsächlich abtastet – ohne Hochrechnen.', SCAN[3]],
    ['Ein gebundenes Buch und ein empfindliches Foto sollen gescannt werden.', SCAN[4]],
  ];
  const pef = {
    id: 'f', title: '6. Monitor-Panels und Scanner',
    build(rng) {
      const p = rng.sample(PANEL_ITEMS, 3);
      const s = rng.sample(SCAN_ITEMS, 3);
      return { parts: [
        part('a', '<p>Welche Bildschirmtechnik wird beschrieben?</p>', assign(p, PANELS, 'm'), assignExplain(p)),
        part('b', '<p>Welche Scanner-Funktion bzw. Bauform passt?</p>', assign(s, SCAN, 's'), assignExplain(s)),
      ] };
    },
  };

  AP1.registerSet({
    id: 'training-peripherie', kind: 'training', order: 119,
    title: 'Training: Hardware-Praxis',
    subtitle: 'Drucker und Druckkosten, Netzteil und 80 PLUS, Notebook-Akku und Docking, UEFI-Einstellungen, Monitor-Panels, Scanner',
    tasks: [pea, peb, pec, ped, pee, pef],
  });
})();
