# HANDOFF — Estado do Projeto

> Leia isto **primeiro** em toda sessão. Atualize ao concluir qualquer etapa (regras em `CLAUDE.md` §5).

## Status atual

| Campo             | Valor |
|-------------------|-------|
| Fase concluída    | **Rodada TV Piancó** ✅ (rebrand + logo, paleta verde, bibliotecas dinâmicas do Jellyfin, correções de episódios/temporada/Pessoa) — sobre os Ajustes de 30/11 ✅ |
| Fase em andamento | **Fase 8 — integração completa com o Jellyfin:** 8A ✅ (validada na TV) · 8B e 8C ✅ (validadas pelo dono na TV) · **8D validada pelo dono na TV**, com Busca redesenhada + skeletons e Peek sem engasgo na troca de card (D-144, medido na TV) e com toques rápidos (D-145, medido na TV; teste do dono pendente) · **8E em andamento:** tela de descanso implementada (D-146 a D-150; testada no navegador, falta a TV) — WebSocket e painel de diagnóstico pendentes. Fase 7c: TV com a versão 8D instalada (teste do dono pendente) |
| Código da aplicação | Núcleo, **Splash estática**, Perfis, Menu Lateral (**bibliotecas do servidor**), Home (+ "Suas Bibliotecas" e catálogo por biblioteca), Peek + Detalhes, Pessoa (+ modal de leitura), **Listas (playlists + curtidos, 8B)**, Lançamentos, Buscar (teclado virtual), Ajustes (+ preferências do Player) + Servidor Jellyfin, Player (HTML5 / AVPlay / simulação; **faixas/versões, capítulos, Cenas, prévia ao buscar e pular segmentos — 8C**), **Tela de descanso (8E)**, Design System (dev) |
| Nome / marca      | **TV Piancó** — logo SVG (`App.Icons.logo`), verde `#194B32` + verde-claro `#D0E4AE` |
| Fonte de dados    | **Jellyfin** (servidor ativo entre os salvos em `app.servers`); sem servidor abre o formulário (D-97). Testes: Jellyfin real do dono ("pianco", 12.4, `localhost:8096`) — sem servidor falso (D-106). Radar: **TMDB** (chave em `js/secrets.js`, do dono) + **AniList** |
| Rota inicial atual | `profiles` (em dev, `index.html#<rota>` abre direto numa rota) |
| Tema padrão       | **Claro** |
| Última atualização | 2026-12-05 |

## Roadmap

- [x] **Fase 0 — Documentação e governança:** `CLAUDE.md`, `.ai/01..04`, `HANDOFF.md`.
- [x] **Fase 1 — Fundação:** `index.html`, `css/reset.css`, `css/tokens.css` (temas dark/light completos), auto-scale 1920×1080 em `app.js`, `js/core/input.js`, `js/core/theme.js`, `js/core/router.js` (+ `utils.js`, `focus.js` base), `js/services/mockData.js` (+ `api.js` com MockProvider). Entregável: tela de teste navegável por teclado mostrando foco, troca de tema e log das ações de input.
- [x] **Fase 2 — Tela de Perfis + Menu Lateral Flutuante:** `profiles.js`, `sidebar.js` (pílula fechada, painel aberto, relógio, atalho de tema), camadas de foco.
- [x] **Fase 3 — Home completa:** Hero (slides, dots, botões, auto-avanço), Continuar Assistindo expandível, carrosséis de pôsteres limpos, cards Editoriais/Radar, rolagem vertical, modo catálogo.
- [x] **Fase 4 — Detalhes em 2 estágios:** `peekModal.js` (Peek carousel) → `details.js` (fullscreen, temporadas/episódios, elenco, relacionados) com transições.
- [x] **Fase 5 — Novos Lançamentos + Ajustes:** `releases.js` (2 colunas, seções Hoje/Ontem/Em Breve), `settings.js`.
- [x] **Fase 6 — Player de vídeo:** HTML5 `<video>` (desktop) + camada AVPlay Tizen, controles, progresso.
- [ ] **Fase 7 — Integração real** — dividida em: [x] **7a** JellyfinProvider + login + servidor nos Ajustes + progresso real · [x] **7b** Radar (TMDB/AniList) · [ ] **7c** `config.xml`, `.wgt`, teste na TV. Descrição original: JellyfinProvider (auth, catálogo, imagens, progresso), TMDB/AniList para o Radar, `config.xml` e empacotamento `.wgt`, teste na TV.
- [ ] **Fase 8 — Integração completa com o Jellyfin** (5 etapas independentes; alvo Jellyfin 10.9+ até o 12.x do dono, com recuo para rotas antigas — D-61):
  - [x] **8A — Multi-usuário e acesso** (05/12; validada pelo dono na TV): Quick Connect (`/QuickConnect/*` + `/Users/AuthenticateWithQuickConnect`); login direto na tela de Perfis (modal: Quick Connect ou senha pelo teclado virtual); "+ Adicionar perfil" funcional (contas ocultas, fora de `/Users/Public`); vários servidores salvos em Ajustes.
  - [~] **8B — Organização e interação sincronizada** (implementada em 05/12; falta teste com dados reais e TV): `/Shows/NextUp`; Playlists reais (listar, criar, adicionar/remover via modal nos Detalhes e tela de Listas); Curtir (`Likes` via `/Rating`) separado de Favoritar (`IsFavorite`); Coleções (BoxSets no menu/bibliotecas + "Parte da coleção" nos Detalhes); rolagem no menu lateral (> 8 itens); sinopse completa nos Detalhes com `App.TextModal`.
  - [~] **8C — Player avançado** (implementada em 05/12; testada no navegador, falta TV e dados reais de trickplay/segmentos/capítulos): Trickplay (sprite sheet na barra ao buscar); `MediaSegments` (botão flutuante + pulo automático de abertura/resumo/créditos/prévia); Capítulos (marcadores + gaveta de cenas); `PlaybackInfo` (versões de arquivo, limite de bitrate/qualidade, preferências de áudio/legenda do usuário); ajustes do player em Ajustes.
  - [~] **8D — Descoberta e acabamento** (validada pelo dono na TV em 05/12; Busca redesenhada + skeletons aguardam o teste na TV): filtros/ordenação/gêneros nas bibliotecas (+ "Aleatório / Me Surpreenda"); filtros e histórico na Busca; logo oficial (`ImageTags.Logo`) no Hero/Peek/Detalhes com skeleton e recuo para texto; skeletons de carregamento.
  - [ ] **8E — Tempo real e TV:** WebSocket do Jellyfin (controle remoto/Cast pelo celular + `UserDataChanged` em tempo real); [x] ~~screensaver cinematográfico configurável~~ (tela de descanso, 05/12 — D-146 a D-150; falta medir na TV); painel de diagnóstico em Ajustes; ~~correção do recorte do Peek na TV~~ (feita em 05/12 — D-141).

## Decisões registradas

Decisões tomadas ao detalhar a especificação (podem ser revistas pelo dono do projeto):

- **D-01 — Superfícies de mídia sempre escuras:** Hero, Peek, Detalhes e cards editoriais usam overlay escuro e texto claro nos dois temas (tokens `--media-*`). O tema claro afeta fundos, painéis, listas, Perfis, Lançamentos e Ajustes.
- **D-02 — Troca de slide do Hero:** `RIGHT`/`SELECT` no botão `[›]` avança; um botão `[‹]` aparece antes de "Reproduzir" quando slide > 0. `LEFT` no primeiro botão do slide 0 abre a Sidebar.
- **D-03 — Foco no Peek:** no Estágio 1 o foco é o cartão inteiro, para `LEFT`/`RIGHT` sempre trocarem de título; `SELECT`/`DOWN` vão ao Estágio 2, onde os botões (+, Marcar visto etc.) são focáveis individualmente; `PLAY_PAUSE` reproduz direto do Peek.
- **D-04 — Itens extras da Sidebar:** Filmes/Séries/Animes/Minha Lista reutilizam `home.js` em "modo catálogo" (`params.filter`). Buscar fica como placeholder "Em breve" até ganhar fase própria.
- **D-05 — Anel de foco em `::after`:** borda 3px + sombra estática em pseudo-elemento, animando só `opacity` (sem mudança de layout).
- **D-06 — Exceção de animação:** o card de Continuar Assistindo anima `width` (210→480). Se cair o fps na TV, trocar por mudança instantânea + crossfade.
- **D-07 — Extensões da árvore:** `js/core/utils.js` (helpers + `App.Events`) e `js/core/icons.js` (SVGs inline) adicionados à árvore base.
- **D-08 — Imagens mock (atualizada na Fase 1):** `_mock.images.*` aceita caminho local (prioridade). Sem isso, usa `https://picsum.photos/seed/<id>-poster|wide/<w>/<h>` (determinístico por item) quando `App.MockData.config.remoteImages = true` (padrão). Se a imagem falhar ou a rede estiver bloqueada, `Utils.setImage` cai no placeholder SVG gerado (`Api.getPlaceholderUrl`: gradiente na cor do item + título). Para testar offline: `App.MockData.config.remoteImages = false` no console.
- **D-09 — `BACK` em seções principais:** em Home, Lançamentos e Ajustes, `BACK` abre a Sidebar; a saída do app ocorre só em `BACK` na tela de Perfis (TV).
- **D-10 — Contêiner raiz `#app-viewport`** (pedido na Fase 1). Dentro: `#screen-root`, `#sidebar-root`, `#overlay-root`.
- **D-11 — Telas como fábrica:** `Router.register(name, { create() })` cria uma instância por entrada na pilha. Telas devem seguir esse padrão.
- **D-12 — Despachante central (app.js):** `Focus.handle` → `screen.onAction` → (BACK) `screen.onBack` → `Router.back()`. Na raiz, `Router.back()` sai do app na TV e não faz nada no desktop.
- **D-13 — Teclas extras mapeadas:** `P` e tecla de mídia do PC (179) = `PLAY_PAUSE`; `F1–F4` = teclas coloridas. Repetição de direção limitada a 1 ação/90ms; `SELECT`/`BACK` segurados não repetem.
- **D-14 — Fontes de dados fictícias:** títulos, elenco, estúdios e sinopses do mock são inventados (sem dados reais de obras). Perfis: Flavio, Valeria, Convidado.
- **D-15 — Estilos da tela de teste (Fase 1):** removidos na Fase 2, junto com a tela `foundation`.
- **D-16 — Tema claro é o padrão** (pedido do dono do projeto). `:root` carrega o tema claro; `index.html` nasce com `data-theme="light"`. Uma escolha salva em `localStorage['app.theme']` continua tendo prioridade.
- **D-17 — Seções do menu lateral usam `Router.reset`:** cada seção principal vira a raiz da pilha (BACK nela abre o menu; sair do app só pela tela de Perfis).
- **D-18 — Ferramenta Design System** (`js/screens/designSystem.js`, rota `design-system`), visível só com `App.Config.dev = true`: item no menu lateral (após divisória), atalho em Ajustes provisório e `index.html#design-system`. Valores lidos ao vivo do CSS. **Regra:** componente/token novo entra nela na mesma etapa.
- **D-19 — Rotas por `#hash` em dev:** o `#hash` acompanha a rota atual; recarregar a página volta para a mesma tela (Home volta sempre em "Início"). Desligar com `App.Config.dev = false` no build da TV.
- **D-20 — Novos módulos (extensões da árvore):** `components/ui.js` (App.UI), `components/toast.js` (App.Toast), `components/scroller.js` (App.Scroller), `screens/placeholder.js`, `screens/designSystem.js`; `App.Session` e `App.Config` em `app.js`; `Router.has(name)`; ícone `palette`.
- **D-21 — Rotas futuras com placeholder:** `search`, `releases`, `settings` usam `PlaceholderScreen` até suas fases. Ajustes provisório tem atalhos (tema, trocar perfil, Design System).
- **D-22 — Listas verticais em páginas empilhadas** usam `orientation: 'grid', columns: 1` no Focus (↑/↓ nas pontas mudam de zona).
- **D-23 — Hero como componente** (`components/hero.js`, App.Hero), reutilizado pela Home e pelo Design System (miniatura a 67%).
- **D-24 — Dots do Hero:** o ativo fica opaco e alongado com `scaleX(2.4)` (vira uma elipse/pílula), sem animar `width`.
- **D-25 — Modo catálogo:** `getFeatured` completa o Hero com os títulos mais bem avaliados do filtro até 4 destaques. "Minha Lista" não tem Hero; sem Hero, focar a 1ª fila não rola a tela.
- **D-26 — Card resume sem scale:** ao focar, só expande para 480px (o scale 1.06 somado à expansão sobreporia os vizinhos).
- **D-27 — Fundo do Hero no tema claro:** a base do Hero se funde no `--bg-app` (claro) via `--hero-fade`; o texto do Hero fica acima dessa área (`bottom: 170px`).
- **D-28 — Selo Radar sobre arte** ganha fundo `--media-scrim` para ser legível em imagens claras.
- **D-29 — Card resume de episódio** usa o pôster da **série** (normal) e o still do **episódio** (focado): `Api.getPosterImage` / `Api.getWideImage`.
- **D-30 — Home `keepAlive: true`** já preparada para a Fase 4 (Detalhes empilha por cima sem perder foco/rolagem).
- **D-31 — Peek sem botões focáveis (confirma D-03):** foco no cartão; botões são visuais + linha de dica "OK ou ↓ detalhes · ◀ ▶ outros títulos · ▶❚❚ reproduzir · BACK voltar". O botão "Detalhes" não é focável — OK/↓ fazem esse papel.
- **D-32 — Abertura do Peek por FLIP** a partir do card de origem (translate + scale não uniforme, só durante 320ms). Fechar no mesmo item volta para o card; se o usuário trocou de título, o cartão sai com scale .9 + fade.
- **D-33 — Expansão para tela cheia com escala uniforme 1.3171** (820→1080) em vez de distorcer para 1920×1080: a arte cobre a tela sem deformar; laterais excedentes ficam fora do palco.
- **D-34 — Peek de episódio** (Continuar Assistindo) mostra a série com subtítulo "T2 E2 · Episódio" e fundo da série; expande para os Detalhes da **série** já na temporada daquele episódio (`episodeId`).
- **D-35 — Detalhes sem botão "Trailer"** (o mock não tem trailers; entra com o Jellyfin/TMDB se houver).
- **D-36 — Em Detalhes, ← na borda / ↑ no topo abrem o menu lateral**; a seção ativa do menu continua a de origem (rotas que não são seção não mudam a pílula).
- **D-37 — "Marcar como visto"** age sobre o filme ou sobre o episódio do "Continuar" (séries). Elenco: `SELECT` mostra aviso "em breve".
- **D-38 — Selos sobre arte clara** ("Visto", "No Radar") usam fundo `--media-scrim`; créditos usam `--media-text-shadow`.

**Revisão de design pós-Fase 4 (feedback do dono, com referências Apple TV) — substitui D-31..D-34 onde conflitar:**
- **D-39 — Peek e Detalhes são o MESMO DOM** (`App.DetailsView`). O cartão do Peek é uma janela `clip-path: inset(40px 134px 0 134px round 24px)` sobre a view de 1920×1120; expandir anima o recorte até `inset(0)` (`--dur-hero`). Título, botões e informações não se movem nem recarregam. A página de Detalhes tem fundo **escuro nos dois temas** (superfície de mídia) e conteúdo alinhado em `--details-x` (198px). A 1ª seção (temporadas ou elenco) "espia" na base do cartão. Exceção de desempenho documentada: `clip-path` causa repintura durante a animação (medir na TV).
- **D-40 — Hero estilo Apple TV:** arte em tela cheia (1080px) sobre uma área escura de 1300px; a 1ª fila (Continuar Assistindo) fica sobre a arte com texto claro (`.row--on-media`); a área escura só se funde ao `--bg-app` abaixo dessa fila. Fim da "névoa" clara atrás dos botões.
- **D-41 — Sem pílula/menu no Peek e nos Detalhes:** `Sidebar.suppress('peek'|'details', bool)` esconde a pílula; nos Detalhes ←/↑ não abrem o menu — só BACK sai.
- **D-42 — Peek sem botão "Detalhes"** e sem linha de dicas: ↓ ou OK expandem. Botões (Reproduzir/Continuar, + , 👁 Marcar como visto) são os mesmos no Peek e na tela cheia; só ficam focáveis expandido.
- **D-43 — Abertura do Peek:** a janela nasce no retângulo do card de origem e se abre até o cartão (`clip-path`, sem escalar conteúdo). Fecha voltando ao card (se for o mesmo item). Relacionado aberto na tela cheia → overlay **suspenso** + rota `details` (`fromPeek`); o BACK dela chama `PeekModal.resume()` e o Router restaura o foco no relacionado.
- **D-44 — Menu lateral "se estende" da pílula:** um único `.sidebar__box` com `clip-path` (pílula → painel → página de perfis); páginas cruzam por `opacity`. Sem borda/sombra no painel (o recorte as cortaria).
- **D-45 — Linha do perfil no menu é focável:** ao focar, o nome sobe, aparece "Mudar de perfil" e o relógio some; OK abre a página **Mudar de perfil** (grade 2×2 de avatares de 150px, ✓ verde `--color-success` no perfil atual, "Adicionar perfil"). BACK volta ao menu. Trocar de perfil faz `Router.reset('home')`.
- **D-46 — Ícone `eye`** para "Marcar como visto" (botão só com ícone; rótulo no `data-label`).
- **D-47 — Indicador do Hero (referência Apple TV):** cápsula escura (`--media-scrim`) com pontos; o ponto ativo vira uma barra de 40px (trilho `--media-track`) que se enche com `scaleX` em 10s enquanto o avanço automático está ligado (foco no Hero); parado, a barra fica cheia.
**Fase 7a (Jellyfin real):**
- **D-60 — "Anime" no Jellyfin é heurística:** gênero ou tag contendo "anime" (o Jellyfin não tem esse tipo). Se a biblioteca usar outro critério (ex.: biblioteca separada), ajustar `isAnime()` em `js/services/jellyfin.js`.
- **D-61 — Compatibilidade de rotas:** o provider tenta a rota nova (10.9+: `/Items?userId=`, `/Items/{id}`, `/UserItems/Resume`, `/UserFavoriteItems`, `/UserPlayedItems`) e, em 404, a antiga (`/Users/{id}/...`). O 404 do recuo aparece no console como log de rede (não é erro de JS).
- **D-62 — Stream:** TV (AVPlay) → HLS `master.m3u8` com transcodificação permitida (h264/hevc, aac/ac3/eac3); PC (`<video>`) → arquivo original `stream?static=true`. MKV/HEVC podem não tocar no navegador do PC → o Player cai na simulação (só afeta testes no PC).
- **D-63 — Perfis = usuários públicos do servidor** (`/Users/Public`) + perfis com sessão salva. Um token por perfil em `app.server.sessions`. Perfil sem senha entra direto; com senha, só pelo formulário em Ajustes › Servidor Jellyfin (aviso amigável).
- **D-64 — Formulário com teclado da TV:** OK no campo dá foco nativo ao `<input>` (abre o IME do Tizen). O InputManager, enquanto se digita: ←/→ movem o cursor; ↑/↓ saem do campo e navegam; Enter/"Concluído" (65376) emitem `input:commit`; Esc/Return/"Cancelar" (65385) emitem `input:cancel`. Letras/WASD/Espaço/Backspace ficam com o campo.
- **D-65 — Classificação:** "BR-14" → "14"; americanas mapeadas para a ClassInd aproximada (PG-13→12, R→16, TV-MA→18…); desconhecida → sem selo.
- **D-66 — Estreias são datas "puras"** (meia-noite UTC no Jellyfin): agrupamento e filtro de Lançamentos usam o DIA (AAAA-MM-DD), nunca a meia-noite local convertida para UTC. Horário "—" quando não há hora real.
- **D-67 — Progresso no Jellyfin:** `/Sessions/Playing` (1ª vez) → `/Progress` → `/Stopped` (sair/trocar de episódio); "visto" via `UserPlayedItems`. O Player não relata mais nada depois de marcar como visto.
- **D-68 — "Continuar Assistindo" atualiza ao voltar do Player:** `Home.onResume` recarrega as filas se `App.State.progressDirty` (espera o Peek fechar, se estiver ativo, para não trocar zonas da camada de cima).
- **D-69 — Erros de rede nunca ficam sem tratamento:** `App.Utils.toastError(prefixo)` como 2º argumento de `.then` nas ações (Minha Lista, visto, temporadas, reprodução). Servidor fora do ar → tela de Perfis mostra a mensagem e "Tentar de novo / Servidor Jellyfin / Usar demonstração".
- **D-70 — `tools/fake-jellyfin.js`:** servidor Jellyfin FALSO em Node puro (sem dependências) para testar o provider sem servidor real. Não é carregado pelo app nem vai para a TV.
- **D-71 — Avatar com foto** do usuário Jellyfin via `background-image` sobre as iniciais (se a foto falhar, as iniciais continuam visíveis; sem manipulador `onerror` inline).
- **D-72 — Chave do TMDB em `js/secrets.js`** (`App.Secrets.tmdbKey`), decisão do dono: não se digita a chave na TV; o arquivo vai no `.wgt`. É do dono — o Claude não lê nem edita (bloqueio em `.claude/settings.json`; regra no `CLAUDE.md`). Modelo vazio: `js/secrets.example.js`. Sem chave/arquivo → Radar só com AniList. Risco aceito: quem abrir o `.wgt` vê a chave (chave gratuita, só leitura).
- **D-73 — `App.Radar` separado do provider:** itens do Radar têm Ids `tmdb-movie-N`, `tmdb-tv-N`, `anilist-N`; a fachada `App.Api` encaminha esses Ids (detalhes, relacionados, Minha Lista, imagens) para o Radar. Nenhuma tela mudou.
- **D-74 — "No Servidor" × "Radar":** índice da biblioteca por `ProviderIds` (Tmdb + tipo, AniList) e por título normalizado (o Jellyfin normalmente não tem o Id do AniList). A fila exclui o que está no servidor; no calendário, título da biblioteca vira "No Servidor" e o servidor tem prioridade no mesmo dia.
- **D-75 — Fontes e filtros do Radar:** TMDB trending da semana + próximos filmes no Brasil (pt-BR); AniList em alta (exibindo/para estrear). Calendário: grade AniList de ontem+hoje + próximo episódio dos 50 animes mais populares (até 8 dias) + estreias de cinema TMDB (até 14 dias). Corte: Japão, sem adulto, popularidade ≥ 30.000. Cache 10 min (listas) / 30 min (detalhes) — respeita o limite de requisições do AniList.
- **D-76 — Minha Lista de itens do Radar é local** (`app.radarList`, por perfil): o Jellyfin não guarda o que não tem. Aparece no filtro Minha Lista como "Na Minha Lista · No Radar".
- **D-77 — Token no stream como `api_key` + `ApiKey`:** o Jellyfin 12.4 do dono recusa `api_key` no HLS (401) e aceita `ApiKey`; versões antigas usam `api_key`. Os dois juntos funcionam (testado: HLS 200, estático 206).
- **D-79 — Hero sem [‹]:** ← no primeiro botão volta o destaque (circular); o menu abre pelo BACK ou ↑ (pedido do dono, 30/11). Substitui parte da D-02.
- **D-80 — Painel das filas na Home (referência Apple TV):** as filas sobem num painel `--home-panel` sobre a arte; focar a 1ª fila rola só até o painel ficar a 420px do topo e o Hero fica compacto (título, botões, pontos). A 1ª fila deixa de ficar sobre a arte escura (revê a D-40; `--hero-media-h` = 1080).
- **D-81 — Expansão lateral nos Detalhes:** em tela cheia o conteúdo desliza da borda do cartão (198px) para a safe area (72px) por `transform` (`--dview-shift`), sem mudar tamanhos.
- **D-82 — Informações de mídia:** seção no fim dos Detalhes a partir de `MediaSources`/`MediaStreams` (Api.getMediaInfo); em séries, do episódio focado.
- **D-83 — Relacionados, Trailers e Conteúdo bônus:** "Mais como este" vira "Relacionados" (servidor + recomendações do TMDB); trailers locais + do YouTube e SpecialFeatures em cards 448×252.
- **D-84 — Trailers do YouTube fora do app:** o embed falha (Erro 153, sem Referer em file:// e no widget). TV → app do YouTube (`launchAppControl`, a testar na 7c); PC → nova aba. Trailer automático no Hero só com trailers **locais** (decisão do dono pendente).
- **D-85 — Informações de reprodução no Player:** botão ⓘ; quadro com `engine.getStats()` + mídia original; BACK fecha o quadro primeiro.
- **D-86 — Teclado virtual próprio:** App.Keyboard substitui o IME da TV no formulário do servidor (inputs só leitura) e dá vida à Busca. Teclado físico continua funcionando no PC (escuta na captura da window, antes do App.Input).
- **D-87 — Continuar Assistindo abre o Player direto**; cards maiores (pôster 256×384, resume 240→534×300) e editorial que estende para 780 ao focar.
- **D-88 — Página de pessoa** (rota `person`, "sobre os autores"): biografia e títulos no servidor + outros trabalhos no Radar.
- **D-89 — Voltar mantém a posição:** Detalhes e Pessoa são `keepAlive`; o Router reexibe a tela estacionada ANTES de restaurar o foco (oculta, ela media posições 0 e a rolagem voltava ao topo com o foco ainda nos Relacionados). Corrige também a volta para qualquer tela keepAlive.
- **D-90 — Hero em foco cobre a tela (revê a D-80):** `--hero-h` = 1080; sem `.hero__fade`. Só ao focar a 1ª fila o painel sobe e o Hero fica compacto.
- **D-91 — Peek:** conteúdo dos vizinhos visível a 0.8 (antes 0); o ativo fica opaco sem o atraso de 160ms. O deslocamento lateral usa a mesma duração e curva do recorte (medido: título e borda andam juntos, 0→448ms).
- **D-92 — Trailers do YouTube (confirmado pelo dono em 30/11):** não tocam dentro do app (Erro 153). Ficam como atalho para o app do YouTube (TV) / nova aba (PC). Trailer automático no Hero fica para quando houver trailers locais no Jellyfin.
- **D-93 — Hero em foco como no Apple TV (revê a D-90):** `--hero-h` 860 — a 1ª fila (título + topo dos cards) espia na base, SOBRE a arte, com texto claro e sem painel. Ao descer, o painel (`--home-panel`, agora opaco = `--bg-app`, para não mostrar o fim da arte) aparece por opacity (`.home.has-panel`) e o Hero fica compacto.
- **D-94 — Parallax do Hero:** ao rolar, a arte (`.hero__media`) desce 45% do deslocamento e ganha zoom de até 4%, com a mesma duração/curva do `.scroller` — sobe devagar enquanto o painel a corta. Só transform. A variante "recolhe para cima" (arte presa ao topo, zoom 1.12→1) foi testada e descartada pelo dono em 30/11. Medir na TV.
- **D-95 — Build da TV por script:** `node tools/build-tv.js` monta `build/tv` (copia css/js e o js/secrets.js sem lê-lo; injeta `$WEBAPIS/webapis/webapis.js`; `App.Config.dev = false`; gera config.xml e icon.png 512×423). Pacote: `tizen package -t wgt -s mytv -- build	v`; o .wgt sai como "Streaming TV.wgt" — renomear sem espaço antes do `tizen install -n`. App id `StrmJfTv01.StreamingTV`.
- **D-96 — Console remoto da TV:** `sdb shell 0 debug <appId>` → `sdb forward` → `tools/tv-console.js` (DevTools Protocol). Permite avaliar JS, medir fps (rAF) e dirigir o app na TV real a partir do PC. Cada `debug` reinicia o app e troca a porta; o Chromium 56 não aceita `awaitPromise`.
- **D-97 — Sem modo demonstração (decisão do dono, 30/11):** com servidor de testes e TV, o app não inicia mais com dados estáticos. Sem servidor salvo, abre direto o formulário (rota `server`) com o endereço de `App.Config.defaultServerUrl` (`http://192.168.1.167:8096`) já preenchido; com servidor salvo vai para Perfis, que já pede os usuários ao servidor. Removidos: botão "Usar demonstração" (formulário e erro de Perfis); "Desconectar" esquece o servidor e volta ao formulário. O código de `App.MockProvider`/`mockData.js` continua no projeto só para a tela Design System e para abrir rotas por #hash em dev (pode ser apagado depois).
- **D-98 — Peek fica como está (decisão do dono, 30/11):** a expansão do Peek a ~30 fps na TV é aceita por enquanto (ver Questões em aberto — clip-path). Revisitar só se incomodar no uso real.
- **D-99 — Peek "leve" na TV (opção 1 escolhida pelo dono, 30/11):** durante abrir/expandir/recolher (`ANIM_MS` 560ms) o `.peek` ganha `.is-animating` (seções abaixo da dobra com `visibility:hidden`, `opacity:0`, `transition:none`; voltam com fade ao terminar) e, ao expandir/recolher, `.is-resizing` (cartões vizinhos `visibility:hidden`). Visual do PC inalterado. **Resultado medido na TV: inconclusivo** — a primeira expansão depois de abrir o app tem uma parada de ~335–350ms; as seguintes ficam em ~80–110ms de pior quadro com 5–7 quadros acima de 50ms (antes: máx 172ms, ~30 fps). rAF na TV chega em rajadas após paradas, então a contagem de quadros não é confiável. Testes ao vivo (desligar deslocamento lateral, recorte sem animação, vizinhos opacos) tampouco isolaram um único culpado. Avaliação final = olho do dono na TV.
- **D-106 — Sem servidor falso (decisão do dono, 05/12):** com um Jellyfin real de testes disponível (`localhost:8096` / `192.168.1.167:8096`, "pianco", 12.4), `tools/fake-jellyfin.js` (D-70) está **aposentado**: não é mais estendido nem exigido na validação. Testes da camada de dados vão direto no servidor real; o Radar usa TMDB/AniList reais.
**Fase 8A (acesso):**
- **D-107 — Vários servidores:** `localStorage['app.servers'] = { active, list }`, id = `ServerId` de `/System/Info/Public` (o mesmo servidor por outro endereço não duplica; o endereço é atualizado). `app.server` da 7a é migrado sozinho. "Quem está assistindo?" mostra só os perfis do servidor **ativo**; troca de servidor em Ajustes › Servidor Jellyfin e pelo botão "Trocar servidor" no erro de Perfis.
- **D-108 — Login sempre pelo `App.LoginModal`:** `App.Session.enter/addProfile` centralizam; o provider rejeita com `err.code 'needs-login'` e o modal resolve. Senha nunca é guardada (só o token). Sessão salva é validada a cada entrada no perfil (`GET /Users/Me`, 1 requisição; 401 → apaga e pede login). Substitui o aviso "entre por Ajustes" da D-63.
- **D-109 — Quick Connect entra como quem aprovou** (o código do Jellyfin não é amarrado a um usuário). Confere a cada 3s com `setTimeout` encadeado + token (respostas atrasadas ignoradas; parar = invalidar o token). `POST /QuickConnect/Initiate` com recuo para `GET` (10.7) em 404/405 — o 12.4 responde 405 ao GET (medido).
- **D-110 — Foto do usuário por versão:** `/UserImage?userId=` para `cfg.version` ≥ 10.9; `/Users/{id}/Images/Primary` nas antigas. No 12.4 as duas rotas existem (medido: 400 por parâmetro, não 404).
- **D-111 — Servidor sem perfil ainda é servidor:** o boot cria o provider só com a config (sem token); "Conectar" sem usuário só registra o servidor. Necessário porque o servidor de testes não tem nenhum perfil público (`/Users/Public` = `[]`, medido): tudo entra por "Adicionar perfil".
- **D-112 — "Esquecer este servidor"** (era "Desconectar") pede um 2º OK e encerra as sessões do aparelho no servidor (`POST /Sessions/Logout`, sem travar se falhar).
- **D-113 — Design System com servidor sem perfil:** as seções que puxam dados do provider mostram o toast de erro (401), como antes; para ver tudo, entre num perfil ou use `App.Api.setProvider(null)` no console (mock).
- **D-114 — DeviceId por perfil (bug do dono, 05/12):** um 2º usuário entrando pelo Quick Connect "sumia" da lista ao trocar de perfil. Causa provável: o Jellyfin mantém uma sessão por DeviceId e todos os perfis usavam o mesmo DeviceId do aparelho, então um login derrubava o token do outro; o 401 seguinte no `/Users/Me` apagava o perfil oculto. Agora cada login (senha ou código Quick Connect) usa `<deviceId do aparelho>-<sufixo>` guardado na sessão, e toda requisição do perfil vai com ele. Token revogado não apaga mais o perfil: zera só o token, o avatar ganha cadeado e o modal pede login ("A sessão de X expirou"). Sessões antigas (sem deviceId) continuam com o DeviceId do aparelho até entrarem de novo.
- **D-116 — Curtir ≠ Minha Lista:** "Minha Lista" continua sendo o favorito do Jellyfin (`IsFavorite`); **Curtir** grava `UserData.Likes` (`POST /UserItems/{id}/Rating?likes=true`; tirar = `DELETE`, sem "não curti"). Vale para filme/série/coleção (num episódio aberto, para a série). Curtidos aparecem em Listas › Curtidos (`Filters=Likes`).
- **D-117 — Playlists reais no modal de escolha:** novo `App.ChoiceModal` (genérico, não fecha sozinho; `update()` redesenha mantendo o foco). "Nova playlist…" usa o teclado virtual e cria já com o título; OK numa playlist alterna adicionar/remover (remoção por `PlaylistItemId`). Pertencimento = lê os itens de cada playlist (leve, sem imagens) ao abrir o modal. Playlists de áudio ficam de fora.
- **D-118 — "Listas" = Home com `filter:'lists'`:** em vez de uma rota/tela nova, reaproveita a Home sem Hero (Curtidos + uma fila por playlist, até 20) — mesma rolagem, Peek e cards. Mudanças nos Detalhes marcam `State.listsDirty` e a tela recarrega ao voltar. Remover itens: pelo botão de playlist nos Detalhes (sem botão de remover no card, que no controle remoto exigiria um menu extra).
- **D-119 — Coleções:** a biblioteca `boxsets` entra no menu (ícone `collection`) como catálogo sem Hero ("Coleções Recentes" só com mais de 8 coleções + "Todas as Coleções"). Detalhes de coleção: fila "Nesta coleção", Reproduzir = 1º título não visto, sem Playlist/Visto (marcaria tudo). "Parte da coleção · X" nos filmes: índice item → coleções (lista as coleções e os Ids de cada uma, 4 pedidos por vez, cache de 10 min por usuário); a de menos títulos ganha (mais específica). Não roda em episódio nem em item do Radar.
- **D-120 — Próximos Episódios:** `/Shows/NextUp` com `EnableResumable=false` e `EnableRewatching=false`, fila wide (layout `resume`, OK toca direto) após Continuar Assistindo em Início, Séries e bibliotecas de séries; séries já em Continuar ficam de fora.
- **D-121 — Menu lateral rola:** janela de itens com `--sidebar-items-max` (720 = 10 itens) e lista movida por `translate3d`, item focado centralizado; perfil e logo fixos; o recorte (clip-path, D-44) não muda.
- **D-122 — Sinopse completa:** a sinopse dos Detalhes (3 linhas) só entra no foco quando está cortada (`scrollHeight > clientHeight`); ↑ dos botões a foca, OK abre o `App.TextModal`.
- **D-123 — PlaybackInfo antes de tocar (8C):** o Player pede item + `POST /Items/{id}/PlaybackInfo` (com o teto de Qualidade máxima) + `/MediaSegments` em paralelo; o `PlaySessionId`, a versão (`MediaSourceId`) e as faixas escolhidas vão na URL do stream e nos relatórios de sessão. Falha ou ausência → toca como antes (idiomas do item no painel).
- **D-124 — Idioma de áudio/legenda vem da conta:** sem ajuste local de idioma; o Jellyfin já escolhe `DefaultAudioStreamIndex`/`DefaultSubtitleStreamIndex` pelas preferências do usuário (idioma, modo de legenda) e o painel começa nelas.
- **D-125 — Troca de faixa por motor:** TV (AVPlay/HLS) recarrega o stream na mesma posição com `AudioStreamIndex`, `SubtitleStreamIndex` + `SubtitleMethod=Encode` (legenda queimada: funciona para texto e imagem sem depender do suporte a legendas do AVPlay) e o novo `MediaSourceId`; PC (`<video>`, arquivo original): legenda de texto vira `<track>` (WebVTT do servidor → Blob URL), áudio e legenda de imagem ficam só marcados com aviso. O PC é só ambiente de desenvolvimento.
- **D-126 — Pular segmentos:** botão flutuante `.player__skip` (visível com controles ocultos; aí OK pula). Preferências por tipo: Intro/Recap → "Abertura e resumo", Outro/Preview → "Créditos e prévia" (Mostrar botão · Pular sozinho · Não mostrar); Commercial sempre botão. Automático pula uma vez por trecho com toast; créditos com próximo episódio = "Próximo episódio" (manual) ou "A seguir" com contagem (automático).
- **D-127 — Capítulos e Cenas:** marcas a partir do 2º capítulo, nome do capítulo atual entre os tempos; "Cenas" (à esquerda dos controles) só com 2+ capítulos; gaveta substitui a barra, OK pula e fecha, BACK fecha e devolve o foco ao botão.
- **D-128 — Prévia ao buscar:** Trickplay na resolução ≥ 320px mais próxima (sprite escalado e movido por `translate3d`); sem trickplay usa a miniatura do capítulo; sem nenhuma, só o aviso "+0:30". Tempo da prévia na escala do título (`RunTimeTicks`) — no Jellyfin real é a mesma do arquivo.
- **D-130 — Qualidade dentro do Player (pedido do dono):** coluna "Qualidade" no painel (agora "Áudio, legendas e qualidade", 3 colunas; 4 com Versão). É a MESMA preferência de Ajustes (`app.player.maxBitrate`), então a escolha vale para os próximos vídeos; na TV recarrega o HLS na mesma posição.
- **D-131 — Início automático blindado:** o dono viu uma vez o Player abrir sem tocar (não reproduzido em 4 tentativas na TV pelo console remoto). Até o motor ficar pronto, OK/Play são ignorados (um toque durante o carregamento podia pausar o início); no AVPlay, se 1,5s depois do `play()` o estado ainda é READY/PAUSED sem pausa do usuário, chama `play()` de novo.
- **D-132 — Posição ao recarregar na TV:** o `seekTo` feito em READY (antes do `play()`) pode ser ignorado no HLS transcodificado (o dono viu a troca de qualidade voltar ao início). Agora o AVPlay toca, confere a posição 1,5s depois e, se ficou mais de 3s antes do alvo, pula de novo já em PLAYING. Vale para troca de qualidade/faixa/versão e para a retomada.
- **D-133 — Explorar é uma tela própria (rota `browse`)**, aberta pela fila "Explorar" das bibliotecas/Filmes/Séries — a Home de cada biblioteca continua com as filas. Grade de 6 pôsteres, páginas de 60; ordem "Aleatória" fica numa página só (outra página repetiria títulos). A última ordem fica em `app.browse.sort`.
- **D-134 — Gêneros como cards** na fila Explorar (até 24, com a imagem do gênero do Jellyfin quando existe) em vez de uma fila por gênero (muitas requisições na Home).
- **D-135 — "Me surpreenda"** = 1 título aleatório não visto (`SortBy=Random`, `IsPlayed=false`; sem nenhum, qualquer um) com os filtros atuais → Detalhes (não toca direto: o dono vê o que saiu).
- **D-136 — Busca:** filtros feitos no aparelho sobre o que a busca trouxe (servidor + Radar; sem nova requisição); histórico local `app.search.history` (até 8), gravado ao abrir um resultado — digitar sozinho não polui o histórico.
- **D-137 — Logo oficial:** `UI.titleLogo` mostra o nome na hora e troca pela logo quando carrega (sem piscar vazio; falha → fica o texto); episódio usa a logo da série. Tamanho máximo por token (`--title-logo-w/h`).
- **D-138 — Logo oficial sem texto antes (substitui parte da D-137):** com URL de logo, `UI.titleLogo` mostra um skeleton até a imagem carregar; o nome só aparece se ela falhar ou passar de 6 s. Sem logo no servidor, o nome aparece na hora (não há o que esperar).
- **D-139 — Busca redesenhada:** coluna da direita começa 72px antes do conteúdo (folga para escala/anel/sombra; era o corte da borda na TV) e as capas que já passaram numa fila somem (`.is-past`, opacity) para não aparecer uma fatia ao lado do teclado. "Melhor resultado" = 1º do servidor (senão 1º do Radar), card largo com anel afastado 8px (o anel colado sumia na arte escura no tema claro). Estado inicial com sugestões não vistas + gêneros do servidor (OK → Explorar). Título "Buscar" removido da tela (duplicava a pílula do menu).
- **D-140 — Skeleton como padrão de carregamento:** peças nas medidas do conteúdo final, pulso só em opacity, sem shimmer (gradiente animado pesaria na TV). Usado quando a forma é conhecida; erro troca por mensagem. Lista de onde está em `.ai/02` §9.18.
- **D-141 — Peek por janela com overflow (não clip-path):** a TV não desenhava o `clip-path` do `.xcard` (o cartão aparecia na tela inteira). O cartão agora é um contêiner `overflow:hidden` + `border-radius` que anima posição por transform e tamanho por `width/height` (exceção documentada, como os cards que se estendem); a view dentro anda ao contrário pelo mesmo tempo/curva, então o conteúdo não se move na tela. Mesmos estados e tempos de antes (abrir do card de origem, `--dur-hero` ao expandir).
- **D-142 — Peek leve na TV:** animações do Peek só com transform/opacity (expansão por escala + contra-escala, depois assenta no tamanho real); canto arredondado só com o cartão parado; Detalhes montados só para o título atual e vizinhos; no Peek só a 1ª seção existe na página e carrega imagens (o resto ao terminar de expandir); seções e fundos vizinhos esperam o deslize; fundos do TMDB no máximo `w1280`.
- **D-143 — Peek com uma camada por cartão e no máximo 3 títulos montados:** dentro do cartão em Peek nada tem `translate3d`/`will-change` (voltam ao expandir); views além de ±1 são desmontadas e as imagens soltas depois do deslize (acumular títulos visitados derrubava o app na TV por memória).
- **D-144 — No Peek, o conteúdo de todos os cartões tem a mesma opacidade:** nada de mudar a opacidade de blocos grandes a cada troca de cartão (a TV redesenhava o cartão inteiro, 1–2 s). O vizinho fica atenuado só pelo `.xcard` (0.9, já composto). Substitui o texto a 0.8 da D-91.
- **D-146 — Tela de descanso (`App.Screensaver`, 8E):** componente em `js/components/screensaver.js` (não é rota: overlay próprio, filho de `#app-viewport`, `--z-screensaver` 90). Inatividade = nenhuma tecla; tempo em Ajustes › Tela de descanso: Desligada · 2 · **5 (padrão)** · 10 · 15 min (`localStorage app.screensaver.delay`). Teclas ouvidas na captura da **window** (antes do `App.Input` e do teclado virtual): aberta, qualquer tecla fecha com `preventDefault` + `stopImmediatePropagation` — nenhuma ação dispara — e a mesma tecla segue engolida até o `keyup` (máx. 1,5 s). O relógio de inatividade é um único `setTimeout` para `última tecla + atraso`, sem reagendar a cada tecla.
- **D-147 — Conteúdo e visual da tela de descanso:** só **filmes** (`Api.browse` aleatório, 40 por rodada, cache de 30 min por perfil; sem filmes com arte → filmes e séries), pedidos com o token/`userId` do perfil ativo — o próprio Jellyfin filtra bibliotecas sem acesso e a classificação máxima da conta (nenhum filtro no cliente). É **superfície de mídia** (escura nos dois temas, D-01), com arte de fundo + zoom lento, logo oficial ou nome, ClassInd + ano · gêneros · duração, relógio/data, logo do app e a dica "Pressione qualquer tecla para voltar" (5 s). 12 s por título, crossfade de 1,6 s. Sem títulos: logo grande + relógio.
- **D-148 — Onde a tela de descanso não abre (`screen.keepAwake()`):** contrato opcional de tela — `true` impede a abertura. Perfis e Servidor Jellyfin: sempre; Player: carregando ou tocando (pausado, abre). Também não abre sem perfil, com a splash, com o app em segundo plano (e fecha se ele for para o segundo plano) ou com o modal de login aberto (código do Quick Connect na tela). Bloqueada → confere de novo a cada 30 s. A Home pausa o avanço do Hero enquanto ela está aberta (`screensaver:open/close`).
- **D-149 — Tela de descanso leve na TV (a medir):** dois slides compostos e estáveis (`will-change: opacity`) — a troca é só a opacidade deles; zoom da arte por transform; fundo `w1280` com `-webkit-optimize-contrast`; só o próximo título é pré-carregado (`Image` solto, prazo 8 s) e o slide que saiu tem a arte solta. Coberto o app, `html.has-screensaver` deixa `#screen-root`, `#sidebar-root` e `#overlay-root` invisíveis (para a TV não manter as camadas da Home/Peek desenhadas por baixo); ao fechar, o app volta a ser desenhado **atrás** da tela opaca e o fade-out (`--dur-slow`) começa dois quadros depois. O elemento é criado ao abrir e removido ao fechar.
- **D-150 — Ver sem esperar (dev):** `index.html#screensaver` abre a Home do último perfil e a tela de descanso na hora (o hash vira `#home`); na tela Design System, seção "Tela de descanso (8E)" com amostra a 50% (OK abre a de verdade), botão "Ver tela de descanso" e o item de Ajustes.
- **D-151 — Player pausado por 15 min encerra a sessão (pedido do dono, 06/12):** o Player relata o fim no Jellyfin (`/Sessions/Playing/Stopped`, posição salva), solta o vídeo (libera a conexão e, na TV, a conversão HLS) e mostra o cartão "Reprodução encerrada" sobre a arte do título. OK/▶ retoma de onde parou com `PlaybackInfo` novo (sessão nova); BACK sai sem relatar de novo; as demais teclas não fazem nada. Tempo fixo (15 min), sem ajuste.
- **D-145 — Troca de cartão do Peek em etapas canceláveis:** o deslize só move o trilho; arte, seções e vizinhos vêm em etapas de ~220 ms que um toque novo cancela; o que fica 2+ cartões para trás é desmontado a cada toque; cartão de passagem só ganha a arte se o usuário parar 180 ms. Fundo do Peek com `image-rendering: -webkit-optimize-contrast` (decodificação no tamanho original na TV).
- **D-129 — Preferências do Player por aparelho:** `App.PlayerPrefs` em `localStorage app.player.{maxBitrate,skipIntro,skipOutro}` (não sincroniza com a conta). Qualidade máxima vale no HLS da TV (`MaxStreamingBitrate`, `VideoBitrate` = teto − 384 kbps de áudio); no PC toca o original.
- **D-115 — Teclado dos modais (pedido do dono):** `size:'lg'` (teclas 100×88, painel 1200) e `wrap` (←/→ nas bordas dão a volta na linha, inclusive na linha de ações) no modal de login e no `App.Keyboard.open`. A Busca fica como está (← na borda abre o menu).
- **D-78 — Lançamentos vazio** mostra mensagem ("Nada estreando por enquanto…") em vez de tela em branco; chip de duração vazio (vídeo < 1 min) não é desenhado nos Detalhes.
- **D-52 — `intercept(action)` no Focus:** opção de camada chamada ANTES da navegação. O Player usa para que, com os controles ocultos, qualquer tecla primeiro os revele (←/→ já buscam; OK já pausa).
- **D-53 — Motor de reprodução trocável** (`App.PlayerEngine`): `avplay` se `webapis.avplay` existir (TV), senão `html5`; se o vídeo não carregar em 9s ou der erro, o Player troca para `simulated` (tempo por timer, arte do título ao fundo e selo "Simulação") — a UI continua testável offline.
- **D-54 — Vídeos de teste:** amostras do W3C (`media.w3.org/2010/05/...`, filmes abertos da Blender, CC BY), escolhidas por hash do item. O bucket `gtv-videos-bucket` do Google responde 403 (descartado).
- **D-55 — Progresso por fração:** o vídeo de teste não tem a duração do título, então posição salva = (tempo/duração do vídeo) × `RunTimeTicks` do item; retomada inicia na mesma fração. ≥ 92% → visto e sai de "Continuar Assistindo". Relato a cada 10s, ao pausar, ao trocar de episódio, ao sair e ao fim.
- **D-56 — Busca acelerada:** ←/→ repetidos em < 600ms aumentam o passo (10, 10, 30, 60, 120s); o balão mostra o total ("+3:50"). FF/RW do controle = ±30s; STOP sai.
- **D-57 — Fim do episódio:** "A seguir" com contagem de 8s, miniatura e botões "Assistir agora"/"Voltar" (o próximo pode estar em outra temporada). Filme ou último episódio: aviso e volta.
- **D-58 — Peek suspenso ao reproduzir:** `PeekModal.suspend()/resume()` genéricos; tocar do Peek (▶❚❚ ou Reproduzir/episódio na tela cheia) suspende o overlay, e o BACK do Player chama `resume()` — volta exatamente ao cartão/posição.
- **D-59 — Áudio e legendas:** painel com as trilhas de `MediaStreams`; no AVPlay troca de verdade (`setSelectTrack`/`setSilentSubtitle`), no `<video>` do PC só guarda a escolha.
- **D-49 — Lançamentos:** cada seção (Hoje/Ontem/Em Breve) é uma zona `grid` de 2 colunas (↑/↓ nas pontas mudam de seção); "Em Breve" mostra o dia ("qui, 04/12") acima do horário; selo de origem "No Servidor" ou "Radar TMDB/AniList"; OK abre a rota `details` (episódio → série naquele episódio; Radar → modo Radar). Tela `keepAlive` (BACK dos Detalhes volta ao mesmo card).
- **D-50 — Ajustes com painel lateral:** lista à esquerda (960px) + painel à direita descrevendo o item focado. Aparência alterna com OK/←/→; "Servidor Jellyfin" fica **focável mas esmaecido** (`.is-muted`) para o painel poder explicá-lo; Design System aparece só em dev. ← (fora de Aparência), ↑ no topo e BACK abrem o menu.
- **D-51 — Componentes compartilhados** `App.UI.releaseCard(entry)` e `App.UI.settingsItem(def)` (usados pelas telas e pelo Design System); `App.Utils.formatDayShort`.
- **D-48 — "Mudar de perfil" em duas peças:** a caixa do menu fica transparente nessa página; o rótulo "‹ 👤 Mudar de perfil" é uma pílula própria (no lugar da pílula fechada) e os perfis ficam num painel separado logo abaixo.

**Rodada TV Piancó (30/11, noite):**
- **D-100 — Rebrand "TV Piancó":** `<title>`, Sobre, toast, `config.xml` (`<name>TV Piancó</name>`) e ícone do .wgt (verde + ▶ e rio em verde-claro). Logo própria em SVG inline (`App.Icons.logo/logoMark`, em `icons.js` — sem arquivo novo): tela de TV arredondada com ▶ e o rio Piancó em onda; cores por token, inverte com o tema. Aparece em Perfis (canto sup. esquerdo), rodapé do menu, Ajustes › Sobre e Design System. **Mantidos de propósito:** id do pacote/app `StrmJfTv01.StreamingTV` (trocar instalaria um app novo na TV e perderia o atual) e `CLIENT` do Jellyfin como `'TV Pianco'` **sem acento** (vai no cabeçalho HTTP de autorização; não-ASCII em cabeçalho é arriscado). O .wgt agora sai como "TV Piancó.wgt" — renomear sem espaço/acento antes do `tizen install`.
- **D-101 — Paleta verde com papéis por tema:** claro = `#194B32` protagoniza (hover `#236343`, soft `rgba(208,228,174,.45)`, botão focado verde/branco); escuro = `#D0E4AE` protagoniza (hover `#E2F0CA`, soft `rgba(25,75,50,.55)`, botão focado verde-claro/`#102B1D`). Superfícies de mídia usam tokens fixos `--media-accent*` nos dois temas, aplicados redefinindo os papéis de marca dentro de `.on-media, .dview, .peek, .player, .hero` (nenhuma regra por componente). `--color-on-brand` passou a ser "texto sobre a marca" (muda por tema); avatares e o ✓ verde usam o novo `--color-on-color` (branco). `--bg-glass` claro → 0.98.
- **D-102 — Bibliotecas dinâmicas:** `Api.getLibraries()` → JellyfinProvider `/UserViews?userId=` com recuo para `/Users/{id}/Views` (padrão D-61), cache de 5 min por usuário; só vídeo: `movies`, `tvshows`, `homevideos`, `musicvideos` e mistas (sem CollectionType). Fora: music, books, photos, playlists, livetv, **boxsets** (o app não sabe abrir Coleção), folders, trailers. Menu: bibliotecas entre Início e Lançamentos **no lugar** de Filmes/Séries/Animes fixos; os fixos voltam como recuo se a lista vier vazia/falhar (nova tentativa na próxima troca de rota). Rota `home{ filter:'library', library:{Id,Name,CollectionType} }` (seção `lib-<Id>`, `Router.reset` como o menu — D-17). Catálogo por `ParentId`: Continuar, Recentes, Com Episódios Novos (tvshows), Mais Bem Avaliados, Na Minha Lista, De A a Z (120) — sem Radar. Home "Início" ganha "Suas Bibliotecas" (cards 16:9 384×216) após Continuar Assistindo. MockProvider tem 4 bibliotecas de demonstração (Filmes, Séries, Animes, Vídeos de Casa vazia).
- **D-103 — Modal de leitura `App.TextModal`** (`js/components/textModal.js`, novo arquivo): genérico para texto longo; ↑/↓ rolam por `translate3d` (132px/toque), bordas esmaecidas indicam mais texto, BACK **ou OK** fecham; a camada intercepta todas as teclas. Primeiro uso: biografia da Pessoa (só abre se a prévia foi cortada).
- **D-104 — Rótulos de episódio/temporada:** `Utils.formatEpisodeTitle` (sem `IndexNumber` → só o nome; corrige "undefined. Ep1") e `Utils.seasonLabel` ("Temporada Desconhecida"/"Season Unknown" sem número → "Episódios" se for a única, senão "Outros episódios"; com número → "Temporada N"). Episódios sem `SeasonId` (ou com temporada que o servidor não lista) vão para a temporada desconhecida existente ou para uma sintética — antes sumiam. Junções "T2 E2 · …" não deixam mais separador solto quando falta o número. Biografia: corte em JS (`Utils.truncateText`, tira pontuação final antes do "…") no lugar do `line-clamp`.

## Questões em aberto

- ~~Contraste texto branco sobre `#F47521`~~ → paleta trocada (D-101); todas as combinações de texto passam AA. Conferir na TV real como o verde `#194B32` e o verde-claro aparecem no painel (TVs tendem a saturar verdes).
- ~~`.ai/01-TIZEN-CONSTRAINTS.md` sumiu~~ → reescrito em 05/12 (reconstrução; dono pode comparar com um backup, se tiver).
- **⚠ Desempenho de `clip-path` na TV (MEDIDO em 30/11):** o menu (clip-path pequeno) roda a 60 fps, mas a **expansão do Peek** (`.xcard`, clip-path num cartão de 1920×1120 com conteúdo) roda a ~30 fps (mediana 33ms, p95 119ms, máx 172ms). Opções, em ordem: (1) reduzir `--dur-hero` ou o conteúdo pintado durante a transição (ex.: esconder as seções abaixo da dobra até terminar); (2) trocar o recorte animado por scale/fade do cartão mantendo os estados inicial/final; (3) aplicar o recorte final sem transição. Decisão do dono pendente.
- **AVPlay (parcialmente validado na TV em 30/11):** HLS do Jellyfin 12 toca (PLAYING) e sair volta a NONE. Falta conferir: `setDisplayRect` visual em 1920×1080 e transparência da página, `seekTo`, trilhas de áudio/legenda (`getTotalTrackInfo`), retomada após segundo plano e teclas de mídia — precisa do controle.
- ~~Home não recarrega o progresso ao voltar do Player~~ → resolvido na 7a (D-68). Detalhes abertos como rota já recarregam ao voltar; o Peek mostra o estado de quando foi aberto.
- ~~Jellyfin real ainda não testado~~ → testado em 30/11 no servidor de testes do dono (Jellyfin 12.4.0, Docker): CORS ok, rotas novas sem recuo, imagens, classificação BR, Player tocando no PC. Falta: HLS no AVPlay (só na TV), anime por gênero/tag (D-60 — a biblioteca de teste não tem anime), usuários ocultos (sem `/Users/Public`).
- **Arquivos MKV no PC:** o Chrome desktop tocou o MKV (H.264/AAC) do servidor de teste; outros codecs (HEVC, AC3) podem não tocar no `<video>` do PC — aí o Player cai na simulação. Na TV o AVPlay usa HLS (transcodificação do servidor quando preciso).
- **Continuar Assistindo "não aparecia" (30/11):** não era bug — o Jellyfin só guarda retomada de vídeos com mais de 5 min (`MinResumeDurationSeconds`), e os filmes de teste têm 17–20s (viram "assistido"). Com o episódio de 9 min aparece normalmente.
- **Trailer automático no Hero:** só vale com trailers locais (plugin/ferramenta que baixa trailers para o Jellyfin); YouTube não toca dentro do app (D-84). No TV, um `<video>` no Hero concorre com o decodificador do AVPlay — medir na 7c.
- **Radar — limites conhecidos:** sinopses do AniList vêm em inglês (o AniList não tem pt-BR); títulos de anime em inglês/romaji; episódios de séries de TV fora do servidor (TMDB) não entram no calendário (exigiria uma chamada por série); "Minha Lista" do Radar não sincroniza entre aparelhos (D-76).
- **Radar na TV (7c):** TMDB, imagens do TMDB e AniList precisam estar liberados no `config.xml` (`<access origin="*" subdomains="true"/>`); o AniList usa POST com JSON (preflight CORS) — conferir no Tizen 4.0.
- **Senha guardada?** Não: só o token por perfil (`app.server.sessions`). O token não expira sozinho no Jellyfin, mas pode ser revogado no painel; aí o app mostra "sessão expirada" (401) e é preciso entrar de novo pelo formulário.
- Tela de Busca (teclado virtual na TV): definir fase e especificação.
- Avatares com emoji (🌹, 🛸): conferir se a fonte de emoji existe na TV Tizen 4.0; se aparecer "quadradinho", usar as iniciais (`_avatar.emoji = null`).
- ~~Painel do menu deixando o Hero vazar no tema claro~~ → `--bg-glass` claro a 0.98 (D-101). Sobre arte muito escura ainda se nota um vestígio de 2%; se incomodar na TV, usar 1.
- **Bibliotecas:** muitas bibliotecas (> ~8) deixam o menu mais alto que a tela (não há rolagem no painel). Coleções (boxsets) ficam fora do menu até o app saber abrir um BoxSet.
- A tela Design System é longa (~6.000px num único trilho movido por transform). É ferramenta de dev: não otimizar, mas evitar abri-la na TV durante testes de desempenho.
- ~~"Adicionar perfil" só toast~~ → funcional na 8A (Quick Connect ou usuário e senha).
- ~~**8A — falta validar com uma conta real**~~ → validado pelo dono na TV (Quick Connect, 2 usuários, troca de perfis). Itens não vistos pelo Claude: aprovar um código Quick Connect (celular) e entrar com senha; Home após o login pelo modal; cadeado num perfil real; `/Users/Me` com token válido/revogado; foto por `/UserImage`; página "Mudar de perfil" do menu com "Adicionar perfil". Nos testes de 05/12 não havia credenciais: o fluxo foi verificado até o código aparecer e até o erro de senha.
- Assets reais (ícone do app, logo, imagens mock) — a fornecer.

## Log de sessões

<!-- Adicione novas entradas NO TOPO, usando o modelo abaixo. -->

### [2026-12-06] Player: sessão encerrada após 15 min pausado (D-151) + capturas da tela de descanso
**Pedido do dono:** encerrar a sessão de reprodução com o filme pausado por 15 min para não ocupar o Jellyfin; mostrar a tela de descanso em cada caso.
**Arquivos alterados:** `js/screens/player.js` (`IDLE_STOP_MS`, `armIdleStop/clearIdleStop`, `sleep()`/`wake()`, cartão `.js-sleep`, `intercept` e `keepAwake` cientes do estado; avisos atrasados do motor ignorados com a sessão encerrada); `css/screens.css` (`.player__sleep*`, `.ds-sleep`); `js/screens/designSystem.js` (amostra do cartão na seção da tela de descanso); `js/components/screensaver.js` (sem "·" solto quando o filme não tem duração em minutos); `.ai/02` §9.16, `.ai/03` §11.5, `.ai/04` §7.
**Testado no Jellyfin real (perfil Luka; 15 min encurtados para 3–4 s só no console):** pausado, `/Sessions` mostrava "TV Pianco · O Rei Leão (pausado)"; depois do encerramento a sessão sumiu (`Stopped` 204); cartão com "Continuar de 0:06" e a barra parada na posição; seta não faz nada; OK → `PlaybackInfo` novo, stream de novo, toast "Continuando de 0:06", depois `/Sessions/Playing` → `Progress` (sessão nova); BACK com a sessão encerrada volta à Home sem relatar de novo; com a sessão encerrada a tela de descanso pode abrir (`keepAwake` false). Sintaxe ok. Efeito colateral do teste: os filmes de teste têm ~20 s e "O Rei Leão" chegou ao fim → ficou marcado como visto para o Luka.
**Capturas (pasta de notas da sessão, `tela-de-descanso/`):** logo oficial com e sem a dica, próximo título, sem logo (nome em texto), sem títulos, Player "Reprodução encerrada", Ajustes, Design System claro/escuro e a amostra do cartão.
**Não testado:** AVPlay na TV (fechar e reabrir o HLS depois de 15 min) e o tempo real de 15 min sem encurtar.
**Decisões:** D-151.

### [2026-12-06] 8E — Tela de descanso (implementada; testada no navegador e no Jellyfin real; TV pendente)
**Arquivos criados:** `js/components/screensaver.js` (`App.Screensaver`).
**Arquivos alterados:** `index.html` (`<script>` após `loginModal.js`); `js/app.js` (`Screensaver.init` após o `Input.init`; `#screensaver` em dev); `js/screens/home.js` (Hero pausado com a tela de descanso aberta); `js/screens/settings.js` (item "Tela de descanso"; `def.store` generaliza as preferências que giram com ←/→); `js/screens/profiles.js`, `js/screens/server.js`, `js/screens/player.js` (`keepAwake()`); `js/screens/designSystem.js` (seção "Tela de descanso (8E)", linha de movimento); `css/tokens.css` (`--z-screensaver`, `--dur-screensaver-fade/slide/pan`, `--screensaver-logo-w/h`, `--screensaver-shade-top`); `css/components.css` (`.screensaver*`, `html.has-screensaver`); `css/screens.css` (`.ds-rest*`); `.ai/02` (§5.3, §6, §7, §9.19), `.ai/03` (árvore, `index.html`, bootstrap, contrato `keepAwake`, §11.5), `.ai/04` (§6 Ajustes, §15).
**Testado no navegador (dados de exemplo — mock, perfil Flavio):** `#screensaver` abre com arte, nome, ClassInd + ano · gêneros · duração, relógio/data e logo do app; troca de título por crossfade; OK fecha **sem** ação (foco igual: `hero[0]`), a repetição da tecla e o `keyup` são engolidos e a tecla seguinte (→) chega ao app; Esc (BACK) real fecha sem abrir o menu; temporizador (relógio adiantado no console): abre na Home depois do tempo, não abre com `keepAwake()` → `true`, nem "Desligada", nem em Perfis com o modal de login aberto; Ajustes pelo teclado (↓ até o item, → 5 → 10 min, ← volta, salvo em `app.screensaver.delay`); Design System (amostra a 50%, OK abre a de verdade, BACK volta ao mesmo item) nos temas claro e escuro; console sem erros; parser ES2017 (38 arquivos) e varreduras de sintaxe/CSS limpas.
**Testado no Jellyfin real (perfil Luka, entrou por Quick Connect aprovado pelo dono):** a tela de descanso pede `/Items?userId=<perfil>&IncludeItemTypes=Movie&SortBy=Random&Limit=40` com o token do perfil (200) e as artes com `maxWidth=1280`; mostrou os 2 filmes do servidor com fundo e **logo oficial** (O Rei Leão, O Rei do Show), ClassInd e ano · gêneros. Player com filme real: tocando → `keepAwake()` true e a tela não abriu; pausado (P) → abriu; P fechou **sem** retomar o vídeo. Ajuste feito no teste: os filmes de teste (~20 s) não têm duração em minutos e sobrava um "·" no fim da linha — `metaParts` só põe a duração quando ela existe.
**Não testado:** o filtro por perfil **em ação** — no servidor de testes nenhum usuário tem limite de classificação nem biblioteca bloqueada (Luka é administrador; Valeria sem restrições) e não mudei a configuração do servidor. Como a chamada é a mesma `/Items` com `userId` + token do perfil, o Jellyfin aplica a política da conta. **Nada medido na TV** (pedido do dono: sem build/instalação agora) — medir camadas/memória com a tela de descanso sobre a Home e sobre o Peek, o crossfade e o zoom (D-149).
**Decisões:** D-146 a D-150.
**Próximos passos:** (1) se o dono quiser ver o filtro em ação: limitar a classificação ou as bibliotecas de um usuário no painel do Jellyfin e abrir `#screensaver` com ele; (2) com o OK do dono, build na TV e medir abrir/trocar/fechar (LayerTree, rAF) — se o zoom pesar, tirar `.is-panning`; (3) resto da 8E: WebSocket e painel de diagnóstico.

### [2026-12-05] Peek: toques rápidos travando (D-145) — medido na TV
**Relato do dono (build da D-144):** melhorou, mas passando um pouco mais rápido começa a travar.
**Medido na TV antes da mudança:** 6 toques a cada 250 ms → bloqueios de 350–670 ms; ao parar, um bloqueio de 2,6 s; numa das rodadas o app caiu. Tracing: GPU/rasterização (cada cartão novo pintado e enviado inteiro) e decodificação do fundo ampliado 1280→1920 em qualidade alta, em software (200–670 ms por arte). Com `image-rendering: -webkit-optimize-contrast` injetado: decodificação no tamanho original (111 ms) e rasterização de uma troca de ~9 s → ~0,8 s de trabalho. Causa do bloco ao parar e da queda: o `setTimeout` único da troca era reiniciado a cada toque → nada era desmontado enquanto o usuário segurava a tecla (views acumulando) e tudo vinha junto quando ele parava.
**Arquivos alterados:** `js/components/peekModal.js` (`setActive` em etapas canceláveis via `runStages`: arte do cartão que só passou só após 180 ms parado; seções do atual a 440 ms; vizinho no sentido do movimento → arte → `releaseFar(1)` → outro vizinho → arte, 220 ms entre etapas; `releaseFar(2)` já a cada toque; `build` chama `setActive(index, true)` para a arte do cartão de abertura vir na hora); `css/components.css` (`.peek .media__img { image-rendering: -webkit-optimize-contrast }`); `.ai/01` §5.2.
**Testado no navegador (dados de exemplo):** 5 toques rápidos → no máximo 4 views montadas, cartões de passagem sem arte; ao parar, arte do atual, vizinho à frente, depois o de trás, e fica em ±1 com arte; voltar rápido idem; expandir (foco em Reproduzir), recolher e fechar; console sem erros; sintaxe ok.
**Medido na TV com o build final (instalado com o OK do dono):** 6 toques a 250 ms → p95 96–118 ms, pior quadro 188–345 ms, ~125 quadros em 4 s e **sem o bloqueio ao parar** (antes p95 387 ms, 57 quadros, 701 ms + 2,6 s); segurar a tecla (12 toques a 150 ms) → p95 41–49 ms, pior 208–233 ms, app estável com 2–3 views; troca normal → p95 44–60 ms, deslize limpo e etapas de 50–220 ms depois; expandir/recolher → p95 33–36 ms, pior ≤ 171 ms.
**Limitação visual:** no Peek o fundo é ampliado com filtro comum (um pouco menos nítido que antes, sob os gradientes); cartões que só passam aparecem sem a arte até o usuário parar.
**Decisões:** D-145.

### [2026-12-05] Peek na TV: troca de card sem engasgo (D-144) — medido na TV
**Instalado e medido na TV** (build da D-143 e depois o da D-144), fila "Fora do Servidor · No Radar" (16 títulos), quadros por rAF + bloqueios de JS em janelas de 2,5 s.
**Com a D-143 (`releaseFar`):** o app não caiu mais (sempre 3 views montadas), mas a ~440 ms de cada troca vinham bloqueios de 0,5–2,2 s (27–47 quadros em 2,5 s). Profiler: JS ~150 ms; o resto era nativo. Tracing: rasterização ~9 s de trabalho nos 2 threads em 3,5 s, decodificação do fundo ampliada em software 1280→1920 em alta qualidade (até 670 ms cada) e memória de GPU em ~250 MB.
**Causa (isolada por CSS injetado no console da TV):** a opacidade do texto dos vizinhos (`.dview__info/__credits/__sections`) mudava 0.8 ↔ 1 a cada troca. A transição criava uma camada para o bloco e a desfazia no fim → a TV redesenhava o cartão inteiro (fundo ampliado + gradientes). Só esse ajuste já resolve; esconder a Home por baixo ajudou pouco a mais e **não foi necessário** (sem mudança visual). O fade do fundo ao carregar custa pouco e ficou.
**Arquivos alterados:** `css/components.css` (vizinhos e ativo com o conteúdo em opacity 1; o vizinho segue atenuado pelo `.xcard` a 0.9); `.ai/04` (linha dos vizinhos no Peek, substitui o 0.8 da D-91); `.ai/01` §5.2 (aviso sobre transição de opacidade em bloco grande).
**Medido na TV com o build final (sem injeção):** troca → p95 20–63 ms, pior quadro 72–313 ms (1 de 12 trocas com 533 ms), 109–166 quadros em 2,5 s (antes p95 270–950 ms); expandir → p95 29–40 ms, pior ≤ 148 ms; recolher → p95 31–67 ms (bloqueio de ~250 ms só depois da animação); abrir → p95 157 ms. 3 views montadas após 12 trocas. Camadas com o Peek aberto: 91 (~206 MB de área, igual à D-143).
**Testado no navegador:** vizinhos com texto opaco e cartão a 0.9; expandir (foco em Reproduzir), recolher e fechar; console sem erros.
**Limitações:** abrir o Peek ainda tem bloqueios de 100–260 ms (1ª carga da view); a Home segue desenhada por baixo (opção guardada se a memória voltar a pesar).
**Decisões:** D-144.
**Próximos passos:** teste do dono na TV (troca de card e expandir); depois 8E.

### [2026-12-05] Peek na TV: camadas e memória (D-143)
**Relato do dono (build da D-142):** expandir ficou fluido mas ainda um pouco travado; a troca de card continua engasgando, às vezes vários segundos.
**Medido na TV (`LayerTree` do DevTools — script de camadas em scratchpad):** com o Peek aberto, **123 camadas compostas (~250 MB)**; só a Home já tem ~134 MB. Cada cartão do Peek criava ~10 camadas grandes (view 1920×1120, rolagem, seções, info, faixas das filas, todo `.focusable` por causa do `translate3d(0,0,0)`). Depois de achatar: 90 camadas (~199 MB), cartões = 1 camada cada, e o deslize em si ficou limpo (p95 37–140 ms). Mas, visitando títulos em sequência, ~450 ms após a troca vinha um bloqueio de até 2,9 s e **o app caiu** (depuração com ECONNRESET; a TV saiu da rede) — as views visitadas nunca eram desmontadas e cada uma guardava DOM + arte decodificada (~8 MB).
**Arquivos alterados:** `css/components.css` (no Peek não expandido, `.dview__content`, `.row__track` e `.focusable` dentro do cartão ficam sem transform/will-change; `.xcard > .dview`, `.dview__info/__sections/__credits` com translate 2D); `js/components/peekModal.js` (`releaseFar`: desmonta views além de ±1 e solta as imagens depois do deslize).
**Testado no navegador:** geometria do Peek/expandido igual; foco nos botões com escala ao expandir; janela de views montadas sempre ≤ 3 ao andar 4 para a direita e voltar; console sem erros; varredura limpa.
**Não medido na TV:** a versão com `releaseFar` (a TV caiu antes). Próximo suspeito do "expandir um pouco travado": a Home inteira continua desenhada por baixo do Peek (~134 MB de camadas, sob o escurecimento) — opção: com o Peek parado, esconder a tela de baixo e usar um fundo opaco no lugar do escurecimento (muda o visual da faixa de 40px e dos vãos laterais; pedir OK ao dono).
**Decisões:** D-143.

### [2026-12-05] Peek na TV: animação lenta e troca de card travando (D-142)
**Relato do dono:** com a janela da D-141 o recorte apareceu certo, mas a animação ficou lenta e, ao passar para o card do lado, travava e cortava a animação.
**Medido na TV (console remoto + `Profiler` do DevTools):** (1) **canto arredondado** do `.xcard` (overflow + radius com filhos compostos) = ~1 s de bloqueio por expandir/recolher; sem o canto ~150 ms; (2) `width/height` animados; (3) títulos do **Radar com fundo TMDB `original` 3840×2160** — decodificar travava segundos; (4) o Peek montava os Detalhes de **todos** os títulos da fila (16) e, a cada troca, desenhava todas as seções do card (até ~30 imagens) ~440 ms depois. JS em si ~200 ms por troca; o resto é trabalho nativo (estilo/pintura/decodificação).
**Arquivos alterados:** `css/components.css` (`.xcard` só transform: expandido = escala 1920/1652 × 1120/1080 com a view em contra-escala, `.is-settled` assenta no tamanho real sem transição; canto some em `.peek.is-animating`; `.xcard.is-far` invisível; `.dview.is-deferred` mostra só a 1ª seção); `js/components/peekModal.js` (zoom do card de origem por transform; `snap`/`settleTimer`; views montadas só para atual ±1 — `ensureView`; seções e fundos dos vizinhos só depois do deslize — `LOAD_DELAY_MS` 440); `js/components/detailsView.js` (`deferRows`: no Peek só a 1ª seção entra na página e só ela carrega imagens; `activateRows()` libera tudo ao fim da expansão); `js/services/radar.js` (`pickSize` nunca `original`, máx. `w1280`); `.ai/01` §5.2.
**Medido depois (TV):** expandir/recolher med 17–24 ms, pior quadro ~160 ms (antes: bloqueios de 0,5–2 s); deslize em si limpo (bloqueio inicial ≤120 ms); abrir med ~170 ms. **Ainda pesado:** depois de cada troca a TV faz ~1–2,5 s de trabalho nativo em blocos (a partir de ~440 ms: montar vizinho, 1ª seção e imagens) — se o dono apertar de novo nesse intervalo, a próxima animação pode engasgar. Sem o fundo o custo continua (~0,75–1,9 s), então não é só a arte; próximo suspeito: pintura do card vizinho que entra + logos/pôsteres da 1ª seção. A depuração remota deixou a TV instável (desconectou 3×) — medições longas com ela ligada não são confiáveis.
**Testado no navegador (mock, transições zeradas):** geometria do Peek/expandido/assentado/recolhido idêntica (conteúdo parado em 0,0); seções e imagens adiadas; navegação; console sem erros; varredura limpa.
**Decisões:** D-142.
**Próximos passos:** dono avaliar no uso real; se a troca ainda engasgar, investigar a pintura do card que entra (ex.: vizinhos com fundo em resolução menor, sem 1ª seção nos vizinhos, adiar mais) com `Profiler`/rAF sem uso prolongado da depuração.

### [2026-12-05] Correção: Peek aparecia na tela inteira na TV (sem recorte)
**Antes:** dono aprovou a Busca nova e os skeletons. Mandou foto do bug antigo do Peek (registrado em 30/11): na TV, ao abrir um título, a arte ocupava a tela inteira com o conteúdo na posição do cartão; no PC o cartão aparece recortado com os vizinhos.
**Causa:** o cartão era um `clip-path: inset(... round 24px)` animado sobre a view de 1920×1120; a TV calcula o estilo certo mas não desenha o recorte nesse elemento grande e composto.
**Arquivos alterados:** `css/components.css` (`.xcard` vira janela `overflow:hidden` + `border-radius` 1652×1080 posicionada por transform em (134, 40); `.xcard > .dview` compensa com translate (-134, -40); expandido = 1920×1120 em (0, 0); keyframes do "tranco" ajustados); `js/components/peekModal.js` (`setWindow` no lugar de `setClip`/`insetFor`: abrir/fechar a partir do card de origem com transform + width/height + raio 12px); `js/components/detailsView.js` e `js/screens/designSystem.js` (textos); `.ai/01` §5.1/§5.2, `.ai/02` (tamanho do Peek).
**Testado no navegador (mock, transições zeradas porque o painel do navegador estava em segundo plano):** Peek com a janela em 134,40 1652×1080 e a view parada em 0,0; vizinho a x 1868; expandir → 1920×1120, raio 0, foco no botão; BACK → volta ao Peek; fechar, reabrir, → troca de título com a mesma geometria; console sem erros; varredura limpa. Build instalado e aberto na TV. **Não visto:** o desenho na TV (captura de tela da TV não é suportada) e a fluidez da animação lá.
**Decisões:** D-141.
**Próximos passos:** dono conferir na TV o Peek (cartão recortado com vizinhos, cantos arredondados), a expansão até a tela cheia e o fechar de volta ao card; se a animação ficar pesada, medir pelo console remoto.

### [2026-12-05] 8D — teste do dono na TV + Busca redesenhada + skeletons
**Teste do dono na TV (build da 8D):** Explorar, Me surpreenda, filtros/histórico e logo oficial funcionaram. Pedidos: (1) a logo não deve mostrar o nome antes de carregar — skeleton no lugar, nome só se a imagem falhar; (2) Busca quebrada: o card focado tinha a borda esquerda "comida" pela coluna e o foco era fraco — "deixar bem melhor, criativa, direta, estilosa"; (3) skeletons onde fizer sentido, registrando onde.
**Arquivos alterados:** `css/tokens.css` (`--skeleton-bg` nos dois temas, `--dur-skeleton`); `css/components.css` (`.skeleton`, `--title/--line/--poster`, `.skeleton-row`, `.title-logo-skeleton`, keyframes `skeleton-pulse`); `css/screens.css` (bloco da Busca reescrito: `.search__*`, `.chip`, `.search-hit*`; `.home-skel-*`, `.browse__grid .skeleton--poster`, `.releases__skel-*`, `.person__skel-*`, `.ds-skeleton`); `js/components/ui.js` (`titleLogo` com skeleton + timeout de 6 s); `js/screens/search.js` (reescrita); `js/screens/home.js`, `browse.js`, `releases.js`, `person.js` (skeletons; Home e Pessoa trocam o skeleton por mensagem em caso de erro); `js/screens/designSystem.js` (filtros com contagem, chips, Melhor resultado, skeletons; tokens `--skeleton-bg` e `--dur-skeleton`; zonas `disc-hit`, `disc-skeleton`); `.ai/02` §9.17/§9.18, `.ai/04` §14.
**Busca nova:** teclado à esquerda com Buscas recentes embaixo (o título "Buscar" saiu — a pílula do menu já diz onde se está). Coluna da direita que rola com o foco: estado inicial com "Talvez você goste" + gêneros do servidor; "Buscando" com skeleton; resultados com título grande do termo, contagem servidor/Radar, filtros com contagem, **Melhor resultado** (card largo com arte e logo, dicas ▶/OK quando focado) e filas No servidor / No Radar; vazio com ícone e dica.
**Skeletons (onde):** Home (Hero + 1 fila), Explorar (1ª página), Busca (sugestões e "Buscando"), Novos Lançamentos, Pessoa (bio + fila), logo oficial (Hero/Peek/Detalhes/Busca).
**Testado no navegador (mock):** foco do 1º pôster e do Melhor resultado inteiros dentro da coluna (medido no DOM: anel em x 901, coluna começa em 840); filtros (Filmes → 4 capas + destaque); ← volta ao teclado; histórico salvo ao abrir um resultado e mostrado com o campo vazio; ↓ nas buscas recentes não pula mais para a direita; skeleton aparece e some em Home, Explorar, Lançamentos, Pessoa e "Buscando" (respostas atrasadas de propósito); Design System nos dois temas; console sem erros; varredura de sintaxe limpa. *Não deu para conferir por imagem:* o painel do navegador parou de desenhar quadros no meio do teste — o visual final fica para a TV.
**Decisões:** D-138 a D-140.
**Build:** instalado e aberto na UN50NU7100 (`TVPianco.wgt`, versão 0.3.0).
**Próximos passos:** dono testar na TV a Busca nova (foco, Melhor resultado, filtros, recentes, gêneros), a logo com skeleton e os skeletons; depois 8E.

### [2026-12-05] Build da 8D enviado à TV
`node tools/build-tv.js` → `tizen package -s MyTVv` → `TVPianco.wgt` instalado e aberto na UN50NU7100 (foi preciso `sdb connect 192.168.1.11:26101` com a TV ligada). Conferido pelo console remoto: os 3 títulos do servidor ("O Problema dos 3 Corpos", "O Rei do Show", "O Rei Leão") têm `ImageTags.Logo` — a logo oficial deve aparecer no Hero/Detalhes. Teste do dono pendente.

### [2026-12-05] Fase 8D — Descoberta e acabamento (implementada; teste na TV pendente)
**Antes:** dono validou 8B + 8C na TV (troca de qualidade mantém a posição num vídeo de 4 min; em vídeos < 1 min o salto de volta pode ficar estranho — aceito).
**Arquivos criados:** `js/screens/browse.js` (`App.BrowseScreen`, rota `browse`; `<script>` depois de `person.js`, `R.register('browse')` em `js/app.js`).
**Arquivos alterados:** `js/services/jellyfin.js` (`browse`, `getGenres`, `surprise`; logo do episódio via `ParentLogoItemId`); `js/services/api.js` (fachada `browse/getGenres/surprise/getLogoUrl`, `hasFeature('browse')`, `MockBrowse`, `Genre` em proporção larga); `js/screens/home.js` (fila **Explorar**); `js/screens/search.js` (filtros, Buscas recentes, foco preservado ao redesenhar); `js/components/ui.js` (`titleLogo`); `js/components/hero.js` e `js/components/detailsView.js` (logo oficial); `js/core/icons.js` (`shuffle`, `history`); `css/tokens.css` (`--title-logo-w/-h`); `css/components.css` (`.title-logo`); `css/screens.css` (`.browse*`, `.search__filters/__section/__history-list/__clear`, `.ds-logo-demo`); `js/screens/designSystem.js` (seção "Descoberta (8D)", zonas `disc-*`); `.ai/02` §9.17, `.ai/03` (árvore, scripts, §10.5f), `.ai/04` §14.
**Testado no navegador:** *Jellyfin real* (antes de a sessão do navegador ser perdida) — fila Explorar na biblioteca Filmes com imagens de gênero; Explorar: contagem, Ordem (salva em `app.browse.sort`), Gênero (Drama), Mostrar · Não vistos, OK → Peek e volta à grade, Me surpreenda → Detalhes, BACK volta ao Explorar. *Mock* — Busca: filtros (↑ da 1ª fila, Filmes/Séries/Animes, mensagem "Nada em "Séries"…"), histórico salvo ao abrir um resultado, aparece com o campo vazio, OK refaz a busca e o foco fica no teclado; Design System nos dois temas; console sem erros; varredura de sintaxe limpa.
**Corrigido de passagem (Busca, antigo):** cada atualização dos resultados tirava o foco da tela (`setZones(..., {focus:false})`) — agora mantém onde estava (só com a Busca na frente; com Detalhes por cima, redesenha ao voltar). A Busca também não desenhava nada na 1ª abertura com o campo vazio.
**Não testado:** logo oficial com dados reais (o navegador perdeu o login do Jellyfin no meio da sessão e o Quick Connect não foi aprovado; no mock não há logos → texto, como esperado). Nada da 8D na TV ainda.
**Decisões:** D-133 a D-137.
**Próximos passos:** teste do dono na TV (Explorar, Me surpreenda, filtros/histórico da Busca, logos no Hero/Detalhes); depois 8E.

### [2026-12-05] Correção: trocar a qualidade voltava o vídeo ao início (TV)
**Relato do dono:** ao mudar a qualidade no Player, o vídeo recomeçava do início.
**Causa provável:** `seekTo` no estado READY ignorado pelo AVPlay no HLS recém-transcodificado. Com os vídeos curtos do servidor de testes (17–21s) o pulo pegou; reproduzido forçando o AVPlay a ignorar o 1º pulo.
**Arquivo alterado:** `js/components/playerEngine.js` (AVPlay: confere a posição 1,5s após o `play()` e pula de novo se preciso) — D-132.
**Testado na TV (console remoto):** com o 1º `seekTo` ignorado de propósito, o vídeo partiu de 0:00 e foi levado a 0:07 (posição de antes da troca) em ~1,5s. Build instalado e app reaberto. Falta o dono confirmar num filme longo.

### [2026-12-05] 8B + 8C testadas pelo dono na TV + qualidade no Player e início automático
**Resultado do dono:** funções da 8B e 8C funcionando na TV. Pedidos: (1) o Player não começou sozinho uma vez ao clicar Reproduzir na tela do filme/série — depois funcionou; (2) poder mudar a qualidade dentro do Player.
**Investigação na TV** (console remoto, `tools/tv-console.js`, AVPlay instrumentado): Player direto, Detalhes › Reproduzir e retomada do meio → `open → prepareAsync → onReady → play → PLAYING` nas 4 vezes; não reproduzido.
**Arquivos alterados:** `js/screens/player.js` (coluna Qualidade, `selectQuality`, `ready` bloqueando OK/Play no carregamento), `js/components/playerEngine.js` (AVPlay: segundo `play()` se não engatou), `js/services/playerPrefs.js` (`set`), `css/screens.css` (painel 1180/3 col; com versões 1560/4 col), `js/screens/designSystem.js` (amostra do painel), `.ai/02` §9.16, `.ai/03` §10.5e, `.ai/04` §13.
**Testado (navegador, Jellyfin real):** OK apertado 150ms depois de abrir o Player não impede o início; painel com Áudio · Legendas · Qualidade; escolher "20 Mbps" grava `app.player.maxBitrate` e avisa (PC toca o original); restaurado para Automática. Varredura de sintaxe limpa.
**Falta:** ver na TV a troca de qualidade recarregando (build enviado nesta etapa).
**Decisões:** D-130, D-131.

### [2026-12-05] Build 8B + 8C enviado à TV
`node tools/build-tv.js` → `tizen package -t wgt -s MyTVv -- build	v` → renomeado `TVPianco.wgt` → instalado e aberto na UN50NU7100 (sdb já conectado em 192.168.1.11:26101; `tizen`/`sdb` ficam em `C:	izen-studio	ools` e `tools\idein`, fora do PATH desta sessão). Roteiro de teste da 8B + 8C passado ao dono; resultado pendente.

### [2026-12-05] Fase 8C — Player avançado (implementada; teste na TV na próxima rodada)
**Arquivos criados:** `js/services/playerPrefs.js` (`App.PlayerPrefs`; `<script>` logo após `jellyfin.js` no `index.html`).
**Arquivos alterados:** `index.html`; `js/services/jellyfin.js` (`getStreamUrl(item, opts)`, `getSubtitleUrl`, `getPlaybackInfo`, `getSegments`, `getTrickplay`, `getChapterImageUrl`, relatório com sessão/faixas); `js/services/api.js` (fachada 8C, `describeStream`, `isTextSubtitle`, idiomas/canais; mock com capítulos, PlaybackInfo e segmentos sintéticos); `js/components/playerEngine.js` (`setTextTrack` no HTML5); `js/screens/player.js` (painel com faixas reais e coluna Versão, recarga na mesma posição, capítulos, Cenas, prévia, pular segmentos); `js/screens/settings.js` (Qualidade máxima, Abertura e resumo, Créditos e prévia); `js/core/icons.js` (`scenes`, `sliders`); `css/screens.css` (bloco 8C + amostras do DS); `js/screens/designSystem.js` (seção "Player avançado (8C)", zonas `adv-*`); `.ai/02` §9.16, `.ai/03` (árvore, scripts, §10.5e), `.ai/04` (Ajustes, §13).
**Testado no navegador:** *mock* (episódio de 52 min, vídeo de teste de 5 min) — 5 marcas de capítulo e nome do capítulo; Cenas (6 cartões, rolagem, OK pula para "Reviravolta", BACK devolve o foco); painel com "Português · Padrão", Desativadas/Português, sem coluna Versão; "Pular abertura" aparece e OK pula com os controles ocultos; créditos → "Próximo episódio"; "Pular sozinho" nos créditos abre o "A seguir"; prévia Trickplay com uma grade sintética 10×10 (recorte certo, 36ª miniatura em 1:50, some após 1,5s). Ajustes: ←/→/OK ciclam os 3 itens e salvam em `app.player.*`. *Jellyfin real* ("O Rei do Show"): `PlaybackInfo` 200, `MediaSegments` 200, sessão `Playing/Progress/Stopped` 204, vídeo toca, painel com a faixa real ("Track1 · AAC Estéreo"), sem Cenas/marcas (o servidor não tem capítulos). Design System nos dois temas, navegação por setas. Console sem erros novos; varredura de sintaxe limpa.
**Corrigido de passagem:** o Design System pedia ao Jellyfin os episódios da série do mock (`sr-001` → 400 não tratado no console); agora a amostra vem direto do `App.MockProvider`. No PC, escolher legenda de imagem mostrava dois toasts seguidos (o aviso sumia) → um só.
**Não testado / limitações:** nada disso na TV ainda (AVPlay: recarga do HLS com outra faixa/versão, legenda queimada, teto de bitrate); o servidor de testes não tem trickplay, capítulos com imagem, segmentos nem várias versões — esses caminhos só foram vistos com dados sintéticos. No PC a troca de áudio e legendas de imagem não muda o que toca (D-125). Segmentos exigem um plugin/detector no Jellyfin (ex.: Intro Skipper ou o detector nativo) para existirem.
**Decisões:** D-123 a D-129. Playlist de teste "Teste Pianco" apagada (OK do dono).
**Próximos passos:** build para a TV quando o dono pedir e testar 8B + 8C juntos (trocar áudio/legenda num arquivo com várias faixas; Qualidade máxima baixa; se possível gerar trickplay e segmentos no Jellyfin — tarefas agendadas do painel, com o trickplay ligado na biblioteca); depois 8D.

### [2026-12-05] 8B — teste com o Jellyfin real (perfil Valeria, via Quick Connect)
**Testado (navegador embutido, "pianco" 12.4):** Curtir pelo botão (toast, `.is-selected`) e pela API — `POST/DELETE /UserItems/{id}/Rating` gravam e removem `Likes`; modal de playlist sem playlists ("crie a primeira") → "Nova playlist…" pelo teclado virtual criou "Teste Pianco" já com o filme (corpo JSON aceito, sem recuo); OK remove/adiciona com status e ✓; tela Listas (sem Hero, item ativo "Listas" no menu) com "Curtidos" e a playlist; voltar dos Detalhes depois de remover recarrega a tela (`listsDirty`) e a fila vazia some; sinopse longa ("O Rei do Show") → ↑ foca, OK abre o TextModal, BACK fecha; menu com janela reduzida a 300px rola centralizando o foco e volta a 0 no topo. NextUp, índice de coleções, `Filters=Likes`, playlists e seções de Início/Séries/biblioteca sem nenhuma resposta de erro (fetch monitorado).
**Corrigido:** título da 1ª fila branco sem Hero (Minha Lista/Listas — bug antigo; agora só sobre o Hero, `css/screens.css`); anel da sinopse cortado pelo `overflow:hidden` do clamp → destaque por `box-shadow` (`css/components.css`).
**Sem dados no servidor para ver na tela:** Próximos Episódios (o perfil não tem séries em andamento) e Coleções (não há biblioteca de coleções) — as chamadas respondem vazio sem erro.
**Ficou no servidor:** a playlist vazia "Teste Pianco" (criada no teste) — **apagada em 05/12 com o OK do dono** (`DELETE /Items/{id}` → 204).
**Limitação vista:** com mais de 10 itens, os itens da borda do menu ficam cortados secos (sem esmaecer).
**Próximos passos:** build para a TV e teste do dono (incluir uma série em andamento e, se quiser, uma coleção no Jellyfin para ver as filas).

### [2026-12-05] Fase 8B — Organização e interação sincronizada (implementada; teste com dados reais pendente)
**Arquivos criados:** `js/components/choiceModal.js` (App.ChoiceModal — `<script>` em `index.html` depois de `textModal.js`).
**Arquivos alterados:**
- `js/services/jellyfin.js` — `setLike`, `getNextUp`, `getPlaylists`, `getPlaylistItems`, `createPlaylist`, `addToPlaylist`, `removeFromPlaylist`, `getPlaylistsFor`, `getListSections`, `getCollectionItems`, `getCollectionsFor` (+ índice de coleções); `boxsets` em `VIDEO_COLLECTIONS`/`LIBRARY_TYPES`; seções de biblioteca de coleções; "Próximos Episódios" no Início/Séries/bibliotecas de séries; sem Hero em biblioteca de coleções.
- `js/services/api.js` — fachada (`hasFeature`, métodos acima, `getHomeSections(…,'lists')`), tipos "Coleção"/"Playlist" em `getTypeLabel`; MockProvider com playlists/curtidas em memória.
- `js/components/detailsView.js` — botões Curtir e Playlist, modal de playlists (+ "Nova playlist…" pelo teclado), sinopse focável → TextModal, coleção (fila "Nesta coleção", Reproduzir = 1º não visto) e "Parte da coleção · X".
- `js/screens/home.js` — `filter:'lists'` (sem Hero, texto vazio próprio, recarrega com `State.listsDirty`).
- `js/components/sidebar.js` — item **Listas**, ícone de coleções, janela de itens com rolagem.
- `js/core/icons.js` — `thumbUp`, `playlist`, `collection`. `css/tokens.css` — `--choice-w`, `--sidebar-items-max`. `css/components.css` — `.choicemodal*`, `.choice-item`, `.dview__overview.focusable`, `.sidebar__items(-viewport)`. `css/screens.css` — `.ds-choice`, `.ds-org`.
- `js/screens/designSystem.js` — seção "Organização · playlists, curtir e sinopse (8B)" (modal estático + demo viva com OK, botões das ações, sinopse focável) e menu de exemplo com Coleções/Listas.
- Docs: `.ai/02` (§9.15), `.ai/03` (árvore, scripts, §10.5d), `.ai/04` (§12).

**O que funciona (testado no navegador embutido):** Design System — seção 8B renderiza; OK abre o `App.ChoiceModal` de verdade, ↓ rola a lista dentro da janela de 520px (corrigido: `.scroller` deixava a lista absoluta e larga), OK alterna o ✓ com status, BACK fecha e devolve o foco. Parser ES2017 (35 arquivos) e greps de sintaxe/CSS proibidos limpos.
**Não testado (precisa de um perfil logado — o código de Quick Connect não foi aprovado nesta sessão):** todas as chamadas ao Jellyfin real (NextUp, Rating, Playlists, BoxSets e o índice de coleções), a tela Listas, o menu com rolagem com as bibliotecas reais, a sinopse focável em Detalhes. TV: nada desta etapa.
**Decisões:** D-116 a D-122.
**Próximos passos:**
1. Entrar num perfil no navegador embutido (Quick Connect) e testar contra o "pianco": curtir/descurtir, criar playlist pelo modal, adicionar/remover, tela Listas, Próximos Episódios, biblioteca Coleções (se o servidor tiver) e "Parte da coleção"; ajustar o que o servidor 12.4 responder diferente (ex.: corpo de `POST /Playlists`, `Filters=Likes`).
2. Conferir o menu com rolagem e a sinopse no tema escuro; console sem erros.
3. Build (`node tools/build-tv.js`) e teste do dono na TV.

### [2026-12-05] 8A validada pelo dono na TV
Dono confirmou na TV: Quick Connect com dois usuários, troca entre perfis e saída/volta do app mantêm os perfis (correção D-114 ok); teclado grande aprovado. 8A concluída.

### [2026-12-05] 8A — correções do teste do dono na TV (perfil sumindo, teclado)
**Relato do dono:** Quick Connect funcionou; um 2º usuário entrava mas sumia da lista depois de trocar de perfil; teclado da senha pequeno e sem "dar a volta" nas bordas.
**Arquivos alterados:** `js/services/jellyfin.js` (DeviceId por sessão, token revogado não apaga o perfil — D-114), `js/components/keyboard.js` (opções `wrap` e `size:'lg'`; modal usa as duas), `js/components/loginModal.js` (teclado grande + `.is-typing`), `css/tokens.css` (`--login-w-kb`, `--kb-lg-key-w/h`), `css/components.css` (`.kb--lg`, `.kbmodal__panel` 1200, `.loginmodal.is-typing`), `js/screens/designSystem.js` (texto do teclado), docs `.ai/02`, `.ai/03`, `.ai/04`.
**Testado no navegador (Jellyfin real):** ← em "a" vai a "j", → em "j" volta a "a", ← em "k" vai a "t"; ⇧ ↔ Continuar na linha de ações; teclado com 1100px numa linha só, painel 1200. Sessão com token revogado (simulada): o servidor respondeu 401 no `/Users/Me`, o modal abriu com "A sessão de … expirou" e, ao cancelar, o perfil continuou na lista com cadeado. Parser ES2017 e greps limpos.
**Não testado:** os dois usuários reais pelo Quick Connect com a correção (a causa no Jellyfin é inferida, não reproduzida — precisa de duas contas); visual do teclado grande na TV.

### [2026-12-05] Build da 8A enviado à TV
`node tools/build-tv.js` → `tizen package -s MyTVv` → `TVPianco.wgt` instalado e aberto na UN50NU7100 (inclui a correção de `App.Session` e a 8A). Teste com o controle a cargo do dono.

### [2026-12-05] Fase 8A — Multi-usuário e acesso (Quick Connect, contas ocultas, vários servidores)
**Arquivos criados:** `js/components/loginModal.js` (App.LoginModal — `<script>` em `index.html` depois de `textModal.js`), `.claude/launch.json` (servidor estático `python -m http.server 8080` para o navegador embutido; só dev).
**Arquivos alterados:**
- `js/services/jellyfin.js` — `app.servers` + migração, `listServers/activate/forget`, `connect` com usuário opcional, `versionAtLeast`, `needsLogin`, `addSession`; provider: `mapProfile` (`_hasSession`, `_needsLogin`), `getProfiles` anônimo + contas ocultas salvas, `signIn` com `/Users/Me`, `login`, `authOptions`, `qcStart/qcCheck/qcFinish`, foto por `/UserImage`.
- `js/services/api.js` — fachada `authOptions`, `loginWithPassword`, `quickConnectStart/Check/Finish`; equivalentes no MockProvider (Design System).
- `js/app.js` — `Session.enter`, `Session.addProfile`; boot cria o provider com qualquer servidor salvo (D-111).
- `js/screens/profiles.js`, `js/components/sidebar.js` — "Adicionar perfil" e login pelo modal; nome do servidor e dica sem perfis públicos; "Trocar servidor" no erro.
- `js/screens/server.js` — reescrita: servidores salvos + formulário + esquecer com confirmação; rola por `App.Scroller`.
- `js/screens/settings.js` — valor/descrição com a quantidade de servidores.
- `js/components/ui.js` — cadeado (`.avatar__lock`) em `avatar()` para `_needsLogin`.
- `js/core/icons.js` — `lock`, `phone`, `key`. `css/tokens.css` — `--fs-code`, `--login-w`, `--code-digit-w/h`. `css/components.css` — `.loginmodal*`, `.login-option*`, `.login-code*`, `.avatar__lock`. `css/screens.css` — `.server__section`, `.server-item`, `.profiles__server`, `.ds-login`, `.ds-access-server`.
- `js/screens/designSystem.js` — seção "Acesso · login e servidores (8A)" (modal nas etapas escolha e código, perfil com cadeado, servidor salvo); texto do "Adicionar perfil".
- Docs: `CLAUDE.md` (§2 e §4.5 — sem servidor falso), `.ai/01` (§7.4), `.ai/02` (§4, §5.3, §9.14), `.ai/03` (árvore, scripts, §4 Session, §10.2, §10.5), `.ai/04` (§1, §6.1–6.3, §11 novo).

**O que funciona (navegador embutido em `http://localhost:8080`, contra o Jellyfin real "pianco" 12.4 em `localhost:8096`; console sem erros):**
- Migração: `app.server` antigo → `app.servers` (chave antiga apagada), provider ativo sem sessão.
- Perfis: servidor sem perfis públicos mostra "Servidor pianco · nenhum perfil público…" e só o "+".
- Adicionar perfil → modal (escolha) → **Quick Connect com código real de 6 dígitos do servidor**; `GET /QuickConnect/Enabled` → `POST /Initiate` → `GET /Connect` a cada 3s; ao sair da etapa a consulta para (conferido na rede).
- Usuário e senha: usuário → senha → `AuthenticateByName` 401 → "Usuário ou senha incorretos" e o campo recomeça. BACK: senha → usuário → escolha → fecha sem aviso, foco volta ao "+".
- Vários servidores: conectar `192.168.1.167:8096` sem usuário reaproveitou a entrada (mesmo ServerId, endereço atualizado, sem duplicar); servidor fora do ar salvo → Perfis mostra o erro + "Trocar servidor"; "Esquecer" pede 2º OK, apaga e volta ao "pianco" com toast.
- Design System: seção Acesso nos temas claro e escuro.
- Varredura: 34 arquivos no parser ES2017 (acorn 5.7.4 da extensão Live Server do VS Code, script no scratchpad da sessão) e greps de sintaxe/CSS proibidos — só comentários; nenhum hex solto em components/screens.

**Não testado / limitações:** ver "Questões em aberto › 8A — falta validar com uma conta real". TV real: nada desta etapa (e o `.wgt` instalado ainda tem o bug de `App.Session`).

**Decisões:** D-106 (sem servidor falso) e D-107 a D-113.

**Próximos passos:**
1. Dono: em "Adicionar perfil › Quick Connect", aprovar o código no celular (Jellyfin › Configurações › Quick Connect) e conferir que entra na Home; repetir com "Usuário e senha".
2. Refazer o build (`node tools/build-tv.js`), reinstalar na TV e testar o modal com o controle (teclado virtual, código legível a 3 m).
3. Fase 8B (Next Up, Playlists, Curtir, Coleções, rolagem do menu, sinopse no TextModal).
4. (Opcional) apagar `tools/fake-jellyfin.js`, aposentado pela D-106.

### [2026-12-05] Fase 8 registrada no roadmap + correção de `App.Session`
**Arquivos alterados:** `.ai/HANDOFF.md` (roadmap com 8A–8E), `js/app.js`.
**Correção (regressão da splash):** o bloco `App.Splash` tinha sido colado no meio de `window.App.Session = …`, de modo que `App.Session` virava o objeto da splash (`hide`/`isVisible`) e o objeto real da sessão era descartado → `Session.switchTo` (escolher perfil, trocar pelo menu) e `Session.restore` (abrir por `#hash`) davam `TypeError`. Agora `App.Splash` e `App.Session` são dois IIFEs separados. Conferido em Node (`Session` exporta `getUser,userId,setUser,switchTo,restore`); **ainda não testado no navegador nem na TV**. `build/tv/js/app.js` (e o `TVPianco.wgt` instalado) ainda têm o bug: refazer `node tools/build-tv.js` e reinstalar.
**Próximos passos:** dono aprovar o plano da 8A (enviado no chat) → implementar.

### [2026-12-05] `01-TIZEN-CONSTRAINTS.md` reescrito + splash mais longa
**Arquivos criados:** `.ai/01-TIZEN-CONSTRAINTS.md` (reescrito: o original sumiu). Reconstruído a partir do código, do HANDOFF e das medições na TV, mantendo a numeração citada pelo código/docs (§4 módulos, §5.1 palco, §5.2 exceções de animação, §7 checklist). Conteúdo: JS permitido/proibido com alternativas (helpers de `utils.js`), APIs do Tizen (teclas, AVPlay, YouTube, CORS), padrão IIFE, CSS proibido/permitido, exceções medidas, pacote/instalação, checklist com os comandos de parser ES2017 e grep.
**Arquivos alterados:** `js/app.js` (`App.Splash` `MIN_MS` 900 → **2000**: o servidor responde rápido e a splash só piscava — pedido do dono), `js/screens/designSystem.js` (texto).
**Funciona:** helpers citados no doc existem; greps do §7 limpos no CSS atual. App reconstruído, assinado (MyTVv), instalado e aberto na TV (foi preciso `sdb connect 192.168.1.11:26101` — o servidor sdb tinha parado).
**Pendente:** o dono revisar o novo doc de restrições (é reconstrução, não o texto original) e avaliar os 2 s da splash na TV.

### [2026-11-30] Splash de abertura (estática) + envio para a TV
**Arquivos alterados:** `index.html` (`#splash` com a logo inline, antes do `#screen-root`), `css/tokens.css` (`--z-splash: 80`), `css/components.css` (`.splash`), `js/app.js` (`App.Splash`: `hide()` com mínimo 0,9s e máximo 10s; telas ≠ Perfis tiram a splash ao abrir), `js/screens/profiles.js` (tira a splash quando a lista ou o erro chega), `js/screens/designSystem.js` (descrição na seção Marca).
**Funciona (Chrome headless):** splash visível no 1º paint nos dois temas (fundo `--bg-app` + `--screen-glow`, logo lg empilhada), some de uma vez (sem fade) ao carregar Perfis; sem erros de JS. Instalado e aberto na TV UN50NU7100.
**Decisões:** D-105 — splash em HTML/CSS no próprio `index.html` (o Tizen 4.0 TV não tem splash nativa para web app); sem animação, a pedido do dono; a logo SVG fica duplicada no HTML (precisa aparecer antes de qualquer JS) — se a logo mudar, atualizar `icons.js` **e** `index.html`.
**Próximos passos:** dono avaliar na TV o tempo da splash (ajustar `MIN_MS` em `app.js`).

### [2026-11-30] Rodada TV Piancó — rebrand, paleta verde, bibliotecas dinâmicas, correções
**Arquivos criados:** `js/components/textModal.js` (App.TextModal — D-103; script em `index.html` depois de `keyboard.js`).
**Arquivos alterados:**
- `index.html` — `<title>TV Piancó</title>`, script `textModal.js`.
- `css/tokens.css` — paleta TV Piancó (D-101): `--brand-*`, papéis de marca por tema, `--color-brand-secondary`, `--color-on-color`, `--media-accent*`, `--bg-glass` claro 0.98, `--bg-elevated-clear`, `--shadow-focus-soft`, `--library-w/h`.
- `css/components.css` — redefinição dos papéis de marca nas superfícies de mídia; avatar/✓ com `--color-on-color`; `.card--library`; `.textmodal`; `.logo`; `.sidebar__brand`; `.menu-item__label` com `min-width:0`.
- `css/screens.css` — `.profiles__brand`, `.settings__aside-logo`, biografia sem line-clamp + `.person__bio-more` + sombra leve, `.ds-logo`.
- `js/core/icons.js` — `logo()`, `logoMark()`; ícones `folder`, `camera`, `music`.
- `js/core/utils.js` — `truncateText`, `formatEpisodeTitle`, `seasonLabel`.
- `js/services/api.js` — fachada `getLibraries`, `getLibraryImage`, `getHomeSections/getFeatured/getResume(…, library)`; MockProvider com bibliotecas de demonstração; `getImageSize` trata `CollectionFolder` como 16:9.
- `js/services/jellyfin.js` — `getLibraries` (`/UserViews` → `/Users/{id}/Views`), catálogo por `ParentId`, `resumeRaw(parentId)`, `CLIENT = 'TV Pianco'`.
- `js/components/sidebar.js` — seções dinâmicas (topo + bibliotecas/recuo + rodapé), `loadLibraries`, logo no rodapé; `SECTIONS` virou `getSections()`.
- `js/components/carousel.js` — layout `library`; título de episódio por `formatEpisodeTitle`.
- `js/components/detailsView.js` — temporadas normalizadas (rótulo + órfãos), separadores sem número.
- `js/screens/home.js` — `filter:'library'`, fila "Suas Bibliotecas", ▶❚❚ ignora biblioteca.
- `js/screens/person.js` — prévia cortada em JS, OK abre o TextModal.
- `js/screens/profiles.js`, `js/screens/settings.js` — logo; textos "TV Piancó".
- `js/screens/player.js` — "A seguir" sem "undefined ·".
- `js/screens/designSystem.js` — seção "Marca · Logo", cores novas (marca, mídia), selo/progresso sobre mídia, "Suas Bibliotecas", biografia com modal (OK), menu com biblioteca e logo.
- `tools/build-tv.js` — ícone verde e `<name>TV Piancó</name>` (id do app mantido). `tools/fake-jellyfin.js` — 4 bibliotecas (uma de música, que deve sumir), `ParentId` em `/Items` e no Resume, série "Curtas Soltos" (episódios sem número, "Temporada Desconhecida", episódio sem temporada), pessoa `p-ana` com biografia longa terminando em "...".
- Docs: `CLAUDE.md` (nome e paleta), `02-DESIGN-SYSTEM.md` (§1, §3.1/3.1.1, §3.2–3.4, §8.1, §9.3, §9.13), `04-SCREENS-SPEC.md` (§1, §2.3, §3.6, §3.7 nova, §5, Pessoa), `03-ARCHITECTURE.md` (árvore, scripts, §10.2).

**O que funciona (Chrome headless 1920×1080, só teclado, servidor falso em `:8097` — a 8096 é o Jellyfin real do dono nesta máquina; zero erros de JS nos dois temas):**
- Título "TV Piancó"; logo em Perfis, rodapé do menu, Sobre e DS, invertendo entre claro/escuro.
- Menu: Buscar | Início | **Filmes | Séries | Animes** (vindas de `/UserViews`; "Músicas" filtrada) | Lançamentos | … ; OK em "Séries" → pílula "Séries" e Home só com "Curtas Soltos" (todas as consultas com `ParentId=lib-series`).
- Home "Início": fila "Suas Bibliotecas" logo após Continuar Assistindo; foco com anel verde.
- Detalhes de "Curtas Soltos": chip **"Episódios"**, cards **"Ep1", "Ep2", "Ep3", "Extra perdido"** (antes: "undefined. Ep1"; o episódio sem temporada sumia). Botão focado sobre mídia = `rgb(208,228,174)` com texto `rgb(16,43,29)` e anel `#D0E4AE` **nos dois temas**.
- Pessoa: prévia termina em "aventuras…" (um só "…", fonte terminava em "..."), dica "OK · Ler biografia completa"; OK abre o modal; ↓ rola até o fim (−272px) com bordas esmaecidas; BACK fecha e o foco volta à biografia. Sombra de foco leve no claro (`rgba(15,18,25,.12) 0 8px 20px`).
- Modo demonstração (`#home` sem servidor): menu com as 4 bibliotecas do mock, catálogo "Animes" filtrado, "Vídeos de Casa" mostra a mensagem de vazio.
- Varredura: 33 arquivos JS no parser ES2017 (sem vírgula final em chamadas) e grep de sintaxe proibida (`?.`, `??`, spread, módulos, `padStart`, `finally`, `flat`, async; Grid, `gap`, `backdrop-filter`, `::placeholder`, `inset:`) — só comentários.

**Limitações / não testado:** Jellyfin **real** (a rota `/UserViews` e as capas de biblioteca foram validadas só no servidor falso; o recuo para `/Users/{id}/Views` existe); TV real (cores do verde no painel, logo pequena a 3 m); muitas bibliotecas no menu sem rolagem; Coleções (boxsets) fora do menu.

**Decisões:** D-100 a D-104.

**Próximos passos:**
1. Dono: **restaurar `.ai/01-TIZEN-CONSTRAINTS.md`** (sumiu da pasta) ou pedir uma reescrita.
2. Testar no Jellyfin real do dono: bibliotecas do menu/Home, capas, catálogo por biblioteca, série com "Temporada Desconhecida".
3. Gerar o .wgt (`node tools/build-tv.js`; renomear "TV Piancó.wgt") e conferir na TV: verdes, logo, foco sobre mídia.
4. Se houver muitas bibliotecas: rolagem no painel do menu ou agrupar em "Bibliotecas ›".

<!--
### [AAAA-MM-DD] Fase N — Título da etapa
**Arquivos criados:** …
**Arquivos alterados:** …
**O que funciona:** …
**Limitações / não funciona ainda:** …
**Decisões:** …
**Próximos passos:** …
-->

### [2026-11-30] Rodada de 30/11 (noite) — sem demonstração; Peek na TV
**Arquivos alterados:** `js/app.js` (`Config.defaultServerUrl`; sem servidor → rota `server`), `js/screens/server.js` (IP preenchido, sem botão de demonstração, `disconnect`), `js/screens/profiles.js` (erro sem demonstração), `js/screens/settings.js` (textos). Testado no Chrome: 1ª abertura → formulário com o IP → conectar → Perfis → Home; reabrir → Perfis; sem erros de JS.
**Observações do dono sobre o Peek (registradas):** na TV a expansão do Peek fica a ~30 fps e ele decidiu mantê-la por enquanto (D-98). **Bug aberto na TV (Peek):** o dono vê, com o Peek aberto na TV, o cartão como se ocupasse a tela inteira (sem os vizinhos e sem recorte), e ao descer só o conteúdo desliza para o lado; no PC o recorte e os vizinhos aparecem certos. **Medido na TV (console remoto):** `clip-path: inset(... round ...)` é aceito (`CSS.supports` = true) e o estilo computado do `.xcard` está correto (`inset(40px 134px 0px round 24px)`, vizinho a x=1742 com opacity 0.9) — a hipótese do `round` foi descartada. Ao expandir, o recorte anima mas atrasado (começa ~90ms, quase termina em ~500ms) e o conteúdo só começa a deslizar quando o recorte já terminou. Captura de tela da TV (`Page.captureScreenshot`) não é suportada, então não dá para ver os pixels pelo PC. **Suspeita:** a TV não desenha o `clip-path` em camada composta (transform/opacity) mesmo com o estilo correto. **D-99 aplicada (ver decisões), aguardando avaliação visual.** Se o bug visual persistir, o plano seguinte é: trocar o recorte por uma janela com `overflow:hidden` + `border-radius` (recorte por layout, que a TV já faz a 60 fps nos cards), mantendo os estados e tempos. Aguardando aprovação do dono.

### [2026-11-30] Fase 7c — app instalado e rodando na TV
**Arquivos criados:** `tools/build-tv.js` (D-95), `tools/tv-console.js` (console remoto da TV, D-96), `.gitignore` (`build/` e o arquivo de segredos).
**Ambiente:** Tizen Studio 6.1 CLI em `C:\tizen-studio`; perfil de certificado ativo **MyTVv** (Public, DUID da TV); TV UN50NU7100 (Tizen 4.0), IP 192.168.1.11:26101, modo desenvolvedor.
**Como instalar:** `node tools/build-tv.js` → `tizen package -t wgt -s <PERFIL ATIVO> -- build\tv` → copiar "Streaming TV.wgt" para um nome SEM espaço → `tizen install -n StreamingTV.wgt -- <pasta> -t UN50NU7100` → `tizen run -p StrmJfTv01.StreamingTV -t UN50NU7100`.
**Causa do `install failed[118012]` (resolvido):** o perfil informado em `-s` não existia (o dono recriou o certificado como "MyTVv"); o Tizen só avisa `Warning: Not found tizen signature file` e gera o .wgt **sem assinatura**, que a TV recusa. **Sempre conferir o perfil ativo (`C:\tizen-studio-data\profile\profiles.xml`, atributo `active`) e ficar atento a esse aviso.** Teorias descartadas: relógio da TV, privilégios do config.xml, required_version, id do pacote, algoritmo SHA-512 e a versão 10.0 da IDE (o pacote da IDE, também SHA-512, instalou normalmente). `install-permit` foi executado, mas não era a causa. O `Testeapp` do dono ficou instalado na TV (pode ser removido).
**Medido NA TV (console remoto, 30/11):** UA "Tizen 4.0", tela 1920×1080 @1, `App.Config.dev=false`, `webapis.avplay` presente (`PlayerEngine.hasAvplay()=true`). App conecta ao Jellyfin do dono (CORS ok), Home com todas as filas, Radar **TMDB ok e AniList ok** (o POST com preflight funciona no Tizen). **AVPlay tocou o HLS do Jellyfin 12 (`ApiKey`): PLAYING, 5s de 20,7s;** sair do player volta o AVPlay a NONE sem travar. Fluidez (rAF): TV parada, rolagem de fila, card editorial que estende (width), menu (clip-path) e Hero descendo (parallax + painel) = **60 fps estáveis (17ms)**. **Exceção: expansão do Peek (clip-path grande + conteúdo) = ~30 fps (mediana 33ms, p95 119ms, máx 172ms).**
**Não testado ainda na TV:** teclas reais do controle e foco visual (só pelo console), teclado virtual, trailer do YouTube (`launchAppControl`), emoji nos avatares, áudio/legendas do AVPlay, ícone definitivo.
**Decisões:** D-95, D-96.
**Próximos passos:** (1) decidir como tratar a expansão do Peek (ver Questões em aberto — clip-path); (2) o dono testar com o controle: navegação, Peek, Player (barra, pausa, busca), teclado virtual, Busca, YouTube; (3) ícone definitivo do app.

### [2026-11-30] Ajustes de 30/11 (5ª rodada) — variante "recolhe para cima" testada e revertida
Voltou ao parallax da 4ª rodada a pedido do dono (D-94).

### [2026-11-30] Ajustes de 30/11 (4ª rodada) — parallax do Hero
**Arquivos alterados:** `js/components/hero.js` (`setParallax`), `js/screens/home.js`, `css/components.css` (transição do `.hero__media`). **Funciona:** ↓ a arte sobe devagar e é cortada pelo painel; ↑ volta a zero; sem erros de JS. **Decisões:** D-94.

### [2026-11-30] Ajustes de 30/11 (3ª rodada) — Hero com a 1ª fila espiando
**Arquivos alterados:** `css/tokens.css` (`--hero-h` 860, `--home-panel` opaco), `css/screens.css` (painel em `::before` com opacity; título da 1ª fila claro sem painel), `js/screens/home.js` (`.has-panel` ao rolar).
**O que funciona:** Hero em foco com "Continuar Assistindo" visível na base sobre a arte; ↓ sobe o painel sem faixa; temas claro/escuro; sem erros de JS. **Decisões:** D-93.

### [2026-11-30] Ajustes de 30/11 (2ª rodada) — Hero em tela cheia, Peek, voltar na posição
**Arquivos alterados:** `css/tokens.css` (`--hero-h` 1080), `js/components/hero.js` (sem `.hero__fade`), `css/components.css` (conteúdo dos vizinhos do Peek a 0.8, sem atraso), `js/core/router.js` (mostra antes de restaurar o foco), `js/screens/details.js` e `js/screens/person.js` (`keepAlive` + `onResume` suprime o menu de novo). Docs: `04-SCREENS-SPEC.md` §10, `02-DESIGN-SYSTEM.md` §9.12.
**O que funciona (servidor real, Chrome headless, sem erros de JS):** Hero cobre a tela com foco; ↓ → Hero compacto + painel; Peek com texto dos vizinhos visível; expansão medida quadro a quadro (conteúdo acompanha a borda); Detalhes → Relacionado → BACK volta com a mesma rolagem (-800px) e o mesmo card focado; 2º BACK volta ao Peek.
**Decisões:** D-89 a D-92.
**Próximos passos:** retorno visual do dono; 7c quando liberada.

### [2026-11-30] Ajustes de 30/11 — Home Apple TV, Detalhes completos, Pessoa, Busca + teclado virtual
**Arquivos criados:**
- `js/components/keyboard.js` — App.Keyboard (embutido e modal), D-86.
- `js/screens/person.js` — App.PersonScreen (rota `person`), D-88.
- `js/screens/search.js` — App.SearchScreen (rota `search`, substitui o placeholder), D-86.

**Arquivos alterados:**
- `index.html` — scripts keyboard.js, person.js, search.js. `js/app.js` — rotas `person` e `search`.
- `js/components/hero.js` — sem [‹]; ← volta o destaque; `setCompact()` (D-79/D-80). `js/screens/home.js` — painel/rolagem compacta; Continuar Assistindo → Player (D-87).
- `js/components/carousel.js` — tamanhos novos; layout `extra`; legenda sem separadores soltos.
- `js/components/detailsView.js` — Relacionados, Trailers, Conteúdo bônus, Informações de mídia (por episódio), elenco → pessoa, `onOpenRoute`; idioma "não informado". `js/components/peekModal.js` / `js/screens/details.js` — `onOpenRoute`.
- `js/screens/player.js` — botão ⓘ e quadro de informações (D-85); extras de demonstração não relatam progresso. `js/components/playerEngine.js` — `getStats()`.
- `js/screens/server.js` — campos pelo teclado virtual (inputs só leitura).
- `js/services/api.js` — fachada: `getExtras`, `getPerson`, `getPersonItems`, `getMediaInfo`; pessoa com `ImageTags`; mock com extras/pessoas.
- `js/services/jellyfin.js` — `getExtras`, `getPerson(Items)`, Relacionados com TMDB, busca com Radar, episódios com `MediaSources`.
- `js/services/radar.js` — `search`, `getPerson`, `getPersonCredits`, `getRelatedFor`, trailers do TMDB; avisos no console quando uma fonte falha.
- `js/core/utils.js` — `openYouTube`. `js/screens/designSystem.js` — extras, informações de mídia, pessoa, quadro do Player, teclado, textos com tamanhos novos.
- `css/tokens.css` (tamanhos, `--home-panel`, `--extra-*`, `--hero-media-h` 1080), `css/components.css` (editorial estendido, extra, mediainfo, `--dview-shift`, teclado, selo de perfil, vizinhos do Peek, legenda do elenco), `css/screens.css` (painel da Home, pessoa, busca, quadro do Player, DS).
- Docs: `04-SCREENS-SPEC.md` (Hero, Player, §10 nova), `02-DESIGN-SYSTEM.md` (§9.12), `03-ARCHITECTURE.md` (árvore, scripts, §10.5c, Radar), `01-TIZEN-CONSTRAINTS.md` (exceção de width, YouTube).

**O que funciona (Chrome headless contra o Jellyfin real do dono + modo demonstração; nenhum erro de JS):**
- Home: Hero → ← troca o destaque (menu não abre); ↓ sobe o painel com o Hero compacto; editorial estende ao focar; Continuar Assistindo toca direto (retomou em 1:59 o episódio do servidor).
- Peek com vizinhos visíveis; ↓ expande e o conteúdo desliza até a safe area; seções Relacionados (Similar + TMDB), Trailers (2 do YouTube do Jellyfin), Elenco, Informações, Informações de mídia (mkv, H264 High L3.2, 1280×720, AAC LC 2ch 192 kbps…).
- Elenco → página do Hugh Jackman (biografia, nascimento, Sydney; "No servidor" + "Outros trabalhos · No Radar"); BACK volta ao Peek.
- Player: quadro ⓘ (HTML5, reprodução direta, 1280×956, 0 de 265 quadros perdidos, buffer, mídia original); BACK fecha o quadro.
- Busca: "rei" → No servidor (2) + No Radar (20); → e ← entre teclado e resultados; OK nas teclas digita. Formulário do servidor conectando pelo teclado virtual (modal com senha mascarada).
- Demonstração: Trailers e Conteúdo bônus do mock tocam no Player e voltam ao Peek. Design System nos dois temas com os componentes novos. Parse ES2017: 33 arquivos; varredura limpa.

**Limitações:** abrir o YouTube na TV (`launchAppControl`) e o teclado no Tizen só testáveis na 7c. Sinopses do AniList em inglês. A Busca não tem filtros (filme/série/anime).

**Decisões:** D-79 a D-88.

**Próximos passos:**
1. Dono testar e dar retorno visual desta rodada.
2. Decidir o trailer automático no Hero (só com trailers locais — D-84).
3. 7c — pacote e TV (`config.xml` com `application.launch` além dos já listados).

### [2026-11-30] Fase 7b — Radar TMDB/AniList (+ validação da 7a no Jellyfin real)
**Arquivos criados:**
- `js/services/radar.js` — App.Radar: TMDB + AniList, índice da biblioteca, fila do Radar, calendário, detalhes, relacionados, Minha Lista local, imagens externas (D-72 a D-76).
- `js/secrets.js` — criado vazio para o dono colar a chave do TMDB (o dono preencheu; **não ler**).
- `js/secrets.example.js` — modelo vazio.

**Arquivos alterados:**
- `index.html` — scripts `js/secrets.js` e `js/services/radar.js` (depois de `api.js`, antes de `jellyfin.js`).
- `js/services/api.js` — fachada encaminha Ids do Radar (D-73); imagens com `_ext` e pessoas com `_img`.
- `js/services/jellyfin.js` — índice da biblioteca; fila `radar` na Home (e em Minha Lista); calendário do Radar em `getReleases` (sem repetir o que o servidor já tem; ordenado por dia/horário); stream com `ApiKey` (D-77).
- `js/screens/releases.js` — mensagem de lista vazia (D-78).
- `js/components/detailsView.js` — não desenha chip vazio (D-78).
- `js/screens/settings.js` — "Sobre" mostra o estado do Radar (TMDB/AniList).
- `css/components.css` — `.hero__media::after` funde a base da arte do Hero (corte duro visto com artes reais).
- `tools/fake-jellyfin.js` — TMDB e AniList falsos (`/tmdb/3/...`, `/tmdb-img/`, `POST /anilist`); `m2` com `ProviderIds.Tmdb` para testar a exclusão.
- Docs: `CLAUDE.md` (regra do `secrets.js`), `03-ARCHITECTURE.md` (árvore, ordem de scripts atualizada, §10.5 e §10.6), `04-SCREENS-SPEC.md` (§3.5, §5), `02-DESIGN-SYSTEM.md` (Hero).

**O que funciona (Chrome headless; nenhum erro de JS):**
- *Jellyfin real do dono* (12.4.0): conectar com senha pelo formulário → Perfis → Home (Noite de Cinema, Adicionados, Séries, Radar, Filmes, Minha Lista) → Peek → Detalhes com elenco → Player tocando o vídeo do servidor (1280px, sem simulação). Todas as rotas novas existem (nenhum 404).
- *Radar real* (chave do dono + AniList): fila com 16 títulos (Vingadores: Doutor Destino, Blade Runner 2099, Overgeared…), selos "No Radar • TMDB/AniList", status dourado; Detalhes de item TMDB com classificação BR, duração, elenco com fotos, "Não disponível no servidor"; Lançamentos com episódios de anime e horário real e estreias de cinema; Ajustes › Sobre "TMDB ok, AniList ok".
- *Servidor falso*: título que está no servidor some do Radar; anime da biblioteca casado por título vira "No Servidor" e não duplica; anime impopular filtrado; "+ Minha Lista" em item do Radar → aparece em Minha Lista e sai ao desmarcar.
- Modo demonstração sem regressão (Home com Radar do mock, 19 lançamentos). Varredura de sintaxe limpa; 30 arquivos JS no parser ES2017 (`js/secrets.js` fora da varredura por regra).

**Limitações:** ver "Questões em aberto" (sinopses do AniList em inglês, séries de TV do TMDB fora do calendário, Minha Lista do Radar local, CORS do AniList na TV). Não testado na TV.

**Decisões:** D-72 a D-78.

**Próximos passos (7c — pacote e TV):**
1. `config.xml`: id/pacote, `tizen:privilege` internet + `tv.inputdevice`, `<access origin="*" subdomains="true"/>` (Jellyfin, TMDB, imagens, AniList), ícone, `tizen:setting screen-orientation="landscape"`.
2. Build da TV: `<script src="$WEBAPIS/webapis/webapis.js">` só no pacote; `App.Config.dev = false`; incluir `js/secrets.js`; excluir `tools/` e `secrets.example.js`.
3. `tizen package -t wgt -s <perfil>` → `sdb install`; testar: AVPlay com HLS do Jellyfin 12 (`ApiKey`), `clip-path` (Peek/menu), teclas do controle, AniList/TMDB no Tizen, emoji nos avatares.

### [2026-11-30] Fase 7a — Jellyfin real: provider, login, servidor nos Ajustes
**Arquivos criados:**
- `js/services/jellyfin.js` — App.JellyfinProvider: `connect()`, `create(config)`, `loadConfig/saveConfig/clearConfig`, mesma interface do MockProvider + `signIn`, `describe`.
- `js/screens/server.js` — App.ServerScreen (rota `server`): formulário (endereço, usuário, senha), Conectar / Usar demonstração / Desconectar, painel de status.
- `tools/fake-jellyfin.js` — Jellyfin falso para testes (D-70). Uso: `node tools/fake-jellyfin.js [porta]` → em Ajustes › Servidor Jellyfin, `localhost:8096`, usuário `Flavio` (sem senha) ou `Valeria` / `1234`.

**Arquivos alterados:**
- `index.html` — scripts `jellyfin.js` e `server.js`.
- `js/app.js` — versão 0.3.0; escolhe o provider no boot (Jellyfin se houver sessão salva); `App.Session.switchTo()`; `restore()` entra pelo provider e trata falha; rota `server`.
- `js/services/api.js` — `signIn`, `describeSource` (fachada); MockProvider ganha `signIn`/`describe`.
- `js/core/input.js` — digitação em campos e teclas do IME (D-64); eventos `input:commit`/`input:cancel`.
- `js/core/utils.js` — `toastError()` (D-69).
- `js/screens/profiles.js` — entra pelo provider; estado de erro com 3 opções.
- `js/components/sidebar.js` — troca de perfil pelo provider; perfis com falha não quebram; rota `server` mostra "Ajustes" na pílula.
- `js/components/ui.js` — foto no avatar (D-71).
- `js/screens/settings.js` — item "Servidor Jellyfin" ativo (mostra o servidor conectado) → rota `server`; "Sobre" mostra a fonte de dados.
- `js/screens/player.js` — relata `paused/stopped/played` (D-67); não relata após visto; trata falhas.
- `js/screens/home.js` — recarrega ao voltar com progresso novo (D-68).
- `js/components/peekModal.js` — `isActive()`. `js/components/hero.js`, `js/components/detailsView.js` — erros de rede tratados.
- `js/screens/designSystem.js` — campo de texto `.field` na seção de Ajustes.
- `css/components.css` (`.avatar__img`), `css/screens.css` (`.field__input`, `.server__*`, `.profiles__error`).

**O que funciona (Chrome headless contra o Jellyfin falso; nenhum erro de JS):** formulário pelo teclado (OK abre o campo, Enter desce para o próximo); conectar → Perfis do servidor → Home com dados reais (seções, Hero com classificação convertida, Continuar Assistindo); Peek → tela cheia com temporadas/episódios ("Continuar T2 E1"); Player tocando o stream do servidor; sessão `Playing → Stopped` registrada; Home recarregada ao voltar; Lançamentos hoje/ontem/em breve; perfil com senha recusado com aviso; recarregar a página mantém a conexão; servidor fora do ar → opções em Perfis → "Usar demonstração" volta ao mock; temas claro e escuro conferidos. Recuo de rota 10.9 → antiga verificado. Varredura de sintaxe limpa; 27 arquivos JS no parser ES2017.

**Limitações:** não testado com o servidor real nem na TV (ver Questões em aberto). Busca continua "em breve". Radar vazio no modo Jellyfin até a 7b.

**Decisões:** D-60 a D-71.

**Próximos passos:**
1. **Teste com o servidor real do dono** (endereço + usuário de teste): validar CORS no PC, rotas, imagens, reprodução; ajustar `isAnime` se preciso.
2. **7b — Radar:** precisa de **chave da API do TMDB** (do dono). TMDB `/trending` e `/movie/upcoming` + AniList GraphQL `airingSchedule` (sem chave); cruzar `ProviderIds` (Tmdb/AniList) com a biblioteca para marcar "No Servidor" × "Radar"; preencher a fila "Fora do Servidor · No Radar" e os Lançamentos.
3. **7c — Pacote:** `config.xml` (privilégios internet + tv.inputdevice, `<access origin="*" subdomains="true"/>`, ícone), `<script src="$WEBAPIS/webapis/webapis.js">` só no build da TV, `App.Config.dev = false`, `tizen package`, instalar via `sdb`, medir `clip-path`/AVPlay.

### [2026-11-29] Fase 6 — Player de vídeo
**Arquivos criados:** `js/components/playerEngine.js` (App.PlayerEngine: avplay / html5 / simulated), `js/screens/player.js` (App.PlayerScreen, rota `player`).

**Arquivos alterados:**
- `js/core/focus.js` — opção de camada `intercept` (D-52). `js/core/icons.js` — `rewind`, `forward`, `skipPrev`, `skipNext`, `subtitles`. `js/core/utils.js` — `formatTimecode`.
- `js/services/api.js` — `getStreamUrl`, `getAdjacentEpisodes`, `reportProgress` (provider + fachada).
- `js/components/peekModal.js` — `suspend()`/`resume()` genéricos; reproduzir do Peek suspende o overlay.
- `js/components/detailsView.js`, `js/screens/home.js` — "Reproduzir/Continuar", episódios e ▶❚❚ abrem o Player (Radar: aviso "ainda não está no servidor").
- `js/app.js` (rota `player`), `index.html`, `css/tokens.css` (`--player-*`), `css/screens.css` (Player + amostra no DS), `js/screens/designSystem.js` (seção "Player").

**O que funciona (Chrome headless, zero erros):** vídeo real (W3C), controles somem em 4s, ←/→ busca com aceleração (4 toques → 2:00), OK pausa (ícone central), ↓ botões, painel Áudio e legendas (✓ na escolha, BACK fecha), BACK salva e sai (item entra em "Continuar Assistindo"); episódio retomado em 90% → fim → "A seguir" → próximo episódio (T2 E3) → BACK volta ao Peek suspenso; offline → simulação automática com aviso. Checklist limpo.

**Não testado:** AVPlay na TV (ver Questões em aberto).

**Próximos passos (Fase 7 — integração real):**
1. `JellyfinProvider` em `api.js` (mesma interface do Mock): login (`/Users/AuthenticateByName`, header `Authorization: MediaBrowser …`), perfis = usuários, Home (`/Items/Resume`, `/Items/Latest`, `/Items?…`), item, temporadas/episódios, similares, imagens (`/Items/{id}/Images/{type}?maxWidth=`), stream (`/Videos/{id}/stream` ou `PlaybackInfo` + transcodificação), progresso (`/Sessions/Playing`, `/Progress`, `/Stopped`), favoritos e visto.
2. Tela de Ajustes: configurar servidor (URL, usuário, senha — teclado virtual) e testar conexão; persistir token.
3. Radar: TMDB (`/trending`, `/movie/upcoming`) e AniList (GraphQL `airingSchedule`), cruzando `ProviderIds` com a biblioteca.
4. Recarregar "Continuar Assistindo" ao voltar do Player (`progressDirty`).
5. Empacotamento: `config.xml` (privilégios internet + tv.inputdevice, `<access origin="*">`, ícone), `webapis.js` só no build TV, `App.Config.dev = false`, `tizen package` e teste no aparelho (incluir medição de `clip-path` e AVPlay).

### [2026-11-29] Fase 5 — Novos Lançamentos + Ajustes
**Arquivos criados:** `js/screens/releases.js` (App.ReleasesScreen), `js/screens/settings.js` (App.SettingsScreen).

**Arquivos alterados:** `js/components/ui.js` (`releaseCard`, `settingsItem`), `js/core/utils.js` (`formatDayShort`), `js/app.js` (rotas `releases`/`settings` reais; só `search` segue como placeholder), `index.html`, `css/components.css` (`.release-card`, `.badge--tag`, `.settings-item`), `css/screens.css` (layouts de Lançamentos e Ajustes, DS), `js/screens/designSystem.js` (seção "Lançamentos · Ajustes").

**O que funciona (Chrome headless, zero erros):** Lançamentos com 3 seções (7 hoje, 7 ontem, 5 em breve), 2 colunas, navegação em grade atravessando seções, rolagem acompanhando o foco, OK → Detalhes → BACK volta ao mesmo card, ← na coluna esquerda abre o menu. Ajustes: tema alterna com →/←/OK e o valor e o ícone se atualizam, painel lateral acompanha o foco, Perfil → tela de Perfis, Servidor/Sobre com aviso, Design System em dev. Checklist limpo (24 arquivos JS no parser ES2017).

**Decisões:** D-49 a D-51.

**Próximos passos (Fase 6 — Player, `04-SCREENS-SPEC.md` §7):**
1. Especificar o Player em detalhe no início da fase (controles, barra de progresso, áudio/legendas, próximos episódios).
2. `js/screens/player.js` (rota `player`, oculta o menu): camada de controles que some após 4s; `PLAY_PAUSE`/OK alterna; ←/→ ±10s (segurar acelera); BACK salva progresso (`Api.reportProgress`) e volta.
3. Abstração de motor: HTML5 `<video>` no desktop (vídeo de teste livre) e `webapis.avplay` na TV (script `$WEBAPIS/webapis/webapis.js` só no build Tizen).
4. Ligar todos os "Reproduzir"/"Continuar"/episódios/▶❚❚ (hoje avisos) ao Player; atualizar progresso no mock.
5. Design System: barra de progresso do player e controles.

### [2026-11-29] Ajustes de design (feedback com referências do Apple TV)
**Arquivos criados:** `js/components/detailsView.js` (App.DetailsView).

**Arquivos alterados:**
- `js/components/peekModal.js` — reescrito: `.xcard` com `clip-path` sobre a DetailsView; estados `open / expanded / suspended`; `expand()`, `collapse()`, `resume()`.
- `js/screens/details.js` — virou invólucro da DetailsView (rota para ⓘ do Hero e relacionados), sem menu.
- `js/components/sidebar.js` — reescrito: caixa única recortada (pílula ↔ painel ↔ perfis), linha de perfil focável, página "Mudar de perfil", `suppress()`.
- `js/components/ui.js` — `profileTile/addProfileTile(…, size)` com variante `md`.
- `js/screens/home.js` — 1ª fila `.row--on-media`. `js/core/icons.js` — `eye`.
- `css/components.css` — blocos novos do menu lateral e de Peek/DetailsView (`.xcard`, `.dview*`), Hero em tela cheia, avatar/perfil `md`, `.profile__check`, `.row--on-media`.
- `css/screens.css` — removido o CSS antigo da tela de Detalhes; miniatura da DetailsView e demo do menu no DS.
- `css/tokens.css` — `--color-success`, `--details-x`, `--hero-h: 820px`, `--hero-media-h`.
- `js/screens/designSystem.js` — DetailsView real em miniatura; demo da linha de perfil.
- `index.html` — `detailsView.js`.

**O que funciona (Chrome headless, zero erros):** Hero em tela cheia com a 1ª fila sobre a arte; menu se estendendo da pílula; "Mudar de perfil" + grade 2×2 + troca de perfil; Peek do topo à base com vizinhos e a 1ª seção espiando; expansão contínua (o título é o mesmo elemento, deslocamento 0px); seções na tela cheia; relacionado → rota → BACK volta ao Peek expandido no relacionado → BACK colapsa → BACK fecha na fila; pílula oculta no Peek/Detalhes; sem menu nos Detalhes. Checklist limpo.

**Não testado:** desempenho de `clip-path` animado na TV (Peek e menu). Se pesar: reduzir a duração ou trocar a animação do recorte por um fade.

### [2026-11-29] Fase 4 — Detalhes em 2 estágios
**Arquivos criados:**
- `js/components/peekModal.js` — App.PeekModal (Estágio 1).
- `js/screens/details.js` — App.DetailsScreen (Estágio 2, rota `details`).

**Arquivos alterados:**
- `js/components/carousel.js` — layouts `episode` (384×216) e `cast` (160 circular).
- `js/screens/home.js` — cards abrem o Peek (com `onClose` sincronizando a fila); `ⓘ` do Hero abre Detalhes direto.
- `js/services/api.js` — `setPlayed` (provider + fachada), `getBackdropImage`, `getLanguages`, `getCredits`.
- `js/components/sidebar.js` — rotas que não são seção mantêm a seção ativa.
- `js/app.js` — rota `details`. `index.html` — scripts `peekModal.js` e `details.js`.
- `js/screens/designSystem.js` — seções "Detalhes · Peek" (cartão real em miniatura) e "Temporadas, episódios e elenco".
- `css/components.css` — Peek, cards de episódio/elenco, filas com texto abaixo, selo "Visto". `css/screens.css` — Detalhes; miniatura do Peek no DS. `css/tokens.css` — `--media-text-shadow`.
- `.ai/02`, `.ai/03` — componentes e APIs da Fase 4.

**O que funciona (Chrome headless, zero erros):**
- Card → Peek abrindo do card; ←/→ trocam de título com vizinhos nas bordas; "tranco" nas pontas; ▶❚❚ reproduz (aviso); BACK fecha e a fila fica no item exibido.
- OK/↓ → cartão cresce até a tela cheia → Detalhes; BACK → Detalhes encolhem de volta para o Peek no mesmo título.
- Detalhes: filme ("Continuar" com barra de retomada), série vinda de episódio ("Continuar T2 E2", Temporada 2 selecionada), troca de temporada ao focar o chip, episódios com Visto/progresso e sinopse do focado, elenco, "Mais como este" (abre outros Detalhes; BACK restaura o foco), Informações (estúdio, lançamento, classificação, áudio, legendas, nota, origem).
- Radar: "Não disponível no servidor" (pulado pelo foco) + Minha Lista; origem em dourado.
- `ⓘ` do Hero → Detalhes → BACK → Home.
- Checklist: grep limpo; 21 arquivos JS passam no parser ES2017.

**Limitações / não testado:**
- Player (Fase 6): Reproduzir/episódios mostram aviso.
- Na TV real: medir o FLIP/expansão do Peek (cartão 1652×820 com imagem 1920) e o custo de manter a Home estacionada sob os Detalhes.
- O Peek renderiza todos os cartões da fila (≤ 16 no mock); imagens só do ativo ±1/+2. Em filas longas do Jellyfin, considerar janela de cartões.

**Decisões:** D-31 a D-38.

**Próximos passos (Fase 5 — `04-SCREENS-SPEC.md` §5 e §6):**
1. `js/screens/releases.js` (substitui o placeholder da rota `releases`): seções Hoje/Ontem/Em Breve com data por extenso, 2 colunas (cards 876×132: thumb 192×108, título, episódio/tipo, tags Dub/Leg ou Cinema/Streaming, horário e selo de origem); zona `grid` com 2 colunas por seção (ou uma zona grid única) e rolagem via `App.Scroller`; `SELECT` → Detalhes (episódio → série com `episodeId`; Radar → Detalhes em modo Radar); `LEFT` na coluna esquerda e `BACK` abrem o menu.
2. `js/screens/settings.js` (substitui o placeholder de `settings`): Aparência (alterna com SELECT/←/→), Perfil (Trocar perfil), Servidor Jellyfin (desabilitado, "Disponível na Fase 7"), Sobre (versão, alvo, modo de dados); Design System como item extra só em dev.
3. Adicionar ao Design System: card de lançamento e item de lista de Ajustes.
4. Checklist + HANDOFF.

### [2026-11-29] Fase 3 — Home completa
**Arquivos criados:**
- `js/components/carousel.js` — App.Carousel (layouts poster / resume / editorial, rolagem por `translate3d`, trava no fim, imagens sob demanda).
- `js/components/hero.js` — App.Hero (crossfade, dots, `[‹] ▶ + i [›]`, avanço automático 10s, Minha Lista via `toggleFavorite`).

**Arquivos alterados:**
- `js/screens/home.js` — reescrita: Hero + filas, rolagem vertical (título da fila a 120px), pílula/Hero esmaecem ao rolar, modo catálogo, `PLAY_PAUSE` no item focado, `keepAlive`.
- `css/components.css` — `.card__frame`, `.card--resume`, `.card--editorial`, `.row`, `.hero`, selo Radar com scrim, `.is-hidden !important`, `.badge` sem encolher.
- `css/screens.css` — layout da Home (removidos os estilos `.home-wip*`); Hero em miniatura no Design System.
- `css/tokens.css` — `--hero-fade` (por tema), `--media-scrim`.
- `js/services/api.js` — `getPosterImage`, `getWideImage`; `getFeatured` completa até 4 no modo catálogo.
- `js/services/mockData.js` — `_highlight` (linha de destaque do Hero).
- `js/screens/designSystem.js` — novas seções: Hero (real, miniatura), Continuar Assistindo, Editorial e Radar; token `--media-scrim`.
- `index.html` — scripts `carousel.js` e `hero.js`.
- `.ai/02`, `.ai/03` — componentes e APIs da Fase 3.

**O que funciona (Chrome headless, zero erros):**
- Hero: 6 destaques; `→` no `[›]` avança (circular), `[‹]` aparece a partir do 2º e volta; ao chegar no 1º o foco vai para Reproduzir; `+` alterna Minha Lista (ícone ✓ + toast); dots acompanham; "Continuar" quando há progresso.
- Continuar Assistindo: expansão 210→480, imagem 16:9, rótulo, progresso, legenda "Série · T1 E4 • 11 min restantes".
- Filas de pôsteres limpos (selo "Novo episódio" quando houver), editoriais "Tenha uma Noite de Cinema" e "Fora do Servidor · No Radar" com selo e status.
- Rolagem vertical seguindo o foco; ↑ na 1ª fila volta ao Reproduzir; ↑ no Hero / ← na borda / BACK abrem o menu.
- Filtros Filmes / Séries / Animes (Hero com 4 destaques) e Minha Lista (sem Hero).
- Checklist: grep limpo; 19 arquivos JS passam no parser ES2017.

**Limitações:**
- Peek/Detalhes (Fase 4) e Player (Fase 6) respondem com toast.
- Sem virtualização de nós nas filas (ver `03-ARCHITECTURE.md` §11.1).
- Não testado em TV real: medir fps da expansão do card resume (D-06) e do crossfade do Hero com imagens 1920px.

**Decisões:** D-23 a D-30.

**Próximos passos (Fase 4 — `04-SCREENS-SPEC.md` §4):**
1. `js/components/peekModal.js`: overlay com camada de foco `peek`; cartão 1652×820 com vizinhos (scale 0.94, opacity 0.5); abertura FLIP a partir do card de origem; `LEFT/RIGHT` troca de título (D-03: foco no cartão inteiro); `SELECT/DOWN` → Estágio 2; `PLAY_PAUSE` toca; `BACK` fecha e sincroniza a fila no item exibido (`carousel.scrollToIndex` + `Focus.focus`).
2. `js/screens/details.js` (rota `details`, `{ create }`): transição a partir do Peek; topo com backdrop e botões; temporadas (chips `.btn.is-selected`) + episódios 16:9 384×216; elenco 160px; relacionados; informações; rolagem com `App.Scroller` e listas como grid de 1 coluna (D-22); `BACK` volta ao Peek (se veio dele) ou `Router.back()`.
3. Ligar `home.js`: `onSelect` dos cards → Peek; botão `i` do Hero → Detalhes direto.
4. Adicionar ao Design System: cartão Peek, card de episódio, chip de temporada, foto de elenco.
5. Checklist + HANDOFF.

### [2026-11-29] Fase 2 — Perfis, Menu Lateral, tema claro padrão e Design System
**Arquivos criados:**
- `css/screens.css` — Perfis, telas "em breve", Home provisória, Design System.
- `js/components/ui.js` — `App.UI` (avatar, profileTile, addProfileTile, button, ratingBadge, techBadges, sourceBadge, posterCard).
- `js/components/toast.js` — `App.Toast` (init, show, hide).
- `js/components/scroller.js` — `App.Scroller` (create → follow, scrollTo, reset, getOffset; offsetWithin).
- `js/components/sidebar.js` — `App.Sidebar` conforme `04-SCREENS-SPEC.md` §2.
- `js/screens/profiles.js` — "Quem está assistindo?", foco inicial no último perfil, "Adicionar perfil" com toast.
- `js/screens/home.js` — Home **provisória**: título da seção/filtro, 2 botões e uma fila de 7 pôsteres do filtro atual.
- `js/screens/placeholder.js` — telas "em breve" configuráveis.
- `js/screens/designSystem.js` — Design System vivo (D-18).

**Arquivos alterados:**
- `index.html` — `data-theme="light"`, `screens.css`, novos scripts.
- `css/tokens.css` — claro em `:root` (D-16); tokens `--screen-glow`, `--ds-checker`, `--font-mono`.
- `css/components.css` — removido bloco `.dev-*`; adicionados `.is-hidden`, `.scroller`, `.btn.is-selected`, avatar, tile de perfil, menu lateral (pílula, dim, painel, item), toast.
- `js/core/theme.js` — padrão `light`. `js/core/icons.js` — ícone `palette`. `js/core/router.js` — `has(name)`.
- `js/app.js` — removida a tela `foundation`; `App.Config`, `App.Session`, registro das rotas, rota inicial por `#hash` em dev.
- `.ai/02`, `.ai/03`, `.ai/04`, `CLAUDE.md` — tema padrão, Design System, novos componentes e módulos.

**O que funciona (Chrome headless 1600×900, zero erros no console):**
- Perfis: navegação, anel de foco no avatar, toast em "Adicionar perfil", seleção salva `lastProfileId` e abre a Home; "Trocar perfil" volta com foco no último perfil.
- Menu lateral: abre com `BACK`, `UP` no topo e `LEFT` na borda; foco inicial na seção atual; relógio; avatar/nome do perfil; `RIGHT` em Ajustes alterna o tema (ícone ☀/☾ acompanha); `RIGHT`/`BACK` fecham e devolvem o foco ao elemento anterior; navegação por Filmes/Séries/Animes/Minha Lista muda o filtro da Home; pílula mostra a seção atual.
- Design System: todas as seções navegáveis por setas, rolagem acompanhando o foco, inspetor com valores ao vivo, troca de tema atualizando valores, `#design-system` mantido ao recarregar.
- Checklist: grep limpo e todos os 17 arquivos JS passam no parser ES2017 sem vírgula final em chamadas.

**Limitações / não testado:**
- Não testado em TV real/emulador (emoji nos avatares e a opacidade do vidro precisam de conferência — ver Questões em aberto).
- Home é provisória; Buscar, Lançamentos e Ajustes são placeholders.

**Decisões:** D-16 a D-22.

**Próximos passos (Fase 3 — Home completa, `04-SCREENS-SPEC.md` §3):**
1. `js/components/carousel.js` (`App.Carousel.create({ title, layout, items, onSelect })` com layouts `resume`, `poster`, `editorial`; trilho via `translate3d`, item focado alinhado à safe area, trava no fim, virtualização > 30 itens).
2. Reescrever `home.js`: Hero (810px, slides com crossfade, dots, botões `[‹] ▶ + i [›]` — D-02, auto-avanço 10s só com foco no Hero), Continuar Assistindo expandível (210→480, legenda, progresso), filas de pôsteres limpos, cards editoriais/Radar 520×540, rolagem vertical com `App.Scroller` e pílula do menu escondida ao rolar; modo catálogo por `filter`.
3. Adicionar à tela Design System: card resume (normal/focado), card editorial e Radar, Hero em miniatura, dots.
4. Remover os estilos `.home-wip*` de `screens.css`.
5. Checklist + HANDOFF.

### [2026-11-29] Fase 1 — Fundação
**Arquivos criados:**
- `index.html` — palco `#app-viewport` 1920×1080; tema aplicado no `<head>`; scripts sem `type="module"` na ordem de `03-ARCHITECTURE.md` §2 (só os que existem).
- `css/reset.css` — reset para Chromium 56; estilos do palco e das raízes.
- `css/tokens.css` — todos os tokens: marca, mídia (D-01), ClassInd, tipografia, espaçamento, raios, dimensões, movimento, foco, z-index; temas `dark` (padrão, também em `:root`) e `light`.
- `css/components.css` — `.focusable`/`.is-focused` (anel em `::after`), `.screen` (fade do Router), `.btn` (+ `--secondary`, `--icon`, `--media`, `--media-ghost`), `.badge` (new, gold, server, radar, tech, rating), `.progress`, `.card`/`.card--poster`, `.media` (superfície escura), utilitários `.clamp-*`, e o bloco `.dev-*` (temporário).
- `js/core/utils.js` — `App.Utils` (coalesce, get, padZero, clone/extend/deepClone, flatten, escape, el/html/fragment/qs/qsa, setTransform, setImage com fallback, formatadores pt-BR, storage com prefixo `app.`, createRequestGuard, rafThrottle, isTizen) + `App.Events` (on/off/once/emit).
- `js/core/icons.js` — `App.Icons.get(name, { size, className })`: home, search, film, tv, anime, calendar, list, settings (engrenagem gerada por geometria), play, pause, plus, check, info, chevronLeft/Right/Up/Down, arrowLeft/Right, sun, moon, user, server, close.
- `js/core/theme.js` — `App.Theme` (applySaved, get, set, toggle, isDark); salva em `localStorage['app.theme']`; emite `theme:change`.
- `js/core/input.js` — `App.Input` (init, onAction, addObserver, setEnabled, ACTIONS); mapa PC + Samsung; registro de teclas Tizen; limite de repetição; ignora WASD/Espaço/Backspace quando um campo de texto está ativo.
- `js/core/focus.js` — `App.Focus`: camadas, zonas horizontal/vertical/grid, memória por zona, entrada por memória/proximidade/primeiro, `nav` explícito, `onEdge`, itens `.is-disabled` pulados.
- `js/core/router.js` — `App.Router`: go/replace/reset/back, telas fábrica, `keepAlive` (estacionar), restauração de foco, fade com input bloqueado por 220ms, saída do app na raiz (TV).
- `js/services/mockData.js` — `App.MockData`: 3 perfis, 16 filmes, 7 séries, 8 animes (temporadas/episódios gerados), 9 títulos de Radar (TMDB/AniList), 7 itens em Continuar Assistindo, 6 destaques, Minha Lista, calendário com datas relativas a hoje (7 hoje / 7 ontem / 5 em breve).
- `js/services/api.js` — `App.MockProvider` + `App.Api` (fachada; ver `03-ARCHITECTURE.md` §10.2).
- `js/app.js` — auto-scale, boot, despachante central e **tela temporária `foundation`**.

**Arquivos alterados:** `.ai/01-TIZEN-CONSTRAINTS.md` e `.ai/03-ARCHITECTURE.md` (`#app` → `#app-viewport`; detalhes reais de Focus/Router/Api), `.ai/HANDOFF.md`.

**O que funciona (testado no Chrome headless, 1600×900 e 1280×720, sem erros no console):**
- Auto-scale proporcional com letterbox (escala 0,833 em 1600×900; sem transform em 1920×1080).
- Navegação por setas e WASD entre 3 zonas (4 botões → tema → pôsteres), com memória e entrada por proximidade; `onEdge` nas bordas.
- `SELECT` (Enter/Espaço), `BACK` (Esc/Backspace) e o indicador de última tecla/ação/foco no HUD.
- Tema Claro/Escuro alternando em tempo real e **mantido após recarregar a página**.
- Dados mock via `App.Api` (Promise + latência), pôsteres do picsum e, **sem rede, placeholders SVG** com o título.
- Checklist de compatibilidade: varredura limpa (só aparecem comentários e o nome do token `--focus-scale`); todos os JS passam num parser **ES2017** (acorn `ecmaVersion: 2017`) e não há vírgula final em chamadas/parâmetros.

**Limitações / ainda não testado:**
- Não testado em TV real nem no emulador Tizen (teclas `10009`/mídia só foram verificadas no código).
- Virtualização de filas e o componente Carousel ainda não existem (Fase 3).
- A latência do picsum pode ser alta na TV; se incomodar, use imagens locais em `_mock.images` ou `remoteImages = false`.

**Decisões:** D-08 (atualizada), D-10 a D-15.

**Próximos passos (Fase 2):**
1. Criar `css/screens.css` e incluir no `index.html`; remover o bloco `.dev-*` de `components.css` e a tela `foundation` de `app.js`.
2. `js/screens/profiles.js` (fábrica `{ create }`) conforme `04-SCREENS-SPEC.md` §1; rota inicial `profiles`; `SELECT` define `App.State.user`, salva `app.lastProfileId` e faz `Router.reset('home')`.
3. `js/components/sidebar.js` conforme §2: pílula fechada, painel aberto (camada de foco `sidebar` via `pushLayer`/`popLayer`), relógio alinhado ao minuto, atalho de tema em "Ajustes", `Router.replace` entre seções.
4. Uma `home.js` provisória (só um contêiner vazio com zona de teste) para validar a abertura da Sidebar por `BACK`, `UP` no topo e `LEFT` na borda esquerda — o conteúdo real da Home é a Fase 3.
5. Rodar o checklist (grep + parser ES2017 — script de referência descrito abaixo) e atualizar este HANDOFF.

> Validação de sintaxe ES2017 usada nesta fase (fora do projeto, sem dependência de runtime): `npm i acorn` numa pasta temporária e `acorn.parse(src, { ecmaVersion: 2017 })` em cada arquivo JS, além de procurar o token `,` seguido de `)`.

### [2026-11-29] Fase 0 — Documentação e Design System
**Arquivos criados:**
- `CLAUDE.md`
- `.ai/01-TIZEN-CONSTRAINTS.md`
- `.ai/02-DESIGN-SYSTEM.md`
- `.ai/03-ARCHITECTURE.md`
- `.ai/04-SCREENS-SPEC.md`
- `.ai/HANDOFF.md`

**Arquivos alterados:** nenhum.

**O que funciona:** governança completa — regras de compatibilidade Chromium 56 (com alternativas e comando de varredura), tokens de tema dark/light, tipografia/espaçamento/foco, arquitetura de módulos IIFE, Input/Focus/Router/Api, formato de dados compatível com Jellyfin e especificação de todas as telas.

**Limitações:** nenhum código de aplicação ainda.

**Decisões:** D-01 a D-09 (acima).

**Próximos passos (Fase 1):**
1. `index.html` com palco `#app` 1920×1080 e ordem de scripts de `03-ARCHITECTURE.md` §2.
2. `css/reset.css` e `css/tokens.css` com **todos** os tokens de `02-DESIGN-SYSTEM.md` (marca, dark, light, derivados, mídia, tipografia, espaçamento, raios, movimento, z-index).
3. `js/core/theme.js` (aplicado no `<head>`), `utils.js`, `input.js` (mapa completo + throttle + registro Tizen), `focus.js` (camadas + zonas), `router.js` (pilha + ciclo de vida).
4. `js/services/mockData.js` rico + `api.js` com MockProvider e `getImageUrl`/`getTechBadges`.
5. `js/app.js` com auto-scale e uma tela de teste temporária para validar foco/tema/input.
6. Rodar o checklist de `01-TIZEN-CONSTRAINTS.md` §7 e atualizar este HANDOFF.
