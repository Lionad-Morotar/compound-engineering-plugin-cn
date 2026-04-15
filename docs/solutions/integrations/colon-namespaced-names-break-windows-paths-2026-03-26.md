---
title: "冒号命名空间的 skill 名称在 Windows 上破坏文件系统路径"
date: 2026-03-26
category: integration-issues
module: cli-converter
problem_type: integration_issue
component: tooling
symptoms:
  - "在 Windows 上运行 bun convert 时出现 ENOTDIR 错误"
  - "mkdir 失败，路径为 '.config\\opencode\\skills\\ce:brainstorm'"
  - "所有目标 writer（opencode、codex、copilot 等）都产生冒号路径"
root_cause: config_error
resolution_type: code_fix
severity: high
related_issues:
  - "https://github.com/EveryInc/compound-engineering-plugin/issues/366"
related_components:
  - targets
  - sync
  - converters
tags:
  - windows
  - cross-platform
  - path-sanitization
  - skill-names
  - colons
---

# 冒号命名空间的 skill 名称在 Windows 上破坏文件系统路径

## 问题

包含冒号的 skill 名称（例如 `ce:brainstorm`、`ce:plan`）在所有目标 writer 和同步路径中被直接用作目录名。冒号在 Windows 文件名中是非法的，导致在 `bun convert` 或 `bun install` 期间出现 `ENOTDIR` 错误。

## 症状

```
{ [Error: ENOTDIR: not a directory, mkdir '.config\opencode\skills\ce:brainstorm']
  code: 'ENOTDIR',
  path: '.config\\opencode\\skills\\ce:brainstorm',
  syscall: 'mkdir',
  errno: -20 }
```

这影响了每个目标平台（OpenCode、Codex、Copilot、Gemini、Kiro、Windsurf、Droid、OpenClaw、Pi、Qwen），因为它们都在 `path.join()` 调用中直接使用了 `skill.name`。

## 尝试过但无效的方案

最初考虑过使用 `/`（正斜杠）作为替换字符 —— 将 `ce:brainstorm` 变成嵌套目录 `ce/brainstorm/`。该方案被拒绝，原因如下：

1. 它为一个本质上是字符替换的问题引入了不必要的目录嵌套
2. `isValidSkillName` 和 `validatePathSafe` 函数会拒绝 `/` 和 `\`，因此清理后的名称将无法通过现有验证
3. 源目录已经使用连字符（`skills/ce-brainstorm/`），因此输出应该与之匹配

## 解决方案

在 `src/utils/files.ts` 中添加了 `sanitizePathName()`，将冒号替换为连字符：

```typescript
export function sanitizePathName(name: string): string {
  return name.replace(/:/g, "-")
}
```

在三个层面应用：

### 层面 1：目标 writer（10 个文件）

每个目标 writer 在构建输出路径时，都会用 `sanitizePathName()` 包裹 skill/agent 名称：

```typescript
// 之前
await copyDir(skill.sourceDir, path.join(skillsRoot, skill.name))

// 之后
await copyDir(skill.sourceDir, path.join(skillsRoot, sanitizePathName(skill.name)))
```

### 层面 2：同步路径（3 个文件）

`src/sync/skills.ts`、`src/sync/commands.ts` 和 `src/sync/gemini.ts` 也做了同样的处理。同时修复了一个预先存在的 bug：`syncOpenCodeCommands` 对命名空间的命令名称使用了原始 `path.join` 而非 `resolveCommandPath`。

### 层面 3：转换器去重集合和清单（3 个文件）

在 writer 中清理路径引发了一个次要 bug：转换器的去重逻辑使用了未清理的名称，因此透传 skill `ce:plan` 和规范化后生成 `ce-plan` 的 skill 无法检测到碰撞 —— 两者都会写入磁盘上的 `skills/ce-plan/`。

在三个转换器中修复了此问题：

- **Copilot**：`usedSkillNames.add(sanitizePathName(skill.name))` 替代了原始的 `skill.name`
- **Windsurf**：agent skill 去重集合使用了相同模式
- **OpenClaw**：清单中的 `skills` 数组现在使用清理后的目录名，与 writer 在磁盘上创建的内容一致

## 为什么有效

核心问题是逻辑名称域（冒号作为命名空间分隔符）与文件系统域（Windows 上冒号非法）之间的不匹配。该修复在边界处进行清理 —— 名称在数据结构和 frontmatter 中保留冒号，但路径使用连字符。这与源目录约定一致（`skills/ce-brainstorm/` 的 frontmatter 为 `name: ce:brainstorm`）。

## 预防措施

### 1. 碰撞检测测试

`tests/path-sanitization.test.ts` 中的测试加载了真实的 compound-engineering 插件，并验证在清理后没有两个 skill 或 agent 名称发生碰撞：

```typescript
test("no two skill names collide after sanitization", async () => {
  const plugin = await loadClaudePlugin(pluginRoot)
  const sanitized = plugin.skills.map((skill) => sanitizePathName(skill.name))
  const unique = new Set(sanitized)
  expect(unique.size).toBe(sanitized.length)
})
```

### 2. 将名称加入文件系统路径时

在从 skill、agent 或组件名称构建输出路径时，始终使用 `sanitizePathName()`。切勿在目标 writer 或同步文件中将 `skill.name` 或 `agent.name` 直接传递给 `path.join()`。

### 3. 在转换器中构建去重集合时

如果转换器为碰撞检测预留名称，则预留的名称必须被清理以匹配 writer 将在磁盘上产生的内容。集合中使用原始名称 + 生成器中的规范化名称 = 遗漏碰撞。

### 4. 与 `resolveCommandPath` 的不一致性

注意 `resolveCommandPath`（用于命令）将冒号转换为嵌套目录（`ce:plan` -> `ce/plan.md`），而 `sanitizePathName`（用于 skill/agent）转换为连字符（`ce:plan` -> `ce-plan`）。这是有意为之的 —— 命令和 skill 是具有不同解析模式的不同表面。如果添加新的组件类型，请决定哪种模式适合并记录该选择。
