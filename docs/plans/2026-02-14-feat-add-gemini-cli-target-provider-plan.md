---
title: 将 Gemini CLI 添加为目标提供方
type: feat
status: completed
completed_date: "2026-02-14"
completed_by: "Claude Opus 4.6"
actual_effort: "一次会话内完成"
date: 2026-02-14
---

# 将 Gemini CLI 添加为目标提供方

## 概述

在转换器 CLI 中将 `gemini` 添加为第六个目标提供方，与 `opencode`、`codex`、`droid`、`cursor` 和 `pi` 并列。这将为 `convert` 和 `install` 命令启用 `--to gemini`，将 Claude Code 插件转换为 Gemini CLI 兼容格式。

Gemini CLI ([google-gemini/gemini-cli](https://github.com/google-gemini/gemini-cli)) 是 Google 开源的终端 AI 智能体。它支持 GEMINI.md 上下文文件、自定义命令（TOML 格式）、智能体 skill（SKILL.md 标准）、MCP 服务器和扩展 —— 这使其成为一个具有良好 Claude Code 插件概念覆盖率的强转换目标。

## 组件映射

| Claude Code | Gemini 等效项 | 说明 |
|---|---|---|
| `agents/*.md` | `.gemini/skills/*/SKILL.md` | 智能体变为 skill -- Gemini 通过 `activate_skill` 工具基于描述匹配来按需激活它们 |
| `commands/*.md` | `.gemini/commands/*.toml` | TOML 格式，含 `prompt` 和 `description` 字段；通过目录结构实现命名空间 |
| `skills/*/SKILL.md` | `.gemini/skills/*/SKILL.md` | **相同标准** -- 直接复制 |
| MCP 服务器 | `settings.json` 的 `mcpServers` | 相同 MCP 协议；不同配置位置（`settings.json` 与 `.mcp.json`） |
| `hooks/` | `settings.json` 的 hook | Gemini 有 hook（`BeforeTool`、`AfterTool`、`SessionStart` 等）但格式不同；暂时发出 `console.warn` 并跳过 |
| `.claude/` 路径 | `.gemini/` 路径 | 需要内容重写 |

### 关键设计决策

**1. 智能体变为 skill（而非 GEMINI.md 上下文）**

将 29 个智能体全部转储到 GEMINI.md 中会淹没每个会话的上下文。相反，智能体转换为 skill -- Gemini 根据 skill 描述自主激活它们。这与 Claude Code 中通过 Task 工具按需调用智能体的方式相匹配。

**2. 命令使用 TOML 格式，基于目录的命名空间**

Gemini CLI 命令是 `.toml` 文件，路径决定命令名：`.gemini/commands/git/commit.toml` 变为 `/git:commit`。这与 Claude Code 的冒号命名空间命令 (`workflows:plan` -> `.gemini/commands/workflows/plan.toml`) 干净地映射。

**3. 命令使用 `{{args}}` 占位符**

Gemini 的 TOML 命令支持 `{{args}}` 用于参数注入，映射自 Claude Code 的 `argument-hint` 字段。带有 `argument-hint` 的命令会在 prompt 中追加 `{{args}}`。

**4. MCP 服务器进入项目级 settings.json**

Gemini CLI 从 `.gemini/settings.json` 的 `mcpServers` 键读取 MCP 配置。格式兼容 -- 相同的 `command`、`args`、`env` 字段，加上 Gemini 特有的 `cwd`、`timeout`、`trust`、`includeTools`、`excludeTools`。

**5. skill 原样透传**

Gemini 采用了相同的 SKILL.md 标准（YAML frontmatter 含 `name` 和 `description`，Markdown 主体）。skill 直接复制。

### TOML 命令格式

```toml
description = "Brief description of the command"
prompt = """
The prompt content that will be sent to Gemini.

User request: {{args}}
"""
```

- `description` (string): `/help` 中显示的单行描述
- `prompt` (string): 发送给模型的提示词；支持 `{{args}}`、`!{shell}`、`@{file}` 占位符

### skill (SKILL.md) 格式

```yaml
---
name: skill-name
description: When and how Gemini should use this skill
---

# Skill Title

Detailed instructions...
```

与 Claude Code 格式相同。`description` 字段至关重要 -- Gemini 用它来决定何时激活 skill。

### MCP 服务器格式 (settings.json)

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

## 验收标准

- [x] `bun run src/index.ts convert --to gemini ./plugins/compound-engineering` 生成有效的 Gemini 配置
- [x] 智能体转换为 `.gemini/skills/*/SKILL.md`，frontmatter 中 `description` 已填充
- [x] 命令转换为 `.gemini/commands/*.toml`，含 `prompt` 和 `description` 字段
- [x] 命名空间命令创建目录结构 (`workflows:plan` -> `commands/workflows/plan.toml`)
- [x] 带有 `argument-hint` 的命令在 prompt 中包含 `{{args}}` 占位符
- [x] `disable-model-invocation: true` 的命令仍被包含（TOML 命令是提示词，不是代码）
- [x] skill 复制到 `.gemini/skills/`（相同格式）
- [x] MCP 服务器写入 `.gemini/settings.json` 的 `mcpServers` 键下
- [x] 覆盖前备份现有 `.gemini/settings.json`，且 MCP 配置合并（不覆盖）
- [x] 内容转换将 `.claude/` 和 `~/.claude/` 路径重写为 `.gemini/` 和 `~/.gemini/`
- [x] `/workflows:plan` 转换为 `/workflows:plan`（Gemini 通过目录保留冒号命名空间）
- [x] `Task agent-name(args)` 转换为 `Use the agent-name skill to: args`
- [x] 包含 hook 的插件发出 `console.warn` 提示格式差异
- [x] writer 不会双重嵌套 `.gemini/.gemini/`
- [x] `model` 和 `allowedTools` 字段静默丢弃（skill/命令中无 Gemini 等效项）
- [x] 转换器和 writer 测试通过
- [x] 现有测试仍通过 (`bun test`)

## 实现

### 第一阶段：类型

**创建 `src/types/gemini.ts`**

```typescript
export type GeminiSkill = {
  name: string
  content: string // 含 YAML frontmatter 的完整 SKILL.md
}

export type GeminiSkillDir = {
  name: string
  sourceDir: string
}

export type GeminiCommand = {
  name: string       // 例如 "plan" 或 "workflows/plan"
  content: string    // 完整 TOML 内容
}

export type GeminiBundle = {
  generatedSkills: GeminiSkill[]     // 来自智能体
  skillDirs: GeminiSkillDir[]         // 来自 skill（透传）
  commands: GeminiCommand[]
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

**创建 `src/converters/claude-to-gemini.ts`**

核心函数：

1. **`convertClaudeToGemini(plugin, options)`** -- 主入口
   - 通过 `convertAgentToSkill()` 将每个智能体转换为 skill
   - 通过 `convertCommand()` 转换每个命令
   - 将 skill 作为目录引用透传
   - 将 MCP 服务器转换为 settings 兼容对象
   - 如果 `plugin.hooks` 有条目，发出 `console.warn`

2. **`convertAgentToSkill(agent)`** -- 智能体 -> SKILL.md
   - Frontmatter: `name`（来自智能体名）、`description`（来自智能体描述，最多约 300 字符）
   - 主体：应用内容转换后的智能体主体
   - 如果存在，前置 capabilities 部分
   - 静默丢弃 `model` 字段（无 Gemini 等效项）
   - 如果描述为空，从智能体名生成：`"Use this skill for ${agent.name} tasks"`

3. **`convertCommand(command, usedNames)`** -- 命令 -> TOML 文件
   - 保留命名空间结构：`workflows:plan` -> 路径 `workflows/plan`
   - `description` 字段来自命令描述
   - `prompt` 字段来自命令主体，应用内容转换
   - 如果命令有 `argument-hint`，追加 `\n\nUser request: {{args}}` 到 prompt
   - 主体：应用 `transformContentForGemini()` 转换
   - 静默丢弃 `allowedTools`（无 Gemini 等效项）

4. **`transformContentForGemini(body)`** -- 内容重写
   - `.claude/` -> `.gemini/` 和 `~/.claude/` -> `~/.gemini/`
   - `Task agent-name(args)` -> `Use the agent-name skill to: args`
   - `@agent-name` 引用 -> `the agent-name skill`
   - 跳过文件路径（包含 `/`）和常见非命令模式

5. **`convertMcpServers(servers)`** -- MCP 配置
   - 将每个 `ClaudeMcpServer` 条目映射为 Gemini 兼容 JSON
   - 透传：`command`、`args`、`env`、`url`、`headers`
   - 丢弃 `type` 字段（Gemini 推断传输方式）

6. **`toToml(description, prompt)`** -- TOML 序列化器
   - 正确转义 TOML 字符串
   - prompt 字段使用多行字符串 (`"""`)
   - description 使用简单字符串

### 第三阶段：Writer

**创建 `src/targets/gemini.ts`**

输出结构：

```
.gemini/
├── commands/
│   ├── plan.toml
│   └── workflows/
│       └── plan.toml
├── skills/
│   ├── agent-name-1/
│   │   └── SKILL.md
│   ├── agent-name-2/
│   │   └── SKILL.md
│   └── original-skill/
│       └── SKILL.md
└── settings.json          (仅 mcpServers 键)
```

核心函数：`writeGeminiBundle(outputRoot, bundle)`

- `resolveGeminiPaths(outputRoot)` -- 检测路径是否已以 `.gemini` 结尾以避免双重嵌套（遵循 droid writer 模式）
- 将生成 skill 写入 `skills/<name>/SKILL.md`
- 通过 `copyDir()` 将原始 skill 目录复制到 `skills/`
- 将命令作为 `.toml` 文件写入 `commands/` 目录，为命名空间命令创建子目录
- 通过 `writeJson()` 写入 `settings.json` 并包含 `{ "mcpServers": {...} }`，为现有文件使用 `backupFile()`
- 如果 settings.json 已存在，先读取并合并 `mcpServers` 键（不要覆盖其他设置）

### 第四阶段：接入 CLI

**修改 `src/targets/index.ts`**

```typescript
import { convertClaudeToGemini } from "../converters/claude-to-gemini"
import { writeGeminiBundle } from "./gemini"
import type { GeminiBundle } from "../types/gemini"

// 添加到 targets:
gemini: {
  name: "gemini",
  implemented: true,
  convert: convertClaudeToGemini as TargetHandler<GeminiBundle>["convert"],
  write: writeGeminiBundle as TargetHandler<GeminiBundle>["write"],
},
```

**修改 `src/commands/convert.ts`**

- 更新 `--to` 描述：`"Target format (opencode | codex | droid | cursor | pi | gemini)"`
- 添加到 `resolveTargetOutputRoot`：`if (targetName === "gemini") return path.join(outputRoot, ".gemini")`

**修改 `src/commands/install.ts`**

- 与 convert.ts 相同的两个更改

### 第五阶段：测试

**创建 `tests/gemini-converter.test.ts`**

测试用例（使用内联 `ClaudePlugin` fixtures，遵循现有转换器测试模式）：

- 智能体转换为带 SKILL.md frontmatter 的 skill（`name` 和 `description` 已填充）
- 描述为空的智能体获得默认描述文本
- 智能体 capabilities 前置到主体
- 智能体 `model` 字段静默丢弃
- 主体为空的智能体获得默认主体文本
- 命令转换为带 `prompt` 和 `description` 字段的 TOML
- 命名空间命令创建正确路径 (`workflows:plan` -> `workflows/plan`)
- `disable-model-invocation` 命令仍被包含
- 命令 `allowedTools` 静默丢弃
- 带有 `argument-hint` 的命令在 prompt 中获得 `{{args}}` 占位符
- skill 作为目录引用透传
- MCP 服务器转换为 settings.json 兼容配置
- 内容转换：`.claude/` 路径 -> `.gemini/`
- 内容转换：`~/.claude/` 路径 -> `~/.gemini/`
- 内容转换：`Task agent(args)` -> 自然语言 skill 引用
- 存在 hook -> 发出 `console.warn`
- 零智能体插件生成空 generatedSkills 数组
- 仅含 skill 的插件正常工作
- TOML 输出有效（description 和 prompt 正确转义）

**创建 `tests/gemini-writer.test.ts`**

测试用例（使用临时目录，遵循现有 writer 测试模式）：

- 完整 bundle 写入 skill、命令、settings.json
- 生成 skill 写入为 `skills/<name>/SKILL.md`
- 原始 skill 复制到 `skills/` 目录
- 命令作为 `.toml` 文件写入 `commands/` 目录
- 命名空间命令创建子目录 (`commands/workflows/plan.toml`)
- MCP 配置作为有效 JSON `settings.json` 写入，含 `mcpServers` 键
- 覆盖前备份现有 `settings.json`
- 输出根目录已以 `.gemini` 结尾时不会双重嵌套
- 空 bundle 不产生输出

### 第六阶段：文档

**创建 `docs/specs/gemini.md`**

将 Gemini CLI 规范记录为参考，遵循现有 `docs/specs/codex.md` 模式：

- GEMINI.md 上下文文件格式
- 自定义命令格式（TOML，含 `prompt`、`description`）
- skill 格式（相同 SKILL.md 标准）
- MCP 服务器配置（`settings.json`）
- 扩展系统（仅供参考，不转换）
- hook 系统（仅供参考，注明格式差异）
- 配置文件位置（用户级 `~/.gemini/` 与项目级 `.gemini/`）
- 目录布局约定

**更新 `README.md`**

在 CLI 使用部分将 `gemini` 添加到支持的目标中。

## 我们不会做的事

- 不转换 hook（Gemini 有 hook 但格式不同 -- `BeforeTool`/`AfterTool` 带匹配器 -- 警告并跳过）
- 不生成完整 `settings.json`（仅 `mcpServers` 键 -- 用户特定设置如 `model`、`tools.sandbox` 超出范围）
- 不创建扩展（扩展格式用于分发包，不用于转换插件）
- 不在转换命令中使用 `@{file}` 或 `!{shell}` 占位符（需要分析命令意图）
- 不转换复制的 SKILL.md 文件内部的内容（已知限制 -- skill 可能内部引用 `.claude/` 路径）
- 不在写入前清除旧输出（与现有目标行为一致）
- 不智能合并现有 settings.json 中除 `mcpServers` 之外的键（修改用户配置风险太高）

## 复杂度评估

这是一个**中等变更**。转换器架构已有五个现有目标，因此这主要是遵循模式。关键新颖之处在于：

1. TOML 命令格式（在所有目标中独一无二 -- 需要简单的 TOML 序列化器）
2. 智能体映射到 skill 而非直接 1:1 概念（但这与 codex 模式相同）
3. 命名空间命令使用目录结构（与 cursor/codex 中的扁平化相比是新方法）
4. MCP 配置进入更广泛的 `settings.json` 文件（需要合并，而非覆盖）

skill 在各平台间相同，这大大简化了事情。TOML 序列化很简单（仅两个字段：`description` 字符串和 `prompt` 多行字符串）。

## 参考

- [Gemini CLI 仓库](https://github.com/google-gemini/gemini-cli)
- [Gemini CLI 配置](https://geminicli.com/docs/get-started/configuration/)
- [自定义命令 (TOML)](https://geminicli.com/docs/cli/custom-commands/)
- [智能体 skill](https://geminicli.com/docs/cli/skills/)
- [创建 skill](https://geminicli.com/docs/cli/creating-skills/)
- [扩展](https://geminicli.com/docs/extensions/writing-extensions/)
- [MCP 服务器](https://google-gemini.github.io/gemini-cli/docs/tools/mcp-server.html)
- 现有 cursor 计划：`docs/plans/2026-02-12-feat-add-cursor-cli-target-provider-plan.md`
- 现有 codex 转换器：`src/converters/claude-to-codex.ts`（含 `uniqueName()` 和 skill 生成模式）
- 现有 droid writer：`src/targets/droid.ts`（含双重嵌套防护模式）
- 目标注册表：`src/targets/index.ts`

## 完成总结

### 已交付内容
- [x] 第一阶段：类型 (`src/types/gemini.ts`)
- [x] 第二阶段：转换器 (`src/converters/claude-to-gemini.ts`)
- [x] 第三阶段：Writer (`src/targets/gemini.ts`)
- [x] 第四阶段：CLI 接线 (`src/targets/index.ts`、`src/commands/convert.ts`、`src/commands/install.ts`)
- [x] 第五阶段：测试 (`tests/gemini-converter.test.ts`、`tests/gemini-writer.test.ts`)
- [x] 第六阶段：文档 (`docs/specs/gemini.md`、`README.md`)

### 实现统计
- 10 个文件变更
- 新增 27 个测试（共 129 个，全部通过）
- compound-engineering 插件转换生成 148 个输出文件
- 未添加新依赖

### Git 提交
- `201ad6d` feat(gemini): add Gemini CLI as sixth target provider
- `8351851` docs: add Gemini CLI spec and update README with gemini target

### 完成详情
- **完成者：** Claude Opus 4.6
- **日期：** 2026-02-14
- **会话：** 单次会话
