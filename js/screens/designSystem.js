/* ==========================================================================
   designSystem.js — Ferramenta de desenvolvimento: Design System vivo
   (App.DesignSystemScreen). Rota 'design-system' (só com App.Config.dev).

   - Valores lidos AO VIVO de css/tokens.css (getComputedStyle), atualizados
     ao trocar o tema.
   - Usa os MESMOS componentes das telas (App.UI, classes de components.css).
   - Todo exemplo é focável; o painel "Inspecionar" mostra token, valor e uso.
   Ao criar um componente novo, adicione-o aqui (regra em CLAUDE.md).
   ========================================================================== */
window.App = window.App || {};

window.App.DesignSystemScreen = (function () {
  'use strict';

  const COLOR_GROUPS = [
    {
      zone: 'colors-brand',
      title: 'Cores · Marca TV Piancó',
      desc: 'Verde #194B32 (principal) e verde-claro #D0E4AE (secundária). Os papéis invertem por tema: no claro o verde-escuro protagoniza; no escuro, o verde-claro (contraste sobre #0B0C10). Troque o tema para ver.',
      tokens: [
        ['--color-brand', 'Cor de marca do tema: progresso, selo "No Servidor", seção ativa do menu, função na Pessoa. Claro: #194B32 · Escuro: #D0E4AE.'],
        ['--color-brand-hover', 'Variação de brilho sobre superfícies de marca. Claro: #236343 · Escuro: #E2F0CA.'],
        ['--color-brand-secondary', 'Apoio da marca (o "outro" verde): detalhes da logo. Claro: #D0E4AE · Escuro: #194B32.'],
        ['--color-brand-soft', 'Fundo de selos de marca e de item selecionado (não focado); texto em --color-brand.'],
        ['--color-focus-ring', 'Anel de foco de 3px em cards e avatares (= --color-brand do tema).'],
        ['--color-on-brand', 'Texto sobre --color-brand (teclas focadas, "Concluído"). Claro: branco · Escuro: #102B1D.'],
        ['--brand-green', 'Valor fixo da paleta: verde principal #194B32.'],
        ['--brand-lime', 'Valor fixo da paleta: verde-claro #D0E4AE.'],
        ['--brand-ink', 'Valor fixo: verde quase preto #102B1D, texto sobre o verde-claro.'],
        ['--color-accent-gold', 'Destaques especiais: "Top 10", "Novo episódio".'],
        ['--color-on-color', 'Texto branco sobre cores sólidas que não são da marca (avatares, selo verde de sucesso).']
      ]
    },
    {
      zone: 'colors-surface',
      title: 'Cores · Superfícies e texto',
      desc: 'Mudam com o tema (data-theme no <html>). Claro é o padrão.',
      tokens: [
        ['--bg-app', 'Fundo da aplicação.'],
        ['--bg-surface', 'Cards de lista, linhas, blocos de conteúdo.'],
        ['--bg-elevated', 'Botões secundários, avatar "Adicionar", placeholders.'],
        ['--bg-glass', 'Vidro simulado (sem backdrop-filter): menu lateral, pílula, toast.'],
        ['--bg-dim', 'Escurece a tela atrás do menu lateral e do Peek.'],
        ['--bg-placeholder', 'Card enquanto a imagem não carrega; fundo do skeleton do Hero.'],
        ['--skeleton-bg', 'Peças do skeleton (.skeleton) enquanto a tela carrega; sobre mídia usa --media-chip-bg.'],
        ['--border-subtle', 'Bordas de painéis e contorno de selos técnicos.'],
        ['--progress-track', 'Trilho da barra de progresso.'],
        ['--text-primary', 'Títulos e texto principal.'],
        ['--text-secondary', 'Metadados, legendas, nomes não focados.'],
        ['--text-muted', 'Informação terciária (datas, rótulos).'],
        ['--btn-primary-bg', 'Botão primário e item de menu focado.'],
        ['--btn-primary-text', 'Texto do botão primário.'],
        ['--btn-focused-bg', 'Qualquer botão quando focado. Claro: #194B32 · Escuro: #D0E4AE.'],
        ['--btn-focused-text', 'Texto do botão focado. Claro: branco · Escuro: #102B1D.'],
        ['--bg-elevated-clear', '--bg-elevated transparente: fim dos gradientes que esmaecem o texto no modal de leitura.']
      ]
    },
    {
      zone: 'colors-media',
      title: 'Cores · Mídia e classificação',
      desc: 'Superfícies com arte de fundo ficam escuras nos dois temas (D-01). Classificação segue o ClassInd.',
      tokens: [
        ['--media-base', 'Fundo de Hero, Peek, Detalhes e cards editoriais.'],
        ['--media-text-primary', 'Título sobre arte.'],
        ['--media-text-secondary', 'Metadados e sinopse sobre arte.'],
        ['--media-chip-bg', 'Badge "Novo" e botões-ícone sobre arte.'],
        ['--media-scrim', 'Fundo do selo "No Radar" sobre arte (legível em imagens claras).'],
        ['--media-accent', 'Acento de marca sobre mídia (nos dois temas): anel de foco, botão focado, progresso, barra do Player. Nunca o verde-escuro puro sobre preto.'],
        ['--media-accent-hover', 'Variação de brilho do acento sobre mídia.'],
        ['--media-accent-ink', 'Texto sobre o acento (botão focado sobre arte).'],
        ['--media-accent-deep', 'Verde-escuro da marca sobre mídia: só áreas grandes (nunca anel fino/barra).'],
        ['--media-accent-soft', 'Selecionado sobre mídia (temporada ativa, selo "No Servidor" sobre arte).'],
        ['--rating-L', 'Livre.'],
        ['--rating-10', 'Não recomendado para menores de 10 anos.'],
        ['--rating-12', 'Não recomendado para menores de 12 anos (texto escuro).'],
        ['--rating-14', 'Não recomendado para menores de 14 anos.'],
        ['--rating-16', 'Não recomendado para menores de 16 anos.'],
        ['--rating-18', 'Não recomendado para menores de 18 anos.']
      ]
    }
  ];

  // [tamanho, peso, altura de linha, nome, exemplo]
  const TYPE_SCALE = [
    ['--fs-hero', '--fw-black', '--lh-hero', 'Hero Title', 'Lâmina do Crepúsculo'],
    ['--fs-page', '--fw-bold', '--lh-page', 'Título de tela', 'Quem está assistindo?'],
    ['--fs-section', '--fw-bold', '--lh-section', 'Título de seção', 'Continuar Assistindo'],
    ['--fs-card-title', '--fw-semibold', '--lh-card-title', 'Título de card', 'Fronteira Gelada · T1 E8'],
    ['--fs-body', '--fw-regular', '--lh-body', 'Corpo / sinopse', 'Uma jovem espadachim herda uma lâmina amaldiçoada que só desperta ao pôr do sol.'],
    ['--fs-button', '--fw-semibold', '--lh-body', 'Botão / menu', 'Reproduzir'],
    ['--fs-meta', '--fw-semibold', '--lh-meta', 'Metadados', 'Filme · Drama · Suspense · 1 h 58 min'],
    ['--fs-badge', '--fw-bold', '--lh-meta', 'Badge (mínimo absoluto: 16px)', '4K · HDR · 5.1 · CC']
  ];

  const SPACING = [
    ['--space-1', 'Ajustes finos.'], ['--space-2', 'Entre ícone e texto; entre itens de menu.'],
    ['--space-3', 'Ícone de botão.'], ['--space-4', 'Entre botões.'],
    ['--space-5', 'Padding de painéis.'], ['--space-6', 'Padding lateral de botões.'],
    ['--space-7', 'Respiros grandes.'], ['--space-8', 'Base do toast.'],
    ['--space-9', 'Separação de blocos.'], ['--safe-x', 'Safe area lateral (overscan) — obrigatória.'],
    ['--safe-y', 'Safe area de topo/base.'], ['--row-gap-x', 'Entre cards de uma fila (margin-right).'],
    ['--row-gap-y', 'Entre filas.']
  ];

  const RADII = [
    ['--radius-sm', 'Badges técnicos, thumbnails pequenas.'],
    ['--radius-card', 'Cards padrão: pôster, continuar assistindo, episódio.'],
    ['--radius-editorial', 'Cards editoriais / Radar e superfície de mídia.'],
    ['--radius-panel', 'Menu lateral aberto e cartão Peek.'],
    ['--radius-pill', 'Botões, menu, chips, pílula, toast.']
  ];

  const MOTION = [
    ['--dur-fast', 'Cor/opacity de botões e itens de menu.'],
    ['--dur-base', 'Foco de card (scale), deslocamento de carrossel, fade de tela.'],
    ['--dur-slow', 'Menu lateral, Peek, expansão do Continuar Assistindo, rolagem.'],
    ['--dur-hero', 'Crossfade do Hero e Peek → Fullscreen.'],
    ['--dur-skeleton', 'Ciclo do pulso do skeleton (opacity 0,5 ↔ 1, infinito; --ease-in-out).'],
    ['--dur-screensaver-fade', 'Tela de descanso: entrada e troca de título (opacity dos dois slides, --ease-in-out). Cada título fica --dur-screensaver-slide (12s); a arte faz zoom 1.08 → 1 em --dur-screensaver-pan (14s, linear).']
  ];

  // Ordem = ordem vertical na tela. Listas verticais usam grid de 1 coluna
  // para que ↑/↓ nas pontas passem para a zona anterior/seguinte.
  const ZONES = [
    { id: 'theme', orientation: 'horizontal' },
    { id: 'brand', orientation: 'horizontal' },
    { id: 'colors-brand', orientation: 'grid', columns: 6 },
    { id: 'colors-surface', orientation: 'grid', columns: 6 },
    { id: 'colors-media', orientation: 'grid', columns: 6 },
    { id: 'type', orientation: 'grid', columns: 1 },
    { id: 'spacing', orientation: 'grid', columns: 3 },
    { id: 'radii', orientation: 'horizontal' },
    { id: 'buttons', orientation: 'horizontal' },
    { id: 'buttons-media', orientation: 'horizontal' },
    { id: 'badges', orientation: 'horizontal' },
    { id: 'icons', orientation: 'grid', columns: 8 },
    { id: 'cards', orientation: 'horizontal' },
    { id: 'hero', orientation: 'horizontal' },
    { id: 'home-resume', orientation: 'horizontal' },
    { id: 'home-editorial', orientation: 'horizontal' },
    { id: 'home-libraries', orientation: 'horizontal' },
    { id: 'peek-card', orientation: 'horizontal' },
    { id: 'details-seasons', orientation: 'horizontal' },
    { id: 'details-episodes', orientation: 'horizontal' },
    { id: 'details-cast', orientation: 'horizontal' },
    { id: 'details-extras', orientation: 'horizontal' },
    { id: 'details-mediainfo', orientation: 'horizontal' },
    { id: 'person', orientation: 'horizontal' },
    { id: 'player-controls', orientation: 'horizontal' },
    { id: 'player-info', orientation: 'horizontal' },
    { id: 'keyboard', orientation: 'grid', columns: 10 },
    { id: 'release-cards', orientation: 'grid', columns: 1 },
    { id: 'settings-items', orientation: 'grid', columns: 1 },
    { id: 'profiles', orientation: 'horizontal' },
    { id: 'menu', orientation: 'horizontal' },
    { id: 'access-login', orientation: 'grid', columns: 1 },
    { id: 'access-items', orientation: 'horizontal' },
    { id: 'org-modal', orientation: 'horizontal' },
    { id: 'org-items', orientation: 'horizontal' },
    { id: 'adv-scrub', orientation: 'horizontal' },
    { id: 'adv-buttons', orientation: 'horizontal' },
    { id: 'adv-scenes', orientation: 'horizontal' },
    { id: 'adv-panel', orientation: 'horizontal' },
    { id: 'adv-settings', orientation: 'grid', columns: 1 },
    { id: 'disc-explore', orientation: 'horizontal' },
    { id: 'disc-bar', orientation: 'horizontal' },
    { id: 'disc-filters', orientation: 'horizontal' },
    { id: 'disc-history', orientation: 'horizontal' },
    { id: 'disc-hit', orientation: 'horizontal' },
    { id: 'disc-logo', orientation: 'horizontal' },
    { id: 'disc-skeleton', orientation: 'grid', columns: 1 },
    { id: 'rest', orientation: 'horizontal' },
    { id: 'rest-settings', orientation: 'grid', columns: 1 },
    { id: 'rest-sleep', orientation: 'horizontal' },
    { id: 'media', orientation: 'horizontal' },
    { id: 'motion', orientation: 'grid', columns: 1 }
  ];

  // Texto longo de exemplo para o modal de leitura (App.TextModal)
  const DS_BIO = 'Atriz de cinema e televisão, conhecida por papéis em dramas e ficção científica. ' +
    'Começou no teatro aos dezesseis anos, em montagens itinerantes pelo interior, antes de estrear na televisão em uma novela das sete. ' +
    'No cinema, trabalhou com diretores de várias gerações e ficou conhecida pela Capitã Rocha, papel que exigiu meses de preparação física.\n\n' +
    'Fora das telas, mantém um projeto de formação de atores em cidades pequenas e escreve sobre cinema brasileiro. ' +
    'Esta biografia é de exemplo, feita para a tela Design System: ela é longa de propósito, para mostrar a prévia cortada com reticências únicas ' +
    'e o modal de leitura com rolagem pelas setas ↑ e ↓ do controle remoto.\n\n' +
    'Prêmios, indicações e curiosidades entrariam aqui, em parágrafos separados, como chegam do Jellyfin ou do TMDB.';

  function create() {
    const U = window.App.Utils;
    const I = window.App.Icons;
    const UI = window.App.UI;
    const Api = window.App.Api;
    const guard = U.createRequestGuard();

    let root = null;
    let content = null;
    let scroller = null;
    let ins = null;
    let hero = null;
    let dsView = null;
    let unsubscribers = [];

    /* ----------------------------- Helpers ----------------------------- */

    function cssVar(name) {
      return window.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    }

    function a(attrs) {
      return UI.attrString(attrs);
    }

    function section(title, desc, body) {
      return '<section class="ds-section">' +
        '<h2 class="ds-section__title">' + U.escape(title) + '</h2>' +
        (desc ? '<p class="ds-section__desc">' + U.escape(desc) + '</p>' : '') +
        body +
        '</section>';
    }

    function zone(id, className, body) {
      return '<div class="' + (className || '') + '" data-zone="' + id + '">' + body + '</div>';
    }

    /* ---------------------------- Templates ---------------------------- */

    function themeSection() {
      const dark = window.App.Theme.isDark();
      return section('Tema', 'Claro é o padrão (D-16). A escolha fica salva em localStorage["app.theme"].',
        zone('theme', 'btn-row',
          UI.button({ label: 'Modo Claro', icon: 'sun', variant: 'secondary', selected: !dark,
            attrs: { 'data-theme-value': 'light', 'data-ds-title': 'Tema claro', 'data-ds-value': 'data-theme="light"',
              'data-ds-desc': 'Padrão do app. Fundos claros; superfícies de mídia continuam escuras.' } }) +
          UI.button({ label: 'Modo Escuro', icon: 'moon', variant: 'secondary', selected: dark,
            attrs: { 'data-theme-value': 'dark', 'data-ds-title': 'Tema escuro', 'data-ds-value': 'data-theme="dark"',
              'data-ds-desc': 'Alternativo. Também disponível pelo atalho → em "Ajustes" no menu lateral.' } })));
    }

    function brandSection() {
      const logos = [
        ['sm', false, 'Menu lateral (rodapé do painel).'],
        ['md', false, 'Tela de Perfis (canto superior esquerdo).'],
        ['lg', true, 'Ajustes › Sobre (empilhada) e splash de abertura (#splash em index.html: --bg-app + --screen-glow, --z-splash, estática e sem animação; App.Splash.hide() a remove quando Perfis tem conteúdo, mínimo 2s, máximo 10s).']
      ].map(function (l) {
        return '<div class="ds-logo focusable"' + a({ 'data-ds-title': "App.Icons.logo({ size: '" + l[0] + "'" + (l[1] ? ', stacked: true' : '') + ' })',
          'data-ds-value': 'Logo TV Piancó · ' + l[0],
          'data-ds-desc': l[2] + ' Tela de TV com ▶ e o rio Piancó em onda; tela em --color-brand e detalhes em --color-brand-secondary — inverte sozinha entre os temas.' }) + '>' +
          I.logo({ size: l[0], stacked: l[1] }) + '</div>';
      }).join('');
      const mark = '<div class="ds-logo focusable"' + a({ 'data-ds-title': 'App.Icons.logoMark({ size })',
        'data-ds-desc': 'Só o símbolo (SVG 48×48). O ícone do .wgt (tools/build-tv.js) segue o mesmo desenho: fundo #194B32, ▶ e rio em #D0E4AE.' }) + '>' +
        I.logoMark({ size: 96 }) + '</div>';
      return section('Marca · Logo TV Piancó', 'SVG inline em js/core/icons.js (App.Icons.logo / logoMark). Discreta: Perfis, rodapé do menu e Sobre.',
        zone('brand', 'ds-row ds-logo-row', logos + mark));
    }

    function colorSection(group) {
      const swatches = group.tokens.map(function (t) {
        return '<div class="ds-swatch focusable"' + a({ 'data-ds-title': t[0], 'data-ds-token': t[0], 'data-ds-kind': 'color', 'data-ds-desc': t[1] }) + '>' +
          '<div class="ds-swatch__chip"><div class="ds-swatch__color" style="background:var(' + t[0] + ')"></div></div>' +
          '<div class="ds-swatch__name ellipsis">' + t[0].replace(/^--/, '') + '</div>' +
          '<div class="ds-swatch__value ellipsis js-ds-value" data-token="' + t[0] + '"></div>' +
          '</div>';
      }).join('');
      return section(group.title, group.desc, zone(group.zone, 'ds-wrap', swatches));
    }

    function typeSection() {
      const rows = TYPE_SCALE.map(function (t) {
        return '<div class="ds-type focusable"' + a({ 'data-ds-title': t[3], 'data-ds-token': t[0],
          'data-ds-desc': 'font-size: var(' + t[0] + ') · font-weight: var(' + t[1] + ') · line-height: var(' + t[2] + ')' }) + '>' +
          '<div class="ds-type__meta js-ds-type"' + a({ 'data-name': t[3], 'data-fs': t[0], 'data-fw': t[1], 'data-lh': t[2] }) + '></div>' +
          '<div class="ds-type__sample ellipsis" style="font-size:var(' + t[0] + ');font-weight:var(' + t[1] + ');line-height:var(' + t[2] + ')">' +
          U.escape(t[4]) + '</div></div>';
      }).join('');
      return section('Tipografia', 'Fonte do sistema, pensada para leitura a 3 metros. Nunca usar menos de 16px.',
        zone('type', '', rows));
    }

    function spacingSection() {
      const cells = SPACING.map(function (s) {
        return '<div class="ds-space focusable"' + a({ 'data-ds-title': s[0], 'data-ds-token': s[0], 'data-ds-desc': s[1] }) + '>' +
          '<div class="ds-space__label"><span>' + s[0].replace(/^--/, '') + '</span><span class="js-ds-value" data-token="' + s[0] + '"></span></div>' +
          '<div class="ds-space__bar" style="width:var(' + s[0] + ')"></div></div>';
      }).join('');
      const radii = RADII.map(function (r) {
        return '<div class="ds-radius focusable"' + a({ 'data-ds-title': r[0], 'data-ds-token': r[0], 'data-ds-desc': r[1] }) + '>' +
          '<div class="ds-radius__box" style="border-radius:var(' + r[0] + ')"></div>' +
          '<div class="ds-radius__name">' + r[0].replace(/^--/, '') + '</div>' +
          '<div class="ds-radius__value js-ds-value" data-token="' + r[0] + '"></div></div>';
      }).join('');
      return section('Espaçamento', 'Base 8. Em Flexbox use margin (gap é proibido no Chromium 56).', zone('spacing', 'ds-wrap', cells)) +
        section('Raios de borda', '', zone('radii', 'ds-row', radii));
    }

    function buttonsSection() {
      const surface =
        UI.button({ label: 'Reproduzir', icon: 'play', attrs: { 'data-ds-title': '.btn (primário)', 'data-ds-desc': 'Fundo --btn-primary-bg. Focado: --btn-focused-bg (verde da marca no tema) + scale 1.06, sem anel.' } }) +
        UI.button({ label: 'Minha Lista', icon: 'plus', variant: 'secondary', attrs: { 'data-ds-title': '.btn.btn--secondary', 'data-ds-desc': 'Fundo --bg-elevated. Ações secundárias.' } }) +
        UI.button({ label: 'Selecionado', icon: 'check', variant: 'secondary', selected: true, attrs: { 'data-ds-title': '.btn.is-selected', 'data-ds-desc': 'Estado selecionado sem foco (tema ativo, temporada ativa): --color-brand-soft.' } }) +
        UI.button({ icon: 'info', iconOnly: true, variant: 'secondary', attrs: { 'data-ds-title': '.btn.btn--icon', 'data-ds-desc': 'Botão circular 64×64 só com ícone.' } }) +
        UI.button({ icon: 'chevronRight', iconOnly: true, variant: 'secondary', attrs: { 'data-ds-title': '.btn.btn--icon', 'data-ds-desc': 'Avançar destaque no Hero.' } }) +
        UI.button({ label: 'Indisponível', variant: 'secondary', disabled: true, attrs: { 'data-ds-title': '.is-disabled', 'data-ds-desc': 'Opacidade 0.4; o foco pula este item.' } });
      const media =
        UI.button({ label: 'Reproduzir', icon: 'play', variant: 'media', attrs: { 'data-ds-title': '.btn.btn--media', 'data-ds-desc': 'Primário sobre arte: claro nos dois temas. Focado: --media-accent com texto --media-accent-ink (contraste alto sobre a arte nos dois temas).' } }) +
        UI.button({ icon: 'plus', iconOnly: true, variant: 'media-ghost', attrs: { 'data-ds-title': '.btn.btn--media-ghost', 'data-ds-desc': 'Ícone sobre arte: --media-chip-bg.' } }) +
        UI.button({ icon: 'info', iconOnly: true, variant: 'media-ghost', attrs: { 'data-ds-title': '.btn.btn--media-ghost', 'data-ds-desc': 'Ícone sobre arte: --media-chip-bg.' } });
      return section('Botões', 'Pílula de 64px. Use App.UI.button({ label, icon, variant, iconOnly, selected, disabled }).',
        zone('buttons', 'btn-row', surface) +
        zone('buttons-media', 'ds-strip btn-row', media));
    }

    function badgesSection() {
      const ratings = ['L', '10', '12', '14', '16', '18'].map(UI.ratingBadge).join('');
      const body =
        '<div class="ds-specimen focusable"' + a({ 'data-ds-title': 'Badges e progresso',
          'data-ds-desc': '.badge + variante: --server, --radar, --gold, --tech, --rating[data-rating], --new (sobre mídia). Progresso: .progress > .progress__fill com transform: scaleX(p).' }) + '>' +
          '<div class="ds-specimen__row badge-row">' +
            '<span class="badge badge--server">No Servidor</span>' +
            '<span class="badge badge--radar">No Radar • TMDB</span>' +
            '<span class="badge badge--gold">Top 10</span>' +
            '<span class="badge badge--gold">Novo episódio</span>' +
            '<span class="badge badge--tech">4K</span><span class="badge badge--tech">HDR</span>' +
            '<span class="badge badge--tech">5.1</span><span class="badge badge--tech">CC</span>' +
            ratings +
          '</div>' +
          '<div class="ds-specimen__row ds-strip ds-strip--tight on-media badge-row">' +
            '<span class="badge badge--new">Novo</span>' +
            '<span class="badge badge--server">No Servidor</span>' +
            '<span class="badge badge--radar">No Radar • AniList</span>' +
            '<span class="badge badge--tech">4K</span><span class="badge badge--tech">HDR</span>' +
          '</div>' +
          '<div class="ds-specimen__row ds-progress-list">' +
            [0.2, 0.62, 0.9].map(function (p) {
              return '<div class="ds-progress"><div class="progress"><div class="progress__fill" style="transform:scaleX(' + p + ')"></div></div>' +
                '<span>' + Math.round(p * 100) + '%</span></div>';
            }).join('') +
          '</div>' +
          '<div class="ds-specimen__row ds-strip ds-strip--tight on-media ds-progress-list">' +
            '<div class="ds-progress"><div class="progress"><div class="progress__fill" style="transform:scaleX(0.62)"></div></div>' +
              '<span>sobre mídia · --media-accent</span></div>' +
          '</div>' +
        '</div>';
      return section('Badges, selos e progresso', 'Mínimo de 16px. Na superfície normal a marca segue o tema; sobre mídia (faixa escura) selos e progresso usam o acento claro --media-accent.', zone('badges', '', body));
    }

    function iconsSection() {
      const cells = I.names().map(function (name) {
        return '<div class="ds-icon focusable"' + a({ 'data-ds-title': name, 'data-ds-value': "App.Icons.get('" + name + "', { size: 28 })",
          'data-ds-desc': 'SVG inline 24×24 com currentColor: herda a cor do texto, do tema e do foco.' }) + '>' +
          I.get(name, { size: 40 }) + '<div class="ds-icon__name ellipsis">' + name + '</div></div>';
      }).join('');
      return section('Ícones', I.names().length + ' ícones em js/core/icons.js.', zone('icons', 'ds-wrap', cells));
    }

    function cardsSection() {
      return section('Cards e foco', 'Pôster 2:3 (256×384) limpo, sem texto. Foco: scale 1.06 + anel de 3px em ::after + sombra estática.',
        zone('cards', 'ds-row js-cards', '<div class="ds-loading">Carregando…</div>'));
    }

    function homeSection() {
      const loading = '<div class="ds-loading">Carregando…</div>';
      return section('Home · Hero', 'App.Hero real em miniatura (67%). → no [›] avança e ← no 1º botão volta o destaque (circular; o menu abre pelo BACK). Fundo com crossfade, texto com fade; indicador em cápsula. Na Home, focar a 1ª fila sobe o painel das filas (--home-panel) até 420px e o Hero fica compacto (.is-compact: só título, botões e pontos).',
          zone('hero', 'ds-hero-frame', '<div class="ds-hero-scale js-ds-hero"></div>')) +
        section('Home · Continuar Assistindo', 'Card 240×300 que expande para 534×300 (16:9) ao focar, com rótulo, progresso e legenda. OK vai direto para o Player (sem Peek). Anima width (exceção documentada).',
          zone('home-resume', 'js-ds-resume', loading)) +
        section('Home · Editorial e Radar', 'Cards 520×540 que se estendem para 780 ao focar (sinopse em 4 linhas; mesma exceção de width). Radar: selo "No Radar • TMDB/AniList" com fundo --media-scrim e status em dourado.',
          zone('home-editorial', 'js-ds-editorial', loading)) +
        section('Home · Suas Bibliotecas', 'Layout "library" 384×216 (16:9): capa da biblioteca do Jellyfin (Api.getLibraryImage) ou gradiente na cor, com o nome sobre a arte. OK abre a Home em modo catálogo filtrada pelo ParentId da biblioteca (D-102). As mesmas bibliotecas aparecem no menu lateral entre Início e Lançamentos.',
          zone('home-libraries', 'js-ds-libraries', loading));
    }

    function detailsSection() {
      const loading = '<div class="ds-loading">Carregando…</div>';
      const chips = ['Temporada 1', 'Temporada 2', 'Temporada 3'].map(function (label, i) {
        return UI.button({ label: label, variant: 'secondary', selected: i === 1, attrs: {
          'data-ds-title': i === 1 ? 'Chip de temporada (ativa)' : 'Chip de temporada',
          'data-ds-desc': '.btn.btn--secondary; temporada ativa com .is-selected. Focar troca a temporada após 250ms.' } });
      }).join('');
      return section('Detalhes · Peek e tela cheia (mesmo DOM)', 'App.DetailsView em miniatura (67%). No Peek, o cartão é uma janela (overflow:hidden + border-radius, D-141) do topo até a base, com vizinhos nas laterais; ↓/OK abre a janela até a tela inteira sem mover título e botões.',
          zone('peek-card', '', '<div class="ds-peek-frame focusable js-ds-peek" data-ds-title="App.DetailsView" data-ds-desc="Mesma view no Peek (janela 1652×1080 em x 134, y 40, raio --radius-panel; a view compensa a posição) e na tela cheia (janela 1920×1120). Conteúdo em --details-x; fundo sempre escuro; a 1ª seção espia na base."><div class="ds-peek-scale js-ds-peek-scale"></div></div>')) +
        section('Detalhes · Temporadas, episódios e elenco', 'Episódio 16:9 (384×216) com "Visto"/progresso e texto abaixo; elenco em círculo de 160px com iniciais enquanto a foto carrega.',
          zone('details-seasons', 'btn-row', chips) +
          zone('details-episodes', 'ds-gap-top js-ds-episodes', loading) +
          zone('details-cast', 'js-ds-cast', loading)) +
        section('Detalhes · Trailers e conteúdo bônus', 'Layout "extra" 448×252: título e duração sobre a arte. Trailer local toca no Player; do YouTube abre o app do YouTube na TV (nova aba no PC).',
          zone('details-extras', 'js-ds-extras', loading)) +
        section('Detalhes · Informações de mídia', '.mediainfo: arquivo, vídeo, áudio e legendas em colunas (Api.getMediaInfo). Numa série, mostra o episódio focado. Em tela cheia o conteúdo dos Detalhes se afasta até a safe area (D-81).',
          zone('details-mediainfo', 'js-ds-mediainfo', loading)) +
        section('Pessoa · topo da página', 'Rota "person" (Elenco e equipe → OK). Foto 280px, nome, função em --color-brand, nascimento/local e biografia (prévia cortada em JS; OK abre o modal de leitura). Foque a biografia e aperte OK. Abaixo: "No servidor" e "Outros trabalhos · No Radar".',
          zone('person', '', '<div class="person__top ds-person">' +
            '<div class="person__photo"><span class="person__initials">AS</span></div>' +
            '<div class="person__text"><h1 class="person__name">Ana Souza</h1><div class="person__role">Elenco · como Capitã Rocha</div>' +
            '<div class="person__facts"><span>Nascimento: 12 de outubro de 1980 (46 anos)</span><span>São Paulo, Brasil</span></div>' +
            '<div class="person__bio focusable has-more"' + a({ 'data-ds-action': 'text-modal', 'data-ds-title': '.person__bio.has-more',
              'data-ds-desc': 'Prévia cortada por Utils.truncateText (sem "...." duplicado). .has-more mostra a dica "OK · Ler biografia completa" com foco; OK abre App.TextModal (↑/↓ rolam, BACK/OK fecham). Sombra de foco leve: --shadow-focus-soft. Segue o tema.' }) + '>' +
            '<p class="person__bio-text">' + U.escape(U.truncateText(DS_BIO, 180).text) + '</p>' +
            '<span class="person__bio-more">OK · Ler biografia completa</span></div>' +
            '</div></div>'));
    }

    function playerSection() {
      const desc = 'Controles do Player: ícones em .btn--media-ghost; Reproduzir/Pausar em .btn--media.';
      const controls =
        UI.button({ icon: 'skipPrev', iconOnly: true, variant: 'media-ghost', attrs: { 'data-ds-title': 'Episódio anterior', 'data-ds-desc': desc } }) +
        UI.button({ icon: 'rewind', iconOnly: true, variant: 'media-ghost', attrs: { 'data-ds-title': 'Voltar 10s', 'data-ds-desc': desc + ' ← também volta 10s; segurando acelera.' } }) +
        UI.button({ icon: 'pause', iconOnly: true, variant: 'media', attrs: { 'data-ds-title': 'Reproduzir/Pausar', 'data-ds-desc': desc + ' OK ou ▶❚❚.' } }) +
        UI.button({ icon: 'forward', iconOnly: true, variant: 'media-ghost', attrs: { 'data-ds-title': 'Avançar 10s', 'data-ds-desc': desc } }) +
        UI.button({ icon: 'skipNext', iconOnly: true, variant: 'media-ghost', attrs: { 'data-ds-title': 'Próximo episódio', 'data-ds-desc': desc } }) +
        UI.button({ icon: 'info', iconOnly: true, variant: 'media-ghost', attrs: { 'data-ds-title': 'Informações de reprodução', 'data-ds-desc': 'Abre/fecha o quadro de informações (D-85).' } }) +
        UI.button({ label: 'Áudio e legendas', icon: 'subtitles', variant: 'media-ghost', attrs: { 'data-ds-title': 'Áudio e legendas', 'data-ds-desc': 'Abre o painel de áudio, legendas e qualidade (8C). AVPlay troca de verdade; no PC só a legenda de texto muda.' } });
      const infoRow = function (l, v) {
        return '<div class="player__info-row"><span class="player__info-label">' + l + '</span><span class="player__info-value">' + v + '</span></div>';
      };
      return section('Player', 'Barra do tempo (preenchimento --color-brand por scaleX; marcador por translate3d, visível com foco), tempos e controles. Somem após 4s reproduzindo.',
        '<div class="ds-strip ds-player">' +
          '<div class="player__scrub is-demo"><div class="player__track"><div class="player__fill" style="transform:scaleX(0.42)"></div></div>' +
            '<div class="player__knob" style="transform:translate3d(514px,0,0)"></div></div>' +
          '<div class="player__times tabular"><span>20:10</span><span>-27:50</span></div>' +
          zone('player-controls', 'btn-row player__controls', controls) +
        '</div>') +
        section('Player · Informações de reprodução', 'Botão ⓘ nos controles: quadro --media-scrim com reprodutor, tipo de stream, dimensões, quadros perdidos, buffer e a mídia original. Atualiza a cada 1s; BACK fecha.',
          zone('player-info', 'ds-strip ds-player', '<div class="player__info is-open ds-static focusable"' + a({ 'data-ds-title': '.player__info', 'data-ds-desc': 'engine.getStats() + Api.getMediaInfo(item). Não recebe foco no Player (só aqui).' }) + '>' +
            '<h3 class="player__info-head">Informação de reprodução</h3>' +
            infoRow('Reprodutor', 'Player de vídeo HTML5') + infoRow('Tipo de stream', 'Reprodução direta (arquivo original)') +
            infoRow('Dimensões', '1920×1080 · 1280×720') + infoRow('Quadros perdidos', '0 de 265') +
            '<h3 class="player__info-head">Mídia original</h3>' +
            infoRow('Formato', 'mkv · 51.0 MB · 24815 kbps') + infoRow('Vídeo', 'H264 · High · Lv 32 · 1280×720 · 30 fps') +
            infoRow('Áudio', 'AAC · LC · 2 ch · 192 kbps · 48000 Hz') +
          '</div>')) +
        section('Teclado virtual', 'App.Keyboard: grade 10×3 (letras; "123" troca para números, símbolos e acentos), ⇧, Espaço, Apagar, Limpar e Concluído. Tecla focada em --color-brand. Embutido na Busca (72×64); nos modais (senha, formulário do servidor) usa .kb--lg (--kb-lg-key-w/h 100×88, painel --login-w-kb) e ←/→ nas bordas dão a volta na linha.',
          zone('keyboard', 'js-ds-keyboard', ''));
    }

    function phase5Section() {
      const settings = [
        { key: 'theme', icon: 'sun', label: 'Aparência', value: 'Claro', arrows: true },
        { key: 'profile', icon: 'user', label: 'Perfil', value: 'Flavio', chevron: true },
        { key: 'server', icon: 'server', label: 'Servidor Jellyfin', value: 'Não configurado', muted: true }
      ].map(function (d) {
        return UI.settingsItem(d, { 'data-ds-title': '.settings-item · ' + d.label,
          'data-ds-desc': 'App.UI.settingsItem(def). 88px, --radius-pill, fundo --bg-surface; focado = pílula --btn-primary-bg (sem scale). arrows: ←/→ alteram o valor; muted: indisponível, mas focável.' });
      }).join('');
      const field =
        '<div class="settings-item field focusable"' + UI.attrString({ 'data-ds-title': '.settings-item.field',
          'data-ds-desc': 'Campo de texto (tela Servidor Jellyfin). OK coloca o foco nativo no <input> e abre o teclado da TV; "Concluído"/Enter emite input:commit e desce para o próximo item. .is-editing dá fundo próprio ao campo.' }) + '>' +
          I.get('server', { size: 32 }) +
          '<span class="settings-item__label">Endereço</span>' +
          '<input class="field__input" type="text" placeholder="http://192.168.0.10:8096" tabindex="-1">' +
        '</div>';
      return section('Lançamentos · card do calendário', 'App.UI.releaseCard(entry): 876×132, thumb 16:9 192×108, título, episódio/tipo, tags (Dub/Leg ou Cinema/Streaming), horário e origem. Duas por linha na tela.',
          zone('release-cards', 'ds-stack js-ds-releases', '<div class="ds-loading">Carregando…</div>')) +
        section('Ajustes · itens da lista e campo', 'Lista à esquerda; o painel à direita descreve o item focado. O último item é o campo de texto do formulário do servidor.',
          zone('settings-items', 'ds-settings', settings + field));
    }

    function profilesSection() {
      const menuDemo =
        '<div class="ds-specimen focusable"' + a({ 'data-ds-title': 'Menu lateral',
          'data-ds-desc': 'Pílula fechada (seção atual) e painel aberto. Entre Início e Lançamentos ficam as bibliotecas do servidor (ícone pelo CollectionType; pasta para tipos personalizados; recuo para Filmes/Séries/Animes fixos). Item focado: pílula --btn-primary-bg; seção atual: --color-brand. Coleções (boxsets) usam o ícone collection; Listas (playlists e curtidos) vem depois de Minha Lista. Mais de 10 itens: a lista rola por transform numa janela de --sidebar-items-max, com o item focado centralizado (8B). Rodapé com a logo. Sem scale dentro do painel.' }) + '>' +
          '<div class="ds-specimen__row ds-menu-demo-row">' +
            '<div class="sidebar__pill ds-static">' + I.get('chevronLeft', { size: 22 }) + I.get('home', { size: 24 }) + '<span>Início</span></div>' +
            '<div class="ds-menu-demo">' +
              '<div class="menu-profile is-focused">' + UI.avatar({ Name: 'Flavio', _avatar: { initials: 'FL', color: '#3A3F4B' } }, 'sm') +
                '<div class="menu-profile__text"><div class="menu-profile__name">Flavio</div><div class="menu-profile__sub">Mudar de perfil</div></div>' +
                '<div class="menu-profile__clock tabular">21:30</div></div>' +
              '<div class="menu-item is-active">' + I.get('home', { size: 28 }) + '<span class="menu-item__label">Início · seção atual</span></div>' +
              '<div class="menu-item is-demo-focused">' + I.get('film', { size: 28 }) + '<span class="menu-item__label">Filmes · focado</span></div>' +
              '<div class="menu-item">' + I.get('tv', { size: 28 }) + '<span class="menu-item__label">Séries · normal</span></div>' +
              '<div class="menu-item">' + I.get('folder', { size: 28 }) + '<span class="menu-item__label">Biblioteca personalizada</span></div>' +
              '<div class="menu-item">' + I.get('collection', { size: 28 }) + '<span class="menu-item__label">Coleções</span></div>' +
              '<div class="menu-item">' + I.get('playlist', { size: 28 }) + '<span class="menu-item__label">Listas</span></div>' +
              '<div class="menu-item">' + I.get('settings', { size: 28 }) + '<span class="menu-item__label">Ajustes</span>' +
                '<span class="menu-item__aside js-ds-theme-icon"></span></div>' +
              '<div class="sidebar__brand">' + I.logo({ size: 'sm' }) + '</div>' +
            '</div>' +
          '</div>' +
        '</div>';
      return section('Perfis e menu lateral', 'Componentes da Fase 2. Avatar 220px; o foco escala e circunda só o avatar.',
        zone('profiles', 'ds-row js-profiles', '<div class="ds-loading">Carregando…</div>') +
        zone('menu', 'ds-gap-top', menuDemo));
    }

    /** Fase 8A: modal de login (estático), perfil com cadeado e item de servidor salvo. */
    function accessSection() {
      // Prévia sem focáveis internos: o quadro inteiro é o item do Design System
      function still(html) {
        return html.replace(/ focusable/g, '');
      }
      const login =
        '<div class="ds-specimen ds-login focusable"' + a({ 'data-ds-title': 'App.LoginModal · escolha',
          'data-ds-desc': 'Painel --login-w (960) em --bg-elevated sobre --bg-dim. Perfil com senha sem sessão (ou "Adicionar perfil") abre aqui: Quick Connect ou Senha (teclado virtual embutido; ao adicionar, usuário e depois senha). Opções 420px; focada = --btn-focused-bg + scale 1.02; desligada = .is-disabled (opacity .45). BACK volta uma etapa; na 1ª, cancela.' }) + '>' +
          still(window.App.LoginModal.preview('choose', { message: 'Entre com a senha ou o Quick Connect' })) +
        '</div>' +
        '<div class="ds-specimen ds-login focusable"' + a({ 'data-ds-title': 'App.LoginModal · Quick Connect',
          'data-ds-desc': 'Código em 6 casas (--code-digit-w × --code-digit-h, --fs-code, tabular-nums), 3 + 3. Passos para aprovar no celular; status com ponto pulsando (só opacity). Confere a cada 3s (/QuickConnect/Connect); expirado → "Novo código".' }) + '>' +
          still(window.App.LoginModal.preview('qc', { mode: 'add' })) +
        '</div>';
      const locked = UI.profileTile({ Id: 'ds-lock', Name: 'Valeria', _needsLogin: true, _avatar: { initials: 'VA', color: '#5B2333' } },
        { 'data-ds-title': 'Perfil com cadeado', 'data-ds-desc': '.avatar__lock: perfil com senha e sem sessão neste aparelho (_needsLogin). Some quando o perfil entra (o token fica salvo). Fundo --btn-primary-bg; escondido no avatar sm.' }, 'md');
      const server = UI.settingsItem({ key: 'srv', icon: 'check', label: 'pianco', value: '192.168.1.167:8096', chevron: true },
        { 'data-ds-title': '.server-item.is-active', 'data-ds-desc': 'Servidor salvo (Ajustes › Servidor Jellyfin). Ativo: ✓ em --color-success; OK troca de servidor e abre Perfis. Vários servidores ficam em localStorage app.servers (D-107).' })
        .replace('settings-item focusable', 'settings-item server-item is-active focusable');
      return section('Acesso · login e servidores (8A)', 'Quick Connect e senha no App.LoginModal; contas ocultas por "Adicionar perfil"; vários servidores salvos.',
        zone('access-login', 'ds-stack', login) +
        zone('access-items', 'ds-row ds-gap-top', locked + '<div class="ds-access-server">' + server + '</div>'));
    }

    /** Fase 8B: modal de playlist, Curtir/Playlist nos Detalhes, sinopse focável. */
    function organizeSection() {
      function still(html) {
        return html.replace(/ focusable/g, '');
      }
      const rows = [
        { id: 'new', icon: 'plus', label: 'Nova playlist…' },
        { id: 'a', icon: 'playlist', label: 'Maratona de domingo', value: 'Nesta playlist', checked: true },
        { id: 'b', icon: 'playlist', label: 'Para ver com a família', value: '12 títulos' }
      ];
      const modal =
        '<div class="ds-specimen ds-choice focusable"' + a({ 'data-ds-action': 'choice-modal', 'data-ds-title': 'App.ChoiceModal',
          'data-ds-desc': 'Painel --choice-w (880) em --bg-elevated sobre --bg-dim. Linhas = itens de Ajustes (App.UI.settingsItem); marcada (.is-checked) troca o ícone por ✓ em --color-brand. Lista longa rola por transform (janela de 520px). Status em --color-brand. Não fecha sozinho: m.update(items) redesenha mantendo o foco. OK aqui abre o modal de verdade.' }) + '>' +
          still(window.App.ChoiceModal.preview({ title: 'Adicionar à playlist', subtitle: 'Duna: Parte Dois', items: rows })) +
        '</div>';
      const actions =
        UI.button({ label: 'Reproduzir', icon: 'play', variant: 'media', attrs: { 'data-ds-title': 'Detalhes · ações (8B)', 'data-ds-desc': 'Reproduzir · Minha Lista (+) · Curtir · Playlist · Visto. Radar (fora do servidor) esconde Curtir/Playlist; coleção esconde Playlist e Visto.' } }) +
        UI.button({ icon: 'check', iconOnly: true, variant: 'media-ghost', attrs: { 'data-ds-title': 'Minha Lista (IsFavorite)', 'data-ds-desc': 'Na Minha Lista: ícone ✓. Continua sendo o "favorito" do Jellyfin.' } }) +
        UI.button({ icon: 'thumbUp', iconOnly: true, variant: 'media-ghost', selected: true, attrs: { 'data-ds-title': 'Curtir (Likes) · curtido', 'data-ds-desc': 'D-116: separado da Minha Lista; grava UserData.Likes (/UserItems/{id}/Rating). Curtido = .is-selected. Os curtidos aparecem em Listas › Curtidos.' } }) +
        UI.button({ icon: 'playlist', iconOnly: true, variant: 'media-ghost', attrs: { 'data-ds-title': 'Adicionar à playlist', 'data-ds-desc': 'Abre o App.ChoiceModal com as playlists do Jellyfin (✓ = o título está nela; OK alterna) e "Nova playlist…" (teclado virtual).' } });
      const overview =
        '<p class="dview__overview clamp-3 focusable"' + a({ 'data-ds-action': 'overview', 'data-ds-title': '.dview__overview (sinopse cortada)',
          'data-ds-desc': 'Cortada em 3 linhas → entra no foco (↑ a partir dos botões). Destaque = fundo --media-chip-bg estendido por box-shadow + anel (o clamp tem overflow:hidden, que cortaria o ::after), sem escala. OK abre a sinopse inteira no App.TextModal.' }) + '>' +
          U.escape(DS_BIO) + '</p>';
      return section('Organização · playlists, curtir e sinopse (8B)', 'Listas no menu (Home com filter "lists": Curtidos + uma fila por playlist), Próximos Episódios na Home, coleções (BoxSets) como biblioteca e "Parte da coleção" nos Detalhes. Com muitas bibliotecas o menu rola (--sidebar-items-max).',
        zone('org-modal', 'ds-row', modal) +
        zone('org-items', 'ds-strip on-media ds-org', '<div class="btn-row">' + actions + '</div>' + overview));
    }

    /** Fase 8C: prévia ao buscar, capítulos, Cenas, pular segmentos, versões e Ajustes do Player. */
    function playerAdvSection() {
      const TRACK = 1224;
      const chapters = ['Abertura', 'O chamado', 'Encontro', 'Reviravolta', 'Confronto', 'Desfecho'];
      const ticks = chapters.slice(1).map(function (n, i) {
        return '<span class="player__chapter" style="transform:translate3d(' + Math.round((i + 1) / chapters.length * TRACK) + 'px,0,0)"></span>';
      }).join('');
      const scrub =
        '<div class="ds-adv-scrub focusable"' + a({ 'data-ds-title': 'Prévia ao buscar · capítulos',
          'data-ds-desc': '.player__preview: 320px acima do marcador, some 1,5s depois da última busca (só opacity). Imagem = recorte da grade Trickplay (translate3d no sprite) ou, sem trickplay, a miniatura do capítulo; sem nenhuma, fica só o aviso "+0:30". Capítulos: marcas .player__chapter (4px, --media-ink) no trilho e o nome do capítulo atual entre os tempos.' }) + '>' +
          '<div class="player__preview is-visible" style="transform:translate3d(354px,0,0)">' +
            '<div class="player__preview-frame"><img class="player__preview-img js-ds-adv-img" alt="" style="width:320px"></div>' +
            '<div class="player__preview-time tabular">20:10 · Encontro</div>' +
          '</div>' +
          '<div class="player__scrub is-demo"><div class="player__track"><div class="player__fill" style="transform:scaleX(0.42)"></div>' + ticks + '</div>' +
            '<div class="player__knob" style="transform:translate3d(514px,0,0)"></div></div>' +
          '<div class="player__times tabular"><span>20:10</span><span class="player__chapter-name ellipsis">Encontro</span><span>-27:50</span></div>' +
        '</div>';
      const buttons =
        UI.button({ label: 'Cenas', icon: 'scenes', variant: 'media-ghost', attrs: { 'data-ds-title': 'Cenas', 'data-ds-desc': 'Só aparece com 2+ capítulos. Abre a gaveta de cenas no lugar da barra; BACK fecha e devolve o foco aqui.' } }) +
        UI.button({ label: 'Pular abertura', icon: 'skipNext', variant: 'media', attrs: { 'data-ds-title': '.player__skip · abertura/resumo', 'data-ds-desc': 'MediaSegments do Jellyfin (Intro/Recap/Outro/Preview/Commercial). Flutua à direita mesmo com os controles ocultos; OK pula (também com os controles escondidos). Ajustes decidem: mostrar botão, pular sozinho (aviso "Abertura pulada") ou não mostrar.' } }) +
        UI.button({ label: 'Próximo episódio', icon: 'skipNext', variant: 'media', attrs: { 'data-ds-title': '.player__skip · créditos', 'data-ds-desc': 'Créditos/prévia com próximo episódio: o botão vira "Próximo episódio"; no modo automático abre o "A seguir". Sem próximo: "Pular créditos".' } });
      const scenes = '<div class="player__scenes-row">' + chapters.slice(0, 4).map(function (n, i) {
        return '<div class="scene-card focusable"' + a({ 'data-ds-title': '.scene-card · ' + n,
          'data-ds-desc': 'Gaveta "Cenas": 320×180 (miniatura do capítulo, fundo --media-chip-bg sem imagem), nome e início. A fila rola por transform; OK pula para a cena e fecha a gaveta.' }) + '>' +
          '<div class="scene-card__img"><img class="card__img js-ds-adv-img" alt=""></div>' +
          '<div class="scene-card__name ellipsis">' + U.escape(n) + '</div>' +
          '<div class="scene-card__time tabular">' + U.formatTimecode(i * 520) + '</div></div>';
      }).join('') + '</div>';
      function option(label, selected) {
        return '<div class="player__option' + (selected ? ' is-selected' : '') + '">' +
          '<span class="player__option-check">' + (selected ? I.get('check', { size: 24 }) : '') + '</span>' +
          '<span class="ellipsis">' + U.escape(label) + '</span></div>';
      }
      const panel =
        '<div class="ds-adv-panel focusable"' + a({ 'data-ds-title': '.player__panel',
          'data-ds-desc': 'Faixas vêm do PlaybackInfo; o padrão marcado é o que o Jellyfin escolheu pelas preferências da conta (D-124). Qualidade = o mesmo teto de Ajustes (D-130). Painel 1180px em 3 colunas; com 2+ versões do arquivo surge a 4ª coluna "Versão" (.has-versions: 1560px, colunas de 1/4). Na TV, trocar áudio/legenda/versão recarrega o HLS na mesma posição (legenda queimada); no PC a legenda de texto vira <track>.' }) + '>' +
          '<div class="player__panel is-open">' +
            '<h2 class="player__panel-title">Áudio, legendas e qualidade</h2>' +
            '<div class="player__panel-cols">' +
              '<div class="player__panel-col"><h3 class="player__panel-sub">Áudio</h3>' +
                option('Português · AC3 5.1 · Padrão', true) + option('Inglês · AAC Estéreo', false) + '</div>' +
              '<div class="player__panel-col"><h3 class="player__panel-sub">Legendas</h3>' +
                option('Desativadas', false) + option('Português · SRT · Forçada', true) + option('Inglês · PGS', false) + '</div>' +
              '<div class="player__panel-col"><h3 class="player__panel-sub">Qualidade</h3>' +
                option('Automática', true) + option('20 Mbps · 1080p', false) + option('6 Mbps · 720p', false) + '</div>' +
            '</div>' +
          '</div>' +
        '</div>';
      const prefs = window.App.PlayerPrefs;
      const settings = [
        { key: 'maxBitrate', icon: 'sliders', label: 'Qualidade máxima' },
        { key: 'skipIntro', icon: 'skipNext', label: 'Abertura e resumo' },
        { key: 'skipOutro', icon: 'skipNext', label: 'Créditos e prévia' }
      ].map(function (d) {
        return UI.settingsItem({ key: d.key, icon: d.icon, label: d.label, value: prefs.label(d.key), arrows: true },
          { 'data-ds-title': 'Ajustes · ' + d.label, 'data-ds-desc': 'App.PlayerPrefs (localStorage app.player.' + d.key + '). ←/→ ou OK trocam o valor em Ajustes; aqui é só a amostra. Qualidade máxima vale no HLS da TV (MaxStreamingBitrate); no PC o arquivo original toca direto.' });
      }).join('');
      return section('Player avançado (8C)', 'Trickplay, capítulos, Cenas, pular abertura/créditos (MediaSegments), faixas e versões pelo PlaybackInfo, e as preferências do Player em Ajustes. Tudo some sem dado do servidor.',
        zone('adv-scrub', 'ds-strip ds-player ds-adv', scrub) +
        zone('adv-buttons', 'ds-strip ds-player btn-row', buttons) +
        zone('adv-scenes', 'ds-strip ds-player ds-adv-scenes', scenes) +
        zone('adv-panel', 'ds-strip ds-player', panel) +
        zone('adv-settings', 'ds-settings ds-gap-top', settings));
    }

    /** Fase 8D: fila Explorar, barra do Explorar, filtros/histórico da Busca e logo oficial. */
    function discoverSection() {
      const tiles = [
        ['Todos os títulos', 'Abre o Explorar da biblioteca (rota browse) com todos os títulos.'],
        ['Me surpreenda', 'Sorteia um título ainda não visto da biblioteca e abre os Detalhes.'],
        ['Drama', 'Gênero do Jellyfin (/Genres com ParentId). Imagem do gênero quando existe; senão, gradiente na cor. Abre o Explorar já filtrado.']
      ].map(function (t, i) {
        return '<div class="card card--library focusable"' + a({ 'data-ds-title': 'Explorar · ' + t[0], 'data-ds-desc': t[1] + ' Card layout "library" (384×216).' }) + '>' +
          '<div class="card__frame on-media"><img class="card__img js-ds-genre" data-seed="' + i + '" alt=""><div class="card__shade"></div>' +
          '<div class="card__library-name clamp-2">' + U.escape(t[0]) + '</div></div></div>';
      }).join('');
      const bar =
        UI.button({ label: 'Ordem · A–Z', icon: 'sliders', variant: 'secondary', attrs: { 'data-ds-title': 'Explorar · Ordem', 'data-ds-desc': 'A–Z, Adicionados recentemente, Lançamento, Mais bem avaliados, Aleatória (App.ChoiceModal). A última fica em localStorage app.browse.sort.' } }) +
        UI.button({ label: 'Gênero · Todos', icon: 'scenes', variant: 'secondary', attrs: { 'data-ds-title': 'Explorar · Gênero', 'data-ds-desc': 'Lista os gêneros da biblioteca; ✓ no atual.' } }) +
        UI.button({ label: 'Mostrar · Não vistos', icon: 'check', variant: 'secondary', attrs: { 'data-ds-title': 'Explorar · Mostrar', 'data-ds-desc': 'Todos · Não vistos (IsPlayed=false) · Na Minha Lista (IsFavorite).' } }) +
        UI.button({ label: 'Me surpreenda', icon: 'shuffle', attrs: { 'data-ds-title': 'Explorar · Me surpreenda', 'data-ds-desc': 'Botão primário: sorteia com os filtros atuais (não vistos primeiro).' } });
      const filters = [['Tudo', 11], ['Filmes', 5], ['Séries', 2], ['Animes', 4]].map(function (f, i) {
        return '<div class="btn btn--secondary chip focusable' + (i === 1 ? ' is-selected' : '') + '"' + a({ 'data-ds-title': 'Busca · filtro ' + f[0],
          'data-ds-desc': '.chip (botão secundário de 56px) com .chip__count. Acima dos resultados; ↑ do "Melhor resultado" chega aqui. Filtra no aparelho o que a busca trouxe (servidor e Radar). Selecionado = .is-selected.' }) + '>' +
          '<span>' + f[0] + '</span><span class="chip__count">' + f[1] + '</span></div>';
      }).join('');
      const historyList = ['duna', 'rei leão'].map(function (h) {
        return UI.button({ label: h, variant: 'secondary', className: 'chip', attrs: { 'data-ds-title': 'Busca · busca recente (.chip)',
          'data-ds-desc': 'Com o campo vazio, abaixo do teclado ("Buscas recentes"). OK refaz a busca. Salva ao abrir um resultado (localStorage app.search.history, até 8). O X apaga o histórico. Gêneros do servidor usam o mesmo chip na coluna da direita.' } });
      }).join('') + UI.button({ icon: 'close', iconOnly: true, variant: 'secondary', className: 'chip', attrs: { 'data-ds-title': 'Busca · limpar histórico', 'data-ds-desc': 'Chip só com ícone (56×56).' } });
      const hit =
        '<div class="search-hit focusable"' + a({ 'data-ds-title': 'Busca · Melhor resultado (.search-hit)',
          'data-ds-desc': 'Card largo 912×300 sobre a arte (superfície de mídia), com logo oficial ou nome, meta e sinopse. Foco: escala --focus-scale-wide e anel afastado 8px (o anel colado sumia na arte escura no tema claro); as dicas ▶ Assistir · OK Detalhes aparecem só com foco. OK → Detalhes; ▶ toca (só do servidor).' }) + '>' +
          '<div class="search-hit__frame on-media">' +
            '<img class="search-hit__img js-ds-hit-img" alt="">' +
            '<div class="search-hit__shade"></div>' +
            '<div class="search-hit__body">' +
              '<div class="search-hit__eyebrow">Melhor resultado · <b>No Servidor</b></div>' +
              '<h3 class="search-hit__title js-ds-hit-title"></h3>' +
              '<div class="search-hit__meta js-ds-hit-meta"></div>' +
              '<p class="search-hit__overview clamp-2 js-ds-hit-overview"></p>' +
            '</div>' +
            '<div class="search-hit__hint"><span class="search-hit__key">' + I.get('play', { size: 18 }) + '</span><span>Assistir</span>' +
              '<span class="search-hit__key">OK</span><span>Detalhes</span></div>' +
          '</div>' +
        '</div>';
      const skeletons =
        '<div class="ds-skeleton focusable"' + a({ 'data-ds-title': 'Skeleton (.skeleton)',
          'data-ds-desc': 'Peças que pulsam só em opacity (--dur-skeleton) no lugar do conteúdo que carrega: .skeleton--title, .skeleton--line, .skeleton--poster e .skeleton-row. Onde: Home (Hero + fila), Explorar (grade), Busca (sugestões e "Buscando"), Novos Lançamentos, Pessoa (bio + fila) e logo oficial.' }) + '>' +
          '<span class="skeleton skeleton--title"></span>' +
          '<span class="skeleton skeleton--line ds-skeleton__line"></span>' +
          '<div class="skeleton-row">' + new Array(5).join('<span class="skeleton skeleton--poster"></span>') + '</div>' +
        '</div>' +
        '<div class="ds-strip on-media ds-logo-demo focusable"' + a({ 'data-ds-title': 'Skeleton da logo (.title-logo-skeleton)',
          'data-ds-desc': 'Enquanto a logo oficial carrega. Se a imagem falhar (ou passar de 6 s), entra o nome em texto — nunca o texto antes da logo.' }) + '>' +
          '<span class="skeleton title-logo-skeleton"></span>' +
        '</div>';
      const logo =
        '<div class="ds-strip on-media ds-logo-demo focusable"' + a({ 'data-ds-title': 'Logo oficial (.title-logo)',
          'data-ds-desc': 'App.UI.titleLogo(node, Api.getLogoUrl(item), texto): skeleton até a logo do Jellyfin carregar (ImageTags.Logo; episódio → logo da série); sem logo, o texto na hora; erro ou 6 s sem carregar, o texto. Limites --title-logo-w × --title-logo-h. Hero, Peek, Detalhes e Melhor resultado da Busca.' }) + '>' +
          '<h1 class="hero__title clamp-2 js-ds-logo">Carregando…</h1>' +
        '</div>';
      return section('Descoberta (8D)', 'Explorar por biblioteca (grade com Ordem · Gênero · Mostrar e Me surpreenda), Busca redesenhada (filtros com contagem, buscas recentes, Melhor resultado), logo oficial no lugar do título e skeletons de carregamento.',
        zone('disc-explore', 'ds-row', tiles) +
        zone('disc-bar', 'btn-row ds-gap-top', bar) +
        zone('disc-filters', 'btn-row ds-gap-top', filters) +
        zone('disc-history', 'btn-row ds-gap-top', historyList) +
        zone('disc-hit', 'ds-gap-top', hit) +
        zone('disc-logo', 'ds-gap-top', logo) +
        zone('disc-skeleton', 'ds-gap-top', skeletons));
    }

    /** 8E: tela de descanso (amostra estática a 50% + abrir de verdade + item de Ajustes). */
    function restSection() {
      const still =
        '<div class="ds-rest focusable"' + a({ 'data-ds-action': 'screensaver', 'data-ds-title': 'App.Screensaver (.screensaver)',
          'data-ds-desc': 'Tela de descanso: 1920×1080 em --z-screensaver (90), superfície de mídia (escura nos dois temas). Fundo (w1280, -webkit-optimize-contrast) com zoom lento, --media-overlay-bottom, logo oficial (--screensaver-logo-w × -h) ou nome, ClassInd + ano · gêneros · duração, relógio (--fs-page) e data no canto, logo do app. Dois slides compostos trocam só por opacity. Filmes do servidor por Api.browse com a sessão do perfil (o Jellyfin filtra bibliotecas e classificação). OK abre a de verdade.' }) + '>' +
          '<div class="ds-rest__frame"><div class="ds-rest__scale">' + window.App.Screensaver.preview() + '</div></div>' +
        '</div>';
      const open = UI.button({ label: 'Ver tela de descanso', icon: 'tv', attrs: { 'data-ds-action': 'screensaver', 'data-ds-title': 'Abrir a tela de descanso',
        'data-ds-desc': 'App.Screensaver.show({ preview: true }) — o mesmo que index.html#screensaver. Qualquer tecla fecha sem disparar a ação. Sem títulos (ou carregando): só a logo e o relógio.' } });
      const item = UI.settingsItem({ key: 'ds-rest', icon: 'tv', label: 'Tela de descanso', value: window.App.Screensaver.prefs.label('delay'), arrows: true },
        { 'data-ds-title': 'Ajustes · Tela de descanso', 'data-ds-desc': 'Desligada · 2 · 5 (padrão) · 10 · 15 min, em localStorage app.screensaver.delay. Não abre em Perfis, no Servidor Jellyfin, com o login aberto nem com o Player tocando (screen.keepAwake()).' });
      const sleep =
        '<div class="ds-strip on-media ds-sleep focusable"' + a({ 'data-ds-title': 'Player · Reprodução encerrada (.player__sleep)',
          'data-ds-desc': 'D-151: 15 min pausado → o Player relata o fim (/Sessions/Playing/Stopped) e solta o vídeo; fica a arte do título, a barra na posição e este cartão (960px, --player-panel-bg, --radius-panel, ícone em --media-accent-soft). OK/▶ retoma de onde parou (PlaybackInfo novo, sessão nova); BACK sai; as demais teclas não fazem nada. A tela de descanso pode abrir por cima.' }) + '>' +
          '<div class="player__sleep is-open">' +
            '<div class="player__sleep-icon">' + I.get('pause', { size: 40 }) + '</div>' +
            '<div class="player__sleep-body">' +
              '<div class="player__sleep-title">Reprodução encerrada</div>' +
              '<p class="player__sleep-text">O vídeo ficou pausado por 15 minutos, então a sessão foi encerrada no servidor. A posição está salva.</p>' +
              '<div class="player__sleep-hint"><span class="player__sleep-key">OK</span><span>Continuar de 42:10</span>' +
                '<span class="player__sleep-key">BACK</span><span>Sair</span></div>' +
            '</div>' +
          '</div>' +
        '</div>';
      return section('Tela de descanso (8E)', 'Depois de um tempo sem teclas, filmes do servidor em tela cheia com um relógio. Qualquer tecla volta para onde o usuário estava.',
        zone('rest', 'ds-row', still + '<div class="ds-rest__side">' + open + '</div>') +
        zone('rest-settings', 'ds-gap-top ds-rest__settings', item) +
        zone('rest-sleep', 'ds-gap-top', sleep));
    }

    function mediaSection() {
      const body =
        '<div class="ds-media-frame focusable"' + a({ 'data-ds-title': 'Superfície de mídia',
          'data-ds-desc': '.media + .media__img + .media__shade--left/--bottom. Sempre escura (D-01). Para focar, envolva num contêiner .focusable sem overflow.' }) + '>' +
          '<div class="media on-media">' +
            '<img class="media__img js-media-img" alt="">' +
            '<div class="media__shade media__shade--left"></div>' +
            '<div class="media__shade media__shade--bottom"></div>' +
            '<div class="ds-media__content">' +
              '<div class="badge-row js-media-badge"></div>' +
              '<div class="ds-media__title clamp-2 js-media-title">Carregando…</div>' +
              '<div class="ds-media__meta js-media-meta"></div>' +
              '<div class="ds-media__overview clamp-3 js-media-overview"></div>' +
              '<div class="btn-row">' +
                UI.button({ label: 'Reproduzir', icon: 'play', variant: 'media', focusable: false }) +
                UI.button({ icon: 'plus', iconOnly: true, variant: 'media-ghost', focusable: false }) +
                UI.button({ icon: 'info', iconOnly: true, variant: 'media-ghost', focusable: false }) +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>';
      return section('Superfície de mídia', 'Base de Hero, Peek, Detalhes e cards editoriais.', zone('media', '', body));
    }

    function motionSection() {
      const rows = MOTION.map(function (m) {
        return '<div class="ds-motion focusable"' + a({ 'data-ds-title': m[0], 'data-ds-token': m[0], 'data-ds-desc': m[1] + ' Easing: --ease-out.' }) + '>' +
          '<div class="ds-motion__label"><span>' + m[0].replace(/^--/, '') + '</span><span class="js-ds-value" data-token="' + m[0] + '"></span></div>' +
          '<div class="ds-motion__track"><div class="ds-motion__dot" style="transition-duration:var(' + m[0] + ')"></div></div>' +
          '</div>';
      }).join('');
      return section('Movimento', 'Foque uma linha para ver a duração. Só transform/opacity são animados.', zone('motion', '', rows));
    }

    function template() {
      return '' +
        '<div class="ds-content js-content">' +
          '<header class="ds-header">' +
            '<div class="wip__eyebrow">Ferramenta de desenvolvimento · v' + U.escape(window.App.VERSION) + '</div>' +
            '<h1 class="ds-title">Design System</h1>' +
            '<p class="ds-subtitle">Tokens lidos ao vivo de css/tokens.css. Navegue pelas setas: o painel à direita mostra o item focado. ← na borda ou BACK abrem o menu.</p>' +
          '</header>' +
          themeSection() +
          brandSection() +
          COLOR_GROUPS.map(colorSection).join('') +
          typeSection() +
          spacingSection() +
          buttonsSection() +
          badgesSection() +
          iconsSection() +
          cardsSection() +
          homeSection() +
          detailsSection() +
          playerSection() +
          phase5Section() +
          profilesSection() +
          accessSection() +
          organizeSection() +
          playerAdvSection() +
          discoverSection() +
          restSection() +
          mediaSection() +
          motionSection() +
        '</div>' +
        '<aside class="ds-inspector">' +
          '<div class="ds-inspector__eyebrow">Inspecionar</div>' +
          '<div class="ds-inspector__chip js-ins-chip is-hidden"></div>' +
          '<div class="ds-inspector__title js-ins-title">—</div>' +
          '<div class="ds-inspector__value js-ins-value"></div>' +
          '<div class="ds-inspector__desc js-ins-desc"></div>' +
          '<div class="ds-inspector__sep"></div>' +
          '<div class="ds-inspector__row"><span>Tema</span><b class="js-ins-theme"></b></div>' +
          '<div class="ds-inspector__row"><span>Última tecla</span><b class="js-ins-key">—</b></div>' +
          '<div class="ds-inspector__row"><span>Foco</span><b class="js-ins-focus">—</b></div>' +
        '</aside>';
    }

    /* ------------------------- Valores ao vivo ------------------------- */

    function refreshValues() {
      U.qsa('.js-ds-value', content).forEach(function (el) {
        el.textContent = cssVar(el.getAttribute('data-token'));
      });
      U.qsa('.js-ds-type', content).forEach(function (el) {
        el.textContent = el.getAttribute('data-name') + ' · ' + cssVar(el.getAttribute('data-fs')) +
          ' / ' + cssVar(el.getAttribute('data-fw')) + ' / ' + cssVar(el.getAttribute('data-lh'));
      });
      const dark = window.App.Theme.isDark();
      U.qsa('[data-theme-value]', content).forEach(function (el) {
        el.classList.toggle('is-selected', el.getAttribute('data-theme-value') === (dark ? 'dark' : 'light'));
      });
      U.qsa('.js-ds-theme-icon', content).forEach(function (el) {
        el.innerHTML = I.get(dark ? 'moon' : 'sun', { size: 24 });
      });
      ins.theme.textContent = dark ? 'Escuro' : 'Claro';
      const current = window.App.Focus.current();
      if (current.el && content.contains(current.el)) {
        inspect(current.el);
      }
    }

    function inspect(el) {
      const token = el.getAttribute('data-ds-token');
      const isColor = el.getAttribute('data-ds-kind') === 'color';
      ins.title.textContent = el.getAttribute('data-ds-title') || el.getAttribute('data-label') || '—';
      ins.value.textContent = token ? token + ': ' + cssVar(token) : (el.getAttribute('data-ds-value') || '');
      ins.desc.textContent = el.getAttribute('data-ds-desc') || '';
      ins.chip.style.background = isColor ? 'var(' + token + ')' : '';
      ins.chip.classList.toggle('is-hidden', !isColor);
    }

    /* ------------------------------ Dados ------------------------------ */

    function loadData() {
      const token = guard.next();
      Promise.all([
        Api.getProfiles(),
        Api.getHomeSections(window.App.Session.userId(), 'all'),
        Api.getFeatured(window.App.Session.userId(), 'all')
      ]).then(function (r) {
        if (!guard.isCurrent(token) || !root) {
          return;
        }
        // Perfis (mesmo componente da tela de Perfis)
        U.qs('.js-profiles', content).innerHTML = r[0].map(function (p) {
          return UI.profileTile(p, { 'data-ds-title': 'Avatar · ' + p.Name,
            'data-ds-desc': 'App.UI.profileTile(profile). 220×220; emoji ou iniciais sobre a cor do perfil.' });
        }).join('') + UI.addProfileTile({ 'data-ds-title': 'Adicionar perfil', 'data-ds-desc': 'App.UI.addProfileTile(). Abre o App.LoginModal em modo "add" (conta oculta por Quick Connect ou usuário e senha — 8A).' });

        // Cards: 3 pôsteres reais + 1 placeholder gerado (modo offline)
        const posters = (r[1].find(function (s) { return s.layout === 'poster'; }) || { items: [] }).items.slice(0, 3);
        const cards = U.qs('.js-cards', content);
        U.empty(cards);
        posters.forEach(function (item) {
          cards.appendChild(UI.posterCard(item, { 'data-ds-title': '.card.card--poster · ' + item.Name,
            'data-ds-desc': 'App.UI.posterCard(item). Imagem pedida a 384px; fallback para placeholder gerado.' }));
        });
        if (posters[0]) {
          const ph = U.el('div', 'card card--poster focusable', { 'data-ds-title': 'Placeholder gerado',
            'data-ds-desc': 'App.Api.getPlaceholderUrl(item): SVG com gradiente na cor do item + título. Usado offline e como fallback.' });
          const img = U.el('img', 'card__img', { alt: '', width: 256, height: 384 });
          ph.appendChild(img);
          cards.appendChild(ph);
          U.setImage(img, Api.getPlaceholderUrl(posters[0], 'Primary', { width: 384 }));
        }

        // Hero real (miniatura) + filas da Home com os mesmos componentes
        const sections = r[1];
        const byId = function (id) {
          return (sections.find(function (s) { return s.id === id; }) || { items: [] }).items;
        };
        if (r[2].length) {
          hero = window.App.Hero.create({
            items: r[2],
            onPlay: function (it) { window.App.Toast.show('▶ ' + it.Name + ' (Player na Fase 6)'); },
            onInfo: function (it) { window.App.Toast.show(it.Name + ' (Detalhes na Fase 4)'); }
          });
          U.qs('.js-ds-hero', content).appendChild(hero.el);
          // Amostra da tela de descanso com o 1º destaque
          const rest = r[2][0];
          const art = Api.getBackdropImage(rest, { width: 1280 });
          U.setImage(U.qs('.js-ss-img', content), art.url, art.fallback);
          UI.titleLogo(U.qs('.js-ss-title', content), Api.getLogoUrl(rest, 640), rest.Name || '');
          U.qs('.js-ss-meta', content).innerHTML = window.App.Screensaver.metaHtml(rest);
        }
        mountRow('.js-ds-resume', {
          id: 'ds-resume', layout: 'resume', items: byId('resume').slice(0, 3),
          title: '.card.card--resume', desc: 'Carousel layout "resume". Foco: largura 534 + imagem 16:9 em crossfade + rótulo + legenda.'
        });
        Api.getLibraries().then(function (libs) {
          if (!guard.isCurrent(token) || !root) {
            return;
          }
          mountRow('.js-ds-libraries', {
            id: 'ds-libraries', layout: 'library', items: libs.slice(0, 4),
            title: '.card.card--library', desc: 'Carousel layout "library". Api.getLibraries() → /UserViews (recuo /Users/{id}/Views), só bibliotecas de vídeo.'
          });
        }, function () {
          U.qs('.js-ds-libraries', content).innerHTML = '<div class="ds-loading">Sem bibliotecas neste provider.</div>';
        });
        mountRow('.js-ds-editorial', {
          id: 'ds-editorial', layout: 'editorial', items: byId('cinema-night').slice(0, 1).concat(byId('radar').slice(0, 1)),
          title: '.card.card--editorial', desc: 'Carousel layout "editorial". Itens externos ganham selo de origem e status.'
        });

        // Detalhes: DetailsView real (o contêiner é o focável; a view não recebe foco aqui)
        const peekItem = byId('cinema-night')[1] || r[2][0];
        if (peekItem) {
          dsView = window.App.DetailsView.create({ item: peekItem });
          U.qs('.js-ds-peek-scale', content).appendChild(dsView.el);
          dsView.loadBackdrop();
          dsView.load();
        }
        const movie = byId('cinema-night')[0] || r[2][0];
        if (movie) {
          Api.getExtras(movie.Id).then(function (ex) {
            if (!guard.isCurrent(token) || !root) {
              return;
            }
            mountRow('.js-ds-extras', {
              id: 'ds-extras', layout: 'extra', items: ex.trailers.concat(ex.extras).slice(0, 3),
              title: '.card.card--extra', desc: 'Carousel layout "extra". Trailers (locais ou YouTube) e conteúdo bônus do servidor.'
            });
          });
          const info = Api.getMediaInfo(movie);
          const box = U.qs('.js-ds-mediainfo', content);
          box.innerHTML = info ? '<div class="mediainfo focusable"' + a({ 'data-ds-title': '.mediainfo', 'data-ds-desc': 'Colunas de 25%: rótulo em negrito + valor (ellipsis). Fundo --media-chip-bg sobre superfície escura.' }) + '>' +
            '<div class="mediainfo__title">' + U.escape(info.title) + '</div><div class="mediainfo__cols">' +
            [['Arquivo', info.file], ['Vídeo', info.video], ['Áudio', info.audio[0] || []]].map(function (c) {
              return c[1].length ? '<div class="mediainfo__col"><h3 class="mediainfo__head">' + c[0] + '</h3>' + c[1].map(function (p) {
                return '<div class="mediainfo__row"><span class="mediainfo__label">' + U.escape(p[0]) + '</span><span class="mediainfo__value">' + U.escape(p[1]) + '</span></div>';
              }).join('') + '</div>' : '';
            }).join('') + '</div></div>' : '';
        }
        const kb = window.App.Keyboard.create({ idPrefix: 'ds-kb', value: 'Rei' });
        kb.el.querySelectorAll('.focusable').forEach(function (k) {
          k.setAttribute('data-ds-title', '.kb__key / .kb__action');
          k.setAttribute('data-ds-desc', 'Tecla 72×64 (--radius-sm, --bg-surface). Focada: --color-brand. Ações: ⇧, 123/ABC, Espaço, Apagar, Limpar (e Concluído no modal).');
        });
        const kbBox = U.qs('.js-ds-keyboard', content);
        U.empty(kbBox);
        kbBox.appendChild(kb.el);

        mountRow('.js-ds-cast', {
          id: 'ds-cast', layout: 'cast', items: (r[2][0] && r[2][0].People) || [],
          title: '.card.card--cast', desc: 'Carousel layout "cast". Foto circular; papel abaixo (ou "Direção").'
        });
        Api.getReleases().then(function (groups) {
          if (!guard.isCurrent(token) || !root) {
            return;
          }
          const target = U.qs('.js-ds-releases', content);
          U.empty(target);
          const today = groups[0].items;
          [today[0], today.find(function (e) { return e.item._source !== 'server'; })].filter(Boolean).forEach(function (entry) {
            target.appendChild(UI.releaseCard(entry, { 'data-ds-title': '.release-card · ' + entry.item.Name,
              'data-ds-desc': 'Origem: "No Servidor" (--color-brand-soft) ou "Radar TMDB/AniList" (contorno). Focado: --bg-elevated + anel + scale 1.02.' }));
          });
        });
        // Amostra fixa do mock (sr-001 não existe no Jellyfin: pedir ao servidor dava 400)
        window.App.MockProvider.getEpisodes('sr-001').then(function (eps) {
          if (!guard.isCurrent(token) || !root) {
            return;
          }
          mountRow('.js-ds-episodes', {
            id: 'ds-episodes', layout: 'episode', items: eps.slice(4, 7),
            title: '.card.card--episode', desc: 'Carousel layout "episode". Visto → selo; em andamento → barra de progresso e tempo restante.'
          });
        });

        // Superfície de mídia com o primeiro destaque
        const item = r[2][0];
        if (item) {
          const src = Api.getImage(item, 'Backdrop', { width: 960 });
          U.setImage(U.qs('.js-media-img', content), src.url, src.fallback);
          // 8C: a prévia e as cenas usam o mesmo fundo como miniatura
          U.qsa('.js-ds-adv-img', content).forEach(function (img) {
            U.setImage(img, src.url, src.fallback);
          });
          // 8D: gêneros com o fundo dos destaques; logo oficial do 1º destaque (ou o texto)
          U.qsa('.js-ds-genre', content).forEach(function (img) {
            const it = r[2][Number(img.getAttribute('data-seed'))] || item;
            const g = Api.getImage(it, 'Backdrop', { width: 576 });
            U.setImage(img, g.url, g.fallback);
          });
          const withLogo = r[2].filter(function (f) { return !!Api.getLogoUrl(f); })[0] || item;
          UI.titleLogo(U.qs('.js-ds-logo', content), Api.getLogoUrl(withLogo, 640), withLogo.Name);
          // Melhor resultado da Busca com o mesmo título
          const hs = Api.getImage(withLogo, 'Backdrop', { width: 960 });
          U.setImage(U.qs('.js-ds-hit-img', content), hs.url, hs.fallback);
          UI.titleLogo(U.qs('.js-ds-hit-title', content), Api.getLogoUrl(withLogo, 480), withLogo.Name);
          U.qs('.js-ds-hit-meta', content).textContent = Api.getMetaLine(withLogo);
          U.qs('.js-ds-hit-overview', content).textContent = withLogo.Overview || '';
          U.qs('.js-media-badge', content).innerHTML = item._badge ? '<span class="badge badge--new">' + U.escape(item._badge) + '</span>' : '';
          U.qs('.js-media-title', content).textContent = item.Name;
          U.qs('.js-media-meta', content).innerHTML = '<span>' + U.escape(Api.getMetaLine(item)) + '</span>' +
            UI.ratingBadge(item.OfficialRating) + UI.techBadges(item);
          U.qs('.js-media-overview', content).textContent = item.Overview;
        }
      }).catch(function (err) {
        window.App.Toast.show('Design System: erro ao carregar dados — ' + err.message);
      });
    }

    /** Fila real (App.Carousel) sem safe area, só para exibição dos cards. */
    function mountRow(selector, cfg) {
      const target = U.qs(selector, content);
      const row = window.App.Carousel.create({
        id: cfg.id,
        layout: cfg.layout,
        items: cfg.items,
        padded: false,
        viewportWidth: 1288
      });
      row.cards.forEach(function (card) {
        card.setAttribute('data-ds-title', cfg.title + ' · ' + card.getAttribute('data-label'));
        card.setAttribute('data-ds-desc', cfg.desc);
      });
      U.empty(target);
      target.appendChild(row.el);
      row.activate();
    }

    /* ---------------------------- Ciclo de vida ------------------------- */

    /** Demonstração viva do App.ChoiceModal (OK alterna o ✓; nada é salvo). */
    function openChoiceDemo() {
      const names = ['Maratona de domingo', 'Para ver com a família', 'Clássicos', 'Animes da temporada', 'Documentários', 'Terror de sexta', 'Rever um dia'];
      const state = names.map(function (n, i) { return i === 0; });
      function rows() {
        return [{ id: 'new', icon: 'plus', label: 'Nova playlist…', muted: true }].concat(names.map(function (n, i) {
          return { id: 'p' + i, icon: 'playlist', label: n, value: state[i] ? 'Nesta playlist' : '', checked: state[i], index: i };
        }));
      }
      window.App.ChoiceModal.open({
        title: 'Adicionar à playlist',
        subtitle: 'Demonstração · nada é salvo',
        items: rows(),
        onSelect: function (row, index, m) {
          if (row.id === 'new') {
            m.setStatus('Na tela de Detalhes, abre o teclado virtual para o nome.');
            return;
          }
          state[row.index] = !state[row.index];
          m.update(rows());
          m.setStatus(state[row.index] ? 'Adicionado a "' + row.label + '"' : 'Removido de "' + row.label + '"');
        }
      });
    }

    function buildZones() {
      return ZONES.map(function (def, i) {
        const container = U.qs('[data-zone="' + def.id + '"]', content);
        const isHero = def.id === 'hero';
        return {
          id: def.id,
          orientation: def.orientation,
          columns: def.columns || 1,
          section: container ? container.closest('.ds-section') : null,
          nav: isHero ? { right: function () { if (hero) { hero.next(); } return true; } } : null,
          // A miniatura da DetailsView tem botões focáveis por dentro: só o quadro conta
          items: function () {
            if (!container) {
              return [];
            }
            return U.qsa(def.id === 'peek-card' ? '.js-ds-peek' : '.focusable', container);
          },
          onFocus: function (el, index, z) {
            inspect(el);
            ins.focus.textContent = z.id + '[' + index + ']';
            if (i === 0) {
              scroller.reset();
            } else {
              scroller.follow(el, z.section);
            }
          },
          onSelect: function (el, index, z) {
            if (isHero && hero) {
              hero.zone.onSelect(el, index, z);
              return;
            }
            const theme = el.getAttribute('data-theme-value');
            if (theme) {
              window.App.Theme.set(theme);
            }
            if (el.getAttribute('data-ds-action') === 'text-modal') {
              window.App.TextModal.open({ title: 'Ana Souza', subtitle: 'Biografia', text: DS_BIO });
            }
            if (el.getAttribute('data-ds-action') === 'overview') {
              window.App.TextModal.open({ title: 'Duna: Parte Dois', subtitle: 'Sinopse', text: DS_BIO });
            }
            if (el.getAttribute('data-ds-action') === 'choice-modal') {
              openChoiceDemo();
            }
            if (el.getAttribute('data-ds-action') === 'screensaver') {
              window.App.Screensaver.show({ preview: true });
            }
          }
        };
      });
    }

    function mount(container) {
      root = container;
      root.classList.add('ds-screen');
      root.innerHTML = template();
      content = U.qs('.js-content', root);
      ins = {
        chip: U.qs('.js-ins-chip', root),
        title: U.qs('.js-ins-title', root),
        value: U.qs('.js-ins-value', root),
        desc: U.qs('.js-ins-desc', root),
        theme: U.qs('.js-ins-theme', root),
        key: U.qs('.js-ins-key', root),
        focus: U.qs('.js-ins-focus', root)
      };

      scroller = window.App.Scroller.create(content, {
        onChange: function (offset) {
          window.App.Sidebar.setPillVisible(offset < 40);
        }
      });

      unsubscribers.push(window.App.Events.on('theme:change', refreshValues));
      unsubscribers.push(window.App.Input.addObserver(function (info) {
        ins.key.textContent = info.action + ' · ' + info.keyName;
      }));

      window.App.Focus.pushLayer('screen', buildZones(), {
        initialZone: 'theme',
        onEdge: function (dir) {
          if (dir === 'UP' || dir === 'LEFT') {
            window.App.Sidebar.open();
          }
        }
      });

      refreshValues();
      loadData();
    }

    function unmount() {
      guard.cancel();
      if (hero) {
        hero.destroy();
        hero = null;
      }
      if (dsView) {
        dsView.destroy();
        dsView = null;
      }
      unsubscribers.forEach(function (off) { off(); });
      unsubscribers = [];
      window.App.Sidebar.setPillVisible(true);
      root = null;
      content = null;
    }

    function onBack() {
      window.App.Sidebar.open();
      return true;
    }

    return {
      mount: mount,
      unmount: unmount,
      onBack: onBack
    };
  }

  return { create: create };
})();
