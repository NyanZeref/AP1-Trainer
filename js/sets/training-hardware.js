/* Themen-Training: PC-Hardware. Jede Runde erzeugt neue Aufgaben. */
(function () {
  'use strict';
  const { f, util, fig } = AP1;
  const { fmt } = util;
  const ul = (items) => '<ul>' + items.map((i) => `<li>${i}</li>`).join('') + '</ul>';
  const part = (id, prompt, fields, explanation, figure) => ({ id, label: '', prompt, fields, explanation, figure });
  const TF = ['richtig', 'falsch'];
  /** Aussagen [Text, richtig?, Erklärung] als Richtig/Falsch-Felder */
  const tfFields = (items, prefix) => items.map((x, i) => f.select(prefix + i, x[0], TF, x[1] ? 0 : 1, 1));
  const tfExplain = (items) => ul(items.map((x) => `<strong>${x[1] ? 'Richtig' : 'Falsch'}:</strong> ${x[2]}`));

  // ================================================================ 1. Komponenten
  const COMP = [
    ['Führt die Befehle der Programme aus und übernimmt die eigentlichen Berechnungen.', 'Prozessor (CPU)'],
    ['Hält die gerade laufenden Programme und ihre Daten bereit – der Inhalt geht beim Ausschalten verloren.', 'Arbeitsspeicher (RAM)'],
    ['Berechnet das Bild für den Monitor und kann sehr viele gleichartige Rechenoperationen parallel ausführen.', 'Grafikkarte (GPU)'],
    ['Platine, die alle Komponenten über Sockel, Steckplätze und Leiterbahnen miteinander verbindet.', 'Mainboard'],
    ['Baustein auf dem Mainboard, der den Datenverkehr zwischen CPU und Schnittstellen wie SATA, USB und weiteren PCIe-Steckplätzen steuert.', 'Chipsatz'],
    ['Wandelt die Netzspannung (230 V Wechselspannung) in die Gleichspannungen 12 V, 5 V und 3,3 V um.', 'Netzteil'],
    ['Nichtflüchtiger Massenspeicher ohne bewegliche Teile auf Basis von Flash-Speicherzellen.', 'SSD'],
    ['Startet beim Einschalten, prüft die Hardware (POST) und übergibt dann an den Bootloader des Betriebssystems.', 'UEFI (Firmware)'],
    ['Speichert kryptografische Schlüssel manipulationssicher, z. B. für die Laufwerksverschlüsselung.', 'TPM-Chip'],
    ['Versorgt die Echtzeituhr und die Firmware-Einstellungen mit Strom, wenn der PC vom Netz getrennt ist.', 'CMOS-Batterie'],
    ['Verbindet den PC mit dem lokalen Netzwerk und besitzt eine weltweit eindeutige MAC-Adresse.', 'Netzwerkkarte (NIC)'],
    ['Füllt die winzigen Unebenheiten zwischen Prozessor und Kühlkörper und verbessert so die Wärmeübertragung.', 'Wärmeleitpaste'],
  ];
  const hwa = {
    id: 'a', title: '1. Komponenten und ihre Aufgaben',
    build(rng) {
      const items = rng.sample(COMP, 6);
      const opts = COMP.map((c) => c[1]);
      return { parts: [part('a', '<p>Welche Komponente wird beschrieben?</p>', items.map((x, i) => f.select('k' + i, x[0], opts, opts.indexOf(x[1]), 1)),
        ul(items.map((x) => `${x[0]} → <strong>${x[1]}</strong>`)))] };
    },
  };

  // ================================================================ 2. Schnittstellen
  const PORT_INFO = {
    HDMI: 'digital, Bild und Ton – Standard bei Fernsehern, Beamern und Monitoren',
    DisplayPort: 'digital, Bild und Ton – typisch am PC; mehrere Monitore per Daisy Chaining (MST) möglich',
    'USB-C': 'verdrehsicher; Daten, Strom (USB Power Delivery) und je nach Gerät Bild (DisplayPort-Alt-Mode)',
    DVI: 'breiter Stecker mit vielen Pins; digitales (DVI-I auch analoges) Bildsignal, kein Ton',
    VGA: 'analoges Bildsignal, 15 Pins in drei Reihen – veraltet',
    RJ45: 'Netzwerkanschluss für Twisted-Pair-Kabel (Ethernet)',
    'USB Typ A': 'klassischer rechteckiger USB-Anschluss am PC für Tastatur, Maus, USB-Sticks',
    Kaltgerätebuchse: 'Stromanschluss von PC-Netzteil, Monitor oder Drucker',
  };
  const PORT_KEYS = Object.keys(PORT_INFO);
  const PORT_FACTS = [
    ['Analoge Bildübertragung, wird an neuen Geräten kaum noch verbaut.', 'VGA'],
    ['Kann mehrere Monitore hintereinander ansteuern (Daisy Chaining über MST).', 'DisplayPort'],
    ['Überträgt Bild und Ton digital und ist der Standard bei Fernsehern und Beamern.', 'HDMI'],
    ['Verdrehsicherer Stecker, der Daten, Strom bis 240 W (USB PD) und je nach Gerät ein Bildsignal überträgt.', 'USB-C'],
    ['Stromversorgung des PC-Netzteils.', 'Kaltgerätebuchse'],
    ['Anschluss für ein Twisted-Pair-Patchkabel.', 'RJ45'],
    ['Breiter Bildanschluss mit vielen Pins und Schrauben, digital, ohne Tonübertragung.', 'DVI'],
  ];
  const USB = [
    ['USB 1.1 (Full Speed)', '12 Mbit/s'], ['USB 2.0 (Hi-Speed)', '480 Mbit/s'], ['USB 3.2 Gen 1 (früher USB 3.0)', '5 Gbit/s'],
    ['USB 3.2 Gen 2', '10 Gbit/s'], ['USB 3.2 Gen 2x2', '20 Gbit/s'], ['USB4 (Version 1.0)', '40 Gbit/s'], ['Thunderbolt 4', '40 Gbit/s'],
  ];
  const USB_OPTS = ['12 Mbit/s', '480 Mbit/s', '5 Gbit/s', '10 Gbit/s', '20 Gbit/s', '40 Gbit/s'];
  const hwb = {
    id: 'b', title: '2. Schnittstellen',
    build(rng) {
      const ports = rng.sample(PORT_KEYS, 4);
      const facts = rng.sample(PORT_FACTS, 3);
      const usb = rng.sample(USB, 3);
      return { parts: [
        part('a', '<p>Welche Anschlüsse sind abgebildet (Vorderansicht der Buchse)?</p>', ports.map((p, i) => f.select('p' + i, `Bild ${i + 1}`, PORT_KEYS, PORT_KEYS.indexOf(p), 1)),
          ul(ports.map((p, i) => `Bild ${i + 1}: <strong>${p}</strong> – ${PORT_INFO[p]}`)),
          `<div class="ports">${ports.map((p, i) => `<figure>${fig.port(p)}<figcaption>Bild ${i + 1}</figcaption></figure>`).join('')}</div>`),
        part('b', '<p>Welcher Anschluss passt zur Beschreibung?</p>', facts.map((x, i) => f.select('f' + i, x[0], PORT_KEYS, PORT_KEYS.indexOf(x[1]), 1)),
          ul(facts.map((x) => `${x[0]} → <strong>${x[1]}</strong>`))),
        part('c', '<p>Welche maximale Datenrate hat die USB-Version?</p>', usb.map((x, i) => f.select('u' + i, x[0], USB_OPTS, USB_OPTS.indexOf(x[1]), 1)),
          ul(USB.map((x) => `${x[0]}: ${x[1]}`)) + '<p>Achtung: Die Steckerform (Typ A, Typ C) sagt nichts über die Version aus – ein USB-C-Anschluss kann auch nur USB 2.0 können.</p>'),
      ] };
    },
  };

  // ================================================================ 3. Speicher – Aussagen
  const MEM_TF = [
    ['M.2 ist ein Formfaktor – eine M.2-SSD kann per SATA oder per NVMe (PCI Express) angebunden sein.', true, 'Die Bauform sagt nicht, wie die SSD angebunden ist. Deshalb im Handbuch prüfen, was der M.2-Steckplatz unterstützt.'],
    ['Eine SATA-SSD erreicht Übertragungsraten von deutlich über 1 GB/s.', false, 'SATA III ist auf 6 Gbit/s begrenzt, praktisch etwa 550 MB/s. NVMe-SSDs über PCIe schaffen ein Vielfaches.'],
    ['DDR5-Module passen in DDR4-Steckplätze, laufen dort aber langsamer.', false, 'DDR4 und DDR5 sind nicht kompatibel – die Kerbe sitzt an einer anderen Stelle, das Modul passt nicht hinein.'],
    ['SO-DIMM ist die kleinere Bauform von Arbeitsspeicher, die vor allem in Notebooks und Mini-PCs eingesetzt wird.', true, 'Desktop-PCs nutzen die größere Bauform DIMM.'],
    ['Für Dual Channel sollten zwei möglichst gleiche Module in Steckplätzen unterschiedlicher Kanäle stecken.', true, 'Welche Steckplätze das sind (z. B. A2 und B2), steht im Handbuch des Mainboards.'],
    ['Arbeitsspeicher (RAM) behält seinen Inhalt auch ohne Stromversorgung.', false, 'RAM ist flüchtig. Nicht flüchtig sind z. B. SSD, HDD und Flash-Speicher.'],
    ['Eine HDD ist im Betrieb empfindlicher gegen Stöße als eine SSD, weil sie bewegliche Teile hat.', true, 'Schreib-/Leseköpfe schweben dicht über den rotierenden Scheiben – ein Stoß kann einen Head-Crash auslösen.'],
    ['Die Speicherzellen einer SSD verschleißen durch Schreibvorgänge; die Haltbarkeit wird z. B. in TBW angegeben.', true, 'TBW = Terabytes Written, die vom Hersteller zugesicherte Schreibmenge.'],
    ['ECC-Arbeitsspeicher erkennt und korrigiert einzelne Bitfehler und wird vor allem in Servern eingesetzt.', true, 'ECC = Error Correction Code. Mainboard und CPU müssen ECC unterstützen.'],
    ['Ein RAM-Modul mit höherem Takt als vom System unterstützt funktioniert nicht.', false, 'Das Modul läuft mit dem niedrigeren Takt, den System bzw. das langsamste Modul vorgeben.'],
    ['Die mittlere Zugriffszeit einer HDD ist wegen der Kopfbewegung und Drehung deutlich höher als die einer SSD.', true, 'HDD: einige Millisekunden, SSD: Bruchteile einer Millisekunde.'],
    ['Der Cache ist ein kleiner, sehr schneller Zwischenspeicher im Prozessor.', true, 'Er hält häufig benötigte Daten bereit, damit die CPU nicht auf den langsameren Arbeitsspeicher warten muss.'],
    ['Eine neue 2-TB-Festplatte wird unter Windows kleiner angezeigt, weil Hersteller mit Dezimal- und Windows mit Binärpräfixen rechnet.', true, '2 TB = 2 · 10¹² Byte ≈ 1,82 TiB – Windows zeigt das als „1,81 TB“ an.'],
    ['Eine SSD sollte regelmäßig defragmentiert werden, um schneller zu werden.', false, 'Bei SSDs bringt Defragmentieren nichts und erzeugt nur unnötige Schreibvorgänge. Das Betriebssystem nutzt stattdessen TRIM.'],
  ];
  const hwc = {
    id: 'c', title: '3. Speicher und Laufwerke',
    build(rng) {
      const items = rng.sample(MEM_TF, 6);
      return { parts: [part('c', '<p>Sind die Aussagen richtig oder falsch?</p>', tfFields(items, 's'), tfExplain(items))] };
    },
  };

  // ================================================================ 4. Arbeitsspeicher aufrüsten
  const SPEEDS = { DDR4: [2400, 2666, 3200, 3600], DDR5: [4800, 5600, 6000] };
  const BOARD_MAX = { DDR4: 3200, DDR5: 5600 };
  const hwd = {
    id: 'd', title: '4. Arbeitsspeicher aufrüsten',
    build(rng) {
      const device = rng.pick(['Notebook', 'Mini-PC', 'Desktop-PC']);
      const form = device === 'Desktop-PC' ? 'DIMM' : 'SO-DIMM';
      const otherForm = form === 'DIMM' ? 'SO-DIMM' : 'DIMM';
      const type = rng.pick(['DDR4', 'DDR5']);
      const otherType = type === 'DDR4' ? 'DDR5' : 'DDR4';
      const max = BOARD_MAX[type];
      const instSpeed = rng.pick(SPEEDS[type].filter((s) => s <= max));
      const instCap = rng.pick([8, 16]);
      const name = (cap, t, sp, fm) => `${cap} GB ${t}-${sp} ${fm}`;
      // zwei passende (davon eins schneller als nötig), drei unpassende
      const chosenSpeed = rng.pick(SPEEDS[type].filter((s) => s > instSpeed));
      const chosenCap = rng.pick([8, 16, 32]);
      const chosen = name(chosenCap, type, chosenSpeed, form);
      const good = [chosen];
      let g2;
      do { g2 = name(rng.pick([8, 16, 32]), type, rng.pick(SPEEDS[type]), form); } while (good.includes(g2));
      good.push(g2);
      const bad = [
        name(rng.pick([8, 16, 32]), otherType, rng.pick(SPEEDS[otherType]), form),
        name(rng.pick([8, 16, 32]), type, rng.pick(SPEEDS[type]), otherForm),
        name(rng.pick([8, 16, 32]), otherType, rng.pick(SPEEDS[otherType]), otherForm),
      ];
      const opts = rng.shuffle(good.concat(bad));
      const runSpeed = Math.min(instSpeed, chosenSpeed, max);
      return {
        intro: `<p>Ein ${device} soll mehr Arbeitsspeicher bekommen. Eingebaut ist <strong>1 × ${name(instCap, type, instSpeed, form)}</strong>, ein zweiter Steckplatz ist frei. Laut Handbuch unterstützt das Gerät <strong>${type}-Module bis ${max} MT/s</strong> und bis 32 GB je Steckplatz.</p>`,
        parts: [
          part('a', '<p>Welche der angebotenen Module können Sie in den freien Steckplatz einsetzen? Wählen Sie alle passenden aus.</p>', [f.multi('m', 'Passende Module', opts, good.map((g) => opts.indexOf(g)), 3)],
            `<p>Passend sind Module mit <strong>gleichem Typ (${type})</strong> und <strong>gleicher Bauform (${form})</strong>: ${good.join(', ')}. ${otherType} passt mechanisch nicht (andere Kerbe), ${otherForm} ist die ${otherForm === 'DIMM' ? 'größere Desktop' : 'kleinere Notebook'}-Bauform. Ein höherer Takt ist kein Problem – das Modul läuft dann langsamer.</p>`),
          part('b', `<p>Sie setzen das Modul <strong>${chosen}</strong> ein.</p>`, [
            f.num('t', 'Mit welchem Takt arbeitet der Arbeitsspeicher danach?', runSpeed, 2, { unit: 'MT/s' }),
            f.num('c', 'Wie viel Arbeitsspeicher hat das Gerät danach insgesamt?', instCap + chosenCap, 1, { unit: 'GB' }),
          ], `<p>Alle Module laufen mit dem Takt des langsamsten Moduls bzw. dem Höchstwert des Systems: min(${instSpeed}, ${chosenSpeed}, ${max}) = <strong>${runSpeed} MT/s</strong>. Kapazität: ${instCap} GB + ${chosenCap} GB = <strong>${instCap + chosenCap} GB</strong>.${instCap === chosenCap ? '' : ' Bei unterschiedlich großen Modulen läuft Dual Channel nur für den gleich großen Teil – ideal sind zwei gleiche Module.'}</p>`),
        ],
      };
    },
  };

  // ================================================================ 5. Prozessor und Speicherhierarchie
  const HIER = ['Register', 'L1-Cache', 'L3-Cache', 'Arbeitsspeicher (RAM)', 'NVMe-SSD', 'SATA-SSD', 'Festplatte (HDD)'];
  const hwe = {
    id: 'e', title: '5. Prozessor und Speicherhierarchie',
    build(rng) {
      let desc, logical, expl;
      if (rng.chance(0.5)) {
        const cores = rng.pick([4, 6, 8, 12, 16]);
        const smt = rng.chance(0.7);
        logical = cores * (smt ? 2 : 1);
        desc = `Sockets: 1 · Kerne: ${cores} · Hyper-Threading/SMT: ${smt ? 'aktiviert' : 'deaktiviert'}`;
        expl = `${cores} Kerne × ${smt ? 2 : 1} Threads je Kern = <strong>${logical}</strong> logische Prozessoren.`;
      } else {
        const p = rng.pick([2, 4, 6, 8]);
        const e = rng.pick([4, 8, 16]);
        logical = p * 2 + e;
        desc = `Sockets: 1 · ${p} Performance-Kerne mit Hyper-Threading · ${e} Effizienz-Kerne ohne Hyper-Threading`;
        expl = `Performance-Kerne: ${p} × 2 = ${p * 2} Threads, Effizienz-Kerne: ${e} × 1 = ${e} Threads → <strong>${logical}</strong> logische Prozessoren.`;
      }
      const picked = rng.sample(HIER.map((h, i) => i), 5).sort((a, b) => a - b).map((i) => HIER[i]);
      const opts = rng.shuffle(picked);
      return { parts: [
        part('a', `<p>Der Task-Manager zeigt für die CPU eines PCs: <strong>${desc}</strong>.</p>`, [f.num('l', 'Wie viele logische Prozessoren werden angezeigt?', logical, 2)],
          `<p>${expl} Mit Hyper-Threading (SMT) bearbeitet ein physischer Kern zwei Threads abwechselnd und nutzt so Wartezeiten besser aus – er wird dadurch aber nicht doppelt so schnell.</p>`),
        part('b', '<p>Ordnen Sie die Speicher nach ihrer Zugriffsgeschwindigkeit, beginnend mit dem schnellsten.</p>', picked.map((h, i) => f.select('r' + i, `Platz ${i + 1}${i === 0 ? ' (am schnellsten)' : i === picked.length - 1 ? ' (am langsamsten)' : ''}`, opts, opts.indexOf(h), 1)),
          `<p>${picked.join(' → ')}</p><p>Je näher am Rechenwerk, desto schneller, kleiner und teurer pro Byte ist der Speicher.</p>`),
      ] };
    },
  };

  // ================================================================ 6. Monitor
  const RES = [
    [1920, 1080, 'Full HD', '16:9'], [2560, 1440, 'WQHD', '16:9'], [3840, 2160, '4K UHD', '16:9'], [1920, 1200, 'WUXGA', '16:10'],
    [2560, 1600, 'WQXGA', '16:10'], [3440, 1440, 'UWQHD', '21:9'], [1280, 1024, 'SXGA', '5:4'],
  ];
  const RATIOS = ['4:3', '5:4', '16:9', '16:10', '21:9'];
  const hwf = {
    id: 'f', title: '6. Monitor: Auflösung und Pixeldichte',
    build(rng) {
      const [w, h, nm, ratio] = rng.pick(RES);
      const diag = ratio === '21:9' ? rng.pick([34, 38]) : ratio === '5:4' ? rng.pick([17, 19]) : rng.pick([24, 27, 32]);
      const diagPx = Math.sqrt(w * w + h * h);
      const ppi = Math.round(diagPx / diag);
      const names = RES.map((r) => r[2]);
      return { parts: [
        part('a', `<p>Im Datenblatt eines ${diag}-Zoll-Monitors steht die Auflösung <strong>${w} × ${h} Pixel</strong>.</p>`, [
          f.select('n', 'Übliche Bezeichnung der Auflösung', names, names.indexOf(nm), 1),
          f.select('r', 'Seitenverhältnis', RATIOS, RATIOS.indexOf(ratio), 1),
          f.num('p', 'Anzahl der Pixel insgesamt', w * h, 1),
        ], `<p>${w} × ${h} heißt <strong>${nm}</strong>, Seitenverhältnis <strong>${ratio}</strong>. Pixel: ${fmt(w)} × ${fmt(h)} = <strong>${fmt(w * h)}</strong>.</p>`),
        part('b', '<p>Berechnen Sie die Pixeldichte. Runden Sie auf ganze ppi (Pixel pro Zoll).</p>', [f.num('d', 'Pixeldichte', ppi, 2, { unit: 'ppi', tol: 1 })],
          `<p>Diagonale in Pixeln: √(${fmt(w)}² + ${fmt(h)}²) = ${fmt(Math.round(diagPx * 100) / 100)} Pixel. Pixeldichte: ${fmt(Math.round(diagPx * 100) / 100)} ÷ ${diag} Zoll ≈ <strong>${ppi} ppi</strong>. Je höher die Pixeldichte, desto schärfer wirkt das Bild bei gleichem Abstand.</p>`),
      ] };
    },
  };

  // ================================================================ 7. Fehlerdiagnose
  const FAULTS = [
    ['Nach dem Einbau neuer Speichermodule startet der PC nicht. Es ertönen Pieptöne, der Monitor bleibt schwarz.', 'Arbeitsspeicher nicht richtig eingesetzt oder nicht kompatibel'],
    ['Nach jeder Trennung vom Stromnetz sind Datum und Uhrzeit in der Firmware falsch.', 'CMOS-Batterie leer'],
    ['Der PC schaltet sich bei rechenintensiven Programmen nach kurzer Zeit ab, der Lüfter ist sehr laut.', 'Überhitzung – Kühler verstaubt oder Wärmeleitpaste ausgetrocknet'],
    ['Der Monitor meldet „Kein Signal“, obwohl der PC läuft und der Monitor eingeschaltet ist.', 'Falscher Eingang am Monitor gewählt oder Kabel lose'],
    ['Beim Start erscheint die Meldung „No bootable device found“.', 'Startlaufwerk nicht erkannt oder Bootreihenfolge falsch'],
    ['Der PC bleibt komplett dunkel, kein Lüfter dreht sich, obwohl die Steckdose funktioniert.', 'Netzteil defekt oder am Netzteilschalter ausgeschaltet'],
    ['Die LED an der Netzwerkbuchse ist aus, Windows meldet „Netzwerkkabel nicht angeschlossen“.', 'Patchkabel defekt oder nicht eingesteckt'],
    ['Ein zwei Jahre alter Notebook-Akku ist nach einer Stunde leer und wölbt das Gehäuse leicht.', 'Akku verschlissen und aufgebläht – sofort austauschen'],
    ['Eine alte Festplatte wird immer langsamer und macht klackende Geräusche.', 'Mechanischer Defekt der Festplatte – sofort Daten sichern und tauschen'],
    ['Über USB-C lädt das Notebook ein Smartphone, ein angeschlossener USB-C-Monitor bleibt aber schwarz.', 'Anschluss unterstützt keinen DisplayPort-Alt-Mode'],
  ];
  const hwg = {
    id: 'g', title: '7. Fehlerdiagnose',
    build(rng) {
      const items = rng.sample(FAULTS, 5);
      const opts = FAULTS.map((x) => x[1]);
      return { parts: [part('g', '<p>Ordnen Sie jedem Fehlerbild die wahrscheinlichste Ursache zu.</p>', items.map((x, i) => f.select('e' + i, x[0], opts, opts.indexOf(x[1]), 1)),
        ul(items.map((x) => `${x[0]} → <strong>${x[1]}</strong>`)) + '<p>Bei der Fehlersuche zuerst das Einfachste prüfen: Strom, Kabel, Eingänge – dann die Komponenten.</p>')] };
    },
  };

  AP1.registerSet({
    id: 'training-hardware', kind: 'training', order: 118,
    title: 'Training: PC-Hardware',
    subtitle: 'Komponenten, Schnittstellen, Speicher, RAM aufrüsten, CPU, Monitor, Fehlerdiagnose',
    tasks: [hwa, hwb, hwc, hwd, hwe, hwf, hwg],
  });
})();
