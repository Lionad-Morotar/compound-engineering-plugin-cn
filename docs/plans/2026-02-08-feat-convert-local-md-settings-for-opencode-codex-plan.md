---
title: 为 OpenCode 和 Codex 转换 .local.md 设置
type: feat
date: 2026-02-08
---

# 为 OpenCode 和 Codex 转换 .local.md 设置

## 概述

PR #124 引入了 `.claude/compound-engineering.local.md` —— 一个 YAML frontmatter 设置文件，工作流命令（`review.md`、`work.md`）在运行时会读取它来决定运行哪些智能体。转换脚本已经处理了智能体、命令、skill、hook 和 MCP server。它**没有**处理 `.local.md` 设置文件。

问题是：OpenCode 和 Codex 是否支持相同的模式？转换器需要做什么？

## 分析：`.local.md` 实际做了什么

设置文件做两件事：

1. **YAML frontmatter** 包含结构化配置：`review_agents: [list]`、`plan_review_agents: [list]`
2. **Markdown 正文** 包含自由文本说明，作为上下文传递给评审智能体

命令（`review.md`、`work.md`）在运行时使用 Read 工具读取此文件，并使用这些值来决定生成哪些 Task 智能体。这是**提示词级别的逻辑** —— 它是命令正文中的说明，告诉 AI "读取这个文件，解析它，按它行动"。

## 关键洞察：这已经可以工作了

转换器已经逐字转换了 `review.md` 和 `work.md` 的命令正文（对于 OpenCode）或作为生成的 skill（对于 Codex）。说明中说 "读取 `.claude/compound-engineering.local.md`" 只是命令正文中的 markdown 文本。当转换器输出它们时：

- **OpenCode**：命令模板包含完整正文。AI 读取它，遵循说明，读取设置文件。
- **Codex**：命令变成提示词 + 生成的 skill。skill 正文包含说明。AI 读取它，遵循说明，读取设置文件。

**.local.md 文件本身不是插件组件** —— 它是用户通过 `/compound-engineering-setup` 按项目创建的运行时产物。转换器不需要打包它。

## 需要注意的地方

### 1. 设置命令有 `disable-model-invocation: true`

`setup.md` 有 `disable-model-invocation: true`。转换器已经正确处理了这一点：

- **OpenCode** (`claude-to-opencode.ts:117`)：跳过带有 `disableModelInvocation` 的命令
- **Codex** (`claude-to-codex.ts:22`)：将它们从提示词和生成的 skill 中过滤掉

这意味着 `/compound-engineering-setup` 在任一目标平台中都无法自动调用。这是正确的 —— 它是一个刻意的用户操作。但这也意味着转换后的插件用户**无法运行设置**。他们需要手动创建 `.local.md` 文件。

### 2. `.local.md` 文件路径是 Claude 特有的

命令引用了 `.claude/compound-engineering.local.md`。在 OpenCode 中，等效目录是 `.opencode/`。在 Codex 中，它是 `.codex/`。转换器目前**不会重写**命令正文内的文件路径。

### 3. 配置感知部分中的斜杠命令引用

命令中说 "运行 `/compound-engineering-setup` 来创建设置文件。" Codex 转换器已经将 `/command-name` 转换为 `/prompts:command-name`，但由于 setup 有 `disable-model-invocation`，没有匹配的提示词。这个引用变成了死链接。

### 4. `Task {agent-name}(...)` 语法在评审命令中

`review.md` 使用 `Task {agent-name}(PR content)` —— Codex 转换器已经将这些转换为 `$skill-name` 引用。OpenCode 将它们作为模板文本直接传递。

## 建议方案

### 第一阶段：为转换器添加设置文件路径重写

两个转换器都应该将命令正文中的 `.claude/` 路径重写为目标平台对应的目录。

**文件：** `src/converters/claude-to-opencode.ts`

添加 `transformContentForOpenCode(body)` 函数，替换：
- `.claude/compound-engineering.local.md` → `.opencode/compound-engineering.local.md`
- `~/.claude/compound-engineering.local.md` → `~/.config/opencode/compound-engineering.local.md`

在 `convertCommands()` 中应用到命令正文，然后再存储为模板。

**文件：** `src/converters/claude-to-codex.ts`

扩展 `transformContentForCodex(body)` 也替换：
- `.claude/compound-engineering.local.md` → `.codex/compound-engineering.local.md`
- `~/.claude/compound-engineering.local.md` → `~/.codex/compound-engineering.local.md`

### 第二阶段：为每个目标生成设置等效物

由于 `setup.md` 被 `disable-model-invocation` 排除，转换器应该生成一个**目标原生的设置说明**，告诉用户如何创建设置文件。

**选项 A：将设置作为非自动调用命令包含 anyway**（推荐）

更改转换器以包含 `disable-model-invocation` 命令但适当标记它们：
- **OpenCode**：包含在命令映射中但添加 `manual: true` 标志或注释
- **Codex**：作为提示词包含（用户仍然可以通过 `/prompts:compound-engineering-setup` 手动调用它）

这是最简单的方法 —— 即使设置说明不会被自动触发，它们也是有用的。

**选项 B：生成 README/说明文件**

在输出中创建一个 `compound-engineering-settings.md` 文件，记录如何为目标平台创建设置文件。更复杂，用处更小。

**推荐：选项 A** —— 干脆停止过滤 `disable-model-invocation` 命令。OpenCode 和 Codex 都支持用户手动调用的命令/提示词。这个标志的存在是为了防止 Claude 在对话期间自动调用，而不是为了完全隐藏命令。

### 第三阶段：更新测试

**文件：** `tests/converter.test.ts`

- 添加测试，验证命令正文中的 `.claude/` 路径被重写为 `.opencode/` 路径
- 更新现有的 `disable-model-invocation` 测试，验证命令**被包含**（如果选择选项 A）

**文件：** `tests/codex-converter.test.ts`

- 添加测试，验证 `.claude/` 路径被重写为 `.codex/` 路径
- 添加测试，验证 setup 命令作为提示词被包含（如果选择选项 A）
- 添加测试，验证对 setup 的斜杠命令引用被正确保留

### 第四阶段：为设置感知命令添加 fixture

**文件：** `tests/fixtures/sample-plugin/commands/settings-aware-command.md`

```markdown
---
name: workflows:review
description: 运行全面的代码评审
---

读取 `.claude/compound-engineering.local.md` 获取智能体配置。
如果未找到，使用默认值。
运行 `/compound-engineering-setup` 创建设置。
```

测试转换器是否正确重写路径和命令引用。

## 验收标准

- [ ] OpenCode 转换器将命令正文中的 `.claude/` 重写为 `.opencode/`
- [ ] Codex 转换器将命令/skill 正文中的 `.claude/` 重写为 `.codex/`
- [ ] 全局路径 `~/.claude/` 被重写为目标平台对应的全局路径
- [ ] `disable-model-invocation` 命令在两个目标中都被包含（不被过滤）
- [ ] 测试覆盖两个目标的路径重写
- [ ] 测试覆盖 setup 命令的包含
- [ ] 现有测试仍然通过

## 我们不做什么

- 不打包 `.local.md` 文件本身（它是用户按项目创建的）
- 不转换 YAML frontmatter 格式（两个目标都可以读取带 YAML 的 `.md` 文件）
- 不添加目标特定的设置向导（命令正文中的说明在所有目标上都有效）
- 不重写 `AskUserQuestion` 工具引用（三个平台都支持等效的交互式工具）

## 复杂度评估

这是一个**小改动** —— 主要是转换器中的字符串替换，加上更新 `disable-model-invocation` 过滤器。`.local.md` 模式是提示词级别的说明，不是专有 API。任何 AI 能读取文件并遵循说明的地方，它都能工作。
