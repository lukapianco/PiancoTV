/* ==========================================================================
   textModal.js — Modal de leitura de texto longo (App.TextModal)
   Uso: App.TextModal.open({ title, subtitle, text, onClose })
   Primeiro uso: biografia completa na página de Pessoa.

   Navegação: ↑/↓ rolam o texto (translate3d, sem scroll nativo);
   BACK ou OK fecham. A camada de foco engole todas as teclas (modal).
   Segue o tema (painel --bg-elevated sobre --bg-dim).
   ========================================================================== */
window.App = window.App || {};

window.App.TextModal = (function () {
  'use strict';

  const STEP = 132;   // ~4 linhas de --fs-body por toque
  const LAYER = 'text-modal';

  let active = null;  // { root, body, text, offset, max, onClose }

  function U() { return window.App.Utils; }

  function paragraphs(text) {
    return String(text || '').split(/\n\s*\n|\r\n\s*\r\n/).map(function (p) {
      return p.replace(/\s+/g, ' ').trim();
    }).filter(Boolean).map(function (p) {
      return '<p>' + U().escape(p) + '</p>';
    }).join('');
  }

  function renderScroll() {
    U().setTransform(active.text, 0, -active.offset);
    active.root.classList.toggle('has-more-up', active.offset > 0);
    active.root.classList.toggle('has-more-down', active.offset < active.max);
  }

  function scrollBy(delta) {
    const next = Math.max(0, Math.min(active.max, active.offset + delta));
    if (next !== active.offset) {
      active.offset = next;
      renderScroll();
    }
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
    if (closing.onClose) {
      closing.onClose();
    }
    return true;
  }

  function open(options) {
    const o = options || {};
    if (active) {
      close();
    }
    const root = U().el('div', 'textmodal');
    root.innerHTML =
      '<div class="textmodal__dim"></div>' +
      '<div class="textmodal__panel">' +
        '<h2 class="textmodal__title">' + U().escape(o.title || '') + '</h2>' +
        (o.subtitle ? '<div class="textmodal__subtitle">' + U().escape(o.subtitle) + '</div>' : '') +
        '<div class="textmodal__viewport"><div class="textmodal__text">' + paragraphs(o.text) + '</div></div>' +
        '<div class="textmodal__hint">' +
          '<span class="textmodal__hint-scroll">↑ ↓ rolar · </span>BACK fechar' +
        '</div>' +
      '</div>';
    document.getElementById('overlay-root').appendChild(root);

    const viewport = U().qs('.textmodal__viewport', root);
    const text = U().qs('.textmodal__text', root);
    active = {
      root: root,
      text: text,
      offset: 0,
      max: Math.max(0, text.offsetHeight - viewport.offsetHeight),
      onClose: o.onClose || null
    };
    root.classList.toggle('is-scrollable', active.max > 0);
    renderScroll();

    window.App.Focus.pushLayer(LAYER, [], {
      // Modal: nada vaza para a tela de baixo
      intercept: function (action) {
        if (action === 'UP') {
          scrollBy(-STEP);
        } else if (action === 'DOWN') {
          scrollBy(STEP);
        } else if (action === 'BACK' || action === 'SELECT') {
          close();
        }
        return true;
      }
    });

    void root.offsetWidth; // reflow antes da transição de opacidade
    root.classList.add('is-open');
  }

  return {
    open: open,
    close: close,
    isOpen: function () { return !!active; }
  };
})();
