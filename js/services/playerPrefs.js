/* ==========================================================================
   playerPrefs.js — Preferências do Player neste aparelho (App.PlayerPrefs) — 8C

   Ficam em localStorage (prefixo app.):
     app.player.maxBitrate  0 = automática; senão o teto em bits/s (vale no HLS da TV)
     app.player.skipIntro   abertura e resumo:  'button' | 'auto' | 'off'
     app.player.skipOutro   créditos e prévia:  'button' | 'auto' | 'off'
   Idiomas de áudio/legenda NÃO ficam aqui: o Jellyfin já escolhe as faixas
   padrão pelas preferências da conta (PlaybackInfo) — D-124.

   App.PlayerPrefs.get(key) · label(key) · set(key, value) · cycle(key, dir) · options(key)
   App.PlayerPrefs.skipMode(segmentType) → 'button' | 'auto' | 'off'
   ========================================================================== */
window.App = window.App || {};

window.App.PlayerPrefs = (function () {
  'use strict';

  const SKIP = [
    { value: 'button', label: 'Mostrar botão' },
    { value: 'auto', label: 'Pular sozinho' },
    { value: 'off', label: 'Não mostrar' }
  ];

  const DEFS = {
    maxBitrate: {
      storage: 'player.maxBitrate',
      fallback: 0,
      options: [
        { value: 0, label: 'Automática' },
        { value: 40000000, label: '40 Mbps · 4K' },
        { value: 20000000, label: '20 Mbps · 1080p' },
        { value: 10000000, label: '10 Mbps · 1080p' },
        { value: 6000000, label: '6 Mbps · 720p' },
        { value: 3000000, label: '3 Mbps · 480p' }
      ]
    },
    skipIntro: { storage: 'player.skipIntro', fallback: 'button', options: SKIP },
    skipOutro: { storage: 'player.skipOutro', fallback: 'button', options: SKIP }
  };

  // Tipo de segmento do Jellyfin → preferência
  const SEGMENT_PREF = { Intro: 'skipIntro', Recap: 'skipIntro', Outro: 'skipOutro', Preview: 'skipOutro' };

  function U() { return window.App.Utils; }

  function options(key) {
    return DEFS[key].options;
  }

  function get(key) {
    const def = DEFS[key];
    const value = U().storage.get(def.storage, def.fallback);
    // Valor desconhecido (versão antiga/edição manual) volta ao padrão
    return def.options.some(function (o) { return o.value === value; }) ? value : def.fallback;
  }

  function label(key) {
    const value = get(key);
    return options(key).filter(function (o) { return o.value === value; })[0].label;
  }

  /** Grava um valor válido (o Player usa para a Qualidade escolhida no painel). */
  function set(key, value) {
    if (!options(key).some(function (o) { return o.value === value; })) {
      return get(key);
    }
    U().storage.set(DEFS[key].storage, value);
    if (window.App.Events) {
      window.App.Events.emit('player-prefs:change', { key: key, value: value });
    }
    return value;
  }

  /** Próxima (dir 1) ou anterior (dir -1) opção, dando a volta; devolve o novo valor. */
  function cycle(key, dir) {
    const list = options(key);
    const index = list.findIndex(function (o) { return o.value === get(key); });
    return set(key, list[(index + (dir < 0 ? -1 : 1) + list.length) % list.length].value);
  }

  /** Comercial e tipos desconhecidos: sempre botão. */
  function skipMode(segmentType) {
    const key = SEGMENT_PREF[segmentType];
    return key ? get(key) : 'button';
  }

  return {
    get: get,
    label: label,
    set: set,
    cycle: cycle,
    options: options,
    skipMode: skipMode
  };
})();
