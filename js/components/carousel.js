/* ==========================================================================
   carousel.js — Fila horizontal (App.Carousel)
   Layouts: 'poster' (2:3 limpo), 'resume' (Continuar Assistindo expandível),
            'editorial' (520x540 com texto; Radar com selo de origem),
            'library' (biblioteca do servidor, 16:9 compacto com o nome — D-102).

   const row = App.Carousel.create({ id, title, layout, items, onSelect, onFocusItem,
                                     padded: true, viewportWidth: 1776 });
   row.el     → <section> para inserir na tela
   row.zone   → zona pronta para App.Focus (id 'row-<id>')
   row.activate() → carrega as imagens visíveis (lazy)

   Rolagem: o trilho inteiro move com translate3d; o item focado alinha na
   safe area esquerda e o trilho trava no fim (sem espaço vazio à direita).
   ========================================================================== */
window.App = window.App || {};

window.App.Carousel = (function () {
  'use strict';

  const GAP = 24; // = --row-gap-x
  const PRELOAD_AHEAD = 3;

  // Larguras devem bater com os tokens --poster-w, --resume-w(-focused), --editorial-w
  const LAYOUTS = {
    poster: { width: 256, focusedWidth: 256 },
    resume: { width: 240, focusedWidth: 534 },
    editorial: { width: 520, focusedWidth: 780 },
    episode: { width: 384, focusedWidth: 384 },
    extra: { width: 448, focusedWidth: 448 },
    cast: { width: 160, focusedWidth: 160 },
    library: { width: 384, focusedWidth: 384 }
  };

  function esc(value) {
    return window.App.Utils.escape(value);
  }

  /* ------------------------------ Cards ------------------------------ */

  function posterCard(item) {
    const U = window.App.Utils;
    const corner = item._badge === 'Novo episódio'
      ? '<div class="card__corner"><span class="badge badge--gold">Novo episódio</span></div>'
      : '';
    const el = U.html(
      '<div class="card card--poster focusable"' + window.App.UI.attrString({ 'data-id': item.Id, 'data-label': item.Name }) + '>' +
        '<img class="card__img" alt="" width="256" height="384">' + corner +
      '</div>');
    return {
      el: el,
      load: function () {
        const src = window.App.Api.getPosterImage(item, { width: 384 });
        U.setImage(U.qs('.card__img', el), src.url, src.fallback);
      }
    };
  }

  function resumeCard(item) {
    const U = window.App.Utils;
    const Api = window.App.Api;
    const isEpisode = item.Type === 'Episode';
    const name = isEpisode ? item.SeriesName : item.Name;
    // Partes vazias (episódio sem número, duração < 1 min) não geram separador solto
    const caption = [isEpisode ? [name, U.formatEpisode(item)].filter(Boolean).join(' · ') : name, U.formatRemaining(item)]
      .filter(Boolean).join(' • ');
    const progress = Api.getProgress(item).toFixed(3);

    const el = U.html(
      '<div class="card card--resume focusable"' + window.App.UI.attrString({ 'data-id': item.Id, 'data-label': name }) + '>' +
        '<div class="card__frame on-media">' +
          '<img class="card__img card__img--poster" alt="">' +
          '<img class="card__img card__img--wide" alt="">' +
          '<div class="card__shade"></div>' +
          '<div class="card__label clamp-2">' + esc(name) + '</div>' +
          '<div class="progress card__progress"><div class="progress__fill" style="transform:scaleX(' + progress + ')"></div></div>' +
        '</div>' +
        '<div class="card__caption ellipsis">' + esc(caption) + '</div>' +
      '</div>');
    return {
      el: el,
      load: function () {
        const poster = Api.getPosterImage(item, { width: 384 });
        const wide = Api.getWideImage(item, { width: 560 });
        U.setImage(U.qs('.card__img--poster', el), poster.url, poster.fallback);
        U.setImage(U.qs('.card__img--wide', el), wide.url, wide.fallback);
      }
    };
  }

  function editorialCard(item) {
    const U = window.App.Utils;
    const Api = window.App.Api;
    const source = Api.getSourceInfo(item);
    const corner = source.isExternal
      ? '<div class="card__corner"><span class="badge badge--radar">' + esc(source.label) + '</span></div>'
      : '';
    const badge = item._badge
      ? '<div class="badge-row"><span class="badge ' + (item._badge === 'Novo' ? 'badge--new' : 'badge--gold') + '">' + esc(item._badge) + '</span></div>'
      : '';
    const status = source.isExternal && item._radar
      ? '<span class="card__status">' + esc(item._radar.status) + '</span>'
      : '';

    const el = U.html(
      '<div class="card card--editorial focusable"' + window.App.UI.attrString({ 'data-id': item.Id, 'data-label': item.Name }) + '>' +
        '<div class="card__frame on-media">' +
          '<img class="card__img" alt="">' +
          '<div class="card__shade card__shade--full"></div>' +
          corner +
          '<div class="card__body">' +
            badge +
            '<div class="card__title clamp-2">' + esc(item.Name) + '</div>' +
            '<div class="card__meta"><span>' + esc(Api.getMetaLine(item)) + '</span>' +
              window.App.UI.ratingBadge(item.OfficialRating) + status + '</div>' +
            '<div class="card__overview clamp-2">' + esc(item.Overview) + '</div>' +
          '</div>' +
        '</div>' +
      '</div>');
    return {
      el: el,
      load: function () {
        const src = Api.getImage(item, 'Backdrop', { width: 960 });
        U.setImage(U.qs('.card__img', el), src.url, src.fallback);
      }
    };
  }

  /** Episódio 16:9 (384x216) com número + título, duração e progresso abaixo. */
  function episodeCard(item) {
    const U = window.App.Utils;
    const Api = window.App.Api;
    const played = !!(item.UserData && item.UserData.Played);
    const progress = played ? 0 : Api.getProgress(item);
    const meta = U.formatRuntime(item.RunTimeTicks) + (progress > 0 ? ' · ' + U.formatRemaining(item) : '');

    const el = U.html(
      '<div class="card card--episode focusable"' + window.App.UI.attrString({ 'data-id': item.Id, 'data-label': [U.formatEpisode(item), item.Name].filter(Boolean).join(' · ') }) + '>' +
        '<div class="card__frame on-media">' +
          '<img class="card__img" alt="">' +
          (played ? '<div class="card__watched"><span class="badge badge--new">Visto</span></div>' : '') +
          (progress > 0
            ? '<div class="progress card__progress"><div class="progress__fill" style="transform:scaleX(' + progress.toFixed(3) + ')"></div></div>'
            : '') +
        '</div>' +
        '<div class="card__below">' +
          '<div class="card__below-title ellipsis">' + esc(U.formatEpisodeTitle(item)) + '</div>' +
          '<div class="card__below-meta ellipsis">' + esc(meta) + '</div>' +
        '</div>' +
      '</div>');
    return {
      el: el,
      load: function () {
        const src = Api.getImage(item, 'Primary', { width: 576 });
        U.setImage(U.qs('.card__img', el), src.url, src.fallback);
      }
    };
  }

  /**
   * Trailer / conteúdo bônus 16:9 (448x252) com título e duração sobre a arte (D-83).
   * item._art (trailer do YouTube) → usa o fundo do título; item._youtube → selo "YouTube".
   */
  function extraCard(item) {
    const U = window.App.Utils;
    const Api = window.App.Api;
    const minutes = item.RunTimeTicks ? U.formatRuntime(item.RunTimeTicks) : '';
    const meta = item._youtube ? 'YouTube' : minutes;
    const el = U.html(
      '<div class="card card--extra focusable"' + window.App.UI.attrString({ 'data-id': item.Id, 'data-label': item.Name }) + '>' +
        '<div class="card__frame on-media">' +
          '<img class="card__img" alt="">' +
          '<div class="card__shade"></div>' +
          '<div class="card__extra-body">' +
            '<div class="card__extra-title clamp-2">' + esc(item.Name) + '</div>' +
            (meta ? '<div class="card__extra-meta">' + window.App.Icons.get('play', { size: 18 }) + '<span>' + esc(meta) + '</span></div>' : '') +
          '</div>' +
        '</div>' +
      '</div>');
    return {
      el: el,
      load: function () {
        let src;
        if (item._art) {
          src = Api.getImage(item._art, 'Backdrop', { width: 640 });
        } else if (item.ImageTags && item.ImageTags.Primary) {
          src = Api.getImage(item, 'Primary', { width: 640 });
        } else {
          src = Api.getWideImage(item, { width: 640 });
        }
        U.setImage(U.qs('.card__img', el), src.url, src.fallback);
      }
    };
  }

  /** Pessoa do elenco: foto circular 160px (iniciais enquanto carrega) + nome e papel. */
  function castCard(person) {
    const U = window.App.Utils;
    const role = person.Type === 'Director' ? 'Direção' : (person.Role || '');
    const el = U.html(
      '<div class="card card--cast focusable"' + window.App.UI.attrString({ 'data-id': person.Id || person.Name, 'data-label': person.Name }) + '>' +
        '<div class="card__frame"><span class="card__initials">' + esc(window.App.UI.initialsOf(person.Name)) + '</span>' +
          '<img class="card__img" alt=""></div>' +
        '<div class="card__below">' +
          '<div class="card__below-title ellipsis">' + esc(person.Name) + '</div>' +
          '<div class="card__below-meta ellipsis">' + esc(role) + '</div>' +
        '</div>' +
      '</div>');
    return {
      el: el,
      load: function () {
        const url = window.App.Api.getPersonImageUrl(person, 160);
        if (url) {
          U.setImage(U.qs('.card__img', el), url, null);
        }
      }
    };
  }

  /** Biblioteca do servidor 16:9 (384x216): capa da biblioteca (ou cor) + nome sobre a arte. */
  function libraryCard(lib) {
    const U = window.App.Utils;
    const el = U.html(
      '<div class="card card--library focusable"' + window.App.UI.attrString({ 'data-id': lib.Id, 'data-label': lib.Name }) + '>' +
        '<div class="card__frame on-media">' +
          '<img class="card__img" alt="">' +
          '<div class="card__shade"></div>' +
          '<div class="card__library-name clamp-2">' + esc(lib.Name) + '</div>' +
        '</div>' +
      '</div>');
    return {
      el: el,
      load: function () {
        const src = window.App.Api.getLibraryImage(lib, { width: 576 });
        U.setImage(U.qs('.card__img', el), src.url, src.fallback);
      }
    };
  }

  const BUILDERS = {
    poster: posterCard,
    resume: resumeCard,
    editorial: editorialCard,
    episode: episodeCard,
    extra: extraCard,
    cast: castCard,
    library: libraryCard
  };

  /* ------------------------------ Fila ------------------------------- */

  function create(options) {
    const U = window.App.Utils;
    const o = Object.assign({
      id: 'row',
      title: '',
      layout: 'poster',
      items: [],
      padded: true,          // false = sem safe area (ex.: dentro do Design System)
      viewportWidth: 1776,   // 1920 - 2 × 72
      onSelect: null,
      onFocusItem: null
    }, options || {});

    const layout = LAYOUTS[o.layout] || LAYOUTS.poster;
    const build = BUILDERS[o.layout] || posterCard;

    const el = U.el('section', 'row row--' + o.layout + (o.padded ? '' : ' row--flush'), { 'data-row': o.id });
    el.innerHTML = (o.title ? '<h2 class="row__title">' + esc(o.title) + '</h2>' : '') +
      '<div class="row__viewport"><div class="row__track"></div></div>';
    const track = U.qs('.row__track', el);

    const cards = o.items.map(function (item, i) {
      const card = build(item);
      card.el.setAttribute('data-index', i);
      track.appendChild(card.el);
      return card;
    });
    const cardEls = cards.map(function (c) { return c.el; });
    const loaded = [];
    let current = 0;

    function maxOffset() {
      if (!cards.length) {
        return 0;
      }
      const total = (cards.length - 1) * (layout.width + GAP) + layout.focusedWidth;
      return Math.max(0, total - o.viewportWidth);
    }

    function visibleCount() {
      return Math.ceil(o.viewportWidth / (layout.width + GAP));
    }

    /** Carrega imagens do início até o fim da janela visível + margem. */
    function loadAround(index) {
      const last = Math.min(cards.length - 1, index + visibleCount() + PRELOAD_AHEAD);
      for (let k = 0; k <= last; k++) {
        if (!loaded[k]) {
          loaded[k] = true;
          cards[k].load();
        }
      }
    }

    function scrollToIndex(index) {
      const offset = Math.min(index * (layout.width + GAP), maxOffset());
      U.setTransform(track, -offset, 0);
      loadAround(index);
    }

    const zone = {
      id: 'row-' + o.id,
      orientation: 'horizontal',
      items: function () { return cardEls; },
      onFocus: function (cardEl, index) {
        current = index;
        scrollToIndex(index);
        if (o.onFocusItem) {
          o.onFocusItem(o.items[index], index, cardEl);
        }
      },
      onSelect: function (cardEl, index) {
        if (o.onSelect) {
          o.onSelect(o.items[index], index, cardEl);
        }
      }
    };

    return {
      el: el,
      zone: zone,
      cards: cardEls,
      items: o.items,
      getItem: function (index) { return o.items[index]; },
      activate: function () { loadAround(current); },
      scrollToIndex: scrollToIndex
    };
  }

  return {
    LAYOUTS: LAYOUTS,
    create: create
  };
})();
