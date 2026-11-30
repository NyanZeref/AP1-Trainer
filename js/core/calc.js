/*
 * Einfacher Taschenrechner für Touch-Geräte (Handy, Tablet).
 *
 * Nur Grundrechenarten, Klammern, Wurzel, Quadrat und Prozent – ungefähr wie ein
 * nicht programmierbarer Taschenrechner in der Prüfung. Gerechnet wird mit einem
 * eigenen kleinen Parser (kein eval). Die Oberfläche erscheint als Leiste von unten.
 */
(function () {
  'use strict';
  const AP1 = (window.AP1 = window.AP1 || {});

  /** Wertet einen Ausdruck wie „12,5×(3+4)²÷√16“ aus. Gibt null bei Fehlern zurück. */
  function evaluate(src) {
    const s = String(src).replace(/\s/g, '').replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−').replace(/\./g, ',');
    let i = 0;
    const peek = () => s[i];
    const fail = () => { throw new Error('Syntax'); };
    function number() {
      const j = i;
      while (i < s.length && /[0-9,]/.test(s[i])) i++;
      const t = s.slice(j, i);
      if (!t || t === ',' || (t.match(/,/g) || []).length > 1) fail();
      return parseFloat(t.replace(',', '.'));
    }
    function primary() {
      if (peek() === '(') {
        i++;
        const v = expr();
        if (peek() === ')') i++; // fehlende schließende Klammern am Ende werden ergänzt
        else if (i < s.length) fail();
        return v;
      }
      return number();
    }
    function postfix() {
      let v = primary();
      while (peek() === '²' || peek() === '%') { v = peek() === '²' ? v * v : v / 100; i++; }
      return v;
    }
    function factor() {
      if (peek() === '−') { i++; return -factor(); }
      if (peek() === '√') { i++; const v = factor(); if (v < 0) fail(); return Math.sqrt(v); }
      return postfix();
    }
    function term() {
      let v = factor();
      while (peek() === '×' || peek() === '÷') {
        const op = s[i++];
        const r = factor();
        if (op === '÷' && r === 0) fail();
        v = op === '×' ? v * r : v / r;
      }
      return v;
    }
    function expr() {
      let v = term();
      while (peek() === '+' || peek() === '−') {
        const op = s[i++];
        const start = i;
        let r = term();
        // Wie beim Taschenrechner: „200 + 10 %“ = 200 + 10 % von 200 = 220 (nur bei einem reinen Prozentwert)
        if (s[i - 1] === '%' && !/[×÷]/.test(s.slice(start, i))) r = v * r;
        v = op === '+' ? v + r : v - r;
      }
      return v;
    }
    try {
      if (!s) return null;
      const v = expr();
      if (i !== s.length || !isFinite(v)) return null;
      return Number(v.toPrecision(12));
    } catch (e) {
      return null;
    }
  }

  const show = (v) => v.toLocaleString('de-DE', { maximumFractionDigits: 10 });
  const plain = (v) => String(v).replace('.', ','); // ohne Tausenderpunkte – für Antwortfelder

  // ------------------------------------------------------------ Oberfläche
  const KEYS = [
    ['C', 'clear'], ['⌫', 'back'], ['√', '√'], ['%', '%'],
    ['(', '('], [')', ')'], ['x²', '²'], ['÷', '÷'],
    ['7', '7'], ['8', '8'], ['9', '9'], ['×', '×'],
    ['4', '4'], ['5', '5'], ['6', '6'], ['−', '−'],
    ['1', '1'], ['2', '2'], ['3', '3'], ['+', '+'],
    ['0', '0'], [',', ','], ['±', 'neg'], ['=', '='],
  ];
  let el = null, expr = '', done = false, target = null;
  const OPS = '+−×÷';

  function build() {
    el = document.createElement('div');
    el.className = 'calc';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Taschenrechner');
    el.hidden = true;
    el.innerHTML = `<div class="calc-head"><span class="calc-grip" aria-hidden="true"></span><strong>Taschenrechner</strong>
        <button type="button" class="calc-close" data-c="close" aria-label="Taschenrechner schließen">✕</button></div>
      <div class="calc-screen" aria-live="polite"><div class="calc-expr"></div><div class="calc-res"></div></div>
      <div class="calc-keys">${KEYS.map(([label, k]) => `<button type="button" data-c="${k}" class="${OPS.includes(k) || k === '=' ? 'op' : /^[0-9,]$/.test(k) ? 'num' : 'fn'}${k === '=' ? ' eq' : ''}">${label}</button>`).join('')}</div>
      <button type="button" class="btn small calc-take" data-c="take">Ergebnis ins Antwortfeld übernehmen</button>`;
    // Tippen auf Tasten soll das Antwortfeld nicht fokussieren/die Bildschirmtastatur nicht öffnen
    el.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-c]');
      if (b) press(b.dataset.c);
    });
    // Nach unten wischen schließt die Leiste
    let y0 = null;
    const head = el.querySelector('.calc-head');
    head.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; }, { passive: true });
    head.addEventListener('touchend', (e) => { if (y0 != null && e.changedTouches[0].clientY - y0 > 50) close(); y0 = null; });
    document.body.appendChild(el);
  }

  function press(k) {
    const last = expr.slice(-1);
    if (k === 'close') { close(); return; }
    if (k === 'take') { take(); return; }
    if (k === 'clear') { expr = ''; done = false; }
    else if (k === 'back') { expr = done ? '' : expr.slice(0, -1); done = false; }
    else if (k === '=') {
      const v = evaluate(expr);
      if (v != null) { expr = plain(v); done = true; }
    } else if (k === 'neg') {
      // Vorzeichen der letzten Zahl umkehren
      const m = expr.match(/(^|[+−×÷(√])(−?)([0-9,]+)$/);
      if (m) {
        const start = expr.length - m[2].length - m[3].length;
        expr = expr.slice(0, start) + (m[2] ? '' : '−') + m[3];
      } else if (!expr || OPS.includes(last) || last === '(') expr += '−';
      done = false;
    } else if (/[0-9]/.test(k)) {
      if (done) expr = '';
      expr += k; done = false;
    } else if (k === ',') {
      if (done) expr = '';
      const cur = (expr.match(/[0-9,]*$/) || [''])[0];
      if (!cur.includes(',')) expr += cur ? ',' : '0,';
      done = false;
    } else if (OPS.includes(k)) {
      if (!expr) { if (k === '−') expr = '−'; }
      else if (OPS.includes(last)) expr = expr.slice(0, -1) + k;
      else if (last === '(' || last === '√') { if (k === '−') expr += k; }
      else expr += k;
      done = false;
    } else if (k === '(' || k === '√') {
      if (done) expr = '';
      expr += k; done = false;
    } else if (k === ')') {
      const open = (expr.match(/\(/g) || []).length - (expr.match(/\)/g) || []).length;
      if (open > 0 && /[0-9)²%]/.test(last)) expr += ')';
      done = false;
    } else if (k === '²' || k === '%') {
      if (/[0-9)²%]/.test(last)) expr += k;
      done = false;
    }
    paint();
  }

  function paint() {
    if (!el) return;
    const v = evaluate(expr);
    el.querySelector('.calc-expr').textContent = expr || '0';
    const unfinished = /[+−×÷(√,]$/.test(expr);
    el.querySelector('.calc-res').textContent = expr && !done ? (v != null ? '= ' + show(v) : unfinished ? '…' : 'nicht berechenbar') : '';
    const ok = target && document.body.contains(target) && v != null;
    el.querySelector('.calc-take').disabled = !ok;
  }

  function take() {
    const v = evaluate(expr);
    if (v == null || !target || !document.body.contains(target)) return;
    target.value = plain(v);
    target.dispatchEvent(new Event('input', { bubbles: true }));
    target.classList.add('pulse');
    setTimeout(() => target.classList.remove('pulse'), 1200);
  }

  function open() {
    if (!el) build();
    el.hidden = false;
    document.body.classList.add('calc-open');
    paint();
  }
  function close() {
    if (!el) return;
    el.hidden = true;
    document.body.classList.remove('calc-open');
  }
  function toggle() { if (el && !el.hidden) close(); else open(); }

  /** Antwortfeld, in das „übernehmen“ schreibt (zuletzt angetipptes Zahlenfeld). */
  function setTarget(input) { target = input; paint(); }

  /** Touch als Hauptbedienung (Handy, Tablet) – Notebooks mit Touchscreen melden meist Maus. */
  const isTouch = () => !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

  AP1.calc = { evaluate, open, close, toggle, setTarget, isTouch, isOpen: () => !!(el && !el.hidden) };
})();
