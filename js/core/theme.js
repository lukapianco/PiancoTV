/* ==========================================================================
   theme.js — Tema Claro/Escuro
   Carregado de forma síncrona no <head> para aplicar o tema antes do primeiro
   paint. Por isso NÃO depende de nenhum outro módulo no carregamento.
   ========================================================================== */
window.App = window.App || {};

window.App.Theme = (function () {
  'use strict';

  const STORAGE_KEY = 'app.theme'; // mesmo prefixo de App.Utils.storage
  const THEMES = ['dark', 'light'];
  const DEFAULT_THEME = 'light'; // padrão do app (decisão D-16)

  let current = DEFAULT_THEME;

  function read() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function write(theme) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(theme));
    } catch (e) {
      /* modo privado / armazenamento cheio: segue sem persistir */
    }
  }

  function apply(theme) {
    current = theme;
    document.documentElement.setAttribute('data-theme', theme);
  }

  /** Aplica o tema salvo (ou o padrão). Chamado no <head>. */
  function applySaved() {
    const saved = read();
    apply(THEMES.includes(saved) ? saved : DEFAULT_THEME);
    return current;
  }

  function get() {
    return current;
  }

  function set(theme) {
    if (!THEMES.includes(theme)) {
      console.warn('[Theme] tema inválido: ' + theme);
      return current;
    }
    const previous = current;
    apply(theme);
    write(theme);
    if (window.App.Events && previous !== theme) {
      window.App.Events.emit('theme:change', { theme: theme, previous: previous });
    }
    return current;
  }

  function toggle() {
    return set(current === 'dark' ? 'light' : 'dark');
  }

  function isDark() {
    return current === 'dark';
  }

  return {
    THEMES: THEMES,
    applySaved: applySaved,
    get: get,
    set: set,
    toggle: toggle,
    isDark: isDark
  };
})();
