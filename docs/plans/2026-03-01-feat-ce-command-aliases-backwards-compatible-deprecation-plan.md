---
title: "feat: Add ce:* command aliases with backwards-compatible deprecation of workflows:*"
type: feat
status: complete
date: 2026-03-01
---

# feat: 添加 `ce:*` 命令别名并向后兼容弃用 `workflows:*`

## 概述

将五个 `workflows:*` 命令重命名为 `ce:*`，使其更清晰地属于 compound-engineering。保留 `workflows:*` 作为轻量弃用包装器，向用户发出警告并转发到新命令。

## 问题陈述 / 动机

当前的 `workflows:plan`、`workflows:work`、`workflows:review`、`workflows:brainstorm` 和 `workflows:compound` 命令以 `workflows:` 为前缀 —— 这是一个通用命名空间，无法表明其来源。用户不会立即将它们与 compound-engineering 插件关联起来。

`ce:` 前缀更短、更易记，并且明确将这些命令标识为 compound-engineering 命令 —— 与其他插件命令已使用 `compound-engineering:` 作为命名空间保持一致。

## 建议方案

### 1. 创建新的 `ce:*` 命令（主命令）

创建一个 `commands/ce/` 目录，包含五个新的命令文件。每个文件都从其当前的 `workflows:*` 对应文件中获取完整实现内容，并将 `name:` 前置元数据更新为新名称。

| 新命令 | 源内容 |
|-------------|---------------|
| `ce:plan` | `commands/workflows/plan.md` |
| `ce:work` | `commands/workflows/work.md` |
| `ce:review` | `commands/workflows/review.md` |
| `ce:brainstorm` | `commands/workflows/brainstorm.md` |
| `ce:compound` | `commands/workflows/compound.md` |

### 2. 将 `workflows:*` 转换为弃用包装器（向后兼容）

将每个 `workflows:*` 命令的完整内容替换为一个轻量包装器，该包装器：
1. 向用户显示可见的弃用警告
2. 使用相同的 `$ARGUMENTS` 调用新的 `ce:*` 命令

包装器正文示例：

```markdown
---
name: workflows:plan
description: "[DEPRECATED] 请改用 /ce:plan。为清晰起见已重命名。"
argument-hint: "[feature description]"
---

> ⚠️ **已弃用：** `/workflows:plan` 已重命名为 `/ce:plan`。
> 请更新您的工作流以改用 `/ce:plan`。
> 此别名将在未来版本中移除。

/ce:plan $ARGUMENTS
```

### 3. 更新所有内部引用

grep 结果显示 `workflows:*` 的引用位置**远不止** `lfg`/`slfg`。所有这些位置都必须更新为指向新的 `ce:*` 名称：

**编排命令（更新为新名称）：**
- `commands/lfg.md` — `/workflows:plan`、`/workflows:work`、`/workflows:review`
- `commands/slfg.md` — `/workflows:plan`、`/workflows:work`、`/workflows:review`

**命令正文中交叉引用（更新为新名称）：**
- `commands/workflows/brainstorm.md` — 多次引用 `/workflows:plan`（将位于弃用包装器中，因此应转发到 `/ce:plan`）
- `commands/workflows/compound.md` — 自引用并引用 `/workflows:plan`
- `commands/workflows/plan.md` — 多次引用 `/workflows:work`
- `commands/deepen-plan.md` — 引用 `/workflows:work`、`/workflows:compound`

**智能体（更新为新名称）：**
- `agents/review/code-simplicity-reviewer.md` — 引用 `/workflows:plan` 和 `/workflows:work`
- `agents/research/git-history-analyzer.md` — 引用 `/workflows:plan`
- `agents/research/learnings-researcher.md` — 引用 `/workflows:plan`

**Skills（更新为新名称）：**
- `skills/document-review/SKILL.md` — 引用 `/workflows:brainstorm`、`/workflows:plan`
- `skills/git-worktree/SKILL.md` — 大量引用 `/workflows:review`、`/workflows:work`
- `skills/ce-setup/SKILL.md` — 引用 `/workflows:review`、`/workflows:work`
- `skills/brainstorming/SKILL.md` — 多次引用 `/workflows:plan`
- `skills/file-todos/SKILL.md` — 引用 `/workflows:review`

**其他命令（更新为新名称）：**
- `commands/test-xcode.md` — 引用 `/workflows:review`

**历史文档（保持原样 —— 它们有意记录旧名称）：**
- `docs/plans/*.md` — 旧计划文件，历史记录
- `docs/brainstorms/*.md` — 历史记录
- `docs/solutions/*.md` — 历史记录
- `tests/fixtures/` — 转换器的测试夹具（有意使用 `workflows:*` 来测试命名空间处理）
- `CHANGELOG.md` 历史条目 — 不改写历史

### 4. 更新文档

- `CHANGELOG.md` — 添加新条目记录重命名和弃用
- `plugins/compound-engineering/README.md` — 更新命令表，将 `ce:*` 列为主命令，注明 `workflows:*` 为已弃用别名
- `plugins/compound-engineering/CLAUDE.md` — 更新命令列表和 "Why `workflows:`?" 部分
- 根目录 `README.md` — 更新命令表（第 133–136 行）

### 5. 转换器 / bunx 安装脚本注意事项

`bunx` 安装脚本（`src/commands/install.ts`）**只写入文件，从不删除**。这有两个影响：

**现在（当弃用包装器存在时）：** 没有陈旧文件问题。在此更改后运行 `bunx install compound-engineering --to gemini` 将：
- 写入 `commands/ce/plan.toml`（新的主命令）
- 写入 `commands/workflows/plan.toml`（弃用包装器，包含弃用内容）

两者正确共存。重新运行安装的用户会同时获得两者。

**未来（当弃用包装器最终被移除时）：** 旧的 `commands/workflows/` 文件将作为陈旧文件保留在用户的转换目标中。届时，将需要一个清理步骤 —— 要么：
- 手动说明："升级后删除 `.gemini/commands/workflows/`"
- 要么向安装脚本添加清理通道，移除已知重命名的命令目录

目前，在此计划中记录陈旧清理是一个已知的未来问题，当 `workflows:*` 包装器最终被删除时需要处理。

## 技术考量

### 命令命名

`ce:` 前缀映射到 `commands/ce/` 目录。这遵循现有约定，即 `workflows:plan` 映射到 `commands/workflows/plan.md`。

### 弃用警告显示

由于命令由 Claude 执行，包装器正文中的弃用消息将在新命令运行之前作为 Claude 的响应显示给用户。`>` 块引用 markdown 会渲染为样式化的标注。

弃用包装器**不应**使用 `disable-model-invocation: true` —— Claude 需要处理正文以显示警告并调用新命令。

### 弃用包装器机制

弃用包装器**必须**使用 `disable-model-invocation: true`。这与 `lfg.md` 使用的机制相同 —— CLI 运行时解析正文并直接执行斜杠命令调用。没有它，Claude 会将正文读取为文本，无法实际调用 `/ce:plan`。

包装器正文中的弃用通知变为打印的注释（与 `lfg` 步骤描述相同），而不是样式化的 Claude 响应。这是可以接受的 —— 它仍然传达了信息。

### 上下文 Token 预算

5 个新的 `ce:*` 命令会向上下文预算添加描述。保持描述简短（少于 120 个字符）。5 个弃用的 `workflows:*` 包装器具有最小描述（标记为已弃用），以尽量减少预算影响。

### 数量影响

命令数量保持 22 个不变（5 个新的 `ce:*` + 5 个更新的 `workflows:*` 包装器 = 净变化为零）。不需要为数量进行版本升级。

## 验收标准

- [ ] 创建 `commands/ce/` 目录并包含 5 个新命令文件
- [ ] 每个 `ce:*` 命令都具有其 `workflows:*` 对应文件的完整实现
- [ ] 每个 `ce:*` 命令前置元数据 `name:` 字段设置为 `ce:plan`、`ce:work` 等
- [ ] 每个 `workflows:*` 命令替换为轻量弃用包装器
- [ ] 弃用包装器显示清晰的 ⚠️ 警告及新命令名称
- [ ] 弃用包装器使用 `$ARGUMENTS` 调用新的 `ce:*` 命令
- [ ] `lfg.md` 更新为使用 `ce:plan`、`ce:work`、`ce:review`
- [ ] `slfg.md` 更新为使用 `ce:plan`、`ce:work`、`ce:review`
- [ ] 更新所有智能体 `.md` 文件（code-simplicity-reviewer、git-history-analyzer、learnings-researcher）
- [ ] 更新所有 skill `SKILL.md` 文件（document-review、git-worktree、setup、brainstorming、file-todos）
- [ ] `commands/deepen-plan.md` 和 `commands/test-xcode.md` 已更新
- [ ] `CHANGELOG.md` 已更新弃用通知
- [ ] `plugins/compound-engineering/README.md` 命令表已更新
- [ ] `plugins/compound-engineering/CLAUDE.md` 命令列表已更新
- [ ] 根目录 `README.md` 命令表已更新
- [ ] 验证：`/ce:plan "test feature"` 端到端正常工作
- [ ] 验证：`/workflows:plan "test feature"` 显示弃用警告并继续执行
- [ ] 重新运行 `bunx install compound-engineering --to [target]` 并确认 `ce/` 和 `workflows/` 输出目录都正确写入

## 实施步骤

### 步骤 1：创建包含 5 个新文件的 `commands/ce/` 目录

对于每个命令，复制源文件并仅更新 `name:` 前置元数据字段：

- `commands/ce/plan.md` — 复制 `commands/workflows/plan.md`，设置 `name: ce:plan`
- `commands/ce/work.md` — 复制 `commands/workflows/work.md`，设置 `name: ce:work`
- `commands/ce/review.md` — 复制 `commands/workflows/review.md`，设置 `name: ce:review`
- `commands/ce/brainstorm.md` — 复制 `commands/workflows/brainstorm.md`，设置 `name: ce:brainstorm`
- `commands/ce/compound.md` — 复制 `commands/workflows/compound.md`，设置 `name: ce:compound`

### 步骤 2：将 `commands/workflows/*.md` 替换为弃用包装器

使用 `disable-model-invocation: true`，以便 CLI 运行时直接调用 `/ce:<command>`。弃用注释将作为步骤描述打印。

每个包装器的模板：

```markdown
---
name: workflows:<command>
description: "[DEPRECATED] 请改用 /ce:<command> —— 为清晰起见已重命名。"
argument-hint: "[...]"
disable-model-invocation: true
---

注意：/workflows:<command> 已弃用。请改用 /ce:<command>。此别名将在未来版本中移除。

/ce:<command> $ARGUMENTS
```

### 步骤 3：更新所有内部引用

**编排命令：**
- `commands/lfg.md` — 替换 `/workflows:plan`、`/workflows:work`、`/workflows:review`
- `commands/slfg.md` — 同上

**命令正文：**
- `commands/deepen-plan.md` — 替换 `/workflows:work`、`/workflows:compound`
- `commands/test-xcode.md` — 替换 `/workflows:review`
- 弃用的 `workflows/brainstorm.md`、`workflows/compound.md`、`workflows/plan.md` 包装器 —— 正文中指向其他 `workflows:*` 命令的引用也应更新为 `ce:*`（因为阅读它们的用户应该看到新名称）

**智能体：**
- `agents/review/code-simplicity-reviewer.md`
- `agents/research/git-history-analyzer.md`
- `agents/research/learnings-researcher.md`

**Skills：**
- `skills/document-review/SKILL.md`
- `skills/git-worktree/SKILL.md`
- `skills/ce-setup/SKILL.md`
- `skills/brainstorming/SKILL.md`
- `skills/file-todos/SKILL.md`

### 步骤 4：更新文档

**`plugins/compound-engineering/CHANGELOG.md`** — 在新版本部分下添加：
```
### Changed
- `workflows:plan`、`workflows:work`、`workflows:review`、`workflows:brainstorm`、`workflows:compound` 已重命名为 `ce:plan`、`ce:work`、`ce:review`、`ce:brainstorm`、`ce:compound`，以提高清晰度

### Deprecated
- `workflows:*` 命令 —— 请改用 `ce:*` 等效命令。别名仍然可用，并将在未来版本中移除。
```

**`plugins/compound-engineering/README.md`** — 更新命令表，将 `ce:*` 列为主命令，将 `workflows:*` 显示为已弃用别名。

**`plugins/compound-engineering/CLAUDE.md`** — 更新命令列表和 "Why `workflows:`?" 部分以反映新的 `ce:` 命名空间。

**根目录 `README.md`** — 更新命令表（第 133–136 行）。

### 步骤 5：验证转换器输出

更新后，重新运行 bunx 安装脚本以确认两个目标都已写入：

```bash
bunx @every-env/compound-plugin install compound-engineering --to gemini --output /tmp/test-output
ls /tmp/test-output/.gemini/commands/
# 应同时显示：ce/ 和 workflows/
```

`workflows/` 输出将包含弃用包装器内容。`ce/` 输出将具有完整实现。

**未来清理说明：** 当 `workflows:*` 包装器最终被移除时，用户必须手动从转换目标中删除陈旧的 `workflows/` 目录（`.gemini/commands/workflows/`、`.codex/commands/workflows/` 等）。届时考虑向 CHANGELOG 添加迁移说明。

### 步骤 6：运行 `/release-docs` 更新文档站点

## 依赖与风险

- **风险：** 用户在他们的 CLAUDE.md 文件或脚本中保存了对 `workflows:*` 命令的引用。**缓解：** 弃用包装器将无限期保持可用。
- **风险：** 上下文 token 预算略有增加（5 个新命令描述）。**缓解：** 保持所有描述简短。弃用包装器使用最小描述。
- **风险：** 如果更新不完整，`lfg`/`slfg` 编排将中断。**缓解：** 在同一提交中更新两者。

## 来源与参考

- 现有命令：`plugins/compound-engineering/commands/workflows/*.md`
- 编排命令：`plugins/compound-engineering/commands/lfg.md`、`plugins/compound-engineering/commands/slfg.md`
- 插件元数据：`plugins/compound-engineering/.claude-plugin/plugin.json`
- 变更日志：`plugins/compound-engineering/CHANGELOG.md`
- README：`plugins/compound-engineering/README.md`
