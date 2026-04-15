---
date: 2026-02-14
topic: copilot-converter-target
---

# 添加 GitHub Copilot 转换目标

## 我们要构建什么

一个新的转换目标，将 compound-engineering Claude Code 插件转换为 GitHub Copilot 的原生格式。这遵循与现有转换器（Cursor、Codex、OpenCode、Droid、Pi）相同的成熟模式，并输出 Copilot 可以直接从 `.github/`（仓库级别）或 `~/.copilot/`（用户全局）消费的文件。

Copilot 的自定义系统（截至 2026 年初）支持：自定义智能体（`.agent.md`）、智能体 skill（`SKILL.md`）、提示词文件（`.prompt.md`）、自定义指令（`copilot-instructions.md`）以及通过仓库设置配置的 MCP 服务器。

## 为什么采用这种方法

本仓库已经拥有健壮的多目标转换基础设施，具有一致的 `TargetHandler` 模式。将 Copilot 添加为新目标遵循了这一经过验证的模式，而不是发明新的东西。Copilot 的格式与 Claude Code 足够接近，转换是直接的，而且 SKILL.md 格式已经具备跨平台兼容性。

### 考虑过的方案

1. **完整转换目标（已选择）** — 遵循现有模式，包含类型、转换器、写入器和目标注册。与代码库约定最为一致。
2. **最小化仅智能体转换器** — 只转换智能体，跳过命令/skill。过于局限；用户会丢失插件的大部分价值。
3. **仅文档方案** — 仅记录如何手动设置 Copilot。不具备复利效应 — 每个用户都会重复这项工作。

## 关键决策

### 组件映射

| Claude Code 组件 | Copilot 对应物 | 说明 |
|----------------------|-------------------|-------|
| **智能体** (`.md`) | **自定义智能体** (`.agent.md`) | 完整 frontmatter 映射：description、tools、target、infer |
| **命令** (`.md`) | **智能体 skill** (`SKILL.md`) | 命令变为 skill，因为 Copilot 没有直接的命令等价物。`allowed-tools` 被静默丢弃。 |
| **skill** (`SKILL.md`) | **智能体 skill** (`SKILL.md`) | 原样复制 — 格式已经具备跨平台兼容性 |
| **MCP 服务器** | **仓库设置 JSON** | 生成 `copilot-mcp-config.json`，用户粘贴到 GitHub 仓库设置中 |
| **Hooks** | **跳过并发出警告** | Copilot 没有 hooks 的等价物 |

### 智能体 Frontmatter 映射

| Claude 字段 | Copilot 字段 | 映射规则 |
|-------------|--------------|---------|
| `name` | `name` | 直接透传 |
| `description` | `description`（必填） | 直接透传，缺失时生成兜底内容 |
| `capabilities` | 正文文本 | 折叠到正文中作为 "## Capabilities" 章节（与 Cursor 类似） |
| `model` | `model` | 透传（在 IDE 中有效，在 github.com 上可能被忽略） |
| — | `tools` | 默认为 `["*"]`（所有工具）。Claude 智能体拥有无限制的工具访问权限，因此 Copilot 智能体也应如此。 |
| — | `target` | 省略（默认为 `both` — IDE + github.com） |
| — | `infer` | 设为 `true`（启用自动选择） |

### 输出目录

- **仓库级别（默认）：** `.github/agents/`、`.github/skills/`
- **用户全局（使用 --personal 标志）：** `~/.copilot/skills/`（仅在此级别支持 skill）

### 内容转换

应用与 Cursor 转换器类似的转换：

1. **Task 智能体调用：** `Task agent-name(args)` → `Use the agent-name skill to: args`
2. **斜杠命令：** `/workflows:plan` → `/plan`（扁平化命名空间）
3. **路径重写：** `.claude/` → `.github/`（Copilot 的仓库级配置路径）
4. **智能体引用：** `@agent-name` → `the agent-name agent`

### MCP 服务器处理

生成 Copilot 期望结构的 `copilot-mcp-config.json` 文件：

```json
{
  "mcpServers": {
    "server-name": {
      "type": "local",
      "command": "npx",
      "args": ["package"],
      "tools": ["*"],
      "env": {
        "KEY": "COPILOT_MCP_KEY"
      }
    }
  }
}
```

注意：Copilot 要求环境变量使用 `COPILOT_MCP_` 前缀。转换器应相应地转换环境变量名称，并包含关于此点的注释/说明。

## 需要创建/修改的文件

### 新建文件

- `src/types/copilot.ts` — 类型定义（CopilotAgent、CopilotSkill、CopilotBundle 等）
- `src/converters/claude-to-copilot.ts` — 转换器，包含 `transformContentForCopilot()`
- `src/targets/copilot.ts` — 写入器，包含 `writeCopilotBundle()`
- `docs/specs/copilot.md` — 格式规范文档

### 修改的文件

- `src/targets/index.ts` — 注册 copilot 目标处理器
- `src/commands/sync.ts` — 将 "copilot" 添加到有效的同步目标中

### 测试文件

- `tests/copilot-converter.test.ts` — 遵循现有模式的转换器测试

### 字符限制

Copilot 对智能体正文内容施加了 30,000 字符的限制。如果智能体正文在折叠 capabilities 后超过此限制，转换器应截断并向 stderr 发出警告。

### 智能体文件扩展名

使用 `.agent.md`（而非普通的 `.md`）。这是 Copilot 的规范约定，使智能体文件可以立即被识别。

## 待解决的问题

- 转换器是否应为需要特殊依赖（例如 `uv`、`pipx`）的 MCP 服务器生成 `copilot-setup-steps.yml` 工作流文件？
- 是否应从插件生成包含任何基础指令的 `.github/copilot-instructions.md`？

## 下一步

→ `/workflows:plan` 了解实现细节
