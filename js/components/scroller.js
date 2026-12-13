/* ==========================================================================
   scroller.js — Rolagem vertical por transform que segue o foco (App.Scroller)
   Nunca usa scrollTop: move o conteúdo com translate3d (GPU).

   const s = App.Scroller.create(contentEl, { onChange: fn(offset) });
   s.follow(focusedEl, sectionEl)  // ao trocar de seção, alinha o topo dela
   s.scrollTo(0)
   ========================================================================== */
window.App = window.App || {};

window.App.Scroller = (function () {
  'use strict';

  /** Distância vertical do elemento até o ancestral (offsetTop não sofre transform). */
  function offsetWithin(el, ancestor) {
    let y = 0;
    let node = el;
    while (node && node !== ancestor) {
      y += node.offsetTop;
      node = node.offsetParent;
    }
    return y;
  }

  function create(content, options) {
    const opts = Object.assign({
      viewportHeight: 1080,
      sectionAnchor: 120,   // onde o topo de uma nova seção é alinhado
      topComfort: 150,      // margem mínima acima do item focado
      bottomComfort: 72,    // margem mínima abaixo do item focado
      onChange: null
    }, options || {});

    let offset = 0;
    let lastSection = null;

    content.classList.add('scroller');

    function maxOffset() {
      return Math.max(0, content.offsetHeight - opts.viewportHeight);
    }

    function scrollTo(y) {
      const next = Math.max(0, Math.min(maxOffset(), Math.round(y)));
      if (next === offset) {
        return;
      }
      offset = next;
      window.App.Utils.setTransform(content, 0, -offset);
      if (opts.onChange) {
        opts.onChange(offset);
      }
    }

    function follow(el, section) {
      const top = offsetWithin(el, content);
      const bottom = top + el.offsetHeight;
      const limit = opts.viewportHeight - opts.bottomComfort;
      let target = offset;

      if (section && section !== lastSection) {
        target = offsetWithin(section, content) - opts.sectionAnchor;
        lastSection = section;
      }
      if (top - target < opts.topComfort) {
        target = top - opts.topComfort;
      }
      if (bottom - target > limit) {
        target = bottom - limit;
      }
      scrollTo(target);
    }

    function reset() {
      lastSection = null;
      scrollTo(0);
    }

    function getOffset() {
      return offset;
    }

    return {
      follow: follow,
      scrollTo: scrollTo,
      reset: reset,
      getOffset: getOffset
    };
  }

  return {
    create: create,
    offsetWithin: offsetWithin
  };
})();
