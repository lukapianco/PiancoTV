/* ==========================================================================
   details.js — Detalhes em tela cheia como rota (App.DetailsScreen)
   Usada pelo ⓘ do Hero e por "Mais como este". O Peek (Home) usa a mesma
   App.DetailsView dentro do overlay — ver components/peekModal.js.

   params: { itemId, item?, fromPeek? }
     fromPeek → aberto a partir do Peek expandido; BACK reexibe o Peek.
   Sem menu lateral nesta tela: a pílula some e só o BACK sai (D-41).
   ========================================================================== */
window.App = window.App || {};

window.App.DetailsScreen = (function () {
  'use strict';

  function create() {
    const guard = window.App.Utils.createRequestGuard();
    let root = null;
    let view = null;
    let params = {};
    let restore = null;

    function build(item) {
      view = window.App.DetailsView.create({
        item: item,
        onZonesChanged: function () {
          window.App.Focus.setZones(view.getZones());
        },
        onOpenRelated: function (rel) {
          window.App.Router.go('details', { itemId: rel.Id, item: rel });
        },
        onOpenRoute: function (name, p) {
          window.App.Router.go(name, p);
        }
      });
      root.appendChild(view.el);
      view.loadBackdrop();
      window.App.Focus.setZones(view.getZones());
      view.load().then(function () {
        if (restore && root) {
          window.App.Focus.focus(restore.zoneId, restore.index);
          restore = null;
        }
      });
    }

    function mount(container, p, context) {
      params = p || {};
      restore = context && context.restore;
      root = container;
      root.classList.add('details-screen');
      window.App.Sidebar.suppress('details', true);
      window.App.Focus.pushLayer('screen', [], { initialZone: 'd-actions' });

      if (params.item) {
        build(params.item);
      } else {
        const token = guard.next();
        window.App.Api.getItem(window.App.Session.userId(), params.itemId).then(function (item) {
          if (guard.isCurrent(token) && root) {
            build(item);
          }
        });
      }
    }

    function unmount() {
      guard.cancel();
      if (view) {
        view.destroy();
      }
      window.App.Sidebar.suppress('details', false);
      root = null;
      view = null;
    }

    function onAction(action) {
      if ((action === 'PLAY_PAUSE' || action === 'PLAY') && view) {
        view.play();
        return true;
      }
      return false;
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
      // Mantém DOM, rolagem e foco ao abrir outra tela por cima (ex.: um
      // Relacionado): o BACK volta exatamente ao card escolhido (D-89)
      keepAlive: true,
      mount: mount,
      unmount: unmount,
      onAction: onAction,
      onBack: onBack,
      // A tela de cima pode ter liberado o menu ao sair: suprime de novo
      onResume: function () {
        window.App.Sidebar.suppress('details', true);
      }
    };
  }

  return { create: create };
})();
