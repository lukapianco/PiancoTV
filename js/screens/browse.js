/* ==========================================================================
   browse.js — Explorar uma biblioteca (App.BrowseScreen) — Fase 8D
   Ver .ai/04-SCREENS-SPEC.md §14.

   params: { scope: { library?, types?, title }, genre?, sort? }
     scope.library → biblioteca do menu (ParentId real); scope.types → 'Movie' | 'Series'
     (Filmes/Séries do menu, sem biblioteca); title = nome mostrado no topo.

   Topo: biblioteca, título (gênero ou "Todos os títulos") e contagem.
   Barra: Ordenar · Gênero · Mostrar (cada um abre o App.ChoiceModal) · Me surpreenda.
   Grade de pôsteres (6 por linha) que carrega de 60 em 60 ao chegar perto do fim.
   OK numa capa → Peek com a grade carregada; ▶❚❚ toca. Sem menu lateral: BACK sai.
   ========================================================================== */
window.App = window.App || {};

window.App.BrowseScreen = (function () {
  'use strict';

  const COLUMNS = 6;
  const PAGE = 60;
  const MORE_AHEAD = COLUMNS * 2; // pede a próxima página a 2 linhas do fim
  const SORTS = [
    { id: 'name', label: 'A–Z' },
    { id: 'added', label: 'Adicionados recentemente' },
    { id: 'premiere', label: 'Lançamento' },
    { id: 'rating', label: 'Mais bem avaliados' },
    { id: 'random', label: 'Aleatória' }
  ];
  const SHOWS = [
    { id: 'all', label: 'Todos' },
    { id: 'unplayed', label: 'Não vistos' },
    { id: 'favorites', label: 'Na Minha Lista' }
  ];
  const SORT_KEY = 'browse.sort'; // localStorage app.browse.sort: última ordem usada

  function labelOf(list, id) {
    return (list.filter(function (o) { return o.id === id; })[0] || list[0]).label;
  }

  function create() {
    const U = window.App.Utils;
    const UI = window.App.UI;
    const Api = window.App.Api;
    const guard = U.createRequestGuard();

    let root = null;
    let r = {};
    let scroller = null;
    let scope = {};
    let state = { genre: '', sort: 'name', show: 'all' };
    let genres = [];
    let items = [];
    let total = 0;
    let loading = false;

    /* ----------------------------- Dados ------------------------------ */

    function query(extra) {
      return U.extend({ library: scope.library || undefined, types: scope.types || undefined, genre: state.genre || undefined,
        sort: state.sort, show: state.show }, extra || {});
    }

    function renderHead() {
      r.title.textContent = state.genre || 'Todos os títulos';
      r.count.textContent = loading && !items.length ? 'Carregando…'
        : total === 1 ? '1 título' : total + ' títulos';
      r.sort.querySelector('span').textContent = 'Ordem · ' + labelOf(SORTS, state.sort);
      r.genre.querySelector('span').textContent = 'Gênero · ' + (state.genre || 'Todos');
      r.show.querySelector('span').textContent = 'Mostrar · ' + labelOf(SHOWS, state.show);
    }

    function appendCards(list) {
      const frag = document.createDocumentFragment();
      list.forEach(function (item) {
        frag.appendChild(UI.posterCard(item));
      });
      r.grid.appendChild(frag);
    }

    /** Recomeça a grade (filtro/ordem mudou) e foca a 1ª capa se pedido. */
    function reload(focusGrid) {
      items = [];
      total = 0;
      U.empty(r.grid);
      r.empty.classList.add('is-hidden');
      loadPage(focusGrid);
    }

    function loadPage(focusGrid) {
      if (loading) {
        return;
      }
      loading = true;
      renderHead();
      // 1ª página: grade de skeletons no lugar das capas (2 linhas)
      const first = !items.length;
      if (first) {
        r.grid.innerHTML = new Array(13).join('<span class="skeleton skeleton--poster"></span>');
      }
      const token = guard.next();
      Api.browse(query({ startIndex: items.length, limit: PAGE })).then(function (res) {
        if (!guard.isCurrent(token) || !root) {
          return;
        }
        loading = false;
        if (first) {
          U.empty(r.grid);
        }
        // Aleatória: uma página só (outra página repetiria títulos)
        total = state.sort === 'random' ? Math.min(res.total, items.length + res.items.length) : res.total;
        items = items.concat(res.items);
        appendCards(res.items);
        renderHead();
        r.empty.classList.toggle('is-hidden', items.length > 0);
        if (focusGrid && items.length) {
          window.App.Focus.focus('browse-grid', 0);
        }
      }, function (err) {
        loading = false;
        if (root) {
          if (first) {
            U.empty(r.grid);
          }
          renderHead();
          window.App.Toast.show('Explorar: ' + err.message);
        }
      });
    }

    function maybeLoadMore(index) {
      if (!loading && items.length < total && index >= items.length - MORE_AHEAD) {
        loadPage(false);
      }
    }

    /* ----------------------------- Ações ------------------------------ */

    function choose(title, list, current, onPick) {
      window.App.ChoiceModal.open({
        title: title,
        subtitle: scope.title,
        items: list.map(function (o) {
          return { id: o.id, icon: o.icon || 'sliders', label: o.label, checked: o.id === current };
        }),
        onSelect: function (row, index, m) {
          m.close();
          if (row.id !== current) {
            onPick(row.id);
          }
        }
      });
    }

    function openSort() {
      choose('Ordenar por', SORTS, state.sort, function (id) {
        state.sort = id;
        U.storage.set(SORT_KEY, id);
        reload(false);
      });
    }

    function openGenre() {
      const list = [{ id: '', label: 'Todos os gêneros', icon: 'scenes' }].concat(genres.map(function (g) {
        return { id: g.Name, label: g.Name, icon: 'scenes' };
      }));
      choose('Gênero', list, state.genre, function (id) {
        state.genre = id;
        reload(false);
      });
    }

    function openShow() {
      choose('Mostrar', SHOWS, state.show, function (id) {
        state.show = id;
        reload(false);
      });
    }

    /** "Me surpreenda": um título aleatório (não visto) com o gênero atual → Detalhes. */
    function surprise() {
      window.App.Toast.show('Sorteando um título…');
      Api.surprise(query()).then(function (item) {
        if (!root) {
          return;
        }
        if (!item) {
          window.App.Toast.show('Nada para sortear com esses filtros');
          return;
        }
        window.App.Router.go('details', { itemId: item.Id, item: item, fromPeek: false });
      }, U.toastError('Me surpreenda'));
    }

    function play(item) {
      if (item) {
        window.App.Router.go('player', { item: item });
      }
    }

    /* ----------------------------- Foco ------------------------------- */

    function zones() {
      return [
        {
          id: 'browse-bar',
          orientation: 'horizontal',
          items: function () { return U.qsa('.btn', r.bar); },
          onFocus: function () { scroller.reset(); },
          onSelect: function (el) {
            const action = el.getAttribute('data-action');
            if (action === 'sort') {
              openSort();
            } else if (action === 'genre') {
              openGenre();
            } else if (action === 'show') {
              openShow();
            } else if (action === 'surprise') {
              surprise();
            }
          }
        },
        {
          id: 'browse-grid',
          orientation: 'grid',
          columns: COLUMNS,
          items: function () { return U.qsa('.card', r.grid); },
          onFocus: function (el, index) {
            scroller.follow(el);
            maybeLoadMore(index);
          },
          onSelect: function (el, index) {
            window.App.PeekModal.open({
              items: items,
              index: index,
              sourceEl: el,
              onClose: function (shownIndex) {
                window.App.Focus.focus('browse-grid', shownIndex);
              }
            });
          }
        }
      ];
    }

    /* -------------------------- Ciclo de vida -------------------------- */

    function mount(container, params) {
      const p = params || {};
      scope = p.scope || { title: 'Explorar' };
      state = {
        genre: p.genre || '',
        sort: p.sort || U.storage.get(SORT_KEY, 'name'),
        show: 'all'
      };
      if (!SORTS.some(function (o) { return o.id === state.sort; })) {
        state.sort = 'name';
      }
      root = container;
      root.classList.add('browse');
      root.innerHTML =
        '<div class="browse__content js-content">' +
          '<header class="browse__head">' +
            '<div class="browse__eyebrow">' + U.escape(scope.title || 'Explorar') + '</div>' +
            '<h1 class="browse__title js-title"></h1>' +
            '<div class="browse__count js-count"></div>' +
          '</header>' +
          '<div class="btn-row browse__bar js-bar">' +
            UI.button({ label: 'Ordem', icon: 'sliders', variant: 'secondary', attrs: { 'data-action': 'sort' } }) +
            UI.button({ label: 'Gênero', icon: 'scenes', variant: 'secondary', attrs: { 'data-action': 'genre' } }) +
            UI.button({ label: 'Mostrar', icon: 'check', variant: 'secondary', attrs: { 'data-action': 'show' } }) +
            UI.button({ label: 'Me surpreenda', icon: 'shuffle', attrs: { 'data-action': 'surprise' } }) +
          '</div>' +
          '<div class="browse__grid js-grid"></div>' +
          '<div class="browse__empty is-hidden js-empty">Nenhum título com esses filtros.</div>' +
        '</div>';
      ['content', 'title', 'count', 'bar', 'grid', 'empty'].forEach(function (k) {
        r[k] = U.qs('.js-' + k, root);
      });
      r.sort = U.qs('[data-action="sort"]', root);
      r.genre = U.qs('[data-action="genre"]', root);
      r.show = U.qs('[data-action="show"]', root);
      scroller = window.App.Scroller.create(r.content);

      window.App.Sidebar.suppress('browse', true);
      window.App.Focus.pushLayer('screen', zones(), { initialZone: 'browse-bar' });

      // Gêneros só para o seletor (falha → lista vazia, o botão continua)
      Api.getGenres(query({ genre: undefined })).then(function (list) {
        genres = list || [];
      });
      reload(false);
    }

    function unmount() {
      guard.cancel();
      window.App.Sidebar.suppress('browse', false);
      items = [];
      root = null;
    }

    function onAction(action) {
      if (action === 'PLAY_PAUSE' || action === 'PLAY') {
        const cur = window.App.Focus.current();
        if (cur.zoneId === 'browse-grid') {
          play(items[cur.index]);
        }
        return true;
      }
      return false;
    }

    function onBack() {
      window.App.Router.back();
      return true;
    }

    return {
      keepAlive: true, // Detalhes por cima: volta à mesma capa
      mount: mount,
      unmount: unmount,
      onAction: onAction,
      onBack: onBack,
      onResume: function () {
        window.App.Sidebar.suppress('browse', true);
      }
    };
  }

  return { create: create };
})();
