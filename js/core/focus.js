/* ==========================================================================
   focus.js — FocusManager (navegação espacial por camadas e zonas)

   Camada (layer): contexto isolado de foco. Pilha: screen → sidebar → peek.
                   Só a camada do topo recebe input.
   Zona (zone):    grupo ordenado de elementos .focusable:
     {
       id: 'actions',
       orientation: 'horizontal' | 'vertical' | 'grid',
       columns: 2,                    // apenas grid
       items: function () { return NodeList|Array },  // ou array, ou usa el
       el: HTMLElement,               // alternativa: busca .focusable dentro dele
       wrap: false,                   // circular (horizontal/vertical)
       enter: 'memory' | 'nearest' | 'first',
       nav: { up: 'zoneId' | null | function (zone, dir) {} , down, left, right },
       onFocus(el, index, zone), onBlur(el, index, zone), onSelect(el, index, zone)
     }
   Opções da camada: { initialZone, initialIndex, onEdge(dir, zone, index),
                       onBack(), onAction(action),
                       intercept(action) → true consome ANTES da navegação }

   Regras: ao sair pela borda de uma zona, vai para a zona vizinha (ordem do
   array: zonas horizontais empilham na vertical; zonas verticais lado a lado);
   sem vizinha → onEdge da camada. Cada zona lembra o último índice focado.
   ========================================================================== */
window.App = window.App || {};

window.App.Focus = (function () {
  'use strict';

  const FOCUS_CLASS = 'is-focused';
  const DISABLED_CLASS = 'is-disabled';
  const DIRECTIONS = { UP: 'up', DOWN: 'down', LEFT: 'left', RIGHT: 'right' };
  const ZONE_DEFAULTS = {
    orientation: 'horizontal',
    columns: 1,
    wrap: false,
    enter: 'memory',
    items: null,
    el: null,
    onFocus: null,
    onBlur: null,
    onSelect: null
  };

  let layers = [];
  let currentEl = null;

  /* ---------------------------------------------------------------------
     Utilidades internas
     --------------------------------------------------------------------- */

  function top() {
    return layers.length ? layers[layers.length - 1] : null;
  }

  /** Completa a zona com padrões SEM trocar a referência (a tela mantém o objeto). */
  function normalizeZone(zone) {
    Object.keys(ZONE_DEFAULTS).forEach(function (key) {
      if (zone[key] === undefined) {
        zone[key] = ZONE_DEFAULTS[key];
      }
    });
    if (typeof zone.memory !== 'number') {
      zone.memory = -1;
    }
    if (!zone.nav) {
      zone.nav = {};
    }
    return zone;
  }

  function getItems(zone) {
    let list = typeof zone.items === 'function' ? zone.items() : zone.items;
    if (!list && zone.el) {
      list = zone.el.querySelectorAll('.focusable');
    }
    return list ? Array.prototype.slice.call(list) : [];
  }

  function isFocusable(el) {
    return !!el && !el.classList.contains(DISABLED_CLASS);
  }

  function zoneIndexById(layer, id) {
    for (let i = 0; i < layer.zones.length; i++) {
      if (layer.zones[i].id === id) {
        return i;
      }
    }
    return -1;
  }

  function nearestEnabled(items, index) {
    for (let d = 1; d < items.length; d++) {
      if (index - d >= 0 && isFocusable(items[index - d])) {
        return index - d;
      }
      if (index + d < items.length && isFocusable(items[index + d])) {
        return index + d;
      }
    }
    return -1;
  }

  function describe(layer) {
    if (!layer || layer.zoneIndex < 0 || !layer.zones[layer.zoneIndex]) {
      return null;
    }
    return {
      layer: layer.name,
      zoneId: layer.zones[layer.zoneIndex].id,
      index: layer.itemIndex
    };
  }

  function notify(layer) {
    if (!window.App.Events) {
      return;
    }
    const info = describe(layer) || {};
    info.el = currentEl;
    window.App.Events.emit('focus:change', info);
  }

  /** Remove o foco visual atual; opcionalmente dispara onBlur da zona atual. */
  function clearCurrent(callBlur) {
    if (!currentEl) {
      return;
    }
    const el = currentEl;
    currentEl = null;
    el.classList.remove(FOCUS_CLASS);
    if (callBlur) {
      const layer = top();
      const zone = layer && layer.zones[layer.zoneIndex];
      if (zone && zone.onBlur) {
        zone.onBlur(el, layer.itemIndex, zone);
      }
    }
  }

  /* ---------------------------------------------------------------------
     Aplicação do foco
     --------------------------------------------------------------------- */

  function applyFocus(layer, zoneIdx, itemIdx) {
    const zone = layer.zones[zoneIdx];
    if (!zone) {
      return false;
    }
    const items = getItems(zone);
    if (!items.length) {
      return false;
    }

    let index = Math.max(0, Math.min(items.length - 1, itemIdx || 0));
    if (!isFocusable(items[index])) {
      index = nearestEnabled(items, index);
      if (index < 0) {
        return false;
      }
    }

    const el = items[index];
    if (el === currentEl && layer.zoneIndex === zoneIdx && layer.itemIndex === index) {
      el.classList.add(FOCUS_CLASS);
      return true;
    }

    clearCurrent(true);

    layer.zoneIndex = zoneIdx;
    layer.itemIndex = index;
    zone.memory = index;
    currentEl = el;
    el.classList.add(FOCUS_CLASS);

    if (zone.onFocus) {
      zone.onFocus(el, index, zone);
    }
    notify(layer);
    return true;
  }

  function focusInitial(layer) {
    if (!layer.zones.length) {
      return false;
    }
    const opts = layer.options;
    let zoneIdx = opts.initialZone ? zoneIndexById(layer, opts.initialZone) : 0;
    if (zoneIdx < 0) {
      zoneIdx = 0;
    }
    const firstZone = layer.zones[zoneIdx];
    const firstIndex = typeof opts.initialIndex === 'number'
      ? opts.initialIndex
      : Math.max(0, firstZone.memory);

    if (applyFocus(layer, zoneIdx, firstIndex)) {
      return true;
    }
    for (let i = 0; i < layer.zones.length; i++) {
      if (i !== zoneIdx && applyFocus(layer, i, Math.max(0, layer.zones[i].memory))) {
        return true;
      }
    }
    return false;
  }

  /* ---------------------------------------------------------------------
     Movimento
     --------------------------------------------------------------------- */

  /** Próximo índice dentro da zona, ou -1 se a direção sai da zona. */
  function stepIndex(zone, items, index, dir) {
    const len = items.length;
    let delta = 0;

    if (zone.orientation === 'grid') {
      const cols = Math.max(1, zone.columns);
      if (dir === 'left') {
        if (index % cols === 0) {
          return -1;
        }
        delta = -1;
      } else if (dir === 'right') {
        if (index % cols === cols - 1 || index + 1 >= len) {
          return -1;
        }
        delta = 1;
      } else if (dir === 'up') {
        delta = -cols;
      } else {
        if (index + cols >= len) {
          // Última linha incompleta: desce para o último item, se houver linha abaixo
          const lastRow = Math.floor((len - 1) / cols);
          if (Math.floor(index / cols) < lastRow && isFocusable(items[len - 1])) {
            return len - 1;
          }
          return -1;
        }
        delta = cols;
      }
    } else {
      const prev = zone.orientation === 'vertical' ? 'up' : 'left';
      const next = zone.orientation === 'vertical' ? 'down' : 'right';
      if (dir === prev) {
        delta = -1;
      } else if (dir === next) {
        delta = 1;
      } else {
        return -1;
      }
    }

    let candidate = index + delta;
    for (let guard = 0; guard <= len; guard++) {
      if (candidate < 0 || candidate >= len) {
        if (zone.wrap && zone.orientation !== 'grid') {
          candidate = candidate < 0 ? len - 1 : 0;
        } else {
          return -1;
        }
      }
      if (candidate === index) {
        return -1;
      }
      if (isFocusable(items[candidate])) {
        return candidate;
      }
      candidate += delta;
    }
    return -1;
  }

  /** Passo padrão entre zonas (-1 anterior, +1 próxima, 0 nenhuma). */
  function defaultZoneStep(zone, dir) {
    if (zone.orientation === 'vertical') {
      if (dir === 'left') {
        return -1;
      }
      return dir === 'right' ? 1 : 0;
    }
    if (dir === 'up') {
      return -1;
    }
    return dir === 'down' ? 1 : 0;
  }

  /** Índice do item mais próximo (centro a centro) do elemento focado atual. */
  function nearestToCurrent(items) {
    if (!currentEl) {
      return 0;
    }
    const ref = currentEl.getBoundingClientRect();
    const cx = ref.left + ref.width / 2;
    const cy = ref.top + ref.height / 2;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < items.length; i++) {
      if (!isFocusable(items[i])) {
        continue;
      }
      const r = items[i].getBoundingClientRect();
      const dx = r.left + r.width / 2 - cx;
      const dy = r.top + r.height / 2 - cy;
      const dist = dx * dx + dy * dy;
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    return best;
  }

  function enterZone(layer, zoneIdx) {
    const zone = layer.zones[zoneIdx];
    const items = getItems(zone);
    if (!items.length) {
      return false;
    }
    let target;
    if (zone.enter === 'first') {
      target = 0;
    } else if (zone.enter === 'memory' && zone.memory >= 0) {
      target = Math.min(zone.memory, items.length - 1);
    } else {
      target = nearestToCurrent(items);
    }
    return applyFocus(layer, zoneIdx, target);
  }

  function edge(layer, zone, dir) {
    if (layer.options.onEdge) {
      layer.options.onEdge(dir.toUpperCase(), zone, layer.itemIndex);
    }
    return true;
  }

  function leaveZone(layer, zone, dir) {
    const explicit = zone.nav[dir];

    if (explicit === null) {
      return edge(layer, zone, dir);
    }
    if (typeof explicit === 'function') {
      const result = explicit(zone, dir);
      if (result === true) {
        return true;
      }
      if (typeof result === 'string') {
        const idx = zoneIndexById(layer, result);
        if (idx >= 0 && enterZone(layer, idx)) {
          return true;
        }
      }
      return edge(layer, zone, dir);
    }
    if (typeof explicit === 'string') {
      const idx = zoneIndexById(layer, explicit);
      if (idx >= 0 && enterZone(layer, idx)) {
        return true;
      }
      return edge(layer, zone, dir);
    }

    const step = defaultZoneStep(zone, dir);
    if (step === 0) {
      return edge(layer, zone, dir);
    }
    for (let idx = layer.zoneIndex + step; idx >= 0 && idx < layer.zones.length; idx += step) {
      if (enterZone(layer, idx)) {
        return true;
      }
    }
    return edge(layer, zone, dir);
  }

  function move(layer, dir) {
    if (layer.zoneIndex < 0) {
      return focusInitial(layer);
    }
    const zone = layer.zones[layer.zoneIndex];
    const items = getItems(zone);
    if (!items.length) {
      return leaveZone(layer, zone, dir);
    }
    const target = stepIndex(zone, items, Math.min(layer.itemIndex, items.length - 1), dir);
    if (target >= 0) {
      return applyFocus(layer, layer.zoneIndex, target);
    }
    return leaveZone(layer, zone, dir);
  }

  /* ---------------------------------------------------------------------
     API pública
     --------------------------------------------------------------------- */

  function init() {
    reset();
  }

  /** Empilha uma camada (o foco da camada abaixo é preservado, sem onBlur). */
  function pushLayer(name, zones, options) {
    clearCurrent(false);
    const layer = {
      name: name,
      zones: (zones || []).map(normalizeZone),
      zoneIndex: -1,
      itemIndex: -1,
      options: options || {}
    };
    layers.push(layer);
    focusInitial(layer);
    return layer;
  }

  /** Remove a camada do topo e restaura o foco da camada abaixo. */
  function popLayer(name) {
    const layer = top();
    if (!layer || (name && layer.name !== name)) {
      return false;
    }
    clearCurrent(true);
    layers.pop();
    const below = top();
    if (below) {
      if (below.zoneIndex < 0 || !applyFocus(below, below.zoneIndex, below.itemIndex)) {
        focusInitial(below);
      }
    }
    return true;
  }

  /** Substitui as zonas da camada do topo (após re-render), mantendo o foco quando possível. */
  function setZones(zones, options) {
    const layer = top();
    if (!layer) {
      return;
    }
    const opts = options || {};
    const prev = describe(layer);
    const oldById = {};
    layer.zones.forEach(function (z) {
      oldById[z.id] = z;
    });

    layer.zones = (zones || []).map(normalizeZone);
    layer.zones.forEach(function (z) {
      if (z.memory < 0 && oldById[z.id]) {
        z.memory = oldById[z.id].memory;
      }
    });

    if (currentEl) {
      currentEl.classList.remove(FOCUS_CLASS);
      currentEl = null;
    }
    layer.zoneIndex = -1;

    if (opts.focus === false) {
      return;
    }
    const idx = prev ? zoneIndexById(layer, prev.zoneId) : -1;
    if (idx >= 0 && applyFocus(layer, idx, prev.index)) {
      return;
    }
    focusInitial(layer);
  }

  /** Foco programático na camada do topo. */
  function focus(zoneId, index) {
    const layer = top();
    if (!layer) {
      return false;
    }
    const idx = zoneIndexById(layer, zoneId);
    return idx >= 0 ? applyFocus(layer, idx, index || 0) : false;
  }

  /** Foca um elemento específico, descobrindo zona e índice. */
  function focusElement(el) {
    const layer = top();
    if (!layer || !el) {
      return false;
    }
    for (let z = 0; z < layer.zones.length; z++) {
      const index = getItems(layer.zones[z]).indexOf(el);
      if (index >= 0) {
        return applyFocus(layer, z, index);
      }
    }
    return false;
  }

  /** Processa uma ação. Retorna true se consumiu. */
  function handle(action) {
    const layer = top();
    if (!layer) {
      return false;
    }

    // Gancho opcional: a camada vê a ação antes da navegação (ex.: Player com controles ocultos)
    if (layer.options.intercept && layer.options.intercept(action) === true) {
      return true;
    }

    const dir = DIRECTIONS[action];
    if (dir) {
      move(layer, dir);
      return true;
    }

    if (action === 'SELECT') {
      const zone = layer.zones[layer.zoneIndex];
      if (zone && currentEl && zone.onSelect) {
        zone.onSelect(currentEl, layer.itemIndex, zone);
        return true;
      }
      return false;
    }

    if (action === 'BACK') {
      return layer.options.onBack ? layer.options.onBack() === true : false;
    }

    return layer.options.onAction ? layer.options.onAction(action) === true : false;
  }

  /** Reaplica a classe de foco (ex.: após re-render parcial do mesmo elemento). */
  function refresh() {
    const layer = top();
    if (!layer) {
      return;
    }
    if (currentEl && !document.body.contains(currentEl)) {
      currentEl = null;
    }
    if (layer.zoneIndex < 0 || !applyFocus(layer, layer.zoneIndex, layer.itemIndex)) {
      focusInitial(layer);
    }
  }

  function current() {
    const layer = top();
    const info = describe(layer) || { layer: layer ? layer.name : null, zoneId: null, index: -1 };
    info.el = currentEl;
    return info;
  }

  function hasLayer(name) {
    return layers.some(function (layer) {
      return layer.name === name;
    });
  }

  /** Snapshot para o Router (telas empilhadas). */
  function saveState() {
    return {
      layers: layers.slice(),
      base: describe(layers[0])
    };
  }

  function restoreState(state) {
    reset();
    if (!state || !state.layers) {
      return;
    }
    layers = state.layers.slice();
    const layer = top();
    if (layer && (layer.zoneIndex < 0 || !applyFocus(layer, layer.zoneIndex, layer.itemIndex))) {
      focusInitial(layer);
    }
  }

  function reset() {
    if (currentEl) {
      currentEl.classList.remove(FOCUS_CLASS);
    }
    currentEl = null;
    layers = [];
  }

  return {
    init: init,
    pushLayer: pushLayer,
    popLayer: popLayer,
    setZones: setZones,
    focus: focus,
    focusElement: focusElement,
    handle: handle,
    refresh: refresh,
    current: current,
    hasLayer: hasLayer,
    saveState: saveState,
    restoreState: restoreState,
    reset: reset
  };
})();
