/* ==========================================================================
   peekModal.js — Detalhes em 2 estágios no mesmo DOM (App.PeekModal)
   Ver .ai/04-SCREENS-SPEC.md §4 e decisões D-39..D-43.

   Cada título da fila vira um ".xcard" contendo um App.DetailsView (1920x1120).
   O "cartão" é só uma janela (overflow:hidden + border-radius — D-141; o
   clip-path de antes não era desenhado na TV):
     Estágio 1 (Peek):  janela 1652x1080 em (134, 40) — do topo até a base da
                        tela, vizinhos visíveis nas laterais.
     Estágio 2 (cheio): a janela escala até 1920x1120 e a view dentro faz a
                        contra-escala (só transform — D-142), então título,
                        botões e informações NÃO se movem; no fim, .is-settled
                        troca pelo tamanho real sem transição.
   Na TV só transform/opacity animam: abrir/fechar é um zoom a partir do card
   de origem, e cargas pesadas (seções, artes dos vizinhos) esperam o deslize.

   App.PeekModal.open({ items, index, sourceEl, onClose(index), onPlay(item) })
     Peek:   ←/→ trocam de título; OK/↓ expandem; ▶❚❚ reproduz; BACK fecha.
     Cheio:  navegação vertical pelas seções; BACK volta ao Peek.
     Relacionado (no cheio) → suspende o overlay e abre a rota 'details';
     o BACK dela chama App.PeekModal.resume().
   ========================================================================== */
window.App = window.App || {};

window.App.PeekModal = (function () {
  'use strict';

  const STEP = 1684;          // 1652 (largura visível) + 32 (espaço entre cartões)
  const DUR_SLOW = 320;       // = --dur-slow
  const LOAD_DELAY_MS = DUR_SLOW + 120; // seções e artes vizinhas só depois do deslize
  const DWELL_MS = 180;       // toques rápidos: arte do cartão só se o usuário parar nele
  const STAGE_MS = 220;       // intervalo entre as etapas adiadas da troca (D-145)
  const ANIM_MS = 560;        // --dur-hero (480) + folga: fim das transições de abrir/expandir

  let state = 'closed';       // closed | open | expanded | suspended | closing
  let ctx = null;
  let root = null;
  let track = null;
  let cards = [];
  let views = [];
  let current = 0;
  let loadTimer = null;
  let animTimer = null;
  let settleTimer = null;
  let listening = false;
  let resumeState = null;
  const guard = { token: 0 };

  function U() { return window.App.Utils; }

  /* ------------------------------ Janela ------------------------------ */

  /**
   * Zoom a partir de um retângulo do palco (o card de origem): a janela do
   * Peek (1652x1080, centro em 960,580) encolhe até o tamanho do card, com o
   * centro sobre ele. Só transform; sem rect, volta ao estado do CSS.
   */
  function setWindow(card, rect) {
    if (!rect) {
      card.style.transform = '';
      return;
    }
    const scale = Math.max(rect.width / 1652, rect.height / 1080);
    const x = rect.left + rect.width / 2 - 826;
    const y = rect.top + rect.height / 2 - 540;
    card.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(' + scale.toFixed(4) + ')';
  }

  /** Troca instantânea (sem transição) de classe no cartão. */
  function snap(card, fn) {
    card.classList.add('no-trans');
    fn();
    void card.offsetWidth;
    card.classList.remove('no-trans');
  }

  /** Retângulo do elemento em coordenadas do palco (desfaz o auto-scale). */
  function stageRect(el) {
    const vp = document.getElementById('app-viewport').getBoundingClientRect();
    const scale = vp.width / 1920;
    const rect = el.getBoundingClientRect();
    return {
      left: (rect.left - vp.left) / scale,
      top: (rect.top - vp.top) / scale,
      width: rect.width / scale,
      height: rect.height / scale
    };
  }

  function isVisible(el) {
    return !!el && document.body.contains(el) && el.offsetWidth > 0;
  }

  /* ------------------------------- Foco ------------------------------- */

  function cardsZone() {
    return {
      id: 'peek-cards',
      orientation: 'horizontal',
      items: function () { return cards; },
      onFocus: function (el, index) { setActive(index); },
      onSelect: function () { expand(); }
    };
  }

  function bump(dir) {
    const card = cards[current];
    card.classList.remove('is-bump-left', 'is-bump-right');
    U().restartAnimation(card, dir === 'LEFT' ? 'is-bump-left' : 'is-bump-right');
  }

  function playCurrent() {
    views[current].play();
  }

  function pushFocus() {
    window.App.Focus.pushLayer('peek', [cardsZone()], {
      initialZone: 'peek-cards',
      initialIndex: current,
      onBack: function () {
        if (state === 'expanded') {
          collapse();
        } else {
          close();
        }
        return true;
      },
      onEdge: function (dir) {
        if (state !== 'open') {
          return;
        }
        if (dir === 'DOWN') {
          expand();
        } else if (dir === 'LEFT' || dir === 'RIGHT') {
          bump(dir);
        }
      },
      onAction: function (action) {
        if (action === 'PLAY_PAUSE' || action === 'PLAY') {
          playCurrent();
        }
        return true; // modal: nada vaza para a tela de baixo
      }
    });
  }

  /* ------------------------------- DOM -------------------------------- */

  /**
   * Troca de cartão. O deslize em si só move o trilho; o resto vem depois, em
   * etapas pequenas (D-145): cada uma cabe entre dois toques, e um toque novo
   * cancela as que faltam — com a TV ocupada num bloco só, toques rápidos
   * travavam e, ao parar, vinha um bloqueio de ~2,6 s.
   */
  function setActive(index, opening) {
    const dir = index >= current ? 1 : -1;
    if (cards[current]) {
      cards[current].classList.remove('is-active');
    }
    current = index;
    const fresh = !views[index];
    ensureView(index);
    cards[index].classList.add('is-active');
    U().setTransform(track, -index * STEP, 0);
    // Só a vizinhança (±1) é desenhada
    for (let k = 0; k < cards.length; k++) {
      cards[k].classList.toggle('is-far', Math.abs(k - index) > 1);
    }
    // Segurando a tecla, o que ficou 2+ cartões para trás sai já: antes as
    // views se acumulavam até o usuário parar e a TV ficava sem memória
    releaseFar(2);
    const stages = [];
    if (opening || !fresh) {
      views[index].loadBackdrop(); // já carregada quando era vizinho
    } else {
      // Cartão que só está passando: a arte vem se o usuário parar nele
      stages.push([DWELL_MS, function () { views[current].loadBackdrop(); }]);
    }
    // Seções do atual quando o deslize termina (contando a espera da arte)
    stages.push([stages.length ? LOAD_DELAY_MS - DWELL_MS : LOAD_DELAY_MS, function () { views[current].load(); }]);
    // Vizinho no sentido do movimento primeiro; montar e carregar a arte em
    // etapas separadas
    [dir, -dir].forEach(function (d) {
      stages.push([STAGE_MS, function () { ensureView(current + d); }]);
      stages.push([STAGE_MS, function () {
        if (views[current + d]) {
          views[current + d].loadBackdrop();
        }
      }]);
      if (d === dir) {
        stages.push([STAGE_MS, function () { releaseFar(1); }]);
      }
    });
    runStages(stages);
  }

  /** Executa [atraso, função] em sequência; recomeçar cancela o que faltava. */
  function runStages(stages) {
    let i = 0;
    clearTimeout(loadTimer);
    function next() {
      if (i >= stages.length) {
        loadTimer = null;
        return;
      }
      const stage = stages[i];
      i++;
      loadTimer = setTimeout(function () {
        stage[1]();
        next();
      }, stage[0]);
    }
    next();
  }

  function onViewZones(view) {
    if (state === 'expanded' && views[current] === view) {
      window.App.Focus.setZones(view.getZones());
    }
  }

  function build(index) {
    destroyDom();
    root = U().html('<div class="peek no-anim"><div class="peek__dim"></div><div class="peek__track"></div></div>');
    track = U().qs('.peek__track', root);
    cards = ctx.items.map(function (item, i) {
      const card = U().el('div', 'xcard', { 'data-index': i, 'data-label': item.SeriesName || item.Name });
      card.style.left = (i * STEP) + 'px';
      track.appendChild(card);
      return card;
    });
    views = new Array(cards.length);
    document.getElementById('overlay-root').appendChild(root);
    setActive(index, true);
  }

  /**
   * Desmonta as views longe do atual (> ±1): cada uma guarda DOM e a arte de
   * fundo decodificada (~8 MB) — acumular os títulos visitados esgotava a
   * memória da TV e o app caía (D-143). Voltando a elas, são montadas de novo.
   */
  function releaseFar(keep) {
    for (let k = 0; k < views.length; k++) {
      if (views[k] && Math.abs(k - current) > keep) {
        views[k].destroy();
        // Solta as imagens já (sem disparar o recuo de erro do setImage)
        U().qsa('img', cards[k]).forEach(function (img) {
          img.onload = null;
          img.onerror = null;
          img.removeAttribute('src');
        });
        U().empty(cards[k]);
        views[k] = null;
      }
    }
  }

  /**
   * A view (Detalhes completos) de um cartão só é montada quando ele chega à
   * vizinhança do atual — montar a fila inteira pesava na TV (D-142).
   */
  function ensureView(k) {
    if (k < 0 || k >= cards.length) {
      return false;
    }
    if (!views[k]) {
      const view = window.App.DetailsView.create({
        item: ctx.items[k],
        deferRows: true,
        onPlay: playItem,
        onZonesChanged: function () { onViewZones(view); },
        onOpenRelated: openRelated,
        onOpenRoute: openRoute
      });
      views[k] = view;
      cards[k].appendChild(view.el);
    }
    return true;
  }

  /**
   * TV (D-99): enquanto o cartão abre/expande/recolhe, as seções de baixo (e,
   * ao redimensionar, os cartões vizinhos) deixam de ser desenhadas e voltam com
   * fade quando a animação termina — a TV só precisa pintar o recorte e o topo.
   */
  function markAnimating(resizing) {
    if (!root) {
      return;
    }
    root.classList.add('is-animating');
    if (resizing) {
      root.classList.add('is-resizing');
    }
    clearTimeout(animTimer);
    animTimer = setTimeout(function () {
      if (root) {
        root.classList.remove('is-animating', 'is-resizing');
      }
    }, ANIM_MS);
  }

  function destroyDom() {
    clearTimeout(animTimer);
    clearTimeout(settleTimer);
    clearTimeout(loadTimer);
    views.forEach(function (v) {
      if (v) {
        v.destroy();
      }
    });
    if (root && root.parentNode) {
      root.parentNode.removeChild(root);
    }
    root = null;
    track = null;
    cards = [];
    views = [];
  }

  function release(fn) {
    void root.offsetWidth; // pinta o estado inicial antes de ligar as transições
    root.classList.remove('no-anim');
    fn();
  }

  function listenRoutes() {
    if (listening) {
      return;
    }
    listening = true;
    // Troca de seção (Router.reset) com o Peek aberto/suspenso: descarta tudo
    window.App.Events.on('route:change', function (e) {
      if (e.type === 'reset' && state !== 'closed') {
        guard.token += 1;
        destroyDom();
        state = 'closed';
        ctx = null;
        window.App.Sidebar.suppress('peek', false);
      }
    });
  }

  /* -------------------------------- API ------------------------------- */

  function open(options) {
    const opts = options || {};
    if (state !== 'closed' || !opts.items || !opts.items.length) {
      return false;
    }
    listenRoutes();
    ctx = {
      items: opts.items,
      startIndex: opts.index || 0,
      sourceEl: opts.sourceEl || null,
      onClose: opts.onClose || null,
      onPlay: opts.onPlay || null
    };
    state = 'open';
    guard.token += 1;
    build(ctx.startIndex);
    pushFocus();
    window.App.Sidebar.suppress('peek', true);

    // A janela nasce no retângulo do card de origem e abre até o cartão
    const card = cards[current];
    if (isVisible(ctx.sourceEl)) {
      setWindow(card, stageRect(ctx.sourceEl));
    }
    markAnimating(false);
    release(function () {
      root.classList.add('is-open');
      setWindow(card, null);
    });
    window.App.Events.emit('peek:open', { index: current });
    return true;
  }

  function close() {
    if (state !== 'open') {
      return;
    }
    state = 'closing';
    const index = current;
    const card = cards[index];
    const token = ++guard.token;

    window.App.Focus.popLayer('peek');
    if (ctx.onClose) {
      ctx.onClose(index);
    }
    window.App.Sidebar.suppress('peek', false);

    root.classList.remove('is-open');
    if (index === ctx.startIndex && isVisible(ctx.sourceEl)) {
      setWindow(card, stageRect(ctx.sourceEl));
      card.style.opacity = '0';
    } else {
      card.classList.add('is-leaving');
    }

    setTimeout(function () {
      if (token !== guard.token) {
        return;
      }
      destroyDom();
      state = 'closed';
      ctx = null;
      window.App.Events.emit('peek:close', { index: index });
    }, DUR_SLOW + 40);
  }

  /** Estágio 2: a janela abre até a tela inteira; o foco desce para os botões. */
  function expand() {
    if (state !== 'open') {
      return;
    }
    state = 'expanded';
    const view = views[current];
    const card = cards[current];
    view.load();
    markAnimating(true);
    root.classList.add('is-expanded');
    card.classList.add('is-expanded');
    // Fim da escala: assenta no tamanho real (nítido, sem transform)
    clearTimeout(settleTimer);
    settleTimer = setTimeout(function () {
      if (state === 'expanded' || state === 'suspended') {
        card.classList.add('is-settled');
        view.activateRows(); // imagens das outras filas só agora
      }
    }, ANIM_MS);
    window.App.Focus.setZones(view.getZones(), { focus: false });
    window.App.Focus.focus('d-actions', 0);
  }

  /** Volta ao Estágio 1 (rola ao topo e fecha a janela para o cartão). */
  function collapse() {
    if (state !== 'expanded') {
      return;
    }
    state = 'open';
    const card = cards[current];
    views[current].scrollToTop();
    clearTimeout(settleTimer);
    // Volta à forma escalada sem transição e então recolhe animando
    snap(card, function () { card.classList.remove('is-settled'); });
    markAnimating(true);
    root.classList.remove('is-expanded');
    card.classList.remove('is-expanded');
    window.App.Focus.setZones([cardsZone()], { focus: false });
    window.App.Focus.focus('peek-cards', current);
  }

  /**
   * Esconde o overlay sem destruí-lo enquanto outra rota ocupa a tela
   * (Player, Detalhes de um relacionado). O Router guarda o foco do Peek.
   */
  function suspend() {
    if ((state !== 'open' && state !== 'expanded') || !root) {
      return false;
    }
    resumeState = state;
    state = 'suspended';
    root.classList.add('is-suspended');
    return true;
  }

  /** Chamado no BACK da rota que estava por cima: reexibe o overlay como estava. */
  function resume() {
    if (state !== 'suspended' || !root) {
      return false;
    }
    state = resumeState || 'expanded';
    root.classList.remove('is-suspended');
    return true;
  }

  function openRelated(rel) {
    if (state === 'expanded' && suspend()) {
      window.App.Router.go('details', { itemId: rel.Id, item: rel, fromPeek: true });
    }
  }

  /** Outra rota a partir do Peek expandido (ex.: pessoa): suspende; o BACK dela chama resume(). */
  function openRoute(name, params) {
    if (state === 'expanded' && suspend()) {
      window.App.Router.go(name, Object.assign({}, params, { fromPeek: true }));
    }
  }

  /** Reproduzir a partir do Peek: suspende e abre o Player (ou o callback da tela). */
  function playItem(target) {
    if (!suspend()) {
      return;
    }
    if (ctx.onPlay) {
      ctx.onPlay(target);
    } else {
      window.App.Router.go('player', { item: target });
    }
  }

  return {
    open: open,
    close: close,
    expand: expand,
    collapse: collapse,
    resume: resume,
    suspend: suspend,
    isOpen: function () { return state === 'open' || state === 'expanded'; },
    isActive: function () { return state !== 'closed'; }
  };
})();
