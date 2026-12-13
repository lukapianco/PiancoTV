/* ==========================================================================
   home.js — Home (App.HomeScreen). Ver .ai/04-SCREENS-SPEC.md §3.
   Hero + filas (Continuar Assistindo, pôsteres, editoriais/Radar).
   params.filter: 'all' | 'movies' | 'series' | 'anime' | 'mylist' | 'lists' | 'library' (modo catálogo)
   'lists' (8B) = tela Listas: Curtidos + uma fila por playlist do Jellyfin, sem Hero.
   params.library: { Id, Name, CollectionType } quando filter = 'library' (biblioteca
                   do Jellyfin, filtrada pelo ParentId real — D-102)
   Início ('all') ganha a fila compacta "Suas Bibliotecas" logo após Continuar Assistindo.

   Rolagem vertical: o conteúdo inteiro move com translate3d (App.Scroller);
   ao focar uma fila, o título dela alinha a 120px do topo.
   Cards abrem o Peek (Fase 4); ⓘ do Hero abre Detalhes; Player (Fase 6) avisa.
   ========================================================================== */
window.App = window.App || {};

window.App.HomeScreen = (function () {
  'use strict';

  const FILTERS = ['all', 'movies', 'series', 'anime', 'mylist', 'lists', 'library'];
  const NO_HERO = { mylist: true, lists: true };
  // Skeletons do carregamento (pulsam só em opacity — .skeleton)
  const HERO_SKELETON =
    '<div class="home-skel-hero">' +
      '<div class="home-skel-hero__body">' +
        '<span class="skeleton home-skel-hero__title"></span>' +
        '<span class="skeleton skeleton--line home-skel-hero__meta"></span>' +
        '<div class="skeleton-row">' +
          '<span class="skeleton home-skel-hero__btn"></span><span class="skeleton home-skel-hero__btn"></span>' +
        '</div>' +
      '</div>' +
    '</div>';
  const ROW_SKELETON =
    '<div class="home-skel-row">' +
      '<span class="skeleton skeleton--line home-skel-row__title"></span>' +
      '<div class="skeleton-row">' + new Array(7).join('<span class="skeleton skeleton--poster"></span>') + '</div>' +
    '</div>';
  const EMPTY_TEXT = {
    mylist: 'Sua lista está vazia. Use o botão + nos destaques para adicionar títulos.',
    lists: 'Nada por aqui ainda. Em Detalhes, curta títulos ou use o botão de playlist para criar a primeira.',
    library: 'Esta biblioteca ainda não tem títulos para mostrar.',
    all: 'Nada por aqui ainda.'
  };
  const ROW_ANCHOR = 120;        // topo do título da fila focada
  const PANEL_TOP = 420;         // 1ª fila focada: o painel das filas sobe até aqui (D-80)
  const ACTIVATE_MARGIN = 600;   // carrega imagens de filas até 600px abaixo da tela

  function create() {
    const U = window.App.Utils;
    const Api = window.App.Api;
    const guard = U.createRequestGuard();

    let root = null;
    let content = null;
    let rowsEl = null;
    let scroller = null;
    let hero = null;
    let carousels = [];
    let filter = 'all';
    let library = null;   // biblioteca do modo catálogo (filter 'library')
    let restore = null;
    let unsubscribers = [];

    /* ----------------------------- Ações ------------------------------ */

    function itemName(item) {
      return item.Type === 'Episode' ? [item.SeriesName, U.formatEpisode(item)].filter(Boolean).join(' · ') : item.Name;
    }

    /** Filme, episódio ou série (a série toca o episódio de "Continuar"). */
    function play(item) {
      if (window.App.Api.getSourceInfo(item).isExternal) {
        window.App.Toast.show('"' + itemName(item) + '" ainda não está no servidor');
        return;
      }
      window.App.Router.go('player', { item: item });
    }

    /** Botão ⓘ do Hero: Detalhes direto (sem Peek). */
    function openDetails(item) {
      window.App.Router.go('details', { itemId: item.Id, item: item, fromPeek: false });
    }

    /** Card de uma fila: Peek com os itens da fila; ao fechar, a fila acompanha o item exibido. */
    function openPeek(row, index, cardEl) {
      window.App.PeekModal.open({
        items: row.items,
        index: index,
        sourceEl: cardEl,
        onClose: function (shownIndex) {
          window.App.Focus.focus(row.zone.id, shownIndex);
        }
      });
    }

    function openLibrary(lib) {
      window.App.Router.reset('home', {
        filter: 'library',
        library: { Id: lib.Id, Name: lib.Name, CollectionType: lib.CollectionType }
      });
    }

    /** Insere "Suas Bibliotecas" depois de Continuar Assistindo (ou no topo). */
    function withLibraries(sections, libraries) {
      if (!libraries || !libraries.length) {
        return sections;
      }
      const row = { id: 'libraries', title: 'Suas Bibliotecas', layout: 'library', items: libraries };
      const at = sections.length && sections[0].id === 'resume' ? 1 : 0;
      return sections.slice(0, at).concat([row], sections.slice(at));
    }

    /* ------------------------- Explorar (8D) -------------------------- */

    /** Escopo do Explorar para a seção atual (null = sem Explorar: Início, Animes, listas, coleções). */
    function browseScope() {
      if (!Api.hasFeature('browse')) {
        return null;
      }
      if (filter === 'library' && library && library.CollectionType !== 'boxsets') {
        return { library: library, title: library.Name };
      }
      if (filter === 'movies') {
        return { types: 'Movie', title: 'Filmes' };
      }
      if (filter === 'series') {
        return { types: 'Series', title: 'Séries' };
      }
      return null;
    }

    /** Fila "Explorar": Todos os títulos · Me surpreenda · um card por gênero (cards 'library'). */
    function exploreRow(scope, genreList) {
      function tile(id, name, browse, color) {
        return { Id: id, Name: name, Type: 'Genre', ImageTags: {}, _browse: browse, _source: 'server',
          _mock: { color: color, seed: id, images: {} } };
      }
      const items = [
        tile('browse-all', 'Todos os títulos', { scope: scope }, '#194B32'),
        tile('browse-surprise', 'Me surpreenda', { scope: scope, surprise: true }, '#3D2B6B')
      ].concat((genreList || []).slice(0, 24).map(function (g) {
        return U.extend(g, { _browse: { scope: scope, genre: g.Name } });
      }));
      return { id: 'explore', title: 'Explorar', layout: 'library', items: items };
    }

    /** Depois de Continuar Assistindo e Próximos Episódios. */
    function withExplore(sections, row) {
      if (!row) {
        return sections;
      }
      let at = 0;
      while (at < sections.length && (sections[at].id === 'resume' || sections[at].id === 'next-up')) {
        at += 1;
      }
      return sections.slice(0, at).concat([row], sections.slice(at));
    }

    function openBrowse(b) {
      if (b.surprise) {
        window.App.Toast.show('Sorteando um título…');
        Api.surprise(U.extend({ library: b.scope.library, types: b.scope.types }, {})).then(function (item) {
          if (!root) {
            return;
          }
          if (item) {
            openDetails(item);
          } else {
            window.App.Toast.show('Nada para sortear por aqui');
          }
        }, U.toastError('Me surpreenda'));
        return;
      }
      window.App.Router.go('browse', { scope: b.scope, genre: b.genre || '' });
    }

    function focusedItem() {
      const cur = window.App.Focus.current();
      if (cur.zoneId === 'hero' && hero) {
        return hero.getItem();
      }
      const row = carousels.find(function (c) { return c.zone.id === cur.zoneId; });
      const item = row ? row.getItem(cur.index) : null;
      return item && item.Type !== 'CollectionFolder' && item.Type !== 'Genre' ? item : null; // biblioteca/gênero não "tocam"
    }

    /* ---------------------------- Rolagem ----------------------------- */

    function activateVisible(offset) {
      const limit = offset + 1080 + ACTIVATE_MARGIN;
      carousels.forEach(function (row) {
        if (window.App.Scroller.offsetWithin(row.el, content) < limit) {
          row.activate();
        }
      });
    }

    /** Deslocamento em que o painel das filas fica a PANEL_TOP do topo (Hero compacto acima). */
    function compactOffset() {
      return window.App.Scroller.offsetWithin(rowsEl, content) - PANEL_TOP;
    }

    function onScroll(offset) {
      if (hero) {
        const compact = compactOffset();
        hero.setCompact(offset > 0 && offset <= compact + 1);
        root.classList.toggle('has-panel', offset > 0);
        hero.setParallax(Math.min(offset, compact + 400));
        hero.setDimmed(offset > compact + 1);
      }
      window.App.Sidebar.setPillVisible(offset === 0);
      activateVisible(offset);
    }

    function scrollToRow(row) {
      // Sem Hero, a primeira fila já está visível no topo: não rola
      if (!hero && row === carousels[0]) {
        scroller.scrollTo(0);
        return;
      }
      // Com Hero, a 1ª fila sobe só até o painel: título e botões do destaque ficam visíveis
      if (hero && row === carousels[0]) {
        scroller.scrollTo(compactOffset());
        return;
      }
      scroller.scrollTo(window.App.Scroller.offsetWithin(row.el, content) - ROW_ANCHOR);
    }

    /* ----------------------------- Build ------------------------------ */

    function build(featured, sections) {
      const zones = [];

      // Reconstrução (ex.: progresso mudou): descarta o Hero anterior
      if (hero) {
        hero.destroy();
        hero = null;
      }
      U.empty(U.qs('.js-hero', root));
      root.classList.remove('is-catalog-only');

      if (featured.length) {
        hero = window.App.Hero.create({ items: featured, onPlay: play, onInfo: openDetails });
        hero.zone.onFocus = function () { scroller.scrollTo(0); };
        U.qs('.js-hero', root).appendChild(hero.el);
        zones.push(hero.zone);
      } else {
        root.classList.add('is-catalog-only');
      }

      U.empty(rowsEl);
      if (!sections.length) {
        rowsEl.innerHTML = '<div class="home__empty">' + U.escape(EMPTY_TEXT[filter] || EMPTY_TEXT.all) + '</div>';
      }

      carousels = sections.map(function (section) {
        const row = window.App.Carousel.create({
          id: section.id,
          title: section.title,
          layout: section.layout,
          items: section.items,
          onSelect: function (item, index, cardEl) {
            // Biblioteca: vira a seção do menu (raiz da pilha, como no menu lateral — D-17)
            if (item._browse) {
              openBrowse(item._browse);
              return;
            }
            if (section.layout === 'library') {
              openLibrary(item);
              return;
            }
            // Continuar Assistindo vai direto para o Player (sem Peek)
            if (section.layout === 'resume') {
              play(item);
              return;
            }
            openPeek(row, index, cardEl);
          }
        });
        const carouselFocus = row.zone.onFocus;
        row.zone.onFocus = function (el, index, zone) {
          carouselFocus(el, index, zone);
          scrollToRow(row);
        };
        rowsEl.appendChild(row.el);
        zones.push(row.zone);
        return row;
      });

      // ↑ na primeira fila volta para o botão Reproduzir do Hero
      if (hero && carousels.length) {
        carousels[0].zone.nav = {
          up: function () {
            return window.App.Focus.focusElement(hero.getPlayButton());
          }
        };
      }

      window.App.Focus.setZones(zones);
      if (restore) {
        window.App.Focus.focus(restore.zoneId, restore.index);
      }
      activateVisible(scroller.getOffset());
    }

    function load() {
      const uid = window.App.Session.userId();
      const token = guard.next();
      const scope = browseScope();
      Promise.all([
        NO_HERO[filter] ? Promise.resolve([]) : Api.getFeatured(uid, filter, library),
        Api.getHomeSections(uid, filter, library),
        // Falha nas bibliotecas não derruba a Home: só some a fila
        filter === 'all' ? Api.getLibraries().then(null, function () { return []; }) : Promise.resolve([]),
        scope ? Api.getGenres({ library: scope.library, types: scope.types }) : Promise.resolve(null)
      ]).then(function (r) {
        if (!guard.isCurrent(token) || !root) {
          return;
        }
        // Catálogo vazio: sem fila Explorar (a mensagem de vazio continua)
        const explore = scope && r[1].length ? exploreRow(scope, r[3]) : null;
        build(r[0], withExplore(withLibraries(r[1], r[2]), explore));
      }).catch(function (err) {
        if (guard.isCurrent(token) && root) {
          U.empty(U.qs('.js-hero', root));
          rowsEl.innerHTML = '<div class="home__empty">Não foi possível carregar.</div>';
        }
        window.App.Toast.show('Erro ao carregar a Home: ' + err.message);
      });
    }

    /* -------------------------- Ciclo de vida -------------------------- */

    function syncHeroActive() {
      if (!hero) {
        return;
      }
      const cur = window.App.Focus.current();
      // Tela de descanso aberta: o destaque não avança por baixo (8E)
      const resting = window.App.Screensaver && window.App.Screensaver.isOpen();
      hero.setActive(cur.layer === 'screen' && cur.zoneId === 'hero' && !window.App.Sidebar.isOpen() && !resting);
    }

    function mount(container, params, context) {
      filter = FILTERS.includes(params && params.filter) ? params.filter : 'all';
      library = filter === 'library' ? (params.library || null) : null;
      if (filter === 'library' && !library) {
        filter = 'all';
      }
      restore = context && context.restore;
      root = container;
      root.classList.add('home');
      // Skeleton até os dados chegarem (build() troca tudo); sem Hero nas
      // listas, as filas começam no topo como no estado final
      root.classList.toggle('is-catalog-only', !!NO_HERO[filter]);
      root.innerHTML =
        '<div class="home__content js-content">' +
          '<div class="js-hero">' + (NO_HERO[filter] ? '' : HERO_SKELETON) + '</div>' +
          '<div class="home__rows js-rows">' + ROW_SKELETON + '</div>' +
        '</div>';
      content = U.qs('.js-content', root);
      rowsEl = U.qs('.js-rows', root);
      scroller = window.App.Scroller.create(content, { onChange: onScroll });

      window.App.Focus.pushLayer('screen', [], {
        initialZone: 'hero',
        onEdge: function (dir) {
          if (dir === 'UP' || dir === 'LEFT') {
            window.App.Sidebar.open();
          }
        }
      });

      unsubscribers.push(window.App.Events.on('focus:change', syncHeroActive));
      unsubscribers.push(window.App.Events.on('sidebar:open', syncHeroActive));
      unsubscribers.push(window.App.Events.on('screensaver:open', syncHeroActive));
      unsubscribers.push(window.App.Events.on('screensaver:close', syncHeroActive));
      load();
    }

    function unmount() {
      guard.cancel();
      if (hero) {
        hero.destroy();
      }
      unsubscribers.forEach(function (off) { off(); });
      unsubscribers = [];
      window.App.Sidebar.setPillVisible(true);
      hero = null;
      carousels = [];
      root = null;
    }

    /**
     * Voltou do Player com progresso novo: recarrega as filas mantendo o foco.
     * Com o Peek ativo por cima, espera ele fechar (as zonas da camada de cima
     * não podem ser trocadas por esta tela).
     */
    function refreshIfDirty() {
      // Listas: curtir/playlist mudados em Detalhes também recarregam (8B)
      const listsChanged = filter === 'lists' && window.App.State.listsDirty;
      if ((!window.App.State.progressDirty && !listsChanged) || !root) {
        return;
      }
      if (window.App.PeekModal.isActive()) {
        const off = window.App.Events.once('peek:close', function () {
          unsubscribers = unsubscribers.filter(function (fn) { return fn !== off; });
          refreshIfDirty();
        });
        unsubscribers.push(off);
        return;
      }
      window.App.State.progressDirty = false;
      if (filter === 'lists') {
        window.App.State.listsDirty = false;
      }
      const cur = window.App.Focus.current();
      restore = cur.layer === 'screen' && cur.zoneId ? { zoneId: cur.zoneId, index: cur.index } : null;
      load();
    }

    function onAction(action) {
      if (action === 'PLAY_PAUSE' || action === 'PLAY') {
        const item = focusedItem();
        if (item) {
          play(item);
        }
        return true;
      }
      return false;
    }

    function onBack() {
      window.App.Sidebar.open();
      return true;
    }

    return {
      keepAlive: true, // Detalhes (Fase 4) empilha por cima preservando foco e rolagem
      mount: mount,
      unmount: unmount,
      onAction: onAction,
      onBack: onBack,
      onPause: function () {
        if (hero) {
          hero.setActive(false);
        }
      },
      onResume: function () {
        window.App.Sidebar.setPillVisible(scroller.getOffset() === 0);
        syncHeroActive();
        refreshIfDirty();
      }
    };
  }

  return { create: create };
})();
