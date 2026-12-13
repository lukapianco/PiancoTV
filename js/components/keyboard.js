/* ==========================================================================
   keyboard.js — Teclado virtual para TV (App.Keyboard). Ver 04-SCREENS-SPEC.md §10.4.

   Substitui o teclado nativo (IME) da TV: grade 10×3 navegável pelo controle
   + linha de ações. Modos: letras (⇧ maiúsculas) e "123" (números, símbolos e
   acentos). Digitação física também funciona (PC e números do controle).

   Embutido (tela de Busca):
     const kb = App.Keyboard.create({ value, mode, idPrefix, onChange(value), onDone(value) });
     kb.el, kb.zones (2 zonas: '<idPrefix>-keys' grade e '<idPrefix>-actions'),
     kb.getValue(), kb.setValue(v), kb.attachPhysical() → função para soltar

   Modal (campos de formulário):
     App.Keyboard.open({ title, value, mode: 'text'|'url'|'password', onDone(value), onCancel() })
     (modal: teclas grandes 'lg' e ←/→ dão a volta nas bordas — create({ wrap, size }))
     BACK cancela; "Concluído" (ou Enter logo após digitar no teclado físico) confirma.
   ========================================================================== */
window.App = window.App || {};

window.App.Keyboard = (function () {
  'use strict';

  const LETTERS = ['abcdefghij', 'klmnopqrst', 'uvwxyzç-_.'];
  const SYMBOLS = ['1234567890', '@./:-_?&=%', 'áéíóúãõâêô'];
  const COLUMNS = 10;

  function U() { return window.App.Utils; }

  function create(options) {
    const I = window.App.Icons;
    // wrap: ←/→ nas bordas dão a volta na linha (modais); size 'lg': teclas grandes (TV a 3 m)
    const o = Object.assign({ value: '', mode: 'text', idPrefix: 'kb', onChange: null, onDone: null, wrap: false, size: '' }, options || {});
    let value = String(o.value || '');
    let shift = false;
    let symbols = false;
    let typedPhysically = false;

    function actionKey(action, content, extra) {
      return '<div class="kb__action focusable' + (extra || '') + '" data-action="' + action + '" data-label="' + action + '">' + content + '</div>';
    }

    const el = U().html(
      '<div class="kb' + (o.size === 'lg' ? ' kb--lg' : '') + '">' +
        '<div class="kb__display"><span class="kb__text js-kb-text"></span><span class="kb__caret"></span></div>' +
        '<div class="kb__keys js-kb-keys">' +
          new Array(LETTERS.length * COLUMNS + 1).join('<div class="kb__key focusable"></div>') +
        '</div>' +
        '<div class="kb__actions js-kb-actions">' +
          actionKey('shift', I.get('chevronUp', { size: 26 })) +
          actionKey('mode', '<span class="js-kb-mode">123</span>') +
          actionKey('space', 'Espaço', ' kb__action--wide') +
          actionKey('backspace', I.get('chevronLeft', { size: 26 }) + '<span>Apagar</span>') +
          actionKey('clear', 'Limpar') +
          (o.onDone ? actionKey('done', o.doneLabel || 'Concluído', ' kb__action--done') : '') +
        '</div>' +
      '</div>');

    const textEl = U().qs('.js-kb-text', el);
    const keyEls = U().qsa('.kb__key', el);

    function renderDisplay() {
      textEl.textContent = o.mode === 'password' ? new Array(value.length + 1).join('•') : value;
      el.classList.toggle('is-empty', !value);
    }

    function renderKeys() {
      const rows = symbols ? SYMBOLS : LETTERS;
      keyEls.forEach(function (k, i) {
        const ch = rows[Math.floor(i / COLUMNS)].charAt(i % COLUMNS);
        const shown = shift && !symbols ? ch.toUpperCase() : ch;
        k.textContent = shown;
        k.setAttribute('data-char', shown);
        k.setAttribute('data-label', shown);
      });
      U().qs('.js-kb-mode', el).textContent = symbols ? 'ABC' : '123';
      U().qs('[data-action="shift"]', el).classList.toggle('is-selected', shift);
    }

    function set(next) {
      value = next;
      renderDisplay();
      if (o.onChange) {
        o.onChange(value);
      }
    }

    function type(ch) {
      set(value + ch);
      if (shift) {
        shift = false; // maiúscula só na próxima letra (como no celular)
        renderKeys();
      }
    }

    function onAction(btn) {
      switch (btn.getAttribute('data-action')) {
        case 'shift': shift = !shift; renderKeys(); break;
        case 'mode': symbols = !symbols; shift = false; renderKeys(); break;
        case 'space': type(' '); break;
        case 'backspace': set(value.slice(0, -1)); break;
        case 'clear': set(''); break;
        case 'done': if (o.onDone) { o.onDone(value); } break;
        default: break;
      }
    }

    /** Borda esquerda/direita da grade → outra ponta da mesma linha. */
    function wrapRow(dir) {
      return function (zone) {
        const row = Math.floor(Math.max(0, zone.memory) / COLUMNS);
        window.App.Focus.focus(zone.id, row * COLUMNS + (dir === 'left' ? COLUMNS - 1 : 0));
        return true;
      };
    }

    const zones = [
      {
        id: o.idPrefix + '-keys',
        orientation: 'grid',
        columns: COLUMNS,
        nav: o.wrap ? { left: wrapRow('left'), right: wrapRow('right') } : null,
        items: function () { return keyEls; },
        onSelect: function (k) { typedPhysically = false; type(k.getAttribute('data-char')); }
      },
      {
        id: o.idPrefix + '-actions',
        orientation: 'horizontal',
        wrap: !!o.wrap,
        items: function () { return U().qsa('.kb__action', el); },
        onSelect: function (btn) { typedPhysically = false; onAction(btn); }
      }
    ];

    /**
     * Teclado físico (PC) e teclas numéricas do controle: caracteres imprimíveis
     * entram no texto; Backspace apaga; Enter logo após digitar confirma.
     * Escuta na captura da window → roda antes do App.Input (que fica no document)
     * e impede que letras como W/A/S/D virem navegação.
     */
    function attachPhysical() {
      function onKey(e) {
        if (e.ctrlKey || e.altKey || e.metaKey) {
          return;
        }
        if (e.key && e.key.length === 1) {
          e.preventDefault();
          e.stopImmediatePropagation();
          typedPhysically = true;
          type(e.key);
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          e.stopImmediatePropagation();
          set(value.slice(0, -1));
        } else if (e.key === 'Enter' && typedPhysically && o.onDone) {
          e.preventDefault();
          e.stopImmediatePropagation();
          o.onDone(value);
        } else if (/^Arrow/.test(e.key || '')) {
          typedPhysically = false;
        }
      }
      window.addEventListener('keydown', onKey, true);
      return function () { window.removeEventListener('keydown', onKey, true); };
    }

    renderKeys();
    renderDisplay();

    return {
      el: el,
      zones: zones,
      getValue: function () { return value; },
      setValue: function (v) { value = String(v || ''); renderDisplay(); },
      attachPhysical: attachPhysical
    };
  }

  /* ------------------------------ Modal ------------------------------ */

  let active = null;

  function close() {
    if (!active) {
      return;
    }
    const a = active;
    active = null;
    a.detach();
    window.App.Focus.popLayer('keyboard');
    a.root.classList.remove('is-open');
    setTimeout(function () {
      if (a.root.parentNode) {
        a.root.parentNode.removeChild(a.root);
      }
    }, 220);
  }

  function open(options) {
    const o = options || {};
    if (active) {
      close();
    }
    const kb = create({
      value: o.value,
      mode: o.mode,
      idPrefix: 'kbm',
      doneLabel: 'Concluído',
      wrap: true,
      size: 'lg',
      onDone: function (v) {
        close();
        if (o.onDone) {
          o.onDone(v);
        }
      }
    });
    const root = U().el('div', 'kbmodal');
    root.innerHTML = '<div class="kbmodal__dim"></div><div class="kbmodal__panel">' +
      '<h2 class="kbmodal__title">' + U().escape(o.title || 'Digite') + '</h2>' +
      (o.hint ? '<p class="kbmodal__hint">' + U().escape(o.hint) + '</p>' : '') +
      '</div>';
    U().qs('.kbmodal__panel', root).appendChild(kb.el);
    document.getElementById('overlay-root').appendChild(root);

    active = { root: root, kb: kb, detach: kb.attachPhysical() };
    window.App.Focus.pushLayer('keyboard', kb.zones, {
      initialZone: 'kbm-keys',
      onBack: function () {
        close();
        if (o.onCancel) {
          o.onCancel();
        }
        return true;
      },
      onAction: function () { return true; } // modal: nada vaza para baixo
    });
    // Força reflow antes de abrir (transição de opacidade)
    void root.offsetWidth;
    root.classList.add('is-open');
    return kb;
  }

  return {
    create: create,
    open: open,
    close: close,
    isOpen: function () { return !!active; },
    /** Só testes/desenvolvimento: instância do modal aberto. */
    current: function () { return active ? active.kb : null; }
  };
})();
