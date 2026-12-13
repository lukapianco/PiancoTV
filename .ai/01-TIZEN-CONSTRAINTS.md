# 01 — Restrições do Tizen 4.0 (Chromium 56)

> Reescrito em 05/12/2026 a partir do código, do HANDOFF e das medições na TV (o original sumiu da pasta). Numeração das seções mantida: o código e os outros docs citam §4, §5.1, §5.2 e §7.
> Alvo: Samsung **UN50NU7100 (Tizen 4.0)**, motor **Chromium 56**, tela 1920×1080 @1. Tudo aqui vale para o app inteiro; ferramentas em `tools/` (Node no PC) não seguem estas regras.

## 1. Regra de ouro

Se uma sintaxe ou API surgiu depois do Chrome 56, **não existe na TV**. Na dúvida, use a alternativa desta lista ou um helper de `js/core/utils.js`. Sem polyfills de terceiros e sem transpilar: o código que está no repositório é o que roda na TV.

## 2. JavaScript

### 2.1 Pode usar (ES2017 — Chrome 56)
- `const`/`let`, arrow functions, template strings, classes, desestruturação de **array e objeto** (sem `...rest` de objeto), parâmetros padrão, `...` em **arrays e chamadas** (`fn(...args)`, `[...a]`).
- `Promise` (`then`/`catch`), `Object.assign`, `Object.keys/values/entries`, `Array.prototype.find/findIndex/includes`, `String.prototype.includes/startsWith/endsWith`, `String.prototype.normalize`, `Map`/`Set`.
- `fetch` (sem `AbortController`), `localStorage`, `requestAnimationFrame`, `Element.closest`, `NodeList.forEach`, `classList`.
- Preferência do projeto: `function () {}` nas APIs públicas dos módulos e `'use strict'` dentro de cada IIFE.

### 2.2 PROIBIDO
| Proibido | Desde | Use no lugar |
|----------|-------|--------------|
| `a?.b`, `a?.[i]`, `f?.()` | Chrome 80 | `App.Utils.get(obj, 'a.b', padrão)` ou checagem explícita |
| `a ?? b` | Chrome 80 | `App.Utils.coalesce(a, b)` |
| `{...obj}` / `{...a, ...b}` (spread/rest de objeto) | Chrome 60 | `App.Utils.clone(obj)` / `App.Utils.extend(a, b)` / `Object.assign({}, a, b)` |
| `async`/`await` | Chrome 55 parcial; evitar | `Promise` + `then` (o console remoto da TV nem aceita `awaitPromise`) |
| `Promise.prototype.finally` | Chrome 63 | `then(fn, fn)` |
| `String.prototype.padStart/padEnd` | Chrome 57 | `App.Utils.padZero` |
| `Array.prototype.flat/flatMap`, `Object.fromEntries` | Chrome 69/73 | `App.Utils.flatten`, laço |
| Vírgula final em **chamadas e parâmetros** (`fn(a, b,)`) | Chrome 58 | sem vírgula final (em arrays/objetos literais pode) |
| `import`/`export`, `<script type="module">`, `import()` | — | IIFE em `window.App` (§4) |
| `AbortController`, `URLSearchParams` em `fetch`… | Chrome 66 | prazo com `Promise` (`withTimeout`), query montada à mão (`toQuery`) |
| Classes com campos (`x = 1` no corpo), `#privado`, `static {}` | Chrome 72+ | atribuir no construtor / no módulo |
| Regex com lookbehind, grupos nomeados, flag `s` | Chrome 62+ | regex simples |

## 3. APIs do navegador e do Tizen

- **Teclas:** só `keyCode` (o `KeyboardEvent.key` das teclas da TV não é confiável). Teclas de mídia/cores precisam de `tizen.tvinputdevice.registerKey` (feito em `js/core/input.js`). BACK do controle = **10009**; Play/Pause = **10252**; IME: Concluído 65376, Cancelar 65385 (D-64).
- **Vídeo:** na TV, `webapis.avplay` (AVPlay) desenha **atrás** da página — tudo acima do player fica transparente (`html.is-avplay`). HLS do Jellyfin com `ApiKey` + `api_key` (D-77). `webapis.js` só existe no pacote (`$WEBAPIS/webapis/webapis.js`, injetado por `tools/build-tv.js`).
- **YouTube:** o embed não toca (Erro 153, sem Referer em `file://`/widget). TV → app do YouTube via `tizen.application.launchAppControl` (privilégio `application.launch`); PC → nova aba (D-84/D-92).
- **Rede:** o app é `file://`/widget: todo servidor precisa de CORS. `config.xml` libera `<access origin="*" subdomains="true"/>` (Jellyfin na LAN, TMDB, imagens, AniList). POST com JSON (AniList) faz preflight — funciona no Tizen 4.0 (medido).
- **Emoji:** a fonte de emoji da TV não é garantida; avatares têm iniciais como recuo.
- **Memória:** sem webfonts; imagens pedidas no tamanho de exibição (`maxWidth`), nunca o original.

## 4. Padrão de módulo (sem ES Modules)

Todo arquivo JS é uma **IIFE** que registra um objeto em `window.App`:

```js
window.App = window.App || {};
window.App.Exemplo = (function () {
  'use strict';
  function privado() {}
  function publico() {}
  return { publico: publico };
})();
```

- Dependências são lidas **em tempo de execução** (`window.App.Utils` dentro das funções), nunca capturadas no carregamento — a ordem de `<script>` em `index.html` só importa para o bootstrap (`app.js` por último).
- Nenhum efeito colateral ao carregar (exceto registrar o módulo). Arquivo novo ⇒ `<script>` em `index.html` + registro no HANDOFF.

## 5. CSS

### 5.1 Layout e palco
- Palco fixo **1920×1080** (`#app-viewport`); na TV escala 1, no PC `app.js` aplica `transform: scale()` para caber na janela. Medidas em **px** do palco.
- **Flexbox sim; CSS Grid NÃO.** Espaço entre itens com `margin` (`> * { margin-right }` + `:last-child`), **nunca `gap`** em flex (Chrome 84).
- Proibido: `display: grid`/`grid-*`, `gap`/`row-gap`/`column-gap`, `backdrop-filter` (vidro é simulado com `--bg-glass`), `inset:` (use `top/right/bottom/left`), `aspect-ratio`, `:is()`/`:where()`/`:focus-visible`/`:has()`, `::placeholder` (use `::-webkit-input-placeholder`), `position: sticky` em contêiner que se move por transform, `@supports` como lógica principal, `var(--x, fallback)` com fallback.
- Pode: custom properties (`var(--token)`), `calc()`, `object-fit`, `-webkit-line-clamp` (com `display:-webkit-box`), `clip-path: inset(... round ...)` (com `-webkit-clip-path`) **só em elemento pequeno** (menu lateral), `transform`/`opacity`, gradientes.
- ⚠ **`clip-path` em elemento grande e composto NÃO é desenhado na TV** (Peek, 05/12 — D-141): o estilo computado fica certo, mas a TV mostra o elemento sem recorte. Para "janelas" use `overflow: hidden` + `border-radius` num contêiner (é o que os cards fazem).
- Cores em **hex** ou `rgba(r, g, b, a)` **com vírgulas** (sem `rgb(r g b / a)`, sem `#RRGGBBAA` — Chrome 62). Gradiente para transparente: use a mesma cor com alfa 0 (`transparent` puxa para o cinza).
- Sem rolagem nativa: listas e páginas rolam por `transform: translate3d` (`App.Scroller`, carrosséis, modal de leitura).

### 5.2 Animação e exceções documentadas
- Animar **apenas `transform` e `opacity`**. Sem animar `width/height/top/left/margin/box-shadow/background` em massa. Troca de tema é instantânea.
- Foco: anel em `::after` com `opacity` (D-05); a TV não tem `:focus` confiável — estado sempre por `.is-focused`.
- **Exceções aceitas (medidas na TV a 60 fps em 30/11):**
  1. Card de **Continuar Assistindo** anima `width` 240→534 (D-06/D-87) e o card **editorial** 520→780.
  2. **`clip-path`** animado no menu lateral (60 fps). A **expansão do Peek** é só transform (janela escala + view em contra-escala, D-142); `width/height` animados na janela travavam a TV (~1 s por expansão, 05/12).
- ⚠ **`border-radius` + `overflow:hidden` com filhos compostos custa muito na TV** quando o contêiner anima (máscara): medido ~1 s de bloqueio por expansão do Peek contra ~150 ms sem o canto. Tire o canto durante a animação.
- ⚠ **Camadas compostas custam memória de vídeo:** `translate3d`/`will-change` criam uma camada cada (o `.focusable` tem `translate3d(0,0,0)`). Em telas sobrepostas (Peek sobre a Home) isso somou ~250 MB e derrubou o app — achate o que está em repouso e desmonte o que sai de vista (D-143). Medir com o domínio `LayerTree` do DevTools.
- ⚠ **Transição de `opacity` em bloco grande não composto (ex.: texto da view 0.8 ↔ 1) cria uma camada durante a animação e a desfaz no fim** → a TV redesenha o contêiner inteiro (cartão de 1652×1080 + fundo ampliado): bloqueios de 1–2,4 s por troca de cartão no Peek (05/12, D-144). Não mude opacidade de blocos grandes a cada navegação; atenue o contêiner que já é composto.
- ⚠ **Imagens enormes:** nunca pedir `original` ao TMDB (até 3840×2160 — segundos para decodificar na TV). Máximo `w1280` para fundos. Ampliar imagem em qualidade alta (padrão) faz a TV reamostrar em software ao decodificar (1280→1920: 200–670 ms por arte); onde a arte é pintada com frequência (Peek) use `image-rendering: -webkit-optimize-contrast` — decodifica no tamanho original (~110 ms) (D-145).
- ⚠ **Navegação rápida:** trabalho adiado com um único `setTimeout` reiniciado a cada toque nunca roda enquanto o usuário segura a tecla e vem todo de uma vez quando ele para (2,6 s medidos). Faça em etapas curtas canceláveis e solte o que saiu de vista a cada toque (D-145).
  3. Parallax do Hero (transform) e painel por opacity (D-93/D-94) — 60 fps.
- Exceção nova só com medição na TV (console remoto, `tools/tv-console.js`) e registro no HANDOFF.

## 6. Pacote e TV

- Build: `node tools/build-tv.js` → `build/tv` (`App.Config.dev = false`, `webapis.js`, `config.xml`, ícone 512×423). Pacote: `tizen package -t wgt -s <perfil ATIVO> -- build\tv` — conferir o perfil ativo em `C:\tizen-studio-data\profile\profiles.xml` e desconfiar do aviso "Not found tizen signature file" (gera .wgt sem assinatura → `install failed[118012]`).
- O .wgt sai com o nome do app ("TV Piancó.wgt"): renomear **sem espaço/acento** antes de `tizen install -n <arquivo> -t UN50NU7100`; depois `tizen run -p StrmJfTv01.StreamingTV -t UN50NU7100`. O id do app não muda (trocar instalaria outro app).
- `tools/` e `js/secrets.example.js` nunca vão para a TV; `js/secrets.js` vai (do dono — não ler).

## 7. Checklist (antes de encerrar qualquer etapa)

1. **Parser ES2017** (pega sintaxe nova e vírgula final em chamadas) — com `acorn` instalado numa pasta de ferramentas **fora do projeto** (nunca `npm install` no repositório):
   ```bash
   # script check.js: acorn.parse(src, { ecmaVersion: 2017, sourceType: 'script' })
   #                  + tokens ',' seguidos de ')' = vírgula final proibida
   node <pasta-de-ferramentas>/check.js $(find js -name "*.js" ! -name 'secr*' | sort)
   ```
   (o arquivo de segredos fica de fora por regra do CLAUDE.md.)
2. **Varredura por grep** (resultado aceitável: só comentários):
   ```bash
   grep -rnE "\?\.|\?\?|\{\s*\.\.\.|^\s*(import|export) |type=\"module\"|\.padStart\(|\.padEnd\(|\.finally\(|\.flat\(|\.flatMap\(|Object\.fromEntries|async |await " js index.html --include=*.js --include=*.html | grep -v "^js/secr"
   grep -nE "display:\s*grid|grid-template|[^-]gap:|backdrop-filter|::placeholder|:is\(|:where\(|:has\(|aspect-ratio|\binset:|#[0-9A-Fa-f]{8}\b|var\(--[a-z0-9-]+,\s" css/*.css
   grep -nE "#[0-9A-Fa-f]{3,6}\b" css/components.css css/screens.css   # hex solto: só tokens.css pode
   ```
3. Abrir no Chrome do PC, navegar só pelo teclado, console sem erros, temas claro e escuro (tela Design System).
4. Mexeu em `js/services/`? Testar no Jellyfin real de testes do dono (`http://localhost:8096`, Jellyfin 12.4). Servidor falso aposentado (D-106).
5. Mexeu em animação/desempenho? Medir na TV (`tools/tv-console.js`, rAF).
6. Atualizar o HANDOFF.
