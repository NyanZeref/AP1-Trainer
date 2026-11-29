/* Themen-Training: IPv4-Subnetting. Jede Runde erzeugt neue Netze. */
(function () {
  'use strict';
  const { f, util, net } = AP1;
  const { fmt } = util;
  const ul = (items) => '<ul>' + items.map((i) => `<li>${i}</li>`).join('') + '</ul>';

  const ipField = (id, label, answer, points) =>
    f.text(id, label, points, { check: (s) => net.normIpv4(s) === answer, display: answer, placeholder: 'a.b.c.d' });

  function randomHost(rng) {
    const k = rng.int(0, 2);
    if (k === 0) return '192.168.' + rng.int(0, 255) + '.' + rng.int(1, 254);
    if (k === 1) return '10.' + rng.int(0, 255) + '.' + rng.int(0, 255) + '.' + rng.int(1, 254);
    return '172.' + rng.int(16, 31) + '.' + rng.int(0, 255) + '.' + rng.int(1, 254);
  }

  const tA = {
    id: 'a',
    title: '1. Netz zu einer Adresse bestimmen',
    points: 6,
    build(rng) {
      const prefix = rng.int(18, 29);
      const ip = randomHost(rng);
      const s = net.subnetInfo(ip, prefix);
      return {
        parts: [{
          id: 'a', label: '',
          prompt: `<p>Ein Host hat die Adresse <code>${ip}/${prefix}</code>. Bestimmen Sie die folgenden Werte.</p>`,
          fields: [
            ipField('mask', 'Subnetzmaske (dezimal)', s.mask, 1),
            ipField('net', 'Netzadresse', s.network, 1),
            ipField('bc', 'Broadcastadresse', s.broadcast, 1),
            ipField('first', 'Erste nutzbare Hostadresse', s.firstHost, 1),
            ipField('last', 'Letzte nutzbare Hostadresse', s.lastHost, 1),
            f.num('hosts', 'Anzahl nutzbarer Hostadressen', s.hosts, 1),
          ],
          explanation: ul([
            `/${prefix} → ${prefix} Bit Netzanteil, ${32 - prefix} Bit Hostanteil → Maske <strong>${s.mask}</strong>`,
            `Blockgröße 2<sup>${32 - prefix}</sup> = ${fmt(s.size)} Adressen`,
            `Netzadresse: Host-Bits auf 0 → <strong>${s.network}</strong>`,
            `Broadcast: Host-Bits auf 1 → <strong>${s.broadcast}</strong>`,
            `Nutzbare Hosts: ${fmt(s.size)} − 2 = <strong>${fmt(s.hosts)}</strong> (${s.firstHost} bis ${s.lastHost})`,
          ]),
        }],
      };
    },
  };

  const tB = {
    id: 'b',
    title: '2. Netz in gleich große Subnetze aufteilen',
    points: 6,
    build(rng) {
      let baseIp, basePrefix, n, bits, newPrefix;
      do {
        basePrefix = rng.pick([16, 20, 22, 24, 24, 24]);
        baseIp = net.subnetInfo(randomHost(rng), basePrefix).network;
        n = rng.int(3, 40);
        bits = Math.ceil(Math.log2(n));
        newPrefix = basePrefix + bits;
      } while (newPrefix > 30);
      const count = Math.pow(2, bits);
      const k = rng.int(2, Math.min(count, n));
      const size = Math.pow(2, 32 - newPrefix);
      const kNet = net.intToIp(net.ipToInt(baseIp) + (k - 1) * size);
      const ks = net.subnetInfo(kNet, newPrefix);
      return {
        parts: [{
          id: 'b', label: '',
          prompt: `<p>Das Netz <code>${baseIp}/${basePrefix}</code> soll in mindestens <strong>${n} gleich große Subnetze</strong> aufgeteilt werden, die jeweils möglichst viele Hosts aufnehmen.</p>`,
          fields: [
            f.num('pre', 'Neue Präfixlänge', newPrefix, 1, { unit: 'Bit' }),
            ipField('mask', 'Neue Subnetzmaske', net.prefixToMask(newPrefix), 1),
            f.num('cnt', 'Anzahl tatsächlich entstehender Subnetze', count, 1),
            f.num('hosts', 'Nutzbare Hosts pro Subnetz', size - 2, 1),
            ipField('knet', `Netzadresse des ${k}. Subnetzes`, ks.network, 1),
            ipField('kbc', `Broadcastadresse des ${k}. Subnetzes`, ks.broadcast, 1),
          ],
          explanation: ul([
            `${n} Subnetze → 2<sup>${bits}</sup> = ${count} ≥ ${n} → ${bits} Bit leihen`,
            `/${basePrefix} + ${bits} = <strong>/${newPrefix}</strong> → Maske ${net.prefixToMask(newPrefix)}`,
            `Blockgröße 2<sup>${32 - newPrefix}</sup> = ${fmt(size)} → ${fmt(size - 2)} nutzbare Hosts`,
            `${k}. Subnetz: ${baseIp} + ${k - 1} × ${fmt(size)} = <strong>${ks.network}</strong>, Broadcast <strong>${ks.broadcast}</strong>`,
          ]),
        }],
      };
    },
  };

  const tC = {
    id: 'c',
    title: '3. Subnetzgröße für eine Hostanzahl wählen',
    points: 4,
    build(rng) {
      const H = rng.pick([rng.int(5, 60), rng.int(61, 500), rng.int(501, 4000)]);
      const hb = Math.ceil(Math.log2(H + 2));
      const prefix = 32 - hb;
      const usable = Math.pow(2, hb) - 2;
      return {
        parts: [{
          id: 'c', label: '',
          prompt: `<p>Eine Abteilung benötigt ein Subnetz für <strong>${fmt(H)} Hosts</strong>. Wählen Sie das kleinstmögliche passende Subnetz.</p>`,
          fields: [
            f.num('pre', 'Präfixlänge', prefix, 1, { unit: 'Bit' }),
            ipField('mask', 'Subnetzmaske', net.prefixToMask(prefix), 1),
            f.num('use', 'Nutzbare Hostadressen', usable, 1),
            f.num('free', 'Davon ungenutzt', usable - H, 1),
          ],
          explanation: `<p>Gesucht ist das kleinste n mit 2<sup>n</sup> − 2 ≥ ${fmt(H)} → n = ${hb} (2<sup>${hb}</sup> − 2 = ${fmt(usable)}). Präfix: 32 − ${hb} = <strong>/${prefix}</strong>, Maske ${net.prefixToMask(prefix)}. Ungenutzt: ${fmt(usable)} − ${fmt(H)} = ${fmt(usable - H)}.</p>`,
        }],
      };
    },
  };

  const tD = {
    id: 'd',
    title: '4. Liegen zwei Hosts im selben Netz?',
    points: 3,
    build(rng) {
      const prefix = rng.int(20, 28);
      const a = randomHost(rng);
      const sa = net.subnetInfo(a, prefix);
      const same = rng.chance(0.5);
      let bInt;
      if (same) {
        bInt = sa.networkInt + rng.int(1, sa.size - 2);
      } else {
        const off = rng.pick([-1, 1]) * rng.int(1, 3) * sa.size;
        bInt = sa.networkInt + off + rng.int(1, sa.size - 2);
      }
      const b = net.intToIp(bInt >>> 0);
      const sb = net.subnetInfo(b, prefix);
      const isSame = sa.network === sb.network;
      return {
        parts: [{
          id: 'd', label: '',
          prompt: `<p>Host 1 hat die Adresse <code>${a}</code>, Host 2 die Adresse <code>${b}</code>. Beide verwenden die Subnetzmaske <code>${net.prefixToMask(prefix)}</code>.</p>`,
          fields: [
            ipField('n1', 'Netzadresse Host 1', sa.network, 1),
            ipField('n2', 'Netzadresse Host 2', sb.network, 1),
            f.select('same', 'Können die Hosts ohne Router direkt kommunizieren?', ['Ja, gleiches Netz', 'Nein, verschiedene Netze'], isSame ? 0 : 1, 1),
          ],
          explanation: `<p>Netzadresse = Adresse UND Maske. Host 1 → ${sa.network}, Host 2 → ${sb.network}. ${isSame ? 'Gleich, also dasselbe Netz.' : 'Unterschiedlich, also braucht es einen Router.'}</p>`,
        }],
      };
    },
  };

  AP1.registerSet({
    id: 'training-subnetting',
    kind: 'training',
    order: 100,
    title: 'Training: IPv4-Subnetting',
    subtitle: 'Netz- und Broadcastadressen, Subnetze bilden, Hostanzahl · jede Runde neue Netze',
    intro() {
      return '<p>Rechnen Sie ohne Hilfsmittel wie Subnetzrechner. IP-Adressen werden in Punktschreibweise eingegeben, z. B. <code>192.168.10.0</code>.</p>';
    },
    tasks: [tA, tB, tC, tD],
  });
})();
