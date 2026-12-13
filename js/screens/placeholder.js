/* ==========================================================================
   placeholder.js — Tela "Em breve" para seções ainda não implementadas
   (App.PlaceholderScreen). Uso:
     App.Router.register('releases', { create: function () {
       return App.PlaceholderScreen.create({ title, icon, phase, description, actions });
     } });
   actions: [{ id, label, icon, run: function () {} }]
   ========================================================================== */
window.App = window.App || {};

window.App.PlaceholderScreen = (function () {
  'use strict';

  function create(config) {
    const U = window.App.Utils;
    const cfg = config || {};
    const actions = cfg.actions && cfg.actions.length ? cfg.actions : [{
      id: 'home',
      label: 'Ir para o Início',
      icon: 'home',
      run: function () { window.App.Router.reset('home', { filter: 'all' }); }
    }];
    let root = null;

    function run(id) {
      const action = actions.find(function (a) { return a.id === id; });
      if (action && action.run) {
        action.run();
      }
    }

    function mount(container) {
      root = container;
      root.classList.add('wip-screen');
      root.innerHTML =
        '<div class="wip">' +
          '<div class="wip__icon">' + window.App.Icons.get(cfg.icon || 'info', { size: 56 }) + '</div>' +
          '<div class="wip__eyebrow">' + U.escape(cfg.phase || 'Em breve') + '</div>' +
          '<h1 class="wip__title">' + U.escape(cfg.title || '') + '</h1>' +
          '<p class="wip__subtitle">' + U.escape(cfg.description || '') + '</p>' +
          '<div class="btn-row js-actions">' +
            actions.map(function (a, i) {
              return window.App.UI.button({
                label: a.label,
                icon: a.icon,
                variant: i === 0 ? 'primary' : 'secondary',
                attrs: { 'data-action': a.id }
              });
            }).join('') +
          '</div>' +
        '</div>';

      window.App.Focus.pushLayer('screen', [{
        id: 'actions',
        orientation: 'horizontal',
        items: function () { return U.qsa('.js-actions .btn', root); },
        onSelect: function (el) { run(el.getAttribute('data-action')); }
      }], {
        initialZone: 'actions',
        onEdge: function (dir) {
          if (dir === 'UP' || dir === 'LEFT') {
            window.App.Sidebar.open();
          }
        }
      });
    }

    function unmount() {
      root = null;
    }

    function onBack() {
      window.App.Sidebar.open();
      return true;
    }

    return {
      mount: mount,
      unmount: unmount,
      onBack: onBack
    };
  }

  return { create: create };
})();
