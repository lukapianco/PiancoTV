/* ==========================================================================
   hero.js — Banner de destaques (App.Hero). Ver 04-SCREENS-SPEC.md §3.1.

   const hero = App.Hero.create({ items, onPlay(item), onInfo(item) });
   hero.el    → bloco de 1920x810
   hero.zone  → zona 'hero' (botões ▶ + i [›]) para App.Focus
   hero.setActive(bool) → liga/desliga o avanço automático (10s sem input)
   hero.setDimmed(bool) → esmaece o texto quando a Home rola para baixo

   Troca de slide (D-02, revisto D-79): RIGHT/SELECT no [›] avança e LEFT no
   primeiro botão volta (circular). Fundo: crossfade entre duas camadas <img>.
   hero.setCompact(bool) → Home na 1ª fila: esconde meta/sinopse (D-80).
   ========================================================================== */
window.App = window.App || {};

window.App.Hero = (function () {
  'use strict';

  const AUTO_ADVANCE_MS = 10000;
  const CHANGE_MS = 150; // = --dur-fast: tempo do texto sumir antes de trocar

  function create(options) {
    const U = window.App.Utils;
    const UI = window.App.UI;
    const Api = window.App.Api;
    const I = window.App.Icons;
    const opts = options || {};
    const items = opts.items || [];

    let index = 0;
    let front = 0;
    let loadToken = 0;
    let active = false;
    let autoTimer = null;
    let changeTimer = null;

    const el = U.html(
      '<div class="hero">' +
        '<div class="hero__media">' +
          '<img class="hero__img" alt="">' +
          '<img class="hero__img" alt="">' +
          '<div class="media__shade media__shade--left"></div>' +
          '<div class="media__shade media__shade--bottom"></div>' +
        '</div>' +
        '<div class="hero__content on-media">' +
          '<div class="badge-row js-badge"></div>' +
          '<h1 class="hero__title clamp-2 js-title"></h1>' +
          '<div class="hero__meta js-meta"></div>' +
          '<p class="hero__overview clamp-3 js-overview"></p>' +
          '<div class="hero__highlight js-highlight"></div>' +
          '<div class="btn-row hero__actions js-actions">' +
            UI.button({ label: 'Reproduzir', icon: 'play', variant: 'media', attrs: { 'data-action': 'play' } }) +
            UI.button({ icon: 'plus', iconOnly: true, variant: 'media-ghost', attrs: { 'data-action': 'list', 'data-label': 'Minha Lista' } }) +
            UI.button({ icon: 'info', iconOnly: true, variant: 'media-ghost', attrs: { 'data-action': 'info', 'data-label': 'Detalhes' } }) +
            UI.button({ icon: 'chevronRight', iconOnly: true, variant: 'media-ghost', attrs: { 'data-action': 'next', 'data-label': 'Próximo destaque' } }) +
          '</div>' +
        '</div>' +
        '<div class="hero__dots js-dots">' +
          items.map(function () { return '<span class="hero__dot"><span class="hero__dot-fill"></span></span>'; }).join('') +
        '</div>' +
      '</div>');

    const refs = {
      imgs: U.qsa('.hero__img', el),
      content: U.qs('.hero__content', el),
      badge: U.qs('.js-badge', el),
      title: U.qs('.js-title', el),
      meta: U.qs('.js-meta', el),
      overview: U.qs('.js-overview', el),
      highlight: U.qs('.js-highlight', el),
      dots: U.qsa('.hero__dot', el),
      play: U.qs('[data-action="play"]', el),
      list: U.qs('[data-action="list"]', el),
      next: U.qs('[data-action="next"]', el)
    };

    if (items.length < 2) {
      refs.next.classList.add('is-hidden', 'is-disabled');
      U.qs('.js-dots', el).classList.add('is-hidden');
    }

    /* ----------------------------- Render ----------------------------- */

    function playLabel(item) {
      const resumed = item.Type === 'Series'
        ? !!(item.UserData && item.UserData.LastPlayedDate)
        : Api.getProgress(item) > 0;
      return resumed ? 'Continuar' : 'Reproduzir';
    }

    function renderListIcon(item) {
      const fav = !!(item.UserData && item.UserData.IsFavorite);
      refs.list.innerHTML = I.get(fav ? 'check' : 'plus', { size: 28 });
      refs.list.setAttribute('data-label', fav ? 'Na Minha Lista' : 'Adicionar à Minha Lista');
    }

    function fill() {
      const item = items[index];
      const badgeClass = item._badge === 'Novo' ? 'badge--new' : 'badge--gold';
      refs.badge.innerHTML = item._badge
        ? '<span class="badge ' + badgeClass + '">' + U.escape(item._badge) + '</span>'
        : '';
      UI.titleLogo(refs.title, Api.getLogoUrl(item, 640), item.Name);
      refs.meta.innerHTML = '<span>' + U.escape(Api.getMetaLine(item)) + '</span>' + UI.ratingBadge(item.OfficialRating);
      refs.overview.textContent = item.Overview || '';
      refs.highlight.textContent = item._highlight || '';
      U.qs('span', refs.play).textContent = playLabel(item);
      renderListIcon(item);
    }

    function renderDots() {
      refs.dots.forEach(function (dot, i) {
        dot.classList.toggle('is-active', i === index);
      });
    }

    /** Crossfade: carrega na camada de trás e troca quando a imagem estiver pronta. */
    function loadBackdrop(item) {
      const token = ++loadToken;
      const back = refs.imgs[1 - front];
      const src = Api.getImage(item, 'Backdrop', { width: 1920 });

      back.onload = function () {
        if (token !== loadToken) {
          return;
        }
        back.classList.add('is-visible');
        refs.imgs[front].classList.remove('is-visible');
        front = 1 - front;
      };
      back.onerror = function () {
        back.onerror = null;
        back.src = src.fallback;
      };

      const url = src.url || src.fallback;
      if (back.getAttribute('src') === url && back.complete) {
        back.onload();
      } else {
        back.src = url;
      }

      // Pré-carrega o próximo fundo
      if (items.length > 1) {
        const next = Api.getImage(items[(index + 1) % items.length], 'Backdrop', { width: 1920 });
        if (next.url) {
          (new Image()).src = next.url;
        }
      }
    }

    /** Barra do indicador: enche em AUTO_ADVANCE_MS enquanto o avanço automático corre. */
    function syncProgress(running) {
      refs.dots.forEach(function (dot) {
        U.qs('.hero__dot-fill', dot).classList.remove('is-animating');
      });
      const dot = refs.dots[index];
      if (!running || !dot) {
        return;
      }
      const fill = U.qs('.hero__dot-fill', dot);
      fill.style.webkitAnimationDuration = AUTO_ADVANCE_MS + 'ms';
      fill.style.animationDuration = AUTO_ADVANCE_MS + 'ms';
      U.restartAnimation(fill, 'is-animating');
    }

    function restartTimer() {
      clearTimeout(autoTimer);
      autoTimer = null;
      const running = active && items.length > 1;
      syncProgress(running);
      if (!running) {
        return;
      }
      autoTimer = setTimeout(function () {
        show((index + 1) % items.length, true);
      }, AUTO_ADVANCE_MS);
    }

    function show(nextIndex, animate) {
      index = nextIndex;
      renderDots();
      loadBackdrop(items[index]);
      restartTimer();

      if (!animate) {
        fill();
        return;
      }
      refs.content.classList.add('is-changing');
      clearTimeout(changeTimer);
      changeTimer = setTimeout(function () {
        fill();
        refs.content.classList.remove('is-changing');
      }, CHANGE_MS);
    }

    /* ------------------------------ Ações ----------------------------- */

    function next() {
      if (items.length > 1) {
        show((index + 1) % items.length, true);
      }
    }

    /** Destaque anterior (circular) — ← no primeiro botão (feedback 30/11). */
    function prev() {
      if (items.length > 1) {
        show((index - 1 + items.length) % items.length, true);
      }
    }

    function toggleList() {
      const item = items[index];
      window.App.Api.toggleFavorite(window.App.Session.userId(), item.Id).then(function (userData) {
        item.UserData = userData;
        if (items[index] === item) {
          renderListIcon(item);
        }
        window.App.Toast.show(userData.IsFavorite
          ? '"' + item.Name + '" adicionado à Minha Lista'
          : '"' + item.Name + '" removido da Minha Lista');
      }, U.toastError('Minha Lista'));
    }

    function onSelect(button) {
      switch (button.getAttribute('data-action')) {
        case 'next': next(); break;
        case 'list': toggleList(); break;
        case 'play': if (opts.onPlay) { opts.onPlay(items[index]); } break;
        case 'info': if (opts.onInfo) { opts.onInfo(items[index]); } break;
        default: break;
      }
    }

    const zone = {
      id: 'hero',
      orientation: 'horizontal',
      items: function () { return U.qsa('.js-actions .btn', el); },
      onSelect: onSelect,
      nav: {
        // RIGHT no último botão ([›]) avança o destaque e mantém o foco nele
        right: function () {
          next();
          return true;
        },
        // LEFT no primeiro botão volta ao destaque anterior (o menu abre pelo BACK ou ↑)
        left: function () {
          if (items.length < 2) {
            return false;
          }
          prev();
          return true;
        }
      }
    };

    // Qualquer tecla reinicia a contagem do avanço automático
    const removeObserver = window.App.Input.addObserver(function () {
      if (active) {
        restartTimer();
      }
    });

    if (items.length) {
      show(0, false);
    }

    return {
      el: el,
      zone: zone,
      next: next,
      prev: prev,
      getItem: function () { return items[index]; },
      getIndex: function () { return index; },
      getPlayButton: function () { return refs.play; },
      setActive: function (value) {
        if (active === !!value) {
          return;
        }
        active = !!value;
        restartTimer();
      },
      setDimmed: function (value) {
        el.classList.toggle('is-dimmed', !!value);
      },
      /**
       * Parallax (D-94): a arte desce metade do que a Home sobe — no total sobe
       * devagar enquanto o painel das filas a corta por cima. Mesma duração e
       * curva do App.Scroller (só transform).
       */
      setParallax: function (offset) {
        const y = Math.round(Math.max(0, offset) * 0.45);
        U.qs('.hero__media', el).style.transform = 'translate3d(0,' + y + 'px,0) scale(' + (1 + Math.min(offset, 700) / 700 * 0.04).toFixed(4) + ')';
      },
      /** Home rolada até a 1ª fila: só título, botões e pontos (estilo Apple TV). */
      setCompact: function (value) {
        el.classList.toggle('is-compact', !!value);
      },
      destroy: function () {
        active = false;
        clearTimeout(autoTimer);
        clearTimeout(changeTimer);
        loadToken += 1;
        removeObserver();
      }
    };
  }

  return { create: create };
})();
