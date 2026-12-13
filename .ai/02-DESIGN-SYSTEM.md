# 02 — Design System

> Toda decisão visual sai daqui. CSS de componentes/telas usa **apenas tokens** (`var(--...)`). Restrições técnicas de CSS: ver `01-TIZEN-CONSTRAINTS.md`.

## 1. Estética

- **Fluidez + minimalismo cinematográfico estilo Apple TV:** arte em tela cheia, gradientes suaves para leitura, painéis flutuantes arredondados, foco que "levanta" o item, poucos elementos por vez.
- **Identidade TV Piancó (desde 30/11, D-100/D-101):** verde `#194B32` (principal) e verde-claro `#D0E4AE` (secundária) como cores de marca e de foco; logo própria em SVG (tela de TV com ▶ e o rio Piancó em onda). Da Crunchyroll ficam os pôsteres limpos (só a arte) e o calendário de lançamentos organizado.
- Regras de ouro:
  1. A arte é a protagonista; texto só onde ajuda a decidir.
  2. O foco tem que ser óbvio a 3 metros de distância.
  3. Movimento curto, suave e interrompível — nunca decorativo.
  4. Nada de bordas/linhas desnecessárias; separar por espaço, não por traço.

## 2. Sistema de temas

- Controlado por atributo no `<html>`: `data-theme="light"` (**padrão** — D-16) ou `data-theme="dark"`.
- Todos os tokens vivem em `css/tokens.css`: `:root` (tokens neutros/de marca), `:root, html[data-theme="light"]` (claro como padrão) e `html[data-theme="dark"]`.
- **Referência viva:** a tela **Design System** (rota `design-system`, item "Design System" no menu lateral em modo dev, ou abrir `index.html#design-system`) mostra todos os tokens com valores lidos ao vivo, os componentes reais e um inspetor do item focado. **Todo componente novo deve ser adicionado a ela** (`js/screens/designSystem.js`).
- `js/core/theme.js` aplica o tema salvo em `localStorage['app.theme']` **antes do primeiro paint** (script síncrono no `<head>`), evitando flash.
- Troca de tema é instantânea (sem transição de cores em massa — repintar a tela inteira com `transition` custa caro na TV).

### 2.1 Superfícies de mídia (regra importante)

Áreas com arte de fundo (Hero, Peek, Detalhes, cards editoriais) usam **sempre** overlay escuro e texto claro, **nos dois temas** — é assim que Apple TV e Crunchyroll garantem legibilidade sobre imagens. Para isso existem tokens `--media-*` que não mudam com o tema. O tema claro afeta fundos de app, painéis, listas, Ajustes, Lançamentos e Perfis.

## 3. Paleta

### 3.1 Marca TV Piancó — os papéis invertem por tema (D-101)

Paleta fixa (em `:root`): `--brand-green: #194B32`, `--brand-green-hover: #236343`, `--brand-lime: #D0E4AE`, `--brand-lime-hover: #E2F0CA`, `--brand-ink: #102B1D`; `--color-accent-gold: #FAB818` (selos especiais, `--color-on-gold: #12141A`); `--color-on-color: #FFFFFF` (texto sobre avatares coloridos e o selo verde de sucesso — **não** usar `--color-on-brand` para isso).

Papéis de marca por tema (no claro o verde-escuro protagoniza; no escuro o verde-claro, para manter contraste alto sobre `#0B0C10`):

| Token                     | Claro (padrão)                 | Escuro                        | Uso |
|---------------------------|--------------------------------|-------------------------------|-----|
| `--color-brand`           | `#194B32`                      | `#D0E4AE`                     | Progresso, selo "No Servidor", seção ativa do menu, função na Pessoa, cursor do teclado |
| `--color-brand-hover`     | `#236343`                      | `#E2F0CA`                     | Variação de brilho sobre marca |
| `--color-brand-secondary` | `#D0E4AE`                      | `#194B32`                     | Apoio (detalhes da logo) |
| `--color-brand-soft`      | `rgba(208, 228, 174, 0.45)`    | `rgba(25, 75, 50, 0.55)`      | Fundo de chips/selos/selecionado, com texto `--color-brand` |
| `--color-focus-ring`      | `#194B32`                      | `#D0E4AE`                     | Anel de foco |
| `--color-on-brand`        | `#FFFFFF`                      | `#102B1D`                     | Texto sobre `--color-brand` (tecla focada, "Concluído") |
| `--btn-focused-bg`        | `#194B32`                      | `#D0E4AE`                     | Botão focado |
| `--btn-focused-text`      | `#FFFFFF`                      | `#102B1D`                     | Texto do botão focado |

### 3.1.1 Acento sobre superfícies de mídia (sempre escuras — D-101)

Hero, Peek, Detalhes, Player e a moldura dos cards com arte (`.on-media`) são escuros nos dois temas. Ali o verde-escuro puro **nunca** vira anel fino ou barra (some sobre o preto). Tokens fixos:

| Token                  | Valor                      | Uso |
|------------------------|----------------------------|-----|
| `--media-accent`       | `#D0E4AE`                  | Anel de foco, botão focado, progresso (cards, Detalhes, barra do Player), spinner |
| `--media-accent-hover` | `#E2F0CA`                  | Brilho do acento |
| `--media-accent-ink`   | `#102B1D`                  | Texto sobre o acento |
| `--media-accent-deep`  | `#194B32`                  | Verde-escuro só em áreas grandes |
| `--media-accent-soft`  | `rgba(25, 75, 50, 0.6)`    | Selecionado sobre mídia (temporada ativa, selo "No Servidor") |

Implementação: em `components.css`, `.on-media, .dview, .peek, .player, .hero` **redefinem** os papéis de marca (`--color-brand`, `--color-focus-ring`, `--btn-focused-*`, `--color-on-brand`, `--color-brand-soft`…) com os `--media-accent*`. Os componentes continuam usando os mesmos tokens; não há regra duplicada por componente. O anel de um card fica no `::after` do card (fora da moldura `.on-media`), então cards em fundo claro mantêm o anel do tema.

### 3.2 Dark Mode — `data-theme="dark"` (alternativo)

| Token                  | Valor                        |
|------------------------|------------------------------|
| `--bg-app`             | `#0B0C10`                    |
| `--bg-surface`         | `#14161D`                    |
| `--bg-elevated`        | `#1D202A`                    |
| `--bg-glass`           | `rgba(20, 22, 29, 0.92)` (vidro simulado, sem `backdrop-filter`) |
| `--border-subtle`      | `rgba(255, 255, 255, 0.12)`  |
| `--text-primary`       | `#F5F7FA`                    |
| `--text-secondary`     | `#A6ACB8`                    |
| `--text-muted`         | `#6E7482`                    |
| `--btn-primary-bg`     | `#F5F7FA`                    |
| `--btn-primary-text`   | `#0B0C10`                    |
| `--btn-focused-bg`     | `#D0E4AE` (ver §3.1)         |
| `--btn-focused-text`   | `#102B1D`                    |

### 3.3 Light Mode — `data-theme="light"` (padrão)

| Token                  | Valor                        |
|------------------------|------------------------------|
| `--bg-app`             | `#ECEEF2` (off-white confortável para TV) |
| `--bg-surface`         | `#FFFFFF`                    |
| `--bg-elevated`        | `#E2E5EC`                    |
| `--bg-glass`           | `rgba(255, 255, 255, 0.98)` (quase opaco: o texto branco do Hero não vaza atrás do menu) |
| `--border-subtle`      | `rgba(15, 18, 25, 0.12)`     |
| `--text-primary`       | `#12141A`                    |
| `--text-secondary`     | `#4E5463`                    |
| `--text-muted`         | `#7A8191`                    |
| `--btn-primary-bg`     | `#12141A`                    |
| `--btn-primary-text`   | `#FFFFFF`                    |
| `--btn-focused-bg`     | `#194B32` (ver §3.1)         |
| `--btn-focused-text`   | `#FFFFFF`                    |

### 3.4 Tokens derivados (complementares — definir em `tokens.css`)

| Token                    | Escuro                        | Claro                         | Uso |
|--------------------------|-------------------------------|-------------------------------|-----|
| `--bg-dim`               | `rgba(0, 0, 0, 0.62)`         | `rgba(10, 12, 16, 0.45)`      | Escurecer a tela atrás do Peek/Sidebar |
| `--bg-placeholder`       | `#1D202A`                     | `#D5D9E1`                     | Card sem imagem carregada |
| `--progress-track`       | `rgba(255, 255, 255, 0.22)`   | `rgba(15, 18, 25, 0.18)`      | Trilho da barra de progresso |
| `--shadow-focus`         | `0 18px 40px rgba(0, 0, 0, 0.55)` | `0 18px 40px rgba(15, 18, 25, 0.28)` | Sombra estática do `::after` de foco |
| `--shadow-focus-soft`    | `0 10px 24px rgba(0, 0, 0, 0.4)`  | `0 8px 20px rgba(15, 18, 25, 0.12)`  | Foco de caixas largas e claras (biografia da Pessoa) |
| `--bg-elevated-clear`    | `rgba(29, 32, 42, 0)`         | `rgba(226, 229, 236, 0)`      | `--bg-elevated` transparente (fim de gradiente; `transparent` puxaria para o cinza no Chromium 56) |
| `--shadow-panel`         | `0 24px 60px rgba(0, 0, 0, 0.5)`  | `0 24px 60px rgba(15, 18, 25, 0.2)`  | Sidebar aberta, painéis flutuantes |
| `--screen-glow`          | radial branco 7%              | radial branco 95%             | Brilho central estático (Perfis, telas "em breve") |

Neutros adicionais: `--color-on-color: #FFFFFF`, `--color-on-gold: #12141A`, `--font-mono` (valores no Design System), `--ds-checker` (xadrez atrás de cores translúcidas, só na ferramenta).

Superfícies de mídia (iguais nos dois temas):

| Token                      | Valor |
|----------------------------|-------|
| `--media-text-primary`     | `#F5F7FA` |
| `--media-text-secondary`   | `rgba(245, 247, 250, 0.78)` |
| `--media-overlay-left`     | `linear-gradient(90deg, rgba(11, 12, 16, 0.88) 0%, rgba(11, 12, 16, 0.55) 38%, rgba(11, 12, 16, 0) 70%)` |
| `--media-overlay-bottom`   | `linear-gradient(0deg, rgba(11, 12, 16, 0.92) 0%, rgba(11, 12, 16, 0.4) 35%, rgba(11, 12, 16, 0) 60%)` |
| `--media-chip-bg`          | `rgba(255, 255, 255, 0.16)` |

> Contraste (D-101): branco sobre `#194B32` ≈ 10:1; `#102B1D` sobre `#D0E4AE` ≈ 11:1; `#194B32` sobre `#ECEEF2` ≈ 9:1; `#D0E4AE` sobre `#0B0C10` ≈ 14:1 — todos acima de AA para texto pequeno. A única combinação proibida é `#194B32` como linha fina/barra sobre fundo escuro (≈ 2:1): sobre mídia use `--media-accent`.

## 4. Tipografia

Projetada para 1920×1080 e leitura a ~3 metros.

- Família: `-apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif` (token `--font-family`). Sem webfonts (economia de memória/rede na TV).
- **Nunca usar fonte menor que 16px.**

| Token               | Tamanho | Peso | Line-height | Uso |
|---------------------|---------|------|-------------|-----|
| `--fs-hero`         | 64px    | 800  | 1.05        | Título do Hero/Peek/Detalhes (máx. 2 linhas, caixa alta permitida) |
| `--fs-page`         | 44px    | 700  | 1.15        | Título de tela ("Quem está assistindo?", "Novos Lançamentos", "Ajustes") |
| `--fs-section`      | 30px    | 700  | 1.2         | Título de seção/fila |
| `--fs-card-title`   | 22px    | 600  | 1.25        | Título em cards editoriais, lançamentos, episódios |
| `--fs-body`         | 22px    | 400  | 1.4         | Sinopse, descrições |
| `--fs-button`       | 22px    | 600  | 1           | Rótulos de botões e itens de menu |
| `--fs-meta`         | 18px    | 600  | 1.3         | Linha de metadados, legendas, horários |
| `--fs-badge`        | 16px    | 700  | 1           | Badges/selos/tags (`4K`, `HDR`, `Dub`, `Novo`) |
| `--fs-code`         | 64px    | 800  | 1           | Dígitos do código do Quick Connect (8A), `tabular-nums` |

Pesos em tokens: `--fw-regular: 400`, `--fw-semibold: 600`, `--fw-bold: 700`, `--fw-black: 800`.
Truncamento: título de card 1 linha (ellipsis); sinopse do Hero/Peek 3 linhas (`-webkit-line-clamp`); sinopse de card editorial 2 linhas.

## 5. Espaçamento, raios e dimensões

### 5.1 Escala de espaçamento (base 8)

`--space-1: 4px` · `--space-2: 8px` · `--space-3: 12px` · `--space-4: 16px` · `--space-5: 24px` · `--space-6: 32px` · `--space-7: 48px` · `--space-8: 64px` · `--space-9: 96px`

- **Safe area (overscan):** `--safe-x: 72px` (lateral, obrigatório), `--safe-y: 48px` (topo/base).
- Espaço entre cards em fila: `--row-gap-x: 24px` (aplicado como `margin-right`, nunca `gap`).
- Espaço vertical entre filas: `--row-gap-y: 56px`.

### 5.2 Raios

| Token              | Valor   | Uso |
|--------------------|---------|-----|
| `--radius-sm`      | `8px`   | Badges retangulares, thumbnails pequenas |
| `--radius-card`    | `12px`  | Cards padrão (pôsteres, continuar assistindo, episódios) |
| `--radius-editorial` | `20px` | Cards editoriais/Radar |
| `--radius-panel`   | `24px`  | Painel flutuante (Sidebar aberta), cartão Peek |
| `--radius-pill`    | `999px` | Botões, itens de menu, chips, pílula da sidebar fechada |

### 5.3 Dimensões de referência

| Elemento                         | Tamanho |
|----------------------------------|---------|
| Avatar de perfil                 | 220 × 220 (círculo) |
| Pôster de catálogo (2:3)         | 220 × 330 |
| Continuar Assistindo — normal    | 210 × 270 |
| Continuar Assistindo — focado    | 480 × 270 (16:9) |
| Card editorial / Radar           | 520 × 540 |
| Thumbnail de lançamento (16:9)   | 192 × 108 |
| Card de episódio (16:9)          | 384 × 216 |
| Foto de elenco                   | 160 × 160 (círculo) |
| Botão pílula (altura)            | 64px, padding lateral 32px |
| Botão ícone (circular)           | 64 × 64 |
| Hero                             | 1920 × 810 (~75% da altura) |
| Peek                             | janela 1652 × 1080 em (134, 40), raio `--radius-panel`, base fora da tela (D-141) |
| Sidebar aberta                   | 440px de largura, altura conforme conteúdo |
| Modal de login (8A)              | `--login-w` 960px; opção 420 × ≥216; casa do código `--code-digit-w/h` 76 × 104 |
| Tela de descanso (8E)            | 1920 × 1080; logo oficial até `--screensaver-logo-w/h` 560 × 160 |

## 6. Movimento

| Token                | Valor | Uso |
|----------------------|-------|-----|
| `--dur-fast`         | `150ms` | Cor/opacity de botões, troca de fundo de item de menu |
| `--dur-base`         | `220ms` | Foco de card (scale), deslocamento de carrossel |
| `--dur-slow`         | `320ms` | Abertura de Sidebar, Peek, expansão do Continuar Assistindo, rolagem vertical |
| `--dur-hero`         | `480ms` | Crossfade entre slides do Hero, Peek → Fullscreen |
| `--dur-screensaver-fade`  | `1600ms` | Tela de descanso: entrada e troca de título (8E) |
| `--dur-screensaver-slide` | `12000ms` | Tempo de cada título na tela de descanso (lido pelo JS) |
| `--dur-screensaver-pan`   | `14000ms` | Zoom lento da arte na tela de descanso (`linear`) |
| `--ease-out`         | `cubic-bezier(0.22, 0.61, 0.36, 1)` | Padrão para tudo que entra/foca |
| `--ease-in-out`      | `cubic-bezier(0.45, 0, 0.2, 1)` | Deslocamentos longos (trilhos, scroller, Peek) |

Regras: animar só `transform`/`opacity`; sem bounce/overshoot; nada pisca; animações nunca bloqueiam a entrada.

## 7. Camadas (z-index)

`--z-screen: 1` · `--z-hero-content: 5` · `--z-sidebar-pill: 20` · `--z-dim: 30` · `--z-sidebar: 40` · `--z-peek: 50` · `--z-player: 60` · `--z-toast: 70` · `--z-splash: 80` · `--z-screensaver: 90` (por cima de tudo)

## 8. Padrão de foco visual

- Todo elemento navegável tem **`.focusable`**; o foco ativo recebe **`.is-focused`** via JS (`App.Focus`). **Nunca** estilizar com `:focus`/`:hover` como fonte de verdade (pode-se espelhar `:hover` para testes com mouse, opcional).
- Só existe **um** `.is-focused` por vez na aplicação.
- Foco sempre evidente, base comum:
  ```css
  .focusable { position: relative; transition: transform var(--dur-base) var(--ease-out); }
  .focusable::after {
    content: ''; position: absolute; top: -3px; right: -3px; bottom: -3px; left: -3px;
    border: 3px solid var(--color-focus-ring); border-radius: inherit;
    box-shadow: var(--shadow-focus); opacity: 0;
    transition: opacity var(--dur-fast) var(--ease-out); pointer-events: none;
  }
  .focusable.is-focused { transform: translate3d(0, 0, 0) scale(1.06); z-index: 2; }
  .focusable.is-focused::after { opacity: 1; }
  ```
  (O anel em `::after` evita mudança de layout e permite animar só `opacity`.)

### 8.1 Variantes

| Componente            | Estado focado |
|-----------------------|---------------|
| **Card** (pôster, editorial, episódio, avatar) | `scale(1.06)` + anel `3px` `--color-focus-ring` + sombra estática |
| **Botão pílula / ícone** | fundo `--btn-focused-bg`, texto `--btn-focused-text`, `scale(1.06)`; sem anel (o fundo de marca já é o indicador) |
| **Item de menu (Sidebar) / item de lista (Ajustes)** | fundo em pílula: `--btn-primary-bg` com texto `--btn-primary-text` (igual à referência Apple TV); sem scale (evita "pulo" dentro do painel) |
| **Card de Lançamento** | fundo `--bg-elevated` + anel `--color-focus-ring`; scale reduzido `1.02` (cards largos) |
| **Chip / seletor de temporada** | fundo `--btn-focused-bg`, texto `--btn-focused-text` (sobre mídia: `--media-accent` / `--media-accent-ink`) |

- Estado "selecionado mas não focado" (ex.: temporada ativa, seção atual da sidebar): fundo `--color-brand-soft` + texto `--color-brand`.
- Itens desabilitados: `opacity: 0.4`, não recebem foco.

## 9. Componentes base

### 9.1 Botões

- `.btn` pílula 64px de altura, `--radius-pill`, `--fs-button`. Padrão: fundo `--btn-primary-bg`, texto `--btn-primary-text`, ícone ▶ à esquerda.
- `.btn--icon` circular 64×64, fundo `--media-chip-bg` (sobre mídia) ou `--bg-elevated` (sobre superfícies), ícone 28px.
- Em superfícies de mídia, o botão primário usa `--media-text-primary` como fundo e `#0B0C10` como texto (independente do tema).
- Espaçamento entre botões: `margin-right: 16px`.

### 9.2 Badges e selos

- `.badge` pílula, altura 32px, padding 0 14px, `--fs-badge`, maiúsculas opcionais.
  - `Novo`: fundo `--media-chip-bg`, texto claro (sobre mídia) — como na referência Apple TV.
  - Técnicos (`4K`, `HDR`, `5.1`, `CC`): contorno 2px `--border-subtle`/`--media-text-secondary`, `--radius-sm`, fundo transparente.
  - Classificação indicativa (`L`, `10`, `12`, `14`, `16`, `18`): quadrado 32×32, `--radius-sm`, cores oficiais do ClassInd.
  - Origem: `No Servidor` → fundo `--color-brand-soft`, texto `--color-brand`; `Radar • TMDB` / `Radar • AniList` → contorno `--border-subtle`, texto `--text-secondary`.
  - Destaque especial: `--color-accent-gold`.

### 9.3 Barra de progresso

- Altura 6px, `--radius-pill`, trilho `--progress-track`, preenchimento `--color-brand` (sobre mídia vira `--media-accent` automaticamente). Largura do preenchimento via `transform: scaleX(p)` com `transform-origin: left` (não `width`).

### 9.4 Indicadores de slide (dots)

- Pontos 10×10, `margin-right: 10px`, cor `--media-text-secondary` com `opacity: 0.5`; ativo vira pílula 28×10 opaca (via `scaleX` de um elemento interno).

### 9.5 Painel flutuante (vidro simulado)

- Fundo `--bg-glass`, borda 1px `--border-subtle`, `--radius-panel`, `--shadow-panel`. Sem `backdrop-filter`.

### 9.6 Placeholders

- Sem imagem: fundo `--bg-placeholder` ou gradiente gerado a partir da cor do item (mock), com título centralizado em `--fs-card-title` (apenas em placeholders — pôsteres reais nunca mostram texto).

### 9.7 Componentes da Fase 2

- **Botão selecionado** `.btn.is-selected`: `--color-brand-soft` + texto `--color-brand` (tema ativo, temporada ativa). O foco sobrescreve.
- **Avatar** `.avatar.avatar--xl` (220px) / `.avatar--sm` (56px): círculo na cor do perfil com emoji (`.avatar--emoji`) ou iniciais brancas; `.avatar--add` para "Adicionar perfil". Gerado por `App.UI.avatar()`.
- **Tile de perfil** `.profile.focusable`: o foco escala (1.06) e circunda (anel 3px a 6px de distância) **só o avatar**; o nome passa de `--text-secondary` para `--text-primary`. Gerado por `App.UI.profileTile()`.
- **Pílula do menu** `.sidebar__pill`: 56px, `--bg-glass`, chevron + ícone + seção atual. Some ao rolar/abrir.
- **Item de menu** `.menu-item`: 64px, ícone 28px; focado = pílula `--btn-primary-bg`; seção atual = `--color-brand`; sem scale/anel.
- **Toast** `.toast`: pílula `--bg-glass` centralizada a 64px da base, `--fs-meta`, entra com opacity + translate de 16px. `App.Toast.show(texto)`.

### 9.8 Componentes da Fase 3 (Home)

- **Hero** `.hero` (App.Hero): 1920×810, duas camadas `<img>` com crossfade (`--dur-hero`), `--media-overlay-left/bottom` + `.hero__fade` (`--hero-fade`: funde a base no `--bg-app` do tema). A arte tem 1080px dentro de uma área escura de 1300px: `.hero__media::after` (gradiente de `transparent` para `--media-base`, de 760 a 1081px) funde a base da arte no fundo escuro, para artes claras não mostrarem corte duro quando a 1ª fila sobe (7b). Texto troca com fade + 24px (`.is-changing`). Dots: ativo opaco e `scaleX(2.4)`. Botões: `[‹]` (só a partir do 2º slide), `▶ Reproduzir/Continuar` (`.btn--media`), `+`/`✓`, `i`, `[›]` (`.btn--media-ghost`).
- **Fila** `.row` (App.Carousel): título `--fs-section` + trilho `.row__track` movido por `translate3d`; `.row--flush` sem safe area.
- **Card resume** `.card--resume`: 210×270 → 480×270 ao focar (anima `width` — exceção), imagem 16:9 em crossfade, rótulo em caixa alta, progresso, legenda `Série · T2 E2 • 5 min restantes` abaixo. Sem scale.
- **Card editorial** `.card--editorial`: 520×540, `--radius-editorial`, texto na base sobre `--media-overlay-bottom`; Radar com selo `.badge--radar` sobre `--media-scrim` e status em `--color-accent-gold`.
- **Moldura** `.card__frame`: contêiner interno com `overflow:hidden` — o anel de foco (`::after` do card) fica fora dela.
- Token novo: `--media-scrim` (`rgba(11, 12, 16, 0.6)`), `--hero-fade` (por tema). `.badge` não encolhe (`flex-shrink: 0`); `.is-hidden` usa `!important`.

### 9.9 Componentes da Fase 4 (Detalhes)

- **Cartão Peek** `.peek__card` (App.PeekModal): 1652×820, `--radius-panel`, arte + overlays; esquerda: badge, título `--fs-hero`, subtítulo do episódio, metadados, sinopse (3 linhas), origem (Radar, dourado), selos (ano, duração/temporadas, 4K/HDR/5.1/CC), botões visuais (Reproduzir/Continuar, +, Detalhes) e dica de teclas; direita: Estrelando/Direção com `--media-text-shadow`.
  - Dentro de `.peek`: vizinhos `scale(.94)` + `opacity .5`; ativo `scale(1)`; texto só no ativo (entra 160ms depois). Expansão: `scale(1.3171)` (escala uniforme que cobre 1920×1080), cantos 24→0.
- **Detalhes**: topo 1920×1080 (arte + overlays + `--hero-fade`), info à esquerda (`bottom: 230px`), créditos à direita; botões `.btn--media` / `.btn--media-ghost` com rótulo; linha de retomada (progresso + "T2 E2 · 5 min restantes"); seções com título `--fs-section`; bloco "Informações" em `--bg-surface` 4 colunas.
- **Chip de temporada**: `.btn.btn--secondary`, ativa com `.is-selected`.
- **Card de episódio** `.card--episode` 384×216: selo "Visto" (fundo `--media-scrim`) ou barra de progresso; "N. Título" + duração abaixo.
- **Card de elenco** `.card--cast` 160×160 circular: iniciais em `--bg-elevated` até a foto carregar; nome + papel abaixo.
- Token novo: `--media-text-shadow`.

### 9.10 Componentes da Fase 5

- **Card de lançamento** `.release-card` (`App.UI.releaseCard`): 876×132, `--bg-surface`, `--radius-card`; thumb 16:9 192×108; título `--fs-card-title` 700; linha de episódio/tipo; tags `.badge--tag` (Dub/Leg, Cinema/Streaming); à direita dia (só "Em Breve"), horário `--fs-card-title` tabular e selo de origem. Focado: `--bg-elevated` + anel + `scale(1.02)`.
- **Item de Ajustes** `.settings-item` (`App.UI.settingsItem`): 88px, `--radius-pill`, `--bg-surface`; ícone 32px, rótulo, valor à direita (com ‹ › quando ←/→ alteram); focado = pílula `--btn-primary-bg` sem scale; `.is-muted` = indisponível mas focável.
- **Painel de Ajustes**: 680px, `--bg-surface`, `--radius-panel`, ícone em círculo `--color-brand-soft`, título `--fs-section`, descrição `--fs-body`.

### 9.11 Componentes da Fase 7a

- **Campo de texto** `.settings-item.field` + `.field__input`: mesmo item de lista de Ajustes com um `<input>` à direita (520px, `--fs-meta`, transparente, alinhado à direita, placeholder `--text-muted` via `::-webkit-input-placeholder` — `::placeholder` só existe no Chrome 57). Em edição (`.is-editing`) o campo ganha fundo `--bg-surface` e texto à esquerda.
- **Avatar com foto** `.avatar__img`: `background-image` por cima das iniciais (foto do usuário do Jellyfin).
- **Painel de status do servidor**: o painel de Ajustes com ícone em verde (`--color-success`, conectado) ou vermelho (`--rating-16`, erro).
- Token novo nesta etapa: nenhum (reutiliza `--color-success` e `--rating-16`).

### 9.12 Rodada de ajustes de 30/11 (D-79 a D-86)

- **Tamanhos:** `--poster-w/h` 256×384; `--resume-w/h` 240×300 → `--resume-w-focused` 534; `--editorial-w-focused` 780 (editorial estende ao focar, sinopse 4 linhas — exceção de `width` igual à do Continuar Assistindo); `--extra-w/h` 448×252.
- **Hero:** `--hero-h` 1080 (em foco cobre a tela), sem `.hero__fade` (D-90).
- **Home — painel das filas:** `--home-panel` (claro `rgba(236,238,242,0.9)`, escuro `rgba(11,12,16,0.86)`) + borda `--home-panel-edge`; `--hero-media-h` volta a 1080 (arte só). Hero `.is-compact` (1ª fila focada): esconde badge/metadados/sinopse com opacity.
- **Detalhes:** `--dview-shift` (0 no Peek; `--safe-x − --details-x` em tela cheia) desloca info/seções (e créditos ao contrário) com transform; caixas de largura total compensam a margem direita.
- **Card de extras** `.card--extra`: arte 16:9 + `.card__shade`; título `--fs-card-title` bold e linha "▶ 2 min" / "▶ YouTube" sobre a arte.
- **Informações de mídia** `.mediainfo`: caixa `--media-chip-bg` (`--radius-editorial`), título, colunas de 25% com cabeçalho em caixa alta (`--fs-badge`) e linhas rótulo (bold, primário) + valor (secundário, ellipsis). Foco: `--focus-scale-wide`.
- **Player — quadro de informações** `.player__info`: `--media-scrim`, 760px, canto superior esquerdo; rótulos 190px em `--media-text-secondary`.
- **Teclado virtual** `.kb`: visor 72px (`--bg-surface`, contorno `--border-subtle`, cursor piscando em `--color-brand`), teclas 72×64 `--radius-sm`, ações ≥104px (Espaço 200px), "Concluído" em `--color-brand`; tecla focada vira `--color-brand`/`--color-on-brand`. Modal `.kbmodal`: `--bg-dim` + painel `--bg-elevated` 880px na base da tela.
- **Pessoa** `.person__*`: foto circular 280px, nome `--fs-page` 900, função em `--color-brand`, biografia em caixa `--bg-surface` (5 linhas; `.is-expanded` mostra tudo). Segue o tema.
- **Ajustes pontuais:** selo de perfil atual (`.profile__check`) com `z-index: 1` acima do anel; vizinhos do Peek em `opacity: 0.9`; legenda do elenco limitada a ±10px do card (nomes longos não se sobrepõem).

### 9.13 Rodada TV Piancó (D-100 a D-104)

- **Logo** `App.Icons.logo({ size: 'sm'|'md'|'lg', stacked })` / `App.Icons.logoMark({ size })` (SVG inline em `icons.js`, viewBox 48): tela arredondada (`.logo__screen` → `--color-brand`) com ▶ e o rio em onda (`.logo__accent` → `--color-brand-secondary`) + palavra "TV" (`--color-brand`, 600) "Piancó" (`--text-primary`, 900). Tamanhos do símbolo 32/56/96px; texto `--fs-card-title`/`--fs-section`/`--fs-page`. Inverte sozinha com o tema. Onde aparece: Perfis (canto superior esquerdo, md), rodapé do menu (sm, `.sidebar__brand`, não focável), Ajustes › Sobre (lg empilhada, `.settings__aside-logo`) e Design System.
- **Card de biblioteca** `.card--library` (`layout: 'library'`): `--library-w/h` 384×216, moldura `.on-media` com capa ou gradiente + `.card__shade`, nome `.card__library-name` (`--fs-section` 900, `--media-text-shadow`).
- **Modal de leitura** `.textmodal` (`App.TextModal`): `--bg-dim` + painel `--bg-elevated` 1200px (`--radius-panel`, `--shadow-panel`), título `--fs-section`, subtítulo `--color-brand`, janela de até 560px com o texto movido por `translate3d`; bordas esmaecidas por gradiente `--bg-elevated` → `--bg-elevated-clear` (`.has-more-up/-down`); dica "↑ ↓ rolar · BACK fechar".
- **Biografia da Pessoa:** sem `line-clamp` (o "…" do navegador somava ao do texto); prévia cortada em JS, dica `.person__bio-more` (`--color-brand`) só com `.has-more` e foco; anel com `--shadow-focus-soft`.
- **Menu:** rótulos com `ellipsis` (nomes longos de biblioteca); ícones novos `folder`, `camera`, `music`.

### 9.14 Fase 8A — Acesso (login e servidores)

- **Modal de login** `.loginmodal` (`App.LoginModal`): `--bg-dim` + painel `--bg-elevated` `--login-w` (`--radius-panel`, `--shadow-panel`), centralizado por flex. Cabeçalho: avatar sm (ou "+" sobre `--bg-surface`) + título `--fs-section` + servidor em `--fs-meta`.
  - **Opções** `.login-option` (420 × ≥216, `--radius-editorial`, `--bg-surface`): ícone 40px, título `--fs-section`, descrição `--fs-meta`. Focada: `--btn-focused-bg/text` + `scale(--focus-scale-wide)`. Desligada (Quick Connect off): `.is-disabled`, opacity .45, pulada pelo foco.
  - **Código** `.login-code` > `.login-code__digit` (`--code-digit-w/h`, `--bg-surface`, `--fs-code` 800, tabular) em 3 + 3 (`--split` com `--space-6`); carregando = casas `--bg-placeholder`.
  - **Status** `.loginmodal__status` em `--color-brand` com `.loginmodal__pulse` (keyframe `login-pulse`, só opacity); erro: texto `--text-secondary` e ponto `--rating-16` parado.
  - **Senha:** `App.Keyboard` grande (`.kb--lg`: teclas `--kb-lg-key-w/h` 100×88, 1100px; painel passa a `--login-w-kb` 1200 com `.is-typing`) + linha de erro `.loginmodal__error` (altura fixa, sem pular layout).
- **Cadeado no avatar** `.avatar__lock` (25% do avatar, canto inferior direito, `--btn-primary-bg/text`, `--shadow-focus-soft`): perfil com senha sem sessão neste aparelho. Escondido no avatar sm.
- **Servidores salvos** `.server-item` (variação de `.settings-item`): ✓ em `--color-success` no ativo; valor (endereço) com ellipsis. Títulos de grupo `.server__section` (`--fs-meta` 700, caixa alta, `--text-muted`).
- **Perfis:** `.profiles__server` (`--fs-meta`, `--text-secondary`) abaixo do título com o nome do servidor ativo.
- Ícones novos: `lock`, `phone`, `key`.
- **Teclado nos modais (8A, pedido do dono):** `App.Keyboard.create({ size: 'lg', wrap: true })` no modal de login e no `App.Keyboard.open` (formulário do servidor, painel `--login-w-kb`). `wrap`: ← na 1ª tecla da linha vai à última e vice-versa; a linha de ações também dá a volta. A Busca mantém o teclado normal sem volta (← na borda abre o menu).

### 9.15 Fase 8B — Organização (playlists, curtir, coleções)

- **Modal de escolha** `.choicemodal` (`App.ChoiceModal`): `--bg-dim` + painel `--bg-elevated` de `--choice-w` (880), `--radius-panel`, `--shadow-panel`, topo a 160px. Título `--fs-section`, subtítulo `--fs-meta` em `--color-brand`. Linhas = `.settings-item` + `.choice-item`; marcada `.is-checked` troca o ícone por ✓ em `--color-brand` (focada herda a cor da pílula). Janela de 520px (5 linhas) que rola por transform (`App.Scroller`). Status `.choicemodal__status` em `--color-brand`; dica `--fs-meta`/`--text-secondary`.
- **Ações dos Detalhes:** Reproduzir · Minha Lista · **Curtir** (`thumbUp`, curtido = `.is-selected`) · **Playlist** (`playlist`) · Visto — todos `.btn--media-ghost` exceto Reproduzir.
- **Sinopse focável** `.dview__overview.focusable` (só quando cortada nas 3 linhas): sem escala; destaque por `box-shadow` (fundo `--media-chip-bg` estendido 12px + anel `--color-focus-ring`), porque o `clamp-3` tem `overflow:hidden` e cortaria o `::after`. OK abre o `App.TextModal`.
- **Menu lateral com rolagem:** `.sidebar__items-viewport` com `max-height: var(--sidebar-items-max)` (720 = 10 itens) e `.sidebar__items` movido por `translate3d` (`--dur-base`), item focado centralizado.
- Tokens novos: `--choice-w`, `--sidebar-items-max`. Ícones novos: `thumbUp`, `playlist`, `collection`.

### 9.16 Fase 8C — Player avançado

- **Prévia ao buscar** `.player__preview`: 320px (moldura 320×180 em `--media-chip-bg`, `--radius-card`, contorno 3px `--media-text-primary` + `--shadow-panel`) acima do marcador, presa às bordas do trilho; tempo e capítulo em `--fs-meta` bold. Aparece a cada busca e some 1,5s depois (só `opacity`). Trickplay: o sprite inteiro é escalado e movido por `translate3d` para mostrar a miniatura; sem trickplay, miniatura do capítulo; sem nenhuma, só o aviso "+0:30".
- **Capítulos:** `.player__chapter` (4px, `--media-ink` a 0,7) dentro do trilho, posição por `translate3d`; o nome do capítulo atual fica entre os tempos (`.player__chapter-name`, `--media-text-primary`).
- **Botão "Cenas"** (`.player__scenes-btn`, `.btn--media-ghost`, ícone `scenes`) à esquerda, espelhando "Áudio e legendas"; só com 2+ capítulos. **Gaveta** `.player__scenes`: ocupa o lugar da barra (a barra some por `opacity`), fila de `.scene-card` (320×180, nome bold e início em `--media-text-secondary`, foco = escala `--focus-scale-wide`) que rola por `translate3d`.
- **Pular segmento** `.player__skip`: `.btn--media` (ícone `skipNext`) flutuando à direita (`bottom: 248px`), entra com `opacity` + `translate3d(0,16px)`; fica visível mesmo com os controles ocultos.
- **Painel "Áudio, legendas e qualidade"** `.player__panel`: 1180px, 3 colunas de 1/3 (Áudio · Legendas · Qualidade); com versões `.has-versions` = 1560px e 4 colunas de 1/4 (+ Versão).
- **Ajustes:** Qualidade máxima (ícone `sliders`), Abertura e resumo, Créditos e prévia (ícone `skipNext`) — `.settings-item` com setas.
- Sem tokens novos. Ícones novos: `scenes`, `sliders`.
- **Reprodução encerrada (8E, D-151):** `.player__sleep` — cartão de 960px centralizado (top 300) em `--player-panel-bg`, `--radius-panel`; ícone de pausa num círculo `--media-accent-soft` / `--media-accent`; título `--fs-section` bold, texto `--fs-body` `--media-text-secondary`; dicas com teclas `.player__sleep-key` (`--media-chip-bg`). Entra/sai por opacity (`--dur-base`).

### 9.17 Fase 8D — Descoberta

- **Fila "Explorar"** (bibliotecas, Filmes, Séries): cards `library` 384×216 — "Todos os títulos", "Me surpreenda" e um por gênero (imagem do gênero do Jellyfin ou gradiente na cor).
- **Tela Explorar** `.browse`: sobrancelha (nome da biblioteca, `--fs-meta` bold, `--color-brand`), título `--fs-page`, contagem `--text-secondary`; barra `.browse__bar` com Ordem · Gênero · Mostrar (`.btn--secondary`, valor no rótulo) + **Me surpreenda** (`.btn` primário, ícone `shuffle`); grade `.browse__grid` de pôsteres (6 por linha, 1776px, flex-wrap com margens — sem `gap`). Escolhas no `App.ChoiceModal`.
- **Busca (redesenho, D-139):** teclado (800px) à esquerda com **Buscas recentes** abaixo (rótulo `.search__label` + `.chip`s); à direita a coluna `.search__right` (x 840, `overflow: hidden`) com o conteúdo em x 912 — os **72px de folga** cabem escala + anel + sombra do item focado (antes o 1º card era cortado). Topo `.search__head`: sobrancelha `--color-brand` caixa-alta, título `--fs-hero` black (a busca entre aspas), resumo `--text-secondary`. Filtros `.chip` (botão secundário de 56px) com `.chip__count`. **Melhor resultado** `.search-hit`: 912×300, `--radius-editorial`, superfície de mídia com `--media-overlay-left`, logo (máx. 380×104) ou nome `--fs-page` black, meta e sinopse; foco = `--focus-scale-wide` + anel **afastado 8px** e dicas `.search-hit__hint` (▶ Assistir · OK Detalhes) que aparecem só com foco. Capas que já passaram numa fila (`.is-past`) somem por opacity. Vazio: ícone num círculo `--color-brand-soft`.
- **Logo oficial** `.title-logo` (`App.UI.titleLogo`): no lugar do título do Hero, Peek, Detalhes e Melhor resultado, limitada a `--title-logo-w` × `--title-logo-h` (620×180). Enquanto carrega: `.title-logo-skeleton` (440×132); sem logo: texto na hora; erro/6 s: texto (D-138). O nó ganha `.has-logo`.
- Tokens novos: `--title-logo-w`, `--title-logo-h`. Ícones novos: `shuffle`, `history`.

### 9.18 Skeleton (carregando)

- `.skeleton` = bloco `--skeleton-bg` (sobre mídia: `--media-chip-bg`) que **pulsa só em opacity** 0,5 ↔ 1 em `--dur-skeleton` (1400ms, `--ease-in-out`, infinito). Formas: `.skeleton--title` (420×44, pílula), `.skeleton--line` (22px, pílula), `.skeleton--poster` (= pôster), `.title-logo-skeleton`; `.skeleton-row` alinha peças como uma fila (margem `--row-gap-x`).
- Usar no lugar de "Carregando…" quando a forma do conteúdo é conhecida, com as **mesmas medidas** do conteúdo final (nada pula quando os dados chegam). Erro → troca por mensagem (skeleton nunca pulsa para sempre).
- **Onde está (D-140):** Home (Hero + 1 fila; nas listas sem Hero, só a fila), Explorar (2 linhas de pôsteres na 1ª página), Busca (sugestões do estado inicial e "Buscando": título, Melhor resultado e fila), Novos Lançamentos (título + 6 cartões), Pessoa (3 linhas da biografia + fila), logo oficial (Hero/Peek/Detalhes/Busca).
- Tokens novos: `--skeleton-bg`, `--dur-skeleton`.

### 9.19 Fase 8E — Tela de descanso

- `.screensaver` (`App.Screensaver`, filho direto de `#app-viewport`): **superfície de mídia**, escura nos dois temas (D-01/D-147) — fundo `--media-base`, classe `.on-media` (acento verde-claro), texto `--media-text-*`. Entra por opacity em `--dur-screensaver-fade`; sai em `--dur-slow`.
- Dois `.screensaver__slide` sobrepostos e **sempre compostos** (`will-change: opacity`): a troca de título é só a opacidade deles (`.is-active`), cruzando em `--dur-screensaver-fade`. A arte `.screensaver__art` (fundo `w1280`, `image-rendering: -webkit-optimize-contrast`) faz zoom 1.08 → 1 em `--dur-screensaver-pan` (`.is-panning`, só transform).
- Sombra `.screensaver__shade`: `--media-overlay-bottom` + `--screensaver-shade-top` (relógio legível sobre céu claro).
- Canto inferior esquerdo (`--space-9`): logo oficial (`.title-logo` até `--screensaver-logo-w/h`) ou nome (`--fs-hero` black, caixa-alta, `--media-text-shadow`); abaixo, ClassInd + "ano · gêneros · duração" (`--fs-body` semibold, `--media-text-secondary`).
- Canto superior direito: relógio `--fs-page` semibold (tabular) + data `--fs-meta`. Inferior direito: logo do app `sm` a 0.8 (nome em `--media-text-primary`). Superior esquerdo: "Pressione qualquer tecla para voltar" por 5 s (some por opacity).
- Sem títulos (carregando, servidor vazio ou falha): `.is-empty` — logo grande empilhada no centro + relógio.
- Com a tela coberta, `html.has-screensaver` deixa `#screen-root`, `#sidebar-root` e `#overlay-root` com `visibility: hidden` (D-149).
- Tokens novos: `--z-screensaver`, `--dur-screensaver-fade`, `--dur-screensaver-slide`, `--dur-screensaver-pan`, `--screensaver-logo-w`, `--screensaver-logo-h`, `--screensaver-shade-top`. Amostra estática: `App.Screensaver.preview()` (`.screensaver--still`, Design System a 50%).

## 10. Iconografia

- SVG inline com `fill="currentColor"` (herda cor do tema/foco), traço consistente, tamanhos 24/28/32px.
- Ícones necessários: buscar, casa, filme, TV/série, anime (estrela/lua), calendário, lista/bookmark, engrenagem, play, pause, mais (+), check, info (i), chevron direita/esquerda, sol, lua, usuário, servidor.
- Implementados (Fase 2): 25 em `js/core/icons.js` — lista completa e nomes na tela Design System.
