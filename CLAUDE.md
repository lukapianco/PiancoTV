# CLAUDE.md — Cliente Jellyfin para Smart TV Samsung (Tizen 4.0)

Cliente de streaming personalizado para **Jellyfin**, rodando como Web App na Samsung **UNU7100 (Tizen 4.0, Chromium 56)**.
Stack: **HTML5 + CSS3 + JavaScript Vanilla**. Sem frameworks, sem bundler obrigatório, sem ES Modules.

Nome do app: **TV Piancó** (logo SVG em `js/core/icons.js`).
Estética: fluidez cinematográfica do **Apple TV** + pôsteres limpos/calendário da **Crunchyroll**; marca verde `#194B32` + verde-claro `#D0E4AE` (papéis invertem por tema; sobre mídia usar `--media-accent`).

---

## 1. Leitura obrigatória (antes de QUALQUER alteração)

Na ordem, no início de toda sessão/tarefa:

1. **`.ai/HANDOFF.md`** — estado atual, fase em andamento, decisões já tomadas, próximos passos.
2. **`.ai/01-TIZEN-CONSTRAINTS.md`** — o que o Chromium 56 aceita e o que é PROIBIDO.

Consultas obrigatórias por tipo de tarefa:

| Vai mexer em…                              | Leia antes                     |
|--------------------------------------------|--------------------------------|
| Qualquer CSS (criar/editar)                | `.ai/02-DESIGN-SYSTEM.md`      |
| Qualquer tela, componente ou interação     | `.ai/04-SCREENS-SPEC.md`       |
| Estrutura de pastas, módulos, input, dados | `.ai/03-ARCHITECTURE.md`       |

Se a especificação não cobre o caso, **não invente silenciosamente**: escolha a solução mais simples coerente com os docs e registre a decisão em `HANDOFF.md` (seção "Decisões").

## 2. Regras invioláveis

- **PROIBIDO** instalar/usar frameworks ou libs de UI: React, Vue, Next.js, Svelte, Tailwind, jQuery, Bootstrap etc.
- **PROIBIDO** `npm install` de dependências de runtime. A aplicação roda abrindo `index.html` direto (file:// ou servidor estático).
- **PROIBIDO** sintaxe incompatível com Chromium 56 (`?.`, `??`, spread de objeto `{...obj}`, `import/export`, `<script type="module">`, CSS Grid, `gap` em flex etc.). Lista completa em `.ai/01-TIZEN-CONSTRAINTS.md`.
- Todo módulo JS é uma **IIFE** registrada em `window.App` (ver `.ai/03-ARCHITECTURE.md`).
- Todo elemento navegável tem `.focusable` e recebe `.is-focused` via JS. Nunca depender de `:focus`/mouse.
- Animar apenas `transform` e `opacity` (exceções documentadas no Design System).
- Cores, raios, espaçamentos, tipografia e durações **somente via tokens** de `css/tokens.css`. Nada de hex solto em `components.css`/`screens.css`.
- Novo arquivo JS ⇒ adicionar a tag `<script>` na ordem correta em `index.html` **e** registrar em `HANDOFF.md`.
- Componente ou token novo/alterado ⇒ **atualizar a tela Design System** (`js/screens/designSystem.js`) na mesma etapa. Ela é a referência visual viva do projeto (abrir com `index.html#design-system`).
- Tema padrão é o **claro** (`data-theme="light"`).
- **`js/secrets.js` é do dono do projeto** (chave do TMDB). NUNCA ler, editar, imprimir, copiar nem incluir o conteúdo em logs, docs ou commits — o acesso está bloqueado em `.claude/settings.json` (e comandos que citam o nome do arquivo também são barrados). O app lê `App.Secrets.tmdbKey` em tempo de execução; nos testes o app usa a chave real em tempo de execução (sem o Claude abri-la). Modelo vazio: `js/secrets.example.js`. Em testes no navegador, mascarar `api_key=` nas URLs registradas.

## 3. Convenções

- Identificadores, nomes de arquivos e classes CSS: **inglês** (`camelCase` em JS, `kebab-case` em CSS, BEM leve: `.card`, `.card__title`, `.card--wide`).
- Textos visíveis na UI: **português do Brasil**.
- Comentários: português, curtos, explicando o "porquê".
- Estados CSS com prefixo `is-`/`has-` (`.is-focused`, `.is-open`, `.is-expanded`, `.has-progress`).
- Chaves de `localStorage` com prefixo `app.` (ex.: `app.theme`, `app.lastProfileId`).

## 4. Validação antes de encerrar uma etapa

1. Abrir `index.html` no Chrome desktop e navegar **só pelo teclado** (setas/WASD, Enter, Esc/Backspace).
2. Console sem erros.
3. Rodar a varredura de sintaxe proibida (comando em `.ai/01-TIZEN-CONSTRAINTS.md`, seção "Checklist") e corrigir qualquer ocorrência.
4. Conferir tema claro **e** escuro (a tela Design System alterna os dois e mostra todos os componentes).
5. Mexeu na camada de dados (`js/services/`)? Testar no **Jellyfin real de testes do dono** (`http://localhost:8096` nesta máquina = `http://192.168.1.167:8096` na rede; servidor "pianco", Jellyfin 12.4). **Não há mais servidor falso** (D-106): `tools/fake-jellyfin.js` está aposentado e não deve ser estendido. A pasta `tools/` é só de desenvolvimento (Node puro, sem dependências) e nunca vai para a TV.

## 5. Ao concluir uma etapa — SEMPRE atualizar `.ai/HANDOFF.md`

Adicionar uma entrada no topo do "Log de sessões" contendo:

- Fase/etapa e data.
- **Arquivos criados** e **arquivos alterados** (caminhos).
- **O que funciona** (testado) e **o que ainda não funciona / limitações conhecidas**.
- **Decisões** tomadas que não estavam nos docs.
- **Próximos passos** objetivos para o próximo chat.

Também atualizar o bloco "Status atual" e marcar o roadmap. Uma etapa sem HANDOFF atualizado **não está concluída**.
