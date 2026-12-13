/* ==========================================================================
   releases.js — Novos Lançamentos / Radar (App.ReleasesScreen)
   Ver .ai/04-SCREENS-SPEC.md §5. Inspirada no calendário da Crunchyroll.

   Seções Hoje / Ontem / Em Breve, cada uma uma zona grid de 2 colunas
   (↑/↓ nas pontas passam de seção). Rolagem por App.Scroller.
   OK → Detalhes (episódio → série naquele episódio; Radar → modo Radar).
   ← na coluna esquerda, ↑ no topo e BACK abrem o menu lateral.
   ========================================================================== */
window.App = window.App || {};

window.App.ReleasesScreen = (function () {
  'use strict';

  const SUBTITLES = {
    today: 'Estreias e episódios novos de hoje',
    yesterday: 'Saíram ontem — no servidor e no radar',
    upcoming: 'Próximas estreias que estamos acompanhando'
  };

  function create() {
    const U = window.App.Utils;
    const guard = U.createRequestGuard();
    let root = null;
    let content = null;
    let scroller = null;
    let groups = [];

    function open(entry) {
      // Episódio conhecido → Detalhes da série já naquele episódio; senão, o próprio título
      const item = entry.episode || entry.item;
      window.App.Router.go('details', { itemId: item.Id, item: item });
    }

    function render() {
      const sections = groups.filter(function (g) { return g.items.length; });
      content.innerHTML =
        '<header class="releases__header">' +
          '<h1 class="releases__title">Novos Lançamentos</h1>' +
          '<div class="releases__legend">' +
            '<span class="badge badge--server">No Servidor</span>' +
            '<span class="badge badge--radar">Radar TMDB / AniList</span>' +
          '</div>' +
        '</header>' +
        sections.map(function (g) {
          const date = g.date ? '<span class="releases__date">' + U.escape(U.formatDateLong(g.date)) + '</span>' : '';
          return '<section class="releases__section" data-group="' + g.id + '">' +
            '<h2 class="releases__section-title">' + U.escape(g.title) + date + '</h2>' +
            '<p class="releases__section-sub">' + U.escape(SUBTITLES[g.id] || '') + '</p>' +
            '<div class="releases__grid js-grid"></div>' +
            '</section>';
        }).join('') +
        (sections.length ? '' :
          '<div class="releases__loading">Nada estreando por enquanto. Quando chegarem episódios ou estreias, eles aparecem aqui.</div>');

      sections.forEach(function (g) {
        const grid = U.qs('[data-group="' + g.id + '"] .js-grid', content);
        g.items.forEach(function (entry) {
          grid.appendChild(window.App.UI.releaseCard(entry));
        });
      });

      const zones = sections.map(function (g, i) {
        const sectionEl = U.qs('[data-group="' + g.id + '"]', content);
        return {
          id: 'rel-' + g.id,
          orientation: 'grid',
          columns: 2,
          items: function () { return U.qsa('.release-card', sectionEl); },
          onFocus: function (el) {
            if (i === 0 && U.qsa('.release-card', sectionEl).indexOf(el) < 2) {
              scroller.reset();
            } else {
              scroller.follow(el, sectionEl);
            }
          },
          onSelect: function (el, index) { open(g.items[index]); }
        };
      });
      window.App.Focus.setZones(zones);
    }

    function mount(container) {
      root = container;
      root.classList.add('releases');
      // Skeleton: título + seção com 6 cartões de lançamento (2 colunas)
      root.innerHTML = '<div class="releases__content js-content">' +
          '<span class="skeleton skeleton--title releases__skel-title"></span>' +
          '<span class="skeleton skeleton--line releases__skel-section"></span>' +
          '<div class="releases__grid">' + new Array(7).join('<span class="skeleton releases__skel-card"></span>') + '</div>' +
        '</div>';
      content = U.qs('.js-content', root);
      scroller = window.App.Scroller.create(content, {
        onChange: function (offset) {
          window.App.Sidebar.setPillVisible(offset === 0);
        }
      });

      window.App.Focus.pushLayer('screen', [], {
        onEdge: function (dir) {
          if (dir === 'LEFT' || dir === 'UP') {
            window.App.Sidebar.open();
          }
        }
      });

      const token = guard.next();
      window.App.Api.getReleases().then(function (list) {
        if (!guard.isCurrent(token) || !root) {
          return;
        }
        groups = list;
        render();
      }).catch(function (err) {
        window.App.Toast.show('Erro ao carregar lançamentos: ' + err.message);
      });
    }

    function unmount() {
      guard.cancel();
      window.App.Sidebar.setPillVisible(true);
      root = null;
    }

    function onBack() {
      window.App.Sidebar.open();
      return true;
    }

    return {
      keepAlive: true, // Detalhes empilha por cima preservando foco e rolagem
      mount: mount,
      unmount: unmount,
      onBack: onBack
    };
  }

  return { create: create };
})();
