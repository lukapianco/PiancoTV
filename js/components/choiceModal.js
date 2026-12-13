/* ==========================================================================
   choiceModal.js — Modal de escolha em lista (App.ChoiceModal) — Fase 8B

   const m = App.ChoiceModal.open({
     title, subtitle,
     items: [{ id, icon, label, value, checked, muted }],
     emptyText,                 // lista vazia
     onSelect(item, index, m),  // OK numa linha; o modal NÃO fecha sozinho
     onClose()
   });
   m.update(items)   → redesenha mantendo o foco (ex.: ✓ depois de adicionar)
   m.setStatus(text) → linha de estado (ex.: "Salvando…")
   m.close()

   Linhas = itens de Ajustes (App.UI.settingsItem); checked troca o ícone por ✓
   e pinta o ícone com a cor de marca. Lista longa rola por transform
   (App.Scroller). BACK fecha. Primeiro uso: "Adicionar à playlist" (Detalhes).
   ========================================================================== */
window.App = window.App || {};

window.App.ChoiceModal = (function () {
  'use strict';

  const LAYER = 'choice-modal';
  const VIEWPORT_H = 520;   // 5 linhas de 104px (88 + margem)

  let active = null; // { root, list, scroller, items, opts }

  function U() { return window.App.Utils; }

  function rowHtml(item, index) {
    return window.App.UI.settingsItem({
      key: item.id,
      icon: item.checked ? 'check' : (item.icon || 'list'),
      label: item.label,
      value: item.value || '',
      muted: !!item.muted
    }, { 'data-index': index }).replace('settings-item focusable', 'settings-item choice-item focusable' + (item.checked ? ' is-checked' : ''));
  }

  function render() {
    const items = active.items;
    active.list.innerHTML = items.length
      ? items.map(rowHtml).join('')
      : '<p class="choicemodal__empty">' + U().escape(active.opts.emptyText || 'Nada por aqui.') + '</p>';
    active.root.classList.toggle('is-scrollable', active.list.offsetHeight > VIEWPORT_H);
  }

  function rows() {
    return active ? U().qsa('.choice-item', active.list) : [];
  }

  function zones() {
    return [{
      id: 'choice-list',
      orientation: 'vertical',
      items: rows,
      onFocus: function (el) {
        active.scroller.follow(el);
      },
      onSelect: function (el) {
        const index = Number(el.getAttribute('data-index'));
        const item = active.items[index];
        if (item && active.opts.onSelect) {
          active.opts.onSelect(item, index, handle);
        }
      }
    }];
  }

  function close() {
    if (!active) {
      return false;
    }
    const closing = active;
    active = null;
    window.App.Focus.popLayer(LAYER);
    closing.root.classList.remove('is-open');
    setTimeout(function () {
      if (closing.root.parentNode) {
        closing.root.parentNode.removeChild(closing.root);
      }
    }, 260);
    if (closing.opts.onClose) {
      closing.opts.onClose();
    }
    return true;
  }

  /** Redesenha a lista e devolve o foco à mesma linha (ou à última). */
  function update(items) {
    if (!active) {
      return;
    }
    const cur = window.App.Focus.current();
    const index = cur.layer === LAYER ? cur.index : 0;
    active.items = items || [];
    render();
    window.App.Focus.setZones(zones(), { focus: false });
    if (active.items.length) {
      window.App.Focus.focus('choice-list', Math.min(Math.max(0, index), active.items.length - 1));
    }
  }

  function setStatus(text) {
    if (!active) {
      return;
    }
    const el = U().qs('.js-status', active.root);
    el.textContent = text || '';
    el.classList.toggle('is-hidden', !text);
  }

  const handle = {
    update: update,
    setStatus: setStatus,
    close: close
  };

  function open(options) {
    const o = options || {};
    if (active) {
      close();
    }
    const root = U().el('div', 'choicemodal');
    root.innerHTML =
      '<div class="choicemodal__dim"></div>' +
      '<div class="choicemodal__panel">' +
        '<h2 class="choicemodal__title">' + U().escape(o.title || '') + '</h2>' +
        (o.subtitle ? '<div class="choicemodal__subtitle ellipsis">' + U().escape(o.subtitle) + '</div>' : '') +
        '<div class="choicemodal__viewport"><div class="choicemodal__list js-list"></div></div>' +
        '<div class="choicemodal__status is-hidden js-status"></div>' +
        '<div class="choicemodal__hint">OK escolher · BACK fechar</div>' +
      '</div>';
    document.getElementById('overlay-root').appendChild(root);

    const list = U().qs('.js-list', root);
    active = {
      root: root,
      list: list,
      scroller: window.App.Scroller.create(list, { viewportHeight: VIEWPORT_H, topComfort: 0, bottomComfort: 0 }),
      items: o.items || [],
      opts: o
    };
    render();

    window.App.Focus.pushLayer(LAYER, zones(), {
      initialZone: 'choice-list',
      onBack: function () {
        close();
        return true;
      },
      onAction: function () { return true; } // modal: nada vaza para baixo
    });

    void root.offsetWidth; // reflow antes da transição de opacidade
    root.classList.add('is-open');
    return handle;
  }

  /** Painel estático para a tela Design System (sem camada de foco). */
  function preview(opts) {
    const o = opts || {};
    return '<div class="choicemodal__panel choicemodal__panel--static">' +
      '<h2 class="choicemodal__title">' + U().escape(o.title || '') + '</h2>' +
      (o.subtitle ? '<div class="choicemodal__subtitle ellipsis">' + U().escape(o.subtitle) + '</div>' : '') +
      '<div class="choicemodal__list">' + (o.items || []).map(rowHtml).join('') + '</div>' +
      '<div class="choicemodal__hint">OK escolher · BACK fechar</div>' +
      '</div>';
  }

  return {
    open: open,
    close: close,
    preview: preview,
    isOpen: function () { return !!active; }
  };
})();
