# Gemini CLI 规范（GEMINI.md、Commands、Skills、MCP、Settings）

最后验证时间：2026-02-14

## 主要来源

```
https://github.com/google-gemini/gemini-cli
https://geminicli.com/docs/get-started/configuration/
https://geminicli.com/docs/cli/custom-commands/
https://geminicli.com/docs/cli/skills/
https://geminicli.com/docs/cli/creating-skills/
https://geminicli.com/docs/extensions/writing-extensions/
https://google-gemini.github.io/gemini-cli/docs/tools/mcp-server.html
```

## 配置位置

- 用户级配置：`~/.gemini/settings.json`
- 项目级配置：`.gemini/settings.json`
- 对于大多数设置，项目级配置优先于用户级配置。
- GEMINI.md 上下文文件位于项目根目录（类似于 CLAUDE.md）。

## GEMINI.md 上下文文件

- 一个位于项目根目录的 markdown 文件，每次会话都会加载到上下文中。
- 用于项目范围的指令、编码标准和约定。
- 相当于 Claude Code 的 CLAUDE.md。

## 自定义命令（TOML 格式）

- 自定义命令是存放在 `.gemini/commands/` 中的 TOML 文件。
- 命令名由文件路径派生：`.gemini/commands/git/commit.toml` 变为 `/git:commit`。
- 基于目录的命名空间：子目录会创建命名空间命令。
- 每个命令文件包含两个字段：
  - `description`（字符串）：在 `/help` 中显示的一行描述
  - `prompt`（字符串）：发送给大语言模型的提示词
- 支持占位符：
  - `{{args}}` — 用户提供的参数
  - `!{shell}` — shell 命令的输出
  - `@{file}` — 文件内容
- 示例：

```toml
description = "Create a git commit with a good message"
prompt = """
Look at the current git diff and create a commit with a descriptive message.

User request: {{args}}
"""
```

## Skills（SKILL.md 标准）

- 一个 skill 是包含 `SKILL.md` 以及可选支持文件的文件夹。
- Skills 存放在 `.gemini/skills/` 中。
- `SKILL.md` 使用 YAML frontmatter，包含 `name` 和 `description` 字段。
- Gemini 通过 `activate_skill` 工具基于描述匹配按需激活 skill。
- `description` 字段至关重要 — Gemini 用它来决定何时激活该 skill。
- 格式与 Claude Code 的 SKILL.md 标准完全相同。
- 示例：

```yaml
---
name: security-reviewer
description: Review code for security vulnerabilities and OWASP compliance
---

# Security Reviewer

Detailed instructions for security review...
```

## MCP 服务器配置

- MCP 服务器在 `settings.json` 的 `mcpServers` 键下配置。
- 与 Claude Code 使用相同的 MCP 协议；仅配置位置不同。
- 支持 stdio 传输的 `command`、`args`、`env`。
- 支持 HTTP/SSE 传输的 `url`、`headers`。
- 额外的 Gemini 专属字段：`cwd`、`timeout`、`trust`、`includeTools`、`excludeTools`。
- 示例：

```json
{
  "mcpServers": {
    "context7": {
      "url": "https://mcp.context7.com/mcp"
    },
    "playwright": {
      "command": "npx",
      "args": ["-y", "@anthropic/mcp-playwright"]
    }
  }
}
```

## Hooks

- Gemini 支持 hooks：`BeforeTool`、`AfterTool`、`SessionStart` 等。
- Hooks 使用与 Claude Code hooks 不同的格式（基于 matchers）。
- 插件转换器不会转换它们 — 会发出警告。

## Extensions

- Extensions 是用于 Gemini CLI 的可分发包。
- 它们通过自定义工具、hooks 和命令扩展功能。
- 不用于插件转换（与 Claude Code 插件用途不同）。

## Settings.json 结构

```json
{
  "model": "gemini-2.5-pro",
  "mcpServers": { ... },
  "tools": {
    "sandbox": true
  }
}
```

- 插件转换期间仅写入 `mcpServers` 键。
- 其他设置（model、tools、sandbox）是用户专属的，不在转换范围内。
