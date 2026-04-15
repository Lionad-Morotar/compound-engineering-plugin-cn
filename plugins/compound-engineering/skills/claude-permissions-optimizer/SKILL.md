---
name: claude-permissions-optimizer
context: fork
description: 通过从会话历史中找到安全的 Bash 命令并自动应用到 settings.json 来优化 Claude Code 权限。可以从任何编码智能体运行，但专门针对 Claude Code。在遭遇权限疲劳、权限提示过多、想要优化权限、需要设置允许列表，或抱怨点击批准太频繁时使用。触发词包括 "optimize permissions"、"reduce permission prompts"、"allowlist commands"、"too many permission prompts"、"permission fatigue"、"permission setup" 或对点击批准太频繁的抱怨。
---

# Claude 权限优化器

找到导致不必要权限提示的安全 Bash 命令，并在 `settings.json` 中自动允许它们 —— 基于证据，而非预设规则。

本 skill 根据实际会话历史识别可以安全自动允许的命令。它不处理将特定危险命令加入允许列表的请求。如果用户要求允许某些具有破坏性的操作（例如 `rm -rf`、`git push --force`），请解释本 skill 仅优化安全命令，并且可以直接在 settings.json 中进行手动允许列表更改。

## 预检查：确认环境

确定你当前是在 Claude Code 内部运行还是在其他编码智能体中（Codex、Gemini CLI、Cursor 等）。

**如果在 Claude Code 内部运行：** 直接进入步骤 1。

**如果在其他智能体中运行：** 在继续之前告知用户：

> "本 skill 分析 Claude Code 会话历史并写入 Claude Code 的 settings.json。你当前在 [agent name] 中，但我仍然可以在这里为你优化 Claude Code 权限 —— 结果将在你下次使用 Claude Code 时生效。"

然后正常进入步骤 1。只要机器上存在 `~/.claude/`（或 `$CLAUDE_CONFIG_DIR`），本 skill 就可以在任何环境中工作。

## 步骤 1：选择分析范围

使用平台的阻塞式提问工具询问用户分析范围（Claude Code 中为 `AskUserQuestion`，Codex 中为 `request_user_input`，Gemini 中为 `ask_user`）。如果没有提问工具，展示编号选项并等待用户回复。

1. **所有项目**（推荐）—— 跨每个项目的会话
2. **仅本项目**—— 当前工作目录的会话
3. **自定义**—— 用户指定约束（时间窗口、会话数量等）

除非用户明确要求单个项目，否则默认为**所有项目**。更多数据产生更好的推荐。

## 步骤 2：运行提取脚本

运行捆绑脚本。它处理所有事情：加载当前允许列表、扫描最近的会话记录（最近 500 个会话或最近 30 天，以更严格的为准）、过滤已被覆盖的命令、应用最小使用次数阈值（5+）、规范化为 `Bash(pattern)` 规则，并预先分类为安全/审查/危险。

**所有项目：**
```bash
node <skill-dir>/scripts/extract-commands.mjs
```

**仅本项目**—— 传入项目 slug（绝对路径中每个非字母数字字符替换为 `-`，例如 `/Users/tmchow/Code/my-project` 变为 `-Users-tmchow-Code-my-project`）：
```bash
node <skill-dir>/scripts/extract-commands.mjs --project-slug <slug>
```

可选：`--days <N>` 限制为最近 N 天。省略则分析所有可用会话。

输出 JSON 包含：
- `green`：推荐的安全模式 `{ pattern, count, sessions, examples }`
- `redExamples`：前 5 个被阻止的危险模式 `{ pattern, reason, count }`（可能为空）
- `yellowFootnote`：常用但不适合自动允许的命令的一行摘要（或 null）
- `stats`：`totalExtracted`、`alreadyCovered`、`belowThreshold`、`patternsReturned`、`greenRawCount` 等

模型的任务是**展示**脚本输出，而不是重新分类。

如果脚本返回空结果，告诉用户他们的允许列表已经优化得很好，或者他们的会话历史还不够丰富 —— 建议在多工作几个会话后重新运行。

## 步骤 3：展示结果

分三部分展示。保持格式简洁且易于浏览。

### 第 1 部分：分析摘要

使用脚本的 `stats` 展示完成的工作。重申范围。控制在 4-5 行。

**示例：**
```
## Analysis (compound-engineering-plugin)

Scanned **24 sessions** for this project.
Found **312 unique Bash commands** across those sessions.

- **245** already covered by your 43 existing allowlist rules (79%)
- **61** used fewer than 5 times (filtered as noise)
- **6 commands** remain that regularly trigger permission prompts
```

### 第 2 部分：推荐

将 `green` 模式展示为编号表格。如果 `yellowFootnote` 不为 null，在表格后附加一行。

```
### Safe to auto-allow
| # | Pattern | Evidence |
|---|---------|----------|
| 1 | `Bash(bun test *)` | 23 uses across 8 sessions |
| 2 | `Bash(bun run *)` | 18 uses, covers dev/build/lint scripts |
| 3 | `Bash(node *)` | 12 uses across 5 sessions |

Also frequently used: bun install, mkdir (not classified as safe to auto-allow but may be worth reviewing)
```

如果 `redExamples` 非空，在推荐后展示一个紧凑的 "Blocked" 表格。这能建立分类器正在正常工作的信心。最多展示 3 个示例。

```
### Blocked from recommendations
| Pattern | Reason | Uses |
|---------|--------|------|
| `rm *` | Irreversible file deletion | 21 |
| `eval *` | Arbitrary code execution | 14 |
| `git reset --hard *` | Destroys uncommitted work | 5 |
```

### 第 3 部分：结论

**仅一句话。** 使用脚本统计数据，相对于当前覆盖率来框定影响。仅此而已 —— 不要出现模式名称、使用次数或详细说明。紧随其后的提问工具 UI 会截断任何尾部文本，因此这必须是一行短句。

```
Adding 22 rules would bring your allowlist coverage from 65% to 93%.
```

按如下方式计算百分比：
- **Before：** `alreadyCovered / totalExtracted * 100`
- **After：** `(alreadyCovered + greenRawCount) / totalExtracted * 100`

使用 `greenRawCount`（绿色模式覆盖的唯一原始命令数量），而不是 `patternsReturned`（这只是规范化后的模式数量）。

## 步骤 4：获取用户确认

推荐表格已经显示。使用平台的阻塞式提问工具询问决定：

1. **全部应用到用户设置**（`~/.claude/settings.json`）
2. **全部应用到项目设置**（`.claude/settings.json`）
3. **跳过**

如果用户想要排除特定项，他们可以用自由文本回复（例如 "all except 3 and 7 to user settings"）。编号表格已经可见 —— 无需在提问工具中重新列出项目。

## 步骤 5：应用到设置

对于每个目标设置文件：

1. 读取当前文件（如果不存在则创建 `{ "permissions": { "allow": [] } }`）
2. 将新模式附加到 `permissions.allow`，避免重复
3. 按字母顺序排序 allow 数组
4. 以 2 空格缩进写回
5. **验证写入** —— 在运行此命令之前告诉用户你正在验证 JSON，例如 "Verifying settings.json is valid JSON..." 该命令在没有上下文的情况下看起来令人担忧：
   ```bash
   node -e "JSON.parse(require('fs').readFileSync('<path>','utf8'))"
   ```
   如果失败，文件是无效 JSON。立即从步骤 1 中读取的内容恢复并报告错误。不要继续处理其他文件。

验证成功后：

```
Applied N rules to ~/.claude/settings.json
Applied M rules to .claude/settings.json

These commands will no longer trigger permission prompts.
```

如果 `.claude/settings.json` 被修改且受 git 跟踪，提及提交它将有益于团队成员。

## 边界情况

- **没有项目上下文**（在项目外运行）：仅提供用户级设置作为写入目标。
- **设置文件不存在**：使用 `{ "permissions": { "allow": [] } }` 创建它。对于 `.claude/settings.json`，如有需要也创建 `.claude/` 目录。
- **Deny 规则**：如果已有的 deny 规则阻止了某个命令，发出警告而不是添加 allow 规则（在 Claude Code 中 deny 优先）。
