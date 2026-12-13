/* ==========================================================================
   utils.js — Helpers seguros para Chromium 56 + barramento de eventos
   Registra: App.Utils, App.Events
   ========================================================================== */
window.App = window.App || {};

window.App.Utils = (function () {
  'use strict';

  const TICKS_PER_SECOND = 10000000;
  const TICKS_PER_MINUTE = TICKS_PER_SECOND * 60;
  const STORAGE_PREFIX = 'app.';

  // Arrays manuais: Intl com locale pt-BR pode faltar no ICU da TV
  const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho',
    'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  const ESCAPE_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  /* ---------------------------------------------------------------------
     Valores e objetos (substitutos de ?. ?? {...obj} padStart)
     --------------------------------------------------------------------- */

  function isNil(value) {
    return value === null || value === undefined;
  }

  /** Primeiro valor não nulo/indefinido (substitui `a ?? b`). */
  function coalesce() {
    for (let i = 0; i < arguments.length; i++) {
      if (!isNil(arguments[i])) {
        return arguments[i];
      }
    }
    return undefined;
  }

  /** Acesso seguro por caminho (substitui `obj?.a?.b`). get(item, 'UserData.Played', false) */
  function get(obj, path, fallback) {
    const parts = String(path).split('.');
    let cur = obj;
    for (let i = 0; i < parts.length; i++) {
      if (isNil(cur)) {
        return fallback;
      }
      cur = cur[parts[i]];
    }
    return isNil(cur) ? fallback : cur;
  }

  /** Completa com zeros à esquerda (substitui padStart). padZero(7) → "07" */
  function padZero(value, length) {
    const size = length || 2;
    let str = String(value);
    while (str.length < size) {
      str = '0' + str;
    }
    return str;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  /** Cópia rasa (substitui `{...obj}`). */
  function clone(obj) {
    return Object.assign({}, obj);
  }

  /** Mescla em um novo objeto (substitui `{...a, ...b}`). */
  function extend() {
    const args = Array.prototype.slice.call(arguments);
    return Object.assign.apply(null, [{}].concat(args));
  }

  /** Cópia profunda para dados JSON (substitui structuredClone). */
  function deepClone(value) {
    if (isNil(value)) {
      return value;
    }
    return JSON.parse(JSON.stringify(value));
  }

  /** Achata um nível (substitui Array.prototype.flat). */
  function flatten(list) {
    return [].concat.apply([], list);
  }

  /* ---------------------------------------------------------------------
     DOM
     --------------------------------------------------------------------- */

  function escape(value) {
    return String(isNil(value) ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ESCAPE_MAP[ch];
    });
  }

  /** Cria elemento: el('div', 'card focusable', { 'data-id': 'x', text: 'Olá' }, [filhos]) */
  function el(tag, className, attrs, children) {
    const node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        const value = attrs[key];
        if (isNil(value) || value === false) {
          return;
        }
        if (key === 'text') {
          node.textContent = value;
        } else if (key === 'html') {
          node.innerHTML = value;
        } else {
          node.setAttribute(key, value === true ? '' : value);
        }
      });
    }
    if (children) {
      children.forEach(function (child) {
        if (isNil(child)) {
          return;
        }
        node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
      });
    }
    return node;
  }

  /** Converte markup em DocumentFragment. */
  function fragment(markup) {
    const tpl = document.createElement('template');
    tpl.innerHTML = String(markup);
    return tpl.content;
  }

  /** Converte markup no primeiro elemento. */
  function html(markup) {
    return fragment(String(markup).trim()).firstElementChild;
  }

  function qs(selector, root) {
    return (root || document).querySelector(selector);
  }

  function qsa(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function empty(node) {
    while (node && node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  /** Move via GPU: translate3d (+ scale opcional). */
  function setTransform(node, x, y, scale) {
    let value = 'translate3d(' + (x || 0) + 'px,' + (y || 0) + 'px,0)';
    if (!isNil(scale) && scale !== 1) {
      value += ' scale(' + scale + ')';
    }
    node.style.transform = value;
  }

  /** Define src com fallback (placeholder) e classe .is-loaded para fade-in. */
  function setImage(img, url, fallbackUrl) {
    if (!img) {
      return;
    }
    img.classList.remove('is-loaded');
    img.onload = function () {
      img.classList.add('is-loaded');
    };
    img.onerror = function () {
      img.onerror = null;
      if (fallbackUrl && img.src !== fallbackUrl) {
        img.src = fallbackUrl;
      }
    };
    const src = url || fallbackUrl;
    if (src) {
      img.src = src;
    }
  }

  /** Reinicia uma animação CSS de classe (ex.: pulso). */
  function restartAnimation(node, className) {
    node.classList.remove(className);
    void node.offsetWidth; // força reflow para reiniciar a animação
    node.classList.add(className);
  }

  /* ---------------------------------------------------------------------
     Tempo e formatação (pt-BR)
     --------------------------------------------------------------------- */

  function ticksToMinutes(ticks) {
    return Math.round((ticks || 0) / TICKS_PER_MINUTE);
  }

  /** 7500000000 ticks → "2 h 5 min" */
  function formatRuntime(ticks) {
    const total = ticksToMinutes(ticks);
    if (total <= 0) {
      return '';
    }
    const h = Math.floor(total / 60);
    const m = total % 60;
    if (h === 0) {
      return m + ' min';
    }
    return m === 0 ? h + ' h' : h + ' h ' + m + ' min';
  }

  /** "5 min restantes" a partir de UserData.PlaybackPositionTicks */
  function formatRemaining(item) {
    const runtime = get(item, 'RunTimeTicks', 0);
    const position = get(item, 'UserData.PlaybackPositionTicks', 0);
    const minutes = Math.max(1, Math.ceil((runtime - position) / TICKS_PER_MINUTE));
    if (minutes >= 60) {
      return formatRuntime(minutes * TICKS_PER_MINUTE) + ' restantes';
    }
    return minutes === 1 ? '1 min restante' : minutes + ' min restantes';
  }

  /** Episode → "T2 E2" */
  function formatEpisode(item) {
    if (!item || isNil(item.IndexNumber)) {
      return '';
    }
    return 'T' + coalesce(item.ParentIndexNumber, 1) + ' E' + item.IndexNumber;
  }

  /**
   * Corta o texto em até max caracteres no fim de uma palavra e põe "…".
   * Remove pontuação/reticências finais antes do "…" (evita "....").
   * → { text, truncated }
   */
  function truncateText(text, max) {
    const s = String(text || '').trim();
    if (s.length <= max) {
      return { text: s, truncated: false };
    }
    let cut = s.slice(0, max + 1);
    const space = cut.lastIndexOf(' ');
    cut = space > max * 0.6 ? cut.slice(0, space) : s.slice(0, max);
    cut = cut.replace(/[\s.,;:!?…\-–—(]+$/, '');
    return { text: cut + '…', truncated: true };
  }

  /** Episode → "3. Título"; sem IndexNumber (Jellyfin às vezes não manda) → só o nome. */
  function formatEpisodeTitle(item) {
    const name = String((item && item.Name) || '').trim();
    if (!item || isNil(item.IndexNumber)) {
      return name;
    }
    return name ? item.IndexNumber + '. ' + name : 'Episódio ' + item.IndexNumber;
  }

  /**
   * Rótulo amigável de temporada. O Jellyfin cria "Temporada Desconhecida"
   * (Season Unknown) para episódios sem temporada identificada.
   * total = quantas temporadas a série tem (decide "Episódios" × "Outros episódios").
   */
  function seasonLabel(season, total) {
    const name = String((season && season.Name) || '').trim();
    if (name && !/desconhecid|unknown/i.test(name)) {
      return name;
    }
    if (season && !isNil(season.IndexNumber) && season.IndexNumber > 0) {
      return 'Temporada ' + season.IndexNumber;
    }
    return (total || 1) > 1 ? 'Outros episódios' : 'Episódios';
  }

  /** Date → "19:38" */
  function formatClock(date) {
    const d = date || new Date();
    return padZero(d.getHours()) + ':' + padZero(d.getMinutes());
  }

  /** Date → "sábado, 29 de novembro" */
  function formatDateLong(date) {
    const d = date instanceof Date ? date : new Date(date);
    return WEEKDAYS[d.getDay()] + ', ' + d.getDate() + ' de ' + MONTHS[d.getMonth()];
  }

  /** Segundos → "12:34" ou "1:02:03" (tempo de vídeo) */
  function formatTimecode(seconds) {
    const total = Math.max(0, Math.floor(seconds || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h > 0 ? h + ':' + padZero(m) + ':' + padZero(s) : m + ':' + padZero(s);
  }

  /** Date → "qui, 04/12" */
  function formatDayShort(date) {
    const d = date instanceof Date ? date : new Date(date);
    return WEEKDAYS[d.getDay()].slice(0, 3) + ', ' + padZero(d.getDate()) + '/' + padZero(d.getMonth() + 1);
  }

  /** Date → "29/11" */
  function formatDateShort(date) {
    const d = date instanceof Date ? date : new Date(date);
    return padZero(d.getDate()) + '/' + padZero(d.getMonth() + 1);
  }

  /* ---------------------------------------------------------------------
     Armazenamento (localStorage com prefixo e try/catch)
     --------------------------------------------------------------------- */

  const storage = {
    get: function (key, fallback) {
      try {
        const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (e) {
        return fallback;
      }
    },
    set: function (key, value) {
      try {
        window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
        return true;
      } catch (e) {
        return false;
      }
    },
    remove: function (key) {
      try {
        window.localStorage.removeItem(STORAGE_PREFIX + key);
      } catch (e) {
        /* ignora */
      }
    }
  };

  /* ---------------------------------------------------------------------
     Controle de fluxo
     --------------------------------------------------------------------- */

  /**
   * Guarda de requisição (substitui AbortController):
   * const t = guard.next(); api().then(r => { if (!guard.isCurrent(t)) return; ... })
   */
  function createRequestGuard() {
    let current = 0;
    return {
      next: function () {
        current += 1;
        return current;
      },
      isCurrent: function (token) {
        return token === current;
      },
      cancel: function () {
        current += 1;
      }
    };
  }

  /** Executa no máximo uma vez por frame (ex.: resize). */
  function rafThrottle(fn) {
    let pending = false;
    let lastArgs = null;
    return function () {
      lastArgs = arguments;
      if (pending) {
        return;
      }
      pending = true;
      window.requestAnimationFrame(function () {
        pending = false;
        fn.apply(null, lastArgs);
      });
    };
  }

  /**
   * Manipulador de rejeição padrão para chamadas de rede: mostra um aviso
   * em vez de deixar a Promise rejeitada sem tratamento.
   * api().then(ok, App.Utils.toastError('Minha Lista'))
   */
  function toastError(prefix) {
    return function (err) {
      const message = err && err.message ? err.message : 'erro inesperado';
      if (window.App.Toast) {
        window.App.Toast.show((prefix ? prefix + ': ' : '') + message);
      }
    };
  }

  function isTizen() {
    return !!(window.tizen && window.tizen.application);
  }

  const YOUTUBE_TV_APP = '111299001912'; // app do YouTube nas TVs Samsung

  /**
   * Trailer do YouTube. O embed não toca dentro do app (Erro 153: file:// e o
   * widget da TV não mandam Referer), então: TV → abre o app do YouTube no vídeo;
   * PC → nova aba (D-84). Precisa do privilégio application.launch no config.xml.
   */
  function openYouTube(url, title) {
    const m = /[?&]v=([\w-]{6,})/.exec(url || '') || /youtu\.be\/([\w-]{6,})/.exec(url || '');
    const videoId = m ? m[1] : '';
    if (isTizen()) {
      try {
        const data = new window.tizen.ApplicationControlData('PAYLOAD', [JSON.stringify({ values: 'v=' + videoId })]);
        const control = new window.tizen.ApplicationControl('http://tizen.org/appcontrol/operation/view', null, null, null, [data]);
        window.tizen.application.launchAppControl(control, YOUTUBE_TV_APP, null, function () {
          window.App.Toast.show('Não foi possível abrir o YouTube');
        });
      } catch (e) {
        window.App.Toast.show('Não foi possível abrir o YouTube');
      }
      return;
    }
    window.open(url, '_blank');
    window.App.Toast.show('Trailer aberto em outra aba: ' + (title || 'YouTube'));
  }

  return {
    openYouTube: openYouTube,
    TICKS_PER_SECOND: TICKS_PER_SECOND,
    TICKS_PER_MINUTE: TICKS_PER_MINUTE,
    isNil: isNil,
    coalesce: coalesce,
    get: get,
    padZero: padZero,
    clamp: clamp,
    clone: clone,
    extend: extend,
    deepClone: deepClone,
    flatten: flatten,
    escape: escape,
    el: el,
    fragment: fragment,
    html: html,
    qs: qs,
    qsa: qsa,
    empty: empty,
    setTransform: setTransform,
    setImage: setImage,
    restartAnimation: restartAnimation,
    ticksToMinutes: ticksToMinutes,
    formatRuntime: formatRuntime,
    formatRemaining: formatRemaining,
    formatEpisode: formatEpisode,
    formatEpisodeTitle: formatEpisodeTitle,
    truncateText: truncateText,
    seasonLabel: seasonLabel,
    formatClock: formatClock,
    formatDateLong: formatDateLong,
    formatDateShort: formatDateShort,
    formatDayShort: formatDayShort,
    formatTimecode: formatTimecode,
    storage: storage,
    createRequestGuard: createRequestGuard,
    rafThrottle: rafThrottle,
    toastError: toastError,
    isTizen: isTizen
  };
})();

/* --------------------------------------------------------------------------
   App.Events — pub/sub mínimo
   Eventos: theme:change, focus:change, route:change, profile:change,
            sidebar:open, sidebar:close, app:exit
   -------------------------------------------------------------------------- */
window.App.Events = (function () {
  'use strict';

  const listeners = {};

  function off(name, fn) {
    const list = listeners[name];
    if (!list) {
      return;
    }
    const index = list.indexOf(fn);
    if (index >= 0) {
      list.splice(index, 1);
    }
  }

  /** Retorna função para cancelar a inscrição. */
  function on(name, fn) {
    if (!listeners[name]) {
      listeners[name] = [];
    }
    listeners[name].push(fn);
    return function () {
      off(name, fn);
    };
  }

  function once(name, fn) {
    const unsubscribe = on(name, function (payload) {
      unsubscribe();
      fn(payload);
    });
    return unsubscribe;
  }

  function emit(name, payload) {
    const list = listeners[name];
    if (!list || !list.length) {
      return;
    }
    list.slice().forEach(function (fn) {
      try {
        fn(payload);
      } catch (e) {
        console.error('[Events] erro em "' + name + '"', e);
      }
    });
  }

  return {
    on: on,
    off: off,
    once: once,
    emit: emit
  };
})();
