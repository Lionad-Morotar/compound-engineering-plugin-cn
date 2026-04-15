---
title: 将 Cursor CLI 添加为目标提供方
type: feat
date: 2026-02-12
---

# 将 Cursor CLI 添加为目标提供方

## 概述

在转换器 CLI 中将 `cursor` 添加为第四个目标提供方，与 `opencode`、`codex` 和 `droid` 并列。这将为 `convert` 和 `install` 命令启用 `--to cursor`，将 Claude Code 插件转换为 Cursor 兼容格式。

Cursor CLI (`cursor-agent`) 于 2025 年 8 月发布，支持规则 (`.mdc`)、命令 (`.md`)、skill (`SKILL.md` 标准) 和 MCP 服务器 (`.cursor/mcp.json`)。从 Claude Code 进行映射非常直接，因为 Cursor 采用了开放的 SKILL.md 标准，并且具有类似的命令格式。

## 组件映射

| Claude Code | Cursor 等效项 | 说明 |
|---|---|---|
| `agents/*.md` | `.cursor/rules/*.mdc` | 智能体变为 "Agent Requested" 规则 (`alwaysApply: false`，设置 `description`)，以便 AI 按需激活，而不是淹没上下文 |
| `commands/*.md` | `.cursor/commands/*.md` | 纯 Markdown 文件；Cursor 命令不支持 frontmatter -- 描述变为 Markdown 标题 |
| `skills/*/SKILL.md` | `.cursor/skills/*/SKILL.md` | **相同标准** -- 直接复制 |
| MCP 服务器 | `.cursor/mcp.json` | 相同 JSON 结构 (`mcpServers` 键)，兼容格式 |
| `hooks/` | 无等效项 | Cursor 没有 hook 系统；发出 `console.warn` 并跳过 |
| `.claude/` 路径 | `.cursor/` 路径 | 需要内容重写 |

### 关键设计决策

**1. 智能体使用 `alwaysApply: false` (Agent Requested 模式)**

有 29 个智能体，如果设置 `alwaysApply: true`，将会淹没每个 Cursor 会话的上下文。相反，智能体变为 "Agent Requested" 规则：`alwaysApply: false` 并填充 `description` 字段。Cursor 的 AI 读取描述，仅在相关时激活规则 -- 与 Claude Code 智能体按需调用相匹配。

**2. 命令是纯 Markdown (无 frontmatter)**

Cursor 命令 (`.cursor/commands/*.md`) 是简单的 Markdown 文件，文件名即命令名。与 Claude Code 命令不同，它们不支持 YAML frontmatter。转换器将描述作为前导 Markdown 注释发出，然后是命令主体。

**3. 扁平化的命令名及去重**

Cursor 使用扁平命令名（无命名空间）。`workflows:plan` 变为 `plan`。如果两个命令扁平化为相同名称，`uniqueName()` 模式（来自 codex 转换器）会追加 `-2`、`-3` 等。

### 规则 (`.mdc`) Frontmatter 格式

```yaml
---
description: "What this rule does and when it applies"
globs: ""
alwaysApply: false
---
```

- `description` (string): AI 用于判断相关性 -- 映射自智能体 `description`
- `globs` (string): 自动附加的逗号分隔文件模式 -- 转换后的智能体留空
- `alwaysApply` (boolean): 设置为 `false` 表示 Agent Requested 模式

### MCP 服务器 (`.cursor/mcp.json`)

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

同时支持本地（基于命令）和远程（基于 URL）服务器。为远程服务器透传 `headers`。

## 验收标准

- [x] `bun run src/index.ts convert --to cursor ./plugins/compound-engineering` 生成有效的 Cursor 配置
- [x] 智能体转换为 `.cursor/rules/*.mdc`，`alwaysApply: false` 且 `description` 已填充
- [x] 命令转换为 `.cursor/commands/*.md`，纯 Markdown（无 frontmatter）
- [x] 扁平化后冲突的命令名已去重 (`plan`、`plan-2` 等)
- [x] skill 复制到 `.cursor/skills/`（相同格式）
- [x] MCP 服务器写入 `.cursor/mcp.json`，并备份现有文件
- [x] 内容转换将 `.claude/` 和 `~/.claude/` 路径重写为 `.cursor/` 和 `~/.cursor/`
- [x] `/workflows:plan` 转换为 `/plan`（扁平命令名）
- [x] `Task agent-name(args)` 转换为自然语言 skill 引用
- [x] 包含 hook 的插件发出 `console.warn` 提示不支持 hook
- [x] writer 不会双重嵌套 `.cursor/.cursor/`（遵循 droid writer 模式）
- [x] `model` 和 `allowedTools` 字段静默丢弃（无 Cursor 等效项）
- [x] 转换器和 writer 测试通过
- [x] 现有测试仍通过 (`bun test`)

## 实现

### 第一阶段：类型

**创建 `src/types/cursor.ts`**

```typescript
export type CursorRule = {
  name: string
  content: string  // 完整的 .mdc 文件，含 YAML frontmatter
}

export type CursorCommand = {
  name: string
  content: string  // 纯 Markdown（无 frontmatter）
}

export type CursorSkillDir = {
  name: string
  sourceDir: string
}

export type CursorBundle = {
  rules: CursorRule[]
  commands: CursorCommand[]
  skillDirs: CursorSkillDir[]
  mcpServers?: Record<string, {
    command?: string
    args?: string[]
    env?: Record<string, string>
    url?: string
    headers?: Record<string, string>
  }>
}
```

### 第二阶段：转换器

**创建 `src/converters/claude-to-cursor.ts`**

核心函数：

1. **`convertClaudeToCursor(plugin, options)`** -- 主入口
   - 通过 `convertAgentToRule()` 将每个智能体转换为 `.mdc` 规则
   - 通过 `convertCommand()` 转换每个命令（包括 `disable-model-invocation` 命令）
   - 将 skill 作为目录引用透传
   - 将 MCP 服务器转换为 JSON 兼容对象
   - 如果 `plugin.hooks` 有条目，发出 `console.warn`

2. **`convertAgentToRule(agent, usedNames)`** -- 智能体 -> `.mdc` 规则
   - Frontmatter 字段：`description`（来自智能体描述）、`globs: ""`、`alwaysApply: false`
   - 主体：应用内容转换后的智能体主体
   - 如果存在，前置能力部分
   - 通过 `uniqueName()` 去重名称
   - 静默丢弃 `model` 字段（无 Cursor 等效项）

3. **`convertCommand(command, usedNames)`** -- 命令 -> 纯 `.md`
   - 扁平化命名空间：`workflows:plan` -> `plan`
   - 通过 `uniqueName()` 去重扁平化名称
   - 输出为纯 Markdown：描述作为 `<!-- description -->` 注释，然后是主体
   - 如果存在 `argument-hint`，将其作为 `## Arguments` 部分包含
   - 主体：应用 `transformContentForCursor()` 转换
   - 静默丢弃 `allowedTools`（无 Cursor 等效项）

4. **`transformContentForCursor(body)`** -- 内容重写
   - `.claude/` -> `.cursor/` 和 `~/.claude/` -> `~/.cursor/`
   - `Task agent-name(args)` -> `Use the agent-name skill to: args`（与 codex 相同）
   - `/workflows:command` -> `/command`（扁平斜杠命令）
   - `@agent-name` 引用 -> `the agent-name rule`（使用 codex 的后缀匹配模式）
   - 跳过文件路径（包含 `/`）和常见非命令模式

5. **`convertMcpServers(servers)`** -- MCP 配置
   - 将每个 `ClaudeMcpServer` 条目映射为 Cursor 兼容 JSON
   - 透传：`command`、`args`、`env`、`url`、`headers`
   - 丢弃 `type` 字段（Cursor 从 `command` 与 `url` 推断传输方式）

### 第三阶段：Writer

**创建 `src/targets/cursor.ts`**

输出结构：

```
.cursor/
├── rules/
│   ├── agent-name-1.mdc
│   └── agent-name-2.mdc
├── commands/
│   ├── command-1.md
│   └── command-2.md
├── skills/
│   └── skill-name/
│       └── SKILL.md
└── mcp.json
```

核心函数：`writeCursorBundle(outputRoot, bundle)`

- `resolveCursorPaths(outputRoot)` -- 检测路径是否已以 `.cursor` 结尾，以避免双重嵌套（遵循 `src/targets/droid.ts:31-50` 的 droid writer 模式）
- 将规则写入 `rules/` 目录作为 `.mdc` 文件
- 将命令写入 `commands/` 目录作为 `.md` 文件
- 通过 `copyDir()` 将 skill 目录复制到 `skills/`
- 通过 `writeJson()` 写入 `mcp.json`，并为现有文件使用 `backupFile()`

### 第四阶段：接入 CLI

**修改 `src/targets/index.ts`**

```typescript
import { convertClaudeToCursor } from "../converters/claude-to-cursor"
import { writeCursorBundle } from "./cursor"
import type { CursorBundle } from "../types/cursor"

// 添加到 targets:
cursor: {
  name: "cursor",
  implemented: true,
  convert: convertClaudeToCursor as TargetHandler<CursorBundle>["convert"],
  write: writeCursorBundle as TargetHandler<CursorBundle>["write"],
},
```

**修改 `src/commands/convert.ts`**

- 更新 `--to` 描述：`"Target format (opencode | codex | droid | cursor)"`
- 添加到 `resolveTargetOutputRoot`：`if (targetName === "cursor") return path.join(outputRoot, ".cursor")`

**修改 `src/commands/install.ts`**

- 与 convert.ts 相同的两个更改

### 第五阶段：测试

**创建 `tests/cursor-converter.test.ts`**

测试用例（使用内联 `ClaudePlugin` fixtures，遵循 codex 转换器测试模式）：

- 智能体转换为带有 `.mdc` frontmatter 的规则（`alwaysApply: false`，`description` 已填充）
- 描述为空的智能体获得默认描述文本
- 带有 capabilities 的智能体将其前置到主体
- 智能体 `model` 字段静默丢弃
- 主体为空的智能体获得默认主体文本
- 命令转换后名称扁平化 (`workflows:plan` -> `plan`)
- 扁平化后命令名冲突已去重 (`plan`、`plan-2`)
- `disable-model-invocation` 命令仍被包含
- 命令 `allowedTools` 静默丢弃
- 带有 `argument-hint` 的命令获得 Arguments 部分
- skill 作为目录引用透传
- MCP 服务器转换为 JSON 配置（本地和远程）
- 远程服务器的 MCP `headers` 透传
- 内容转换：`.claude/` 路径 -> `.cursor/`
- 内容转换：`~/.claude/` 路径 -> `~/.cursor/`
- 内容转换：`Task agent(args)` -> 自然语言
- 内容转换：斜杠命令扁平化
- 存在 hook -> 发出 `console.warn`
- 零智能体插件生成空规则数组
- 仅含 skill 的插件正常工作

**创建 `tests/cursor-writer.test.ts`**

测试用例（使用临时目录，遵循 droid writer 测试模式）：

- 完整 bundle 写入规则、命令、skill、mcp.json
- 规则作为 `.mdc` 文件写入 `rules/` 目录
- 命令作为 `.md` 文件写入 `commands/` 目录
- skill 复制到 `skills/` 目录
- MCP 配置作为有效 JSON 写入 `mcp.json`
- 覆盖前备份现有 `mcp.json`
- 输出根目录已以 `.cursor` 结尾时不会双重嵌套
- 空 bundle（无规则、命令、skill 或 MCP）不产生输出

### 第六阶段：文档

**创建 `docs/specs/cursor.md`**

将 Cursor CLI 规范记录为参考，遵循 `docs/specs/codex.md` 模式：

- 规则格式（`.mdc`，含 `description`、`globs`、`alwaysApply` frontmatter）
- 命令格式（纯 Markdown，无 frontmatter）
- skill 格式（相同 SKILL.md 标准）
- MCP 服务器配置（`.cursor/mcp.json`）
- CLI 权限（`.cursor/cli.json` -- 仅供参考，不转换）
- 配置文件位置（项目级与全局）

**更新 `README.md`**

在 CLI 使用部分将 `cursor` 添加到支持的目标中。

## 我们不会做的事

- 不转换 hook（Cursor 没有 hook 系统 -- 警告并跳过）
- 不生成 `.cursor/cli.json` 权限（用户特定，非插件范围）
- 不创建 `AGENTS.md`（Cursor 原生读取它，但不是插件转换的一部分）
- 不智能使用 `globs` 字段（需要分析智能体内容来猜测文件模式）
- 不添加同步支持（后续任务）
- 不转换复制的 SKILL.md 文件内部的内容（已知限制 -- skill 可能内部引用 `.claude/` 路径）
- 不在写入前清除旧输出（与现有目标行为一致 -- 重新运行会累积）

## 复杂度评估

这是一个**中等变更**。转换器架构已有三个现有目标，因此这主要是遵循模式。关键新颖之处在于：

1. `.mdc` frontmatter 格式（与所有其他目标不同）
2. 智能体映射到 "规则" 而非直接等效项
3. 命令是纯 Markdown（无 frontmatter），与其他目标不同
4. 扁平化命令命名空间需要去重

skill 在各平台间相同，这大大简化了事情。MCP 配置几乎是 1:1。

## 参考

- Cursor 规则：`.cursor/rules/*.mdc`，含 `description`、`globs`、`alwaysApply` frontmatter
- Cursor 命令：`.cursor/commands/*.md`（纯 Markdown，无 frontmatter）
- Cursor skill：`.cursor/skills/*/SKILL.md`（开放标准，与 Claude Code 相同）
- Cursor MCP：`.cursor/mcp.json`，含 `mcpServers` 键
- Cursor CLI：`cursor-agent` 命令（2025 年 8 月发布）
- 现有 codex 转换器：`src/converters/claude-to-codex.ts`（含 `uniqueName()` 去重模式）
- 现有 droid writer：`src/targets/droid.ts`（含双重嵌套防护模式）
- 现有 codex 计划：`docs/plans/2026-02-08-feat-convert-local-md-settings-for-opencode-codex-plan.md`
- 目标提供方检查清单：`AGENTS.md` 中的 "Adding a New Target Provider" 部分
