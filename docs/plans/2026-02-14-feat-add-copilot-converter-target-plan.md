---
title: "feat: 添加 GitHub Copilot 转换器目标"
type: feat
date: 2026-02-14
status: complete
---

# feat: 添加 GitHub Copilot 转换器目标

## 概述

按照已建立的 `TargetHandler` 模式，将 GitHub Copilot 添加为转换器目标。这会将 compound-engineering Claude Code 插件转换为 Copilot 的原生格式：自定义智能体 (`.agent.md`)、智能体 skill (`SKILL.md`) 和 MCP 服务器配置 JSON。

**头脑风暴：** `docs/brainstorms/2026-02-14-copilot-converter-target-brainstorm.md`

## 问题陈述

CLI 工具 (`compound`) 已经支持将 Claude Code 插件转换为 5 个目标格式（OpenCode、Codex、Droid、Cursor、Pi）。GitHub Copilot 是一款广泛使用的 AI 编程助手，现在支持自定义智能体、skill 和 MCP 服务器 —— 但目前没有针对它的转换器目标。

## 建议方案

完全遵循现有的转换器模式：

1. 定义类型 (`src/types/copilot.ts`)
2. 实现转换器 (`src/converters/claude-to-copilot.ts`)
3. 实现 writer (`src/targets/copilot.ts`)
4. 注册目标 (`src/targets/index.ts`)
5. 添加同步支持 (`src/sync/copilot.ts`, `src/commands/sync.ts`)
6. 编写测试和文档

### 组件映射

| Claude Code | Copilot | 输出路径 |
|-------------|---------|-------------|
| 智能体 (`.md`) | 自定义智能体 (`.agent.md`) | `.github/agents/{name}.agent.md` |
| 命令 (`.md`) | 智能体 skill (`SKILL.md`) | `.github/skills/{name}/SKILL.md` |
| skill (`SKILL.md`) | 智能体 skill (`SKILL.md`) | `.github/skills/{name}/SKILL.md` |
| MCP 服务器 | 配置 JSON | `.github/copilot-mcp-config.json` |
| Hook | 跳过 | 警告输出到 stderr |

## 技术方案

### 第一阶段：类型

**文件：** `src/types/copilot.ts`

```typescript
export type CopilotAgent = {
  name: string
  content: string // 完整的 .agent.md 内容，含 frontmatter
}

export type CopilotGeneratedSkill = {
  name: string
  content: string // 含 frontmatter 的 SKILL.md 内容
}

export type CopilotSkillDir = {
  name: string
  sourceDir: string
}

export type CopilotMcpServer = {
  type: string
  command?: string
  args?: string[]
  url?: string
  tools: string[]
  env?: Record<string, string>
  headers?: Record<string, string>
}

export type CopilotBundle = {
  agents: CopilotAgent[]
  generatedSkills: CopilotGeneratedSkill[]
  skillDirs: CopilotSkillDir[]
  mcpConfig?: Record<string, CopilotMcpServer>
}
```

### 第二阶段：转换器

**文件：** `src/converters/claude-to-copilot.ts`

**智能体转换：**
- Frontmatter: `description`（必需，缺失时回退为 `"Converted from Claude agent {name}"`）、`tools: ["*"]`、`infer: true`
- 如果存在，透传 `model`
- 将 `capabilities` 折叠到主体中作为 `## Capabilities` 部分（与 Cursor 相同）
- 使用 `formatFrontmatter()` 工具函数
- 如果主体超过 30,000 字符则发出警告 (`.length`)

**命令 -> skill 转换：**
- 转换为 SKILL.md 格式，frontmatter 为：`name`、`description`
- 扁平化带命名空间的名称：`workflows:plan` -> `plan`
- 静默丢弃 `allowed-tools`、`model`、`disable-model-invocation`
- 将 `argument-hint` 作为主体中的 `## Arguments` 部分包含

**skill 透传：**
- 原样映射到 `CopilotSkillDir`（与 Cursor 相同）

**MCP 服务器转换：**
- 转换环境变量名：`API_KEY` -> `COPILOT_MCP_API_KEY`
- 跳过已带 `COPILOT_MCP_` 前缀的变量
- 为基于命令的服务器添加 `type: "local"`，为基于 URL 的服务器添加 `type: "sse"`
- 为所有服务器设置 `tools: ["*"]`

**内容转换 (`transformContentForCopilot`)：**

| 模式 | 输入 | 输出 |
|---------|-------|--------|
| Task 调用 | `Task repo-research-analyst(desc)` | `Use the repo-research-analyst skill to: desc` |
| 斜杠命令 | `/workflows:plan` | `/plan` |
| 路径重写 | `.claude/` | `.github/` |
| 主目录路径重写 | `~/.claude/` | `~/.copilot/` |
| 智能体引用 | `@security-sentinel` | `the security-sentinel agent` |

**Hook：** 如果存在，向 stderr 发出警告并跳过。

### 第三阶段：Writer

**文件：** `src/targets/copilot.ts`

**路径解析：**
- 如果 `outputRoot` 的 basename 是 `.github`，则直接写入其中（避免 `.github/.github/` 双重嵌套）
- 否则，嵌套在 `.github/` 下

**写入操作：**
- 智能体 -> `.github/agents/{name}.agent.md`（注意：`.agent.md` 扩展名）
- 生成的 skill（来自命令）-> `.github/skills/{name}/SKILL.md`
- skill 目录 -> `.github/skills/{name}/`（通过 `copyDir` 复制）
- MCP 配置 -> `.github/copilot-mcp-config.json`（通过 `backupFile` 备份现有文件）

### 第四阶段：目标注册

**文件：** `src/targets/index.ts`

添加导入并注册：

```typescript
import { convertClaudeToCopilot } from "../converters/claude-to-copilot"
import { writeCopilotBundle } from "./copilot"

// 在 targets 记录中：
copilot: {
  name: "copilot",
  implemented: true,
  convert: convertClaudeToCopilot as TargetHandler<CopilotBundle>["convert"],
  write: writeCopilotBundle as TargetHandler<CopilotBundle>["write"],
},
```

### 第五阶段：同步支持

**文件：** `src/sync/copilot.ts`

遵循 Cursor 同步模式 (`src/sync/cursor.ts`)：
- 使用 `forceSymlink` 将 skill 符号链接到 `.github/skills/`
- 使用 `isValidSkillName` 验证 skill 名称
- 使用 `COPILOT_MCP_` 前缀转换转换 MCP 服务器
- 将 MCP 配置合并到现有的 `.github/copilot-mcp-config.json` 中

**文件：** `src/commands/sync.ts`

- 将 `"copilot"` 添加到 `validTargets` 数组
- 从 `../sync/copilot` 导入 `syncToCopilot`
- 在 `resolveOutputRoot()` 中添加 case：`case "copilot": return path.join(process.cwd(), ".github")`
- 为 `syncToCopilot` 添加 import 和 switch case
- 更新元描述以包含 "Copilot"

### 第六阶段：测试

**文件：** `tests/copilot-converter.test.ts`

测试用例（遵循 `tests/cursor-converter.test.ts` 模式）：

```
describe("convertClaudeToCopilot")
  ✓ 将智能体转换为带 Copilot frontmatter 的 .agent.md
  ✓ 智能体描述为必需项，缺失时生成回退
  ✓ 智能体主体为空时生成回退
  ✓ 智能体 capabilities 前置到主体
  ✓ 智能体 model 字段透传
  ✓ 智能体 tools 默认为 ["*"]
  ✓ 智能体 infer 默认为 true
  ✓ 智能体主体超过 30k 字符时向 stderr 发出警告
  ✓ 将命令转换为 SKILL.md 格式的 skill
  ✓ 扁平化带命名空间的命令名
  ✓ 扁平化后命令名冲突去重
  ✓ 静默丢弃 command allowedTools
  ✓ 带 argument-hint 的命令获得 Arguments 部分
  ✓ 透传 skill 目录
  ✓ skill 和生成 skill 名称冲突去重
  ✓ 使用 COPILOT_MCP_ 前缀转换 MCP 服务器
  ✓ 已带 MCP 前缀的环境变量不会双重前缀
  ✓ MCP 服务器获得 type 字段（local 与 sse）
  ✓ 存在 hook 时发出警告
  ✓ 不存在 hook 时不发出警告
  ✓ 零智能体插件生成空 agents 数组
  ✓ 仅含 skill 的插件正常工作

describe("transformContentForCopilot")
  ✓ 将 .claude/ 路径重写为 .github/
  ✓ 将 ~/.claude/ 路径重写为 ~/.copilot/
  ✓ 将 Task 智能体调用转换为 skill 引用
  ✓ 扁平化斜杠命令
  ✓ 将 @agent 引用转换为 agent 引用
```

**文件：** `tests/copilot-writer.test.ts`

测试用例（遵循 `tests/cursor-writer.test.ts` 模式）：

```
describe("writeCopilotBundle")
  ✓ 写入智能体、生成 skill、复制 skill 和 MCP 配置
  ✓ 智能体使用 .agent.md 文件扩展名
  ✓ 输出根目录为 .github 时直接写入，避免双重嵌套
  ✓ 空 bundle 优雅处理
  ✓ 多个智能体作为独立的 .agent.md 文件写入
  ✓ 覆盖前备份现有 copilot-mcp-config.json
  ✓ 使用 SKILL.md 创建 skill 目录
```

**文件：** `tests/sync-copilot.test.ts`

测试用例（遵循 `tests/sync-cursor.test.ts` 模式）：

```
describe("syncToCopilot")
  ✓ 将 skill 符号链接到 .github/skills/
  ✓ 跳过名称无效的 skill
  ✓ 与现有文件合并 MCP 配置
  ✓ 将 MCP 环境变量名转换为 COPILOT_MCP_ 前缀
  ✓ 以受限权限 (0o600) 写入 MCP 配置
```

### 第七阶段：文档

**文件：** `docs/specs/copilot.md`

遵循 `docs/specs/cursor.md` 格式：
- 最后验证日期
- 主要来源（GitHub Docs URL）
- 配置位置表
- 智能体部分（`.agent.md` 格式、frontmatter 字段）
- skill 部分（`SKILL.md` 格式）
- MCP 部分（配置结构、环境变量前缀要求）
- 字符限制（30k 智能体主体）

**文件：** `README.md`

- 将 "copilot" 添加到支持目标列表
- 添加使用示例：`compound convert --to copilot ./plugins/compound-engineering`
- 添加同步示例：`compound sync copilot`

## 验收标准

### 转换器
- [x] 智能体转换为带 `description`、`tools: ["*"]`、`infer: true` 的 `.agent.md`
- [x] 存在时透传 Agent `model`
- [x] Agent `capabilities` 折叠到主体中作为 `## Capabilities`
- [x] 缺失描述时生成回退
- [x] 空主体时生成回退
- [x] 主体超过 30k 字符时触发 stderr 警告
- [x] 命令转换为 SKILL.md 格式
- [x] 命令名扁平化 (`workflows:plan` -> `plan`)
- [x] 名称冲突通过 `-2`、`-3` 后缀去重
- [x] 静默丢弃 Command `allowed-tools`
- [x] skill 作为 `CopilotSkillDir` 透传
- [x] MCP 环境变量添加 `COPILOT_MCP_` 前缀
- [x] 已带前缀的环境变量不会双重前缀
- [x] MCP 服务器获得 `type` 字段 (`local` 或 `sse`)
- [x] hook 触发警告，跳过转换
- [x] 内容转换：Task 调用、斜杠命令、路径、@agent 引用

### Writer
- [x] 智能体写入 `.github/agents/{name}.agent.md`
- [x] 生成 skill 写入 `.github/skills/{name}/SKILL.md`
- [x] skill 目录复制到 `.github/skills/{name}/`
- [x] MCP 配置写入 `.github/copilot-mcp-config.json`
- [x] 覆盖前备份现有 MCP 配置
- [x] 输出根目录为 `.github` 时不会双重嵌套
- [x] 空 bundle 优雅处理

### CLI 集成
- [x] `compound convert --to copilot` 可用
- [x] `compound sync copilot` 可用
- [x] Copilot 在 `src/targets/index.ts` 中注册
- [x] 同步解析输出到当前目录的 `.github/`

### 测试
- [x] `tests/copilot-converter.test.ts` — 所有转换器测试通过
- [x] `tests/copilot-writer.test.ts` — 所有 writer 测试通过
- [x] `tests/sync-copilot.test.ts` — 所有同步测试通过

### 文档
- [x] `docs/specs/copilot.md` — 格式规范
- [x] `README.md` — 已更新 copilot 目标

## 要创建的文件

| 文件 | 用途 |
|------|---------|
| `src/types/copilot.ts` | 类型定义 |
| `src/converters/claude-to-copilot.ts` | 转换器逻辑 |
| `src/targets/copilot.ts` | Writer 逻辑 |
| `src/sync/copilot.ts` | 同步处理器 |
| `tests/copilot-converter.test.ts` | 转换器测试 |
| `tests/copilot-writer.test.ts` | Writer 测试 |
| `tests/sync-copilot.test.ts` | 同步测试 |
| `docs/specs/copilot.md` | 格式规范 |

## 要修改的文件

| 文件 | 变更 |
|------|--------|
| `src/targets/index.ts` | 注册 copilot 目标 |
| `src/commands/sync.ts` | 将 copilot 添加到有效目标、输出根目录、switch case |
| `README.md` | 将 copilot 添加到支持目标 |

## 参考

- [Custom agents configuration - GitHub Docs](https://docs.github.com/en/copilot/reference/custom-agents-configuration)
- [About Agent Skills - GitHub Docs](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills)
- [MCP and coding agent - GitHub Docs](https://docs.github.com/en/copilot/concepts/agents/coding-agent/mcp-and-coding-agent)
- 现有转换器：`src/converters/claude-to-cursor.ts`
- 现有 writer：`src/targets/cursor.ts`
- 现有同步：`src/sync/cursor.ts`
- 现有测试：`tests/cursor-converter.test.ts`、`tests/cursor-writer.test.ts`
