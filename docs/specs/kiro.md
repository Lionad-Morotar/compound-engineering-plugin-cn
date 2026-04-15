# Kiro CLI 规范（Custom Agents、Skills、Steering、MCP、Settings）

最后验证时间：2026-02-17

## 主要来源

```
https://kiro.dev/docs/cli/
https://kiro.dev/docs/cli/custom-agents/configuration-reference/
https://kiro.dev/docs/cli/skills/
https://kiro.dev/docs/cli/steering/
https://kiro.dev/docs/cli/mcp/
https://kiro.dev/docs/cli/hooks/
https://agentskills.io
```

## 配置位置

- 项目级配置：项目根目录的 `.kiro/` 文件夹。
- 没有全局/用户级配置目录 — 所有配置都是项目作用域的。

## 目录结构

```
.kiro/
├── agents/
│   ├── <name>.json              # 智能体配置
│   └── prompts/
│       └── <name>.md            # 智能体提示词文件
├── skills/
│   └── <name>/
│       └── SKILL.md             # Skill 定义
├── steering/
│   └── <name>.md                # 始终开启的上下文文件
└── settings/
    └── mcp.json                 # MCP 服务器配置
```

## 自定义智能体（JSON 配置 + 提示词文件）

- 自定义智能体是 `.kiro/agents/` 中的 JSON 文件。
- 每个智能体都有一个对应的 `.md` 提示词文件，通过 `file://` URI 引用。
- 智能体配置有 14 个可能的字段（见下文）。
- 智能体通过用户选择激活（无自动激活）。
- 转换器仅输出与转换后插件相关的字段子集。

### 智能体配置字段

| 字段 | 类型 | 转换中使用 | 说明 |
|---|---|---|---|
| `name` | string | 是 | 智能体显示名称 |
| `description` | string | 是 | 人类可读的描述 |
| `prompt` | string 或 `file://` URI | 是 | 系统提示词或文件引用 |
| `tools` | string[] | 是（`["*"]`） | 可用工具 |
| `resources` | string[] | 是 | `file://`、`skill://`、`knowledgeBase` URI |
| `includeMcpJson` | boolean | 是（`true`） | 继承项目 MCP 服务器 |
| `welcomeMessage` | string | 是 | 切换智能体时的问候语 |
| `mcpServers` | object | 否 | 每个智能体的 MCP 配置（改用 includeMcpJson） |
| `toolAliases` | Record | 否 | 工具名称重映射 |
| `allowedTools` | string[] | 否 | 自动批准模式 |
| `toolsSettings` | object | 否 | 每个工具的配置 |
| `hooks` | object | 否（未来工作） | 5 种触发器类型 |
| `model` | string | 否 | 模型选择 |
| `keyboardShortcut` | string | 否 | 快速切换快捷键 |

### 智能体配置示例

```json
{
  "name": "security-reviewer",
  "description": "Reviews code for security vulnerabilities",
  "prompt": "file://./prompts/security-reviewer.md",
  "tools": ["*"],
  "resources": [
    "file://.kiro/steering/**/*.md",
    "skill://.kiro/skills/**/SKILL.md"
  ],
  "includeMcpJson": true,
  "welcomeMessage": "Switching to security-reviewer. Reviews code for security vulnerabilities"
}
```

## Skills（SKILL.md 标准）

- Skills 遵循开放的 [Agent Skills](https://agentskills.io) 标准。
- 一个 skill 是包含 `SKILL.md` 以及可选支持文件的文件夹。
- Skills 存放在 `.kiro/skills/` 中。
- `SKILL.md` 使用 YAML frontmatter，包含 `name` 和 `description` 字段。
- Kiro 基于描述匹配按需激活 skill。
- `description` 字段至关重要 — Kiro 用它来决定何时激活该 skill。

### 约束

- Skill 名称：最多 64 个字符，模式 `^[a-z][a-z0-9-]*$`，不允许连续连字符（`--`）。
- Skill 描述：最多 1024 个字符。
- Skill 名称必须与父目录名称一致。

### 示例

```yaml
---
name: workflows-plan
description: Plan work by analyzing requirements and creating actionable steps
---

# Planning Workflow

Detailed instructions...
```

## Steering 文件

- `.kiro/steering/` 中的 Markdown 文件。
- 始终加载到每个智能体会话的上下文中。
- 相当于 Claude 工作流使用的仓库指令文件；在本仓库中 `AGENTS.md` 是权威的，`CLAUDE.md` 可能仅作为兼容性 shim 存在。
- 用于项目范围的指令、编码标准和约定。

## MCP 服务器配置

- MCP 服务器在 `.kiro/settings/mcp.json` 中配置。
- **仅支持 stdio 传输** — `command` + `args` + `env`。
- 不支持 HTTP/SSE 传输（`url`、`headers`）。
- 转换器会跳过仅支持 HTTP 的 MCP 服务器并发出警告。

### 示例

```json
{
  "mcpServers": {
    "playwright": {
      "command": "npx",
      "args": ["-y", "@anthropic/mcp-playwright"]
    },
    "context7": {
      "command": "npx",
      "args": ["-y", "@context7/mcp-server"]
    }
  }
}
```

## Hooks

- Kiro 支持 5 种 hook 触发类型：`agentSpawn`、`userPromptSubmit`、`preToolUse`、`postToolUse`、`stop`。
- Hooks 在智能体 JSON 配置内部配置（不是单独文件）。
- 其中 3/5 的触发器可映射到 Claude Code hooks（`preToolUse`、`postToolUse`、`stop`）。
- MVP 阶段转换器不会转换它们 — 会发出警告。

## 转换中的有损映射

| Claude Code 功能 | Kiro 状态 | 说明 |
|---|---|---|
| `Edit` 工具（精确替换） | 降级 -> `write`（全文件） | Kiro 的 write 会覆盖整个文件 |
| `context: fork` | 丢失 | 没有执行隔离控制 |
| `!`command`` 动态注入 | 丢失 | 不支持 markdown 预处理 |
| `disable-model-invocation` | 丢失 | 没有调用控制 |
| `allowed-tools` 每个 skill | 丢失 | 没有每个 skill 的工具权限范围 |
| `$ARGUMENTS` 插值 | 丢失 | 没有结构化参数传递 |
| Claude hooks | 跳过 | 后续跟进（5 个中有 3 个接近 1:1） |
| HTTP MCP 服务器 | 跳过 | Kiro 仅支持 stdio 传输 |

## 转换期间的覆盖行为

| 内容类型 | 策略 | 理由 |
|---|---|---|
| 生成的智能体（JSON + prompt） | 覆盖 | 是生成的，不是用户编写的 |
| 生成的 skills（来自命令） | 覆盖 | 是生成的，不是用户编写的 |
| 复制的 skills（透传） | 覆盖 | 插件是事实来源 |
| Steering 文件 | 覆盖 | 当存在时从 `AGENTS.md` 生成，否则从 `CLAUDE.md` |
| `mcp.json` | 合并并备份 | 用户可能已添加自己的服务器 |
| 用户创建的智能体/skills | 保留 | 不删除孤立项 |
