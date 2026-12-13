/* ==========================================================================
   ui.js — Fábricas de marcação reutilizáveis (App.UI)
   Garante que telas e o Design System usem exatamente o mesmo HTML.
   ========================================================================== */
window.App = window.App || {};

window.App.UI = (function () {
  'use strict';

  function esc(value) {
    return window.App.Utils.escape(value);
  }

  function icon(name, size) {
    return window.App.Icons.get(name, { size: size });
  }

  function attrString(attrs) {
    if (!attrs) {
      return '';
    }
    return Object.keys(attrs).map(function (key) {
      return ' ' + key + '="' + esc(attrs[key]) + '"';
    }).join('');
  }

  function initialsOf(name) {
    const parts = String(name || '?').trim().split(/\s+/);
    const second = parts[1] ? parts[1].charAt(0) : parts[0].charAt(1);
    return (parts[0].charAt(0) + (second || '')).toUpperCase();
  }

  /** Avatar circular. size: 'xl' (220px) | 'sm' (56px) */
  function avatar(profile, size) {
    const data = (profile && profile._avatar) || {};
    const emoji = data.emoji;
    const text = emoji || data.initials || initialsOf(profile && profile.Name);
    const style = data.color ? ' style="background-color:' + esc(data.color) + '"' : '';
    // Foto do usuário (Jellyfin) por cima das iniciais; se não carregar, as iniciais continuam visíveis
    const photo = data.imageUrl
      ? '<span class="avatar__img" style="background-image:url(\'' + esc(data.imageUrl) + '\')"></span>'
      : '';
    // Perfil com senha e sem sessão neste aparelho: cadeado (8A)
    const lock = profile && profile._needsLogin ? '<span class="avatar__lock">' + icon('lock', 24) + '</span>' : '';
    return '<div class="avatar avatar--' + (size || 'xl') + (emoji ? ' avatar--emoji' : '') + '"' + style + '>' +
      '<span class="avatar__text">' + esc(text) + '</span>' + photo + lock + '</div>';
  }

  /** Tile de perfil focável (avatar + nome). size: 'xl' (tela de Perfis) | 'md' (menu lateral) */
  function profileTile(profile, attrs, size) {
    const s = size || 'xl';
    return '<div class="profile profile--' + s + ' focusable"' +
      attrString(Object.assign({ 'data-id': profile.Id, 'data-label': profile.Name }, attrs || {})) + '>' +
      avatar(profile, s) +
      '<div class="profile__name">' + esc(profile.Name) + '</div></div>';
  }

  function addProfileTile(attrs, size) {
    const s = size || 'xl';
    return '<div class="profile profile--' + s + ' focusable"' +
      attrString(Object.assign({ 'data-id': 'add', 'data-label': 'Adicionar perfil' }, attrs || {})) + '>' +
      '<div class="avatar avatar--' + s + ' avatar--add">' + icon('plus', s === 'xl' ? 88 : 60) + '</div>' +
      '<div class="profile__name">Adicionar perfil</div></div>';
  }

  /**
   * Botão em pílula.
   * opts: { label, icon, variant: 'primary'|'secondary'|'media'|'media-ghost',
   *         iconOnly, selected, disabled, focusable (padrão true), attrs, className }
   */
  function button(opts) {
    const o = opts || {};
    const classes = ['btn'];
    if (o.variant && o.variant !== 'primary') {
      classes.push('btn--' + o.variant);
    }
    if (o.iconOnly) {
      classes.push('btn--icon');
    }
    if (o.focusable !== false) {
      classes.push('focusable');
    }
    if (o.selected) {
      classes.push('is-selected');
    }
    if (o.disabled) {
      classes.push('is-disabled');
    }
    if (o.className) {
      classes.push(o.className);
    }
    const attrs = Object.assign({ 'data-label': o.label || o.icon || '' }, o.attrs || {});
    const label = o.iconOnly ? '' : '<span>' + esc(o.label || '') + '</span>';
    return '<div class="' + classes.join(' ') + '"' + attrString(attrs) + '>' +
      (o.icon ? icon(o.icon, 28) : '') + label + '</div>';
  }

  function ratingBadge(rating) {
    if (!rating) {
      return '';
    }
    return '<span class="badge badge--rating" data-rating="' + esc(rating) + '">' + esc(rating) + '</span>';
  }

  function techBadges(item) {
    return window.App.Api.getTechBadges(item).map(function (b) {
      return '<span class="badge badge--tech">' + esc(b) + '</span>';
    }).join('');
  }

  function sourceBadge(item) {
    const info = window.App.Api.getSourceInfo(item);
    return '<span class="badge ' + (info.isExternal ? 'badge--radar' : 'badge--server') + '">' + esc(info.label) + '</span>';
  }

  /** Card de pôster 2:3 (elemento DOM) com imagem e fallback. */
  function posterCard(item, attrs) {
    const U = window.App.Utils;
    const card = U.el('div', 'card card--poster focusable',
      Object.assign({ 'data-id': item.Id, 'data-label': item.Name }, attrs || {}));
    const img = U.el('img', 'card__img', { alt: '', width: 256, height: 384 });
    card.appendChild(img);
    const src = window.App.Api.getImage(item, 'Primary', { width: 384 });
    U.setImage(img, src.url, src.fallback);
    return card;
  }

  /**
   * Card horizontal de lançamento (elemento DOM) — estilo calendário Crunchyroll.
   * entry: { item, episode?, kind, episodeLabel?, episodeTitle?, time, date, dayOffset, tags[] }
   */
  function releaseCard(entry, attrs) {
    const U = window.App.Utils;
    const Api = window.App.Api;
    const item = entry.item;
    const target = entry.episode || item;
    const source = Api.getSourceInfo(item);
    const sub = entry.kind === 'episode'
      ? (entry.episodeLabel || '') + (entry.episodeTitle ? ' · ' + entry.episodeTitle : '')
      : Api.getMetaLine(item);
    const when = entry.dayOffset > 0
      ? '<div class="release-card__day">' + esc(U.formatDayShort(entry.date)) + '</div>'
      : '';
    const tags = (entry.tags || []).map(function (t) {
      return '<span class="badge badge--tag">' + esc(t) + '</span>';
    }).join('');

    const el = U.html(
      '<div class="release-card focusable"' + attrString(Object.assign({
        'data-id': entry.id,
        'data-label': item.Name + (entry.episodeLabel ? ' · ' + entry.episodeLabel : '')
      }, attrs || {})) + '>' +
        '<div class="release-card__thumb"><img class="card__img" alt=""></div>' +
        '<div class="release-card__body">' +
          '<div class="release-card__title ellipsis">' + esc(item.Name) + '</div>' +
          '<div class="release-card__sub ellipsis">' + esc(sub) + '</div>' +
          '<div class="badge-row">' + tags + '</div>' +
        '</div>' +
        '<div class="release-card__side">' +
          when +
          '<div class="release-card__time tabular">' + esc(entry.time) + '</div>' +
          '<span class="badge ' + (source.isExternal ? 'badge--radar' : 'badge--server') + '">' +
            esc(source.isExternal ? source.label.replace('No Radar • ', 'Radar ') : source.label) + '</span>' +
        '</div>' +
      '</div>');

    const src = Api.getWideImage(target, { width: 288 });
    U.setImage(U.qs('.card__img', el), src.url, src.fallback);
    return el;
  }

  /**
   * Item de lista de Ajustes (string HTML).
   * def: { key, icon, label, value, arrows (←/→ alteram), muted, chevron }
   */
  const LOGO_TIMEOUT_MS = 6000;

  /**
   * 8D: título como logo oficial (ImageTags.Logo). Sem logo → texto na hora.
   * Com logo → skeleton até carregar; falha ou demora (> 6s) → texto.
   * Se a logo chegar depois do texto de recuo, ela ainda entra.
   */
  function titleLogo(node, url, text) {
    const key = (url || '') + '|' + text;
    if (node.getAttribute('data-title-key') === key) {
      return;
    }
    node.setAttribute('data-title-key', key);
    node.setAttribute('aria-label', text);
    node.classList.remove('has-logo');
    if (!url) {
      node.textContent = text;
      return;
    }
    function current() {
      return node.getAttribute('data-title-key') === key;
    }
    function showText() {
      if (current() && !node.classList.contains('has-logo')) {
        node.textContent = text;
      }
    }
    const img = new Image();
    img.className = 'title-logo';
    img.alt = text;
    function showLogo() {
      if (!current()) {
        return; // outro título já entrou
      }
      node.textContent = '';
      node.appendChild(img);
      node.classList.add('has-logo');
    }
    img.onload = showLogo;
    img.onerror = showText;
    img.src = url;
    if (img.complete && img.naturalWidth) {
      showLogo(); // em cache: sem skeleton
      return;
    }
    node.innerHTML = '<span class="skeleton title-logo-skeleton"></span>';
    setTimeout(showText, LOGO_TIMEOUT_MS);
  }

  function settingsItem(def, attrs) {
    const value = def.arrows
      ? icon('chevronLeft', 22) + '<span class="js-value">' + esc(def.value) + '</span>' + icon('chevronRight', 22)
      : '<span class="js-value">' + esc(def.value || '') + '</span>';
    return '<div class="settings-item focusable' + (def.muted ? ' is-muted' : '') + '"' +
      attrString(Object.assign({ 'data-key': def.key, 'data-label': def.label }, attrs || {})) + '>' +
      icon(def.icon, 32) +
      '<span class="settings-item__label">' + esc(def.label) + '</span>' +
      '<span class="settings-item__value' + (def.arrows ? ' settings-item__value--arrows' : '') + '">' + value + '</span>' +
      (def.chevron ? icon('chevronRight', 24) : '') +
      '</div>';
  }

  return {
    releaseCard: releaseCard,
    settingsItem: settingsItem,
    titleLogo: titleLogo,
    attrString: attrString,
    initialsOf: initialsOf,
    avatar: avatar,
    profileTile: profileTile,
    addProfileTile: addProfileTile,
    button: button,
    ratingBadge: ratingBadge,
    techBadges: techBadges,
    sourceBadge: sourceBadge,
    posterCard: posterCard
  };
})();
