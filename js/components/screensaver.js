/* ==========================================================================
   screensaver.js — Tela de descanso (App.Screensaver) — 8E

   Depois de X minutos sem nenhuma tecla, mostra em tela cheia uma sequência
   de filmes do servidor: fundo grande, logo oficial (ou nome), ano/gênero e
   um relógio discreto. Os títulos vêm de Api.browse com a sessão do perfil
   ativo — o Jellyfin já filtra bibliotecas e classificação etária do usuário.

   Teclas: qualquer tecla fecha e volta exatamente onde o usuário estava, SEM
   disparar a ação (o ouvinte fica na captura da window, antes do App.Input e
   do teclado virtual; a tecla segurada continua engolida até soltar).

   Não abre: sem perfil, com a splash, com o app em segundo plano, com o modal
   de login aberto ou quando a tela atual pede (screen.keepAwake() → true:
   Perfis, Servidor Jellyfin e Player tocando).

   Desempenho na TV (.ai/01 §5.2): dois slides compostos e estáveis (o
   crossfade é só a opacidade deles), arte no máximo w1280 com
   -webkit-optimize-contrast, só a próxima arte é pré-carregada e a que saiu
   de cena é solta. Com a tela coberta, o app por baixo fica invisível
   (.has-screensaver) e volta a ser desenhado ANTES de a tela de descanso sumir.

   Tempo em localStorage app.screensaver.delay (minutos; 0 = desligada).

   App.Screensaver.init(viewport) · show({ preview }) · hide() · isOpen()
   App.Screensaver.prefs.label(key) / cycle(key, dir)   (Ajustes)
   App.Screensaver.preview()  → marcação estática de um slide (Design System)
   Eventos: screensaver:open · screensaver:close
   ========================================================================== */
window.App = window.App || {};

window.App.Screensaver = (function () {
  'use strict';

  const DELAYS = [
    { value: 0, label: 'Desligada' },
    { value: 2, label: '2 min' },
    { value: 5, label: '5 min' },
    { value: 10, label: '10 min' },
    { value: 15, label: '15 min' }
  ];
  const DEFAULT_DELAY = 5;
  const STORAGE_KEY = 'screensaver.delay';

  const LIST_LIMIT = 40;              // títulos sorteados por vez
  const CACHE_MS = 30 * 60 * 1000;    // lista reaproveitada por perfil
  const PRELOAD_TIMEOUT_MS = 8000;    // arte que não chega: pula para o próximo
  const BLOCKED_RETRY_MS = 30000;     // tela que pede "acordado": confere de novo
  const HINT_MS = 5000;               // "Pressione qualquer tecla…" no começo
  const SWALLOW_MAX_MS = 1500;        // tecla segurada ao acordar (se o keyup sumir)

  let viewport = null;
  let root = null;
  let slides = [];        // [A, B] — { el, img, title, meta }
  let current = -1;       // índice do slide visível em `slides`
  let list = [];          // títulos da rodada
  let position = 0;       // próximo título de `list`
  let open = false;
  let token = 0;          // invalida carregamentos de uma abertura anterior
  let lastActivity = Date.now();
  let idleTimer = null;
  let slideTimer = null;
  let clockTimer = null;
  let hintTimer = null;
  let releaseTimer = null;
  let swallow = null;     // { code, at } — tecla que acordou, até soltar
  let cache = null;       // { user, at, items }

  function U() { return window.App.Utils; }
  function Api() { return window.App.Api; }

  /* ----------------------------- Preferência ----------------------------- */

  function getDelay() {
    const value = U().storage.get(STORAGE_KEY, DEFAULT_DELAY);
    return DELAYS.some(function (d) { return d.value === value; }) ? value : DEFAULT_DELAY;
  }

  function setDelay(value) {
    if (!DELAYS.some(function (d) { return d.value === value; })) {
      return getDelay();
    }
    U().storage.set(STORAGE_KEY, value);
    arm();
    return value;
  }

  // Mesmo formato das preferências do Player (Ajustes usa label/cycle)
  const prefs = {
    label: function () {
      const value = getDelay();
      return DELAYS.filter(function (d) { return d.value === value; })[0].label;
    },
    cycle: function (key, dir) {
      const index = DELAYS.findIndex(function (d) { return d.value === getDelay(); });
      return setDelay(DELAYS[(index + (dir < 0 ? -1 : 1) + DELAYS.length) % DELAYS.length].value);
    },
    options: function () { return DELAYS; }
  };

  /* ------------------------------ Inatividade ----------------------------- */

  /** Telas e camadas onde a tela de descanso não deve abrir. */
  function blocked() {
    const App = window.App;
    if (document.hidden || !App.Session.getUser() || (App.Splash && App.Splash.isVisible())) {
      return true;
    }
    if (App.Focus.hasLayer('login')) {
      return true; // código do Quick Connect na tela: não cobrir
    }
    const screen = App.Router.currentScreen();
    return !!(screen && typeof screen.keepAwake === 'function' && screen.keepAwake());
  }

  /** Agenda a próxima conferência (sem reiniciar timer a cada tecla). */
  function arm(ms) {
    clearTimeout(idleTimer);
    idleTimer = null;
    const delay = getDelay();
    if (!delay || open) {
      return;
    }
    const wait = typeof ms === 'number' ? ms : lastActivity + delay * 60000 - Date.now();
    idleTimer = setTimeout(check, Math.max(1000, wait));
  }

  function check() {
    idleTimer = null;
    const delay = getDelay();
    if (!delay || open) {
      return;
    }
    if (Date.now() - lastActivity < delay * 60000) {
      arm();
      return;
    }
    if (blocked()) {
      arm(BLOCKED_RETRY_MS);
      return;
    }
    show();
  }

  function onKeyDown(event) {
    const code = event.keyCode || event.which;
    lastActivity = Date.now();
    if (swallow && (swallow.code !== code || lastActivity - swallow.at > SWALLOW_MAX_MS)) {
      swallow = null;
    }
    if (open || swallow) {
      // Acorda sem deixar a tecla chegar ao app (nem ao teclado virtual)
      event.preventDefault();
      event.stopImmediatePropagation();
      if (open) {
        swallow = { code: code, at: lastActivity };
        hide();
      } else {
        swallow.at = lastActivity; // segurando a mesma tecla
      }
      return;
    }
    if (!idleTimer) {
      arm();
    }
  }

  function onKeyUp(event) {
    if (swallow && swallow.code === (event.keyCode || event.which)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      swallow = null;
    }
  }

  /* -------------------------------- Dados -------------------------------- */

  function shuffle(items) {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  /** Com arte de fundo primeiro; itens do mock (sem tags) entram todos. */
  function withArt(items) {
    return items.filter(function (it) {
      return it._source !== 'server' || !it.BackdropImageTags || it.BackdropImageTags.length > 0 ||
        (it._mock && it._mock.images && it._mock.images.backdrop);
    });
  }

  /**
   * Filmes que o perfil ativo pode ver (o servidor filtra pela conta) em ordem
   * aleatória. Sem filmes com arte, tenta séries. Falha → [].
   */
  function loadTitles() {
    const userId = window.App.Session.userId();
    if (cache && cache.user === userId && Date.now() - cache.at < CACHE_MS) {
      return Promise.resolve(shuffle(cache.items));
    }
    function query(types) {
      return Api().browse({ types: types, sort: 'random', show: 'all', limit: LIST_LIMIT }).then(function (r) {
        return withArt((r && r.items) || []);
      });
    }
    return query('Movie').then(function (items) {
      return items.length ? items : query('Movie,Series');
    }).then(function (items) {
      cache = { user: userId, at: Date.now(), items: items };
      return items;
    }, function (err) {
      console.warn('[Screensaver] sem títulos', err);
      return [];
    });
  }

  function metaParts(item) {
    const parts = [];
    if (item.ProductionYear) {
      parts.push(String(item.ProductionYear));
    }
    const genres = (item.Genres || []).slice(0, 2).join(', ');
    if (genres) {
      parts.push(genres);
    }
    const runtime = item.Type === 'Movie' ? U().formatRuntime(item.RunTimeTicks) : '';
    if (runtime) {
      parts.push(runtime); // vídeo com menos de 1 min não tem duração (sem "·" solto)
    } else if (item.Type === 'Series' && item.ChildCount) {
      parts.push(item.ChildCount + (item.ChildCount === 1 ? ' temporada' : ' temporadas'));
    }
    return parts;
  }

  function metaHtml(item) {
    const esc = U().escape;
    return window.App.UI.ratingBadge(item.OfficialRating) +
      metaParts(item).map(function (p) { return '<span>' + esc(p) + '</span>'; }).join('<span class="screensaver__dot">·</span>');
  }

  /* -------------------------------- Visual -------------------------------- */

  function cssMs(name, fallback) {
    const raw = window.getComputedStyle(document.documentElement).getPropertyValue(name);
    const value = parseFloat(raw);
    return isFinite(value) ? value : fallback;
  }

  function slideHtml() {
    return '<div class="screensaver__slide">' +
        '<img class="screensaver__art" alt="">' +
        '<div class="screensaver__info">' +
          '<div class="screensaver__title"></div>' +
          '<div class="screensaver__meta"></div>' +
        '</div>' +
      '</div>';
  }

  function template() {
    const I = window.App.Icons;
    return slideHtml() + slideHtml() +
      '<div class="screensaver__shade"></div>' +
      '<div class="screensaver__clock">' +
        '<div class="screensaver__time tabular js-time"></div>' +
        '<div class="screensaver__date js-date"></div>' +
      '</div>' +
      '<div class="screensaver__brand">' + I.logo({ size: 'sm' }) + '</div>' +
      '<div class="screensaver__empty">' + I.logo({ size: 'lg', stacked: true }) + '</div>' +
      '<div class="screensaver__hint js-hint">Pressione qualquer tecla para voltar</div>';
  }

  function renderClock() {
    if (!root) {
      return;
    }
    const now = new Date();
    U().qs('.js-time', root).textContent = U().formatClock(now);
    U().qs('.js-date', root).textContent = U().formatDateLong(now);
    // Alinha à virada do minuto (como o relógio do menu)
    clockTimer = setTimeout(renderClock, 60000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 50);
  }

  /** Solta a arte (memória de decodificação) e devolve o zoom ao início. */
  function releaseSlide(slide) {
    slide.img.classList.remove('is-panning');
    slide.img.removeAttribute('src');
    slide.title.textContent = '';
    slide.title.removeAttribute('data-title-key');
    slide.meta.innerHTML = '';
  }

  /** Carrega a arte (e a logo) num Image solto; resolve mesmo se falhar. */
  function preload(item) {
    const art = Api().getBackdropImage(item, { width: 1280 });
    const logo = Api().getLogoUrl(item, 640);
    function load(url) {
      return new Promise(function (resolve) {
        if (!url) {
          resolve(null);
          return;
        }
        const img = new Image();
        const timer = setTimeout(function () { resolve(null); }, PRELOAD_TIMEOUT_MS);
        img.onload = function () { clearTimeout(timer); resolve(url); };
        img.onerror = function () { clearTimeout(timer); resolve(null); };
        img.src = url;
      });
    }
    return Promise.all([load(art.url), load(logo)]).then(function (r) {
      return { item: item, art: r[0] || art.fallback, logo: r[1] };
    });
  }

  function nextItem() {
    if (!list.length) {
      return null;
    }
    const item = list[position % list.length];
    position += 1;
    return item;
  }

  /** Mostra o título pronto no slide escondido e cruza com o atual. */
  function present(ready) {
    const nextIndex = current < 0 ? 0 : 1 - current;
    const incoming = slides[nextIndex];
    const outgoing = current < 0 ? null : slides[current];

    incoming.img.classList.remove('is-panning');
    incoming.img.src = ready.art;
    window.App.UI.titleLogo(incoming.title, ready.logo, ready.item.Name || '');
    incoming.meta.innerHTML = metaHtml(ready.item);
    void incoming.img.offsetWidth; // zoom começa do início antes da transição
    incoming.img.classList.add('is-panning');
    incoming.el.classList.add('is-active');
    if (outgoing) {
      outgoing.el.classList.remove('is-active');
      clearTimeout(releaseTimer);
      releaseTimer = setTimeout(function () {
        if (!outgoing.el.classList.contains('is-active')) {
          releaseSlide(outgoing);
        }
      }, cssMs('--dur-screensaver-fade', 1600) + 100);
    }
    current = nextIndex;
    root.classList.remove('is-empty');
  }

  /** Avança: pré-carrega o próximo título durante o atual (só um por vez). */
  function advance(myToken) {
    const item = nextItem();
    if (!item) {
      root.classList.add('is-empty');
      return;
    }
    const started = Date.now();
    const slideMs = current < 0 ? 0 : cssMs('--dur-screensaver-slide', 12000);
    preload(item).then(function (ready) {
      if (myToken !== token || !open) {
        return;
      }
      const wait = Math.max(0, slideMs - (Date.now() - started));
      slideTimer = setTimeout(function () {
        if (myToken !== token || !open) {
          return;
        }
        present(ready);
        slideTimer = setTimeout(function () { advance(myToken); }, 0);
      }, wait);
    });
  }

  /* ---------------------------- Abrir / fechar ---------------------------- */

  function build() {
    root = U().el('div', 'screensaver on-media is-empty');
    root.innerHTML = template();
    slides = U().qsa('.screensaver__slide', root).map(function (el) {
      return {
        el: el,
        img: U().qs('.screensaver__art', el),
        title: U().qs('.screensaver__title', el),
        meta: U().qs('.screensaver__meta', el)
      };
    });
    viewport.appendChild(root);
  }

  /**
   * Abre agora. opts.preview (Design System, #screensaver) ignora o tempo e as
   * telas que pedem "acordado", mas ainda precisa de um provider.
   */
  function show(opts) {
    if (open || !viewport) {
      return;
    }
    if (!(opts && opts.preview) && blocked()) {
      return;
    }
    clearTimeout(idleTimer);
    idleTimer = null;
    open = true;
    token += 1;
    const myToken = token;
    current = -1;
    position = 0;
    list = [];
    build();
    renderClock();

    // Entra por opacity (camada estável); depois cobre o app por baixo
    void root.offsetWidth;
    root.classList.add('is-open');
    const fade = cssMs('--dur-screensaver-fade', 1600);
    setTimeout(function () {
      if (myToken === token && open) {
        document.documentElement.classList.add('has-screensaver');
      }
    }, fade);
    hintTimer = setTimeout(function () {
      if (root) {
        root.classList.add('is-hint-hidden');
      }
    }, HINT_MS);

    window.App.Events.emit('screensaver:open', {});

    loadTitles().then(function (items) {
      if (myToken !== token || !open) {
        return;
      }
      list = items;
      advance(myToken);
    });
  }

  /** Fecha: redesenha o app por baixo enquanto ainda cobre, depois some. */
  function hide() {
    if (!open) {
      return;
    }
    open = false;
    token += 1;
    clearTimeout(slideTimer);
    clearTimeout(clockTimer);
    clearTimeout(hintTimer);
    clearTimeout(releaseTimer);
    const el = root;
    const done = slides;
    root = null;
    slides = [];
    document.documentElement.classList.remove('has-screensaver');
    window.App.Events.emit('screensaver:close', {});

    // Dois quadros para o app voltar a ser pintado atrás da tela opaca
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        el.classList.add('is-leaving');
        el.classList.remove('is-open');
        setTimeout(function () {
          done.forEach(releaseSlide);
          if (el.parentNode) {
            el.parentNode.removeChild(el);
          }
        }, cssMs('--dur-slow', 320) + 60);
      });
    });

    lastActivity = Date.now();
    arm();
  }

  function isOpen() {
    return open;
  }

  /** Slide estático para o Design System (img .js-ss-img, título .js-ss-title, meta .js-ss-meta). */
  function preview() {
    return '<div class="screensaver screensaver--still on-media is-open">' +
        '<div class="screensaver__slide is-active">' +
          '<img class="screensaver__art js-ss-img" alt="">' +
          '<div class="screensaver__info">' +
            '<div class="screensaver__title js-ss-title"></div>' +
            '<div class="screensaver__meta js-ss-meta"></div>' +
          '</div>' +
        '</div>' +
        '<div class="screensaver__shade"></div>' +
        '<div class="screensaver__clock">' +
          '<div class="screensaver__time tabular">' + U().formatClock(new Date()) + '</div>' +
          '<div class="screensaver__date">' + U().escape(U().formatDateLong(new Date())) + '</div>' +
        '</div>' +
        '<div class="screensaver__brand">' + window.App.Icons.logo({ size: 'sm' }) + '</div>' +
      '</div>';
  }

  /** Liga ao palco e ao teclado (app.js, depois do App.Input). */
  function init(stage) {
    if (viewport) {
      return;
    }
    viewport = stage;
    // Captura na window: roda antes do App.Input (document) e do teclado virtual
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        hide();
      } else {
        lastActivity = Date.now();
        arm();
      }
    });
    lastActivity = Date.now();
    arm();
  }

  return {
    DELAYS: DELAYS,
    init: init,
    show: show,
    hide: hide,
    isOpen: isOpen,
    getDelay: getDelay,
    setDelay: setDelay,
    prefs: prefs,
    preview: preview,
    metaHtml: metaHtml
  };
})();
