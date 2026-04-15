---
title: 添加新的转换器目标提供方
category: architecture
tags: [converter, target-provider, plugin-conversion, multi-platform, pattern]
created: 2026-02-23
severity: medium
component: converter-cli
problem_type: best_practice
root_cause: architectural_pattern
---

# 添加新的转换器目标提供方

## 问题

为新的 AI 平台（如 Copilot、Windsurf、Qwen）添加支持时，转换器 CLI 架构要求跨类型、转换器、写入器、CLI 集成和测试保持一致实现。如果没有文档化的模式和经验，新目标需要更长时间实现，且存在架构不一致的风险。

## 解决方案

compound-engineering-plugin 使用一种经过验证的 **6 阶段目标提供方模式**，已成功应用于 10 个目标：

1. **OpenCode**（主要目标，参考实现）
2. **Codex**（第二个目标，已建立模式）
3. **Droid/Factory**（工作流/智能体转换）
4. **Pi**（MCPorter 生态系统）
5. **Gemini CLI**（内容转换模式）
6. **Copilot**（GitHub 原生，MCP 前缀）
7. **Kiro**（有限的 MCP 支持）
8. **Windsurf**（基于规则的格式）
9. **OpenClaw**（开放智能体格式）
10. **Qwen**（Qwen 智能体格式）

每次实现都严格遵循这一架构，确保一致性和可维护性。

## 架构：6 阶段模式

### Phase 1：类型定义（`src/types/{target}.ts`）

**目的：** 为中间 bundle 格式定义 TypeScript 类型

**关键模式：**

```typescript
// 转换器和写入器使用的导出 bundle 类型
export type {TargetName}Bundle = {
  // 与目标格式匹配的组件数组
  agents?: {TargetName}Agent[]
  commands?: {TargetName}Command[]
  skillDirs?: {TargetName}SkillDir[]
  mcpServers?: Record<string, {TargetName}McpServer>
  // 目标特定字段
  setup?: string  // 说明文件内容
}

// 单个组件类型
export type {TargetName}Agent = {
  name: string
  content: string  // 完整文件内容（如适用，含 frontmatter）
  category?: string  // 例如 "agent"、"rule"、"playbook"
  meta?: Record<string, unknown>  // 目标特定元数据
}
```

**关键经验：**

- 始终包含 `content` 字段（完整文件文本）而非分解字段 — 更简单，且与文件写入方式匹配
- 对复杂部分使用中间类型，使各部分构建可独立测试
- 除非必要，避免在基础 bundle 中放置目标特定字段 — 力求跨目标共享结构
- 如果目标有文件类型变体（智能体 vs. 命令 vs. 规则），则包含 `category` 字段

**参考实现：**
- OpenCode：`src/types/opencode.ts`（命令 + 智能体拆分）
- Copilot：`src/types/copilot.ts`（智能体 + skills + MCP）
- Windsurf：`src/types/windsurf.ts`（基于规则的格式）

---

### Phase 2：转换器（`src/converters/claude-to-{target}.ts`）

**目的：** 将 Claude Code 插件格式 → 目标特定的 bundle 格式

**关键模式：**

```typescript
export type ClaudeTo{Target}Options = ClaudeToOpenCodeOptions  // 复用通用选项

export function convertClaudeTo{Target}(
  plugin: ClaudePlugin,
  _options: ClaudeTo{Target}Options,
): {Target}Bundle {
  // 预扫描：构建交叉引用解析的映射（智能体、命令）
  // 如果目标需要去重或引用跟踪，则需要
  const refMap: Record<string, string> = {}
  for (const agent of plugin.agents) {
    refMap[normalize(agent.name)] = macroName(agent.name)
  }

  // Phase 1：转换智能体
  const agents = plugin.agents.map(a => convert{Target}Agent(a, usedNames, refMap))

  // Phase 2：转换命令（可能依赖智能体名称进行去重）
  const commands = plugin.commands.map(c => convert{Target}Command(c, usedNames, refMap))

  // Phase 3：处理 skills（通常是透传，有时需要转换）
  const skillDirs = plugin.skills.map(s => ({ name: s.name, sourceDir: s.sourceDir }))

  // Phase 4：转换 MCP 服务器（目标特定的前缀/类型映射）
  const mcpConfig = convertMcpServers(plugin.mcpServers)

  // Phase 5：对不支持的功能发出警告
  if (plugin.hooks && Object.keys(plugin.hooks.hooks).length > 0) {
    console.warn("Warning: {Target} does not support hooks. Hooks were skipped.")
  }

  return { agents, commands, skillDirs, mcpConfig }
}
```

**内容转换（`transformContentFor{Target}`）：**

同时应用于智能体正文和命令正文，以重写路径、命令引用和智能体提及：

```typescript
export function transformContentFor{Target}(body: string): string {
  let result = body

  // 1. 重写路径（.claude/ → .github/，~/.claude/ → ~/.{target}/）
  result = result
    .replace(/~\/\.claude\//g, `~/.${targetDir}/`)
    .replace(/\.claude\//g, `.${targetDir}/`)

  // 2. 转换 Task 智能体调用（为自然语言）
  const taskPattern = /Task\s+([a-z][a-z0-9-]*)\(([^)]+)\)/gm
  result = result.replace(taskPattern, (_match, agentName: string, args: string) => {
    const skillName = normalize(agentName)
    return `Use the ${skillName} skill to: ${args.trim()}`
  })

  // 3. 扁平化斜杠命令（/workflows:plan → /plan）
  const slashPattern = /(?<![:\w])\/([a-z][a-z0-9_:-]*?)(?=[\s,."')\]}`]|$)/gi
  result = result.replace(slashPattern, (match, commandName: string) => {
    if (commandName.includes("/")) return match  // 跳过文件路径
    const normalized = normalize(commandName)
    return `/${normalized}`
  })

  // 4. 转换 @agent-name 引用
  const agentPattern = /@([a-z][a-z0-9-]*-(?:agent|reviewer|analyst|...))/gi
  result = result.replace(agentPattern, (_match, agentName: string) => {
    return `the ${normalize(agentName)} agent`  // 或 "rule"、"playbook" 等
  })

  // 5. 移除示例（如果目标不支持）
  result = result.replace(/<examples>[\s\S]*?<\/examples>/g, "")

  return result
}
```

**去重模式（`uniqueName`）：**

当目标具有扁平命名空间（Copilot、Windsurf）或发生名称冲突时使用：

```typescript
function uniqueName(base: string, used: Set<string>): string {
  if (!used.has(base)) {
    used.add(base)
    return base
  }
  let index = 2
  while (used.has(`${base}-${index}`)) {
    index += 1
  }
  const name = `${base}-${index}`
  used.add(name)
  return name
}

function normalizeName(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return "item"
  const normalized = trimmed
    .toLowerCase()
    .replace(/[\\/]+/g, "-")
    .replace(/[:\s]+/g, "-")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
  return normalized || "item"
}

// 扁平化：去掉命名空间前缀（workflows:plan → plan）
function flattenCommandName(name: string): string {
  const normalized = normalizeName(name)
  return normalized.replace(/^[a-z]+-/, "")  // 去掉第一个短横线前的前缀
}
```

**关键经验：**

1. **预扫描交叉引用** — 如果目标需要引用名称（宏、URI、ID），在转换前构建映射以避免名称冲突并实现去重。

2. **内容转换很脆弱** — 大量测试。适用于斜杠命令的模式可能会误匹配文件路径。使用负向前瞻跳过 `/etc`、`/usr`、`/var` 等。

3. **简化启发式，信任结构映射** — 不要尝试解析智能体正文中的 "You are..." 或 "NEVER do..." 模式。而是将 agent.description → Overview、agent.body → Procedure、agent.capabilities → Specifications。启发式在边界情况下会失败，且难以测试。

4. **尽早并一致地规范化** — 在整个过程中使用相同的 `normalizeName()` 函数。不一致的规范化会导致去重 bug。

5. **MCP 服务器需要目标特定的处理：**
   - **OpenCode：** 合并到 `opencode.json`（保留用户键）
   - **Copilot：** 环境变量前缀为 `COPILOT_MCP_`，输出 JSON
   - **Windsurf：** 以目标特定格式写入 MCP 配置
   - **Kiro：** 有限的 MCP 支持，检查兼容性

6. **对不支持的功能发出警告** — Hooks、Gemini 扩展、Kiro 不兼容的 MCP 类型。输出到 stderr 并继续转换。

**参考实现：**
- OpenCode：`src/converters/claude-to-opencode.ts`（最全面）
- Copilot：`src/converters/claude-to-copilot.ts`（MCP 前缀模式）
- Windsurf：`src/converters/claude-to-windsurf.ts`（基于规则的转换）

---

### Phase 3：写入器（`src/targets/{target}.ts`）

**目的：** 将转换后的 bundle 以目标特定的目录结构写入磁盘

**关键模式：**

```typescript
export async function write{Target}Bundle(outputRoot: string, bundle: {Target}Bundle): Promise<void> {
  const paths = resolve{Target}Paths(outputRoot)
  await ensureDir(paths.root)

  // 写入每种组件类型
  if (bundle.agents?.length > 0) {
    const agentsDir = path.join(paths.root, "agents")
    for (const agent of bundle.agents) {
      await writeText(path.join(agentsDir, `${agent.name}.ext`), agent.content + "\n")
    }
  }

  if (bundle.commands?.length > 0) {
    const commandsDir = path.join(paths.root, "commands")
    for (const command of bundle.commands) {
      await writeText(path.join(commandsDir, `${command.name}.ext`), command.content + "\n")
    }
  }

  // 复制 skills（透传情况）
  if (bundle.skillDirs?.length > 0) {
    const skillsDir = path.join(paths.root, "skills")
    for (const skill of bundle.skillDirs) {
      await copyDir(skill.sourceDir, path.join(skillsDir, skill.name))
    }
  }

  // 写入生成的 skills（从命令转换而来）
  if (bundle.generatedSkills?.length > 0) {
    const skillsDir = path.join(paths.root, "skills")
    for (const skill of bundle.generatedSkills) {
      await writeText(path.join(skillsDir, skill.name, "SKILL.md"), skill.content + "\n")
    }
  }

  // 写入 MCP 配置（目标特定的位置和格式）
  if (bundle.mcpServers && Object.keys(bundle.mcpServers).length > 0) {
    const mcpPath = path.join(paths.root, "mcp.json")  // 或 copilot-mcp-config.json 等
    const backupPath = await backupFile(mcpPath)
    if (backupPath) {
      console.log(`Backed up existing MCP config to ${backupPath}`)
    }
    await writeJson(mcpPath, { mcpServers: bundle.mcpServers })
  }

  // 写入说明或设置指南
  if (bundle.setupInstructions) {
    const setupPath = path.join(paths.root, "setup-instructions.md")
    await writeText(setupPath, bundle.setupInstructions + "\n")
  }
}

// 避免双重嵌套（.target/.target/）
function resolve{Target}Paths(outputRoot: string) {
  const base = path.basename(outputRoot)
  // 如果已经指向 .target，直接写入其中
  if (base === ".target") {
    return { root: outputRoot }
  }
  // 否则嵌套在 .target 下
  return { root: path.join(outputRoot, ".target") }
}
```

**备份模式（仅 MCP 配置）：**

MCP 配置通常是预先存在且由用户编辑的。覆盖前备份：

```typescript
// 来自 src/utils/files.ts
export async function backupFile(filePath: string): Promise<string | null> {
  if (!existsSync(filePath)) return null
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
  const dirname = path.dirname(filePath)
  const basename = path.basename(filePath)
  const ext = path.extname(basename)
  const name = basename.slice(0, -ext.length)
  const backupPath = path.join(dirname, `${name}.${timestamp}${ext}`)
  await copyFile(filePath, backupPath)
  return backupPath
}
```

**关键经验：**

1. **始终检查双重嵌套** — 如果输出根已经是 `.target`，不要再嵌套。模式：
   ```typescript
   if (path.basename(outputRoot) === ".target") {
     return { root: outputRoot }  // 直接写入
   }
   return { root: path.join(outputRoot, ".target") }  // 嵌套
   ```

2. **使用 `writeText` 和 `writeJson` 辅助函数** — 它们一致地处理目录创建和行尾

3. **覆盖前备份 MCP 配置** — MCP JSON 文件通常是手写的。始终带时间戳备份。

4. **空 bundle 应优雅成功** — 如果组件数组为空，不要失败。许多插件可能没有命令或没有 skills。

5. **文件扩展名很重要** — 精确匹配目标约定：
   - Copilot：`.agent.md`（注意中间的点）
   - Windsurf：规则用 `.md`
   - OpenCode：命令用 `.md`

6. **敏感文件的权限** — 包含 API 密钥的 MCP 配置应使用 `0o600`：
   ```typescript
   await writeJson(mcpPath, config, { mode: 0o600 })
   ```

**参考实现：**
- Droid：`src/targets/droid.ts`（更简单的模式，适合学习）
- Copilot：`src/targets/copilot.ts`（双重嵌套防护模式）
- Windsurf：`src/targets/windsurf.ts`（基于规则的输出）

---

### Phase 4：CLI 接线

**文件：`src/targets/index.ts`**

在全局目标注册表中注册新目标：

```typescript
import { convertClaudeTo{Target} } from "../converters/claude-to-{target}"
import { write{Target}Bundle } from "./{target}"
import type { {Target}Bundle } from "../types/{target}"

export const targets: Record<string, TargetHandler<any>> = {
  // ... 现有目标 ...
  {target}: {
    name: "{target}",
    implemented: true,
    convert: convertClaudeTo{Target} as TargetHandler<{Target}Bundle>["convert"],
    write: write{Target}Bundle as TargetHandler<{Target}Bundle>["write"],
  },
}
```

**文件：`src/commands/convert.ts` 和 `src/commands/install.ts`**

添加输出根解析：

```typescript
// 在 resolveTargetOutputRoot() 中
if (targetName === "{target}") {
  return path.join(outputRoot, ".{target}")
}

// 更新 --to 标志描述
const toDescription = "Target format (opencode | codex | droid | cursor | pi | copilot | gemini | kiro | windsurf | openclaw | qwen | all)"
```

---

### Phase 5：同步支持（可选）

**文件：`src/sync/{target}.ts`**

如果目标支持同步个人 skills 和 MCP 服务器：

```typescript
export async function syncTo{Target}(outputRoot: string): Promise<void> {
  const personalSkillsDir = path.join(expandHome("~/.claude/skills"))
  const personalSettings = loadSettings(expandHome("~/.claude/settings.json"))

  const skillsDest = path.join(outputRoot, ".{target}", "skills")
  await ensureDir(skillsDest)

  // 符号链接个人 skills
  if (existsSync(personalSkillsDir)) {
    const skills = readdirSync(personalSkillsDir)
    for (const skill of skills) {
      if (!isValidSkillName(skill)) continue
      const source = path.join(personalSkillsDir, skill)
      const dest = path.join(skillsDest, skill)
      await forceSymlink(source, dest)
    }
  }

  // 如适用，合并 MCP 服务器
  if (personalSettings.mcpServers) {
    const mcpPath = path.join(outputRoot, ".{target}", "mcp.json")
    const existing = readJson(mcpPath) || {}
    const merged = {
      ...existing,
      mcpServers: {
        ...existing.mcpServers,
        ...personalSettings.mcpServers,
      },
    }
    await writeJson(mcpPath, merged, { mode: 0o600 })
  }
}
```

**文件：`src/commands/sync.ts`**

```typescript
// 添加到 validTargets 数组
const validTargets = ["opencode", "codex", "droid", "pi", "copilot", "gemini", "kiro", "windsurf", "openclaw", "qwen", "{target}"] as const

// 在 resolveOutputRoot() 中
case "{target}":
  return path.join(process.cwd(), ".{target}")

// 在 main switch 中
case "{target}":
  await syncTo{Target}(outputRoot)
  break
```

---

### Phase 6：测试

**文件：`tests/{target}-converter.test.ts`**

使用内联 `ClaudePlugin` fixture 测试转换器：

```typescript
describe("convertClaudeTo{Target}", () => {
  it("converts agents to {target} format", () => {
    const plugin: ClaudePlugin = {
      name: "test",
      agents: [
        {
          name: "test-agent",
          description: "Test description",
          body: "Test body",
          capabilities: ["Cap 1", "Cap 2"],
        },
      ],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeTo{Target}(plugin, {})

    expect(bundle.agents).toHaveLength(1)
    expect(bundle.agents[0].name).toBe("test-agent")
    expect(bundle.agents[0].content).toContain("Test description")
  })

  it("normalizes agent names", () => {
    const plugin: ClaudePlugin = {
      name: "test",
      agents: [
        { name: "Test Agent", description: "", body: "", capabilities: [] },
      ],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeTo{Target}(plugin, {})
    expect(bundle.agents[0].name).toBe("test-agent")
  })

  it("deduplicates colliding names", () => {
    const plugin: ClaudePlugin = {
      name: "test",
      agents: [
        { name: "Agent Name", description: "", body: "", capabilities: [] },
        { name: "Agent Name", description: "", body: "", capabilities: [] },
      ],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeTo{Target}(plugin, {})
    expect(bundle.agents.map(a => a.name)).toEqual(["agent-name", "agent-name-2"])
  })

  it("transforms content paths (.claude → .{target})", () => {
    const result = transformContentFor{Target}("See ~/.claude/config")
    expect(result).toContain("~/.{target}/config")
  })

  it("warns when hooks are present", () => {
    const spy = jest.spyOn(console, "warn")
    const plugin: ClaudePlugin = {
      name: "test",
      agents: [],
      commands: [],
      skills: [],
      hooks: { hooks: { "file:save": "test" } },
    }

    convertClaudeTo{Target}(plugin, {})
    expect(spy).toHaveBeenCalledWith(expect.stringContaining("hooks"))
  })
})
```

**文件：`tests/{target}-writer.test.ts`**

使用临时目录（来自 `tmp` 包）测试写入器：

```typescript
describe("write{Target}Bundle", () => {
  it("writes agents to {target} format", async () => {
    const tmpDir = await tmp.dir()
    const bundle: {Target}Bundle = {
      agents: [{ name: "test", content: "# Test\nBody" }],
      commands: [],
      skillDirs: [],
    }

    await write{Target}Bundle(tmpDir.path, bundle)

    const written = readFileSync(path.join(tmpDir.path, ".{target}", "agents", "test.ext"), "utf-8")
    expect(written).toContain("# Test")
  })

  it("does not double-nest when output root is .{target}", async () => {
    const tmpDir = await tmp.dir()
    const targetDir = path.join(tmpDir.path, ".{target}")
    await ensureDir(targetDir)

    const bundle: {Target}Bundle = {
      agents: [{ name: "test", content: "# Test" }],
      commands: [],
      skillDirs: [],
    }

    await write{Target}Bundle(targetDir, bundle)

    // 应直接写入 targetDir，而非 targetDir/.{target}
    const written = path.join(targetDir, "agents", "test.ext")
    expect(existsSync(written)).toBe(true)
  })

  it("backs up existing MCP config", async () => {
    const tmpDir = await tmp.dir()
    const mcpPath = path.join(tmpDir.path, ".{target}", "mcp.json")
    await ensureDir(path.dirname(mcpPath))
    await writeJson(mcpPath, { existing: true })

    const bundle: {Target}Bundle = {
      agents: [],
      commands: [],
      skillDirs: [],
      mcpServers: { "test": { command: "test" } },
    }

    await write{Target}Bundle(tmpDir.path, bundle)

    // 备份应存在
    const backups = readdirSync(path.dirname(mcpPath)).filter(f => f.includes("mcp") && f.includes("-"))
    expect(backups.length).toBeGreaterThan(0)
  })
})
```

**关键测试模式：**

- 分别测试规范化、去重、内容转换
- 使用内联插件 fixture（非基于文件）
- 对于写入器测试，使用临时目录并验证文件存在性
- 测试边界情况：空名称、空正文、特殊字符
- 测试错误处理：缺失文件、权限问题

---

## 文档要求

**文件：`docs/specs/{target}.md`**

记录目标格式规范：

- 最后验证日期（链接到官方文档）
- 配置文件位置（项目级 vs. 用户级）
- 智能体/命令/skill 格式及字段描述
- MCP 配置结构
- 字符限制（如有）
- 示例文件

**文件：`README.md`**

添加到支持目标列表并包含使用示例。

---

## 常见陷阱与解决方案

| 陷阱 | 解决方案 |
|---------|----------|
| **双重嵌套**（`.copilot/.copilot/`） | 嵌套前检查 `path.basename(outputRoot)` |
| **名称规范化不一致** | 在所有地方使用同一个 `normalizeName()` 函数 |
| **脆弱的内容转换** | 针对边界情况测试正则模式（文件路径、URL） |
| **启发式章节提取失败** | 使用结构映射（description → Overview，body → Procedure） |
| **MCP 配置覆盖用户编辑** | 覆盖前始终带时间戳备份 |
| **Skill 正文未加载** | 验证 `ClaudeSkill` 具有用于文件读取的 `skillPath` 字段 |
| **缺少去重** | 在转换前构建 `usedNames` 集合，传递给每个转换器 |
| **不支持的功能导致静默丢失** | 始终向 stderr 发出警告（hooks、不兼容的 MCP 类型等） |
| **测试隔离失败** | 每个测试使用唯一的临时目录，之后清理 |
| **扁平化后的命令命名空间冲突** | 使用 `uniqueName()` 进行去重，测试多次冲突 |

---

## 添加新目标的检查清单

添加新目标提供方时使用此检查清单：

### 实现
- [ ] 创建 `src/types/{target}.ts`，包含 bundle 和组件类型
- [ ] 实现 `src/converters/claude-to-{target}.ts`，包含转换器和内容转换器
- [ ] 实现 `src/targets/{target}.ts`，包含写入器
- [ ] 在 `src/targets/index.ts` 中注册目标
- [ ] 更新 `src/commands/convert.ts`（添加输出根解析、更新帮助文本）
- [ ] 更新 `src/commands/install.ts`（与 convert.ts 相同）
- [ ] （可选）实现 `src/sync/{target}.ts` 并更新 `src/commands/sync.ts`

### 测试
- [ ] 创建 `tests/{target}-converter.test.ts`，包含转换器测试
- [ ] 创建 `tests/{target}-writer.test.ts`，包含写入器测试
- [ ] （可选）创建 `tests/sync-{target}.test.ts`，包含同步测试
- [ ] 运行完整测试套件：`bun test`
- [ ] 手动测试：`bun run src/index.ts convert --to {target} ./plugins/compound-engineering`

### 文档
- [ ] 创建 `docs/specs/{target}.md`，包含格式规范
- [ ] 更新 `README.md`，在列表中包含目标及使用示例
- [ ] 不要手动添加发布说明；发布自动化负责 GitHub 发布说明和发布拥有的版本

### 版本提升
- [ ] 使用 conventional `feat:` 或 `fix:` 标题，以便发布自动化推断正确的提升
- [ ] 不要手动启动或手动提升 `package.json` 或插件清单中的发布拥有版本行
- [ ] 如果组件计数或描述发生变化，运行 `bun run release:validate`

---

## 参考

### 实现示例

**按优先级排序的参考实现（从易到难）：**

1. **Droid**（`src/targets/droid.ts`、`src/converters/claude-to-droid.ts`）— 最简单的模式，良好的学习基线
2. **Copilot**（`src/targets/copilot.ts`、`src/converters/claude-to-copilot.ts`）— MCP 前缀、双重嵌套防护
3. **Windsurf**（`src/targets/windsurf.ts`、`src/converters/claude-to-windsurf.ts`）— 基于规则的转换
4. **OpenCode**（`src/converters/claude-to-opencode.ts`）— 最全面，处理命令结构和配置合并

### 关键工具

- `src/utils/frontmatter.ts` — `formatFrontmatter()` 和 `parseFrontmatter()`
- `src/utils/files.ts` — `writeText()`、`writeJson()`、`copyDir()`、`backupFile()`、`ensureDir()`
- `src/utils/resolve-home.ts` — `expandHome()` 用于 `~/.{target}` 路径解析

### 现有测试

- `tests/copilot-writer.test.ts` — 使用临时目录的写入器测试
- `tests/sync-copilot.test.ts` — 符号链接和配置合并的同步模式

---

## 相关文件

- `plugins/compound-engineering/.claude-plugin/plugin.json` — 版本和组件计数
- `CHANGELOG.md` — 指向 canonical GitHub 发布历史的指针
- `README.md` — 所有目标的使用示例
- `docs/solutions/plugin-versioning-requirements.md` — 发布检查清单
