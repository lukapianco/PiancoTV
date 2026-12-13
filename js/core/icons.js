/* ==========================================================================
   icons.js — Biblioteca de ícones SVG inline (viewBox 24x24, currentColor)
   Uso: App.Icons.get('play', { size: 28, className: 'x' }) → string SVG
        App.Icons.logo({ size: 'sm'|'md'|'lg' }) → logo TV Piancó (símbolo + nome)
        App.Icons.logoMark({ size: 48 })          → só o símbolo
   ========================================================================== */
window.App = window.App || {};

window.App.Icons = (function () {
  'use strict';

  const DEFAULT_SIZE = 28;

  /** Engrenagem gerada por geometria (8 dentes) — evita path gigante manual. */
  function buildGearPath() {
    const cx = 12;
    const cy = 12;
    const outer = 10;
    const inner = 7.6;
    const teeth = 8;
    const step = (Math.PI * 2) / teeth;
    const points = [];

    function point(radius, angle) {
      return (cx + radius * Math.cos(angle)).toFixed(2) + ' ' + (cy + radius * Math.sin(angle)).toFixed(2);
    }

    for (let i = 0; i < teeth; i++) {
      const a = i * step - Math.PI / 2;
      points.push(point(inner, a - step * 0.3));
      points.push(point(outer, a - step * 0.16));
      points.push(point(outer, a + step * 0.16));
      points.push(point(inner, a + step * 0.3));
    }
    return 'M' + points.join(' L') + ' Z';
  }

  // type: 'stroke' (contorno 2px) ou 'fill' (preenchido)
  const ICONS = {
    home: {
      type: 'stroke',
      body: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>'
    },
    search: {
      type: 'stroke',
      body: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'
    },
    film: {
      type: 'stroke',
      body: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>'
    },
    tv: {
      type: 'stroke',
      body: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="m8 2 4 4 4-4"/>'
    },
    anime: {
      type: 'stroke',
      body: '<path d="M12 3l2.4 5.6 6.1.6-4.6 4 1.4 6-5.3-3.2-5.3 3.2 1.4-6-4.6-4 6.1-.6z"/>'
    },
    calendar: {
      type: 'stroke',
      body: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'
    },
    list: {
      type: 'stroke',
      body: '<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z"/>'
    },
    settings: {
      type: 'stroke',
      body: '<path d="' + buildGearPath() + '"/><circle cx="12" cy="12" r="3.2"/>'
    },
    play: {
      type: 'fill',
      body: '<path d="M7 4.6v14.8a1 1 0 0 0 1.5.86l12.3-7.4a1 1 0 0 0 0-1.72L8.5 3.74A1 1 0 0 0 7 4.6z"/>'
    },
    pause: {
      type: 'fill',
      body: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>'
    },
    plus: {
      type: 'stroke',
      body: '<path d="M12 5v14M5 12h14"/>'
    },
    check: {
      type: 'stroke',
      body: '<path d="m5 12.5 4.5 4.5L19 7"/>'
    },
    info: {
      type: 'stroke',
      body: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>'
    },
    chevronLeft: {
      type: 'stroke',
      body: '<path d="m15 5-7 7 7 7"/>'
    },
    chevronRight: {
      type: 'stroke',
      body: '<path d="m9 5 7 7-7 7"/>'
    },
    chevronUp: {
      type: 'stroke',
      body: '<path d="m5 15 7-7 7 7"/>'
    },
    chevronDown: {
      type: 'stroke',
      body: '<path d="m5 9 7 7 7-7"/>'
    },
    arrowLeft: {
      type: 'stroke',
      body: '<path d="M19 12H5M11 6l-6 6 6 6"/>'
    },
    arrowRight: {
      type: 'stroke',
      body: '<path d="M5 12h14M13 6l6 6-6 6"/>'
    },
    sun: {
      type: 'stroke',
      body: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'
    },
    moon: {
      type: 'stroke',
      body: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'
    },
    user: {
      type: 'stroke',
      body: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'
    },
    server: {
      type: 'stroke',
      body: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>'
    },
    close: {
      type: 'stroke',
      body: '<path d="M6 6l12 12M18 6 6 18"/>'
    },
    lock: {
      type: 'stroke',
      body: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>'
    },
    phone: {
      type: 'stroke',
      body: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>'
    },
    key: {
      type: 'stroke',
      body: '<circle cx="8" cy="15" r="4.5"/><path d="M11.2 11.8 20 3M16.5 6.5l2.5 2.5M14 9l2 2"/>'
    },
    rewind: {
      type: 'fill',
      body: '<path d="M11.5 6.5v11a.6.6 0 0 1-1 .45L3.6 12.45a.6.6 0 0 1 0-.9l6.9-5.5a.6.6 0 0 1 1 .45zM20.5 6.5v11a.6.6 0 0 1-1 .45l-6.9-5.5a.6.6 0 0 1 0-.9l6.9-5.5a.6.6 0 0 1 1 .45z"/>'
    },
    forward: {
      type: 'fill',
      body: '<path d="M12.5 6.5v11a.6.6 0 0 0 1 .45l6.9-5.5a.6.6 0 0 0 0-.9l-6.9-5.5a.6.6 0 0 0-1 .45zM3.5 6.5v11a.6.6 0 0 0 1 .45l6.9-5.5a.6.6 0 0 0 0-.9l-6.9-5.5a.6.6 0 0 0-1 .45z"/>'
    },
    skipPrev: {
      type: 'fill',
      body: '<rect x="5" y="5" width="2.4" height="14" rx="1"/><path d="M19 6.1v11.8a.7.7 0 0 1-1.1.57L9.6 12.57a.7.7 0 0 1 0-1.14l8.3-5.9a.7.7 0 0 1 1.1.57z"/>'
    },
    skipNext: {
      type: 'fill',
      body: '<rect x="16.6" y="5" width="2.4" height="14" rx="1"/><path d="M5 6.1v11.8a.7.7 0 0 0 1.1.57l8.3-5.9a.7.7 0 0 0 0-1.14L6.1 5.53A.7.7 0 0 0 5 6.1z"/>'
    },
    subtitles: {
      type: 'stroke',
      body: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 12.5h3M12.5 12.5H17M7 15.5h6"/>'
    },
    eye: {
      type: 'stroke',
      body: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
    },
    // Bibliotecas do Jellyfin (D-102): recuo genérico, vídeos caseiros, clipes
    folder: {
      type: 'stroke',
      body: '<path d="M3 7a2 2 0 0 1 2-2h4.2l2 2.5H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 10.5h18"/>'
    },
    camera: {
      type: 'stroke',
      body: '<rect x="2.5" y="6" width="13" height="12" rx="2"/><path d="m15.5 10.5 6-3.5v10l-6-3.5"/>'
    },
    music: {
      type: 'stroke',
      body: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'
    },
    // 8C: gaveta de cenas (capítulos) e qualidade do Player
    scenes: {
      type: 'stroke',
      body: '<rect x="2.5" y="5" width="8" height="6" rx="1.2"/><rect x="13.5" y="5" width="8" height="6" rx="1.2"/><rect x="2.5" y="14" width="8" height="6" rx="1.2"/><rect x="13.5" y="14" width="8" height="6" rx="1.2"/>'
    },
    sliders: {
      type: 'stroke',
      body: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'
    },
    // 8D: "Me surpreenda" (aleatório), filtros e histórico da Busca
    shuffle: {
      type: 'stroke',
      body: '<path d="M3 7h3.5c2 0 3.2 1 4.3 2.6l2.4 3.8c1.1 1.6 2.3 2.6 4.3 2.6H21M3 17h3.5c1.4 0 2.4-.5 3.3-1.4M14.2 8.4C15.1 7.5 16.1 7 17.5 7H21M18 4l3 3-3 3M18 14l3 3-3 3"/>'
    },
    history: {
      type: 'stroke',
      body: '<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3 4v4h4"/><path d="M12 7.5V12l3 2"/>'
    },
    // 8B: Curtir (separado da Minha Lista), playlists e coleções
    thumbUp: {
      type: 'stroke',
      body: '<path d="M7 10v11H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z"/><path d="M7 10l4-7a2.5 2.5 0 0 1 2.6 3L13 10h5.6a2 2 0 0 1 2 2.4l-1.4 7A2 2 0 0 1 17.2 21H7"/>'
    },
    playlist: {
      type: 'stroke',
      body: '<path d="M3 6h13M3 11h13M3 16h8"/><path d="M17 14v7M13.5 17.5h7"/>'
    },
    collection: {
      type: 'stroke',
      body: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M5.5 5h13M8 2h8"/>'
    },
    palette: {
      type: 'stroke',
      body: '<path d="M12 3a9 9 0 0 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-.9-.7-1.3-.7-2.1 0-.9.7-1.5 1.7-1.5H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><path d="M7.5 11.5h.01M9.5 7.5h.01M14.5 7.5h.01M17 11h.01"/>'
    }
  };

  /** Retorna a marcação SVG do ícone (string vazia se não existir). */
  function get(name, options) {
    const icon = ICONS[name];
    if (!icon) {
      console.warn('[Icons] ícone desconhecido: ' + name);
      return '';
    }
    const opts = options || {};
    const size = opts.size || DEFAULT_SIZE;
    const cls = 'icon icon--' + name + (opts.className ? ' ' + opts.className : '');
    const paint = icon.type === 'fill'
      ? 'fill="currentColor" stroke="none"'
      : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

    return '<svg class="' + cls + '" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" ' +
      paint + ' aria-hidden="true" focusable="false">' + icon.body + '</svg>';
  }

  function has(name) {
    return Object.prototype.hasOwnProperty.call(ICONS, name);
  }

  function names() {
    return Object.keys(ICONS);
  }

  /* ------------------------------ Logo ------------------------------- */

  // Marca TV Piancó (D-100): tela de TV arredondada com ▶ e o rio Piancó em
  // onda na base. As cores vêm do CSS (.logo__screen / .logo__accent usam
  // --color-brand e --color-brand-secondary), então a marca inverte sozinha
  // entre os temas: verde-escuro no claro, verde-claro no escuro.
  const LOGO_MARK =
    '<rect class="logo__screen" x="3" y="5" width="42" height="32" rx="9"/>' +
    '<path class="logo__accent" d="M3 29c4.67-3 9.33-3 14 0s9.33 3 14 0 9.33-3 14 0A9 9 0 0 1 36 37H12a9 9 0 0 1-9-8z"/>' +
    '<path class="logo__accent" d="M20.5 11.6a1 1 0 0 1 1.52-.85l8.2 5.05a1 1 0 0 1 0 1.7l-8.2 5.05a1 1 0 0 1-1.52-.85z"/>' +
    '<rect class="logo__screen" x="17" y="40" width="14" height="3.4" rx="1.7"/>';

  /** Só o símbolo (SVG 48×48). options: { size, className } */
  function logoMark(options) {
    const opts = options || {};
    const size = opts.size || 48;
    return '<svg class="logo__mark' + (opts.className ? ' ' + opts.className : '') + '" width="' + size + '" height="' + size +
      '" viewBox="0 0 48 48" aria-hidden="true" focusable="false">' + LOGO_MARK + '</svg>';
  }

  /**
   * Logo completa: símbolo + "TV Piancó".
   * options: { size: 'sm' | 'md' | 'lg', stacked: false, className }
   */
  function logo(options) {
    const opts = options || {};
    const size = opts.size || 'md';
    const markSize = { sm: 32, md: 56, lg: 96 }[size] || 56;
    return '<span class="logo logo--' + size + (opts.stacked ? ' logo--stacked' : '') + (opts.className ? ' ' + opts.className : '') +
      '" role="img" aria-label="TV Piancó">' +
      logoMark({ size: markSize }) +
      '<span class="logo__word"><span class="logo__tv">TV</span><span class="logo__name">Piancó</span></span>' +
      '</span>';
  }

  return {
    get: get,
    has: has,
    names: names,
    logo: logo,
    logoMark: logoMark
  };
})();
