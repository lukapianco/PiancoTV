# 03 — Arquitetura

> Restrições de sintaxe: `01-TIZEN-CONSTRAINTS.md`. Visual: `02-DESIGN-SYSTEM.md`. Comportamento das telas: `04-SCREENS-SPEC.md`.

## 1. Árvore de diretórios

```
/
├── index.html                  # Palco 1920×1080, carrega CSS e scripts na ordem abaixo
├── CLAUDE.md
├── .ai/                        # Documentação de governança
├── css/
│   ├── reset.css               # Reset mínimo, box-sizing, body overflow hidden
│   ├── tokens.css              # CSS Custom Properties + temas dark/light
│   ├── components.css          # Botões, badges, cards, focus, sidebar, carrossel, peek
│   └── screens.css             # Layout específico de cada tela
├── js/
│   ├── core/
│   │   ├── utils.js            # (extensão) helpers de DOM, pub/sub App.Events, formatação
│   │   ├── icons.js            # (extensão) SVGs inline em App.Icons
│   │   ├── theme.js            # App.Theme — carregado no <head>
│   │   ├── input.js            # App.Input — teclado/controle → ações
│   │   ├── focus.js            # App.Focus — navegação espacial e camadas de foco
│   │   └── router.js           # App.Router — pilha de telas e ciclo de vida
│   ├── services/
│   │   ├── mockData.js         # App.MockData — dados ricos no formato DTO Jellyfin
│   │   ├── api.js              # App.Api — fachada assíncrona + App.MockProvider
│   │   ├── radar.js            # App.Radar — fora do servidor (TMDB + AniList): fila, calendário, busca, pessoas, relacionados
│   │   ├── jellyfin.js         # App.JellyfinProvider — servidor real (connect, create, config salva)
│   │   └── playerPrefs.js      # App.PlayerPrefs — preferências do Player neste aparelho (8C)
│   ├── secrets.js              # App.Secrets — chave do TMDB do DONO (não versionar; vai no .wgt; Claude não lê)
│   ├── secrets.example.js      # modelo vazio de secrets.js
│   ├── components/
│   │   ├── keyboard.js         # App.Keyboard — teclado virtual (embutido na Busca, modal nos campos) — D-86
│   │   ├── textModal.js        # App.TextModal — modal de leitura de texto longo (↑/↓, BACK) — D-103
│   │   ├── choiceModal.js      # App.ChoiceModal — modal de escolha em lista (playlists, 8B)
│   │   ├── loginModal.js       # App.LoginModal — entrar num perfil: Quick Connect ou senha (8A)
│   │   ├── screensaver.js      # App.Screensaver — tela de descanso por inatividade (8E)
│   │   ├── ui.js               # (extensão) App.UI — geradores de marcação: avatar, profileTile, button, badges, posterCard
│   │   ├── toast.js            # (extensão) App.Toast — aviso curto na base
│   │   ├── scroller.js         # (extensão) App.Scroller — rolagem vertical por transform que segue o foco
│   │   ├── sidebar.js          # App.Sidebar — pílula + painel flutuante
│   │   ├── carousel.js         # App.Carousel — fila horizontal (poster/resume/editorial/episode/extra/cast/library)
│   │   ├── hero.js             # (extensão) App.Hero — banner de destaques da Home
│   │   ├── detailsView.js      # (extensão) App.DetailsView — página de detalhes (Peek e rota)
│   │   ├── playerEngine.js     # (extensão) App.PlayerEngine — avplay | html5 | simulated
│   │   └── peekModal.js        # App.PeekModal — Estágio 1 de detalhes
│   ├── screens/
│   │   ├── person.js           # App.PersonScreen — página de pessoa (rota person) — §10.3
│   │   ├── browse.js           # App.BrowseScreen — Explorar biblioteca (rota browse, 8D)
│   │   ├── search.js           # App.SearchScreen — Buscar com teclado virtual (rota search) — §10.4
│   │   ├── profiles.js         # App.ProfilesScreen
│   │   ├── home.js             # App.HomeScreen (também modo catálogo: bibliotecas do servidor, Filmes/Séries/Animes, Minha Lista)
│   │   ├── placeholder.js      # (extensão) App.PlaceholderScreen — "Em breve" para rotas futuras
│   │   ├── designSystem.js     # (extensão, dev) App.DesignSystemScreen — Design System vivo
│   │   ├── details.js          # App.DetailsScreen — Estágio 2 (fullscreen)
│   │   ├── releases.js         # App.ReleasesScreen (grid 2 colunas por seção)
│   │   ├── settings.js         # App.SettingsScreen (lista + painel descritivo)
│   │   ├── player.js           # App.PlayerScreen (controles, busca, áudio/legendas, "A seguir")
│   │   └── server.js           # App.ServerScreen — Ajustes › Servidor Jellyfin (formulário)
│   └── app.js                  # Bootstrap: App.Config, App.Session, auto-scale, rotas, rota inicial
├── assets/
│   ├── img/                    # Logo, ícone do app, imagens mock opcionais
│   └── (fase 7c) config.xml, icon.png para o .wgt
└── tools/                      # Só desenvolvimento (Node puro, sem dependências; nunca vai para a TV)
    └── fake-jellyfin.js        # APOSENTADO (D-106): testes usam o Jellyfin real do dono; não estender
```

`utils.js` e `icons.js` são extensões propostas à árvore base para evitar duplicação; qualquer outro arquivo novo deve ser justificado e registrado no `HANDOFF.md`.

## 2. `index.html` e ordem de carregamento

```html
<!DOCTYPE html>
<html lang="pt-BR" data-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=1920, height=1080, user-scalable=no">
  <title>TV Piancó</title>
  <link rel="stylesheet" href="css/reset.css">
  <link rel="stylesheet" href="css/tokens.css">
  <link rel="stylesheet" href="css/components.css">
  <link rel="stylesheet" href="css/screens.css">
  <script src="js/core/theme.js"></script>
  <script>App.Theme.applySaved();</script>   <!-- antes do primeiro paint -->
</head>
<body>
  <div id="app-viewport">             <!-- palco 1920×1080 escalado -->
    <div id="screen-root"></div>      <!-- telas montadas pelo Router -->
    <div id="sidebar-root"></div>
    <div id="overlay-root"></div>     <!-- Peek, toasts -->
  </div>
  <script src="js/core/utils.js"></script>
  <script src="js/core/icons.js"></script>
  <script src="js/core/input.js"></script>
  <script src="js/core/focus.js"></script>
  <script src="js/core/router.js"></script>
  <script src="js/services/mockData.js"></script>
  <script src="js/services/api.js"></script>
  <script src="js/secrets.js"></script>        <!-- do dono; se faltar, o Radar usa só o AniList -->
  <script src="js/services/radar.js"></script>
  <script src="js/services/jellyfin.js"></script>
  <script src="js/services/playerPrefs.js"></script>
  <script src="js/components/ui.js"></script>
  <script src="js/components/toast.js"></script>
  <script src="js/components/scroller.js"></script>
  <script src="js/components/carousel.js"></script>
  <script src="js/components/hero.js"></script>
  <script src="js/components/playerEngine.js"></script>
  <script src="js/components/detailsView.js"></script>
  <script src="js/components/peekModal.js"></script>
  <script src="js/components/sidebar.js"></script>
  <script src="js/components/keyboard.js"></script>
  <script src="js/components/textModal.js"></script>
  <script src="js/components/choiceModal.js"></script>
  <script src="js/components/loginModal.js"></script>
  <script src="js/components/screensaver.js"></script>
  <script src="js/screens/profiles.js"></script>
  <script src="js/screens/home.js"></script>
  <script src="js/screens/details.js"></script>
  <script src="js/screens/person.js"></script>
  <script src="js/screens/browse.js"></script>
  <script src="js/screens/releases.js"></script>
  <script src="js/screens/search.js"></script>
  <script src="js/screens/settings.js"></script>
  <script src="js/screens/player.js"></script>
  <script src="js/screens/server.js"></script>
  <script src="js/screens/placeholder.js"></script>
  <script src="js/screens/designSystem.js"></script>
  <script src="js/app.js"></script>
</body>
</html>
```

Deve funcionar abrindo via `file://` **e** via servidor estático (`python -m http.server`). Por isso dados mock são JS (não JSON via `fetch`).

> Estado real: o `index.html` só inclui os arquivos que já existem. `css/screens.css` e as tags de `components/` e `screens/` entram na fase em que cada arquivo é criado, sempre nesta ordem.

## 3. Padrão de módulo

IIFE registrada em `window.App` (ver `01-TIZEN-CONSTRAINTS.md` §4). Dependências resolvidas em tempo de execução. Nenhum efeito colateral ao carregar.

## 4. Bootstrap (`js/app.js`)

1. `applyScale()` + listener de `resize` (auto-scale 1920×1080; ver constraints §5.1).
2. `App.Input.init()` (registra teclas Tizen, listener `keydown`) e `App.Screensaver.init(#app-viewport)` (8E: ouvintes `keydown`/`keyup` na captura da **window**, que rodam antes do `App.Input`, e o relógio de inatividade).
3. `App.Focus.init()`.
4. `App.Sidebar.init(document.getElementById('sidebar-root'))`.
5. Registro das telas no Router: `App.Router.register('profiles', App.ProfilesScreen)` etc.
6. `App.Router.reset('profiles')` — sempre abre em Perfis. **Em dev** (`App.Config.dev`), `index.html#<rota>` abre direto na rota (ex.: `#design-system`, `#home`) restaurando o último perfil via `App.Session.restore()`, e o `#hash` acompanha a rota atual (recarregar mantém a tela).

Estado global (em `app.js`):
- `App.Config = { dev: true }` — liga a rota/menu do Design System e as rotas por `#hash`. **Desligar no build da TV (Fase 7).**
- `App.Session` — `getUser()`, `userId()`, `setUser(profile)` (salva `app.lastProfileId`, emite `profile:change`), `switchTo(profile)`, `restore()`; **8A:** `enter(profile)` (= `switchTo`; se o provider rejeitar com `err.code === 'needs-login'`, abre o `App.LoginModal` e entra com o perfil devolvido) e `addProfile()` (modal em modo "add"). Cancelar rejeita com `err.cancelled` — as telas não mostram aviso nesse caso.

## 5. Utilidades (`js/core/utils.js`)

- `App.Utils.el(tag, className, attrs)` — cria elemento; `App.Utils.html(str)` — template string → fragmento.
- `App.Utils.escape(str)` — escapar texto vindo de dados antes de interpolar em HTML.
- `App.Utils.formatRuntime(ticks)` → `"2 h 5 min"`; `formatRemaining(item)` → `"5 min restantes"`; `formatEpisode(item)` → `"T2 E2"`; `formatClock(date)` → `"19:38"`.
- `App.Utils.storage.get/set(key, fallback)` — `localStorage` com `try/catch` e prefixo `app.`.
- `App.Events.on(name, fn)`, `off(name, fn)`, `emit(name, payload)` — pub/sub mínimo. Eventos: `theme:change`, `profile:change`, `route:change`, `sidebar:open`, `sidebar:close`.

## 6. InputManager (`js/core/input.js`)

Traduz teclado (PC) e controle Samsung (TV) em **ações padronizadas**:
`UP`, `DOWN`, `LEFT`, `RIGHT`, `SELECT`, `BACK`, `PLAY_PAUSE` (+ opcionais `PLAY`, `PAUSE`, `STOP`, `FF`, `RW`, `RED`, `GREEN`, `YELLOW`, `BLUE`).

### 6.1 Mapeamento por `keyCode`

| Ação         | Teclado PC                         | Controle Samsung                 |
|--------------|------------------------------------|----------------------------------|
| `UP`         | ↑ (38), W (87)                     | 38                               |
| `DOWN`       | ↓ (40), S (83)                     | 40                               |
| `LEFT`       | ← (37), A (65)                     | 37                               |
| `RIGHT`      | → (39), D (68)                     | 39                               |
| `SELECT`     | Enter (13), Espaço (32)            | Enter/OK (13)                    |
| `BACK`       | Backspace (8), Escape (27)         | Return (10009)                   |
| `PLAY_PAUSE` | P (80)                             | 10252; Play 415 / Pause 19 → `PLAY`/`PAUSE` |
| `STOP`/`FF`/`RW` | —                              | 413 / 417 / 412                  |
| Cores        | F1–F4 (112–115)                    | 403 / 404 / 405 / 406            |

- **Digitando num `<input>` (D-64):** letras/WASD/P/Espaço/Backspace ficam com o campo; ←/→ movem o cursor; ↑/↓ saem do campo e navegam; Enter ou "Concluído" do teclado da TV (65376) → `blur` + evento `input:commit`; Esc, Return (10009) ou "Cancelar" (65385) → `blur` + `input:cancel`. A tela decide o que fazer (ex.: Servidor desce para o próximo campo no `commit`).
- Teclas da TV além de setas/OK/Return são registradas via `tizen.tvinputdevice.registerKey` dentro de `init()`.

### 6.2 Fluxo

```
keydown → keyCode → ação → (throttle por repetição ~90ms) → preventDefault
       → App.Input notifica o handler ativo:
            1. App.Focus.handle(action)            (navegação dentro da camada atual)
            2. se não consumida → camada/tela atual: onAction(action)
            3. BACK não consumido → App.Router.back()
```

API: `init()`, `onAction(fn)` (um único despachante central, instalado pelo `app.js`), `setEnabled(bool)` (bloquear durante transições críticas, ex.: troca de rota), `ACTIONS` (constantes).

## 7. FocusManager (`js/core/focus.js`)

Navegação espacial baseada em **zonas** (mais previsível e barata que geometria pura).

### 7.1 Conceitos

- **Camada (layer):** contexto de foco isolado. Pilha: `screen` → `sidebar` → `peek`. Só a camada do topo recebe input. `pushLayer(name, zones, options)` / `popLayer()` restaura o elemento focado anteriormente.
- **Zona:** grupo ordenado de focáveis com orientação `horizontal` (fila, botões) ou `vertical` (menu, lista) ou `grid` (lançamentos 2 colunas: índice = linha × colunas + coluna).
- Cada zona lembra seu **último índice focado** (`memory`), usado ao reentrar (Netflix/Apple TV).
- Zonas são empilhadas verticalmente em uma camada; `UP/DOWN` muda de zona (horizontal) ou de item (vertical).

### 7.2 Regras de movimento

1. Movimento dentro da zona pelo índice. Na borda, o evento "escapa" para:
   - a zona vizinha na direção (se houver), focando o índice lembrado — ou o item mais próximo horizontalmente se não houver memória;
   - senão, o callback `onEdge(direction, zone)` da tela (ex.: `LEFT` na borda esquerda abre a Sidebar; `UP` acima do Hero abre a Sidebar; `RIGHT` no último botão do Hero avança slide).
2. Itens com `.is-disabled` são pulados.
3. Ao focar: remove `.is-focused` do anterior, aplica no novo, dispara `onFocus(item, index, zone)` da zona (é aqui que carrosséis rolam e o Continuar Assistindo expande) e `onBlur` no anterior.
4. `SELECT` chama `onSelect(item, index, zone)`.

### 7.3 API

```
App.Focus.init()
App.Focus.pushLayer(name, zones, { onEdge, onBack, initialZone, initialIndex })
App.Focus.popLayer()                      // restaura foco da camada abaixo
App.Focus.setZones(zones)                 // substitui zonas da camada atual (re-render)
App.Focus.focus(zoneId, index)            // foco programático
App.Focus.handle(action) → boolean        // true se consumiu
App.Focus.current() → { layer, zoneId, index, el }
```

Zona: `{ id, el, orientation, columns, items: () => NodeList|Array, onFocus, onBlur, onSelect, wrap: false, enter: 'memory'|'nearest'|'first', nav: { up|down|left|right: 'zoneId' | null | fn(zone, dir) } }`.

Implementação (Fase 1):
- `nav[dir]` sobrescreve a vizinhança padrão: string = id da zona destino; `null` = bloqueia (vai para `onEdge`); função retorna `true` (tratou), um id de zona, ou nada (→ `onEdge`). Útil para "RIGHT no `[›]` do Hero avança slide".
- `pushLayer` **não** chama `onBlur` da camada de baixo (o card focado sob o Peek continua expandido); `popLayer` restaura o foco e chama `onFocus` de novo.
- Também disponíveis: `focusElement(el)`, `refresh()`, `hasLayer(name)`, `saveState()/restoreState()` (usados pelo Router), `reset()`.
- Emite `focus:change` com `{ layer, zoneId, index, el }`.
- **Páginas empilhadas verticalmente** (Design System, Detalhes, Ajustes): para uma lista vertical que fica entre outras zonas, use `orientation: 'grid', columns: 1`. Assim ↑/↓ nas pontas passam para a zona anterior/seguinte (uma zona `vertical` sai pelas laterais, que é o certo para menus).
- Rolagem vertical que segue o foco: `App.Scroller.create(content, { onChange })` e, no `onFocus` da zona, `scroller.follow(el, sectionEl)`.

## 8. Router (`js/core/router.js`)

- Pilha de rotas em memória (sem hash/URL). `go(name, params)` empilha; `replace(name, params)`; `back()` desempilha; `reset(name, params)` limpa a pilha (ex.: trocar perfil).
- Registro: `register(name, def)`. Se `def.create` existir, o Router cria **uma instância nova por entrada** na pilha (permite Detalhes → Relacionado → Detalhes); senão `def` é usado como singleton. Padrão recomendado para telas: `App.HomeScreen = { create: function () { ...; return { mount, unmount, ... }; } }`.
- Contrato de tela:
  ```
  {
    mount(container, params, context)   // cria DOM, registra camada de foco 'screen'; context.restore = { zoneId, index } | null
    unmount()                  // remove DOM, timers, listeners
    onAction(action) → bool    // ações não tratadas pelo Focus (opcional)
    onBack() → bool            // true = tratou (ex.: Home abre sidebar); false = Router.back()
    onResume(params)           // voltou a ser topo da pilha (opcional; restaurar foco)
    keepAwake() → bool         // (8E, opcional) true = a tela de descanso não abre agora
  }
  ```
- Telas escondidas na pilha podem permanecer montadas com `display: none` (preserva posição de rolagem/foco, ex.: Home sob Detalhes) — decisão por tela via flag `keepAlive: true`.
- BACK na raiz (`profiles`): na TV chama `tizen.application.getCurrentApplication().exit()`; no desktop não faz nada.
- Transição entre telas: fade de `opacity` (`--dur-base`); input bloqueado durante a troca.

### 8.1 Rotas

| Rota        | Tela               | Params |
|-------------|--------------------|--------|
| `profiles`  | ProfilesScreen     | — |
| `home`      | HomeScreen         | `{ filter: 'all' \| 'movies' \| 'series' \| 'anime' \| 'mylist' }` |
| `details`   | DetailsScreen      | `{ itemId, fromPeek: bool, list: [ids], index }` |
| `releases`  | ReleasesScreen     | — |
| `settings`  | SettingsScreen     | — |
| `search`    | PlaceholderScreen  | — "Em breve" até fase definida |
| `design-system` | DesignSystemScreen | — (só com `App.Config.dev`) |
| `server`    | ServerScreen       | — (Ajustes › Servidor Jellyfin; a pílula mostra "Ajustes") |
| `player`    | PlayerScreen       | `{ item }` (filme, episódio ou série) |

Na Fase 2, `releases` e `settings` também apontam para `PlaceholderScreen` (até a Fase 5).

Sidebar e Peek **não são rotas**: são overlays com camada de foco própria.

## 9. Tema (`js/core/theme.js`)

`App.Theme.applySaved()`, `get()`, `set('dark'|'light')`, `toggle()`. Escreve `document.documentElement.setAttribute('data-theme', ...)`, salva em `localStorage['app.theme']`, emite `theme:change` (via `App.Events` se já carregado). Por carregar no `<head>`, não pode depender de outros módulos no carregamento.

## 10. Camada de dados

### 10.1 Princípio

As telas **só** falam com `App.Api`. `App.Api` delega para um **provider** intercambiável:
- Fases 1–6: `MockProvider` (lê `App.MockData`, resolve com `Promise` + atraso artificial de 100–300ms para simular rede).
- Fase 7: `JellyfinProvider` (fetch na API REST do Jellyfin) + enriquecimento TMDB/AniList para itens de Radar.
Trocar de provider **não pode** exigir mudança em telas/componentes.

### 10.2 API (`js/services/api.js`) — tudo retorna `Promise`

```
App.Api.setProvider(provider)
App.Api.getProfiles()                       → [UserDto]   (+ _hasSession, _needsLogin — 8A)
App.Api.signIn(profile)                     → true | rejeita err.code 'needs-login'
App.Api.authOptions()                       → { quickConnect: true|false|null, password: true }   (8A)
App.Api.loginWithPassword(usuario, senha)   → perfil (sessão salva)                               (8A)
App.Api.quickConnectStart()                 → { secret, code }                                    (8A)
App.Api.quickConnectCheck(secret)           → { authenticated }  | rejeita err.code 'expired'     (8A)
App.Api.quickConnectFinish(secret)          → perfil de QUEM aprovou (sessão salva)               (8A)
App.Api.getHomeSections(userId, filter, library?) → [Section]   (filter 'library' + { Id, Name, CollectionType })
App.Api.getFeatured(userId, filter, library?)     → [BaseItemDto] (Hero)
App.Api.getResume(userId, filter?, library?)      → [BaseItemDto] (Continuar Assistindo; biblioteca → ParentId)
App.Api.getLibraries()                      → [{ Id, Name, CollectionType, Type:'CollectionFolder', ImageTags }]
                                              (só bibliotecas de vídeo; provider sem o método → [])
App.Api.getLibraryImage(library, opts)      → { url, fallback }   (síncrono; capa 16:9 ou gradiente sem texto)
App.Api.getItem(userId, itemId)             → BaseItemDto
App.Api.getSeasons(seriesId)                → [BaseItemDto Season]
App.Api.getEpisodes(seriesId, seasonId)     → [BaseItemDto Episode]
App.Api.getSimilar(itemId)                  → [BaseItemDto]
App.Api.getReleases()                       → [ReleaseGroup]
App.Api.toggleFavorite(userId, itemId)      → UserData
App.Api.getItems(userId, query)             → { Items, TotalRecordCount }  (types, source, isAnime, isFavorite, genre, sortBy, limit)
App.Api.search(userId, text)                → [BaseItemDto]
App.Api.getImageUrl(item, type, { width })  → string | null       (síncrono)
App.Api.getPlaceholderUrl(item, type, opts) → data URI SVG        (síncrono; gradiente + título)
App.Api.getPosterImage(item, opts)          → { url, fallback }   (episódio → pôster da série)
App.Api.getWideImage(item, opts)            → { url, fallback }   (episódio → still; demais → Thumb)
App.Api.getBackdropImage(item, opts)        → { url, fallback }   (episódio → fundo da série)
App.Api.getLanguages(item)                  → { audio: [], subtitles: [] }
App.Api.getCredits(item, limit)             → { actors: [], directors: [] }
App.Api.setPlayed(userId, itemId, played)   → UserData
App.Api.getImage(item, type, opts)          → { url, fallback }   (síncrono; para Utils.setImage)
App.Api.getTechBadges / getSourceInfo / getTypeLabel / getMetaLine / getProgress  (síncronos)
App.Api.getStreamUrl(item)                  → string              (Fase 6)
App.Api.reportProgress(itemId, ticks)       → void                (Fase 6)
```

Requisições concorrentes da mesma tela usam **token de requisição** (contador): ao mudar de tela/slide, respostas antigas são ignoradas (substitui `AbortController`).

### 10.3 Formato dos dados (DTOs compatíveis com Jellyfin)

`UserDto`: `{ Id, Name, PrimaryImageTag, _avatar: { emoji, color } }`

`BaseItemDto` (campos usados):

```js
{
  Id: 'mv-001',
  Name: 'O Pequeno Guerreiro',
  OriginalTitle: '…',
  Type: 'Movie',                 // 'Movie' | 'Series' | 'Season' | 'Episode'
  Overview: '…',
  Taglines: ['…'],
  ProductionYear: 2025,
  PremiereDate: '2025-10-03T00:00:00Z',
  RunTimeTicks: 75000000000,     // 1 s = 10.000.000 ticks
  OfficialRating: '14',
  CommunityRating: 7.8,
  Genres: ['Ação', 'Drama'],
  Studios: [{ Name: '…' }],
  People: [{ Name: '…', Role: '…', Type: 'Actor' }, { Name: '…', Type: 'Director' }],
  ImageTags: { Primary: 'tag', Logo: 'tag', Thumb: 'tag' },
  BackdropImageTags: ['tag'],
  ProviderIds: { Tmdb: '123', Imdb: 'tt…', AniList: '456' },
  UserData: { PlaybackPositionTicks: 0, PlayedPercentage: 0, Played: false, IsFavorite: false, UnplayedItemCount: 0 },
  // Séries/episódios
  SeriesId, SeriesName, SeasonId, ParentIndexNumber /* temporada */, IndexNumber /* episódio */, ChildCount,
  // Selos técnicos
  MediaStreams: [{ Type: 'Video', Width: 3840, VideoRange: 'HDR' }, { Type: 'Audio', Channels: 6, Language: 'por' }, { Type: 'Subtitle', Language: 'por' }],

  // Extensões do cliente (prefixo _ — nunca vêm do Jellyfin)
  _source: 'server',             // 'server' | 'tmdb' | 'anilist'  (Radar = não está no servidor)
  _isAnime: false,
  _badge: 'Novo',                // opcional: 'Novo', 'Novo episódio', 'Top 10'
  _mock: { color: '#3A5F2B', images: { primary: null, backdrop: null, thumb: null, logo: null } }
}
```

`Section`: `{ id, title, layout: 'resume' | 'poster' | 'editorial', items: [BaseItemDto] }`

`ReleaseGroup`: `{ id: 'today' | 'yesterday' | 'upcoming', title: 'Hoje', date, items: [ReleaseItem] }`
`ReleaseItem`: `{ item: BaseItemDto, time: '19:00', kind: 'episode' | 'movie', tags: ['Dub', 'Leg'] | ['Cinema'] | ['Streaming'], episodeLabel: 'T1 E5' }`

Selos técnicos derivados em `App.Api` (helper `getTechBadges(item)`): `Width ≥ 3800 → '4K'`, `VideoRange === 'HDR' → 'HDR'`, `Channels ≥ 6 → '5.1'`, legenda presente → `'CC'`.

### 10.4 Mock (`js/services/mockData.js`)

- 3 perfis (ex.: Flavio, Valeria, Convidado) com avatar emoji + cor.
- ≥ 40 itens: filmes, séries (com temporadas e episódios), animes, e ≥ 8 itens `_source: 'tmdb'/'anilist'` (Radar).
- 5–6 itens de destaque (Hero), 6–8 em Continuar Assistindo com progresso variado.
- Lançamentos com datas **relativas ao dia atual** (calculadas em runtime) para "Hoje", "Ontem", "Em Breve".
- Imagens: `_mock.images.*` pode apontar para `assets/img/mock/...` ou ficar `null`; com `null`, o componente renderiza placeholder gradiente com a cor `_mock.color` (ver Design System §9.6). `getImageUrl` do mock lê esses campos.

### 10.5 Provider Jellyfin — implementado na Fase 7a (`js/services/jellyfin.js`)

- **Escolha no boot (`app.js`):** `JellyfinProvider.loadConfig()` com sessão do usuário atual → `Api.setProvider(JellyfinProvider.create(cfg))`; senão MockProvider.
- **Config (8A, D-107)** em `localStorage['app.servers']` = `{ active, list: [cfg] }`, cfg = `{ url, serverName, version, serverId, userId, sessions: { <userId>: { token, deviceId, name, imageTag, hasPassword } } }` — cada sessão tem DeviceId próprio (D-114); token `null` = perfil salvo que precisa entrar de novo; id do servidor = `ServerId` (o mesmo servidor por outro endereço vira uma entrada só, com o endereço novo). `app.server` (7a) é migrado na 1ª leitura. Estático: `loadConfig()` (ativo), `saveConfig(cfg)` (insere/substitui e ativa), `listServers()`, `activate(id)`, `forget(id)` (POST `/Sessions/Logout` de cada sessão, sem travar), `clearConfig()` (= esquecer o ativo). `app.deviceId` gerado uma vez. Senha nunca é guardada.
- **Conectar:** `JellyfinProvider.connect(url, usuário?, senha)` → `GET /System/Info/Public` → (com usuário) `POST /Users/AuthenticateByName` → salva. Sem usuário só registra o servidor (contas ocultas entram por "Adicionar perfil").
- **Perfis:** `/Users/Public` (anônimo) + perfis com sessão salva (contas ocultas). Foto: `/UserImage?userId=&tag=` (versão ≥ 10.9) ou `/Users/{id}/Images/Primary` (antigas), escolhido por `cfg.version`.
- **signIn (8A):** sessão salva → valida com `GET /Users/Me` (recuo `/Users/{id}` em 404/400); 401 → zera só o token (o perfil fica na lista, com cadeado) e rejeita `needs-login`. Toda requisição do perfil vai com o DeviceId da sessão dele (D-114). Sem sessão: perfil com senha → `needs-login`; sem senha → tenta senha vazia.
- **Quick Connect (8A):** `GET /QuickConnect/Enabled` → `POST /QuickConnect/Initiate` (recuo `GET` em 404/405 — 10.7) → `GET /QuickConnect/Connect?secret=` a cada 3s (404 = expirado) → `POST /Users/AuthenticateWithQuickConnect { Secret }`. Initiate com 401/403 = Quick Connect desligado. Nenhum token vai na URL nessas rotas (só cabeçalho).
- **Headers:** `Authorization` e `X-Emby-Authorization` com `MediaBrowser Client, Device, DeviceId, Version, Token`. Prazo de 10s por requisição (sem AbortController).
- **Rotas novas com recuo (D-61):** `/Items?userId=` ↔ `/Users/{id}/Items`; `/Items/{id}?userId=` ↔ `/Users/{id}/Items/{id}`; `/UserItems/Resume` ↔ `/Users/{id}/Items/Resume`; `/UserFavoriteItems/{id}` ↔ `/Users/{id}/FavoriteItems/{id}`; `/UserPlayedItems/{id}` ↔ `/Users/{id}/PlayedItems/{id}`. Sem recuo: `/Shows/{id}/Seasons`, `/Shows/{id}/Episodes`, `/Shows/Upcoming`, `/Items/{id}/Similar`.
- **Mapeamento (`mapItem`):** classificação → ClassInd (D-65), `_source: 'server'`, `_isAnime` por gênero/tag (D-60), `_badge: 'Novo'` para filme adicionado há < 14 dias, `_mock.color` (cor do placeholder).
- **Imagens:** `/Items/{id}/Images/{Primary|Thumb|Backdrop/0|Logo}?maxWidth=&tag=&quality=85`, com recuos (Thumb → ParentThumb → Backdrop; Backdrop → ParentBackdrop → série). Pessoa: só com `PrimaryImageTag`. Usuário: `/Users/{id}/Images/Primary`.
- **Stream (D-62):** AVPlay → `/Videos/{id}/master.m3u8` (HLS); `<video>` → `/Videos/{id}/stream?static=true`. Token vai como `api_key` **e** `ApiKey` (o Jellyfin 12 só aceita `ApiKey` no HLS — D-77).
- **Radar (Fase 7b):** `getHomeSections` ganha a fila `radar` ("Fora do Servidor · No Radar"; no filtro `mylist`, "Na Minha Lista · No Radar") e `getReleases` junta o calendário do Radar. O provider monta o índice da biblioteca (`Movie,Series` só com `ProviderIds,OriginalTitle`, cache 5 min) e passa para `App.Radar` (§10.6).

### 10.5c Fachada — métodos novos (30/11)

- `Api.getExtras(itemId)` → `{ trailers, extras }` (Jellyfin `/Items/{id}/LocalTrailers` e `/SpecialFeatures`, com recuo para `/Users/{uid}/Items/...`; mock gera exemplos; Radar → vazio).
- `Api.getPerson(personId)` (Jellyfin `/Items/{id}`; `tmdbp-N` → Radar) e `Api.getPersonItems(person)` → `{ server, radar }` (`/Items?PersonIds=` + créditos do TMDB).
- `Api.getMediaInfo(item)` (síncrono) → `{ title, file, video, audio[], subtitles[] }` em pares [rótulo, valor] a partir de `MediaSources[0]` / `MediaStreams` (episódios agora pedem `MediaSources,Path`).
- `Api.getSimilar` (Jellyfin) = `/Items/{id}/Similar` + recomendações do TMDB (o que está na biblioteca vira item do servidor). `Api.search` (Jellyfin) = biblioteca + Radar; a tela separa por `_source`.
- `PlayerEngine.getStats()` → `{ player, width, height, dropped, decoded, buffered }` (quadro de informações do Player).
- `Utils.openYouTube(url, title)`: TV → app do YouTube; PC → nova aba (D-84).

### 10.5d Fachada — organização (Fase 8B)

Recursos opcionais: provider sem o método → valor neutro e a UI esconde o recurso (`Api.hasFeature('likes' | 'playlists' | 'collections')`). Ids do Radar nunca chegam ao provider.

- `Api.setLike(userId, itemId, true | null)` → UserData parcial `{ Likes }` (Jellyfin `POST|DELETE /UserItems/{id}/Rating?likes=`, recuo `/Users/{uid}/Items/{id}/Rating`). **Curtir ≠ Minha Lista** (D-116).
- `Api.getNextUp({ limit, parentId, seriesId })` → episódios (`/Shows/NextUp`, `EnableResumable=false`, `EnableRewatching=false`); a Home tira as séries que já estão em Continuar.
- Playlists (D-117): `getPlaylists()` (`/Items?IncludeItemTypes=Playlist`, sem as de áudio) · `getPlaylistItems(id)` (`/Playlists/{id}/Items`, cada item traz `PlaylistItemId`) · `createPlaylist(name, ids)` (`POST /Playlists` corpo JSON `{ Name, Ids, UserId, MediaType:'Video' }`; 400/415 → parâmetros de URL) · `addToPlaylist(id, ids)` (`POST /Playlists/{id}/Items?ids=&userId=`) · `removeFromPlaylist(id, entryIds)` (`DELETE …?entryIds=`, Ids de **entrada**) · `getPlaylistsFor(itemId)` → `[{ playlist, entryId }]`.
- `Api.getListSections()` → seções da tela Listas (Curtidos via `Filters=Likes` + uma fila por playlist, até 20). `Api.getHomeSections(uid, 'lists')` desvia para ela.
- Coleções (D-119): biblioteca `boxsets` entra em `getLibraries` (catálogo: "Coleções Recentes" + "Todas as Coleções", sem Hero). `getCollectionItems(id)` (`/Items?ParentId=<BoxSet>&Recursive=false`, por estreia) · `getCollectionsFor(itemId)` (índice item → coleções montado listando as coleções e os Ids de cada uma, 4 pedidos por vez, cache de 10 min por usuário; a de menos títulos primeiro).
- Mock: playlists e curtidas em memória; Próximos/coleções vazios.

### 10.5e Fachada — Player avançado (Fase 8C)

Tudo opcional: sem o método ou com falha, o Player toca como antes (sem faixas reais, segmentos, capítulos ou prévia).

- `Api.getPlaybackInfo(itemId, { maxBitrate, mediaSourceId })` → `{ playSessionId, sources: [{ id, name, container, bitrate, size, streams, defaultAudio, defaultSubtitle (-1 = sem), directPlay }] }` ou `null` (Jellyfin `POST /Items/{id}/PlaybackInfo?userId=`). As faixas padrão já vêm escolhidas pelas preferências da conta (D-124). Radar → `null`.
- `Api.getStreamUrl(item, { mediaSourceId, audioIndex, subtitleIndex, maxBitrate, playSessionId })`: na TV (HLS) manda `AudioStreamIndex`, `SubtitleStreamIndex` + `SubtitleMethod=Encode` (legenda queimada), `MaxStreamingBitrate`/`VideoBitrate`/`AudioBitrate`; no PC o arquivo original (`static`).
- `Api.getSubtitleUrl(item, mediaSourceId, index)` → WebVTT (`/Videos/{id}/{msid}/Subtitles/{i}/0/Stream.vtt`) para o `<track>` do PC (`engine.setTextTrack(url|null)`, só HTML5).
- `Api.getSegments(itemId)` → `[{ type: 'Intro'|'Recap'|'Outro'|'Preview'|'Commercial', start, end }]` em segundos (`/MediaSegments/{id}`, 10.10+); falha → `[]`.
- `Api.getTrickplay(item, mediaSourceId)` (síncrono) → `{ width, height, cols, rows, count, interval, tileUrl(i) }` a partir de `item.Trickplay` (resolução ≥ 320 mais próxima; `/Videos/{id}/Trickplay/{w}/{i}.jpg`) ou `null`.
- `Api.getChapterImageUrl(item, index, width)` → miniatura do capítulo (`Chapter/{i}` com `ImageTag`) ou `null`. Capítulos vêm em `item.Chapters` (já pedidos em `getItem`).
- `Api.describeStream(st)` → "Português · AC3 5.1 · Padrão"; `Api.isTextSubtitle(st)` → legenda de texto (vira `<track>`) × imagem (PGS/VobSub, só queimada na TV).
- `reportProgress` aceita `{ mediaSourceId, playSessionId, audioIndex, subtitleIndex, playMethod }`.
- `App.PlayerPrefs` (`js/services/playerPrefs.js`): `get/label/set(key, value)/cycle(key, dir)/options/skipMode(type)` para `maxBitrate`, `skipIntro`, `skipOutro` (`localStorage app.player.*`); emite `player-prefs:change`.
- Mock: 6 capítulos sintéticos por filme/episódio, uma versão com as faixas do item, episódios com abertura (0:30–1:35) e créditos (últimos 90s).

### 10.5f Fachada — descoberta (Fase 8D)

- `Api.browse({ library | parentId, types, genre, sort, show, startIndex, limit })` → `{ items, total }` (Jellyfin `/Items` com `EnableTotalRecordCount`; `sort`: `name` · `added` · `premiere` · `rating` · `random`; `show`: `all` · `unplayed` (`IsPlayed=false`) · `favorites` (`IsFavorite`)). Escopo `library` usa o `ParentId` e os tipos da biblioteca.
- `Api.getGenres({ library | parentId, types })` → `[{ Id, Name, Type:'Genre', ImageTags }]` (`/Genres`); falha → `[]`.
- `Api.surprise(q)` → um título aleatório não visto (senão qualquer um) ou `null`.
- `Api.getLogoUrl(item, width)` → logo oficial (`ImageTags.Logo`; episódio → `ParentLogoItemId/ParentLogoImageTag`) ou `null`. `App.UI.titleLogo(node, url, text)` aplica com recuo para o texto.
- `Api.hasFeature('browse')` esconde a fila Explorar em providers sem suporte. Mock: `MockBrowse` (filtra o banco local; sem bibliotecas).

### 10.6 Radar — `js/services/radar.js` (Fase 7b)

- **Chave do TMDB:** `App.Secrets.tmdbKey` em `js/secrets.js` (arquivo do dono, D-72). Chave v3 vai na URL (`api_key`, GET simples sem preflight); token v4 (`eyJ…`) vai em `Authorization: Bearer`. Sem chave → só AniList.
- **Fontes (D-75):** TMDB `/trending/all/week` + `/movie/upcoming?region=BR` (sempre `language=pt-BR`; gêneros de `/genre/{movie,tv}/list`). AniList GraphQL (`https://graphql.anilist.co`, sem chave): animes em alta (`RELEASING`/`NOT_YET_RELEASED`); calendário = grade de ontem+hoje (`airingSchedules`, até 4 páginas) + próximo episódio dos 50 mais populares em exibição. Só Japão, sem adulto, popularidade ≥ 30.000 (ou na biblioteca).
- **Formato:** mesmo DTO dos itens do servidor; `Id` `tmdb-movie-N` / `tmdb-tv-N` / `anilist-N`; `_source: 'tmdb'|'anilist'`; `_radar: { provider, status }` ("Estreia 16/12", "Em cartaz", "Ep. 11 em 06/12", "Em alta"); `_ext: { kind, poster, backdrop }` (TMDB: caminho, tamanho escolhido pela largura pedida; AniList: URL); `People[]._img` (foto da pessoa).
- **Fachada (D-73):** `App.Api` encaminha para o Radar `getItem`, `getSimilar`, `toggleFavorite` de Ids com esses prefixos; `getSeasons/getEpisodes` → `[]`; `getImageUrl` de itens com `_ext`; `getPersonImageUrl` de pessoas com `_img`. Telas não sabem de onde vem o item.
- **No Servidor × Radar (D-74):** `Radar.buildIndex(itensDoServidor)` casa por `ProviderIds.Tmdb` (+ tipo), `ProviderIds.AniList` e título normalizado (sem acento/pontuação; Name e OriginalTitle). Fila do Radar exclui o que está no servidor; no calendário, título da biblioteca vira entrada "No Servidor" e, se o servidor já tem o título naquele dia, a do Radar é descartada.
- **Detalhes:** TMDB `/{movie|tv}/{id}?append_to_response=credits,release_dates|content_ratings` (classificação BR, duração, elenco, direção/criadores) + `/recommendations`; AniList `Media(id)` com estúdio, personagens e recomendações. Cache: listas 10 min, detalhes 30 min (falhas não ficam no cache).
- **Busca, pessoas e relacionados (30/11):** `search(text, index)` (TMDB /search/multi + AniList `media(search:)`), `getPerson('tmdbp-N')` (/person), `getPersonCredits(tmdbId)` (/combined_credits), `getRelatedFor(serverItem, index)` (/recommendations de títulos do servidor com Id do TMDB); detalhes do TMDB trazem `RemoteTrailers` (vídeos do YouTube, pt/en).
- **Minha Lista (D-76):** local, por perfil, em `localStorage['app.radarList']` (cópia do item sem elenco).
- **Dev:** `App.Radar.configure({ tmdb, tmdbImage, anilist })` apontava para o servidor falso (aposentado — D-106; o método fica, sem uso); `App.Radar.describe()` → estado de cada fonte (Ajustes › Sobre).
- **Progresso (D-67):** `/Sessions/Playing` → `/Progress` → `/Stopped`; visto por `UserPlayedItems`.
- **Lançamentos (D-66):** episódios/filmes com estreia ontem ou hoje (filtro por dia em UTC) + `/Shows/Upcoming`.

### 10.5b Provider Jellyfin (referência original)

- Autenticação: `POST /Users/AuthenticateByName` com header `Authorization: MediaBrowser Client="…", Device="Samsung TV", DeviceId="…", Version="…"`; token salvo em `localStorage`.
- Endpoints: `/Users/{id}/Items/Resume`, `/Users/{id}/Items/Latest`, `/Users/{id}/Items?…`, `/Users/{id}/Items/{itemId}`, `/Shows/{id}/Seasons`, `/Shows/{id}/Episodes`, `/Items/{id}/Similar`, `/Items/{id}/Images/{type}?maxWidth=…&tag=…&quality=85`, `/Sessions/Playing/Progress`.
- Radar: TMDB (`/trending`, `/movie/upcoming`) e AniList (GraphQL `airingSchedule`), cruzando `ProviderIds` com a biblioteca para marcar "No Servidor" vs "Radar". → implementado na 7b (§10.6).

## 11. Componentes

### 11.1 `App.Carousel`

`App.Carousel.create({ id, title, layout, items, onSelect, onFocusItem, padded, viewportWidth })` → `{ el, zone, cards, items, getItem(i), activate(), scrollToIndex(i) }`. A zona tem id `row-<id>`.
- Imagens são carregadas sob demanda (`activate()` + ao focar): do início até a janela visível + 3. A Home ativa as filas até 600px abaixo da tela.
- Virtualização de nós **não implementada** (filas do mock têm ≤ 16 itens); fazer quando o Jellyfin trouxer filas longas.

### 11.1b `App.Hero`

`App.Hero.create({ items, onPlay, onInfo })` → `{ el, zone, next(), prev(), getItem(), getIndex(), getPlayButton(), setActive(bool), setDimmed(bool), destroy() }`. Zona id `hero`; `nav.right` avança o slide. A Home liga `setActive` só com foco no Hero e menu fechado (avanço automático de 10s, reiniciado por qualquer tecla).
- Estrutura: `.row > .row__title + .row__viewport > .row__track > .card*`.
- Rolagem: `track.style.transform = 'translate3d(' + (-offset) + 'px,0,0)'`, offset calculado por índice × (largura + 24px), alinhando o item focado à safe area esquerda e travando no fim (sem espaço vazio à direita).
- Virtualização simples quando `items.length > 30`.
- `layout` define o tipo de card (`resume`, `poster`, `editorial`).

### 11.2 `App.Sidebar`

`init(root)`, `open()`, `close()`, `isOpen()`, `setPillVisible(bool)`, `getActiveKey()`, `SECTIONS`. Push/pop de camada `sidebar` no Focus. Relógio com `setTimeout` alinhado à virada do minuto (roda só com o menu aberto).
- Sincroniza sozinho via eventos: `route:change` (seção ativa, pílula, esconde em `profiles`/`player`), `profile:change` (avatar/nome), `theme:change` (ícone ☀/☾).
- Navegar por ele usa `Router.reset(route, params)` (D-17).
- As telas abrem o menu chamando `App.Sidebar.open()` em `onBack` e no `onEdge` (`UP`/`LEFT`).

### 11.3 `App.PeekModal`

`open({ items, index, sourceEl, onClose(index), onPlay(item) })`, `close()`, `expand()`, `restore()`, `buildCard(item)`, `isOpen()`. Camada de foco `peek` (uma zona com todos os cartões; ←/→ trocam o ativo; `onEdge` DOWN expande, LEFT/RIGHT dão o "tranco"; `onAction` engole tudo — é modal).
- Estados: `closed → open → closing | expanding → expanded`. Em `expand()`: bloqueia o input, tira a camada `peek`, anima e chama `Router.go('details', { itemId, episodeId?, item, fromPeek: true })`; o overlay sai 260ms depois (os Detalhes já mostram o mesmo fundo).
- `restore()`: chamado por `details.onBack` quando `fromPeek`; reabre no índice expandido encolhendo da tela cheia. Ignora se a rota atual não for a de origem (ex.: o usuário trocou de seção pelo menu).
- Ao fechar, `onClose(index)` permite à tela focar o mesmo item na fila (`Focus.focus(row.zone.id, index)`).
- `stageRect(el)` converte coordenadas da janela para o palco 1920×1080 (desfaz o auto-scale) — usado no FLIP.

### 11.4 `App.DetailsScreen` (rota `details`)

- Zonas: `actions` → `seasons` → `row-episodes` → `row-cast` → `row-related` → `info`. Filas via `App.Carousel` (layouts `episode`, `cast`, `poster`).
- Focar um chip de temporada troca a temporada após 250ms (`Api.getEpisodes(seriesId, seasonId)` + `Focus.setZones`).
- "Continuar/Reproduzir" usa o episódio em andamento → próximo não visto → primeiro. "Marcar como visto" usa `Api.setPlayed`.
- `keepAlive: false`; ao voltar de um relacionado, o foco é restaurado via `context.restore`.

### 11.5 `App.Screensaver` (8E) — `js/components/screensaver.js`

`init(viewport)` · `show({ preview })` · `hide()` · `isOpen()` · `getDelay()` / `setDelay(min)` · `prefs.label/cycle/options` (mesmo formato do `App.PlayerPrefs`, usado por Ajustes via `def.store`) · `preview()` (marcação estática para o Design System) · `metaHtml(item)` · `DELAYS`. Eventos: `screensaver:open`, `screensaver:close` (a Home pausa o Hero).
- **Inatividade:** cada `keydown` só grava `lastActivity`; um único `setTimeout` agendado para `lastActivity + atraso` confere ao disparar (não reinicia timer a cada tecla). Bloqueios (`blocked()`): sem perfil, splash visível, `document.hidden`, camada `login` no Focus, ou `Router.currentScreen().keepAwake()` → `true` (Perfis e Servidor sempre; Player enquanto carrega/toca). Bloqueado → confere de novo em 30 s.
- **Teclas:** aberto, o `keydown` na captura da window faz `preventDefault` + `stopImmediatePropagation` (não chega ao `App.Input` nem ao `App.Keyboard`) e fecha; o mesmo `keyCode` segue engolido até o `keyup` (ou 1,5 s).
- **Dados:** `Api.browse({ types: 'Movie', sort: 'random', show: 'all', limit: 40 })` — no Jellyfin, `/Items` com o token e o `userId` do perfil ativo (o servidor aplica acesso às bibliotecas e limite de classificação da conta). Sem filmes com `BackdropImageTags` → `'Movie,Series'`. Cache de 30 min por perfil (embaralhado a cada abertura). Imagens: `Api.getBackdropImage(item, { width: 1280 })` + `Api.getLogoUrl(item, 640)` pré-carregadas num `Image` solto (prazo 8 s) só para o **próximo** título; o slide que saiu tem o `src` removido depois do crossfade.
- **Abrir/fechar:** o elemento é criado ao abrir e removido ao fechar (nada fica montado). Depois da entrada, `html.has-screensaver` esconde o app por baixo; ao fechar, a classe sai primeiro e o fade-out começa dois quadros depois (o app já redesenhado atrás da tela opaca).
- **Dev:** `index.html#screensaver` (`app.js` trata o hash: rota `home` + `show({ preview: true })`).
- **Player pausado por 15 min (D-151):** `IDLE_STOP_MS` em `player.js`; o timer é armado no estado `paused` do motor e limpo em `playing`/`unmount`. Ao disparar, `sleep()` relata `stopped` (o provider apaga a sessão aberta), destrói o motor e ignora avisos atrasados dele; `wake()` pede um `PlaybackInfo` novo (novo `PlaySessionId`) e recria o motor na mesma fração — o próximo relato abre outra sessão (`/Sessions/Playing`). Com a sessão encerrada, `keepAwake()` → `false`.

## 12. Estado global mínimo

`App.State = { user: UserDto|null, theme: 'dark'|'light' }` (em `app.js`). Nada de store complexa; dados de tela ficam na própria tela.
