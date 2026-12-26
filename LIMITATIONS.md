# Sweat — Limitações Conhecidas e Estado do Roadmap

Este documento registra, de forma honesta e incremental, o que já está implementado, o que ainda falta em relação ao documento `Sweat Hub — Arquitetura, Meta-Harness e Roadmap (1).md` e quais limitações operacionais existem hoje.

> Última atualização: 2026-12-26

---

## 1. Estado por fase do roadmap

| Fase | Versão | Escopo | Estado |
| :---- | :---- | :---- | :---- |
| Fases 1 & 2 | v0.1 | Sweat Agent Hub CLI, fetcher Rust, cache SQLite, Sweat Global, adapters dos 12 targets, contrato `--json`/`--yes`/`--no-tty` e exit codes | **Implementado** (com limitações pontuais abaixo) |
| Fase 3 | v0.2 | Sweat Desktop App via Tauri, bandeja, auto-update, instaladores nativos | **Não implementado** (apenas o modo web `sweat ui` existe) |
| Fase 4 | v0.3 | MCP Gateway plugável (`sweat serve`, `sweat mcp search/inspect/call`, backend `mcpfs` opcional) | **Implementado (backend nativo)** (`sweat serve` stdio/HTTP, `sweat mcp search/inspect/call`, cache SQLite `mcp_tools_cache`; backend opcional `mcpfs` cai em fallback para `native`) |
| Fase 5 | v0.4 | Sweat Harness, workers híbridos, Smart Probing, Swarm, Auto-Failover, Proxy local, Instruction Forge, perfis comunitários, `sweat-mcp-image` | **Implementado (Core Foundation)** (`sweat.yaml` unificado, `sweat harness probe/run/profiles/forge/runs`, `sweat run`, workers `cli-bridge`/`api`, Auto-Failover com `git diff`, SQLite `router_models`/`harness_runs`; proxy local `/v1`, Swarm `git worktree`, `sweat-mcp-image` e telemetria Desktop ainda pendentes) |

---

## 2. Limitações das Fases 1 & 2 (v0.1)

### CLI e contrato agent-friendly

- `--yes`/`-y` e `--no-tty` já são aceitos, propagados em `GlobalOpts` e documentados, mas **nenhum comando atual possui prompts interativos**. Portanto, as flags ainda não alteram comportamento observável; servem como contrato estável para comandos futuros.
- O exit code `2` (rate limit) é derivado de `CoreError.FetcherError` quando `http_status == 429` ou o código contém `rate_limit`/`RATE_LIMITED`. Não foi exercitado contra um 429 real do GitHub; apenas em teste unitário de mapeamento.
- Existe apenas o binário `sweat` com roteamento `sweat hub <cmd>`. Os binários dedicados opcionais `sweat-hub` e `sweat-harness` citados no roadmap ainda não são gerados.
- O envelope JSON de sucesso é emitido para todos os comandos de curta duração e para a linha de inicialização do `sweat ui --json`. Eventos posteriores do servidor web não são convertidos para JSON.
- `sweat ui` não abre navegador automaticamente (`--no-open` é aceito, mas não há abertura de browser implementada); o servidor permanece em primeiro plano até receber atraso/sinal de término.

### Sweat Global e importação

- `sweat detect` detecta os 12 targets apenas por marcadores/layouts locais em dois escopos: diretório do projeto (`project_dir`) e raiz global da máquina (diretório pai de `--home`; `~` quando o home padrão `~/.sweat` é usado).
- A importação reconhece skills em diretórios de skills e MCPs em JSON, TOML (Codex/Grok) e YAML (Hermes). Formatos específicos que não sigam esses layouts podem ser ignorados parcialmente (campos desconhecidos são descartados).
- A importação de MCPs lê `command`/`args`/`env`/`url`/`enabled`; opções específicas de cada cliente que não estejam nesses campos não são preservadas.
- Skills importadas são **copiadas** para `~/.sweat/packages/<id>` e replicadas por cópia pelos adapters. Não há uso de symlinks para `~/.sweat/store/` (o diretório `store/` também não é criado).
- `sweat import` executa sincronização global automática para todos os agentes detectados; não existe ainda um modo de importação sem replicação imediata.
- Configurações remotas de MCP (`url`) são sincronizadas como HTTP nos adapters e agora suportadas pelo gateway nativo via transporte HTTP JSON-RPC 2.0 + extração SSE `data:` (ver limitações pontuais na Seção 4).

### Adaptadores e sync

- Os 12 adapters cobrem os caminhos de instruções, skills, plugins e MCPs descritos no roadmap, incluindo seções gerenciadas em Markdown/TOML/YAML e merge JSON.
- O merge de configurações é textual e determinístico; formatação/comentários fora das seções gerenciadas em JSON/TOML/YAML podem ser reformatados ou perder comentários em arquivos reescritos.
- `sweat sync` e `sweat sync --global` não fazem rollback transacional de múltiplos arquivos: uma falha no meio da escrita pode deixar parte dos arquivos já gravados.

### Testes e ambiente

- A suíte Blood foi executada e validada em WSL Ubuntu (`blood 0.0.23`): `blood check` (`ok: check`), `blood lint` (`ok: 0 lint findings`), `blood test` (`47 passed, 0 failed`) e `blood build sweat.main -o ./sweat`, além dos smoke tests do binário `./sweat` (incluindo `sweat serve`, `sweat mcp`, `sweat harness` e `--help`/`--version --json`). Não foi executado um `sweat.exe` nativo do Windows nesta rodada.
- Os testes Rust do fetcher e a integração real com o GitHub não foram executados nesta rodada.
- A licença OSI MIT (`LICENSE`) e o `README.md` em inglês estão presentes na raiz do repositório; workflows automatizados de release e a publicação da tag `v0.1.0` ainda estão pendentes.

---

## 3. Limitações da Fase 3 (v0.2 — Desktop App)

- Não existe diretório `src-tauri/` nem aplicativo Tauri; portanto não há:
  - janela nativa desktop;
  - bandeja do sistema (*system tray*);
  - auto-update nativo;
  - instaladores `.exe`/`.msi`/`.AppImage`/`.dmg`.
- O modo web local (`sweat ui`) existe e agora inclui a aba de Agentes Detectados com importação em 1 clique e sincronização global via endpoints `GET /api/detect`, `POST /api/import` e `POST /api/sync/global`, mas o empacotamento desktop nativo (Tauri) continua pendente.

---

## 4. Limitações da Fase 4 (v0.3 — MCP Gateway)

O **backend nativo** do MCP Gateway está implementado (`src/mcp/gateway.blood`):
- `sweat serve` (modo `stdio` padrão e modo `--http --port 3334 --host 127.0.0.1` com `POST /mcp` e `GET /health`), expondo as 3 meta-ferramentas economizadoras de tokens (`sweat_mcp_search`, `sweat_mcp_inspect`, `sweat_mcp_call`) e as ferramentas em cache dos servidores habilitados com prefixo `<server>__<tool>`.
- Comandos sob demanda `sweat mcp search [query] [--refresh]`, `sweat mcp inspect <server>/<tool>` (ou `<tool>` único) e `sweat mcp call <server>/<tool> [--args '<json>']` com suporte a `--json`, `--yes`, `--no-tty` e `--global`.
- Cache persistente de schemas em SQLite na tabela `mcp_tools_cache` (`~/.sweat/index.db`).
- Cliente upstream JSON-RPC 2.0 real para servidores `stdio` (com injeção de `McpServer.env` sobre o ambiente herdado) e servidores remotos HTTP (`url`, suportando `application/json`, `text/event-stream` via linhas `data:` e propagação de `Mcp-Session-Id`).

Limitações restantes da Fase 4:
- O backend opcional `--backend mcpfs` (FUSE 3 / `virtio-fs`, Linux-only) não está implementado; ao passar `--backend mcpfs`, o gateway emite um aviso não fatal em `stderr` e faz fallback automático para o backend `native`.
- Servidores MCP `stdio` upstream são iniciados sob demanda a cada chamada `tools/list` ou `tools/call` (sem pool persistente de processos filhos entre chamadas), o que adiciona latência de spawn/handshake em chamadas frequentes.
- O transporte remoto HTTP/SSE cobre troca requisição/resposta JSON e extração de frames `data:` em respostas `text/event-stream` com `Mcp-Session-Id`, mas não mantém streams SSE persistentes bidirecionais (notificações proativas do servidor, sampling/elicitation) nem fluxos OAuth 2.1/headers customizados de autenticação.
- `enable_image_tool` / `sweat-mcp-image` pertencem à Fase 5 e não estão disponíveis.

---

## 5. Limitações da Fase 5 (v0.4 — Sweat Harness)

O **Core Foundation** do Sweat Harness está implementado (`/src/harness/engine.blood`, `/src/harness/profiles.blood`, `/src/core/manifest.blood`, `/src/core/store.blood`, `/src/core/fetcher.blood`, `/src/core/cli.blood`):

- Schema unificado de `sweat.yaml` com parsing e emissão determinística retrocompatível para `routers`, `workers`, `swarm`, `routing`, `mcp_gateway` e `image_workers` (`default` + workers).
- Persistência em SQLite (`~/.sweat/index.db`) com as tabelas `router_models` e `harness_runs`.
- Wrappers IPC Protocol v1 `probe_router` e `chat_completion` integrados ao `sweat-fetcher` (sem envio de segredos em JSON; apenas `api_key_env`).
- **Smart Probing a custo zero** (`sweat harness probe [router_id] [--url <url>] [--api-key-env <ENV>]`), gravando os modelos descobertos em `router_models`.
- **Workers híbridos + Auto-Failover com Handoff** (`sweat harness run <prompt> [--worker <id>] [--profile <name>]` e atalho `sweat run <prompt>`): executa `cli-bridge` (com substituição de `{prompt}`) e `api` (OpenAI-compatible / Ollama), detecta rate-limit/429, payment/402, overloaded/529/503 ou código de saída diferente de zero, captura `git diff` (quando `include_git_diff: true` em repositório Git), monta o contexto de handoff com saída parcial + diff, avança na `default_chain` e grava toda a linha do tempo em `harness_runs`.
- **Instruction Forge e templates open source** (`sweat harness profiles`, `sweat harness forge <name> [--area <area>] [--description <desc>]`): 5 templates nativos inspirados nas melhores práticas MIT do OpenCode (`backend`, `frontend`, `devops`, `security`, `blood-sqlite`) + geração de perfis `.md` em `~/.sweat/profiles/` enriquecidos pelo cache local do registry.
- **Histórico de execuções** (`sweat harness runs [run_id] [--limit N]`) com suporte a `--json`, `--yes`, `--no-tty` e exit code `2` quando a cadeia se esgota por rate limit.

Limitações restantes da Fase 5:

- **Proxy local de modelos (`/v1`)**: ainda não implementado (sem tradução OpenAI ↔ Anthropic em `http://localhost:3333/v1`, sem injeção automática de `OPENAI_BASE_URL`/`ANTHROPIC_BASE_URL` e sem carregamento dinâmico automático de contexto por turno).
- **Swarm multi-agente em paralelo (`git worktree`)**: a seção `swarm:` já é validada e preservada em round-trip no `sweat.yaml`, mas a execução concorrente com isolamento por `git worktree` e revisão/merge pelo orquestrador ainda não está implementada.
- **Ponte multimodal (`sweat-mcp-image` e `image_workers`)**: as seções `mcp_gateway.enable_image_tool` e `image_workers:` já são validadas e preservadas no `sweat.yaml`, mas o servidor MCP `generate_image` e o roteamento para provedores visuais ainda não estão implementados.
- **Telemetria em tempo real no Desktop App (Tauri) / Web UI**: o histórico de runs já está no SQLite (`harness_runs`) e acessível via CLI (`sweat harness runs --json`), porém o painel ao vivo de telemetria, linha do tempo interativa de failover e rollback visual na UI/Tauri ainda estão pendentes.
- **Publicação de perfis comunitários no `sweat-registry`** e geração do binário dedicado `sweat-harness` (atualmente apenas o binário unificado `sweat` com `sweat harness ...` / `sweat run ...` é gerado).

---

## 6. Riscos e lacunas transversais

- **Sem segredos nos testes**: chaves de API nunca são gravadas em logs nem passadas via JSON IPC (`sweat-fetcher` lê apenas o nome da variável de ambiente via `api_key_env`); ainda não existe um cofre dedicado de segredos além de variáveis de ambiente.
- **Windows nativo**: o código Blood usa caminhos POSIX/Windows via `std.path`/`std.sys`, mas a validação desta rodada foi feita em WSL. Comportamentos de pipes/processos do gateway MCP e de `chmod`/scripts de teste merecem validação nativa no Windows.
- **Rede**: operações de rede (registry e futuros routers/MCPs remotos) não foram testadas com proxies corporativos, TLS customizado ou ambientes offline hostis.
- **Compatibilidade de manifesto**: novas seções do `sweat.yaml` (Harness/MCP Gateway) exigirão evolução compatível do schema e testes de round-trip para não descartar configurações do usuário.

---

## 7. Como atualizar este documento

Ao concluir cada fatia:
1. atualizar a tabela de estado por fase;
2. remover ou reduzir a limitação correspondente;
3. adicionar novas limitações descobertas;
4. registrar os comandos de teste executados e o que não foi possível testar.
