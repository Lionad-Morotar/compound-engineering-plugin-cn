# Cursor 规范（Rules、Commands、Skills、MCP）

最后验证时间：2026-02-12

## 主要来源

```
https://docs.cursor.com/context/rules
https://docs.cursor.com/context/rules-for-ai
https://docs.cursor.com/customize/model-context-protocol
```

## 配置位置

| 作用域 | 路径 |
|-------|------|
| 项目规则 | `.cursor/rules/*.mdc` |
| 项目命令 | `.cursor/commands/*.md` |
| 项目 skill | `.cursor/skills/*/SKILL.md` |
| 项目 MCP | `.cursor/mcp.json` |
| 项目 CLI 权限 | `.cursor/cli.json` |
| 全局 MCP | `~/.cursor/mcp.json` |
| 全局 CLI 配置 | `~/.cursor/cli-config.json` |
| 旧版规则 | `.cursorrules`（已弃用） |

## Rules（.mdc 文件）

- 规则是存放在 `.cursor/rules/` 中的 `.mdc` 扩展名的 Markdown 文件。
- 每条规则包含三个 YAML frontmatter 字段：`description`、`globs`、`alwaysApply`。
- 根据 frontmatter 配置，规则有四种激活类型：

| 类型 | `alwaysApply` | `globs` | `description` | 行为 |
|------|:---:|:---:|:---:|---|
| 始终应用 | `true` | 忽略 | 可选 | 每次对话都包含 |
| 自动附加 | `false` | 已设置 | 可选 | 匹配文件在上下文中时包含 |
| 智能体请求 | `false` | 空 | 已设置 | AI 根据描述相关性决定 |
| 手动 | `false` | 空 | 空 | 仅通过 `@rule-name` 提及引入 |

- 优先级：团队规则 > 项目规则 > 用户规则 > 旧版 `.cursorrules` > `AGENTS.md`。

## Commands（斜杠命令）

- 自定义命令是存放在 `.cursor/commands/` 中的 Markdown 文件。
- 命令为纯 markdown，不支持 YAML frontmatter。
- 文件名（不含 `.md`）即为命令名。
- 在聊天界面输入 `/` 即可调用命令。
- 命令支持通过 `$1`、`$2` 等进行参数化传参。

## Skills（智能体 Skill）

- Skill 遵循开放的 SKILL.md 标准，与 Claude Code 和 Codex 相同。
- 一个 skill 是包含 `SKILL.md` 以及可选的 `scripts/`、`references/`、`assets/` 的文件夹。
- `SKILL.md` 使用 YAML frontmatter，必须包含 `name` 和 `description` 字段。
- Skill 可以按仓库作用域放在 `.cursor/skills/`，或按用户作用域放在 `~/.cursor/skills/`。
- 启动时仅加载每个 skill 的名称/描述；完整内容在调用时注入。

## MCP（Model Context Protocol）

- MCP 配置位于 `.cursor/mcp.json`（项目级）或 `~/.cursor/mcp.json`（全局级）。
- 每个服务器配置在 `mcpServers` 键下。
- STDIO 服务器支持 `command`（必需）、`args` 和 `env`。
- 远程服务器支持 `url`（必需）和可选的 `headers`。
- Cursor 根据存在 `command` 还是 `url` 推断传输类型。

示例：

```json
{
  "mcpServers": {
    "server-name": {
      "command": "npx",
      "args": ["-y", "package-name"],
      "env": { "KEY": "value" }
    }
  }
}
```

## CLI（cursor-agent）

- Cursor CLI 于 2025 年 8 月以 `cursor-agent` 形式发布。
- 支持交互模式、无头模式（`-p`）和云端智能体。
- 读取 `.cursor/rules/`、`.cursorrules` 和 `AGENTS.md` 作为指令来源。
- CLI 权限通过 `.cursor/cli.json` 的允许/拒绝列表控制。
- 权限令牌：`Shell(command)`、`Read(path)`、`Write(path)`、`Delete(path)`、`Grep(path)`、`LS(path)`。
