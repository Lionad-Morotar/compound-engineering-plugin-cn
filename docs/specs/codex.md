# Codex 规范（配置、提示词、Skills、MCP）

Last verified: 2026-01-21

## 主要来源

```
https://developers.openai.com/codex/config-basic
https://developers.openai.com/codex/config-advanced
https://developers.openai.com/codex/custom-prompts
https://developers.openai.com/codex/skills
https://developers.openai.com/codex/skills/create-skill
https://developers.openai.com/codex/guides/agents-md
https://developers.openai.com/codex/mcp
```

## 配置位置与优先级

- Codex 从 `~/.codex/config.toml` 读取本地设置，CLI 和 IDE 扩展共享该文件。 citeturn2view0
- 配置优先级为：CLI 标志 → profile 值 → `config.toml` 根级别值 → 内置默认值。 citeturn2view0
- Codex 在 `CODEX_HOME`（默认为 `~/.codex`）下存储本地状态，其中包含 `config.toml`。 citeturn4view0

## Profiles 与 providers

- Profiles 在 `[profiles.<name>]` 下定义，通过 `codex --profile <name>` 选择。 citeturn4view0
- 顶层 `profile = "<name>"` 设置默认 profile；CLI 标志可以覆盖它。 citeturn4view0
- Profiles 是实验性的，IDE 扩展不支持。 citeturn4view0
- 可以定义自定义模型 provider，包括 base URL、wire API 和可选 headers，然后通过 `model_provider` 引用。 citeturn4view0

## 自定义提示词（斜杠命令）

- 自定义提示词是存储在 `~/.codex/prompts/` 下的 Markdown 文件。 citeturn3view0
- 自定义提示词需要显式调用，不会通过仓库共享；如需共享或自动调用，请使用 skills。 citeturn3view0
- 提示词在斜杠命令 UI 中通过 `/prompts:<name>` 调用。 citeturn3view0
- 提示词 front matter 支持 `description:` 和 `argument-hint:`。 citeturn3view0turn2view3
- 提示词参数支持 `$1`–`$9`、`$ARGUMENTS`，以及以 `KEY=value` 形式提供的命名占位符如 `$FILE`。 citeturn2view3
- Codex 会忽略 prompts 目录中的非 Markdown 文件。 citeturn2view3

## AGENTS.md 指令

- Codex 在开始任何工作前读取 `AGENTS.md` 文件，并构建组合指令链。 citeturn3view1
- 发现顺序：全局（`~/.codex`，先 `AGENTS.override.md` 再 `AGENTS.md`），然后是从仓库根目录到当前工作目录的项目目录遍历，override > AGENTS > fallback 名称。 citeturn3view1
- Codex 从上到下拼接文件；离工作目录越近的文件出现得越晚，会覆盖前面的指导。 citeturn3view1

## Skills（Agent Skills）

- 一个 skill 是包含 `SKILL.md` 的文件夹，外加可选的 `scripts/`、`references/` 和 `assets/`。 citeturn3view3turn3view4
- `SKILL.md` 使用 YAML front matter，需要 `name` 和 `description`。 citeturn3view3turn3view4
- 必填字段为单行且有长度限制（name ≤ 100 字符，description ≤ 500 字符）。 citeturn3view4
- 启动时，Codex 只加载每个 skill 的名称/描述；完整内容在调用时注入。 citeturn3view3turn3view4
- Skills 可以在 `.agents/skills/` 中限定为仓库范围，并从当前工作目录向上发现到仓库根目录。用户范围的 skills 位于 `~/.agents/skills/`。 citeturn1view1turn1view4
- 推断：一些现有工具和用户设置仍使用 `.codex/skills/` 和 `~/.codex/skills/` 作为遗留兼容路径，但这些位置在当前 OpenAI Codex skills 文档（见上方链接）中未被记录。
- Codex 还支持 admin 范围的 skills，位于 `/etc/codex/skills`，以及 Codex 自带的内置系统 skills。 citeturn1view4
- Skills 可以通过 `/skills` 或 `$skill-name` 显式调用。 citeturn3view3

## MCP（Model Context Protocol）

- MCP 配置位于 `~/.codex/config.toml` 中，CLI 和 IDE 扩展共享。 citeturn3view2turn3view5
- 每个 server 在 `[mcp_servers.<server-name>]` 下配置。 citeturn3view5
- STDIO servers 支持 `command`（必填）、`args`、`env`、`env_vars` 和 `cwd`。 citeturn3view5
- Streamable HTTP servers 支持 `url`（必填）、`bearer_token_env_var`、`http_headers` 和 `env_http_headers`。 citeturn3view5
