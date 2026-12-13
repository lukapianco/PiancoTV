/* ==========================================================================
   app.js — Bootstrap
   1. Auto-scale do palco 1920x1080   2. Sessão (perfil ativo)
   3. Input / Focus / Router / Sidebar / Toast
   4. Despachante central de ações    5. Rotas e tela inicial
   ========================================================================== */
window.App = window.App || {};
window.App.VERSION = '0.3.0';
window.App.Config = {
  dev: true, // habilita a rota 'design-system', o item no menu e a rota inicial por #hash
  // Endereço sugerido no formulário do servidor (D-97): evita digitar na TV durante os testes
  defaultServerUrl: 'http://192.168.1.167:8096'
};
window.App.State = { user: null, theme: 'light' };

/* --------------------------------------------------------------------------
   App.Splash — splash estática do index.html (sem animação)
   Some de uma vez quando a 1ª tela tem conteúdo (Perfis: lista ou erro);
   fica no mínimo MIN_MS para não "piscar" e no máximo MAX_MS (segurança).
   -------------------------------------------------------------------------- */
window.App.Splash = (function () {
  'use strict';

  const MIN_MS = 2000; // servidor responde rápido: sem isto a splash só pisca (pedido do dono, 05/12)
  const MAX_MS = 10000;
  const shownAt = Date.now();
  let done = false;

  function hideNow() {
    const el = document.getElementById('splash');
    if (el) {
      el.classList.add('is-hidden');
    }
  }

  function hide() {
    if (done) {
      return;
    }
    done = true;
    setTimeout(hideNow, Math.max(0, MIN_MS - (Date.now() - shownAt)));
  }

  setTimeout(hide, MAX_MS);

  return { hide: hide, isVisible: function () { return !done; } };
})();

/* --------------------------------------------------------------------------
   App.Session — perfil ativo
   -------------------------------------------------------------------------- */
window.App.Session = (function () {
  'use strict';

  function getUser() {
    return window.App.State.user;
  }

  function userId() {
    const user = window.App.State.user;
    return user ? user.Id : null;
  }

  function setUser(profile) {
    window.App.State.user = profile || null;
    if (profile) {
      window.App.Utils.storage.set('lastProfileId', profile.Id);
    }
    window.App.Events.emit('profile:change', { user: profile || null });
  }

  /** Entra no perfil pelo provider (Jellyfin: sessão/token do usuário) e o torna ativo. */
  function switchTo(profile) {
    return window.App.Api.signIn(profile).then(function () {
      setUser(profile);
      return profile;
    });
  }

  /**
   * Entra no perfil cuidando do login (8A): sem sessão válida num perfil com
   * senha, abre o App.LoginModal (Quick Connect ou senha). Cancelar rejeita
   * com err.cancelled (a tela não mostra aviso).
   */
  function enter(profile) {
    return switchTo(profile).then(null, function (err) {
      if (err && err.code === 'needs-login' && window.App.LoginModal) {
        return window.App.LoginModal.open({ mode: 'profile', profile: profile, message: err.message })
          .then(function (user) {
            setUser(user);
            return user;
          });
      }
      throw err;
    });
  }

  /** "+ Adicionar perfil": conta oculta por Quick Connect ou usuário e senha. */
  function addProfile() {
    return window.App.LoginModal.open({ mode: 'add' }).then(function (user) {
      setUser(user);
      return user;
    });
  }

  /** Recupera o último perfil (ou o primeiro) — usado ao abrir direto numa rota via #hash. */
  function restore() {
    if (window.App.State.user) {
      return Promise.resolve(window.App.State.user);
    }
    const lastId = window.App.Utils.storage.get('lastProfileId', null);
    return window.App.Api.getProfiles().then(function (list) {
      const profile = list.find(function (p) { return p.Id === lastId; }) || list[0] || null;
      return profile ? switchTo(profile) : null;
    });
  }

  return {
    getUser: getUser,
    userId: userId,
    setUser: setUser,
    switchTo: switchTo,
    enter: enter,
    addProfile: addProfile,
    restore: restore
  };
})();

(function () {
  'use strict';

  const STAGE_W = 1920;
  const STAGE_H = 1080;

  /* ---------------------------------------------------------------------
     Auto-scale: palco fixo 1920x1080 centralizado com letterbox.
     Na TV (janela 1920x1080) a escala é 1 e nenhum transform é aplicado.
     --------------------------------------------------------------------- */
  function applyScale() {
    const viewport = document.getElementById('app-viewport');
    if (!viewport) {
      return;
    }
    const w = window.innerWidth;
    const h = window.innerHeight;
    const scale = Math.min(w / STAGE_W, h / STAGE_H);

    if (Math.abs(scale - 1) < 0.001) {
      viewport.style.transform = '';
      return;
    }
    const x = Math.round((w - STAGE_W * scale) / 2);
    const y = Math.round((h - STAGE_H * scale) / 2);
    viewport.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + scale + ')';
  }

  /* ---------------------------------------------------------------------
     Despachante central: Focus → tela → BACK no Router (D-12)
     --------------------------------------------------------------------- */
  function dispatch(action) {
    if (window.App.Focus.handle(action)) {
      return;
    }
    const screen = window.App.Router.currentScreen();
    if (screen && typeof screen.onAction === 'function' && screen.onAction(action) === true) {
      return;
    }
    if (action === 'BACK') {
      if (screen && typeof screen.onBack === 'function' && screen.onBack() === true) {
        return;
      }
      window.App.Router.back();
    }
  }

  /* ---------------------------------------------------------------------
     Rotas
     --------------------------------------------------------------------- */
  function placeholder(config) {
    return {
      create: function () {
        return window.App.PlaceholderScreen.create(config);
      }
    };
  }

  function registerRoutes() {
    const App = window.App;
    const R = App.Router;

    R.register('profiles', App.ProfilesScreen);
    R.register('home', App.HomeScreen);
    R.register('details', App.DetailsScreen);
    R.register('person', App.PersonScreen);
    R.register('browse', App.BrowseScreen);
    R.register('player', App.PlayerScreen);
    R.register('server', App.ServerScreen);

    R.register('search', App.SearchScreen);

    R.register('releases', App.ReleasesScreen);
    R.register('settings', App.SettingsScreen);

    if (App.Config.dev) {
      R.register('design-system', App.DesignSystemScreen);
    }
  }

  /** Em dev, abrir com #design-system, #home etc. vai direto para a rota. */
  function initialRoute() {
    if (!window.App.Config.dev) {
      return 'profiles';
    }
    const hash = String(window.location.hash || '').replace(/^#/, '');
    if (hash === 'screensaver') {
      return 'home'; // #screensaver: Home do último perfil + tela de descanso na hora (8E)
    }
    return hash && window.App.Router.has(hash) ? hash : 'profiles';
  }

  /** Em dev, mantém o #hash igual à rota atual (recarregar volta para a mesma tela). */
  function syncHash(e) {
    if (!window.App.Config.dev || !e.name) {
      return;
    }
    try {
      if (window.location.hash !== '#' + e.name) {
        window.location.replace('#' + e.name);
      }
    } catch (err) {
      /* ignora (ex.: ambiente sem suporte) */
    }
  }

  /* ---------------------------------------------------------------------
     Boot
     --------------------------------------------------------------------- */
  function boot() {
    const App = window.App;

    App.State.theme = App.Theme.get();
    App.Events.on('theme:change', function (e) {
      App.State.theme = e.theme;
    });

    applyScale();
    window.addEventListener('resize', App.Utils.rafThrottle(applyScale));

    // Fonte de dados: servidor Jellyfin ativo → provider real (D-97: sem modo demonstração).
    // Servidor salvo sem nenhum perfil ainda (contas ocultas) também conta: Perfis
    // mostra só "Adicionar perfil" (8A).
    const server = App.JellyfinProvider.loadConfig();
    const hasServer = !!server;
    if (hasServer) {
      App.Api.setProvider(App.JellyfinProvider.create(server));
    }

    App.Input.init();
    App.Screensaver.init(document.getElementById('app-viewport')); // depois do Input: ouve antes dele (8E)
    App.Focus.init();
    App.Router.init(document.getElementById('screen-root'));
    App.Toast.init(document.getElementById('overlay-root'));
    App.Sidebar.init(document.getElementById('sidebar-root'));
    App.Input.onAction(dispatch);

    registerRoutes();
    App.Events.on('route:change', syncHash);

    const route = initialRoute();
    // Perfis tira a splash quando a lista (ou o erro) chega; demais telas, ao abrir
    const offSplash = App.Events.on('route:change', function (e) {
      if (e.name !== 'profiles') {
        App.Splash.hide();
      }
      offSplash();
    });
    if (route === 'profiles') {
      // Sem servidor configurado: abre direto o formulário (endereço já preenchido).
      // Com servidor: Perfis já pede os usuários ao servidor.
      App.Router.reset(hasServer ? 'profiles' : 'server');
    } else {
      const previewScreensaver = window.location.hash === '#screensaver';
      App.Session.restore().then(function () {
        App.Router.reset(route, route === 'home' ? { filter: 'all' } : {});
        if (previewScreensaver) {
          App.Screensaver.show({ preview: true });
        }
      }, function () {
        // Servidor fora do ar / sem sessão: Perfis mostra o erro e as opções
        App.Router.reset('profiles');
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
