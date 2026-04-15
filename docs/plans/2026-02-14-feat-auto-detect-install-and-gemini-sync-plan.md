---
title: 自动检测安装目标并添加 Gemini 同步
type: feat
status: completed
date: 2026-02-14
completed_date: 2026-02-14
completed_by: "Claude Opus 4.6"
actual_effort: "一次会话内完成"
---

# 自动检测安装目标并添加 Gemini 同步

## 概述

对转换器 CLI 的两项相关改进：

1. **`install --to all`** — 自动检测已安装的 AI 编程工具，并一次性全部转换安装
2. **`sync --target gemini`** — 将 Gemini CLI 添加为同步目标（目前缺失），然后添加 `sync --target all` 以将个人配置同步到每个检测到的工具

## 问题陈述

用户目前必须运行 6 条单独的命令才能安装到所有目标：

```bash
bunx @every-env/compound-plugin install compound-engineering --to opencode
bunx @every-env/compound-plugin install compound-engineering --to codex
bunx @every-env/compound-plugin install compound-engineering --to droid
bunx @every-env/compound-plugin install compound-engineering --to cursor
bunx @every-env/compound-plugin install compound-engineering --to pi
bunx @every-env/compound-plugin install compound-engineering --to gemini
```

同样，同步也需要每个目标单独运行命令。而且 Gemini 同步目前还不存在。

## 验收标准

### 自动检测安装

- [x] `install --to all` 检测已安装工具并安装到每个工具
- [x] 检测通过检查每个工具的配置目录和/或二进制文件进行
- [x] 打印检测到了哪些工具以及跳过了哪些工具
- [x] 没有检测信号的工具被跳过（不报错）
- [x] `convert --to all` 同样可用（相同检测逻辑）
- [x] 现有的 `--to <target>` 行为不变
- [x] 检测逻辑和 `all` 目标处理的测试

### Gemini 同步

- [x] `sync --target gemini` 将 skill 符号链接并写入 MCP 服务器到 `.gemini/settings.json`
- [x] MCP 服务器合并到现有 `settings.json` 中（与 writer 相同模式）
- [x] `gemini` 已添加到 `sync.ts` 的 `validTargets`
- [x] Gemini 同步测试

### 同步全部

- [x] `sync --target all` 同步到所有检测到的工具
- [x] 复用与安装相同的检测逻辑
- [x] 打印同步摘要

## 实现

### 第一阶段：工具检测工具函数

**创建 `src/utils/detect-tools.ts`**

```typescript
import os from "os"
import path from "path"
import { pathExists } from "./files"

export type DetectedTool = {
  name: string
  detected: boolean
  reason: string // 例如 "found ~/.codex/" 或 "not found"
}

export async function detectInstalledTools(): Promise<DetectedTool[]> {
  const home = os.homedir()
  const cwd = process.cwd()

  const checks: Array<{ name: string; paths: string[] }> = [
    { name: "opencode", paths: [path.join(home, ".config", "opencode"), path.join(cwd, ".opencode")] },
    { name: "codex", paths: [path.join(home, ".codex")] },
    { name: "droid", paths: [path.join(home, ".factory")] },
    { name: "cursor", paths: [path.join(cwd, ".cursor"), path.join(home, ".cursor")] },
    { name: "pi", paths: [path.join(home, ".pi")] },
    { name: "gemini", paths: [path.join(cwd, ".gemini"), path.join(home, ".gemini")] },
  ]

  const results: DetectedTool[] = []
  for (const check of checks) {
    let detected = false
    let reason = "not found"
    for (const p of check.paths) {
      if (await pathExists(p)) {
        detected = true
        reason = `found ${p}`
        break
      }
    }
    results.push({ name: check.name, detected, reason })
  }
  return results
}

export async function getDetectedTargetNames(): Promise<string[]> {
  const tools = await detectInstalledTools()
  return tools.filter((t) => t.detected).map((t) => t.name)
}
```

**检测启发式：**

| 工具 | 检查路径 | 说明 |
|------|------------|-------|
| OpenCode | `~/.config/opencode/`、`.opencode/` | XDG 配置或项目本地 |
| Codex | `~/.codex/` | 仅全局 |
| Droid | `~/.factory/` | 仅全局 |
| Cursor | `.cursor/`、`~/.cursor/` | 项目本地或全局 |
| Pi | `~/.pi/` | 仅全局 |
| Gemini | `.gemini/`、`~/.gemini/` | 项目本地或全局 |

### 第二阶段：Gemini 同步

**创建 `src/sync/gemini.ts`**

遵循 Cursor 同步模式 (`src/sync/cursor.ts`)，因为两者都使用含 `mcpServers` 键的 JSON 配置：

```typescript
import path from "path"
import { symlinkSkills } from "../utils/symlink"
import { backupFile, pathExists, readJson, writeJson } from "../utils/files"
import type { ClaudeMcpServer } from "../types/claude"

export async function syncToGemini(
  skills: { name: string; sourceDir: string }[],
  mcpServers: Record<string, ClaudeMcpServer>,
  outputRoot: string,
): Promise<void> {
  const geminiDir = path.join(outputRoot, ".gemini")

  // 符号链接 skill
  if (skills.length > 0) {
    const skillsDir = path.join(geminiDir, "skills")
    await symlinkSkills(skills, skillsDir)
  }

  // 将 MCP 服务器合并到 settings.json
  if (Object.keys(mcpServers).length > 0) {
    const settingsPath = path.join(geminiDir, "settings.json")
    let existing: Record<string, unknown> = {}
    if (await pathExists(settingsPath)) {
      await backupFile(settingsPath)
      try {
        existing = await readJson<Record<string, unknown>>(settingsPath)
      } catch {
        console.warn("Warning: existing settings.json could not be parsed and will be replaced.")
      }
    }

    const existingMcp = (existing.mcpServers && typeof existing.mcpServers === "object")
      ? existing.mcpServers as Record<string, unknown>
      : {}

    const merged = { ...existing, mcpServers: { ...existingMcp, ...convertMcpServers(mcpServers) } }
    await writeJson(settingsPath, merged)
  }
}

function convertMcpServers(servers: Record<string, ClaudeMcpServer>) {
  const result: Record<string, Record<string, unknown>> = {}
  for (const [name, server] of Object.entries(servers)) {
    const entry: Record<string, unknown> = {}
    if (server.command) {
      entry.command = server.command
      if (server.args?.length) entry.args = server.args
      if (server.env && Object.keys(server.env).length > 0) entry.env = server.env
    } else if (server.url) {
      entry.url = server.url
      if (server.headers && Object.keys(server.headers).length > 0) entry.headers = server.headers
    }
    result[name] = entry
  }
  return result
}
```

**更新 `src/commands/sync.ts`：**

- 将 `"gemini"` 添加到 `validTargets` 数组
- 从 `../sync/gemini` 导入 `syncToGemini`
- 在 switch 中添加 `"gemini"` case，调用 `syncToGemini(skills, mcpServers, outputRoot)`

### 第三阶段：将 `--to all` 接入 Install 和 Convert

**修改 `src/commands/install.ts`：**

```typescript
import { detectInstalledTools } from "../utils/detect-tools"

// 在 args 定义中，更新 --to 描述：
to: {
  type: "string",
  default: "opencode",
  description: "Target format (opencode | codex | droid | cursor | pi | gemini | all)",
},

// 在 run() 中，在现有目标查找之前：
if (targetName === "all") {
  const detected = await detectInstalledTools()
  const activeTargets = detected.filter((t) => t.detected)

  if (activeTargets.length === 0) {
    console.log("No AI coding tools detected. Install at least one tool first.")
    return
  }

  console.log(`Detected ${activeTargets.length} tools:`)
  for (const tool of detected) {
    console.log(`  ${tool.detected ? "✓" : "✗"} ${tool.name} — ${tool.reason}`)
  }

  // 安装到每个检测到的目标
  for (const tool of activeTargets) {
    const handler = targets[tool.name]
    const bundle = handler.convert(plugin, options)
    if (!bundle) continue
    const root = resolveTargetOutputRoot(tool.name, outputRoot, codexHome, piHome, hasExplicitOutput)
    await handler.write(root, bundle)
    console.log(`Installed ${plugin.manifest.name} to ${tool.name} at ${root}`)
  }

  // Codex 后处理
  if (activeTargets.some((t) => t.name === "codex")) {
    await ensureCodexAgentsFile(codexHome)
  }
  return
}
```

**在 `src/commands/convert.ts` 中进行相同更改**，使用其版本的 `resolveTargetOutputRoot`。

### 第四阶段：将 `--target all` 接入 Sync

**修改 `src/commands/sync.ts`：**

```typescript
import { detectInstalledTools } from "../utils/detect-tools"

// 更新 validTargets：
const validTargets = ["opencode", "codex", "pi", "droid", "cursor", "gemini", "all"] as const

// 在 run() 中，处理 "all"：
if (targetName === "all") {
  const detected = await detectInstalledTools()
  const activeTargets = detected.filter((t) => t.detected).map((t) => t.name)

  if (activeTargets.length === 0) {
    console.log("No AI coding tools detected.")
    return
  }

  console.log(`Syncing to ${activeTargets.length} detected tools...`)
  for (const name of activeTargets) {
    // 为每个目标调用现有同步逻辑
  }
  return
}
```

### 第五阶段：测试

**创建 `tests/detect-tools.test.ts`**

- 使用模拟目录测试检测（创建临时目录，检查检测）
- 测试 `getDetectedTargetNames` 仅返回检测到的工具
- 测试空检测返回空数组

**创建 `tests/gemini-sync.test.ts`**

遵循 `tests/sync-cursor.test.ts` 模式：

- 测试 skill 被符号链接到 `.gemini/skills/`
- 测试 MCP 服务器合并到 `settings.json`
- 测试现有 `settings.json` 被备份
- 测试空 skill/服务器不产生输出

**更新 `tests/cli.test.ts`**

- 测试 `--to all` 标志被接受
- 测试 `sync --target all` 被接受
- 测试 `sync --target gemini` 被接受

### 第六阶段：文档

**更新 `README.md`：**

添加到 install 部分：
```bash
# 自动检测已安装工具并全部安装
bunx @every-env/compound-plugin install compound-engineering --to all
```

添加到 sync 部分：
```bash
# 同步到 Gemini
bunx @every-env/compound-plugin sync --target gemini

# 同步到所有检测到的工具
bunx @every-env/compound-plugin sync --target all
```

## 我们不会做的事

- 不添加二进制文件检测（`which cursor`、`which gemini`）—— 目录检查已足够，不需要执行 shell
- 不添加交互式提示（"Install to Cursor? y/n"）—— 自动检测是即装即走的
- 不添加 `--exclude` 标志来跳过特定目标 -- 可以手动使用 `--to X --also Y` 进行选择
- 不将 Gemini 添加到 `sync` 的符号链接监视器（没有任何目标存在监视器）

## 复杂度评估

**低至中等变更。** 所有模式都已建立：
- 检测工具函数是新的但简单（pathExists 检查）
- Gemini 同步完全遵循 cursor 同步模式
- `--to all` 是管道工作 -- 遍历检测到的工具并通过现有处理器
- 不需要新依赖

## 参考

- Cursor 同步（参考模式）：`src/sync/cursor.ts`
- Gemini writer（合并模式）：`src/targets/gemini.ts`
- Install 命令：`src/commands/install.ts`
- Sync 命令：`src/commands/sync.ts`
- 文件工具函数：`src/utils/files.ts`
- 符号链接工具函数：`src/utils/symlink.ts`

## 完成总结

### 已交付内容
- 工具检测工具函数 (`src/utils/detect-tools.ts`)，含 `detectInstalledTools()` 和 `getDetectedTargetNames()`
- Gemini 同步 (`src/sync/gemini.ts`) 遵循 cursor 同步模式 —— 符号链接 skill，将 MCP 服务器合并到 `settings.json`
- `install --to all` 和 `convert --to all` 自动检测并安装到所有检测到的工具
- `sync --target gemini` 已添加到同步命令
- `sync --target all` 同步到所有检测到的工具并输出摘要
- 2 个测试文件中新增 8 个测试（detect-tools + sync-gemini）

### 实现统计
- 4 个新文件，3 个修改文件
- 139 个测试通过（8 个新增 + 131 个现有）
- 未添加新依赖

### Git 提交
- `e4d730d` feat: add detect-tools utility and Gemini sync with tests
- `bc655f7` feat: wire --to all into install/convert and --target all/gemini into sync
- `877e265` docs: add auto-detect and Gemini sync to README, bump to 0.8.0

### 完成详情
- **完成者：** Claude Opus 4.6
- **日期：** 2026-02-14
- **会话：** 单次会话，采用 TDD 方法
