# Sweat — Limitações Conhecidas e Estado do Roadmap

Este documento registra, de forma honesta e incremental, o que já está implementado, o que ainda falta em relação ao documento `Sweat Hub — Arquitetura, Meta-Harness e Roadmap (1).md` e quais limitações operacionais existem hoje.

> Última atualização: 2026-12-26

---

## 1. Estado por fase do roadmap

| Fase | Versão | Escopo | Estado |
| :---- | :---- | :---- | :---- |
| Fases 1 & 2 | v0.1 | Sweat Agent Hub CLI, fetcher Rust, cache SQLite, Sweat Global, adapters dos 13 targets (incluindo o companion Sweat Harness), binários `sweat`/`sweat-hub`/`sweat-harness`, `import --no-sync`, CI/Release workflows, contrato `--json`/`--yes`/`--no-tty` e exit codes | **Implementado** (com limitações pontuais abaixo) |
| Fase 3 | v0.2 | Sweat Desktop App via Tauri v2 (`src-tauri/`), janela nativa dark, bandeja do sistema, sidecar `sweat ui`, auto-abertura no browser e Dashboard Web completo | **Implementado (Scaffold Tauri v2 + Web UI completa)** (instaladores nativos `.exe`/`.msi`/`.AppImage`/`.dmg` dependem de SDK nativo ou matriz CI em `.github/workflows/release.yml`) |
| Fase 4 | v0.3 | MCP Gateway plugável (`sweat serve`, `sweat mcp search/inspect/call`, `sweat-mcp-image`, backend `mcpfs` opcional) | **Implementado (backend nativo + `generate_image`)** (`sweat serve` stdio/HTTP, `sweat mcp search/inspect/call`, cache SQLite `mcp_tools_cache`, `generate_image` com `--enable-image-tool`; backend opcional Linux FUSE `--backend mcpfs` cai em fallback para `native`) |
| Fase 5 | v0.4 | Sweat Harness completo: workers híbridos, Smart Probing, Smart Hybrid Routing (`--smart-route` / `routing.smart_routing`), Auto-Failover com handoff `git diff`, proxy local `/v1` OpenAI ↔ Anthropic com streaming SSE (`stream: true`) + Dynamic Context Injection, Swarm paralelo via `std.sys.spawn_io` + `git worktree` + `--merge` seguro, Instruction Forge + bundles comunitários (`publish` / `install-profile`), `sweat-mcp-image` e telemetria/rollback/Image Studio na Web UI | **Implementado** (com observações operacionais pontuais descritas abaixo) |

---

## 2. Limitações das Fases 1 & 2 (v0.1)

### Já resolvido nesta entrega
- Os 3 entrypoints dedicados (`sweat.main` -> `./sweat`, `sweat.hub.main` -> `./sweat-hub`, `sweat.harness.main` -> `./sweat-harness`) estão implementados e validados no CI (`.github/workflows/ci.yml`) e no workflow de Release (`.github/workflows/release.yml`).
- `sweat import <agent> --no-sync` está implementado, permitindo importar skills e MCPs para `~/.sweat/global.yaml` sem replicação global imediata.
- `sweat ui` agora abre automaticamente o navegador de forma não bloqueante (`cmd.exe`/`wslview` em WSL, `xdg-open` em Linux gráfico, `open` em macOS, `cmd.exe` no Windows), respeitando `--no-open`, `--no-tty` e `--json` e ignorando falhas silenciosamente em ambientes headless.

### Limitações restantes
- `--yes`/`-y` e `--no-tty` já são aceitos, propagados em `GlobalOpts` e respeitados (incluindo supressão de abertura de browser em `sweat ui`), mas nenhum comando CLI atual faz prompts interativos de confirmação.
- O exit code `2` (rate limit) é exercitado em testes unitários/integração locais com mock 429 (`sweat harness run`, `decode_chat_completion_response`, `decode_generate_image_response`), mas não foi exercitado contra um HTTP 429 real do GitHub.
- O envelope JSON de sucesso é emitido para todos os comandos de curta duração e para a linha de inicialização de `sweat ui --json`, `sweat serve --http --json` e `sweat harness proxy --json`. Eventos HTTP posteriores desses servidores de longa duração não são emitidos como stream JSON em stdout.

### Sweat Global, importação e adaptadores
- `sweat detect` detecta os 13 targets por marcadores/layouts locais no diretório do projeto (`project_dir`) e na raiz global da máquina (`~` quando `~/.sweat` é usado).
- A importação lê skills e MCPs (`command`/`args`/`env`/`url`/`enabled`) em JSON, TOML (Codex/Grok) e YAML (Hermes); opções proprietárias fora desses campos não são preservadas.
- Skills importadas são copiadas para `~/.sweat/packages/<id>` e replicadas por cópia pelos adapters (não há symlinks para `~/.sweat/store/`).
- O merge de configurações preserva conteúdo fora das seções gerenciadas, mas arquivos JSON/TOML/YAML reescritos podem perder comentários fora dessas seções.
- `sweat sync` e `sweat sync --global` não fazem rollback transacional multi-arquivo em caso de falha de I/O no meio da escrita.

### Testes, CI e ambiente
- **Blood (`blood 0.0.23` em WSL2 Ubuntu)**: validado com `blood check` (`ok: check`), `blood lint` (`ok: 0 lint findings`), `blood test` (**58 passed, 0 failed**) e `blood build sweat.main -o ./sweat` + smoke tests de CLI.
- **Rust fetcher (`sweat-fetcher`)**: validado com `cargo test` (**54/54 passed**, 0 warnings, incluindo `generate_image` para Gemini/OpenAI/fal.ai) e binário release `fetcher/target/release/sweat-fetcher.exe`.
- **Web UI (`ui/`)**: validado com `node --check ui/app.js` (0 erros), checagem de IDs DOM/CSS balanceado e suíte mock-DOM cobrindo todos os fluxos de Hub e Harness (incluindo Smart Route e Export PR Bundle).
- **Publicação de release**: `.github/workflows/ci.yml` e `.github/workflows/release.yml` já estão versionados; a publicação das tags `v0.1.0`/`v0.4.0` no GitHub remoto e a submissão efetiva do PR gerado por `sweat harness publish` para o repositório externo `shorastes/sweat-registry` dependem de ação explícita do usuário/mantenedor.

---

## 3. Limitações da Fase 3 (v0.2 — Desktop App & Web UI)

### Já resolvido
- Existe o projeto nativo **Tauri v2** completo em `src-tauri/` (`Cargo.toml`, `tauri.conf.json`, `capabilities/default.json`, ícones, `src-tauri/src/lib.rs` com janela dark `#0A0A0B`, system tray `Open Sweat Hub`/`Quit`, gerenciamento automático do sidecar `sweat ui --port 3333 --no-open` e encerramento limpo sem processos órfãos).
- O workflow `.github/workflows/release.yml` inclui o job matricial `desktop-release` (`linux-x86_64`, `windows-x86_64`, `macos-arm64`) para empacotamento dos instaladores nativos.
- A Web UI (`ui/`) inclui as views **Installed**, **Explore**, **MCPs**, **Agents** (detect/import/sync global em 1 clique), **Sync** (13 targets) e **Harness** (Timeline & Run com Failover visual e Rollback em 2 cliques, Routers & Models com Smart Probing, Instruction Forge e Image Studio).

### Limitações restantes
- **Builds locais de instaladores nativos (`.exe`/`.msi`/`.AppImage`/`.dmg`)**: exigem SDKs nativos do sistema operacional (no Windows, Microsoft C++ Build Tools / MSVC + WebView2; no Linux, WebKitGTK 4.1 + `libayatana-appindicator3-dev`; no macOS, Xcode Command Line Tools). Em ambientes Windows apenas com MinGW/WSL2 (sem MSVC SDK), a compilação dos instaladores Tauri deve ser feita via CI (`release.yml`) ou em máquina com MSVC Build Tools instalado.
- **Auto-update nativo assinado**: o updater Tauri requer chaves privadas de assinatura e endpoint de manifestos de release publicados, ainda não configurados.

---

## 4. Limitações da Fase 4 (v0.3 — MCP Gateway)

O **backend nativo** do MCP Gateway (`src/mcp/gateway.blood`) e a ponte multimodal **`sweat-mcp-image`** estão implementados:
- `sweat serve` (`stdio` padrão e `--http --port 3334 --host 127.0.0.1` com `POST /mcp` e `GET /health`), expondo `sweat_mcp_search`, `sweat_mcp_inspect`, `sweat_mcp_call`, ferramentas upstream `<server>__<tool>` e a ferramenta nativa **`generate_image`** quando `mcp_gateway.enable_image_tool: true` ou `--enable-image-tool` está ativo.
- Comandos sob demanda `sweat mcp search [query] [--refresh]`, `sweat mcp inspect <server>/<tool>` e `sweat mcp call <server>/<tool> [--args '<json>']` com cache SQLite (`mcp_tools_cache`) e cliente upstream JSON-RPC 2.0 real (`stdio` + HTTP/SSE).

### Limitações restantes da Fase 4
- **Backend opcional `--backend mcpfs` (Linux FUSE 3 / `virtio-fs`)**: não implementado por depender de suporte kernel/FUSE exclusivo de Linux; ao passar `--backend mcpfs`, o gateway emite um aviso não fatal em `stderr` e faz fallback automático para o backend `native`.
- Servidores MCP `stdio` upstream são iniciados sob demanda por chamada `tools/list` ou `tools/call` (sem pool persistente de processos filhos entre chamadas).
- O transporte remoto HTTP/SSE cobre troca requisição/resposta JSON, extração de frames `data:` em `text/event-stream` e `Mcp-Session-Id`, mas não mantém streams SSE persistentes bidirecionais (notificações proativas/sampling/elicitation) nem fluxos OAuth 2.1.

---

## 5. Limitações da Fase 5 (v0.4 — Sweat Harness)

Toda a arquitetura core e avançada da Fase 5 está implementada (`/src/harness/{engine,profiles,proxy,swarm}.blood`, `/src/mcp/gateway.blood`, `/src/core/fetcher.blood`, `/src/ui/server.blood`, `fetcher/src/image.rs`, `ui/`):

- **Schema unificado `sweat.yaml`** com round-trip determinístico (`routers`, `workers`, `swarm`, `routing` incluindo `smart_routing: true`, `mcp_gateway`, `image_workers` para `api` e `cli-bridge`).
- **Smart Probing a custo zero** (`sweat harness probe` e `POST /api/harness/probe`), persistindo em SQLite `router_models`.
- **Smart Hybrid Routing a custo zero** (`classify_task_tier` + `is_local_worker`): ativado por `routing.smart_routing: true`, CLI `--smart-route` ou `"smart_route": true` em `POST /api/harness/run`, prioriza workers locais (Ollama / `localhost` / `127.0.0.1` / `:11434`) em tarefas `"mechanical"` (commit messages, formatação, lint, listagem de diretórios, grep, renomeação/boilerplate) e workers cloud em tarefas `"architectural"` (design, arquitetura, debug, race conditions, refactor, auditoria de segurança), preservando toda a cadeia restante como fallback de Auto-Failover.
- **Workers híbridos + Auto-Failover com Handoff `git diff`** (`sweat harness run` / `sweat run` / `POST /api/harness/run`) com suporte a `--proxy-url <url>` injetando `OPENAI_BASE_URL` e `ANTHROPIC_BASE_URL` nos processos filhos `cli-bridge`, persistido em SQLite `harness_runs`.
- **Proxy local de modelos (`/v1`) com tradução OpenAI ↔ Anthropic, Streaming SSE (`stream: true`) e Dynamic Context Injection**: montado automaticamente em `sweat ui` (`http://127.0.0.1:3333/v1`) e disponível standalone via `sweat harness proxy [--port 3333 --host 127.0.0.1]`:
  - `GET /v1/models` (combina `manifest.workers` + SQLite `router_models`);
  - `POST /v1/chat/completions` (OpenAI Chat Completions + Dynamic Context Injection + Smart Hybrid Routing + Auto-Failover + gravação em `harness_runs`; quando `"stream": true`, retorna HTTP 200 `text/event-stream; charset=utf-8` com `Cache-Control: no-cache`, chunks `chat.completion.chunk` segmentados por linha/bloco e `data: [DONE]`);
  - `POST /v1/messages` (Anthropic Messages API traduzida para o mesmo pipeline; quando `"stream": true`, emite a sequência SSE nativa `message_start`, `content_block_start`, `content_block_delta`, `content_block_stop`, `message_delta` e `message_stop`).
- **Motor Universal de Swarm paralelo com isolamento `git worktree` e `--merge` seguro** (`sweat harness swarm <goal> [--tasks "t1;;t2"] [--merge] [--keep-worktrees] [--dry-run]`): provisiona todas as worktrees isoladas em `.sweat-worktrees/<run-id>/<idx>-<worker>` nas branches temporárias `sweat-swarm/<run-id>/<idx>`, lança os processos `cli-bridge` **concorrentemente** via `std.sys.spawn_io` (drenando stdout/stderr e acionando Auto-Failover por subtarefa em caso de falha), captura `git diff` por tarefa, opcionalmente commita e aplica `git merge --no-edit <branch>` no repositório principal com `--merge` (executando `git merge --abort` automaticamente e registrando status `"conflict"` sem corromper o working tree em caso de conflito), persiste em `harness_runs` e limpa worktrees/branches temporárias automaticamente (exceto com `--keep-worktrees`).
- **Ponte multimodal `sweat-mcp-image`**: `generate_image` no `sweat-fetcher` (`gemini`, `openai`, `fal-ai`) + `run_image_worker` (`api` e `cli-bridge`) com proteção estrita contra path traversal dentro de `project_dir`, exposto tanto via MCP (`tools/list` / `tools/call`) quanto via REST (`POST /api/images/generate`, `GET /api/images/view?path=...`) e na aba **Image Studio** da UI.
- **Instruction Forge, Perfis Comunitários & Telemetria/Rollback na Web UI**: 5 templates MIT nativos (`backend`, `frontend`, `devops`, `security`, `blood-sqlite`), geração em `~/.sweat/profiles/<name>.md`, geração de bundle PR-ready para `shorastes/sweat-registry` (`sweat harness publish <name> [--out <dir>]` e `POST /api/harness/publish-bundle` com `registry-entry.json`, `<name>.md` e instruções `gh pr create`), instalação direta de perfis comunitários (`sweat harness install-profile <source_or_id>`), endpoints REST completos (`/api/harness/runs|routers|probe|run|profiles|forge|publish-bundle|rollback`, `/api/images/generate|view`) e rollback protegido por confirmação explícita (`git checkout -- .`).

### Observações operacionais restantes da Fase 5
- **Streaming SSE no proxy local `/v1`**: a emissão SSE chunked (`text/event-stream; charset=utf-8`) é totalmente compatível com clientes OpenAI e Anthropic quando `"stream": true`, segmentando a saída do worker vencedor em chunks válidos após a conclusão do turno de Auto-Failover (ainda sem repasse de tokens em tempo real byte-a-byte diretamente do upstream antes do término do worker).
- **Paralelismo no Swarm**: subtarefas `cli-bridge` executam concorrentemente em processos OS paralelos via `std.sys.spawn_io`; workers `api` e saltos subsequentes de Auto-Failover após falha do worker primário ainda são executados sequencialmente por tarefa.
- **Submissão de PR ao `sweat-registry`**: `sweat harness publish` e `POST /api/harness/publish-bundle` validam e geram o bundle completo (`registry-entry.json` + `<name>.md` + comandos `gh pr create`), deixando o `git push`/`gh pr create` sob revisão explícita do usuário (sem enviar commits automaticamente para repositórios remotos).

---

## 6. Riscos e lacunas transversais

- **Segredos**: chaves de API nunca são gravadas em logs nem serializadas em JSON IPC (`sweat-fetcher` lê apenas o nome da variável de ambiente via `api_key_env` ou `GITHUB_TOKEN` diretamente do ambiente do processo); ainda não existe integração com cofre nativo do sistema operacional (Keychain / Credential Manager / Secret Service).
- **Binário Windows nativo do CLI Blood**: o `sweat-fetcher.exe` foi compilado e testado nativamente no Windows, enquanto o binário CLI Blood (`./sweat`) foi compilado e validado em WSL2 Ubuntu (`blood 0.0.23`), que invoca `sweat-fetcher.exe` com tradução automática de caminhos `/mnt/<drive>/...`. Um `sweat.exe` nativo Windows depende de toolchain LLVM/MSVC Windows para Blood.
- **Ambientes de rede restritos**: proxies corporativos com interceptação TLS/CA customizada não foram testados em laboratório.

---

## 7. Como atualizar este documento

Ao concluir cada fatia:
1. atualizar a tabela de estado por fase;
2. remover ou reduzir a limitação correspondente;
3. adicionar novas limitações descobertas;
4. registrar os comandos de teste executados e o que não foi possível testar.
