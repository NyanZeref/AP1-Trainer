/* Netzwerk-Hilfsfunktionen: IPv4, Subnetting, MAC, IPv6 (EUI-64). */
(function () {
  'use strict';
  const AP1 = (window.AP1 = window.AP1 || {});

  function ipToInt(ip) {
    return ip.split('.').reduce((acc, o) => ((acc << 8) | (parseInt(o, 10) & 255)) >>> 0, 0) >>> 0;
  }
  function intToIp(n) {
    return [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
  }
  function prefixToMaskInt(prefix) {
    return prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  }
  function prefixToMask(prefix) { return intToIp(prefixToMaskInt(prefix)); }

  /** Liefert Netz-Infos zu einer Host-Adresse mit Präfix. */
  function subnetInfo(ip, prefix) {
    const ipInt = typeof ip === 'number' ? ip : ipToInt(ip);
    const mask = prefixToMaskInt(prefix);
    const net = (ipInt & mask) >>> 0;
    const size = Math.pow(2, 32 - prefix);
    const bc = (net + size - 1) >>> 0;
    return {
      prefix,
      mask: intToIp(mask),
      network: intToIp(net),
      broadcast: intToIp(bc),
      firstHost: intToIp(net + 1),
      lastHost: intToIp(bc - 1),
      hosts: size - 2,
      size,
      networkInt: net,
    };
  }

  /** Normalisiert eine eingegebene IPv4-Adresse; liefert null bei ungültiger Eingabe. */
  function normIpv4(s) {
    const t = String(s || '').trim().replace(/\s+/g, '');
    const m = t.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (!m) return null;
    const parts = m.slice(1).map(Number);
    if (parts.some((p) => p > 255)) return null;
    return parts.join('.');
  }

  /** Zufällige private /24-Umgebung. */
  function randomPrivateLan(rng) {
    const kind = rng.int(0, 2);
    if (kind === 0) return '192.168.' + rng.int(0, 254);
    if (kind === 1) return '10.' + rng.int(0, 254) + '.' + rng.int(0, 254);
    return '172.' + rng.int(16, 31) + '.' + rng.int(0, 254);
  }

  // --- MAC ---
  function randomMac(rng) {
    const b = [];
    for (let i = 0; i < 6; i++) b.push(rng.int(0, 255));
    b[0] = b[0] & 0xfc; // Unicast, global verwaltet
    return b;
  }
  function macWindows(b) { return b.map((x) => x.toString(16).padStart(2, '0').toUpperCase()).join('-'); }
  function macArp(b) { return b.map((x) => x.toString(16).padStart(2, '0')).join('-'); }

  // --- IPv6 / EUI-64 ---
  /** Interface-Identifier nach modifiziertem EUI-64 als 4 Zahlen (je 16 Bit). */
  function eui64Groups(mac) {
    const b = mac.slice();
    const e = [b[0] ^ 0x02, b[1], b[2], 0xff, 0xfe, b[3], b[4], b[5]];
    return [0, 2, 4, 6].map((i) => (e[i] << 8) | e[i + 1]);
  }
  function groupsShort(groups) { return groups.map((g) => g.toString(16)).join(':'); }
  function groupsFull(groups) { return groups.map((g) => g.toString(16).padStart(4, '0')).join(':'); }

  /** Prüft eine Hex-Gruppenliste (z. B. Interface-ID) unabhängig von führenden Nullen. */
  function sameHexGroups(input, groups) {
    const t = String(input || '').trim().toLowerCase().replace(/\s+/g, '');
    const parts = t.split(':');
    if (parts.length !== groups.length) return false;
    return parts.every((p, i) => /^[0-9a-f]{1,4}$/.test(p) && parseInt(p, 16) === groups[i]);
  }

  /** Wandelt eine IPv6-Adresse (auch gekürzt, mit /Präfix oder %Zone) in 8 Zahlen um; null bei ungültiger Eingabe. */
  function parseIPv6(str) {
    let t = String(str || '').trim().toLowerCase().replace(/\s+/g, '');
    t = t.replace(/%.*$/, '').replace(/\/\d+$/, '');
    if (!t || !/^[0-9a-f:]+$/.test(t)) return null;
    const dbl = t.split('::');
    if (dbl.length > 2) return null;
    const head = dbl[0] ? dbl[0].split(':') : [];
    const tail = dbl.length === 2 && dbl[1] ? dbl[1].split(':') : [];
    const all = head.concat(tail);
    if (all.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
    let groups;
    if (dbl.length === 2) {
      const fill = 8 - all.length;
      if (fill < 1) return null;
      groups = head.concat(Array(fill).fill('0'), tail);
    } else {
      if (all.length !== 8) return null;
      groups = all;
    }
    return groups.map((g) => parseInt(g, 16));
  }

  AP1.net = {
    parseIPv6,
    ipToInt, intToIp, prefixToMask, prefixToMaskInt, subnetInfo, normIpv4, randomPrivateLan,
    randomMac, macWindows, macArp, eui64Groups, groupsShort, groupsFull, sameHexGroups,
  };
})();
