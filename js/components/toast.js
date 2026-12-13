/* ==========================================================================
   toast.js — Aviso curto na base da tela (App.Toast)
   ========================================================================== */
window.App = window.App || {};

window.App.Toast = (function () {
  'use strict';

  const DEFAULT_DURATION = 3200;

  let el = null;
  let timer = null;

  function init(root) {
    if (el) {
      return;
    }
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    (root || document.getElementById('overlay-root')).appendChild(el);
  }

  function hide() {
    if (el) {
      el.classList.remove('is-visible');
    }
  }

  function show(text, duration) {
    if (!el) {
      init();
    }
    el.textContent = text;
    void el.offsetWidth; // reinicia a transição se já estava visível
    el.classList.add('is-visible');
    clearTimeout(timer);
    timer = setTimeout(hide, duration || DEFAULT_DURATION);
  }

  return {
    init: init,
    show: show,
    hide: hide
  };
})();
