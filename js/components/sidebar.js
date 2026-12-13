/* ==========================================================================
   sidebar.js — Menu Lateral Flutuante (App.Sidebar)
   Overlay (não é rota). Ver .ai/04-SCREENS-SPEC.md §2 e D-44..D-46.

   Um ÚNICO contêiner (.sidebar__box) faz tudo:
     fechado  → recortado (clip-path) no tamanho da pílula "‹ 🏠 Início";
     aberto   → o recorte se estende até o painel (menu);
     perfis   → o recorte se ajusta à página "Mudar de perfil" (grade 2×2).
   Só clip-path e opacity animam; o conteúdo não se move.

   Abertura: as telas chamam App.Sidebar.open() (BACK, ↑ no topo, ← na borda).
   8B: com muitas bibliotecas os itens rolam (translate3d) dentro de uma janela
   de altura fixa (--sidebar-items-max): o item focado fica centralizado.
   ========================================================================== */
window.App = window.App || {};

window.App.Sidebar = (function () {
  'use strict';

  // Antes das bibliotecas
  const SECTIONS_TOP = [
    { key: 'search', label: 'Buscar', icon: 'search', route: 'search' },
    { key: 'home', label: 'Início', icon: 'home', route: 'home', params: { filter: 'all' } }
  ];
  // Recuo quando o servidor não devolve bibliotecas (ou falhou): filtros fixos
  const SECTIONS_FALLBACK = [
    { key: 'movies', label: 'Filmes', icon: 'film', route: 'home', params: { filter: 'movies' } },
    { key: 'series', label: 'Séries', icon: 'tv', route: 'home', params: { filter: 'series' } },
    { key: 'anime', label: 'Animes', icon: 'anime', route: 'home', params: { filter: 'anime' } }
  ];
  // Depois das bibliotecas
  const SECTIONS_BOTTOM = [
    { key: 'releases', label: 'Lançamentos', icon: 'calendar', route: 'releases' },
    { key: 'mylist', label: 'Minha Lista', icon: 'list', route: 'home', params: { filter: 'mylist' } },
    { key: 'lists', label: 'Listas', icon: 'playlist', route: 'home', params: { filter: 'lists' } },
    { key: 'settings', label: 'Ajustes', icon: 'settings', route: 'settings' },
    // Ferramenta de desenvolvimento (só com App.Config.dev)
    { key: 'design-system', label: 'Design System', icon: 'palette', route: 'design-system', dev: true }
  ];

  const FILTER_KEYS = { all: 'home', movies: 'movies', series: 'series', anime: 'anime', mylist: 'mylist', lists: 'lists' };
  const HIDDEN_ROUTES = { profiles: true, player: true };
  const BOX_W = 440;   // = --sidebar-w
  const PILL_H = 56;

  let root = null;
  let els = null;
  let opened = false;
  let page = 'menu';     // 'menu' | 'profiles'
  let available = false;
  let activeKey = 'home';
  let clockTimer = null;
  let pillVisible = true;
  let suppressed = {};
  let profiles = [];
  let size = { pillW: 160, menuH: 600, profilesH: 400, boxH: 600 };
  let librarySections = null;   // null = não carregadas → usa SECTIONS_FALLBACK
  let librariesUser = null;     // usuário dono da lista carregada
  let librariesToken = 0;
  let lastRoute = null;         // { name, params } — refaz a seção ativa quando as bibliotecas chegam

  /* ----------------------------- Helpers ----------------------------- */

  function U() { return window.App.Utils; }
  function I() { return window.App.Icons; }

  function isDev() {
    return !!(window.App.Config && window.App.Config.dev);
  }

  /** Lista atual: topo + bibliotecas do servidor (ou filtros fixos) + rodapé. */
  function sections() {
    const middle = librarySections && librarySections.length ? librarySections : SECTIONS_FALLBACK;
    return SECTIONS_TOP.concat(middle, SECTIONS_BOTTOM);
  }

  function visibleSections() {
    return sections().filter(function (s) { return !s.dev || isDev(); });
  }

  function findSection(key) {
    return sections().find(function (s) { return s.key === key; }) || null;
  }

  /** Ícone pelo CollectionType do Jellyfin (ou pelo nome); pasta como recuo. */
  function libraryIcon(lib) {
    const type = String(lib.CollectionType || '').toLowerCase();
    if (/anime/i.test(lib.Name || '')) {
      return 'anime';
    }
    return { movies: 'film', tvshows: 'tv', homevideos: 'camera', musicvideos: 'music', boxsets: 'collection' }[type] || 'folder';
  }

  function libraryKey(id) {
    return 'lib-' + id;
  }

  function toLibrarySection(lib) {
    return {
      key: libraryKey(lib.Id),
      label: lib.Name,
      icon: libraryIcon(lib),
      route: 'home',
      params: { filter: 'library', library: { Id: lib.Id, Name: lib.Name, CollectionType: lib.CollectionType } }
    };
  }

  function keyForRoute(name, params) {
    if (name === 'home') {
      if (params && params.filter === 'library' && params.library) {
        return libraryKey(params.library.Id);
      }
      return FILTER_KEYS[(params && params.filter) || 'all'] || 'home';
    }
    if (name === 'server') {
      return 'settings'; // Servidor Jellyfin é uma subtela de Ajustes
    }
    return name;
  }

  function isSuppressed() {
    return Object.keys(suppressed).some(function (k) { return suppressed[k]; });
  }

  function menuItems() {
    return U().qsa('.js-menu-item', els.menu);
  }

  function profileTiles() {
    return U().qsa('.profile', els.profiles);
  }

  /* ----------------------------- Recorte ----------------------------- */

  function setClip(value) {
    els.box.style.webkitClipPath = value;
    els.box.style.clipPath = value;
  }

  function measure() {
    size.pillW = Math.ceil(els.pill.offsetWidth);
    size.menuH = els.menu.offsetHeight;
    size.profilesH = els.profilesPage.offsetHeight;
    size.boxH = Math.max(size.menuH, size.profilesH);
    els.box.style.height = size.boxH + 'px';
  }

  function clipFor(mode) {
    if (mode === 'closed') {
      return 'inset(0px ' + (BOX_W - size.pillW) + 'px ' + (size.boxH - PILL_H) + 'px 0px round 28px)';
    }
    const h = mode === 'profiles' ? size.profilesH : size.menuH;
    return 'inset(0px 0px ' + (size.boxH - h) + 'px 0px round 24px)';
  }

  /** Reaplica o recorte sem animação (ex.: a pílula mudou de texto). */
  function snapClosed() {
    els.sidebar.classList.add('no-anim');
    measure();
    setClip(clipFor('closed'));
    void els.box.offsetWidth;
    els.sidebar.classList.remove('no-anim');
  }

  /* ------------------------------ Render ----------------------------- */

  function itemsHtml() {
    return visibleSections().map(function (s) {
      const divider = s.dev ? '<div class="sidebar__divider"></div>' : '';
      const aside = s.key === 'settings' ? '<span class="menu-item__aside js-theme-icon"></span>' : '';
      return divider +
        '<div class="menu-item focusable js-menu-item" data-key="' + U().escape(s.key) + '" data-label="' + U().escape(s.label) + '">' +
        I().get(s.icon, { size: 28 }) +
        '<span class="menu-item__label ellipsis">' + U().escape(s.label) + '</span>' + aside +
        '</div>';
    }).join('');
  }

  function render() {
    const items = itemsHtml();

    root.innerHTML =
      '<div class="sidebar is-hidden no-anim">' +
        '<div class="sidebar__dim"></div>' +
        '<div class="sidebar__box">' +
          '<div class="sidebar__pill js-pill"></div>' +
          '<div class="sidebar__page sidebar__page--menu js-page-menu">' +
            '<div class="menu-profile focusable js-menu-item" data-key="profile" data-label="Mudar de perfil">' +
              '<div class="js-avatar"></div>' +
              '<div class="menu-profile__text">' +
                '<div class="menu-profile__name ellipsis js-name"></div>' +
                '<div class="menu-profile__sub">Mudar de perfil</div>' +
              '</div>' +
              '<div class="menu-profile__clock tabular js-clock"></div>' +
            '</div>' +
            '<div class="sidebar__items-viewport js-items-viewport">' +
              '<div class="sidebar__items js-menu-items">' + items + '</div>' +
            '</div>' +
            '<div class="sidebar__brand">' + I().logo({ size: 'sm' }) + '</div>' +
          '</div>' +
          '<div class="sidebar__page sidebar__page--profiles js-page-profiles">' +
            '<div class="sidebar__subhead">' + I().get('chevronLeft', { size: 22 }) + I().get('user', { size: 24 }) +
              '<span>Mudar de perfil</span></div>' +
            '<div class="sidebar__profiles-panel"><div class="sidebar__profiles js-profiles"></div></div>' +
          '</div>' +
        '</div>' +
      '</div>';

    els = {
      sidebar: U().qs('.sidebar', root),
      box: U().qs('.sidebar__box', root),
      pill: U().qs('.js-pill', root),
      menu: U().qs('.js-page-menu', root),
      items: U().qs('.js-menu-items', root),
      viewport: U().qs('.js-items-viewport', root),
      profilesPage: U().qs('.js-page-profiles', root),
      profiles: U().qs('.js-profiles', root),
      avatar: U().qs('.js-avatar', root),
      name: U().qs('.js-name', root),
      clock: U().qs('.js-clock', root)
    };
  }

  function renderPill() {
    const section = findSection(activeKey) || findSection('home');
    els.pill.innerHTML = I().get('chevronLeft', { size: 22 }) + I().get(section.icon, { size: 24 }) +
      '<span>' + U().escape(section.label) + '</span>';
  }

  function renderProfile() {
    const user = window.App.State && window.App.State.user;
    els.avatar.innerHTML = user ? window.App.UI.avatar(user, 'sm') : '';
    els.name.textContent = user ? user.Name : '';
    renderProfiles();
  }

  function renderProfiles() {
    const user = window.App.State && window.App.State.user;
    els.profiles.innerHTML = profiles.map(function (p) {
      return window.App.UI.profileTile(p, {}, 'md');
    }).join('') + window.App.UI.addProfileTile({}, 'md');
    profileTiles().forEach(function (tile) {
      if (user && tile.getAttribute('data-id') === user.Id) {
        U().qs('.avatar', tile).insertAdjacentHTML('beforeend',
          '<span class="profile__check">' + I().get('check', { size: 22 }) + '</span>');
      }
    });
  }

  function renderThemeIcon() {
    const target = U().qs('.js-theme-icon', root);
    if (target) {
      target.innerHTML = I().get(window.App.Theme.isDark() ? 'moon' : 'sun', { size: 24 });
    }
  }

  function markActive() {
    menuItems().forEach(function (el) {
      el.classList.toggle('is-active', el.getAttribute('data-key') === activeKey);
    });
  }

  function updateVisibility() {
    els.sidebar.classList.toggle('is-pill-hidden', !pillVisible || isSuppressed());
  }

  /* ------------------------------ Relógio ---------------------------- */

  function tick() {
    els.clock.textContent = U().formatClock(new Date());
    clockTimer = setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
  }

  function stopClock() {
    clearTimeout(clockTimer);
    clockTimer = null;
  }

  /* ------------------------------ Páginas ---------------------------- */

  function setPage(name) {
    page = name;
    els.sidebar.classList.toggle('on-menu', name === 'menu');
    els.sidebar.classList.toggle('on-profiles', name === 'profiles');
    setClip(clipFor(name));
  }

  /** Mantém o item focado visível (centralizado) quando a lista passa da janela. */
  function followMenu(el) {
    let offset = 0;
    if (el && el.parentNode === els.items) {
      const max = Math.max(0, els.items.offsetHeight - els.viewport.clientHeight);
      offset = Math.max(0, Math.min(max, el.offsetTop + el.offsetHeight / 2 - els.viewport.clientHeight / 2));
    }
    U().setTransform(els.items, 0, -Math.round(offset));
  }

  function menuZone() {
    return {
      id: 'menu',
      orientation: 'vertical',
      items: menuItems,
      onFocus: followMenu,
      onSelect: selectMenu,
      nav: { left: null, right: onRight }
    };
  }

  function profilesZone() {
    return {
      id: 'profiles',
      orientation: 'grid',
      columns: 2,
      items: profileTiles,
      onSelect: selectProfile
    };
  }

  function showMenu(focusKey) {
    setPage('menu');
    window.App.Focus.setZones([menuZone()], { focus: false });
    const index = menuItems().findIndex(function (el) { return el.getAttribute('data-key') === focusKey; });
    window.App.Focus.focus('menu', Math.max(0, index));
  }

  function showProfiles() {
    setPage('profiles');
    window.App.Focus.setZones([profilesZone()], { focus: false });
    const user = window.App.State.user;
    const index = profileTiles().findIndex(function (t) { return user && t.getAttribute('data-id') === user.Id; });
    window.App.Focus.focus('profiles', Math.max(0, index));
  }

  function selectMenu(el) {
    const key = el.getAttribute('data-key');
    if (key === 'profile') {
      showProfiles();
      return;
    }
    const section = findSection(key);
    if (!section) {
      return;
    }
    close();
    if (section.key !== activeKey) {
      // Seções principais são raízes: a pilha não cresce (D-17)
      window.App.Router.reset(section.route, U().clone(section.params || {}));
    }
  }

  function selectProfile(tile) {
    const id = tile.getAttribute('data-id');
    function onFail(err) {
      if (err && !err.cancelled) {
        window.App.Toast.show(err.message);
      }
    }
    if (id === 'add') {
      close();
      window.App.Session.addProfile().then(function () {
        window.App.Router.reset('home', { filter: 'all' });
      }, onFail);
      return;
    }
    const user = window.App.State.user;
    const profile = profiles.find(function (p) { return p.Id === id; });
    close();
    if (!profile || (user && user.Id === id)) {
      return;
    }
    // Com senha e sem sessão: App.Session.enter abre o LoginModal (8A)
    window.App.Session.enter(profile).then(function (entered) {
      window.App.Router.reset('home', { filter: 'all' });
      window.App.Toast.show('Perfil: ' + entered.Name);
    }, onFail);
  }

  /** RIGHT: em "Ajustes" alterna o tema; nos demais itens fecha o menu. */
  function onRight(zone) {
    const el = menuItems()[zone.memory];
    if (el && el.getAttribute('data-key') === 'settings') {
      window.App.Theme.toggle();
      return true;
    }
    close();
    return true;
  }

  /* -------------------------------- API ------------------------------ */

  function open() {
    if (opened || !available || isSuppressed()) {
      return false;
    }
    opened = true;
    renderProfile();
    renderThemeIcon();
    markActive();
    measure();
    stopClock();
    tick();
    els.sidebar.classList.add('is-open');
    setPage('menu');

    const index = menuItems().findIndex(function (el) { return el.getAttribute('data-key') === activeKey; });
    window.App.Focus.pushLayer('sidebar', [menuZone()], {
      initialZone: 'menu',
      initialIndex: Math.max(0, index),
      onBack: function () {
        if (page === 'profiles') {
          showMenu('profile');
        } else {
          close();
        }
        return true;
      },
      onAction: function () {
        return true; // engole teclas de mídia/cores enquanto aberto
      }
    });

    window.App.Events.emit('sidebar:open', {});
    return true;
  }

  function close() {
    if (!opened) {
      return false;
    }
    opened = false;
    stopClock();
    els.sidebar.classList.remove('is-open', 'on-menu', 'on-profiles');
    setClip(clipFor('closed'));
    window.App.Focus.popLayer('sidebar');
    window.App.Events.emit('sidebar:close', {});
    return true;
  }

  function onRoute(e) {
    available = !!e.name && !HIDDEN_ROUTES[e.name];
    lastRoute = { name: e.name, params: e.params };
    if (opened) {
      // O Router já resetou o foco: só fecha visualmente
      opened = false;
      stopClock();
      els.sidebar.classList.remove('is-open', 'on-menu', 'on-profiles');
    }
    const key = keyForRoute(e.name, e.params);
    if (findSection(key)) {
      activeKey = key; // rotas que não são seção (ex.: 'details') mantêm a seção de origem
    }
    els.sidebar.classList.toggle('is-hidden', !available);
    pillVisible = true;
    updateVisibility();
    renderPill();
    if (available) {
      snapClosed();
      loadLibraries(false);
    }
  }

  function setPillVisible(visible) {
    pillVisible = !!visible;
    if (els) {
      updateVisibility();
    }
  }

  /** Esconde a pílula enquanto alguma camada pedir (ex.: 'peek', 'details'). */
  function suppress(key, on) {
    suppressed[key] = !!on;
    if (els) {
      updateVisibility();
    }
  }

  /** Redesenha só os itens (bibliotecas chegaram/mudaram), mantendo foco e recorte. */
  function renderItems() {
    const focused = U().qs('.js-menu-item.is-focused', els.menu);
    const focusKey = focused ? focused.getAttribute('data-key') : activeKey;
    els.items.innerHTML = itemsHtml();
    renderThemeIcon();
    markActive();
    if (opened && page === 'menu') {
      measure();
      showMenu(focusKey);
    } else if (!opened && available) {
      snapClosed();
    }
  }

  function librariesOwner() {
    const uid = window.App.Session && window.App.Session.userId();
    return uid ? window.App.Api.describeSource().name + ':' + uid : null;
  }

  /** Bibliotecas do usuário atual (uma vez por usuário/provider; falha → filtros fixos e nova tentativa depois). */
  function loadLibraries(force) {
    const owner = librariesOwner();
    if (!owner || (!force && owner === librariesUser)) {
      return;
    }
    const token = ++librariesToken;
    librariesUser = owner;
    window.App.Api.getLibraries().then(function (libs) {
      if (token !== librariesToken) {
        return;
      }
      librarySections = (libs || []).map(toLibrarySection);
      if (lastRoute) {
        const key = keyForRoute(lastRoute.name, lastRoute.params);
        if (findSection(key)) {
          activeKey = key;
        }
      }
      renderItems();
      renderPill();
    }, function () {
      if (token === librariesToken) {
        librariesUser = null; // tenta de novo na próxima troca de rota
      }
    });
  }

  function resetLibraries() {
    librariesToken++;
    librariesUser = null;
    librarySections = null;
    if (els) {
      renderItems();
    }
  }

  function loadProfiles() {
    window.App.Api.getProfiles().then(function (list) {
      profiles = list;
      renderProfiles();
    }, function () {
      profiles = []; // servidor fora do ar: a tela de Perfis já mostra o erro e as opções
    });
  }

  function init(container) {
    root = container || document.getElementById('sidebar-root');
    render();
    renderPill();
    loadProfiles();
    window.App.Events.on('route:change', onRoute);
    window.App.Events.on('theme:change', renderThemeIcon);
    window.App.Events.on('profile:change', function () {
      renderProfile();
      resetLibraries();
      loadLibraries(true);
    });
    window.App.Events.on('api:provider', resetLibraries);
  }

  return {
    getSections: visibleSections,
    init: init,
    open: open,
    close: close,
    isOpen: function () { return opened; },
    setPillVisible: setPillVisible,
    suppress: suppress,
    getActiveKey: function () { return activeKey; }
  };
})();
