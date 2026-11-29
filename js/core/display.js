/*
 * Anzeige-Einstellungen (Hell/Dunkel, Schriftgröße).
 *
 * Wird im <head> geladen, damit die gewählte Darstellung schon vor dem ersten Zeichnen
 * gilt (kein kurzes Aufblitzen im falschen Farbschema). Gespeichert wird in
 * data.settings.display des normalen Speicherstands.
 */
(function () {
  const KEY = 'ap1-trainer.v1';
  const THEMES = ['auto', 'light', 'dark'];
  const SIZES = ['s', 'm', 'l', 'xl'];

  function read() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || '{}');
      const s = (d.settings && d.settings.display) || {};
      return { theme: THEMES.includes(s.theme) ? s.theme : 'auto', size: SIZES.includes(s.size) ? s.size : 'm' };
    } catch (e) {
      return { theme: 'auto', size: 'm' };
    }
  }

  function apply(pref) {
    const root = document.documentElement;
    if (pref.theme === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', pref.theme);
    if (pref.size === 'm') root.removeAttribute('data-fs'); else root.setAttribute('data-fs', pref.size);
  }

  apply(read());
  window.AP1 = window.AP1 || {};
  window.AP1.display = { read, apply, THEMES, SIZES };
})();
