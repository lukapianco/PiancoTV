/* ==========================================================================
   profiles.js — Tela "Quem está assistindo?" (App.ProfilesScreen)
   Ver .ai/04-SCREENS-SPEC.md §1. Rota raiz: BACK sai do app na TV.
   8A: perfil com senha sem sessão → App.LoginModal (Quick Connect ou senha);
   "+ Adicionar perfil" → conta oculta (fora de /Users/Public). Mostra o nome do
   servidor ativo; no erro, "Trocar servidor" se houver outros salvos.
   ========================================================================== */
window.App = window.App || {};

window.App.ProfilesScreen = (function () {
  'use strict';

  function create() {
    const U = window.App.Utils;
    const guard = U.createRequestGuard();
    let root = null;
    let profiles = [];

    function goHome() {
      window.App.Router.reset('home', { filter: 'all' });
    }

    function onFail(err) {
      if (err && !err.cancelled) {
        window.App.Toast.show(err.message);
      }
    }

    function select(el) {
      const id = el.getAttribute('data-id');
      if (id === 'add') {
        window.App.Session.addProfile().then(goHome, onFail);
        return;
      }
      const profile = profiles.find(function (p) { return p.Id === id; });
      if (!profile) {
        return;
      }
      window.App.Session.enter(profile).then(goHome, onFail);
    }

    /** Outros servidores salvos (para "Trocar servidor" no erro). */
    function otherServers() {
      return window.App.JellyfinProvider.listServers().filter(function (s) { return !s.active; });
    }

    function renderServerName() {
      const src = window.App.Api.describeSource();
      const el = U.qs('.js-server', root);
      if (el) {
        el.textContent = src.name === 'jellyfin' ? 'Servidor ' + (src.serverName || 'Jellyfin') : '';
      }
    }

    /** Servidor fora do ar / sem rede: oferece tentar de novo ou revisar o servidor. */
    function renderError(err) {
      window.App.Splash.hide();
      const UI = window.App.UI;
      const row = U.qs('.js-row', root);
      row.classList.add('profiles__row--error');
      row.innerHTML =
        '<div class="profiles__error">' +
          '<p class="profiles__error-text">' + U.escape(err.message) + '</p>' +
          '<div class="btn-row js-error-actions">' +
            UI.button({ label: 'Tentar de novo', icon: 'arrowRight', attrs: { 'data-action': 'retry' } }) +
            (otherServers().length
              ? UI.button({ label: 'Trocar servidor', icon: 'server', variant: 'secondary', attrs: { 'data-action': 'server' } })
              : UI.button({ label: 'Servidor Jellyfin', icon: 'server', variant: 'secondary', attrs: { 'data-action': 'server' } })) +
          '</div>' +
        '</div>';
      window.App.Focus.pushLayer('screen', [{
        id: 'profiles-error',
        orientation: 'horizontal',
        items: function () { return U.qsa('.js-error-actions .btn', root); },
        onSelect: function (el) {
          const action = el.getAttribute('data-action');
          if (action === 'retry') {
            window.App.Router.reset('profiles');
          } else {
            window.App.Router.go('server');
          }
        }
      }], { initialZone: 'profiles-error' });
    }

    function render() {
      window.App.Splash.hide();
      const row = U.qs('.js-row', root);
      row.innerHTML = profiles.map(function (p) {
        return window.App.UI.profileTile(p);
      }).join('') + window.App.UI.addProfileTile();
      // Servidor sem perfis públicos (contas ocultas): explica o "Adicionar perfil"
      if (!profiles.length) {
        U.qs('.js-server', root).textContent += ' · nenhum perfil público: escolha "Adicionar perfil"';
      }

      const lastId = U.storage.get('lastProfileId', null);
      let initial = profiles.findIndex(function (p) { return p.Id === lastId; });
      if (initial < 0) {
        initial = 0;
      }

      window.App.Focus.pushLayer('screen', [{
        id: 'profiles',
        orientation: 'horizontal',
        items: function () { return U.qsa('.profile', row); },
        onSelect: select
      }], { initialZone: 'profiles', initialIndex: initial });
    }

    function mount(container) {
      root = container;
      root.classList.add('profiles');
      root.innerHTML =
        '<div class="profiles__brand">' + window.App.Icons.logo({ size: 'md' }) + '</div>' +
        '<div class="profiles__inner">' +
          '<h1 class="profiles__title">Quem está assistindo?</h1>' +
          '<div class="profiles__server js-server"></div>' +
          '<div class="profiles__row js-row"></div>' +
        '</div>';

      renderServerName();
      const token = guard.next();
      window.App.Api.getProfiles().then(function (list) {
        if (!guard.isCurrent(token) || !root) {
          return;
        }
        profiles = list;
        render();
      }).catch(function (err) {
        if (guard.isCurrent(token) && root) {
          renderError(err);
        }
      });
    }

    function unmount() {
      guard.cancel();
      root = null;
    }

    return {
      mount: mount,
      unmount: unmount,
      keepAwake: function () { return true; } // sem tela de descanso em Perfis (8E)
      // sem onBack: Router.back() na raiz sai do app na TV
    };
  }

  return { create: create };
})();
