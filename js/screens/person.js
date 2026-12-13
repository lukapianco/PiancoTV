/* ==========================================================================
   person.js — Página de pessoa: ator, diretor, criador (App.PersonScreen)
   Ver .ai/04-SCREENS-SPEC.md §10.3. Aberta pelo "Elenco e equipe" dos Detalhes.

   params: { personId, person?, fromPeek? }
     person   → o que já se sabe (nome/foto) para desenhar na hora;
     fromPeek → aberta do Peek expandido: o BACK reexibe o Peek.

   Topo: foto, nome, função, nascimento/local e biografia (prévia cortada;
   OK abre o texto inteiro no App.TextModal, com ↑/↓ e BACK).
   Filas: "No servidor" (títulos da biblioteca com a pessoa) e
          "Outros trabalhos · No Radar" (TMDB, sem o que já está no servidor).
   Sem menu lateral (como os Detalhes): só o BACK sai.
   ========================================================================== */
window.App = window.App || {};

window.App.PersonScreen = (function () {
  'use strict';

  const ROW_VIEWPORT = 1776;
  const BIO_PREVIEW_CHARS = 460; // ~5 linhas de --fs-body na caixa de 1240px
  const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto',
    'setembro', 'outubro', 'novembro', 'dezembro'];

  function create() {
    const U = window.App.Utils;
    const Api = window.App.Api;
    const guard = U.createRequestGuard();

    let root = null;
    let params = {};
    let r = {};
    let scroller = null;
    let rows = [];
    let restore = null;
    let bioFull = '';        // biografia inteira (para o modal de leitura)
    let bioTruncated = false;

    function roleOf(person) {
      if (person.Type === 'Director' || person.Role === 'Direção') {
        return 'Direção';
      }
      if (person.Role && person.Role !== 'Personagem') {
        return 'Elenco · como ' + person.Role;
      }
      return '';
    }

    function factsOf(p) {
      const facts = [];
      if (p.PremiereDate) {
        const born = new Date(p.PremiereDate);
        const end = p.EndDate ? new Date(p.EndDate) : new Date();
        let age = end.getFullYear() - born.getUTCFullYear();
        if (end.getMonth() < born.getUTCMonth() ||
          (end.getMonth() === born.getUTCMonth() && end.getDate() < born.getUTCDate())) {
          age -= 1;
        }
        // Datas "puras" (meia-noite UTC): usa os campos UTC
        const bornText = born.getUTCDate() + ' de ' + MONTHS[born.getUTCMonth()] + ' de ' + born.getUTCFullYear();
        facts.push('Nascimento: ' + bornText + (p.EndDate ? ' (falecimento aos ' + age + ' anos)' : ' (' + age + ' anos)'));
      }
      if (p.ProductionLocations && p.ProductionLocations.length) {
        facts.push(p.ProductionLocations[0]);
      }
      return facts;
    }

    /**
     * Prévia cortada em JS (não por line-clamp): o corte de palavra tira a
     * pontuação final antes de pôr "…" — evita "...." quando o texto já
     * terminava em ponto/reticências — e sabemos se há mais para ler.
     */
    function setBio(text) {
      bioFull = String(text || '').trim();
      const preview = U.truncateText(bioFull.replace(/\s+/g, ' '), BIO_PREVIEW_CHARS);
      bioTruncated = preview.truncated;
      r.bio.textContent = bioFull ? preview.text : 'Sem biografia disponível.';
      r.bioBox.classList.toggle('has-more', bioTruncated);
    }

    function openBio() {
      if (!bioTruncated) {
        return;
      }
      window.App.TextModal.open({
        title: r.name.textContent || 'Biografia',
        subtitle: 'Biografia',
        text: bioFull
      });
    }

    function renderTop(p) {
      r.name.textContent = p.Name || '';
      r.role.textContent = roleOf(params.person || p);
      r.facts.innerHTML = factsOf(p).map(function (f) {
        return '<span>' + U.escape(f) + '</span>';
      }).join('');
      setBio(p.Overview || '');
      r.initials.textContent = window.App.UI.initialsOf(p.Name || '');
      const url = Api.getPersonImageUrl(p, 400);
      if (url) {
        U.setImage(r.photo, url, null);
      }
    }

    function buildRows(lists) {
      rows.forEach(function (row) { row.el.parentNode.removeChild(row.el); });
      rows = [];
      U.empty(r.rows); // tira o skeleton
      [['person-server', 'No servidor', lists.server], ['person-radar', 'Outros trabalhos · No Radar', lists.radar]].forEach(function (def) {
        if (!def[2] || !def[2].length) {
          return;
        }
        const row = window.App.Carousel.create({
          id: def[0],
          title: def[1],
          layout: 'poster',
          items: def[2],
          viewportWidth: ROW_VIEWPORT,
          onSelect: function (it) {
            window.App.Router.go('details', { itemId: it.Id, item: it });
          }
        });
        const base = row.zone.onFocus;
        row.zone.onFocus = function (el, index, zone) {
          base(el, index, zone);
          scroller.follow(el, row.el);
        };
        r.rows.appendChild(row.el);
        row.activate();
        rows.push(row);
      });
      if (!rows.length) {
        r.rows.innerHTML = '<p class="person__empty">Nenhum outro título encontrado.</p>';
      }
      setZones();
    }

    function setZones() {
      const zones = [{
        id: 'person-bio',
        orientation: 'horizontal',
        items: function () { return [r.bioBox]; },
        onFocus: function () { scroller.reset(); },
        onSelect: openBio
      }].concat(rows.map(function (row) { return row.zone; }));
      window.App.Focus.setZones(zones, { focus: false });
      if (restore) {
        window.App.Focus.focus(restore.zoneId, restore.index);
        restore = null;
      } else if (!window.App.Focus.current().zoneId) {
        window.App.Focus.focus('person-bio', 0);
      }
    }

    function mount(container, p, context) {
      params = p || {};
      restore = context && context.restore;
      root = container;
      root.classList.add('person-screen');
      root.innerHTML =
        '<div class="person__content js-content">' +
          '<header class="person__top">' +
            '<div class="person__photo"><span class="person__initials js-initials"></span><img class="card__img js-photo" alt=""></div>' +
            '<div class="person__text">' +
              '<h1 class="person__name js-name"></h1>' +
              '<div class="person__role js-role"></div>' +
              '<div class="person__facts js-facts"></div>' +
              '<div class="person__bio focusable js-bio-box" data-label="Biografia">' +
                '<p class="person__bio-text js-bio"></p>' +
                '<span class="person__bio-more">OK · Ler biografia completa</span>' +
              '</div>' +
            '</div>' +
          '</header>' +
          '<div class="person__rows js-rows"></div>' +
        '</div>';
      ['content', 'initials', 'photo', 'name', 'role', 'facts', 'bio', 'rows'].forEach(function (k) {
        r[k] = U.qs('.js-' + k, root);
      });
      r.bioBox = U.qs('.js-bio-box', root);
      scroller = window.App.Scroller.create(r.content);

      window.App.Sidebar.suppress('person', true);
      window.App.Focus.pushLayer('screen', [], { initialZone: 'person-bio' });
      setZones();

      const seed = params.person || { Id: params.personId, Name: '' };
      renderTop(seed);
      // Skeleton: 3 linhas da biografia + uma fila de capas
      r.bio.innerHTML = '<span class="skeleton skeleton--line person__skel-line"></span>' +
        '<span class="skeleton skeleton--line person__skel-line"></span>' +
        '<span class="skeleton skeleton--line person__skel-line person__skel-line--short"></span>';
      r.rows.innerHTML = '<div class="person__skel-rows">' +
          '<span class="skeleton skeleton--line person__skel-title"></span>' +
          '<div class="skeleton-row">' + new Array(6).join('<span class="skeleton skeleton--poster"></span>') + '</div>' +
        '</div>';

      const token = guard.next();
      Api.getPerson(params.personId).then(function (person) {
        if (!guard.isCurrent(token) || !root) {
          return null;
        }
        renderTop(person);
        return Api.getPersonItems(person);
      }, function (err) {
        if (root) {
          r.bio.textContent = 'Não foi possível carregar a biografia (' + err.message + ').';
        }
        return Api.getPersonItems(seed);
      }).then(function (lists) {
        if (lists && guard.isCurrent(token) && root) {
          buildRows(lists);
        }
      }, function (err) {
        if (root) {
          U.empty(r.rows);
        }
        U.toastError('Títulos da pessoa')(err);
      });
    }

    function unmount() {
      guard.cancel();
      window.App.Sidebar.suppress('person', false);
      rows = [];
      root = null;
    }

    function onBack() {
      const fromPeek = !!params.fromPeek;
      window.App.Router.back();
      if (fromPeek) {
        window.App.PeekModal.resume();
      }
      return true;
    }

    return {
      keepAlive: true, // BACK dos Detalhes volta à mesma capa (D-89)
      mount: mount,
      unmount: unmount,
      onBack: onBack,
      onResume: function () {
        window.App.Sidebar.suppress('person', true);
      }
    };
  }

  return { create: create };
})();
