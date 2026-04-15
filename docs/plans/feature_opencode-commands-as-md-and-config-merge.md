# 特性：OpenCode 命令作为 .md 文件、配置合并及权限默认值修复

**类型：** feature + bug fix（合并）
**日期：** 2026-02-20
**起点：** 分支 `main`，提交 `174cd4c`
**创建特性分支：** `feature/opencode-commands-md-merge-permissions`
**基线测试：** 180 通过，0 失败（开始前运行 `bun test` 确认）

---

## 上下文

### 用户可见目标

运行 `bunx @every-env/compound-plugin install compound-engineering --to opencode` 时，存在三个问题：

1. **命令覆盖 `opencode.json`**：插件命令被写入 `opencode.json` 的 `command` 键，这会替换用户的现有配置文件（写入器执行 `writeJson(configPath, bundle.config)` — 完全覆盖）。用户丢失其个人设置（模型、主题、provider 密钥、之前配置的 MCP 服务器）。

2. **命令应为 `.md` 文件，而非 JSON**：OpenCode 支持将命令定义为 `~/.config/opencode/commands/` 中的独立 `.md` 文件。这是增量且非破坏性的 — 每个命令一个文件，从不触碰 `opencode.json`。

3. **`--permissions broad` 是默认值并污染全局配置**：`--permissions` 标志默认为 `"broad"`，每次安装时都会向 `opencode.json` 写入 14 条 `permission: allow` 和 14 条 `tools: true`。这些是影响**所有** OpenCode 会话的全局设置，而不仅仅是插件命令。即使 `--permissions from-commands` 在语义上也是错误的 — 它将每个命令的 `allowedTools` 限制合并到一个全局块中，这反转了限制语义（一个仅允许 `Read` 的命令与允许 `Bash` 的命令合并后，产生全局 `bash: allow`）。

### 本计划实施后的预期行为

- 命令被写入 `~/.config/opencode/commands/<name>.md`，带有 YAML frontmatter（`description`、`model`）。`command` 键永远不会写入 `opencode.json`。
- `opencode.json` 进行深度合并（而非覆盖）：现有用户键保留，插件的 MCP 服务器被添加。冲突时用户值胜出。
- `--permissions` 默认变为 `"none"` — 除非用户显式传递 `--permissions broad` 或 `--permissions from-commands`，否则不会向 `opencode.json` 写入 `permission` 或 `tools` 条目。

### 相关文件路径

| 文件 | `main` 上的当前状态 | 变更内容 |
|---|---|---|
| `src/types/opencode.ts` | `OpenCodeBundle` 没有 `commandFiles` 字段。有 `OpenCodeCommandConfig` 类型和 `OpenCodeConfig` 上的 `command` 字段。 | 添加 `OpenCodeCommandFile` 类型。向 `OpenCodeBundle` 添加 `commandFiles`。从 `OpenCodeConfig` 移除 `OpenCodeCommandConfig` 类型和 `command` 字段。 |
| `src/converters/claude-to-opencode.ts` | `convertCommands()` 返回 `Record<string, OpenCodeCommandConfig>`。结果设置到 `config.command` 上。`applyPermissions()` 写入 `config.permission` 和 `config.tools`。 | `convertCommands()` 返回 `OpenCodeCommandFile[]`。`config.command` 不再设置。`applyPermissions()` 本身无变更。 |
| `src/targets/opencode.ts` | `writeOpenCodeBundle()` 执行 `writeJson(configPath, bundle.config)` — 完全覆盖。无 `commandsDir`。无合并逻辑。 | 向路径解析器添加 `commandsDir`。写入命令 `.md` 文件并备份。用 `mergeOpenCodeConfig()` 替换覆盖 — 读取现有文件、深度合并、写回。 |
| `src/commands/install.ts` | `--permissions` 默认是 `"broad"`（第 51 行）。 | 将默认值改为 `"none"`。更新描述字符串。 |
| `src/utils/files.ts` | 已有 `readJson()`、`pathExists()`、`backupFile()`。 | 无需更改 — 工具已存在。 |
| `tests/converter.test.ts` | 测试引用 `bundle.config.command`（第 19、74、202-214、243 行）。测试 `"maps commands, permissions, and agents"` 测试 `from-commands` 模式。 | 全部更新为使用 `bundle.commandFiles`。重命名与权限相关的测试以明确其选择性加入性质。 |
| `tests/opencode-writer.test.ts` | 4 个测试，bundle 中均没有 `commandFiles`。`"backs up existing opencode.json before overwriting"` 测试期望完全覆盖。 | 向所有现有 bundle 添加 `commandFiles: []`。重写备份测试以测试合并行为。新增命令文件写入和合并测试。 |
| `tests/cli.test.ts` | 10 个测试。均不检查 commands 目录。 | 添加 `--permissions none` 默认测试。添加命令 `.md` 文件存在性测试。 |
| `AGENTS.md` | 第 10 行："Keep OpenCode output at `opencode.json` and `.opencode/{agents,skills,plugins}`." | 更新为记录命令输出到 `commands/<name>.md`，`opencode.json` 进行深度合并。 |
| `README.md` | 第 54 行："OpenCode output is written to `~/.config/opencode` by default, with `opencode.json` at the root..." | 更新为记录 `.md` 命令文件、合并行为、`--permissions` 默认值。 |

### 前期上下文（调查前）

- **`main` 上无 `docs/decisions/` 目录**：ADRs 将在本计划期间新建。
- **无先前计划触及同一区域**：`2026-02-08-feat-convert-local-md-settings-for-opencode-codex-plan.md` 讨论命令体中的路径重写，但不涉及命令输出格式或权限。
- **OpenCode 文档（通过 context7 MCP 确认，库 `/sst/opencode`）：**
  - 命令 `.md` frontmatter 支持：`description`、`agent`、`model`。不支持 `permission` 或 `tools`。放置于 `~/.config/opencode/commands/`（全局）或 `.opencode/commands/`（项目）。
  - 智能体 `.md` frontmatter 支持：`description`、`mode`、`model`、`temperature`、`tools`、`permission`。放置于 `~/.config/opencode/agents/` 或 `.opencode/agents/`。
  - `opencode.json` 是唯一存放以下配置的地方：`mcp`、全局 `permission`、全局 `tools`、`model`、`provider`、`theme`、`server`、`compaction`、`watcher`、`share`。

### 被拒绝的方案

**1. 将 `allowedTools` 映射到每个智能体 `.md` frontmatter 的权限。**
拒绝：Claude 命令不是智能体。没有命令到智能体的一对一映射。命令不指定使用哪个智能体运行。即使指定了，将多个命令的限制合并到单个智能体的权限上也会丢失每个命令的作用域。智能体 `.md` 文件确实支持 frontmatter 中的 `permission`，但这需要创建仅用于承载权限的合成智能体 — 具有误导性且脆弱。

**2. 将权限写入命令 `.md` 文件的 frontmatter。**
拒绝：OpenCode 命令 `.md` 文件仅在 frontmatter 中支持 `description`、`agent`、`model`。没有 `permission` 或 `tools` 键。已通过 context7 文档确认。任何其他内容都会被静默忽略。

**3. 保持 `from-commands` 为默认值但修复扁平化逻辑。**
拒绝：没有正确的方式将每个命令的工具限制扁平化为单个全局权限块。任何扁平化都会丢失信息并反转语义。

**4. 完全移除 `--permissions` 标志。**
拒绝：某些用户可能希望将权限写入 `opencode.json` 以方便使用。保留该标志并更改默认值保留了选择权。

**5. 将命令同时写成 `.md` 文件和 `opencode.json` 的 `command` 块。**
拒绝：冗余，且违背了避免污染 `opencode.json` 的目的。`.md` 文件是唯一输出格式。

---

## 决策记录

### 决策 1：命令作为独立 `.md` 文件发出，从不写入 `opencode.json`

- **决策：** `convertCommands()` 返回 `OpenCodeCommandFile[]`（每个命令一个带有 YAML frontmatter 的 `.md` 文件）。`command` 键从不在 `OpenCodeConfig` 上设置。写入器为每个文件创建 `<commandsDir>/<name>.md`。
- **上下文：** OpenCode 支持两种等效的命令格式 — JSON 配置和 `.md` 文件。`.md` 格式是增量（新文件）而非破坏性的（重写 JSON）。这与智能体和 skills 已作为 `.md` 文件处理的方式一致。
- **被拒绝的替代方案：** 仅 JSON（破坏性）、两种格式（冗余）。见上文被拒绝的方案。
- **假设：** OpenCode 在运行时从 `commands/` 目录解析命令。已通过文档确认。
- **反转触发条件：** 如果 OpenCode 弃用 `.md` 命令文件或格式不兼容地改变。

### 决策 2：`opencode.json` 深度合并，而非覆盖

- **决策：** `writeOpenCodeBundle()` 读取现有的 `opencode.json`（如果存在），深度合并插件提供的键（MCP 服务器，以及当 `--permissions` 不是 `none` 时可选的 permission/tools），不覆盖用户设置的值，然后写入合并结果。冲突时用户键始终胜出。
- **上下文：** 用户在 `opencode.json` 中有个人配置（API 密钥、模型偏好、主题、现有 MCP 服务器）。当前的完全覆盖会破坏所有这些。
- **被拒绝的替代方案：** 完全跳过写入 `opencode.json` — 拒绝，因为 MCP 服务器必须写在那里（没有 `.md` 替代方案）。
- **假设：** `src/utils/files.ts` 中已存在 `readJson()` 和 `pathExists()`。现有文件中格式错误的 JSON 应发出警告并回退到仅插件配置（不要崩溃，不要破坏）。
- **反转触发条件：** 如果 OpenCode 添加了不需要 `opencode.json` 的插件 MCP 服务器注册机制。

### 决策 3：`--permissions` 默认值从 `"broad"` 改为 `"none"`

- **决策：** `--permissions` CLI 标志默认值从 `"broad"` 变为 `"none"`。除非用户显式选择加入，否则不会向 `opencode.json` 写入 `permission` 或 `tools` 键。
- **上下文：** `"broad"` 会静默写入 14 条全局工具权限。`"from-commands"` 存在语义反转 bug（将每个命令的限制合并为全局允许）。两者都会破坏用户配置。`applyPermissions()` 在 `"none"` 时已提前返回（第 299 行：`if (mode === "none") return`），因此该函数无需更改。
- **被拒绝的替代方案：** 修复 `from-commands` 扁平化 — 在仅有全局目标的情况下无法正确实现。完全移除标志 — 对高级用户过于限制。
- **假设：** 模式为 `"none"` 的 `applyPermissions()` 函数使 `config.permission` 和 `config.tools` 保持 `undefined`。
- **反转触发条件：** 如果 OpenCode 添加了每个命令的权限作用域，`from-commands` 可能再次变得有意义。

---

## 待创建 ADR

创建 `docs/decisions/` 目录（在 `main` 上不存在）。ADRs 遵循 `AGENTS.md` 编号约定：`0001-short-title.md`。

### ADR 0001：OpenCode 命令写成 `.md` 文件，而非写入 `opencode.json`

- **上下文：** OpenCode 支持两种等效的自定义命令格式。写入 `opencode.json` 需要覆盖或合并用户的配置文件。写入 `.md` 文件是增量且非破坏性的。
- **决策：** OpenCode 目标始终将命令作为 `commands/` 子目录中的独立 `.md` 文件发出。`command` 键从不会由此工具写入 `opencode.json`。
- **后果：**
  - 正面：安装是非破坏性的。命令作为独立文件可见，易于检查。与智能体/skills 处理方式一致。
  - 负面：检查 `opencode.json` 的用户看不到插件命令；他们必须查看 `commands/`。
  - 中性：需要支持命令文件的 OpenCode 版本（已确认稳定版支持）。

### ADR 0002：插件合并到现有 `opencode.json` 而非替换

- **上下文：** 用户拥有包含个人配置的现有 `opencode.json` 文件。安装命令此前会备份并完全替换该文件，破坏用户设置。
- **决策：** `writeOpenCodeBundle` 读取现有 `opencode.json`（如果存在），深度合并插件提供的键而不覆盖用户设置的值，然后写入合并结果。冲突时用户键始终胜出。
- **后果：**
  - 正面：用户配置在安装间保留。重新安装对用户设置的值是幂等的。
  - 负面：如果用户已有一个同名 MCP 服务器条目，插件无法移除或更新它。
  - 中性：仍会为安全起见创建合并前文件的备份。

### ADR 0003：默认不向 `opencode.json` 写入全局权限

- **上下文：** Claude 命令将 `allowedTools` 作为每个命令的限制携带。OpenCode 没有每个命令的权限机制。将每个命令的限制写成全局权限在语义上不正确，并污染用户的全局配置。
- **决策：** `--permissions` 默认值为 `"none"`。除非用户显式传递 `--permissions broad` 或 `--permissions from-commands`，否则插件永远不会向 `opencode.json` 写入 `permission` 或 `tools`。
- **后果：**
  - 正面：用户的全局 OpenCode 权限从不会被静默修改。
  - 负面：依赖自动设置权限的用户现在必须显式传递该标志。
  - 中性：`"broad"` 和 `"from-commands"` 模式仍按文档所述工作，供选择加入使用。

---

## 假设与失效触发条件

- **假设：** OpenCode 命令 `.md` frontmatter 支持 `description`、`agent`、`model`，不支持 `permission` 或 `tools`。
  - **如果改变：** 转换器可以在命令 frontmatter 中发出每个命令的权限，使 `from-commands` 模式在语义上正确。Phase 2 需要新的代码路径。

- **假设：** `readJson()` 和 `pathExists()` 存在于 `src/utils/files.ts` 中并按预期工作。
  - **如果改变：** Phase 4 的合并逻辑需要替代的 I/O 工具。

- **假设：** 模式为 `"none"` 的 `applyPermissions()` 在第 299 行提前返回，不设置 `config.permission` 或 `config.tools`。
  - **如果改变：** Phase 4 的合并逻辑可能仍会合并陈旧数据。实施前请验证。

- **假设：** 在提交 `174cd4c` 的 `main` 上，180 个测试通过 `bun test`。
  - **如果改变：** 在理解差异之前不要继续。

- **假设：** `src/utils/frontmatter.ts` 中的 `formatFrontmatter()` 处理 `Record<string, unknown>` 数据和字符串体，生成有效的 YAML frontmatter。它过滤掉 `undefined` 值（第 35 行）。已通过 `formatYamlLine()` 支持嵌套对象/数组。
  - **如果改变：** Phase 2 的命令文件内容生成将产生格式错误的输出。

- **假设：** `src/utils/files.ts` 中的 `backupFile()` 函数在文件不存在时返回 `null`，存在时返回备份路径。它在文件缺失时**不会**抛出。
  - **如果改变：** Phase 4 的命令文件写入前备份将需要错误处理。

---

## 阶段

### Phase 1：添加 `OpenCodeCommandFile` 类型并更新 `OpenCodeBundle`

**内容：** 在 `src/types/opencode.ts` 中：
- 添加新类型 `OpenCodeCommandFile`，包含 `name: string`（命令名，用作文件名主干）和 `content: string`（完整文件内容：YAML frontmatter + 正文）。
- 向 `OpenCodeBundle` 添加 `commandFiles: OpenCodeCommandFile[]` 字段。
- 从 `OpenCodeConfig` 移除 `command?: Record<string, OpenCodeCommandConfig>`。
- 完全移除 `OpenCodeCommandConfig` 类型（第 23-28 行）。

**原因：** 这是所有后续阶段依赖的基础类型变更。命令从配置对象移动到 bundle 中的独立文件条目。

**测试先行：**

文件：`tests/converter.test.ts`

在进行任何类型变更之前，先更新测试文件以反映新结构。现有测试会失败，因为它们引用 `bundle.config.command` 且 `OpenCodeBundle` 还没有 `commandFiles`。

需要修改的测试（在类型变更后会失败，然后在 Phase 2 后通过）：
- `"maps commands, permissions, and agents"`（第 11 行）：将 `bundle.config.command?.["workflows:review"]` 改为 `bundle.commandFiles.find(f => f.name === "workflows:review")`。将 `bundle.config.command?.["plan_review"]` 改为 `bundle.commandFiles.find(f => f.name === "plan_review")`。
- `"normalizes models and infers temperature"`（第 60 行）：将 `bundle.config.command?.["workflows:work"]` 改为检查 `bundle.commandFiles.find(f => f.name === "workflows:work")` 并解析其 frontmatter 中的 model。
- `"excludes commands with disable-model-invocation from command map"`（第 202 行）：将 `bundle.config.command?.["deploy-docs"]` 改为 `bundle.commandFiles.find(f => f.name === "deploy-docs")`。
- `"rewrites .claude/ paths to .opencode/ in command bodies"`（第 217 行）：将 `bundle.config.command?.["review"]?.template` 改为访问 `bundle.commandFiles.find(f => f.name === "review")?.content`。

同时更新 `tests/opencode-writer.test.ts`：
- 向所有 4 个现有测试中的每个 `OpenCodeBundle` 字面量添加 `commandFiles: []`（第 20、43、67、98 行）。这些 bundle 目前只有 `config`、`agents`、`plugins`、`skillDirs`。

**实现：**

在 `src/types/opencode.ts` 中：
1. 删除第 23-28 行（`OpenCodeCommandConfig` 类型）。
2. 从 `OpenCodeConfig` 中删除第 10 行（`command?: Record<string, OpenCodeCommandConfig>`）。
3. 在第 47 行之后添加：
```typescript
export type OpenCodeCommandFile = {
  name: string    // command name, used as the filename stem: <name>.md
  content: string // full file content: YAML frontmatter + body
}
```
4. 向 `OpenCodeBundle` 添加 `commandFiles: OpenCodeCommandFile[]`（在 `agents` 和 `plugins` 之间）。

在 `src/converters/claude-to-opencode.ts` 中：
- 更新第 11 行的导入：移除 `OpenCodeCommandConfig`。添加 `OpenCodeCommandFile`。

**所需代码注释：**
- 在 `OpenCodeBundle` 的 `commandFiles` 字段上方：`// Commands are written as individual .md files, not in opencode.json. See ADR-001.`

**验证：** `bun test` 会显示转换器测试中的失败（它们引用旧的命令格式）。这是预期的 — Phase 2 会修复它们。

---

### Phase 2：将 `convertCommands()` 转换为输出 `.md` 命令文件

**内容：** 在 `src/converters/claude-to-opencode.ts` 中：
- 重写 `convertCommands()`（第 114 行）以返回 `OpenCodeCommandFile[]` 而非 `Record<string, OpenCodeCommandConfig>`。
- 每个命令变成一个带有 YAML frontmatter（`description`、可选 `model`）和正文（应用了 Claude 路径重写的模板文本）的 `.md` 文件。
- 在 `convertClaudeToOpenCode()`（第 64 行）中：将 `commandMap` 替换为 `commandFiles`。移除 `config.command` 赋值。向返回的 bundle 添加 `commandFiles`。

**原因：** 这是实现 ADR-001 的核心转换逻辑变更。

**测试先行：**

文件：`tests/converter.test.ts`

测试已在 Phase 1 中更新为引用 `bundle.commandFiles`。现在它们需要通过。具体断言：

1. 将 `"maps commands, permissions, and agents"` 重命名为 `"from-commands mode: maps allowedTools to global permission block"` — 以明确这是测试选择性加入模式，而非默认模式。
   - 断言 `bundle.config.command` 为 `undefined`（它不再存在于类型上，但访问它返回 `undefined`）。
   - 断言 `bundle.commandFiles.find(f => f.name === "workflows:review")` 已定义。
   - 断言 `bundle.commandFiles.find(f => f.name === "plan_review")` 已定义。
   - 权限断言保持不变（它们显式测试 `from-commands` 模式）。

2. `"normalizes models and infers temperature"`：
   - 在 `bundle.commandFiles` 中找到 `workflows:work`，用 `parseFrontmatter()` 解析其 frontmatter，断言 `data.model === "openai/gpt-4o"`。

3. `"excludes commands with disable-model-invocation from command map"` — 重命名为 `"excludes commands with disable-model-invocation from commandFiles"`：
   - 断言 `bundle.commandFiles.find(f => f.name === "deploy-docs")` 为 `undefined`。
   - 断言 `bundle.commandFiles.find(f => f.name === "workflows:review")` 已定义。

4. `"rewrites .claude/ paths to .opencode/ in command bodies"`：
   - 在 `bundle.commandFiles` 中找到 `review`，断言 `content` 包含 `"compound-engineering.local.md"`。

5. 添加**新**测试：`"command .md files include description in frontmatter"`：
   - 创建一个最小 `ClaudePlugin`，包含一个命令（`name: "test-cmd"`、`description: "Test description"`、`body: "Do the thing"`）。
   - 用 `permissions: "none"` 转换。
   - 找到命令文件，解析 frontmatter，断言 `data.description === "Test description"`。
   - 断言正文（frontmatter 之后）包含 `"Do the thing"`。

**实现：**

在 `src/converters/claude-to-opencode.ts` 中：

替换第 114-128 行（`convertCommands` 函数）：
```typescript
// Commands are written as individual .md files rather than entries in opencode.json.
// Chosen over JSON map because opencode resolves commands by filename at runtime (ADR-001).
function convertCommands(commands: ClaudeCommand[]): OpenCodeCommandFile[] {
  const files: OpenCodeCommandFile[] = []
  for (const command of commands) {
    if (command.disableModelInvocation) continue
    const frontmatter: Record<string, unknown> = {
      description: command.description,
    }
    if (command.model && command.model !== "inherit") {
      frontmatter.model = normalizeModel(command.model)
    }
    const content = formatFrontmatter(frontmatter, rewriteClaudePaths(command.body))
    files.push({ name: command.name, content })
  }
  return files
}
```

替换第 64-87 行（`convertClaudeToOpenCode` 函数体）：
- 更改第 69 行：`const commandFiles = convertCommands(plugin.commands)`
- 更改第 73-77 行（config 构造）：移除 `command: ...` 行。Config 应只有 `$schema` 和 `mcp`。
- 更改第 81-86 行（return）：在 return 中将 `plugins` 替换为 `commandFiles, plugins`（向返回的 bundle 添加 `commandFiles` 字段）。

**所需代码注释：**
- 在 `convertCommands()` 上方：`// Commands are written as individual .md files rather than entries in opencode.json.` 和 `// Chosen over JSON map because opencode resolves commands by filename at runtime (ADR-001).`

**验证：** 运行 `bun test tests/converter.test.ts`。所有转换器测试必须通过。然后运行 `bun test` — 写入器测试仍应失败（它们期望旧的 bundle 结构；在 Phase 1 的测试更新中修复）但转换器测试通过。

---

### Phase 3：向路径解析器添加 `commandsDir` 并写入命令文件

**内容：** 在 `src/targets/opencode.ts` 中：
- 向 `resolveOpenCodePaths()` 的返回值添加 `commandsDir`，两个分支（全局和自定义输出目录）都要添加。
- 在 `writeOpenCodeBundle()` 中，遍历 `bundle.commandFiles` 并将每个写入为 `<commandsDir>/<name>.md`，覆盖前备份。

**原因：** 这为命令 `.md` 文件创建文件输出机制。与 Phase 4（合并逻辑）分离以提高可测试性。

**测试先行：**

文件：`tests/opencode-writer.test.ts`

添加以下新测试：

1. `"writes command files as .md in commands/ directory"`：
   - 创建一个 bundle，包含一个 `commandFiles` 条目：`{ name: "my-cmd", content: "---\ndescription: Test\n---\n\nDo something." }`。
   - 使用输出根 `path.join(tempRoot, ".config", "opencode")`（全局风格）。
   - 断言 `exists(path.join(outputRoot, "commands", "my-cmd.md"))` 为 true。
   - 读取文件，断言内容匹配（带尾部换行：`content + "\n"`）。

2. `"backs up existing command .md file before overwriting"`：
   - 预先创建 `commands/my-cmd.md`，内容为旧内容。
   - 写入一个包含 `my-cmd` 的 `commandFiles` 条目的 bundle。
   - 断言 `commands/` 目录中存在 `.bak.` 文件。
   - 断言新内容已写入。

**实现：**

在 `resolveOpenCodePaths()` 中：
- 在全局分支（第 39-46 行）：添加 `commandsDir: path.join(outputRoot, "commands")`，注释为：`// .md command files; alternative to the command key in opencode.json`
- 在自定义分支（第 49-56 行）：添加 `commandsDir: path.join(outputRoot, ".opencode", "commands")`，注释相同。

在 `writeOpenCodeBundle()` 中：
- 在智能体循环（第 18 行）之后，添加：
```typescript
const commandsDir = paths.commandsDir
for (const commandFile of bundle.commandFiles) {
  const dest = path.join(commandsDir, `${commandFile.name}.md`)
  const cmdBackupPath = await backupFile(dest)
  if (cmdBackupPath) {
    console.log(`Backed up existing command file to ${cmdBackupPath}`)
  }
  await writeText(dest, commandFile.content + "\n")
}
```

**所需代码注释：**
- 在 `resolveOpenCodePaths` 两个分支的 `commandsDir` 内联注释：`// .md command files; alternative to the command key in opencode.json`

**验证：** 运行 `bun test tests/opencode-writer.test.ts`。两个新的命令文件测试必须通过。现有测试仍必须通过（它们有来自 Phase 1 更新的 `commandFiles: []`）。

---

### Phase 4：用深度合并替换配置覆盖

**内容：** 在 `src/targets/opencode.ts` 中：
- 将 `writeJson(paths.configPath, bundle.config)`（第 13 行）替换为调用新的 `mergeOpenCodeConfig()` 函数。
- `mergeOpenCodeConfig()` 读取现有的 `opencode.json`（如果存在），使用用户冲突胜出的策略合并插件提供的键，并返回合并后的配置。
- 从 `../utils/files` 导入 `pathExists` 和 `readJson`（添加到第 2 行的现有导入中）。

**原因：** 这实现 ADR-002 — 用户的现有配置在安装间保留。

**测试先行：**

文件：`tests/opencode-writer.test.ts`

修改现有测试并添加新测试：

1. 将 `"backs up existing opencode.json before overwriting"`（第 88 行）重命名为 `"merges plugin config into existing opencode.json without destroying user keys"`：
   - 预先创建 `opencode.json`，内容为 `{ $schema: "https://opencode.ai/config.json", custom: "value" }`。
   - 写入一个 bundle，其 `config: { $schema: "...", mcp: { "plugin-server": { type: "local", command: "uvx", args: ["plugin-srv"] } } }`。
   - 断言合并后的配置同时包含 `custom: "value"`（用户键）和 `mcp["plugin-server"]`（插件键）。
   - 断言备份文件存在且包含原始内容。

2. **新**测试：`"merges mcp servers without overwriting user entries"`：
   - 预先创建 `opencode.json`，内容为 `{ mcp: { "user-server": { type: "local", command: "uvx", args: ["user-srv"] } } }`。
   - 写入一个 bundle，其 `config.mcp` 同时包含 `"plugin-server"`（新）和 `"user-server"`（冲突 — 不同 args）。
   - 断言两个服务器都存在于合并输出中。
   - 断言 `user-server` 保留用户的原始 args（用户冲突胜出）。
   - 断言 `plugin-server` 以插件的 args 存在。

3. **新**测试：`"preserves unrelated user keys when merging opencode.json"`：
   - 预先创建 `opencode.json`，内容为 `{ model: "my-model", theme: "dark", mcp: {} }`。
   - 写入一个 bundle，其 `config: { $schema: "...", mcp: { "plugin-server": ... }, permission: { "bash": "allow" } }`。
   - 断言 `model` 和 `theme` 被保留。
   - 断言插件新增项存在。

**实现：**

添加到 `src/targets/opencode.ts` 第 2 行的导入：
```typescript
import { backupFile, copyDir, ensureDir, pathExists, readJson, writeJson, writeText } from "../utils/files"
import type { OpenCodeBundle, OpenCodeConfig } from "../types/opencode"
```

添加 `mergeOpenCodeConfig()` 函数：
```typescript
async function mergeOpenCodeConfig(
  configPath: string,
  incoming: OpenCodeConfig,
): Promise<OpenCodeConfig> {
  // If no existing config, write plugin config as-is
  if (!(await pathExists(configPath))) return incoming

  let existing: OpenCodeConfig
  try {
    existing = await readJson<OpenCodeConfig>(configPath)
  } catch {
    // Safety first per AGENTS.md -- do not destroy user data even if their config is malformed.
    // Warn and fall back to plugin-only config rather than crashing.
    console.warn(
      `Warning: existing ${configPath} is not valid JSON. Writing plugin config without merging.`
    )
    return incoming
  }

  // User config wins on conflict -- see ADR-002
  // MCP servers: add plugin entries, skip keys already in user config.
  const mergedMcp = {
    ...(incoming.mcp ?? {}),
    ...(existing.mcp ?? {}), // existing takes precedence (overwrites same-named plugin entries)
  }

  // Permission: add plugin entries, skip keys already in user config.
  const mergedPermission = incoming.permission
    ? {
        ...(incoming.permission),
        ...(existing.permission ?? {}), // existing takes precedence
      }
    : existing.permission

  // Tools: same pattern
  const mergedTools = incoming.tools
    ? {
        ...(incoming.tools),
        ...(existing.tools ?? {}),
      }
    : existing.tools

  return {
    ...existing,                    // all user keys preserved
    $schema: incoming.$schema ?? existing.$schema,
    mcp: Object.keys(mergedMcp).length > 0 ? mergedMcp : undefined,
    permission: mergedPermission,
    tools: mergedTools,
  }
}
```

在 `writeOpenCodeBundle()` 中，将第 13 行（`await writeJson(paths.configPath, bundle.config)`）替换为：
```typescript
const merged = await mergeOpenCodeConfig(paths.configPath, bundle.config)
await writeJson(paths.configPath, merged)
```

**所需代码注释：**
- 在 `mergeOpenCodeConfig()` 上方：`// Merges plugin config into existing opencode.json. User keys win on conflict. See ADR-002.`
- 在 `...(existing.mcp ?? {})` 行上：`// existing takes precedence (overwrites same-named plugin entries)`
- 在格式错误 JSON 的 catch 上：`// Safety first per AGENTS.md -- do not destroy user data even if their config is malformed.`

**验证：** 运行 `bun test tests/opencode-writer.test.ts`。所有测试必须通过，包括重命名的测试和 2 个新的合并测试。

---

### Phase 5：将 `--permissions` 默认值改为 `"none"`

**内容：** 在 `src/commands/install.ts` 中，将第 51 行的 `default: "broad"` 改为 `default: "none"`。更新描述字符串。

**原因：** 这实现 ADR-003 — 停止默认向用户全局配置污染权限。

**测试先行：**

文件：`tests/cli.test.ts`

添加以下测试：

1. `"install --to opencode uses permissions:none by default"`：
   - 对 fixture 插件运行不带 `--permissions` 标志的 install。
   - 读取写入的 `opencode.json`。
   - 断言它**不包含** `permission` 键。
   - 断言它**不包含** `tools` 键。

2. `"install --to opencode --permissions broad writes permission block"`：
   - 对 fixture 插件运行带 `--permissions broad` 的 install。
   - 读取写入的 `opencode.json`。
   - 断言它**包含**带有值的 `permission` 键。

**实现：**

在 `src/commands/install.ts` 中：
- 第 51 行：将 `default: "broad"` 改为 `default: "none"`。
- 第 52 行：将描述改为 `"Permission mapping written to opencode.json: none (default) | broad | from-commands"`。

**所需代码注释：**
- 在 `default: "none"` 行上：`// Default is "none" -- writing global permissions to opencode.json pollutes user config. See ADR-003.`

**验证：** 运行 `bun test tests/cli.test.ts`。所有 CLI 测试必须通过，包括 2 个新的权限测试。然后运行 `bun test` — 所有测试（180 个原始 + 新增）必须通过。

---

### Phase 6：更新 `AGENTS.md` 和 `README.md`

**内容：** 更新文档以反映所有三项变更。

**原因：** 为未来的贡献者和用户保持文档准确性。

**测试先行：** 文档变更无需测试。

**实现：**

在 `AGENTS.md` 第 10 行，将：
```
- **Output Paths:** Keep OpenCode output at `opencode.json` and `.opencode/{agents,skills,plugins}`.
```
替换为：
```
- **Output Paths:** Keep OpenCode output at `opencode.json` and `.opencode/{agents,skills,plugins}`. For OpenCode, commands go to `~/.config/opencode/commands/<name>.md`; `opencode.json` is deep-merged (never overwritten wholesale).
```

在 `README.md` 第 54 行，将：
```
OpenCode output is written to `~/.config/opencode` by default, with `opencode.json` at the root and `agents/`, `skills/`, and `plugins/` alongside it.
```
替换为：
```
OpenCode output is written to `~/.config/opencode` by default. Commands are written as individual `.md` files to `~/.config/opencode/commands/<name>.md`. Agents, skills, and plugins are written to the corresponding subdirectories alongside. `opencode.json` (MCP servers) is deep-merged into any existing file -- user keys such as `model`, `theme`, and `provider` are preserved, and user values win on conflicts. Command files are backed up before being overwritten.
```

如果 `AGENTS.md` 中不存在 Repository Docs Conventions 部分，也添加：
```
## Repository Docs Conventions

- **ADRs** live in `docs/decisions/` and are numbered with 4-digit zero-padding: `0001-short-title.md`, `0002-short-title.md`, etc.
- **Orchestrator run reports** live in `docs/reports/`.

When recording a significant decision (new provider, output format change, merge strategy), create an ADR in `docs/decisions/` following the numbering sequence.
```

**所需代码注释：** 无。

**验证：** 读取更新后的文件并确认准确性。运行 `bun test` 确认无回归。

---

## TDD 强制执行

执行智能体**必须**遵循以下顺序，针对每个触及源代码的阶段：

1. 先在测试文件中编写测试。
2. 运行 `bun test <test-file>` 并确认新/修改的测试**失败**（红）。
3. 实现代码变更。
4. 运行 `bun test <test-file>` 并确认新/修改的测试**通过**（绿）。
5. 运行 `bun test`（所有测试）并确认无回归。

**例外：** Phase 6 仅涉及文档。运行 `bun test` 确认无回归，但不需要红/绿循环。

**关于 Phase 1 的说明：** 仅类型变更就会导致测试失败。Phase 1 和 Phase 2 紧密耦合 — Phase 1 中更新的测试在 Phase 2 的实现完成前不会通过。执行智能体应：
1. 在 Phase 1 中更新测试（预期它们会失败 — 由于类型错误和逻辑变更）。
2. 在 Phase 1 中实现类型变更。
3. 在 Phase 2 中实现转换器变更。
4. 在 Phase 2 之后确认所有转换器测试通过。

---

## 约束

**不要修改：**
- `src/converters/claude-to-opencode.ts` 第 294-417 行（`applyPermissions()`、`normalizeTool()`、`parseToolSpec()`、`normalizePattern()`）— 这些函数对 `"broad"` 和 `"from-commands"` 模式是正确的。只有触发它们的默认值在改变。
- `tests/fixtures/` 下的任何文件 — 这些是数据文件，不是测试逻辑。
- `src/types/claude.ts` — 不对源类型进行更改。
- `src/parsers/claude.ts` — 不对解析器逻辑进行更改。
- `src/utils/files.ts` — 所有需要的工具都已存在。不要添加新工具函数。
- `src/utils/frontmatter.ts` — 已处理所需的格式化。

**不要添加的依赖：** 无。不添加新的 npm/bun 包。

**遵循模式：**
- `tests/opencode-writer.test.ts` 中的现有写入器测试使用 `fs.mkdtemp()` 创建临时目录和本地 `exists()` 辅助函数。
- `tests/cli.test.ts` 中的现有 CLI 测试使用 `Bun.spawn()` 调用 CLI。
- `tests/converter.test.ts` 中的现有转换器测试使用 `loadClaudePlugin(fixtureRoot)` 加载真实 fixture，并使用内联 `ClaudePlugin` 对象进行隔离测试。
- ADR 格式：遵循 `AGENTS.md` 编号约定 `0001-short-title.md`，包含以下部分：Status、Date、Context、Decision、Consequences、Plan Reference。
- 提交：使用 conventional commit 格式。在提交正文中引用 ADR。
- 分支：从 `main` 创建 `feature/opencode-commands-md-merge-permissions`。

## 最终检查清单

所有阶段完成后：
- [ ] `bun test` 通过所有测试（180 个原始 + 新增，0 失败）
- [ ] `docs/decisions/0001-opencode-command-output-format.md` 存在
- [ ] `docs/decisions/0002-opencode-json-merge-strategy.md` 存在
- [ ] `docs/decisions/0003-opencode-permissions-default-none.md` 存在
- [ ] `opencode.json` 从不被完全覆盖 — 测试已确认合并逻辑
- [ ] 命令作为 `.md` 文件写入 — 测试已确认
- [ ] `--permissions` 默认值为 `"none"` — CLI 测试已确认
- [ ] `AGENTS.md` 和 `README.md` 已更新以反映新行为
