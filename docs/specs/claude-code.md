# Claude Code 插件规范

Last verified: 2026-01-21

## 主要来源

```
https://docs.claude.com/en/docs/claude-code/plugins-reference
https://docs.claude.com/en/docs/claude-code/hooks
https://docs.claude.com/en/docs/claude-code/slash-commands
https://docs.claude.com/en/docs/claude-code/skills
https://docs.claude.com/en/docs/claude-code/plugin-marketplaces
```

## 插件布局与文件位置

- 插件根目录包含 `.claude-plugin/plugin.json` 以及可选的默认目录，如 `commands/`、`agents/`、`skills/`、`hooks/`，外加插件根目录下的 `.mcp.json` 和 `.lsp.json`。 citeturn2view7
- `.claude-plugin/` 目录仅存放清单；组件目录（commands/agents/skills/hooks）必须位于插件根目录，而非 `.claude-plugin/` 内部。 citeturn2view7
- 参考表格列出了默认位置，并注明 `commands/` 是 skill 的遗留存放位置；新 skill 应放在 `skills/<name>/SKILL.md`。 citeturn2view7

## 清单 schema（`.claude-plugin/plugin.json`）

- `name` 为必填项，必须是 kebab-case，不能包含空格。 citeturn2view8
- 元数据字段包括 `version`、`description`、`author`、`homepage`、`repository`、`license` 和 `keywords`。 citeturn2view8
- 组件路径字段包括 `commands`、`agents`、`skills`、`hooks`、`mcpServers`、`outputStyles` 和 `lspServers`。这些可以是字符串或数组，hooks/MCP/LSP 也可以是内联对象。 citeturn2view8turn2view9
- 自定义路径补充默认值，不会替换默认值，且所有路径必须相对于插件根目录并以 `./` 开头。 citeturn2view9

## Commands（斜杠命令）

- 命令文件是带有 frontmatter 的 Markdown。支持的 frontmatter 包括 `allowed-tools`、`argument-hint`、`description`、`model` 和 `disable-model-invocation`，每个都有文档化的默认值。 citeturn6search0

## Skills（`skills/<name>/SKILL.md`）

- Skills 是包含 `SKILL.md`（以及可选支持文件）的目录。插件安装时会自动发现 skills 和 commands。 citeturn2view7
- Skills 可以通过 `/<skill-name>` 调用，并存储在 `~/.claude/skills` 或 `.claude/skills`（项目级）；插件也可以自带 skills。 citeturn12view0
- Skill frontmatter 示例包括 `name`、`description` 和可选的 `allowed-tools`。 citeturn12view0

## Agents（`agents/*.md`）

- Agents 是带有 frontmatter（如 `description` 和 `capabilities`）的 Markdown 文件，外加描述何时调用该智能体的内容。 citeturn2view7

## Hooks（`hooks/hooks.json` 或内联）

- Hooks 可以通过 `hooks/hooks.json` 或清单内联提供。Hooks 按 event → matcher → hook list 组织。 citeturn2view7
- 插件 hooks 在启用时与用户和项目 hooks 合并，匹配的 hooks 并行运行。 citeturn1search0
- 支持的事件包括 `PreToolUse`、`PostToolUse`、`PostToolUseFailure`、`PermissionRequest`、`UserPromptSubmit`、`Notification`、`Stop`、`SubagentStart`、`SubagentStop`、`Setup`、`SessionStart`、`SessionEnd` 和 `PreCompact`。 citeturn2view7
- Hook 类型包括 `command`、`prompt` 和 `agent`。 citeturn2view7
- Hooks 可以使用 `${CLAUDE_PLUGIN_ROOT}` 引用插件文件。 citeturn1search0

## MCP servers

- 插件可以在 `.mcp.json` 中定义 MCP servers，或在清单的 `mcpServers` 下内联定义。配置包括 `command`、`args`、`env` 和 `cwd`。 citeturn2view7turn2view10
- 插件 MCP servers 在启用时自动启动，并作为标准 MCP 工具出现。 citeturn2view10

## LSP servers

- LSP servers 可以在 `.lsp.json` 中定义，或在清单中内联定义。必填字段包括 `command` 和 `extensionToLanguage`，可选设置包括 transport、args、env 和 timeouts。 citeturn2view7turn2view10

## 插件缓存与路径限制

- Claude Code 会将插件文件复制到缓存目录，而不是就地使用。插件无法访问复制根目录之外的路径（例如 `../shared-utils`）。 citeturn2view12
- 要访问外部文件，请在插件目录内使用符号链接，或重新调整市场结构，使插件根目录包含共享文件。 citeturn2view12

## 市场 schema（`.claude-plugin/marketplace.json`）

- 市场 JSON 文件列出插件，并包含市场元数据字段和 `plugins` 数组。 citeturn8view2
- 每个插件条目至少包含 `name` 和 `source`，还可以包含额外的清单字段。 citeturn8view2
