# 04 — Especificação de Telas e Interações

> Medidas em px de 1920×1080. Tokens e foco: `02-DESIGN-SYSTEM.md`. APIs de Focus/Router/Api: `03-ARCHITECTURE.md`.
> Referências visuais: Apple TV (Hero, Sidebar, Peek, Perfis, cards editoriais), Netflix (Continuar Assistindo), Crunchyroll (pôsteres limpos, calendário de lançamentos).

Convenção nas tabelas de teclas: **ação** → comportamento. `BACK` não listado = `Router.back()`.

---

## 1. Tela de Perfis — `profiles.js`

**Layout**
- Fundo `--bg-app` com gradiente radial sutil no centro (estático).
- Título **"Quem está assistindo?"** (`--fs-page`, `--text-primary`), centralizado horizontalmente, a ~340px do topo.
- Fila horizontal centralizada de avatares circulares **220×220**, `margin-right: 48px` entre eles.
  - Avatar: iniciais (ex.: "FL") sobre `--bg-elevated`, ou emoji sobre cor do perfil (`_avatar.color`).
  - Nome abaixo (`--fs-card-title`, `--text-secondary`; vira `--text-primary` quando focado), 20px de distância.
- Último item: **`+ Adicionar perfil`** — círculo `--bg-elevated` com ícone "+" e rótulo "Adicionar perfil".

**Foco e teclas**
- Foco inicial: último perfil usado (`app.lastProfileId`) ou o primeiro.
- Foco = variante Card (scale 1.06 + anel `--color-focus-ring` circular).
- Logo TV Piancó (`App.Icons.logo({ size: 'md' })`) discreta no canto superior esquerdo, na safe area (D-100).
- **8A:** abaixo do título, "Servidor <nome>" (`--fs-meta`). Sem perfis públicos (servidor só com contas ocultas): "· nenhum perfil público: escolha "Adicionar perfil"" e a fila tem só o "+". Perfil com senha sem sessão neste aparelho ganha cadeado no avatar.
- **Erro de servidor (8A):** o 2º botão vira **"Trocar servidor"** quando há outros servidores salvos (abre Ajustes › Servidor Jellyfin).

| Ação | Comportamento |
|------|---------------|
| `LEFT`/`RIGHT` | Move entre avatares (sem wrap) |
| `SELECT` em perfil | `App.Session.enter(profile)`: sessão salva válida → Home; com senha e sem sessão (cadeado no avatar) ou sessão expirada → **modal de login** (§11) |
| `SELECT` em "Adicionar perfil" | Modal de login em modo "Adicionar perfil" (conta oculta: Quick Connect ou usuário e senha) → Home do perfil novo |
| `BACK` | Tela raiz: sai do app na TV; nada no desktop |

---

## 2. Menu Lateral Flutuante — `sidebar.js`

> **Atualizado (D-44, D-45):** a pílula e o painel são o mesmo contêiner — ao abrir, a pílula "se estende" até o painel (`clip-path`). A 1ª linha do painel (avatar + nome + relógio) é focável: focada mostra "Mudar de perfil" e OK abre a grade 2×2 de perfis (✓ no atual, "Adicionar perfil"); BACK volta ao menu.

Overlay presente em todas as telas exceto Perfis e Player.

### 2.1 Fechado
- Pílula discreta no topo esquerdo (`top: 48px; left: 72px`), altura 56px, fundo `--bg-glass`, `--radius-pill`: chevron `‹` + ícone da seção + nome da seção atual (ex.: 🏠 "Início").
- Não é focável — é só indicador. Some (`opacity 0`) quando o usuário rola para baixo do Hero e reaparece ao voltar ao topo.

### 2.2 Abertura
- `BACK` na Home (sem overlays abertos).
- `UP` a partir da zona mais alta da tela (ex.: botões do Hero).
- `LEFT` na borda esquerda de qualquer zona horizontal (primeiro item de uma fila, primeiro botão do Hero com slide 0, coluna esquerda de Lançamentos).
- Animação: painel entra de `translate3d(-24px,0,0) scale(0.96); opacity 0` → `translate3d(0,0,0) scale(1); opacity 1` em `--dur-slow`, origem no canto superior esquerdo (parece "crescer" da pílula). A tela atrás recebe `--bg-dim`.

### 2.3 Aberto
- Painel flutuante à esquerda: `top: 48px; left: 48px; width: 440px`, fundo `--bg-glass`, `--radius-panel`, `--shadow-panel`, padding 24px.
- **Topo:** avatar 56px + nome do perfil (`--fs-button`) à esquerda; **relógio ao vivo** `HH:MM` à direita (`--fs-meta`, `tabular-nums`, atualizado na virada de cada minuto).
- **Lista vertical** (itens de 64px, ícone 28px + rótulo `--fs-button`, `margin-bottom: 8px`):
  1. Buscar
  2. Início
  3. **Bibliotecas do servidor** (D-102) — uma linha por biblioteca de vídeo de `Api.getLibraries()` (`/UserViews`, recuo `/Users/{id}/Views`), na ordem do servidor. Ícone pelo `CollectionType` (movies → filme, tvshows → TV, homevideos → câmera, musicvideos → nota; nome com "anime" → estrela; outros → pasta). Sem bibliotecas (erro, provider sem suporte) → recuo para os filtros fixos **Filmes / Séries / Animes**.
  4. Lançamentos
  5. Minha Lista
  6. Ajustes — com atalho de tema à direita (ícone ☀/☾ mostrando o tema atual)
  7. *(somente `App.Config.dev`)* Design System — após uma divisória
- **Rodapé:** logo TV Piancó pequena (`size: 'sm'`), não focável.
- Item **focado**: fundo em pílula `--btn-primary-bg` / texto `--btn-primary-text` (como na referência).
- Item da **seção atual** (não focado): ícone/texto `--color-brand`.
- Foco inicial ao abrir: item da seção atual.

| Ação | Comportamento |
|------|---------------|
| `UP`/`DOWN` | Move na lista (sem wrap) |
| `SELECT` | Navega: Início → `home{filter:'all'}`; biblioteca → `home{filter:'library', library:{Id,Name,CollectionType}}`; (recuo) Filmes/Séries/Animes e Minha Lista → `home{filter}`; Lançamentos → `releases`; Ajustes → `settings`; Buscar → placeholder. Usa `Router.reset` (seções principais são raízes; a pilha não cresce — D-17). Fecha o menu. Se já está na seção, só fecha |
| `RIGHT` em "Ajustes" | Alterna tema imediatamente (atalho); em outros itens, fecha o menu |
| `BACK` / `RIGHT` | Fecha o menu e devolve o foco exatamente ao elemento anterior (pop de camada) |
| `LEFT` | Nada |

---

## 3. Home — `home.js`

Estrutura vertical dentro de um `.screen__scroller` movido por `translate3d(0, -offsetY, 0)`.

```
┌─────────────────────────────────────────────── 1920 ─┐
│ [‹ 🏠 Início]                                         │
│                                                       │
│  [Novo]                                               │
│  TÍTULO GRANDE              (backdrop 1920×810)       │
│  ▶ Filme · Drama · Ação [14]                          │
│  Sinopse até 3 linhas…                                │
│  [▶ Reproduzir] (+) (i) (>)        • ● • • • •        │
│ Continuar Assistindo                                  │
│ [card][card][  card focado 16:9  ][card][card]        │
└───────────────────────────────────────────────────────┘
  Fila de pôsteres 2:3 …  Fila editorial …  Fila Radar …
```

### 3.1 Hero Banner

> **Atualizado (D-40):** arte em tela cheia (1080px), sem fundir em claro atrás do texto; a fila "Continuar Assistindo" fica sobre a base da arte com texto claro; botões com a base em y≈760; dots alinhados aos botões. As medidas abaixo (810px, fade no `--bg-app`) ficam como histórico.
- Altura **810px** (~75%), largura total. Backdrop `object-fit: cover` + `--media-overlay-left` + `--media-overlay-bottom` (o fim do hero se funde no `--bg-app` via gradiente adicional com a cor do fundo).
- Conteúdo à esquerda (`left: 72px`, `bottom: 150px`, `max-width: 760px`), cor `--media-text-*`:
  - Badge opcional (`Novo`, `Novo episódio`).
  - **Título** `--fs-hero` (800), até 2 linhas; se houver logo (`ImageTags.Logo`), usar a logo (max 640×220) no lugar do texto.
  - **Metadados:** ícone de origem · Tipo · Gêneros (máx. 2) · selo de classificação. Separador " · ".
  - **Sinopse:** `--fs-body`, máx. 3 linhas.
  - Linha extra opcional `--fs-meta` (ex.: "Filme número 1 do servidor").
  - **Botões:** `[▶ Reproduzir]` `[+]` `[i]` `[›]` (o `[‹]` saiu em 30/11 — D-79). O "+" vira "✓" se estiver na Minha Lista. Reproduzir vira "▶ Continuar" se houver progresso.
- **Dots** centralizados na base do hero (`bottom: 110px`), um por destaque (5–8).
- Troca de slide: crossfade de duas camadas de backdrop (`opacity`, `--dur-hero`) + conteúdo com fade/slide de 24px. Imagem do próximo slide é pré-carregada.
- Auto-avanço a cada **10s** apenas enquanto o foco está no Hero e não há input; qualquer tecla reinicia o timer. Pausa quando o foco sai do Hero.

| Ação (foco nos botões do Hero) | Comportamento |
|-------|---------------|
| `LEFT`/`RIGHT` | Move entre botões |
| `RIGHT` no `[›]` ou `SELECT` no `[›]` | Próximo destaque (circular). Foco permanece no `[›]` |
| `LEFT` no primeiro botão | **Destaque anterior (circular)** — D-79 (antes abria a Sidebar) |
| `UP` | Abre a Sidebar |
| `DOWN` | Vai para a 1ª fila: o **painel das filas sobe até 420px** e o Hero fica **compacto** (só título, botões e pontos), como no Apple TV — D-80 |
| `SELECT` Reproduzir | `Router.go('player', …)` (até a Fase 6: toast "Player na Fase 6") |
| `SELECT` `[+]` | `Api.toggleFavorite`, troca ícone + toast curto |
| `SELECT` `[i]` | `Router.go('details', { itemId, fromPeek: false })` |
| `BACK` | Abre a Sidebar |

### 3.2 Rolagem vertical
- Foco no Hero → `offsetY = 0`, conteúdo do Hero com `opacity 1`.
- Foco em uma fila → `offsetY` alinha o **título da fila** a 120px do topo (travado entre 0 e o máximo). O conteúdo de texto do Hero esmaece (`opacity 0`) ao sair. Transição `--dur-slow`, `--ease-in-out`.
- A pílula da Sidebar esmaece quando `offsetY > 0`.

### 3.3 Fila "Continuar Assistindo" (estilo Netflix expandível)
- Título "Continuar Assistindo" (`--fs-section`). Primeira fila abaixo do Hero; aparece parcialmente sobre a base do Hero no estado inicial (como na referência).
- Cards **210×270** (`--radius-card`), imagem `Primary`/pôster com `object-fit: cover`, barra de progresso 6px na base de **todos** os cards.
- Card focado expande para **480×270** (16:9), trocando para a imagem `Thumb`/backdrop (crossfade), barra de progresso `--color-brand` mais visível (8px), anel de foco.
- **Legenda** abaixo do card focado (`--fs-meta`): série → `"Lupin · T2 E2 • 5 min restantes"`; filme → `"12 12 12 • 48 min restantes"`. Espaço da legenda é reservado (altura fixa) para não deslocar filas abaixo.
- Expansão anima `width` (exceção documentada) em `--dur-slow`; cards seguintes deslizam naturalmente. Trilho com `contain: layout style`.

| Ação | Comportamento |
|------|---------------|
| `LEFT`/`RIGHT` | Move; o trilho rola mantendo o card focado alinhado à safe area |
| `LEFT` no primeiro | Abre a Sidebar |
| `UP` | Volta ao Hero (botão Reproduzir) |
| `DOWN` | Próxima fila (índice lembrado) |
| `SELECT` | Abre o **Peek** com os itens desta fila no índice atual |
| `PLAY_PAUSE` | Retoma direto no Player |

### 3.4 Filas de catálogo padrão (estilo Crunchyroll limpo)
- Exemplos: "Animes da Temporada", "Séries em Alta", "Filmes Adicionados Recentemente", "Porque você assistiu X".
- Pôsteres **220×330** (2:3), `--radius-card`, **sem título/texto** abaixo — apenas a arte. (Badge pequeno no canto superior permitido: "Novo episódio" em `--color-accent-gold`.)
- Carrossel desliza com `translate3d` (`--dur-base`). Foco: scale 1.06 + anel.
- Teclas: iguais à 3.3 (`SELECT` → Peek com a fila).

### 3.5 Filas editoriais / Radar externo
- **"Noite de Cinema"** (curadoria do servidor) e **"Fora do Servidor / Radar"** (TMDB/AniList, itens `_source !== 'server'`).
- Cards **520×540**, `--radius-editorial`: arte cobrindo o card + `--media-overlay-bottom`; na base (padding 28px): badge opcional, título (`--fs-card-title` 26px/800 ou logo), linha de metadados "Filme · Ação · Comédia", sinopse curta (2 linhas, `--fs-meta` 400).
- Itens do Radar exibem badge **"No Radar • TMDB"** ou **"No Radar • AniList"** no topo esquerdo do card.
- `SELECT` → Peek. Para itens Radar, Peek/Detalhes trocam "Reproduzir" por **"Não disponível no servidor"** (desabilitado) e mantêm "+ Minha Lista".
- **Com servidor real (7b):** a fila vem de `App.Radar` — até 16 títulos, TMDB e AniList intercalados, sem o que já está na biblioteca; nos filtros Filmes/Séries/Animes só o tipo correspondente. O status em dourado vem da fonte ("Estreia 16/12", "Em cartaz", "Ep. 11 em 06/12", "Em alta"). "+ Minha Lista" de item do Radar fica salvo **neste aparelho** e aparece em Minha Lista como a fila editorial "Na Minha Lista · No Radar". Fila vazia (sem rede) simplesmente não aparece.

### 3.6 Modo catálogo (Bibliotecas / Filmes / Séries / Animes / Minha Lista)
- Mesma tela com `params.filter`. Hero mostra destaques filtrados (ou é omitido em "Minha Lista"); "Continuar Assistindo" filtrado; filas por gênero. Pílula da Sidebar mostra a seção correspondente.
- **Biblioteca do Jellyfin (D-102):** `filter: 'library'` + `params.library`. Tudo pelo `ParentId` real: Hero (aleatórios com fundo), Continuar Assistindo, Adicionados Recentemente, Com Episódios Novos (só tvshows), Mais Bem Avaliados, Na Minha Lista, De A a Z (até 120). Tipos por `CollectionType` (movies → Movie, tvshows → Series, homevideos → Video+Movie, musicvideos → MusicVideo, mista → Movie+Series+Video). Biblioteca vazia → "Esta biblioteca ainda não tem títulos para mostrar."

### 3.7 Fila "Suas Bibliotecas" (Início)
- Só em `filter: 'all'`, logo após Continuar Assistindo (ou no topo). Cards 16:9 compactos **384×216** (`layout: 'library'`): capa da biblioteca (`Api.getLibraryImage`) ou gradiente na cor, nome sobre a arte (`--fs-section` 900). `SELECT` → `Router.reset('home', { filter:'library', library })` (como o menu). ▶❚❚ não faz nada numa biblioteca. Falha ao buscar as bibliotecas só esconde a fila.

---

## 4. Detalhes em 2 Estágios — `peekModal.js` + `detailsView.js` (+ `details.js`)

> **Atualizado (D-39..D-43):** Peek e tela cheia são o mesmo DOM (`App.DetailsView`). Peek = janela recortada do topo (40px) até a base da tela, 1652px de largura, vizinhos nas laterais, 1ª seção espiando na base; sem botão "Detalhes" (↓/OK expandem); sem pílula do menu. Expandir abre a janela até a tela inteira sem mover o conteúdo. Fundo dos Detalhes sempre escuro; conteúdo em `--details-x`. As medidas abaixo (1652×820, `scale(1.3171)`) ficam como histórico.

### 4.1 Estágio 1 — Peek Carousel (`peekModal.js`)

**Layout**
- Overlay sobre a Home (Home continua montada por baixo com `--bg-dim`).
- Cartão central **1652×820** (86% da largura), `--radius-panel` (24px), centralizado (topo ~130px). Cartões vizinhos à esquerda e à direita aparecem nas bordas (espaçamento 32px entre cartões), com `scale(0.94)` e `opacity 0.5`.
- Conteúdo do cartão (sobre a arte + `--media-overlay-left` + `--media-overlay-bottom`):
  - Esquerda-baixo: título (`--fs-hero` ou logo), linha "Filme · Ação · Aventura" + classificação, sinopse (3 linhas), linha técnica: **ano · duração · selos** (`4K` `HDR` `5.1` `CC`), botões `[▶ Reproduzir] [+] [Detalhes]`.
  - Direita-baixo: **Estrelando:** 3 nomes; **Direção:** nome (`--fs-meta`, `--media-text-secondary`).
- Abertura: cartão parte da posição/escala do card de origem (FLIP via `transform`) até o centro, `--dur-slow`.

**Foco e teclas** (decisão D-03 do HANDOFF)
- O foco fica no **cartão inteiro** (o botão Reproduzir aparece destacado como ação primária). Isso preserva `LEFT`/`RIGHT` para trocar de título.

| Ação | Comportamento |
|------|---------------|
| `LEFT`/`RIGHT` | Desliza para o título anterior/próximo da mesma fila (`translate3d` do trilho de cartões, `--dur-slow`); nas pontas, pequeno "tranco" de 16px e volta. Carrega dados completos do novo item (token de requisição) |
| `SELECT` ou `DOWN` | Expande para o **Estágio 2** |
| `PLAY_PAUSE` | Reproduz direto |
| `BACK` | Fecha o Peek (animação reversa até o card de origem) e devolve o foco à fila original **no item atualmente exibido no Peek** (a fila rola para ele) |

### 4.2 Estágio 2 — Fullscreen Details (`details.js`)

**Transição**
- `SELECT`/`DOWN` no Peek: o cartão anima até 1920×1080 (escala via `transform`, cantos 24px → 0, vizinhos com `opacity 0`), `--dur-hero`. Ao terminar, a rota `details` é montada por baixo com o mesmo backdrop e o overlay do Peek é removido (troca invisível).
- Laterais travadas: não há mais troca de título com `LEFT`/`RIGHT`.

**Layout (rolagem vertical por `translate3d`)**
1. **Topo (1080px):** backdrop em tela cheia + overlays; título/logo, metadados, sinopse completa (até 5 linhas), linha técnica, e **botões**: `[▶ Reproduzir / Continuar T1 E3]` `[+ Minha Lista]` `[✓ Marcar como visto]` `[Trailer]` (se houver). Barra de progresso abaixo do Reproduzir se houver retomada.
2. **Temporadas e Episódios** (Séries/Animes): fila de chips de temporada (pílulas: "Temporada 1", "Temporada 2"…; temporada ativa = `--color-brand-soft`); abaixo, fila de episódios 16:9 (**384×216**) com número + título (`--fs-card-title`), duração e progresso; legenda/sinopse do episódio focado aparece abaixo da fila (2 linhas).
3. **Elenco e Equipe:** fila de fotos circulares 160×160 com nome e papel abaixo (`--fs-meta`).
4. **Relacionados / Mais como este:** fila de pôsteres 2:3 limpos.
5. **Informações:** estúdio, idioma de áudio/legendas, classificação, data de estreia (bloco de texto).

| Ação | Comportamento |
|------|---------------|
| `UP`/`DOWN` | Entre zonas (botões → temporadas → episódios → elenco → relacionados), rolando a tela |
| `LEFT`/`RIGHT` | Dentro da zona (botões, chips, filas). Trocar de temporada (focar chip) recarrega a fila de episódios |
| `SELECT` episódio | Player do episódio |
| `SELECT` relacionado | Abre Detalhes do item (`Router.go('details', { itemId, fromPeek: false })`) |
| `BACK` | Se `fromPeek`: anima de volta ao Estágio 1 no mesmo item (reverso da transição). Senão: `Router.back()` (Home/tela anterior, foco restaurado) |

Para itens Radar: sem temporadas reais; botão primário desabilitado "Não disponível no servidor", mostra fonte (TMDB/AniList) e data de estreia.

---

## 5. Novos Lançamentos / Radar — `releases.js`

Inspirada no calendário de lançamentos da Crunchyroll, adaptada ao Design System.

**Layout**
- Fundo `--bg-app`. Cabeçalho: título **"Novos Lançamentos"** (`--fs-page`) a `top: 120px; left: 72px`; à direita, legenda dos selos.
- Seções agrupadas: **"Hoje"**, **"Ontem"**, **"Em Breve"** — cada título (`--fs-section`) com a data por extenso em `--text-muted` ("sábado, 29 de novembro").
- Itens em **2 colunas** com Flexbox (`flex-wrap: wrap`), cada card **876px** de largura (`(1920 − 144 − 24) / 2`), `margin-right: 24px` na coluna esquerda, `margin-bottom: 16px`.
- **Card horizontal** (altura 132px, `--bg-surface`, `--radius-card`, padding 12px):
  - Esquerda: thumbnail 16:9 **192×108** (`--radius-sm`).
  - Centro (margem 20px): título (`--fs-card-title`, 1 linha), episódio/tipo ("Episódio 5" / "Filme"), linha de tags: `Dub` / `Leg` (episódios) ou `Cinema` / `Streaming` (filmes) — badges pequenos.
  - Direita: **horário** (`--fs-meta`, `tabular-nums`, ex.: "19:00") e, abaixo, **selo de origem**: "No Servidor" (marca) ou "Radar TMDB" / "Radar AniList" (contorno discreto).
- Foco: variante Card de Lançamento (fundo `--bg-elevated`, anel `--color-focus-ring`, scale 1.02).
- Rolagem vertical por `translate3d`, mantendo a linha focada a partir de ~240px do topo.

| Ação | Comportamento |
|------|---------------|
| `UP`/`DOWN` | Linha anterior/seguinte (atravessa seções) mantendo a coluna |
| `LEFT`/`RIGHT` | Troca de coluna; `LEFT` na coluna esquerda abre a Sidebar |
| `SELECT` | Item no servidor → Detalhes (episódio/série); Radar → Detalhes em modo Radar |
| `BACK` | Abre a Sidebar (comportamento de seção principal, como a Home) |

**Conteúdo com servidor real (7b):** servidor (episódios/filmes de ontem e hoje + `/Shows/Upcoming`) + Radar: episódios de anime do AniList com **horário real** de exibição (tag "Japão") e estreias de cinema do TMDB (tag "Cinema", sem horário "—", janela de até 14 dias). Anime que está na biblioteca aparece com selo "No Servidor" e abre os Detalhes do servidor. Em cada dia: ordem por horário; sem horário vai para o fim. **Sem nenhum lançamento:** mensagem centralizada "Nada estreando por enquanto. Quando chegarem episódios ou estreias, eles aparecem aqui."

---

## 6. Ajustes — `settings.js`

**Layout**
- Título **"Ajustes"** (`--fs-page`). Lista vertical centralizada à esquerda (largura 960px, `left: 72px`, `top: 220px`), itens de 88px em `--bg-surface`, `--radius-pill`, rótulo à esquerda e valor à direita (`--text-secondary`).

| Item | Valor/ação |
|------|-----------|
| **Aparência** | "Escuro" / "Claro" — `SELECT`, `LEFT` ou `RIGHT` alterna **imediatamente** (`App.Theme.toggle()`, salvo em `localStorage['app.theme']`) |
| **Perfil** | Nome do perfil atual — `SELECT` → `Router.reset('profiles')` |
| **Servidor Jellyfin** | "Não configurado" (desabilitado visualmente, texto "Disponível na Fase 7") — espaço reservado para URL do servidor, usuário e status de conexão |
| **Sobre** | Versão do app, alvo "Tizen 4.0 · Chromium 56", servidor conectado ou "sem servidor" (D-97: não existe mais modo demonstração) |
| **Qualidade máxima** (8C) | Automática · 40 · 20 · 10 · 6 · 3 Mbps — `LEFT`/`RIGHT`/`SELECT` trocam; vale no HLS da TV |
| **Abertura e resumo** (8C) | Mostrar botão · Pular sozinho · Não mostrar |
| **Créditos e prévia** (8C) | Mostrar botão · Pular sozinho · Não mostrar |
| **Tela de descanso** (8E) | Desligada · 2 · **5 (padrão)** · 10 · 15 min — `LEFT`/`RIGHT`/`SELECT` trocam; `localStorage app.screensaver.delay` (§15) |

| Ação | Comportamento |
|------|---------------|
| `UP`/`DOWN` | Navega na lista |
| `LEFT` (fora de Aparência) | Abre a Sidebar |
| `BACK` | Abre a Sidebar |

Foco: variante item de lista (pílula `--btn-primary-bg`).

### 6.1 Servidor Jellyfin — `server.js` (rota `server`, Fase 7a; **reformulada na 8A**, ver §6.3)

- Mesmo layout de Ajustes: título "Servidor Jellyfin"; à esquerda, três campos (Endereço, Usuário, Senha) no formato de item de lista com o `<input>` à direita, e os botões **Conectar**, **Usar demonstração** e **Desconectar** (só quando conectado); à direita, painel de status (Demonstração / Conectando… / Conectado: servidor, versão, endereço, perfil / Erro: mensagem).
- OK num campo abre o teclado da TV (foco nativo no `<input>`); "Concluído"/Enter desce para o próximo campo; do último campo vai para "Conectar". Campo em edição ganha fundo próprio (`.is-editing`).
- Conectar com sucesso → aviso "Conectado a X como Y" → "Quem está assistindo?" com os usuários do servidor. Desconectar → apaga a configuração e volta aos perfis de demonstração.
- BACK volta para Ajustes. Pílula do menu mostra "Ajustes".

### 6.3 Servidor Jellyfin com vários servidores (8A — vale sobre a §6.1)

- Esquerda (rola por `App.Scroller` se passar da tela): **"Servidores salvos"** — um `.server-item` por servidor (nome, endereço; ✓ verde no ativo) → OK torna ativo e abre "Quem está assistindo?" (no ativo, só abre Perfis). **"Adicionar servidor"** — Endereço, Usuário (opcional), Senha (opcional) + **Conectar** e **Esquecer este servidor** (só com servidor ativo).
- Sem servidor salvo: só o formulário, com o endereço sugerido (D-97). Com servidores, o formulário começa vazio (é para um servidor novo); o mesmo servidor por outro endereço (mesmo ServerId) não duplica — atualiza o endereço.
- Conectar sem usuário: só salva o servidor e vai para Perfis (contas ocultas entram por "Adicionar perfil").
- **Esquecer:** 1º OK arma ("Confirmar: esquecer", painel explica); 2º OK encerra as sessões no servidor (`/Sessions/Logout`) e apaga. Sair do botão desarma. Havendo outro servidor, ele vira o ativo e abre Perfis; senão volta ao formulário.
- Painel à direita: servidor focado (endereço, versão, perfis que entraram neste aparelho) ou estado da conexão.

### 6.2 Perfis com servidor fora do ar (Fase 7a)

- "Quem está assistindo?" mostra a mensagem do erro e dois botões: **Tentar de novo** e **Servidor Jellyfin** (D-97).
- ~~Perfil com senha → aviso para entrar por Ajustes~~ → substituído pelo modal de login (8A, §11).

---

## 7. Player — `player.js` (prévia da Fase 6)

- **Informações de reprodução (30/11, D-85):** botão ⓘ nos controles (antes de "Áudio e legendas") abre um quadro no canto superior esquerdo: reprodutor (HTML5/AVPlay/Simulação), tipo de stream (direto/HLS), dimensões (tela · vídeo), quadros perdidos/decodificados, buffer, e a mídia original (formato, tamanho, bitrate, vídeo, profundidade, cores, áudio). Atualiza a cada 1s, fica aberto com os controles ocultos; `BACK` fecha o quadro antes de sair do Player.

- Tela cheia preta, vídeo HTML5 (desktop) ou `webapis.avplay` (TV), atrás de uma camada de controles que some após 4s sem input.
- Controles: título/episódio no topo esquerdo; na base, barra de progresso (`--color-brand`), tempo decorrido/total, botões ⏮ ⏯ ⏭, Áudio/Legendas.
- `PLAY_PAUSE`/`SELECT` alterna; `LEFT`/`RIGHT` ±10s (segurar acelera); `UP`/`DOWN` mostra controles; `BACK` salva progresso (`reportProgress`) e volta.
- **Implementado (Fase 6, D-52..D-59):** topo com título/episódio; barra do tempo `--color-brand` com marcador ao focar, tempo decorrido e restante; botões ⏮ ⏪ ⏯ ⏩ ⏭ e "Áudio e legendas" (painel em 2 colunas); controles somem em 4s reproduzindo e ficam com pausa; com controles ocultos toda tecla primeiro os revela (←/→ já buscam, com aceleração; OK já pausa); retomada pela fração salva com aviso "Continuando de 41:20"; fim de episódio → "A seguir" (8s); offline → simulação. Sem menu lateral.
- **Pausa longa (8E, D-151):** 15 min pausado → a sessão é encerrada no Jellyfin (posição salva, `/Sessions/Playing/Stopped`) e o vídeo é solto; ficam a arte do título, a barra na posição e o cartão **"Reprodução encerrada"** ("OK Continuar de 12:34 · BACK Sair"). `SELECT`/`PLAY_PAUSE`/`PLAY` retomam de onde parou (com o aviso "Continuando de…"); `BACK` sai; as outras teclas não fazem nada. A tela de descanso pode abrir por cima.


---

## 8. Estados transversais

- **Carregamento:** skeletons com `--bg-placeholder` nas dimensões finais (sem spinners no meio da tela); o foco pode entrar nas filas mesmo antes das imagens carregarem.
- **Vazio:** mensagem centralizada `--text-secondary` (ex.: "Sua lista está vazia").
- **Erro de dados:** toast no rodapé (`--bg-glass`, 4s) + manter a tela utilizável.
- **Toast:** pílula centralizada na base (`bottom: 64px`), `--fs-meta`, entra com `opacity` + `translate3d(0, 16px, 0)`.
- **Seções ainda não implementadas** (Buscar, Lançamentos, Ajustes): `placeholder.js` mostra ícone, fase prevista, descrição e botões. Ajustes provisório tem atalhos: Alternar tema, Trocar perfil, Design System. `BACK`/`UP`/`LEFT` abrem o menu.

---

## 9. Design System — `designSystem.js` (ferramenta de desenvolvimento)

Disponível só com `App.Config.dev = true`: item "Design System" no menu lateral, atalho em Ajustes provisório, ou abrindo `index.html#design-system`.

**Layout**
- Coluna de conteúdo à esquerda (`left: 72px`, largura 1288px) rolada por `App.Scroller`; **inspetor fixo** à direita (440px, `--bg-glass`) com: amostra de cor (quando for cor), nome, `token: valor atual`, descrição de uso, tema atual, última tecla capturada e zona/índice focado.
- Seções: Tema (botões Claro/Escuro com `.is-selected`), Cores (Marca · Superfícies e texto · Mídia e classificação), Tipografia, Espaçamento, Raios, Botões (superfície + faixa de mídia), Badges/selos/progresso, Ícones, Cards e foco (pôsteres reais + placeholder gerado), Perfis e menu lateral, Superfície de mídia, Movimento (bolinha percorre a trilha na duração do token).
- Valores são lidos com `getComputedStyle` e **atualizados ao trocar o tema**.

**Regra:** usa os mesmos geradores (`App.UI.*`) e classes das telas reais. Ao criar/alterar um componente ou token, atualize esta tela na mesma etapa.

| Ação | Comportamento |
|------|---------------|
| Setas | Navegam por todos os exemplos (grades de cores/ícones/espaços como grid; listas como grid de 1 coluna) |
| `SELECT` em Tema | Aplica Claro/Escuro |
| `UP` no topo / `LEFT` na borda / `BACK` | Abrem o menu lateral |

---

## 10. Rodada de ajustes de 30/11 (feedback com referências do Apple TV)

Vale sobre o que estiver diferente nas seções acima.

### 10.1 Home
- **Hero em foco (D-93):** ocupa 860px; a 1ª fila espia na base sobre a arte (texto claro, sem painel). Ao descer, parallax: a arte sobe mais devagar (45%) com leve zoom e o painel a corta (D-94). **Painel das filas (D-80):** as filas ficam num painel (`--home-panel`, levemente translúcido) que começa na base do Hero. Ao focar a 1ª fila, o painel sobe até y = 420 e o Hero fica compacto acima (`.is-compact`: some badge/metadados/sinopse; ficam título, botões e pontos). Rolando além, o Hero esmaece (`.is-dimmed`). A arte do Hero ocupa só 1080px (`--hero-media-h`).
- **Cards maiores:** pôster 256×384; Continuar Assistindo 240×300 → 534×300 ao focar.
- **Continuar Assistindo:** OK vai **direto para o Player** (sem Peek).
- **Editoriais/Radar:** ao focar, o card se estende de 520 para 780px e a sinopse passa de 2 para 4 linhas (mesma exceção de `width` do Continuar Assistindo).

### 10.2 Peek e Detalhes
- **Vizinhos no Peek** quase opacos (`opacity: 0.9` no cartão); o conteúdo (título, sinopse, botões) fica com a mesma opacidade do ativo — trocar a opacidade do texto a cada troca de cartão travava a TV por 1–2 s (D-144, substitui o 0.8 da D-91).
- **Voltar mantém a posição (D-89):** abrir um Relacionado/pessoa e voltar retorna à mesma rolagem e ao mesmo card.
- **Expansão lateral (D-81):** ao ir para a tela cheia, título/sinopse/botões e as seções deslizam da borda do cartão (198px) até a safe area (72px); créditos vão para a direita. Só `transform` (variável `--dview-shift`).
- **Seções (ordem):** Temporadas e episódios · **Relacionados** (servidor + recomendações do TMDB, o que está na biblioteca vira item do servidor) · **Trailers** (locais do Jellyfin + do YouTube) · **Conteúdo bônus** (SpecialFeatures) · Elenco e equipe · Informações · **Informações de mídia**.
- **Trailers/bônus:** card 16:9 448×252 com título e duração (ou "YouTube") sobre a arte. Trailer/bônus local toca no Player; do YouTube abre o app do YouTube na TV (no PC, nova aba) — o embed não toca dentro do app (Erro 153), D-84.
- **Informações de mídia (D-82):** quadro com colunas Arquivo (formato, nome, tamanho, bitrate) · Vídeo (título, codec, perfil, nível, resolução, proporção, entrelaçado, fps, bitrate, bits, intervalo, cores, pixel) · Áudio n · Legenda n. Filme: o arquivo do filme. **Série: o episódio focado** na fila de episódios (ou o de "Continuar"). Radar: não aparece.
- **Elenco → OK** abre a página da pessoa (§10.3). Personagens do AniList não têm página (aviso).

### 10.3 Pessoa — `person.js` (rota `person`, "sobre os autores")
- Params: `{ personId, person?, fromPeek? }`. Fundo do tema (claro/escuro). Sem menu lateral; `BACK` volta (e reabre o Peek se veio dele).
- Topo: foto circular 280px (iniciais enquanto carrega), nome (`--fs-page`), função em `--color-brand` ("Elenco · como P. T. Barnum" / "Direção"), nascimento (idade) e local, biografia em caixa focável: prévia cortada em JS (`Utils.truncateText`, ~460 caracteres, um único "…" — sem "...."); com texto cortado, o foco mostra "OK · Ler biografia completa" e OK abre o **modal de leitura** (`App.TextModal`: painel 1200px, texto inteiro em parágrafos, ↑/↓ rolam ~4 linhas por toque com bordas esmaecidas, BACK ou OK fecham e o foco volta à biografia). Sombra de foco leve (`--shadow-focus-soft`).
- Filas de pôsteres: **No servidor** (títulos da biblioteca com a pessoa) e **Outros trabalhos · No Radar** (créditos do TMDB por popularidade, sem o que está no servidor). OK → Detalhes.
- Dados: Jellyfin `/Items/{personId}` (Overview, PremiereDate, ProductionLocations, ProviderIds.Tmdb) + `/Items?PersonIds=`; pessoa só do TMDB (`tmdbp-N`): `/person/{id}` + `/combined_credits`.

### 10.4 Teclado virtual e Busca — `keyboard.js`, `search.js` (D-86)
- **App.Keyboard:** visor (senha com •), grade 10×3 (letras; "123" → números, símbolos e acentos), linha de ações ⇧ · 123/ABC · Espaço · Apagar · Limpar (· Concluído no modal). Tecla 72×64, focada em `--color-brand`. Teclado físico (PC) e números do controle também digitam; Enter logo após digitar no físico confirma.
- **Modal** nos campos do formulário do servidor (substitui o teclado nativo da TV; os `<input>` ficam só leitura): título do campo + dica; BACK cancela; Concluído grava e desce para o próximo campo.
- **Buscar (rota `search`):** teclado à esquerda; resultados à direita atualizam 450ms depois da última tecla (mín. 2 letras): **No servidor (n)** e **Fora do servidor · No Radar (n)** (TMDB /search/multi + AniList). → na borda direita do teclado vai aos resultados; ← na 1ª capa volta; ← na borda esquerda e BACK abrem o menu. OK numa capa → Detalhes (a Busca mantém texto e resultados ao voltar).

### 10.5 Início do app sem demonstração (D-97)
- Sem servidor salvo, o app abre direto em **Servidor Jellyfin** com o endereço de `App.Config.defaultServerUrl` já preenchido (usuário e senha pelo teclado virtual). Com servidor salvo, abre em "Quem está assistindo?" (que já consulta o servidor). "Desconectar" esquece o servidor e volta ao formulário.

---

## 11. Modal de login — `loginModal.js` (Fase 8A)

Aberto por `App.Session.enter` (perfil com senha sem sessão, ou sessão expirada) e por "Adicionar perfil" (Perfis e página "Mudar de perfil" do menu). Overlay com `--bg-dim`, painel de 960px centralizado; camada de foco `login` (modal: nada vaza para baixo).

- **Cabeçalho:** avatar do perfil (ou "+") · "Entrar como <nome>" / "Adicionar perfil" · nome do servidor.
- **Escolha:** "Como você quer entrar?" (ou a mensagem do motivo, ex.: "A sessão de X expirou") + 2 opções lado a lado: **Quick Connect** ("Aprove um código no celular, sem digitar senha") e **Senha** / **Usuário e senha**. Se o servidor responder que o Quick Connect está desligado, a opção fica esmaecida e o foco vai para a senha.
- **Quick Connect:** código de 6 dígitos (3 + 3) pedido ao servidor; passos "abra o Jellyfin no celular/computador → Configurações › Quick Connect → digite o código"; status "Aguardando aprovação…" com ponto pulsando. O app confere a cada 3s; aprovado → "Aprovado! Entrando…" → entra como **quem aprovou** (pode ser outra conta). Expirado → "O código expirou" e o foco vai para **Novo código**. Falha de rede: avisa e continua tentando. Botões: Novo código · Voltar.
- **Senha:** teclado virtual embutido **grande** (`App.Keyboard` `size:'lg'`, teclas 100×88; ←/→ nas bordas dão a volta na linha), "Entrar"; ao adicionar, primeiro "Nome de usuário" ("Continuar") e depois "Senha de <usuário>". Erro → "Usuário ou senha incorretos" e o campo recomeça vazio. Teclado físico também digita (PC).
- Sucesso: toast "Entrou como <nome>", o token fica salvo (o perfil passa a entrar direto) e a tela segue para a Home.

| Ação | Comportamento |
|------|---------------|
| `LEFT`/`RIGHT` | Entre as opções / botões |
| `SELECT` | Escolhe a opção / aciona o botão / tecla do teclado |
| `BACK` | Volta uma etapa (senha → usuário → escolha; código → escolha); na escolha, cancela sem aviso |

## 12. Organização sincronizada (Fase 8B)

- **Detalhes — ações:** Reproduzir · Minha Lista (+/✓, `IsFavorite`) · **Curtir** (👍, `Likes`; toast "Você curtiu…"/"Curtida removida") · **Adicionar à playlist** · Visto. Título do Radar: sem Curtir/Playlist. Com episódio aberto, Curtir/Playlist valem para a série.
- **Adicionar à playlist** (`App.ChoiceModal`): "Nova playlist…" (teclado virtual → cria já com o título) + as playlists do usuário; ✓ = o título está nela (valor "Nesta playlist"), senão a contagem. OK alterna (adiciona/remove) e o modal continua aberto com status ("Adicionado a …"). BACK fecha.
- **Sinopse completa:** se a sinopse passa de 3 linhas, ↑ a partir dos botões foca o texto; OK abre o `App.TextModal` (título + "Sinopse"; num episódio, o episódio e a série).
- **Listas** (menu, depois de Minha Lista; rota `home` com `filter:'lists'`, sem Hero): "Curtidos" + uma fila por playlist, na ordem da playlist. Cards abrem o Peek. Vazia: "Nada por aqui ainda. Em Detalhes, curta títulos ou use o botão de playlist para criar a primeira." Mudanças feitas nos Detalhes recarregam a tela ao voltar (`State.listsDirty`).
- **Próximos Episódios:** fila wide (layout `resume`) logo após Continuar Assistindo no Início, em Séries e nas bibliotecas de séries; OK toca o episódio direto.
- **Coleções:** a biblioteca "Coleções" do Jellyfin aparece no menu (ícone `collection`) como catálogo sem Hero. Detalhes de uma coleção: "N títulos", fila **Nesta coleção** (OK toca o título), Reproduzir = 1º título não visto, sem Playlist/Visto. Detalhes de um filme que pertence a uma coleção: fila **Parte da coleção · <nome>** (capa da coleção primeiro, depois os outros títulos), antes de Relacionados.
- **Menu lateral:** com mais de 10 itens a lista rola (item focado centralizado); perfil e logo ficam fixos.

## 14. Descoberta (Fase 8D)

- **Fila "Explorar"** em cada biblioteca (exceto Coleções) e em Filmes/Séries do menu, logo depois de Continuar Assistindo/Próximos Episódios: "Todos os títulos" · "Me surpreenda" · um card por gênero (até 24). OK → tela Explorar (já filtrada pelo gênero); "Me surpreenda" sorteia e abre os Detalhes.
- **Explorar — `browse.js`** (rota `browse`, sem menu lateral; BACK volta): sobrancelha com a biblioteca, título (gênero ou "Todos os títulos") e contagem. Barra: **Ordem** (A–Z, Adicionados recentemente, Lançamento, Mais bem avaliados, Aleatória — a última fica salva), **Gênero**, **Mostrar** (Todos, Não vistos, Na Minha Lista) — cada uma abre o `App.ChoiceModal` — e **Me surpreenda** (sorteia com os filtros atuais). Grade 6 por linha que carrega de 60 em 60 perto do fim. OK numa capa → Peek; ▶❚❚ toca. Vazio: "Nenhum título com esses filtros."
- **Busca (redesenhada — D-139):** à esquerda o teclado e, abaixo dele, **Buscas recentes** (chips; até 8; OK refaz a busca; X apaga). À direita uma coluna que rola com o foco:
  - *Campo vazio:* "Para começar · O que vamos assistir?", fila **Talvez você goste** (títulos não vistos ao acaso) e chips **Gêneros no servidor** (OK → Explorar de todo o servidor naquele gênero).
  - *Buscando:* "Buscando · “termo”" com skeleton do resultado.
  - *Resultados:* "Resultados · “termo”", "N no servidor · M no Radar", filtros **Tudo · Filmes · Séries · Animes** com contagem (filtram no aparelho), **Melhor resultado** (card largo com arte, logo/nome, meta, sinopse; com foco mostra ▶ Assistir · OK Detalhes) e as filas **No servidor** e **Fora do servidor · No Radar**. Sem nada no filtro: "Nada em "Séries" para "…"".
  - *Nada encontrado:* "Nada para “termo”" com dica.
  - Navegação: → do teclado entra na coluna (1º item); ← de qualquer item da coluna volta ao teclado; ↓ no teclado → ações → buscas recentes. Uma busca entra no histórico quando se abre/toca um resultado dela.
- **Logo oficial:** Hero, Peek, Detalhes e Melhor resultado da Busca mostram a logo do título (episódio → logo da série) quando o Jellyfin tem; enquanto ela carrega, um skeleton no lugar; sem logo, o nome; se a imagem falhar (ou 6 s sem carregar), o nome.
- **Skeletons (D-140):** Home, Explorar, Busca, Novos Lançamentos e Pessoa mostram a forma do conteúdo pulsando em vez de "Carregando…" (lista em `.ai/02` §9.18).

## 13. Player avançado (Fase 8C)

- **Antes de tocar:** item completo + `PlaybackInfo` (com o teto de Qualidade máxima) + segmentos, em paralelo. Faixas de áudio/legenda padrão = as que o Jellyfin escolheu pela conta do usuário. Sem PlaybackInfo, o painel mostra os idiomas do item como antes.
- **Áudio e legendas:** faixas reais ("Português · AC3 5.1 · Padrão", "Inglês · SRT · Forçada"); legendas começam por "Desativadas". Coluna **Qualidade** (Automática · 40 · 20 · 10 · 6 · 3 Mbps — a mesma preferência de Ajustes; na TV recarrega o stream na mesma posição, no PC só avisa). Com 2+ versões do arquivo surge a coluna **Versão** (nome + Mbps). Enquanto o vídeo prepara, OK/Play não fazem nada (o início é automático). Na TV, trocar faixa/versão recarrega o stream na mesma posição (sem o aviso "Continuando de…"); legendas queimadas. No PC, legenda de texto vira `<track>`; áudio e legenda de imagem ficam só marcados (toast avisa).
- **Capítulos:** marcas na barra e o nome do capítulo atual entre os tempos. Com 2+ capítulos aparece **Cenas** (à esquerda dos controles): gaveta com as cenas no lugar da barra (←/→ rolam, OK pula para a cena e fecha, BACK fecha e volta ao botão).
- **Prévia ao buscar:** a cada ←/→ (ou busca na barra), miniatura de 320px acima do marcador com tempo e capítulo — Trickplay; sem ele, a miniatura do capítulo; sem nenhum, só o aviso "+0:30". Some 1,5s depois.
- **Pular segmentos** (MediaSegments): ao entrar em abertura/resumo/créditos/prévia/comercial, botão flutuante à direita — "Pular abertura", "Pular resumo", "Pular créditos" (ou **"Próximo episódio"** se houver), "Pular prévia", "Pular comercial". Aparece mesmo com os controles ocultos; aí OK pula direto. Com os controles visíveis ele fica acima da barra (↑ a partir da barra chega nele). Some ao sair do trecho.
- **Pulo automático:** Ajustes › "Pular sozinho" pula uma vez por trecho com o aviso "Abertura pulada"/"Créditos pulados"…; nos créditos com próximo episódio abre o "A seguir" (dá para cancelar). "Não mostrar" ignora o tipo. Comercial é sempre botão.
- **Relatórios:** `PlaySessionId`, versão e faixas escolhidas vão no início/progresso/fim da sessão.

## 15. Tela de descanso — `screensaver.js` (Fase 8E)

- **Quando abre:** depois do tempo de Ajustes › Tela de descanso (padrão 5 min) sem **nenhuma tecla**. Não abre: sem perfil ativo, com a splash, com o app em segundo plano, com o modal de login aberto (código do Quick Connect na tela), em **Perfis**, no **Servidor Jellyfin** e no **Player** carregando ou tocando (pausado, abre). Se a tela pede "acordado", confere de novo a cada 30 s.
- **O que mostra:** filmes do servidor em ordem aleatória (até 40 por rodada; sem filmes com arte, entram séries), pedidos com a sessão do perfil ativo — o Jellyfin já tira bibliotecas sem acesso e títulos acima da classificação permitida para a conta. Cada título fica 12 s: fundo grande com zoom lento, logo oficial (ou nome), ClassInd, ano · gêneros · duração; troca por crossfade. Relógio e data no canto superior direito, logo do app no inferior direito, "Pressione qualquer tecla para voltar" nos primeiros 5 s. Sem títulos: logo grande + relógio.
- **Teclas:** **qualquer tecla** (inclusive BACK/Return e teclas de mídia) fecha e volta exatamente onde o usuário estava, **sem** disparar a ação da tecla; a tecla segurada continua ignorada até ser solta. A tecla seguinte já age normalmente.
- **Por baixo:** a Home pausa o avanço do Hero enquanto ela está aberta; nada mais muda (foco, rolagem, Peek, menu ficam como estavam).
- **Dev:** `index.html#screensaver` abre a Home do último perfil com a tela de descanso na hora; na tela Design System, OK na amostra ou no botão "Ver tela de descanso".
