/* ==========================================================================
   input.js — InputManager
   Traduz teclado (PC) e controle Samsung (Tizen) em ações padronizadas.
   Usa keyCode (teclas da TV não têm KeyboardEvent.key confiável).
   ========================================================================== */
window.App = window.App || {};

window.App.Input = (function () {
  'use strict';

  const ACTIONS = {
    UP: 'UP',
    DOWN: 'DOWN',
    LEFT: 'LEFT',
    RIGHT: 'RIGHT',
    SELECT: 'SELECT',
    BACK: 'BACK',
    PLAY_PAUSE: 'PLAY_PAUSE',
    PLAY: 'PLAY',
    PAUSE: 'PAUSE',
    STOP: 'STOP',
    FF: 'FF',
    RW: 'RW',
    RED: 'RED',
    GREEN: 'GREEN',
    YELLOW: 'YELLOW',
    BLUE: 'BLUE'
  };

  // keyCode → ação
  const KEYMAP = {
    // Direcionais: setas (PC e TV) + WASD
    38: ACTIONS.UP, 87: ACTIONS.UP,
    40: ACTIONS.DOWN, 83: ACTIONS.DOWN,
    37: ACTIONS.LEFT, 65: ACTIONS.LEFT,
    39: ACTIONS.RIGHT, 68: ACTIONS.RIGHT,
    // Confirmar: Enter/OK + Espaço
    13: ACTIONS.SELECT, 32: ACTIONS.SELECT,
    // Voltar: Backspace, Escape, Return da Samsung
    8: ACTIONS.BACK, 27: ACTIONS.BACK, 10009: ACTIONS.BACK,
    // Mídia: P (PC), tecla de mídia do PC, Play/Pause da Samsung
    80: ACTIONS.PLAY_PAUSE, 179: ACTIONS.PLAY_PAUSE, 10252: ACTIONS.PLAY_PAUSE,
    415: ACTIONS.PLAY,
    19: ACTIONS.PAUSE,
    413: ACTIONS.STOP,
    417: ACTIONS.FF,
    412: ACTIONS.RW,
    // Teclas coloridas (TV) / F1–F4 (PC)
    403: ACTIONS.RED, 112: ACTIONS.RED,
    404: ACTIONS.GREEN, 113: ACTIONS.GREEN,
    405: ACTIONS.YELLOW, 114: ACTIONS.YELLOW,
    406: ACTIONS.BLUE, 115: ACTIONS.BLUE
  };

  // Nomes amigáveis para depuração
  const KEY_NAMES = {
    8: 'Backspace', 13: 'Enter', 19: 'Pause (TV)', 27: 'Escape', 32: 'Espaço',
    37: 'Seta ←', 38: 'Seta ↑', 39: 'Seta →', 40: 'Seta ↓',
    65: 'A', 68: 'D', 80: 'P', 83: 'S', 87: 'W',
    112: 'F1', 113: 'F2', 114: 'F3', 115: 'F4', 179: 'Mídia Play/Pause',
    403: 'Vermelho (TV)', 404: 'Verde (TV)', 405: 'Amarelo (TV)', 406: 'Azul (TV)',
    412: 'Rewind (TV)', 413: 'Stop (TV)', 415: 'Play (TV)', 417: 'Fast Forward (TV)',
    10009: 'Return (TV)', 10252: 'Play/Pause (TV)'
  };

  // Teclas que não devem virar ação enquanto o usuário digita num campo de texto
  const TEXT_KEYS = { 8: true, 32: true, 65: true, 68: true, 80: true, 83: true, 87: true };

  const DIRECTIONAL = { UP: true, DOWN: true, LEFT: true, RIGHT: true };

  // Teclas Tizen que precisam de registro explícito
  const TIZEN_KEYS = [
    'MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop',
    'MediaFastForward', 'MediaRewind',
    'ColorF0Red', 'ColorF1Green', 'ColorF2Yellow', 'ColorF3Blue'
  ];

  // Teclado virtual (IME) do Tizen: "Concluído" e "Cancelar"
  const IME_DONE = 65376;
  const IME_CANCEL = 65385;

  // Limite de repetição ao segurar uma direção (~11 ações/s)
  const REPEAT_INTERVAL = 90;

  let initialized = false;
  let enabled = true;
  let dispatcher = null;
  let observers = [];
  let lastDirectionalAt = 0;

  function registerTizenKeys() {
    if (!(window.tizen && window.tizen.tvinputdevice)) {
      return;
    }
    TIZEN_KEYS.forEach(function (key) {
      try {
        window.tizen.tvinputdevice.registerKey(key);
      } catch (e) {
        /* tecla indisponível neste modelo */
      }
    });
  }

  function isTyping() {
    const active = document.activeElement;
    if (!active) {
      return false;
    }
    const tag = active.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || active.isContentEditable === true;
  }

  function keyName(event, code) {
    if (KEY_NAMES[code]) {
      return KEY_NAMES[code];
    }
    if (event.key && event.key !== 'Unidentified') {
      return event.key;
    }
    return 'keyCode ' + code;
  }

  function onKeyDown(event) {
    const code = event.keyCode || event.which;

    // Digitando num campo (teclado virtual da TV ou teclado do PC)
    if (isTyping()) {
      // Concluir/cancelar: sai do campo sem disparar ação (a tela trata o "blur")
      if (code === 13 || code === IME_DONE || code === IME_CANCEL || code === 27 || code === 10009) {
        event.preventDefault();
        const field = document.activeElement;
        field.blur();
        if (window.App.Events) {
          const committed = code === 13 || code === IME_DONE;
          window.App.Events.emit(committed ? 'input:commit' : 'input:cancel', { field: field });
        }
        return;
      }
      // ←/→ movem o cursor; ↑/↓ saem do campo e seguem como navegação
      if (code === 37 || code === 39) {
        return;
      }
      if (code === 38 || code === 40) {
        document.activeElement.blur();
      } else if (TEXT_KEYS[code] || !KEYMAP[code]) {
        return;
      }
    }

    const action = KEYMAP[code];
    if (!action) {
      return;
    }

    // Impede rolagem nativa, voltar página (Backspace) e ajuda (F1)
    event.preventDefault();

    if (!enabled) {
      return;
    }

    const now = Date.now();
    if (DIRECTIONAL[action]) {
      if (now - lastDirectionalAt < REPEAT_INTERVAL) {
        return;
      }
      lastDirectionalAt = now;
    } else if (event.repeat) {
      // SELECT/BACK segurados não disparam várias vezes
      return;
    }

    const info = {
      action: action,
      keyCode: code,
      keyName: keyName(event, code),
      repeat: !!event.repeat,
      source: window.tizen ? 'tv' : 'keyboard',
      time: now
    };

    observers.slice().forEach(function (fn) {
      try {
        fn(info);
      } catch (e) {
        console.error('[Input] erro em observer', e);
      }
    });

    if (dispatcher) {
      dispatcher(action, info);
    }
  }

  function init() {
    if (initialized) {
      return;
    }
    initialized = true;
    registerTizenKeys();
    document.addEventListener('keydown', onKeyDown, true);
  }

  /** Despachante central único (instalado por app.js). */
  function onAction(fn) {
    dispatcher = fn;
  }

  /** Observadores passivos (ex.: HUD de depuração). Retorna função para remover. */
  function addObserver(fn) {
    observers.push(fn);
    return function () {
      observers = observers.filter(function (item) {
        return item !== fn;
      });
    };
  }

  /** Bloqueia/libera a entrada (ex.: durante transições de rota). */
  function setEnabled(value) {
    enabled = !!value;
  }

  function isEnabled() {
    return enabled;
  }

  return {
    ACTIONS: ACTIONS,
    init: init,
    onAction: onAction,
    addObserver: addObserver,
    setEnabled: setEnabled,
    isEnabled: isEnabled
  };
})();
