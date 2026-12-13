/* ==========================================================================
   router.js — Roteador de telas por pilha (sem URL/hash)

   Registro: App.Router.register('home', App.HomeScreen)
     - Objeto com { create() } → uma instância nova por entrada na pilha
       (permite a mesma tela duas vezes, ex.: Detalhes → Relacionado → Detalhes).
     - Objeto simples → usado como singleton.

   Contrato da tela:
     mount(container, params, context)   context.restore = { zoneId, index } | null
     unmount()
     onAction(action) → bool             (opcional)
     onBack() → bool                     (opcional; true = tratou)
     onResume(params)                    (opcional; voltou ao topo)
     onPause()                           (opcional; ficou estacionada)
     keepAlive: true                     (opcional; mantém DOM ao empilhar outra)
   ========================================================================== */
window.App = window.App || {};

window.App.Router = (function () {
  'use strict';

  const TRANSITION_MS = 220; // = --dur-base

  const registry = {};
  const stack = [];
  let root = null;
  let unlockTimer = null;

  function init(container) {
    root = container || document.getElementById('screen-root');
  }

  function register(name, definition) {
    registry[name] = definition;
  }

  function instantiate(definition) {
    return typeof definition.create === 'function' ? definition.create() : definition;
  }

  function topEntry() {
    return stack.length ? stack[stack.length - 1] : null;
  }

  /** Bloqueia o input durante o fade para evitar ações em tela meio montada. */
  function lockInput() {
    if (!window.App.Input) {
      return;
    }
    window.App.Input.setEnabled(false);
    clearTimeout(unlockTimer);
    unlockTimer = setTimeout(function () {
      window.App.Input.setEnabled(true);
    }, TRANSITION_MS);
  }

  function show(entry) {
    const container = entry.container;
    container.classList.remove('is-parked');
    void container.offsetWidth; // garante que o fade parta de opacity 0
    container.classList.add('is-active');
    lockInput();
  }

  function mountEntry(entry) {
    const container = document.createElement('div');
    container.className = 'screen screen--' + entry.name;
    container.setAttribute('data-screen', entry.name);
    root.appendChild(container);
    entry.container = container;

    window.App.Focus.reset();
    entry.screen.mount(container, entry.params, {
      restore: entry.focusState ? entry.focusState.base : null
    });
    entry.mounted = true;
    show(entry);
  }

  function destroyEntry(entry) {
    if (entry.mounted && typeof entry.screen.unmount === 'function') {
      try {
        entry.screen.unmount();
      } catch (e) {
        console.error('[Router] erro ao desmontar "' + entry.name + '"', e);
      }
    }
    if (entry.container && entry.container.parentNode) {
      entry.container.parentNode.removeChild(entry.container);
    }
    entry.container = null;
    entry.mounted = false;
    entry.parked = false;
  }

  /** Tira a tela do topo de cena: estaciona (keepAlive) ou desmonta. */
  function park(entry) {
    entry.focusState = window.App.Focus.saveState();
    if (entry.screen.keepAlive) {
      entry.container.classList.remove('is-active');
      entry.container.classList.add('is-parked');
      entry.parked = true;
      if (typeof entry.screen.onPause === 'function') {
        entry.screen.onPause();
      }
    } else {
      destroyEntry(entry);
    }
  }

  function emitChange(type) {
    const entry = topEntry();
    window.App.Events.emit('route:change', {
      type: type,
      name: entry ? entry.name : null,
      params: entry ? entry.params : null,
      depth: stack.length
    });
  }

  function createEntry(name, params) {
    return {
      name: name,
      params: params || {},
      screen: instantiate(registry[name]),
      container: null,
      focusState: null,
      mounted: false,
      parked: false
    };
  }

  function ensureRoute(name) {
    if (!registry[name]) {
      console.warn('[Router] rota desconhecida: ' + name);
      return false;
    }
    return true;
  }

  /** Empilha uma nova tela. */
  function go(name, params) {
    if (!ensureRoute(name)) {
      return false;
    }
    const current = topEntry();
    if (current) {
      park(current);
    }
    const entry = createEntry(name, params);
    stack.push(entry);
    mountEntry(entry);
    emitChange('go');
    return true;
  }

  /** Troca a tela do topo sem crescer a pilha (seções principais da Sidebar). */
  function replace(name, params) {
    if (!ensureRoute(name)) {
      return false;
    }
    const current = stack.pop();
    if (current) {
      destroyEntry(current);
    }
    const entry = createEntry(name, params);
    stack.push(entry);
    mountEntry(entry);
    emitChange('replace');
    return true;
  }

  /** Limpa toda a pilha e abre a tela (ex.: trocar de perfil). */
  function reset(name, params) {
    if (!ensureRoute(name)) {
      return false;
    }
    while (stack.length) {
      destroyEntry(stack.pop());
    }
    window.App.Focus.reset();
    const entry = createEntry(name, params);
    stack.push(entry);
    mountEntry(entry);
    emitChange('reset');
    return true;
  }

  /** Volta uma tela. Na raiz, sai do app (TV). Retorna false se estava na raiz. */
  function back() {
    if (stack.length <= 1) {
      exitApp();
      return false;
    }
    destroyEntry(stack.pop());
    const prev = topEntry();

    if (prev.parked) {
      prev.parked = false;
      // Mostra ANTES de restaurar o foco: oculta, a tela mede posições 0 e a
      // rolagem do onFocus (ex.: Relacionados nos Detalhes) voltaria ao topo (D-89)
      show(prev);
      window.App.Focus.restoreState(prev.focusState);
    } else {
      mountEntry(prev);
      const base = prev.focusState ? prev.focusState.base : null;
      if (base) {
        window.App.Focus.focus(base.zoneId, base.index);
      }
    }

    if (typeof prev.screen.onResume === 'function') {
      prev.screen.onResume(prev.params);
    }
    emitChange('back');
    return true;
  }

  function exitApp() {
    window.App.Events.emit('app:exit', {});
    if (window.tizen && window.tizen.application) {
      try {
        window.tizen.application.getCurrentApplication().exit();
      } catch (e) {
        console.error('[Router] falha ao sair do app', e);
      }
    }
  }

  function current() {
    const entry = topEntry();
    return entry ? { name: entry.name, params: entry.params } : null;
  }

  function currentScreen() {
    const entry = topEntry();
    return entry ? entry.screen : null;
  }

  function depth() {
    return stack.length;
  }

  function has(name) {
    return Object.prototype.hasOwnProperty.call(registry, name);
  }

  return {
    init: init,
    register: register,
    has: has,
    go: go,
    replace: replace,
    reset: reset,
    back: back,
    exitApp: exitApp,
    current: current,
    currentScreen: currentScreen,
    depth: depth
  };
})();
