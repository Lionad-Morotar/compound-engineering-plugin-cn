---
title: Windsurf 全局作用域支持
type: feat
status: completed
date: 2026-02-25
deepened: 2026-02-25
prior: docs/plans/2026-02-23-feat-add-windsurf-target-provider-plan.md (已移除 — 被取代)
---

# Windsurf 全局作用域支持

## 实现后修订 (2026-02-26)

在根据 `docs/specs/windsurf.md` 审计实现后，做出了两项重大更改：

1. **智能体 -> skill（而非 Workflow）**：Claude 智能体映射为 Windsurf skill (`skills/{name}/SKILL.md`)，而不是 Workflow。skill 是"复杂的多步骤任务，附带支持资源" —— 与专业知识/角色更匹配的概念。Workflow 是"可复用的分步程序" —— 与 Claude 命令（斜杠命令）更匹配。

2. **Workflow 是扁平文件**：命令 workflow 写入 `global_workflows/{name}.md`（全局作用域）或 `workflows/{name}.md`（工作区作用域）。没有子目录 —— 规范要求扁平文件。

3. **内容转换已更新**：`@agent-name` 引用保持原样（Windsurf skill 调用语法）。`/command` 引用生成 `/{name}`（不是 `/commands/{name}`）。`Task agent(args)` 生成 `Use the @agent-name skill: args`。

### 最终组件映射（按规范）

| Claude Code | Windsurf | 输出路径 | 调用方式 |
|---|---|---|---|
| 智能体 (`.md`) | skill | `skills/{name}/SKILL.md` | `@skill-name` 或自动 |
| 命令 (`.md`) | Workflow（扁平） | `global_workflows/{name}.md`（全局） / `workflows/{name}.md`（工作区） | `/{workflow-name}` |
| skill (`SKILL.md`) | skill（透传） | `skills/{name}/SKILL.md` | `@skill-name` |
| MCP 服务器 | `mcp_config.json` | `mcp_config.json` | N/A |
| Hook | 跳过并警告 | N/A | N/A |
| CLAUDE.md | 跳过 | N/A | N/A |

### 修订中变更的文件

- `src/types/windsurf.ts` — `agentWorkflows` -> `agentSkills: WindsurfGeneratedSkill[]`
- `src/converters/claude-to-windsurf.ts` — `convertAgentToSkill()`，更新内容转换
- `src/targets/windsurf.ts` — skill 写入为 `skills/{name}/SKILL.md`，扁平 workflow
- 测试已更新以匹配

---

## 增强摘要

**深化日期：** 2026-02-25
**使用的研究智能体：** architecture-strategist、kieran-typescript-reviewer、security-sentinel、code-simplicity-reviewer、pattern-recognition-specialist
**外部研究：** Windsurf MCP 文档、Windsurf 教程文档

### 深化的关键改进
1. **应包含 HTTP/SSE 服务器** — Windsurf 支持所有 3 种传输类型（stdio、Streamable HTTP、SSE）。原始计划错误地跳过了它们。
2. **文件权限：使用 `0o600`** — `mcp_config.json` 包含机密信息，不得全局可读。添加安全写入支持。
3. **提取 `resolveTargetOutputRoot` 为共享工具函数** — 两个命令都重复了此逻辑；添加作用域会让情况更糟。先提取。
4. **Bug 修复：缺少 `result[name] = entry`** — 所有 5 个审查智能体都在 `buildMcpConfig` 示例代码中发现了复制粘贴 bug。
5. **`hasPotentialSecrets` 提取为共享工具函数** — 当前在 sync.ts 中，会被重复。提取到 `src/utils/secrets.ts`。
6. **Windsurf `mcp_config.json` 仅全局可用** — 根据 Windsurf 文档，不支持按项目 MCP 配置。工作区作用域写入它是为了向前兼容，但会发出警告。
7. **Windsurf 支持 `${env:VAR}` 插值** — 考虑为机密信息写入环境变量引用而不是字面量。

### 新发现的考虑事项
- 备份文件会累积机密信息且永远不会清理 —— 限制为最多 3 个备份
- 工作区 `mcp_config.json` 可能提交到 git —— 警告 `.gitignore`
- `WindsurfMcpServerEntry` 类型需要 `serverUrl` 字段用于 HTTP/SSE 服务器
- 简洁性审查员建议在 CLI 中将作用域作为 windsurf 特定处理，而不是通用的 `TargetHandler` 字段 —— 但头脑风暴明确选择了"通用，windsurf 作为首个采用者"。**决定：保持通用方法**，根据用户的头脑风暴决策，通过 JSDoc 记录 `defaultScope` 和 `supportedScopes` 之间的关系。

---

## 概述

为转换器 CLI 添加通用的 `--scope global|workspace` 标志，Windsurf 作为首个采用者。全局作用域写入 `~/.codeium/windsurf/`，使 workflow、skill 和 MCP 服务器跨所有项目可用。这还将 MCP 处理从人类可读的安装文档 (`mcp-setup.md`) 升级为正确的机器可读配置 (`mcp_config.json`)，并移除 AGENTS.md 生成（该插件的 CLAUDE.md 包含开发内部说明，而非用户面向内容）。

## 问题陈述 / 动机

当前 Windsurf 转换器 (v0.10.0) 将所有内容写入项目级 `.windsurf/`，每个项目都需要重新安装。Windsurf 支持 skill (`~/.codeium/windsurf/skills/`) 和 MCP 配置 (`~/.codeium/windsurf/mcp_config.json`) 的全局路径。用户应该只需安装一次，就能在任何地方获得能力。

此外，v0.10.0 的 MCP 输出是一份 Markdown 安装指南 —— 不是真正的集成。Windsurf 直接读取 `mcp_config.json`，因此我们应该写入该文件。

## 与 v0.10.0 的破坏性变更

这是一个**次版本升级** (v0.11.0)，对实验性 Windsurf 目标有意的破坏性变更：

1. **默认输出位置已更改** — `--to windsurf` 现在默认使用全局作用域 (`~/.codeium/windsurf/`)。使用 `--scope workspace` 恢复旧行为。
2. **不再生成 AGENTS.md** — 旧文件保留在原位（不删除）。
3. **`mcp-setup.md` 替换为 `mcp_config.json`** — 正确的机器可读集成。旧文件保留在原位。
4. **环境变量机密包含并附带警告** — 之前是编辑过的，现在包含（配置文件工作需要）。
5. **`--output` 语义已更改** — `--output` 现在指定直接目标目录（而不是创建 `.windsurf/` 的父目录）。

## 建议方案

### 第 0 阶段：提取共享工具函数（先决条件）

**文件：** `src/utils/resolve-output.ts`（新建）、`src/utils/secrets.ts`（新建）

#### 0a. 提取 `resolveTargetOutputRoot` 为共享工具函数

`install.ts` 和 `convert.ts` 都有几乎相同的 `resolveTargetOutputRoot` 函数，而且已经在分化（`install.ts` 中有 `hasExplicitOutput`，而 `convert.ts` 中没有）。添加作用域会让重复更糟。

- [x] 创建 `src/utils/resolve-output.ts`，包含统一函数：

```typescript
import os from "os"
import path from "path"
import type { TargetScope } from "../targets"

export function resolveTargetOutputRoot(options: {
  targetName: string
  outputRoot: string
  codexHome: string
  piHome: string
  hasExplicitOutput: boolean
  scope?: TargetScope
}): string {
  const { targetName, outputRoot, codexHome, piHome, hasExplicitOutput, scope } = options
  if (targetName === "codex") return codexHome
  if (targetName === "pi") return piHome
  if (targetName === "droid") return path.join(os.homedir(), ".factory")
  if (targetName === "cursor") {
    const base = hasExplicitOutput ? outputRoot : process.cwd()
    return path.join(base, ".cursor")
  }
  if (targetName === "gemini") {
    const base = hasExplicitOutput ? outputRoot : process.cwd()
    return path.join(base, ".gemini")
  }
  if (targetName === "copilot") {
    const base = hasExplicitOutput ? outputRoot : process.cwd()
    return path.join(base, ".github")
  }
  if (targetName === "kiro") {
    const base = hasExplicitOutput ? outputRoot : process.cwd()
    return path.join(base, ".kiro")
  }
  if (targetName === "windsurf") {
    if (hasExplicitOutput) return outputRoot
    if (scope === "global") return path.join(os.homedir(), ".codeium", "windsurf")
    return path.join(process.cwd(), ".windsurf")
  }
  return outputRoot
}
```

- [x] 更新 `install.ts` 以从共享工具函数导入并调用 `resolveTargetOutputRoot`
- [x] 更新 `convert.ts` 以从共享工具函数导入并调用 `resolveTargetOutputRoot`
- [x] 向 `convert.ts` 添加 `hasExplicitOutput` 跟踪（当前缺失）

### 研究洞察（第 0 阶段）

**架构审查：** 两个命令将使用相同签名调用同一函数。这消除了分化，并确保作用域解析有单一事实来源。两个命令中的 `--also` 循环也使用此函数配合 `handler.defaultScope`。

**模式审查：** 这遵循 `src/utils/resolve-home.ts` 中 `resolveTargetHome` 的相同提取模式。

#### 0b. 提取 `hasPotentialSecrets` 为共享工具函数

当前在 `sync.ts:20-31`。相同的正则模式也出现在 `claude-to-windsurf.ts:223` 的 `redactEnvValue` 中。提取以避免第三次复制。

- [x] 创建 `src/utils/secrets.ts`：

```typescript
const SENSITIVE_PATTERN = /key|token|secret|password|credential|api_key/i

export function hasPotentialSecrets(
  servers: Record<string, { env?: Record<string, string> }>,
): boolean {
  for (const server of Object.values(servers)) {
    if (server.env) {
      for (const key of Object.keys(server.env)) {
        if (SENSITIVE_PATTERN.test(key)) return true
      }
    }
  }
  return false
}
```

- [x] 更新 `sync.ts` 以从共享工具函数导入
- [x] 在新的 windsurf 转换器中使用

### 第一阶段：类型和 TargetHandler

**文件：** `src/types/windsurf.ts`、`src/targets/index.ts`

#### 1a. 更新 WindsurfBundle 类型

```typescript
// src/types/windsurf.ts
export type WindsurfMcpServerEntry = {
  command?: string
  args?: string[]
  env?: Record<string, string>
  serverUrl?: string
  headers?: Record<string, string>
}

export type WindsurfMcpConfig = {
  mcpServers: Record<string, WindsurfMcpServerEntry>
}

export type WindsurfBundle = {
  agentWorkflows: WindsurfWorkflow[]
  commandWorkflows: WindsurfWorkflow[]
  skillDirs: WindsurfSkillDir[]
  mcpConfig: WindsurfMcpConfig | null
}
```

- [x] 移除 `agentsMd: string | null`
- [x] 将 `mcpSetupDoc: string | null` 替换为 `mcpConfig: WindsurfMcpConfig | null`
- [x] 添加 `WindsurfMcpServerEntry`（支持 stdio 和 HTTP/SSE）和 `WindsurfMcpConfig` 类型

### 研究洞察（第 1a 阶段）

**Windsurf 文档确认** 三种传输类型：stdio (`command` + `args`)、Streamable HTTP (`serverUrl`)、SSE (`serverUrl` 或 `url`)。`WindsurfMcpServerEntry` 类型必须支持全部三种 —— 使 `command` 变为可选并添加 `serverUrl` 和 `headers` 字段。

**TypeScript 审查员：** 如果需要严格类型，考虑将 `WindsurfMcpServerEntry` 设为可辨识联合。然而，由于它镜像 JSON 配置结构，带可选字段的扁平类型在实践上更简单。

#### 1b. 向 TargetHandler 添加 TargetScope

```typescript
// src/targets/index.ts
export type TargetScope = "global" | "workspace"

export type TargetHandler<TBundle = unknown> = {
  name: string
  implemented: boolean
  /**
   * 未提供 --scope 时的默认作用域。
   * 仅在 supportedScopes 已定义时有意义。
   * 缺失时回退为 "workspace"。
   */
  defaultScope?: TargetScope
  /** 有效的作用域值。如果缺失，该目标的 --scope 标志将被拒绝。 */
  supportedScopes?: TargetScope[]
  convert: (plugin: ClaudePlugin, options: ClaudeToOpenCodeOptions) => TBundle | null
  write: (outputRoot: string, bundle: TBundle) => Promise<void>
}
```

- [x] 添加 `TargetScope` 类型导出
- [x] 向 `TargetHandler` 添加 `defaultScope?` 和 `supportedScopes?` 并附 JSDoc
- [x] 设置 windsurf 目标：`defaultScope: "global"`，`supportedScopes: ["global", "workspace"]`
- [x] 其他目标无更改（它们没有作用域字段，标志被忽略）

### 研究洞察（第 1b 阶段）

**简洁性审查：** 认为这是过早泛化（8 个目标中只有 1 个使用作用域）。建议通过 `if (targetName !== "windsurf")` 守卫将作用域作为 windsurf 特定处理。**决定：保持通用方法**，根据头脑风暴决定 "Generic with windsurf as first adopter"，但添加 JSDoc 记录不变量。

**TypeScript 审查：** 建议 `ScopeConfig` 分组对象以防止 `defaultScope` 没有 `supportedScopes`。JSDoc 方法更简单，目前足够。

**架构审查：** 向 `TargetHandler` 添加可选字段遵循开闭原则 —— 现有目标不受影响。干净的扩展。

### 第二阶段：转换器更改

**文件：** `src/converters/claude-to-windsurf.ts`

#### 2a. 移除 AGENTS.md 生成

- [x] 移除 `buildAgentsMd()` 函数
- [x] 从返回值中移除 `agentsMd`

#### 2b. 将 MCP 安装文档替换为 MCP 配置

- [x] 移除 `buildMcpSetupDoc()` 函数
- [x] 移除 `redactEnvValue()` 辅助函数
- [x] 添加返回 `WindsurfMcpConfig | null` 的 `buildMcpConfig()`
- [x] 包含**所有**环境变量（包括机密）—— 不编辑
- [x] 使用共享的 `hasPotentialSecrets()`（来自 `src/utils/secrets.ts`）
- [x] 包含 **stdio 和 HTTP/SSE** 服务器（Windsurf 支持所有传输类型）

```typescript
function buildMcpConfig(
  servers?: Record<string, ClaudeMcpServer>,
): WindsurfMcpConfig | null {
  if (!servers || Object.keys(servers).length === 0) return null

  const result: Record<string, WindsurfMcpServerEntry> = {}
  for (const [name, server] of Object.entries(servers)) {
    if (server.command) {
      // stdio 传输
      const entry: WindsurfMcpServerEntry = { command: server.command }
      if (server.args?.length) entry.args = server.args
      if (server.env && Object.keys(server.env).length > 0) entry.env = server.env
      result[name] = entry
    } else if (server.url) {
      // HTTP/SSE 传输
      const entry: WindsurfMcpServerEntry = { serverUrl: server.url }
      if (server.headers && Object.keys(server.headers).length > 0) entry.headers = server.headers
      if (server.env && Object.keys(server.env).length > 0) entry.env = server.env
      result[name] = entry
    } else {
      console.warn(`Warning: MCP server "${name}" has no command or URL. Skipping.`)
      continue
    }
  }

  if (Object.keys(result).length === 0) return null

  // 警告机密信息（不要编辑 —— 配置文件需要它们）
  if (hasPotentialSecrets(result)) {
    console.warn(
      "Warning: MCP servers contain env vars that may include secrets (API keys, tokens).\n" +
      "   These will be written to mcp_config.json. Review before sharing the config file.",
    )
  }

  return { mcpServers: result }
}
```

### 研究洞察（第 2 阶段）

**Windsurf 文档（关键更正）：** Windsurf 在 `mcp_config.json` 中支持 **stdio、Streamable HTTP 和 SSE** 传输。HTTP/SSE 服务器使用 `serverUrl`（不是 `url`）。原始计划错误地打算跳过 HTTP/SSE 服务器。现已更正 —— 包含所有传输类型。

**所有 5 个审查智能体标记：** 原始代码示例缺少 `result[name] = entry` —— entry 已构建但从未存储。上文已修复。

**安全审查：** 警告消息应枚举哪些具体的环境变量名触发了检测。增强版本：

```typescript
if (hasPotentialSecrets(result)) {
  const flagged = Object.entries(result)
    .filter(([, s]) => s.env && Object.keys(s.env).some(k => SENSITIVE_PATTERN.test(k)))
    .map(([name]) => name)
  console.warn(
    `Warning: MCP servers contain env vars that may include secrets: ${flagged.join(", ")}.\n` +
    "   These will be written to mcp_config.json. Review before sharing the config file.",
  )
}
```

**Windsurf 环境变量插值：** Windsurf 在 `mcp_config.json` 中支持 `${env:VARIABLE_NAME}` 语法。未来增强：为机密信息写入环境变量引用而非字面量。v0.11.0 范围外（需要更多关于哪些字段支持插值的研究）。

### 第三阶段：Writer 更改

**文件：** `src/targets/windsurf.ts`、`src/utils/files.ts`

#### 3a. 简化 writer — 移除 AGENTS.md 和双重嵌套防护

writer 始终直接写入 `outputRoot`。CLI 根据作用域解析正确的输出根目录。

- [x] 移除 AGENTS.md 写入块（第 10-17 行）
- [x] 移除 `resolveWindsurfPaths()` —— 不再需要
- [x] 将 workflow、skill 和 MCP 配置直接写入 `outputRoot`

### 研究洞察（第 3a 阶段）

**模式审查（异议）：** 每个其他 writer（kiro、copilot、gemini、droid）都有带双重嵌套防护的 `resolve*Paths()` 函数。移除它使 Windsurf 成为唯一一个 CLI 完全拥有嵌套逻辑的目标。这在 `write()` 契约中制造了不一致。

**决议：** 接受这种分化 —— Windsurf 有真正不同的语义（全局与工作区）。在 `TargetHandler.write()` 上添加 JSDoc 注释，记录某些 writer 可能应用额外嵌套，而 Windsurf writer 期望最终解析路径。长期来看，其他目标可以在单独的重构中迁移到此模式。

#### 3b. 将 MCP 安装文档替换为 JSON 配置合并

遵循 Kiro 模式 (`src/targets/kiro.ts:68-92`) 并加强安全性：

- [x] 如果存在，读取现有 `mcp_config.json`
- [x] 覆盖前备份 (`backupFile()`)
- [x] 解析现有 JSON（如果损坏则警告并替换；添加 `!Array.isArray()` 守卫）
- [x] 在 `mcpServers` 键合并：插件条目覆盖同名条目，保留用户条目
- [x] 保留现有文件中所有其他顶级键
- [x] 以**受限权限** (`0o600`) 写入合并结果
- [x] 写入工作区作用域时发出警告（根据文档，Windsurf `mcp_config.json` 仅全局可用）

```typescript
// 带安全加固的 MCP 配置合并
if (bundle.mcpConfig) {
  const mcpPath = path.join(outputRoot, "mcp_config.json")
  const backupPath = await backupFile(mcpPath)
  if (backupPath) {
    console.log(`Backed up existing mcp_config.json to ${backupPath}`)
  }

  let existingConfig: Record<string, unknown> = {}
  if (await pathExists(mcpPath)) {
    try {
      const parsed = await readJson<unknown>(mcpPath)
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        existingConfig = parsed as Record<string, unknown>
      }
    } catch {
      console.warn("Warning: existing mcp_config.json could not be parsed and will be replaced.")
    }
  }

  const existingServers =
    existingConfig.mcpServers &&
    typeof existingConfig.mcpServers === "object" &&
    !Array.isArray(existingConfig.mcpServers)
      ? (existingConfig.mcpServers as Record<string, unknown>)
      : {}
  const merged = { ...existingConfig, mcpServers: { ...existingServers, ...bundle.mcpConfig.mcpServers } }
  await writeJsonSecure(mcpPath, merged)  // 0o600 权限
}
```

### 研究洞察（第 3b 阶段）

**安全审查（高）：** `src/utils/files.ts` 中当前的 `writeJson()` 使用默认 umask (`0o644`) —— 全局可读。同步目标都对包含机密的文件使用 `{ mode: 0o600 }`。Windsurf writer（和 Kiro writer）必须同样如此。

**实现：** 添加 `writeJsonSecure()` 辅助函数或向 `writeJson()` 添加 `mode` 参数：

```typescript
// src/utils/files.ts
export async function writeJsonSecure(filePath: string, data: unknown): Promise<void> {
  const content = JSON.stringify(data, null, 2)
  await ensureDir(path.dirname(filePath))
  await fs.writeFile(filePath, content + "\n", { encoding: "utf8", mode: 0o600 })
}
```

**安全审查（中）：** 备份文件继承默认权限。当源文件可能包含机密时，确保 `backupFile()` 也对备份副本设置 `0o600`。

**安全审查（中）：** 工作区 `mcp_config.json` 可能提交到 git。写入工作区作用域后发出警告：

```
Warning: .windsurf/mcp_config.json may contain secrets. Ensure it is in .gitignore.
```

**TypeScript 审查：** `readJson<Record<string, unknown>>` 断言不安全 —— 有效的 JSON 数组或字符串通过解析但类型失败。已添加 `!Array.isArray()` 守卫。

**TypeScript 审查：** `bundle.mcpConfig` 的空检查已足够 —— 非空时，`mcpServers` 保证有条目（转换器对空服务器返回 null）。从 `bundle.mcpConfig && Object.keys(...)` 简化而来。

**Windsurf 文档（重要）：** `mcp_config.json` 是**仅全局配置** —— Windsurf 没有按项目 MCP 配置支持。在工作区作用域的 `.windsurf/` 中写入它可能不会被 Windsurf 发现。发出警告，但仍写入文件以保持向前兼容。

#### 3c. 更新后的 writer 结构

```typescript
export async function writeWindsurfBundle(outputRoot: string, bundle: WindsurfBundle): Promise<void> {
  await ensureDir(outputRoot)

  // 写入智能体 workflow
  if (bundle.agentWorkflows.length > 0) {
    const agentDir = path.join(outputRoot, "workflows", "agents")
    await ensureDir(agentDir)
    for (const workflow of bundle.agentWorkflows) {
      validatePathSafe(workflow.name, "agent workflow")
      const content = formatFrontmatter({ description: workflow.description }, `# ${workflow.name}\n\n${workflow.body}`)
      await writeText(path.join(agentDir, `${workflow.name}.md`), content + "\n")
    }
  }

  // 写入命令 workflow
  if (bundle.commandWorkflows.length > 0) {
    const cmdDir = path.join(outputRoot, "workflows", "commands")
    await ensureDir(cmdDir)
    for (const workflow of bundle.commandWorkflows) {
      validatePathSafe(workflow.name, "command workflow")
      const content = formatFrontmatter({ description: workflow.description }, `# ${workflow.name}\n\n${workflow.body}`)
      await writeText(path.join(cmdDir, `${workflow.name}.md`), content + "\n")
    }
  }

  // 复制 skill 目录
  if (bundle.skillDirs.length > 0) {
    const skillsDir = path.join(outputRoot, "skills")
    await ensureDir(skillsDir)
    for (const skill of bundle.skillDirs) {
      validatePathSafe(skill.name, "skill directory")
      const destDir = path.join(skillsDir, skill.name)
      const resolvedDest = path.resolve(destDir)
      if (!resolvedDest.startsWith(path.resolve(skillsDir))) {
        console.warn(`Warning: Skill name "${skill.name}" escapes skills/. Skipping.`)
        continue
      }
      await copyDir(skill.sourceDir, destDir)
    }
  }

  // 合并 MCP 配置（见上文 3b）
  if (bundle.mcpConfig) {
    // ... 来自 3b 的合并逻辑
  }
}
```

### 第四阶段：CLI 接线

**文件：** `src/commands/install.ts`、`src/commands/convert.ts`

#### 4a. 向两个命令添加 `--scope` 标志

```typescript
scope: {
  type: "string",
  description: "Scope level: global | workspace (default varies by target)",
},
```

- [x] 向 `install.ts` 添加 `scope` 参数
- [x] 向 `convert.ts` 添加 `scope` 参数

#### 4b. 使用类型守卫验证作用域

使用适当的类型守卫代替不安全的 `as TargetScope` 转换：

```typescript
function isTargetScope(value: string): value is TargetScope {
  return value === "global" || value === "workspace"
}

const scopeValue = args.scope ? String(args.scope) : undefined
if (scopeValue !== undefined) {
  if (!target.supportedScopes) {
    throw new Error(`Target "${targetName}" does not support the --scope flag.`)
  }
  if (!isTargetScope(scopeValue) || !target.supportedScopes.includes(scopeValue)) {
    throw new Error(`Target "${targetName}" does not support --scope ${scopeValue}. Supported: ${target.supportedScopes.join(", ")}`)
  }
}
const resolvedScope = scopeValue ?? target.defaultScope ?? "workspace"
```

- [x] 添加 `isTargetScope` 类型守卫
- [x] 在两个命令中添加作用域验证（单一块，不是两个独立检查）

### 研究洞察（第 4b 阶段）

**TypeScript 审查：** 原始计划在验证前将 `scopeValue` 转换为 `TargetScope` —— 类型谎言。使用适当的类型守卫函数来保持类型系统诚实。

**简洁性审查：** 通过上述类型守卫方法，两步验证（检查支持，然后检查存在）可以合并为一个块。

#### 4c. 更新输出根目录解析

两个命令现在使用来自第 0a 阶段的共享 `resolveTargetOutputRoot`。

- [x] 为主目标调用共享函数并传入 `scope: resolvedScope`
- [x] 默认作用域：`target.defaultScope ?? "workspace"`（仅在目标支持作用域时使用）

#### 4d. 处理 `--also` 目标

`--scope` 仅适用于主 `--to` 目标。额外的 `--also` 目标使用它们自己的 `defaultScope`。

- [x] 为 `--also` 目标传递 `handler.defaultScope`（每个使用自己的默认值）
- [x] 更新两个命令中的 `--also` 循环以使用目标特定的作用域解析

### 研究洞察（第 4d 阶段）

**架构审查：** 用户无法为 `--also` 目标指定作用域（例如 `--also windsurf:workspace`）。接受为 v0.11.0 的已知限制。如果用户需要 windsurf 的工作区作用域，他们可以运行两个单独的命令。添加代码注释，指示未来会在何处添加按目标作用域覆盖。

### 第五阶段：测试

**文件：** `tests/windsurf-converter.test.ts`、`tests/windsurf-writer.test.ts`

#### 5a. 更新转换器测试

- [x] 移除所有 AGENTS.md 测试（第 275-303 行：空插件、CLAUDE.md 缺失）
- [x] 移除所有 `mcpSetupDoc` 测试（第 305-366 行：stdio、HTTP/SSE、编辑、null）
- [x] 更新 `fixturePlugin` 默认值 —— 移除 `agentsMd` 和 `mcpSetupDoc` 引用
- [x] 添加 `mcpConfig` 测试：
  - stdio 服务器生成正确的 JSON 结构，含 `command`、`args`、`env`
  - HTTP/SSE 服务器生成正确的 JSON 结构，含 `serverUrl`、`headers`
  - 混合服务器（stdio + HTTP）都包含
  - 环境变量包含（未编辑）—— 验证实际值存在
  - `hasPotentialSecrets()` 对敏感键发出 console.warn
  - `hasPotentialSecrets()` 在无敏感键时不发出警告
  - 无服务器生成 null mcpConfig
  - 空 bundle 有 null mcpConfig
  - 无命令且无 URL 的服务器被跳过并发出警告

#### 5b. 更新 writer 测试

- [x] 移除 AGENTS.md 测试（备份测试、创建测试、双重嵌套 AGENTS.md 父目录测试）
- [x] 移除双重嵌套防护测试（防护已移除）
- [x] 移除 `mcp-setup.md` 写入测试
- [x] 更新 `emptyBundle` fixture —— 移除 `agentsMd`、`mcpSetupDoc`，添加 `mcpConfig: null`
- [x] 添加 `mcp_config.json` 测试：
  - 将 mcp_config.json 写入 outputRoot
  - 与现有 mcp_config.json 合并（保留用户服务器）
  - 覆盖前备份现有 mcp_config.json
  - 处理损坏的现有 mcp_config.json（警告并替换）
  - 处理根为数组（不是对象）的现有 mcp_config.json
  - 处理 `mcpServers: null` 的现有 mcp_config.json
  - 保留现有文件中的非 mcpServers 键
  - 服务器名称冲突：插件条目获胜
  - 文件权限为 0o600（非全局可读）
- [x] 更新完整 bundle 测试 —— writer 直接写入 outputRoot（无 `.windsurf/` 嵌套）

#### 5c. 添加作用域解析测试

测试共享的 `resolveTargetOutputRoot` 函数：

- [x] Windsurf 默认作用域为 "global" -> 解析为 `~/.codeium/windsurf/`
- [x] 显式 `--scope workspace` -> 解析为 `cwd/.windsurf/`
- [x] `--output` 覆盖作用域解析（全局和工作区都适用）
- [x] Windsurf 无效作用域值 -> 报错
- [x] 非作用域目标（如 opencode）使用 `--scope` -> 报错
- [x] `--also windsurf` 使用 windsurf 的默认作用域 ("global")
- [x] `isTargetScope` 类型守卫正确识别有效/无效值

### 第六阶段：文档

**文件：** `README.md`、`CHANGELOG.md`

- [x] 更新 README.md Windsurf 部分以提及 `--scope` 标志和全局默认值
- [x] 为 v0.11.0 添加 CHANGELOG 条目，记录破坏性变更
- [x] 记录迁移路径：`--scope workspace` 恢复旧行为
- [x] 说明 Windsurf `mcp_config.json` 仅全局可用（工作区 MCP 配置可能不会被发现）

## 验收标准

- [x] `install compound-engineering --to windsurf` 默认写入 `~/.codeium/windsurf/`
- [x] `install compound-engineering --to windsurf --scope workspace` 写入 `cwd/.windsurf/`
- [x] `--output /custom/path` 覆盖两个命令的作用域
- [x] 不支持的目标使用 `--scope` 会产生清晰的错误
- [x] `mcp_config.json` 与现有文件合并（创建备份，保留用户条目）
- [x] `mcp_config.json` 以 `0o600` 权限写入（非全局可读）
- [x] 任何作用域都不生成 AGENTS.md
- [x] 环境变量机密包含在 `mcp_config.json` 中，console.warn 列出受影响的服务器
- [x] stdio 和 HTTP/SSE MCP 服务器都包含在 `mcp_config.json` 中
- [x] 所有现有测试已更新，所有新测试通过
- [x] 其他目标无回归
- [x] `resolveTargetOutputRoot` 提取为共享工具函数（无重复）

## 依赖与风险

**风险：全局 workflow 路径未记录。** Windsurf 可能不会从 `~/.codeium/windsurf/workflows/` 发现 workflow。缓解：在头脑风暴中记录为已知假设。如果全局 workflow 未被发现，用户可以使用 `--scope workspace`。

**风险：对现有 v0.10.0 用户的破坏性变更。** 缓解：清晰记录迁移路径。`--scope workspace` 恢复之前的行为。目标是实验性的，用户群很小。

**风险：Windsurf 不读取工作区 `mcp_config.json`。** 根据 Windsurf 文档，`mcp_config.json` 是仅全局配置。工作区作用域写入文件以保持向前兼容但会发出警告。主要用例是全局作用域。

**风险：`mcp_config.json` 中的机密提交到 git。** 缓解：`0o600` 文件权限、关于敏感环境变量的 console.warn、工作区作用域的 `.gitignore` 警告。

## 参考与研究

- 规范：`docs/specs/windsurf.md`（组件映射的权威参考）
- Kiro MCP 合并模式：[src/targets/kiro.ts:68-92](../../src/targets/kiro.ts)
- 同步机密警告：[src/commands/sync.ts:20-28](../../src/commands/sync.ts)
- Windsurf MCP 文档：https://docs.windsurf.com/windsurf/cascade/mcp
- Windsurf skill 全局路径：https://docs.windsurf.com/windsurf/cascade/skills
- Windsurf MCP 教程：https://windsurf.com/university/tutorials/configuring-first-mcp-server
- 添加转换器目标（学习）：[docs/solutions/adding-converter-target-providers.md](../solutions/adding-converter-target-providers.md)
- 插件版本控制（学习）：[docs/solutions/plugin-versioning-requirements.md](../solutions/plugin-versioning-requirements.md)
