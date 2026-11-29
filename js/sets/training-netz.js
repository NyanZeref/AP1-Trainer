/* Themen-Trainings: IPv6, Netzwerk-Grundlagen, Zahlensysteme. Jede Runde erzeugt neue Aufgaben. */
(function () {
  'use strict';
  const { f, util, net, fig } = AP1;
  const { fmt, esc } = util;
  const ul = (items) => '<ul>' + items.map((i) => `<li>${i}</li>`).join('') + '</ul>';
  const part = (id, prompt, fields, explanation, figure) => ({ id, label: '', prompt, fields, explanation, figure });

  // ================================================================ IPv6
  const hex = (g) => g.toString(16);
  const full = (gs) => gs.map((g) => g.toString(16).padStart(4, '0')).join(':');
  /** Kürzeste Schreibweise nach RFC 5952 (längste Nullfolge ab 2 Blöcken, die erste bei Gleichstand). */
  function compress(gs) {
    let best = -1, bestLen = 1;
    for (let i = 0; i < 8;) {
      if (gs[i] !== 0) { i++; continue; }
      let j = i;
      while (j < 8 && gs[j] === 0) j++;
      if (j - i > bestLen) { best = i; bestLen = j - i; }
      i = j;
    }
    if (best < 0) return gs.map(hex).join(':');
    return gs.slice(0, best).map(hex).join(':') + '::' + gs.slice(best + bestLen).map(hex).join(':');
  }
  function randGroup(rng) {
    return rng.pick([rng.int(1, 0xf), rng.int(0x10, 0xff), rng.int(0x100, 0xfff), rng.int(0x1000, 0xffff)]);
  }
  /** Adresse mit genau einer längsten Nullfolge (2–4 Blöcke) und weiteren Blöcken mit führenden Nullen. */
  function randAddr(rng) {
    const gs = [rng.pick([0x2001, 0x2a02, 0x2003, 0x2600]), rng.pick([0xdb8, 0x1b0, 0x8f0, rng.int(0x100, 0xfff)])];
    while (gs.length < 8) gs.push(randGroup(rng));
    const len = rng.int(2, 4);
    const start = rng.int(2, 8 - len);
    for (let i = start; i < start + len; i++) gs[i] = 0;
    // evtl. einzelner Nullblock an anderer Stelle (darf nicht an die Folge grenzen)
    const free = [2, 3, 4, 5, 6, 7].filter((i) => (i < start - 1 || i > start + len));
    if (free.length && rng.chance(0.4)) gs[rng.pick(free)] = 0;
    return gs;
  }
  const sameGroups = (a, b) => !!a && a.every((x, i) => x === b[i]);

  const v6a = {
    id: 'a', title: '1. IPv6-Adressen ausschreiben',
    build(rng) {
      const A = [randAddr(rng), randAddr(rng)];
      return { parts: [part('a', '<p>Schreiben Sie die gekürzten IPv6-Adressen vollständig aus (8 Blöcke mit je 4 Hexadezimalziffern).</p>',
        A.map((g, i) => f.text('f' + i, compress(g), 2, { check: (s) => s.trim().toLowerCase().replace(/\s+/g, '') === full(g), display: full(g), wide: true, placeholder: 'xxxx:xxxx:xxxx:xxxx:xxxx:xxxx:xxxx:xxxx' })),
        '<p>„::“ steht für so viele Nullblöcke, dass insgesamt 8 Blöcke entstehen. Jeder Block wird mit führenden Nullen auf 4 Stellen aufgefüllt.</p>' + ul(A.map((g) => `<code>${compress(g)}</code> → <code>${full(g)}</code>`)))] };
    },
  };

  const v6b = {
    id: 'b', title: '2. IPv6-Adressen kürzen',
    build(rng) {
      const A = [randAddr(rng), randAddr(rng)];
      return { parts: [part('b', '<p>Geben Sie die Adressen in der <strong>kürzesten</strong> zulässigen Schreibweise an.</p>',
        A.map((g, i) => f.text('k' + i, full(g), 2, {
          check: (s) => { const t = s.trim().toLowerCase().replace(/\s+/g, ''); return sameGroups(net.parseIPv6(t), g) && t.length <= compress(g).length; },
          display: compress(g), wide: true,
        })),
        '<p>Regeln: führende Nullen je Block weglassen; die <strong>längste</strong> Folge von Nullblöcken (mind. 2) durch „::“ ersetzen – „::“ darf nur einmal vorkommen. Ein einzelner Nullblock wird als „0“ geschrieben.</p>' + ul(A.map((g) => `<code>${full(g)}</code> → <code>${compress(g)}</code>`)))] };
    },
  };

  const v6c = {
    id: 'c', title: '3. Interface-ID nach EUI-64',
    build(rng) {
      const mac = net.randomMac(rng);
      const iid = net.eui64Groups(mac);
      const bytes = mac.map((b) => b.toString(16).padStart(2, '0'));
      const ll = [0xfe80, 0, 0, 0].concat(iid);
      return { parts: [part('c', `<p>Eine Netzwerkkarte hat die MAC-Adresse <code>${net.macWindows(mac)}</code>. Bilden Sie nach dem modifizierten EUI-64-Verfahren den Interface-Identifier und die Link-Local-Adresse.</p>`, [
        f.text('iid', 'Interface-Identifier (64 Bit, 4 Blöcke)', 3, { check: (s) => net.sameHexGroups(s, iid), display: net.groupsShort(iid), wide: true }),
        f.text('ll', 'Link-Local-Adresse (gekürzt oder ausgeschrieben)', 2, { check: (s) => sameGroups(net.parseIPv6(s), ll), display: compress(ll), wide: true }),
      ], ul([
        `MAC in der Mitte teilen: ${bytes.slice(0, 3).join('-')} | ${bytes.slice(3).join('-')}`,
        `<code>ff-fe</code> einfügen: ${bytes.slice(0, 3).join('')}fffe${bytes.slice(3).join('')}`,
        `Im 1. Byte das 7. Bit (Universal/Local-Bit) umkehren: ${bytes[0]} → ${(mac[0] ^ 2).toString(16).padStart(2, '0')}`,
        `Interface-ID: <strong>${net.groupsShort(iid)}</strong>, Link-Local: <strong>${compress(ll)}</strong> (Präfix fe80::/64)`,
      ]))] };
    },
  };

  const v6d = {
    id: 'd', title: '4. Präfix und Teilnetze',
    build(rng) {
      const site = [0x2001, 0xdb8, rng.int(0x100, 0xffff)];
      const sub = rng.int(1, 0xfff);
      const host = [rng.int(0, 0xfff), rng.int(0, 0xffff), rng.int(0, 0xffff), rng.int(1, 0xffff)];
      const addr = site.concat([sub]).concat(host);
      const k = rng.pick([48, 52, 56, 60]);
      const pre = site.concat([sub, 0, 0, 0, 0]);
      return { parts: [part('d', `<p>Ein Host hat die Adresse <code>${compress(addr)}/64</code>.</p>`, [
        f.text('net', 'Netzpräfix (z. B. in der Form xxxx:…::/64)', 2, {
          check: (s) => sameGroups(net.parseIPv6(s), pre),
          display: compress(pre) + '/64', wide: true,
        }),
        f.num('hb', 'Wie viele Bit hat der Interface-Identifier?', 64, 1, { unit: 'Bit' }),
        f.num('cnt', `Ein Unternehmen erhält ein /${k}-Präfix. Wie viele /64-Teilnetze kann es bilden?`, Math.pow(2, 64 - k), 2),
      ], `<p>/64 → die ersten 4 Blöcke sind das Netzpräfix, der Rest (64 Bit) wird 0: <strong>${compress(pre)}/64</strong>.</p><p>Von /${k} bis /64 stehen ${64 - k} Bit für Teilnetze zur Verfügung: 2<sup>${64 - k}</sup> = <strong>${fmt(Math.pow(2, 64 - k))}</strong> Teilnetze.</p>`)] };
    },
  };

  const V6TYPES = ['Global Unicast', 'Link-Local', 'Unique Local', 'Multicast', 'Loopback'];
  const v6e = {
    id: 'e', title: '5. IPv6-Adressarten erkennen',
    build(rng) {
      const g4 = () => [randGroup(rng), randGroup(rng), randGroup(rng), randGroup(rng)];
      const gen = {
        'Global Unicast': () => compress([rng.pick([0x2001, 0x2a02, 0x2003]), rng.int(0x100, 0xfff), rng.int(1, 0xffff), rng.int(1, 0xff)].concat(g4())),
        'Link-Local': () => compress([0xfe80, 0, 0, 0].concat(g4())),
        'Unique Local': () => compress([0xfd00 + rng.int(0, 0xff), rng.int(1, 0xffff), rng.int(1, 0xffff), rng.int(1, 0xff), 0, 0, 0, rng.int(1, 0xff)]),
        Multicast: () => rng.pick(['ff02::1', 'ff02::2', 'ff02::1:2', 'ff05::1:3', 'ff02::fb']),
        Loopback: () => '::1',
      };
      const types = rng.sample(V6TYPES, 4);
      return { parts: [part('e', '<p>Ordnen Sie jeder Adresse die Adressart zu.</p>',
        types.map((t, i) => f.select('t' + i, gen[t](), V6TYPES, V6TYPES.indexOf(t), 1)),
        ul(['<strong>Global Unicast</strong>: 2000::/3 – weltweit routbar (beginnt meist mit 2 oder 3)', '<strong>Link-Local</strong>: fe80::/10 – nur im lokalen Segment, bildet jedes Gerät selbst', '<strong>Unique Local</strong>: fc00::/7 (praktisch fd…) – private Adressen, vergleichbar mit 192.168.x.x', '<strong>Multicast</strong>: ff00::/8 – an eine Gruppe von Geräten', '<strong>Loopback</strong>: ::1 – das Gerät selbst']))] };
    },
  };

  AP1.registerSet({
    id: 'training-ipv6', kind: 'training', order: 105,
    title: 'Training: IPv6',
    subtitle: 'Ausschreiben und kürzen, EUI-64, Präfix und Teilnetze, Adressarten',
    intro() { return '<p>Hexadezimalziffern dürfen klein oder groß geschrieben werden.</p>'; },
    tasks: [v6a, v6b, v6c, v6d, v6e],
  });

  // ================================================================ Netzwerk-Grundlagen
  const LAYERS = ['7 – Anwendung', '6 – Darstellung', '5 – Sitzung', '4 – Transport', '3 – Vermittlung', '2 – Sicherung', '1 – Bitübertragung'];
  const OSI = [
    ['HTTP', 7], ['DNS', 7], ['DHCP', 7], ['SMTP', 7], ['FTP', 7], ['SSH', 7],
    ['TCP', 4], ['UDP', 4], ['Portnummer', 4],
    ['IP-Adresse', 3], ['Router', 3], ['ICMP (ping)', 3],
    ['MAC-Adresse', 2], ['Switch', 2], ['Frame', 2], ['ARP-Tabelle (MAC-Zuordnung)', 2],
    ['Hub', 1], ['Patchkabel', 1], ['Repeater', 1], ['Netzwerkdose', 1],
  ];
  const PORTS = [['HTTP', 80], ['HTTPS', 443], ['SSH', 22], ['FTP (Steuerung)', 21], ['Telnet', 23], ['SMTP', 25], ['DNS', 53], ['DHCP (Server)', 67], ['POP3', 110], ['IMAP', 143], ['RDP', 3389], ['SNMP', 161], ['NTP', 123], ['SMB', 445], ['LDAP', 389]];
  const ADDR_T = ['privat', 'öffentlich', 'APIPA (Link-Local)', 'Loopback'];
  const CMDS = [
    ['Sie wollen prüfen, ob ein anderer Rechner im Netz erreichbar ist.', 'ping'],
    ['Sie wollen sehen, über welche Router die Pakete zu einem Server laufen.', 'tracert'],
    ['Sie wollen IP-Adresse, MAC-Adresse, Gateway und DNS-Server des eigenen PCs sehen.', 'ipconfig /all'],
    ['Sie wollen prüfen, welche IP-Adresse zu einem Domainnamen gehört.', 'nslookup'],
    ['Sie wollen die bekannten Zuordnungen von IP- zu MAC-Adressen anzeigen.', 'arp -a'],
    ['Sie wollen beim DHCP-Server eine neue IP-Adresse anfordern.', 'ipconfig /renew'],
    ['Sie wollen den lokalen DNS-Zwischenspeicher leeren.', 'ipconfig /flushdns'],
    ['Sie wollen die offenen Verbindungen und lauschenden Ports anzeigen.', 'netstat'],
  ];
  const TRANS = [
    ['Abruf einer Webseite', 'TCP'], ['Internettelefonie (Sprachdaten)', 'UDP'], ['Dateiübertragung per FTP', 'TCP'],
    ['Live-Videostream', 'UDP'], ['E-Mail-Versand per SMTP', 'TCP'], ['Einfache DNS-Anfrage', 'UDP'],
    ['Fernwartung per SSH', 'TCP'], ['Zeitsynchronisation per NTP', 'UDP'], ['Online-Banking (HTTPS)', 'TCP'], ['DHCP-Adressvergabe', 'UDP'],
  ];

  const nga = {
    id: 'a', title: '1. OSI-Schichten zuordnen',
    build(rng) {
      const items = rng.sample(OSI, 6);
      return { parts: [part('a', '<p>Ordnen Sie jedem Begriff die passende OSI-Schicht zu.</p>', items.map((x, i) => f.select('o' + i, x[0], LAYERS, 7 - x[1], 1)),
        ul(items.map((x) => `${x[0]} → ${LAYERS[7 - x[1]]}`)) + '<p>Merkhilfe von unten: <em>Please Do Not Throw Salami Pizza Away</em> (Physical, Data Link, Network, Transport, Session, Presentation, Application).</p>')] };
    },
  };
  const ngb = {
    id: 'b', title: '2. Standardports',
    build(rng) {
      const items = rng.sample(PORTS, 5);
      return { parts: [part('b', '<p>Geben Sie den Standardport des Dienstes an.</p>', items.map((x, i) => f.num('p' + i, x[0], x[1], 1)), ul(items.map((x) => `${x[0]}: <strong>${x[1]}</strong>`)))] };
    },
  };
  const ngc = {
    id: 'c', title: '3. IPv4-Adressbereiche',
    build(rng) {
      const gen = [
        () => [`10.${rng.int(0, 255)}.${rng.int(0, 255)}.${rng.int(1, 254)}`, 0],
        () => [`172.${rng.int(16, 31)}.${rng.int(0, 255)}.${rng.int(1, 254)}`, 0],
        () => [`192.168.${rng.int(0, 255)}.${rng.int(1, 254)}`, 0],
        () => [`172.${rng.pick([rng.int(1, 15), rng.int(32, 99)])}.${rng.int(0, 255)}.${rng.int(1, 254)}`, 1],
        () => [`${rng.pick([85, 91, 141, 193, 212, 217])}.${rng.int(0, 255)}.${rng.int(0, 255)}.${rng.int(1, 254)}`, 1],
        () => [`192.${rng.pick([167, 169, 170])}.${rng.int(1, 255)}.${rng.int(1, 254)}`, 1],
        () => [`169.254.${rng.int(1, 254)}.${rng.int(1, 254)}`, 2],
        () => [`127.${rng.int(0, 255)}.${rng.int(0, 255)}.${rng.int(1, 254)}`, 3],
      ];
      const picks = rng.sample(gen, 5).map((g) => g());
      return { parts: [part('c', '<p>Ordnen Sie die Adressen ein.</p>', picks.map((x, i) => f.select('a' + i, x[0], ADDR_T, x[1], 1)),
        ul(['<strong>Privat</strong> (RFC 1918): 10.0.0.0/8, 172.16.0.0–172.31.255.255 (172.16.0.0/12), 192.168.0.0/16 – werden im Internet nicht geroutet', '<strong>APIPA</strong>: 169.254.0.0/16 – selbst vergeben, wenn kein DHCP-Server antwortet', '<strong>Loopback</strong>: 127.0.0.0/8 – das Gerät selbst', 'Alles andere (außer Sonderbereichen) ist <strong>öffentlich</strong> – Achtung: 172.15.x.x und 172.32.x.x sind öffentlich!']))] };
    },
  };
  const ngd = {
    id: 'd', title: '4. Netzwerkbefehle',
    build(rng) {
      const items = rng.sample(CMDS, 4);
      const opts = CMDS.map((c) => c[1]);
      return { parts: [part('d', '<p>Welcher Befehl (Windows) passt zur Situation?</p>', items.map((x, i) => f.select('c' + i, x[0], opts, opts.indexOf(x[1]), 1)))] };
    },
  };
  const nge = {
    id: 'e', title: '5. TCP oder UDP?',
    build(rng) {
      const items = rng.sample(TRANS, 5);
      return { parts: [part('e', '<p>Welches Transportprotokoll wird typischerweise verwendet?</p>', items.map((x, i) => f.select('t' + i, x[0], ['TCP', 'UDP'], x[1] === 'TCP' ? 0 : 1, 1)),
        '<p><strong>TCP</strong>: verbindungsorientiert, mit Bestätigung und Wiederholung – wenn alle Daten vollständig ankommen müssen. <strong>UDP</strong>: verbindungslos und schnell, ohne Wiederholung – wenn Geschwindigkeit wichtiger ist als einzelne verlorene Pakete (Echtzeit) oder für kurze Anfragen.</p>')] };
    },
  };

  AP1.registerSet({
    id: 'training-netzwerk', kind: 'training', order: 110,
    title: 'Training: Netzwerk-Grundlagen',
    subtitle: 'OSI-Modell, Standardports, private Adressen, Befehle, TCP/UDP',
    tasks: [nga, ngb, ngc, ngd, nge],
  });

  // ================================================================ Zahlensysteme
  const binOk = (n) => (s) => { const t = s.replace(/[\s_]/g, '').replace(/^0b/i, ''); return /^[01]+$/.test(t) && parseInt(t, 2) === n; };
  const hexOk = (n) => (s) => { const t = s.replace(/\s/g, '').replace(/^0x/i, '').replace(/h$/i, ''); return /^[0-9a-f]+$/i.test(t) && parseInt(t, 16) === n; };
  const bin8 = (n) => n.toString(2).padStart(8, '0');
  const binSteps = (n) => {
    const w = [128, 64, 32, 16, 8, 4, 2, 1];
    return w.filter((x) => n & x).join(' + ') + ' = ' + n;
  };

  const zsa = {
    id: 'a', title: '1. Dezimal ↔ Binär',
    build(rng) {
      const d = [rng.int(17, 255), rng.int(17, 255)], b = [rng.int(17, 255), rng.int(17, 255)];
      return { parts: [part('a', '<p>Wandeln Sie um.</p>', [
        ...d.map((n, i) => f.text('db' + i, `${n} (dezimal) → binär`, 1, { check: binOk(n), display: bin8(n) })),
        ...b.map((n, i) => f.num('bd' + i, `${bin8(n)} (binär) → dezimal`, n, 1)),
      ], ul(d.concat(b).map((n) => `${bin8(n)} = ${binSteps(n)}`)) + '<p>Stellenwerte eines Bytes: 128 · 64 · 32 · 16 · 8 · 4 · 2 · 1.</p>')] };
    },
  };
  const zsb = {
    id: 'b', title: '2. Dezimal ↔ Hexadezimal',
    build(rng) {
      const d = [rng.int(26, 255), rng.int(256, 4095)], h = [rng.int(26, 255), rng.int(256, 65535)];
      return { parts: [part('b', '<p>Wandeln Sie um (A = 10 … F = 15).</p>', [
        ...d.map((n, i) => f.text('dh' + i, `${n} (dezimal) → hexadezimal`, 1, { check: hexOk(n), display: n.toString(16).toUpperCase() })),
        ...h.map((n, i) => f.num('hd' + i, `${n.toString(16).toUpperCase()} (hex) → dezimal`, n, 1)),
      ], ul(d.concat(h).map((n) => { const s = n.toString(16).toUpperCase(); return `${s} = ${s.split('').map((c, i) => `${parseInt(c, 16)}·16<sup>${s.length - 1 - i}</sup>`).join(' + ')} = ${n}`; })))] };
    },
  };
  const zsc = {
    id: 'c', title: '3. Binär ↔ Hexadezimal',
    build(rng) {
      const a = rng.int(17, 255), b = rng.int(17, 255);
      return { parts: [part('c', '<p>Wandeln Sie um. Tipp: Jede Hex-Ziffer entspricht genau 4 Bit.</p>', [
        f.text('bh', `${bin8(a).slice(0, 4)} ${bin8(a).slice(4)} (binär) → hexadezimal`, 1, { check: hexOk(a), display: a.toString(16).toUpperCase() }),
        f.text('hb', `${b.toString(16).toUpperCase()} (hex) → binär`, 1, { check: binOk(b), display: bin8(b) }),
      ], `<p>${bin8(a).slice(0, 4)} = ${parseInt(bin8(a).slice(0, 4), 2).toString(16).toUpperCase()}, ${bin8(a).slice(4)} = ${parseInt(bin8(a).slice(4), 2).toString(16).toUpperCase()} → <strong>${a.toString(16).toUpperCase()}</strong></p><p>${b.toString(16).toUpperCase()} → ${b.toString(16).toUpperCase().padStart(2, '0').split('').map((c) => parseInt(c, 16).toString(2).padStart(4, '0')).join(' ')}</p>`)] };
    },
  };
  const zsd = {
    id: 'd', title: '4. Subnetzmasken binär',
    build(rng) {
      const p = rng.int(17, 30);
      const mask = net.prefixToMask(p);
      const oct = Math.floor((p - 1) / 8);
      const val = Number(mask.split('.')[oct]);
      const q = rng.int(1, 4) * 8 - rng.int(1, 7);
      const qm = net.prefixToMask(q);
      return { parts: [part('d', '<p>Subnetzmasken bestehen aus aufeinanderfolgenden Einsen.</p>', [
        f.text('m', `Präfix /${p} → Subnetzmaske in Dezimalschreibweise`, 2, { check: (s) => net.normIpv4(s) === mask, display: mask }),
        f.text('o', `Präfix /${p} → das ${oct + 1}. Oktett binär`, 1, { check: binOk(val), display: bin8(val) }),
        f.num('pr', `Subnetzmaske ${qm} → Präfixlänge`, q, 1, { unit: 'Bit' }),
      ], `<p>/${p}: ${p} Einsen → ${[0, 1, 2, 3].map((i) => bin8(Number(mask.split('.')[i]))).join('.')} = <strong>${mask}</strong></p><p>${qm}: Einsen zählen → <strong>/${q}</strong></p>`)] };
    },
  };

  AP1.registerSet({
    id: 'training-zahlensysteme', kind: 'training', order: 115,
    title: 'Training: Zahlensysteme',
    subtitle: 'Dezimal, Binär und Hexadezimal umrechnen, Subnetzmasken binär',
    intro() { return '<p>Binärzahlen dürfen mit führenden Nullen und Leerzeichen eingegeben werden, Hex-Zahlen auch mit „0x“.</p>'; },
    tasks: [zsa, zsb, zsc, zsd],
  });
})();
