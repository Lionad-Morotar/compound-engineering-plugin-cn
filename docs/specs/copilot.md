# GitHub Copilot 规范（智能体、Skills、MCP）

Last verified: 2026-02-14

## 主要来源

```
https://docs.github.com/en/copilot/reference/custom-agents-configuration
https://docs.github.com/en/copilot/concepts/agents/about-agent-skills
https://docs.github.com/en/copilot/concepts/agents/coding-agent/mcp-and-coding-agent
```

## 配置位置

| 范围 | 路径 |
|-------|------|
| 项目智能体 | `.github/agents/*.agent.md` |
| 项目 skills | `.github/skills/*/SKILL.md` |
| 项目指令 | `.github/copilot-instructions.md` |
| 路径专属指令 | `.github/instructions/*.instructions.md` |
| 项目提示词 | `.github/prompts/*.prompt.md` |
| 组织/企业级智能体 | `.github-private/agents/*.agent.md` |
| 个人 skills | `~/.copilot/skills/*/SKILL.md` |
| 目录指令 | `AGENTS.md`（最近祖先优先） |

## 智能体（.agent.md 文件）

- 自定义智能体是存储在 `.github/agents/` 中的带有 YAML frontmatter 的 Markdown 文件。
- 文件扩展名为 `.agent.md`（或 `.md`）。文件名只能包含：`.`、`-`、`_`、`a-z`、`A-Z`、`0-9`。
- `description` 是唯一必填的 frontmatter 字段。

### Frontmatter 字段

| 字段 | 必填 | 默认值 | 说明 |
|-------|----------|---------|-------------|
| `name` | 否 | 从文件名派生 | 显示名称 |
| `description` | **是** | — | 该智能体做什么 |
| `tools` | 否 | `["*"]` | 工具访问列表。`[]` 禁用所有工具。 |
| `target` | 否 | both | `vscode`、`github-copilot`，或省略以同时支持两者 |
| `infer` | 否 | `true` | 根据任务上下文自动选择 |
| `model` | 否 | 平台默认 | AI 模型（在 IDE 中有效，在 github.com 上可能被忽略） |
| `mcp-servers` | 否 | — | MCP 配置（仅限组织/企业级智能体） |
| `metadata` | 否 | — | 任意键值注解 |

### 字符限制

智能体正文内容限制为 **30,000 字符**。

### 工具名称

| 名称 | 别名 | 用途 |
|------|---------|---------|
| `execute` | `shell`、`Bash` | 运行 shell 命令 |
| `read` | `Read` | 读取文件 |
| `edit` | `Edit`、`Write` | 修改文件 |
| `search` | `Grep`、`Glob` | 搜索文件 |
| `agent` | `Task` | 调用其他智能体 |
| `web` | `WebSearch`、`WebFetch` | 网页访问 |

## Skills（SKILL.md）

- Skills 遵循开放的 SKILL.md 标准（与 Claude Code 和 Cursor 格式相同）。
- 一个 skill 是包含 `SKILL.md` 的目录，外加可选的 `scripts/`、`references/` 和 `assets/`。
- YAML frontmatter 需要 `name` 和 `description` 字段。
- Skills 在 Copilot 判断相关时按需加载。

### 发现位置

| 范围 | 路径 |
|-------|------|
| 项目 | `.github/skills/*/SKILL.md` |
| 项目（Claude 兼容） | `.claude/skills/*/SKILL.md` |
| 项目（自动发现） | `.agents/skills/*/SKILL.md` |
| 个人 | `~/.copilot/skills/*/SKILL.md` |

## MCP（Model Context Protocol）

- MCP 配置通过 GitHub 上的 **Repository Settings > Copilot > Coding agent > MCP configuration** 进行设置。
- 仓库级智能体**不能**内联定义 MCP servers；请改用仓库设置。
- 组织/企业级智能体可以在 frontmatter 中嵌入 MCP server 定义。
- 所有环境变量名称必须使用 `COPILOT_MCP_` 前缀。
- 仅支持 MCP tools（不支持 resources 或 prompts）。

### 配置结构

```json
{
  "mcpServers": {
    "server-name": {
      "type": "local",
      "command": "npx",
      "args": ["package"],
      "tools": ["*"],
      "env": {
        "API_KEY": "COPILOT_MCP_API_KEY"
      }
    }
  }
}
```

### Server 类型

| 类型 | 字段 |
|------|--------|
| Local/stdio | `type: "local"`、`command`、`args`、`tools`、`env` |
| Remote/SSE | `type: "sse"`、`url`、`tools`、`headers` |

## Prompts（.prompt.md）

- 可复用的提示词文件存储在 `.github/prompts/` 中。
- 仅在 VS Code、Visual Studio 和 JetBrains IDE 中可用（github.com 上不可用）。
- 在聊天中通过 `/promptname` 调用。
- 支持变量语法：`${input:name}`、`${file}`、`${selection}`。

## 优先级

1. 仓库级智能体
2. 组织级智能体（`.github-private`）
3. 企业级智能体（`.github-private`）

在仓库内部，目录中的 `AGENTS.md` 文件遵循最近祖先优先的指令规则。
