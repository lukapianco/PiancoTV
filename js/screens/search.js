/* ==========================================================================
   search.js — Buscar (App.SearchScreen). Ver .ai/04-SCREENS-SPEC.md §10.4 e §14.

   Esquerda: título, teclado virtual (App.Keyboard embutido) e, abaixo dele,
   "Buscas recentes" (chips; OK refaz a busca; localStorage app.search.history).
   Direita (rola por transform, App.Scroller): muda com o estado —
     vazio      → "Para começar": títulos sugeridos do servidor + gêneros;
     buscando   → skeleton (destaque + pôsteres);
     resultados → a busca em destaque ("rei"), filtros Tudo · Filmes · Séries ·
                  Animes (com contagem), "Melhor resultado" (card largo com a
                  arte e a logo) e as filas No servidor / Fora do servidor · No Radar;
     nada       → aviso com sugestão.
   → na borda direita do teclado vai para a coluna da direita; ← nela volta.
   ← na borda esquerda do teclado e BACK abrem o menu. OK numa capa → Detalhes
   (tela keepAlive: a busca continua ao voltar); ▶❚❚ toca o que é do servidor.
   ========================================================================== */
window.App = window.App || {};

window.App.SearchScreen = (function () {
  'use strict';

  const DEBOUNCE_MS = 450;
  const MIN_CHARS = 2;
  const RESULTS_W = 912;     // largura útil da coluna da direita
  const HISTORY_KEY = 'search.history';
  const HISTORY_MAX = 8;
  const HISTORY_SHOWN = 6;
  const FILTERS = [
    { id: 'all', label: 'Tudo' },
    { id: 'movies', label: 'Filmes' },
    { id: 'series', label: 'Séries' },
    { id: 'anime', label: 'Animes' }
  ];

  function matches(item, filter) {
    if (filter === 'movies') {
      return item.Type === 'Movie' && !item._isAnime;
    }
    if (filter === 'series') {
      return item.Type === 'Series' && !item._isAnime;
    }
    if (filter === 'anime') {
      return !!item._isAnime;
    }
    return true;
  }

  function create() {
    const U = window.App.Utils;
    const UI = window.App.UI;
    const I = window.App.Icons;
    const Api = window.App.Api;
    const guard = U.createRequestGuard();

    let root = null;
    let r = {};
    let kb = null;
    let detach = null;
    let scroller = null;
    let rows = [];             // filas (Carousel) da coluna da direita
    let hitItem = null;        // "Melhor resultado"
    let timer = null;
    let lastQuery = null;      // null: a 1ª chamada (campo vazio) desenha as sugestões
    let lastList = [];
    let filter = 'all';
    let mode = 'idle';         // idle | loading | results | empty
    let suggestions = null;    // { items, genres } — carregadas uma vez
    let paused = false;
    let zonesDirty = false;

    /* ------------------------------ Histórico ------------------------------ */

    function history() {
      const list = U.storage.get(HISTORY_KEY, []);
      return Array.isArray(list) ? list : [];
    }

    function remember(query) {
      const q = String(query || '').trim();
      if (q.length < MIN_CHARS) {
        return;
      }
      const list = [q].concat(history().filter(function (h) { return h.toLowerCase() !== q.toLowerCase(); }));
      U.storage.set(HISTORY_KEY, list.slice(0, HISTORY_MAX));
      renderHistory();
    }

    function renderHistory() {
      const list = history().slice(0, HISTORY_SHOWN);
      r.history.classList.toggle('is-hidden', !list.length);
      r.history.innerHTML = list.length
        ? '<h2 class="search__label">' + I.get('history', { size: 22 }) + '<span>Buscas recentes</span></h2>' +
          '<div class="search__chips">' +
            list.map(function (h) {
              return UI.button({ label: h, variant: 'secondary', className: 'chip', attrs: { 'data-query': h } });
            }).join('') +
            UI.button({ icon: 'close', iconOnly: true, variant: 'secondary', className: 'chip', attrs: { 'data-action': 'clear', 'data-label': 'Limpar histórico' } }) +
          '</div>'
        : '';
    }

    /* ------------------------------- Ações -------------------------------- */

    function openDetails(item) {
      remember(lastQuery);
      window.App.Router.go('details', { itemId: item.Id, item: item });
    }

    function play(item) {
      if (!item) {
        return;
      }
      if (Api.getSourceInfo(item).isExternal) {
        window.App.Toast.show('"' + item.Name + '" ainda não está no servidor');
        return;
      }
      remember(lastQuery);
      window.App.Router.go('player', { item: item });
    }

    function searchFor(q) {
      kb.setValue(q);
      clearTimeout(timer);
      runSearch(q);
    }

    /* ---------------------------- Coluna direita --------------------------- */

    function clearRight() {
      rows = [];
      hitItem = null;
      U.empty(r.right);
      scroller.reset();
    }

    function row(id, title, items) {
      const c = window.App.Carousel.create({
        id: id,
        title: title,
        layout: 'poster',
        items: items,
        padded: false,
        viewportWidth: RESULTS_W,
        onSelect: function (it) { openDetails(it); }
      });
      const base = c.zone.onFocus;
      c.zone.onFocus = function (el, index, zone) {
        base(el, index, zone);
        scroller.follow(c.el);
        // Capas que já passaram somem: a coluna tem folga à esquerda (para o
        // anel de foco) e elas apareceriam como uma fatia ao lado do teclado.
        const els = c.zone.items();
        for (let k = 0; k < els.length; k++) {
          els[k].classList.toggle('is-past', k < index);
        }
      };
      r.right.appendChild(c.el);
      c.activate();
      rows.push(c);
      return c;
    }

    /** Card largo com a arte, a logo (ou o nome), meta e sinopse curta. */
    function hitCard(item) {
      const info = Api.getSourceInfo(item);
      const el = U.html(
        '<div class="search-hit focusable" data-label="' + U.escape(item.Name) + '">' +
          '<div class="search-hit__frame on-media">' +
            '<img class="search-hit__img" alt="">' +
            '<div class="search-hit__shade"></div>' +
            '<div class="search-hit__body">' +
              '<div class="search-hit__eyebrow">Melhor resultado · <b>' + U.escape(info.label) + '</b></div>' +
              '<h3 class="search-hit__title js-hit-title"></h3>' +
              '<div class="search-hit__meta">' + U.escape(Api.getMetaLine(item)) + '</div>' +
              '<p class="search-hit__overview clamp-2">' + U.escape(item.Overview || '') + '</p>' +
            '</div>' +
            // Dicas que só aparecem com o card focado (deixa claro o que OK/▶ fazem)
            '<div class="search-hit__hint">' +
              (info.isExternal ? '' : '<span class="search-hit__key">' + I.get('play', { size: 18 }) + '</span><span>Assistir</span>') +
              '<span class="search-hit__key">OK</span><span>Detalhes</span>' +
            '</div>' +
          '</div>' +
        '</div>');
      const src = Api.getImage(item, 'Backdrop', { width: 960 });
      U.setImage(U.qs('.search-hit__img', el), src.url, src.fallback);
      UI.titleLogo(U.qs('.js-hit-title', el), Api.getLogoUrl(item, 480), item.Name);
      return el;
    }

    function renderIdle() {
      mode = 'idle';
      clearRight();
      const head = '<header class="search__head">' +
        '<div class="search__eyebrow">Para começar</div>' +
        '<h2 class="search__heading">O que vamos assistir?</h2>' +
        '<p class="search__summary">Digite pelo menos ' + MIN_CHARS + ' letras: a busca olha o servidor e o Radar (TMDB e AniList).</p>' +
      '</header>';
      r.right.insertAdjacentHTML('beforeend', head);
      if (!suggestions) {
        r.right.insertAdjacentHTML('beforeend', skeletonRows(false));
        loadSuggestions();
        refreshZones();
        return;
      }
      if (suggestions.items.length) {
        row('search-suggest', 'Talvez você goste', suggestions.items);
      }
      if (suggestions.genres.length) {
        r.right.insertAdjacentHTML('beforeend',
          '<h2 class="search__label search__label--right">' + I.get('scenes', { size: 22 }) + '<span>Gêneros no servidor</span></h2>' +
          '<div class="search__chips js-genres">' +
            suggestions.genres.slice(0, 12).map(function (g) {
              return UI.button({ label: g.Name, variant: 'secondary', className: 'chip', attrs: { 'data-genre': g.Name } });
            }).join('') +
          '</div>');
      }
      refreshZones();
    }

    function loadSuggestions() {
      if (!Api.hasFeature('browse')) {
        suggestions = { items: [], genres: [] };
        return;
      }
      Promise.all([
        Api.browse({ types: 'Movie,Series', sort: 'random', show: 'unplayed', limit: 12 }).then(null, function () { return { items: [] }; }),
        Api.getGenres({ types: 'Movie,Series' })
      ]).then(function (res) {
        suggestions = { items: res[0].items || [], genres: res[1] || [] };
        if (root && mode === 'idle') {
          renderIdle();
        }
      });
    }

    function skeletonRows(withHit) {
      return '<div class="search__skeleton">' +
        (withHit ? '<span class="skeleton skeleton--title"></span><span class="skeleton search__skeleton-hit"></span>' : '') +
        '<span class="skeleton skeleton--line search__skeleton-label"></span>' +
        '<div class="skeleton-row">' +
          '<span class="skeleton skeleton--poster"></span><span class="skeleton skeleton--poster"></span>' +
          '<span class="skeleton skeleton--poster"></span><span class="skeleton skeleton--poster"></span>' +
        '</div>' +
      '</div>';
    }

    function renderLoading(q) {
      mode = 'loading';
      clearRight();
      r.right.innerHTML = '<header class="search__head">' +
          '<div class="search__eyebrow">Buscando</div>' +
          '<h2 class="search__heading">“' + U.escape(q) + '”</h2>' +
        '</header>' + skeletonRows(true);
      refreshZones();
    }

    function countLabel(n) {
      return n ? ' <span class="chip__count">' + n + '</span>' : '';
    }

    function renderResults(list, q) {
      lastList = list;
      clearRight();
      if (!list.length) {
        mode = 'empty';
        r.right.innerHTML =
          '<div class="search__empty">' +
            '<div class="search__empty-icon">' + I.get('search', { size: 56 }) + '</div>' +
            '<h2 class="search__heading">Nada para “' + U.escape(q) + '”</h2>' +
            '<p class="search__summary">Confira a grafia ou tente o nome original do título. A busca já inclui o Radar (fora do servidor).</p>' +
          '</div>';
        refreshZones();
        return;
      }
      mode = 'results';
      const shown = list.filter(function (it) { return matches(it, filter); });
      const server = shown.filter(function (it) { return it._source === 'server'; });
      const radar = shown.filter(function (it) { return it._source !== 'server'; });
      const allServer = list.filter(function (it) { return it._source === 'server'; }).length;

      r.right.insertAdjacentHTML('beforeend',
        '<header class="search__head">' +
          '<div class="search__eyebrow">Resultados</div>' +
          '<h2 class="search__heading">“' + U.escape(q) + '”</h2>' +
          '<p class="search__summary">' + allServer + ' no servidor · ' + (list.length - allServer) + ' no Radar</p>' +
        '</header>' +
        '<div class="btn-row search__filters js-filters">' +
          FILTERS.map(function (f) {
            const n = list.filter(function (it) { return matches(it, f.id); }).length;
            return '<div class="btn btn--secondary chip focusable' + (f.id === filter ? ' is-selected' : '') + '"' +
              UI.attrString({ 'data-filter': f.id, 'data-label': f.label }) + '><span>' + U.escape(f.label) + '</span>' + countLabel(n) + '</div>';
          }).join('') +
        '</div>');

      if (!shown.length) {
        r.right.insertAdjacentHTML('beforeend', '<p class="search__summary search__none">Nada em ' +
          U.escape(FILTERS.filter(function (f) { return f.id === filter; })[0].label) + ' para “' + U.escape(q) + '”.</p>');
        refreshZones();
        return;
      }

      // Melhor resultado: o 1º do servidor (dá para tocar); sem ele, o 1º do Radar
      hitItem = server[0] || radar[0];
      r.right.appendChild(hitCard(hitItem));
      const restServer = server.filter(function (it) { return it !== hitItem; });
      const restRadar = radar.filter(function (it) { return it !== hitItem; });
      if (restServer.length) {
        row('search-server', 'No servidor · ' + server.length, restServer);
      }
      if (restRadar.length) {
        row('search-radar', 'Fora do servidor · No Radar · ' + radar.length, restRadar);
      }
      refreshZones();
    }

    /* -------------------------------- Foco --------------------------------- */

    /** Zonas da coluna direita, de cima para baixo, encadeadas por ↑/↓. */
    function rightZones() {
      const list = [];
      const filters = U.qs('.js-filters', r.right);
      if (filters) {
        list.push({
          id: 'search-filters',
          orientation: 'horizontal',
          items: function () { return U.qsa('.chip', filters); },
          onFocus: function () { scroller.scrollTo(0); },
          onSelect: function (el) {
            const next = el.getAttribute('data-filter');
            if (next === filter) {
              return;
            }
            filter = next;
            renderResults(lastList, lastQuery);
            window.App.Focus.focusElement(U.qs('[data-filter="' + filter + '"]', r.right));
          }
        });
      }
      const hit = U.qs('.search-hit', r.right);
      if (hit) {
        list.push({
          id: 'search-hit',
          orientation: 'horizontal',
          items: function () { return [hit]; },
          onFocus: function (el) { scroller.follow(el); },
          onSelect: function () { openDetails(hitItem); }
        });
      }
      rows.forEach(function (c) {
        list.push(c.zone);
      });
      const genres = U.qs('.js-genres', r.right);
      if (genres) {
        list.push({
          id: 'search-genres',
          orientation: 'horizontal',
          items: function () { return U.qsa('.chip', genres); },
          onFocus: function (el) { scroller.follow(el); },
          onSelect: function (el) {
            window.App.Router.go('browse', { scope: { types: 'Movie,Series', title: 'Todo o servidor' }, genre: el.getAttribute('data-genre') });
          }
        });
      }
      list.forEach(function (z, i) {
        z.nav = {
          left: 'search-keys',
          up: i === 0 ? null : list[i - 1].id,
          down: i === list.length - 1 ? null : list[i + 1].id
        };
      });
      return list;
    }

    function zones() {
      const keys = kb.zones[0];
      const actions = kb.zones[1];
      const right = rightZones();
      const toRight = function () {
        return right.length ? right[0].id : true; // nada à direita: fica no teclado
      };
      const hasHistory = !r.history.classList.contains('is-hidden');
      keys.nav = { right: toRight, down: 'search-actions' };
      actions.nav = { right: toRight, up: 'search-keys', down: hasHistory ? 'search-history' : null };
      const left = [keys, actions];
      if (hasHistory) {
        left.push({
          id: 'search-history',
          orientation: 'horizontal',
          nav: { up: 'search-actions', right: toRight, down: function () { return true; } },
          items: function () { return U.qsa('.chip', r.history); },
          onSelect: function (el) {
            if (el.getAttribute('data-action') === 'clear') {
              U.storage.set(HISTORY_KEY, []);
              renderHistory();
              refreshZones();
              window.App.Focus.focus('search-actions', 0);
              return;
            }
            searchFor(el.getAttribute('data-query'));
          }
        });
      }
      return left.concat(right);
    }

    /** Zonas novas mantendo o foco (zona que sumiu → teclado). Com Detalhes por cima, espera voltar. */
    function refreshZones() {
      if (paused) {
        zonesDirty = true;
        return;
      }
      zonesDirty = false;
      window.App.Focus.setZones(zones());
    }

    /* ------------------------------- Busca --------------------------------- */

    function runSearch(query) {
      const q = query.trim();
      if (q === lastQuery) {
        return;
      }
      lastQuery = q;
      if (q.length < MIN_CHARS) {
        guard.next();
        filter = 'all';
        lastList = [];
        renderIdle();
        return;
      }
      filter = 'all';
      renderLoading(q);
      const token = guard.next();
      Api.search(window.App.Session.userId(), q).then(function (list) {
        if (guard.isCurrent(token) && root) {
          renderResults(list || [], q);
        }
      }, function (err) {
        if (guard.isCurrent(token) && root) {
          clearRight();
          mode = 'empty';
          r.right.innerHTML = '<div class="search__empty"><h2 class="search__heading">Erro na busca</h2>' +
            '<p class="search__summary">' + U.escape(err.message) + '</p></div>';
          refreshZones();
        }
      });
    }

    function schedule(value) {
      clearTimeout(timer);
      timer = setTimeout(function () { runSearch(value); }, DEBOUNCE_MS);
    }

    /* ---------------------------- Ciclo de vida ---------------------------- */

    function mount(container) {
      root = container;
      root.classList.add('search');
      root.innerHTML =
        '<div class="search__left">' +
          '<div class="js-kb"></div>' +
          '<div class="search__history is-hidden js-history"></div>' +
        '</div>' +
        '<div class="search__right">' +
          '<div class="search__content js-right"></div>' +
        '</div>';
      r = { right: U.qs('.js-right', root), history: U.qs('.js-history', root) };
      scroller = window.App.Scroller.create(r.right, { sectionAnchor: 130, topComfort: 140, bottomComfort: 96 });

      kb = window.App.Keyboard.create({ idPrefix: 'search', onChange: schedule });
      U.qs('.js-kb', root).appendChild(kb.el);
      renderHistory();

      window.App.Focus.pushLayer('screen', zones(), {
        initialZone: 'search-keys',
        onEdge: function (dir) {
          if (dir === 'LEFT') {
            window.App.Sidebar.open();
          }
        }
      });
      runSearch('');
      detach = kb.attachPhysical();
    }

    function unmount() {
      guard.cancel();
      clearTimeout(timer);
      if (detach) {
        detach();
        detach = null;
      }
      rows = [];
      root = null;
    }

    function onAction(action) {
      if (action !== 'PLAY_PAUSE' && action !== 'PLAY') {
        return false;
      }
      const cur = window.App.Focus.current();
      if (cur.zoneId === 'search-hit') {
        play(hitItem);
      } else {
        const c = rows.filter(function (x) { return x.zone.id === cur.zoneId; })[0];
        if (c) {
          play(c.getItem(cur.index));
        }
      }
      return true;
    }

    return {
      keepAlive: true,
      mount: mount,
      unmount: unmount,
      onAction: onAction,
      // Digitação física só com a Busca visível (Detalhes por cima não recebe letras)
      onPause: function () {
        paused = true;
        if (detach) {
          detach();
          detach = null;
        }
      },
      onResume: function () {
        paused = false;
        if (zonesDirty) {
          refreshZones();
        }
        if (!detach && kb) {
          detach = kb.attachPhysical();
        }
      },
      onBack: function () {
        window.App.Sidebar.open();
        return true;
      }
    };
  }

  return { create: create };
})();
