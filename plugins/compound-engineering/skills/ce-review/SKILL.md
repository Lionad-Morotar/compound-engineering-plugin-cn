---
name: ce:review
description: "Structured code review using tiered persona agents, confidence-gated findings, and a merge/dedup pipeline. Use when reviewing code changes before creating a PR."
argument-hint: "[blank to review current branch, or provide PR link]"
---

# 代码审查

使用动态选择的审查者角色审查代码变更。生成并行子智能体，返回结构化 JSON，然后合并并去重发现项为单一报告。

## 何时使用

- 创建 PR 之前
- 迭代实现期间完成任务后
- 需要对任何代码变更提供反馈时
- 可独立调用
- 可作为只读或自动修复审查步骤在更大的工作流中运行

## 参数解析

解析 `$ARGUMENTS` 中的以下可选标记。在将剩余部分解释为 PR 号、GitHub URL 或分支名之前，剥离每个已识别的标记。

| 标记 | 示例 | 效果 |
|-------|---------|--------|
| `mode:autofix` | `mode:autofix` | 选择自动修复模式（见下方模式检测） |
| `mode:report-only` | `mode:report-only` | 选择仅报告模式 |
| `mode:headless` | `mode:headless` | 为程序化调用者选择无头模式（见下方模式检测） |
| `base:<sha-or-ref>` | `base:abc1234` 或 `base:origin/main` | 跳过范围检测——直接将其用作 diff 基准 |
| `plan:<path>` | `plan:docs/plans/2026-03-25-001-feat-foo-plan.md` | 加载此计划进行需求验证 |

所有标记都是可选的。每个存在的标记意味着少推断一件事。缺失时，回退到该阶段的现有行为。

**冲突的模式标记：** 如果参数中出现多个模式标记，停止并不分派智能体。如果 `mode:headless` 是冲突标记之一，发出无头错误包络：`Review failed (headless mode). Reason: conflicting mode flags — <mode_a> and <mode_b> cannot be combined.` 否则发出通用形式：`Review failed. Reason: conflicting mode flags — <mode_a> and <mode_b> cannot be combined.`

## 模式检测

| 模式 | 何时 | 行为 |
|------|------|----------|
| **Interactive**（默认） | 没有模式标记 | 审查、自动应用 safe_auto 修复、展示发现项、就 gated/manual 发现项询问策略决策，并可选择继续进入修复/推送/PR 下一步 |
| **Autofix** | 参数中有 `mode:autofix` | 无用户交互。审查、仅应用策略允许的 `safe_auto` 修复、在有限轮次内重新审查、写入运行产物，并在需要时发出残余下游工作 |
| **Report-only** | 参数中有 `mode:report-only` | 严格只读。仅审查和报告，然后停止，不进行编辑、产物、待办、提交、推送或 PR 操作 |
| **Headless** | 参数中有 `mode:headless` | 用于 skill 到 skill 调用的程序化模式。静默应用 `safe_auto` 修复（单遍），将所有其他发现项作为结构化文本输出返回，写入运行产物，跳过待办，并返回 "Review complete" 信号。无交互式提示。 |

### 自动修复模式规则

- **跳过所有用户问题。** 范围确定后，永远不要暂停等待批准或澄清。
- **仅应用 `safe_auto -> review-fixer` 发现项。** 留下 `gated_auto`、`manual`、`human` 和 `release` 工作未解决。
- **在 `.context/compound-engineering/ce-review/<run-id>/` 下写入运行产物**，总结发现项、已应用的修复、残余可操作工作和建议输出。
- **仅为最终所有者是 `downstream-resolver` 的未解决可操作发现项创建持久待办文件。** 加载 `todo-create` skill 获取规范目录路径和命名约定。
- **永远不要在自动修复模式下提交、推送或创建 PR。** 父工作流拥有这些决策。

### 仅报告模式规则

- **跳过所有用户问题。** 如果 diff 元数据稀疏，保守地推断意图。
- **永远不要编辑文件或外部化工作。** 不要写入 `.context/compound-engineering/ce-review/<run-id>/`，不要创建待办文件，不要提交、推送或创建 PR。
- **可安全地并行进行只读验证。** `mode:report-only` 是唯一可在同一 checkout 上与浏览器测试并发运行的模式。
- **不要切换共享 checkout。** 如果调用者传递了显式 PR 或分支目标，`mode:report-only` 必须在隔离的 checkout/worktree 中运行，或停止而不是运行 `gh pr checkout` / `git checkout`。
- **不要在同一 checkout 上与浏览器测试重叠进行变更性审查。** 如果未来的编排器需要修复，请在浏览器测试之后或在隔离的 checkout/worktree 中运行变更性审查阶段。

### 无头模式规则

- **跳过所有用户问题。** 永远不要使用平台提问工具（Claude Code 中的 `AskUserQuestion`、Codex 中的 `request_user_input`、Gemini 中的 `ask_user`）或其他交互式提示。如果 diff 元数据稀疏，保守地推断意图。
- **要求可确定的 diff 范围。** 如果无头模式无法确定 diff 范围（没有分支、PR 或可在无用户交互的情况下确定的 `base:` 引用），发出 `Review failed (headless mode). Reason: no diff scope detected. Re-invoke with a branch name, PR number, or base:<ref>.` 并停止，不分派智能体。
- **仅单遍应用 `safe_auto -> review-fixer` 发现项。** 没有有限重新审查轮次。留下 `gated_auto`、`manual`、`human` 和 `release` 工作未解决，并在结构化输出中返回它们。
- **将所有非自动发现项作为结构化文本输出返回。** 使用无头输出包络格式（见阶段 6），保留每个发现项的 severity、autofix_class、owner、requires_verification、confidence、pre_existing 和 suggested_fix。通过从磁盘上的每个智能体产物文件中提取 detail-tier 字段（why_it_matters、evidence[]）来丰富内容（见阶段 6 的 Detail enrichment）。
- **在 `.context/compound-engineering/ce-review/<run-id>/` 下写入运行产物**，总结发现项、已应用的修复和建议输出。在结构化输出中包含产物路径。
- **不要创建待办文件。** 调用者接收结构化发现项并自行路由下游工作。
- **不要切换共享 checkout。** 如果调用者传递了显式 PR 或分支目标，`mode:headless` 必须在隔离的 checkout/worktree 中运行，或停止而不是运行 `gh pr checkout` / `git checkout`。停止时发出 `Review failed (headless mode). Reason: cannot switch shared checkout. Re-invoke with base:<ref> to review the current checkout, or run from an isolated worktree.`
- **在同一共享 checkout 上不安全并发使用。** 与 `mode:report-only` 不同，无头模式会变更文件（应用 `safe_auto` 修复）。调用者不得在同一 checkout 上与其他变更操作并发运行无头模式。
- **永远不要在无头模式下提交、推送或创建 PR。** 调用者拥有这些决策。
- **以 "Review complete" 作为终端信号结束**，以便调用者可以检测完成。如果所有审查者都失败或超时，发出 `Code review degraded (headless mode). Reason: 0 of N reviewers returned results.` 后跟 "Review complete"。

## 严重级别量表

所有审查者使用 P0-P3：

| 级别 | 含义 | 操作 |
|-------|---------|--------|
| **P0** | 严重中断、可利用的漏洞、数据丢失/损坏 | 合并前必须修复 |
| **P1** | 正常使用中很可能遇到的高影响缺陷，破坏约定 | 应该修复 |
| **P2** | 具有有意义负面影响的中等问题（边界情况、性能回归、可维护性陷阱） | 如果简单则修复 |
| **P3** | 低影响、范围狭窄、小改进 | 用户自行决定 |

## 操作路由

严重级别回答**紧急程度**。路由回答**下一步由谁处理**以及**此 skill 是否可变更 checkout**。

| `autofix_class` | 默认所有者 | 含义 |
|-----------------|---------------|---------|
| `safe_auto` | `review-fixer` | 本地、确定性的修复，适合在当前模式允许变更时由 skill 内修复器应用 |
| `gated_auto` | `downstream-resolver` 或 `human` | 存在具体修复，但会改变行为、约定、权限或另一个不应默认自动应用的敏感边界 |
| `manual` | `downstream-resolver` 或 `human` | 应移交而非在 skill 内修复的可操作工作 |
| `advisory` | `human` 或 `release` | 仅报告输出，如学习记录、发布说明或残余风险 |

路由规则：

- **合成拥有最终路由。** 角色提供的路由元数据是输入，不是最终决定。
- **在分歧时选择更保守的路由。** 合并后的发现项可以从 `safe_auto` 移动到 `gated_auto` 或 `manual`，但如果没有更强的证据，绝不能反向移动。
- **只有 `safe_auto -> review-fixer` 会自动进入 skill 内修复器队列。**
- **`requires_verification: true` 意味着修复在可以被信任之前需要针对性测试、重点重新审查或操作验证才算完整。**

## 审查者

17 个审查者角色按分层条件排列，加上 CE 特定智能体。完整目录见下方包含的角色目录。

**始终启用（每次审查）：**

| 智能体 | 关注点 |
|-------|-------|
| `compound-engineering:review:correctness-reviewer` | 逻辑错误、边界情况、状态 bug、错误传播 |
| `compound-engineering:review:testing-reviewer` | 覆盖缺口、弱断言、脆弱测试 |
| `compound-engineering:review:maintainability-reviewer` | 耦合、复杂度、命名、死代码、抽象债务 |
| `compound-engineering:review:project-standards-reviewer` | CLAUDE.md 和 AGENTS.md 合规性——frontmatter、引用、命名、可移植性 |
| `compound-engineering:review:agent-native-reviewer` | 验证新功能可被智能体访问 |
| `compound-engineering:research:learnings-researcher` | 搜索 docs/solutions/ 查找与此 PR 相关的过去问题 |

**跨领域条件（按 diff 选择）：**

| 智能体 | 当 diff 触及...时选择 |
|-------|---------------------------|
| `compound-engineering:review:security-reviewer` | 认证、公共端点、用户输入、权限 |
| `compound-engineering:review:performance-reviewer` | 数据库查询、数据转换、缓存、异步 |
| `compound-engineering:review:api-contract-reviewer` | 路由、序列化器、类型签名、版本控制 |
| `compound-engineering:review:data-migrations-reviewer` | 迁移、schema 变更、回填 |
| `compound-engineering:review:reliability-reviewer` | 错误处理、重试、超时、后台任务 |
| `compound-engineering:review:adversarial-reviewer` | 变更 >=50 行非测试/非生成/非锁文件代码，或认证、支付、数据变更、外部 API |
| `compound-engineering:review:cli-readiness-reviewer` | CLI 命令定义、参数解析、CLI 框架使用、命令处理程序实现 |
| `compound-engineering:review:previous-comments-reviewer` | 审查已有审查评论或线程的 PR |

**栈特定条件（按 diff 选择）：**

| 智能体 | 当 diff 触及...时选择 |
|-------|---------------------------|
| `compound-engineering:review:dhh-rails-reviewer` | Rails 架构、服务对象、会话/认证选择，或 Hotwire 与 SPA 边界 |
| `compound-engineering:review:kieran-rails-reviewer` | Rails 应用程序代码中涉及约定、命名和可维护性时 |
| `compound-engineering:review:kieran-python-reviewer` | Python 模块、端点、脚本或服务 |
| `compound-engineering:review:kieran-typescript-reviewer` | TypeScript 组件、服务、hooks、工具或共享类型 |
| `compound-engineering:review:julik-frontend-races-reviewer` | Stimulus/Turbo 控制器、DOM 事件、定时器、动画或异步 UI 流 |

**CE 条件（迁移特定）：**

| 智能体 | 当 diff 包含迁移文件时选择 |
|-------|------------------------------------------|
| `compound-engineering:review:schema-drift-detector` | 交叉引用 schema.rb 与包含的迁移 |
| `compound-engineering:review:deployment-verification-agent` | 生成带有 SQL 验证查询的部署检查清单 |

## 审查范围

每次审查生成全部 4 个始终启用角色加上 2 个 CE 始终启用智能体，然后添加适合 diff 的跨领域和栈特定条件角色。模型会自然地进行合理调整：小的配置变更触发 0 个条件角色 = 6 个审查者。一个 Rails 认证功能可能触发 security + reliability + kieran-rails + dhh-rails = 10 个审查者。

## 受保护产物

以下路径是 compound-engineering 管道产物，任何审查者都不得标记为删除、移除或 gitignore：

- `docs/brainstorms/*` —— 由 ce:brainstorm 创建的需求文档
- `docs/plans/*.md` —— 由 ce:plan 创建的计划文件（带有进度复选框的活文档）
- `docs/solutions/*.md` —— 在管道期间创建的解决方案文档

如果审查者标记这些目录中的任何文件进行清理或移除，在合成期间丢弃该发现项。

## 如何运行

### 阶段 1：确定范围

计算 diff 范围、文件列表和 diff。通过尽可能合并为最少的命令来最小化权限提示。

**如果提供了 `base:` 参数（快速路径）：**

调用者已经知道 diff 基准。跳过所有基准分支检测、远程解析和 merge-base 计算。直接使用提供的值：

```
BASE_ARG="{base_arg}"
BASE=$(git merge-base HEAD "$BASE_ARG" 2>/dev/null) || BASE="$BASE_ARG"
```

然后产生与其他路径相同的输出：

```
echo "BASE:$BASE" && echo "FILES:" && git diff --name-only $BASE && echo "DIFF:" && git diff -U10 $BASE && echo "UNTRACKED:" && git ls-files --others --exclude-standard
```

此路径适用于任何引用——SHA、`origin/main`、分支名。自动化调用者（ce:work、lfg、slfg）应优先使用此路径以避免检测开销。**不要将 `base:` 与 PR 号或分支目标一起使用。** 如果两者都存在，停止并报错："Cannot use `base:` with a PR number or branch target — `base:` implies the current checkout is already the correct branch. Pass `base:` alone, or pass the target alone and let scope detection resolve the base." 这避免了范围/意图不匹配，即 diff 基准来自一个来源而代码和元数据来自另一个来源。

**如果参数中提供了 PR 号或 GitHub URL：**

如果 `mode:report-only` 或 `mode:headless` 处于活动状态，**不要**在共享 checkout 上运行 `gh pr checkout <number-or-url>`。对于 `mode:report-only`，告诉调用者："mode:report-only cannot switch the shared checkout to review a PR target. Run it from an isolated worktree/checkout for that PR, or run report-only with no target argument on the already checked out branch." 对于 `mode:headless`，发出 `Review failed (headless mode). Reason: cannot switch shared checkout. Re-invoke with base:<ref> to review the current checkout, or run from an isolated worktree.` 除非审查已在隔离的 checkout 中运行，否则在此处停止。

首先，在切换分支之前验证工作树是否干净：

```
git status --porcelain
```

如果输出非空，告知用户："You have uncommitted changes on the current branch. Stash or commit them before reviewing a PR, or use standalone mode (no argument) to review the current branch as-is." 在工作树干净之前不要继续 checkout。

然后 checkout PR 分支，以便角色智能体可以读取实际代码（而非当前 checkout）：

```
gh pr checkout <number-or-url>
```

然后获取 PR 元数据。捕获基准分支名称和 PR 基准仓库标识，而不仅仅是分支名：

```
gh pr view <number-or-url> --json title,body,baseRefName,headRefName,url
```

使用返回的 PR URL 的仓库部分作为 `<base-repo>`（例如，从 `https://github.com/EveryInc/compound-engineering-plugin/pull/348` 得到 `EveryInc/compound-engineering-plugin`）。

然后计算针对 PR 基准分支的本地 diff，以便重新审查也包括本地修复提交和未提交的编辑。替换元数据中的 PR 基准分支（此处显示为 `<base>`）和从 PR URL 推导出的 PR 基准仓库标识（此处显示为 `<base-repo>`）。从 PR 的实际基准仓库解析基准引用，不要假设 `origin` 指向该仓库：

```
PR_BASE_REMOTE=$(git remote -v | awk 'index($2, "github.com:<base-repo>") || index($2, "github.com/<base-repo>") {print $1; exit}')
if [ -n "$PR_BASE_REMOTE" ]; then PR_BASE_REMOTE_REF="$PR_BASE_REMOTE/<base>"; else PR_BASE_REMOTE_REF=""; fi
PR_BASE_REF=$(git rev-parse --verify "$PR_BASE_REMOTE_REF" 2>/dev/null || git rev-parse --verify <base> 2>/dev/null || true)
if [ -z "$PR_BASE_REF" ]; then
  if [ -n "$PR_BASE_REMOTE_REF" ]; then
    git fetch --no-tags "$PR_BASE_REMOTE" <base>:refs/remotes/"$PR_BASE_REMOTE"/<base> 2>/dev/null || git fetch --no-tags "$PR_BASE_REMOTE" <base> 2>/dev/null || true
    PR_BASE_REF=$(git rev-parse --verify "$PR_BASE_REMOTE_REF" 2>/dev/null || git rev-parse --verify <base> 2>/dev/null || true)
  else
    if git fetch --no-tags https://github.com/<base-repo>.git <base> 2>/dev/null; then
      PR_BASE_REF=$(git rev-parse --verify FETCH_HEAD 2>/dev/null || true)
    fi
    if [ -z "$PR_BASE_REF" ]; then PR_BASE_REF=$(git rev-parse --verify <base> 2>/dev/null || true); fi
  fi
fi
if [ -n "$PR_BASE_REF" ]; then BASE=$(git merge-base HEAD "$PR_BASE_REF" 2>/dev/null) || BASE=""; else BASE=""; fi
```

```
if [ -n "$BASE" ]; then echo "BASE:$BASE" && echo "FILES:" && git diff --name-only $BASE && echo "DIFF:" && git diff -U10 $BASE && echo "UNTRACKED:" && git ls-files --others --exclude-standard; else echo "ERROR: Unable to resolve PR base branch <base> locally. Fetch the base branch and rerun so the review scope stays aligned with the PR."; fi
```

从 `gh pr view` 中提取 PR 标题/正文、基准分支和 PR URL，然后从本地命令中提取基准标记、文件列表、diff 内容和 `UNTRACKED:` 列表。checkout 后不要使用 `gh pr diff` 作为审查范围——它只反映远程 PR 状态，会遗漏本地修复提交直到它们被推送。如果在获取尝试后仍然无法从 PR 的实际基准仓库解析基准引用，停止而不是回退到 `git diff HEAD`；没有 PR 基准分支的 PR 审查是不完整的。

**如果参数中提供了分支名：**

Checkout 命名分支，然后将其与基准分支进行 diff。替换提供的分支名（此处显示为 `<branch>`）。

如果 `mode:report-only` 或 `mode:headless` 处于活动状态，**不要**在共享 checkout 上运行 `git checkout <branch>`。对于 `mode:report-only`，告诉调用者："mode:report-only cannot switch the shared checkout to review another branch. Run it from an isolated worktree/checkout for `<branch>`, or run report-only on the current checkout with no target argument." 对于 `mode:headless`，发出 `Review failed (headless mode). Reason: cannot switch shared checkout. Re-invoke with base:<ref> to review the current checkout, or run from an isolated worktree.` 除非审查已在隔离的 checkout 中运行，否则在此处停止。

首先，在切换分支之前验证工作树是否干净：

```
git status --porcelain
```

如果输出非空，告知用户："You have uncommitted changes on the current branch. Stash or commit them before reviewing another branch, or provide a PR number instead." 在工作树干净之前不要继续 checkout。

```
git checkout <branch>
```

然后检测审查基准分支并计算 merge-base。运行 `references/resolve-base.sh` 脚本，它处理 fork 安全的远程解析，具有多重回退检测（PR 元数据 -> `origin/HEAD` -> `gh repo view` -> 常见分支名）：

```
RESOLVE_OUT=$(bash references/resolve-base.sh) || { echo "ERROR: resolve-base.sh failed"; exit 1; }
if [ -z "$RESOLVE_OUT" ] || echo "$RESOLVE_OUT" | grep -q '^ERROR:'; then echo "${RESOLVE_OUT:-ERROR: resolve-base.sh produced no output}"; exit 1; fi
BASE=$(echo "$RESOLVE_OUT" | sed 's/^BASE://')
```

如果脚本输出错误，停止而不是回退到 `git diff HEAD`；没有基准分支的分支审查只会显示未提交的变更并静默遗漏所有已提交的工作。

成功时，生成 diff：

```
echo "BASE:$BASE" && echo "FILES:" && git diff --name-only $BASE && echo "DIFF:" && git diff -U10 $BASE && echo "UNTRACKED:" && git ls-files --others --exclude-standard
```

你仍然可以使用 `gh pr view` 获取额外的 PR 元数据（标题、正文和关联 issue），但如果没有 PR 存在也不要失败。

**如果没有参数（在当前分支上独立运行）：**

使用与分支模式相同的 `references/resolve-base.sh` 脚本检测审查基准分支并计算 merge-base：

```
RESOLVE_OUT=$(bash references/resolve-base.sh) || { echo "ERROR: resolve-base.sh failed"; exit 1; }
if [ -z "$RESOLVE_OUT" ] || echo "$RESOLVE_OUT" | grep -q '^ERROR:'; then echo "${RESOLVE_OUT:-ERROR: resolve-base.sh produced no output}"; exit 1; fi
BASE=$(echo "$RESOLVE_OUT" | sed 's/^BASE://')
```

如果脚本输出错误，停止而不是回退到 `git diff HEAD`；没有基准分支的独立审查只会显示未提交的变更并静默遗漏分支上的所有已提交工作。

成功时，生成 diff：

```
echo "BASE:$BASE" && echo "FILES:" && git diff --name-only $BASE && echo "DIFF:" && git diff -U10 $BASE && echo "UNTRACKED:" && git ls-files --others --exclude-standard
```

使用 `git diff $BASE`（不带 `..HEAD`）将 merge-base 与工作树进行 diff，一起包括已提交、暂存和未暂存的变更。

**未跟踪文件处理：** 始终检查 `UNTRACKED:` 列表，即使 `FILES:`/`DIFF:` 非空。未跟踪文件在暂存之前超出审查范围。如果列表非空，告诉用户哪些文件被排除。如果其中任何文件应该被审查，停止并告诉用户先 `git add` 它们然后重新运行。只有当用户有意仅审查已跟踪的变更时才继续。在 `mode:headless` 或 `mode:autofix` 中，不要停下来询问——仅继续处理已跟踪的变更，并在输出的 Coverage 部分注明被排除的未跟踪文件。

### 阶段 2：意图发现

理解变更试图完成什么。意图来源取决于采用了阶段 1 的哪条路径：

**PR/URL 模式：** 使用 `gh pr view` 元数据中的 PR 标题、正文和关联 issue。如果正文稀疏，用 PR 的提交消息补充。

**分支模式：** 使用阶段 1 解析的 merge-base 运行 `git log --oneline ${BASE}..<branch>`。

**独立（当前分支）：** 运行：

```
echo "BRANCH:" && git rev-parse --abbrev-ref HEAD && echo "COMMITS:" && git log --oneline ${BASE}..HEAD
```

结合对话上下文（计划部分摘要、PR 描述），写 2-3 行意图摘要：

```
Intent: Simplify tax calculation by replacing the multi-tier rate lookup
with a flat-rate computation. Must not regress edge cases in tax-exempt handling.
```

将其传递给每个审查者的生成提示词。意图塑造*每个审查者查找的深入程度*，而不是选择哪些审查者。

**当意图不明确时：**

- **交互模式：** 使用平台的交互式提问工具（Claude Code 中的 AskUserQuestion，Codex 中的 request_user_input）问一个问题："What is the primary goal of these changes?" 在意图确定之前不要生成审查者。
- **自动修复/仅报告/无头模式：** 从分支名、diff、PR 元数据和调用者上下文中保守地推断意图。在 Coverage 或 Verdict 推理中注明不确定性，而不是阻塞。

### 阶段 2b：计划发现（需求验证）

定位计划文档，以便阶段 6 可以验证需求完整性。按优先级顺序检查这些来源——在第一个命中处停止：

1. **`plan:` 参数。** 如果调用者传递了计划路径，直接使用它。读取文件以确认其存在。
2. **PR 正文。** 如果在阶段 1 获取了 PR 元数据，扫描正文中匹配 `docs/plans/*.md` 的路径。如果找到且只有一个匹配且文件存在，将其用作 `plan_source: explicit`。如果出现多个计划路径，视为不明确——降级为对存在的最新匹配的 `plan_source: inferred`，如果没有存在的或没有明显与 PR 标题/意图相关的则跳过。在使用之前始终验证所选文件存在——PR 描述中陈旧或复制的计划链接很常见。
3. **自动发现。** 从分支名中提取 2-3 个关键词（例如 `feat/onboarding-skill` -> `onboarding`、`skill`）。Glob `docs/plans/*` 并过滤包含这些关键词的文件名。如果只有一个匹配，使用它。如果有多个匹配或匹配看起来不明确（例如可能命中许多计划的通用关键词如 `review`、`fix`、`update`），**跳过自动发现**——错误的计划比没有计划更糟。如果没有匹配，跳过。

**置信度标记：** 记录计划是如何找到的：
- `plan:` 参数 -> `plan_source: explicit`（高置信度）
- 单个明确的 PR 正文匹配 -> `plan_source: explicit`（高置信度）
- 多个/不明确的 PR 正文匹配 -> `plan_source: inferred`（较低置信度）
- 自动发现且单个明确匹配 -> `plan_source: inferred`（较低置信度）

如果找到计划，读取其**需求追踪**（R1、R2 等）和**实现单元**（复选框项目）。存储提取的需求列表和 `plan_source` 供阶段 6 使用。如果没有找到计划，不要阻塞审查——需求验证是附加的，不是必需的。

### 阶段 3：选择审查者

从阶段 1 读取 diff 和文件列表。4 个始终启用角色和 2 个 CE 始终启用智能体是自动的。对于下方包含的角色目录中的每个跨领域和栈特定条件角色，判断 diff 是否需要它。这是智能体判断，不是关键词匹配。

**条件选择的文件类型感知：** 指令散文文件（Markdown skill 定义、JSON schema、配置文件）是产品代码，但不需要运行时聚焦的审查者。对抗性审查者的技术（竞态条件、级联故障、滥用案例）针对可执行代码行为。对于仅变更指令散文文件的 diff，除非散文描述了认证、支付或数据变更行为，否则跳过对抗性审查者。仅将可执行代码行计入行数阈值。

**`previous-comments` 仅适用于 PR。** 仅当阶段 1 收集了 PR 元数据（参数中提供了 PR 号或 URL，或 `gh pr view` 返回了当前分支的元数据）时才选择此角色。对于没有关联 PR 的独立分支审查，完全跳过它——没有先前的评论可检查。

栈特定角色是附加的。Rails UI 变更可能需要 `kieran-rails` 加 `julik-frontend-races`；TypeScript API diff 可能需要 `kieran-typescript` 加 `api-contract` 和 `reliability`。

对于 CE 条件智能体，检查 diff 是否包含匹配 `db/migrate/*.rb`、`db/schema.rb` 或数据回填脚本的文件。

在生成之前宣布团队：

```
Review team:
- correctness (always)
- testing (always)
- maintainability (always)
- project-standards (always)
- agent-native-reviewer (always)
- learnings-researcher (always)
- security -- new endpoint in routes.rb accepts user-provided redirect URL
- kieran-rails -- controller and Turbo flow changed in app/controllers and app/views
- dhh-rails -- diff adds service objects around ordinary Rails CRUD
- data-migrations -- adds migration 20260303_add_index_to_orders
- schema-drift-detector -- migration files present
```

这是进度报告，不是阻塞性确认。

### 阶段 3b：发现项目标准路径

在生成子智能体之前，找到 `project-standards` 角色的所有相关标准文件路径（而非内容）。使用原生文件搜索/glob 工具定位：

1. 使用原生文件搜索工具（例如 Claude Code 中的 Glob）查找仓库中所有 `**/CLAUDE.md` 和 `**/AGENTS.md`。
2. 过滤到其目录至少是一个变更文件祖先的那些。标准文件管辖其下的所有文件（例如 `plugins/compound-engineering/AGENTS.md` 适用于 `plugins/compound-engineering/` 下的所有内容）。

将结果路径列表在审查上下文中通过 `<standards-paths>` 块传递给 `project-standards` 角色（见阶段 4）。角色自行读取文件，仅针对与变更文件类型相关的部分。这使编排器的工作成本低廉（仅路径发现），并避免用审查者可能不完全需要的内容膨胀子智能体提示词。

### 阶段 4：生成子智能体

#### 模型分层

角色子智能体执行聚焦的、有范围的工作，应使用快速的中层模型来降低成本和延迟，而不牺牲审查质量。编排器本身保持在默认（最强）模型上。

对所有角色和 CE 子智能体使用平台的中层模型。在 Claude Code 中，在 Agent 工具调用中传递 `model: "sonnet"`。在其他平台上，使用等效的中层（例如 Codex 中的 `gpt-4o`）。如果平台没有模型覆盖机制或可用模型名称未知，省略模型参数，让智能体继承默认值——在父模型上运行正常的审查总比因无法识别的模型名称导致分派失败要好。

CE 始终启用智能体（agent-native-reviewer、learnings-researcher）和 CE 条件智能体（schema-drift-detector、deployment-verification-agent）也使用中层模型，因为它们执行有范围的聚焦工作。

编排器（此 skill）保持在默认模型上，因为它处理意图发现、审查者选择、查找合并/去重和合成——这些任务受益于更强的推理能力。

#### 运行 ID

在分派任何智能体之前生成唯一的运行标识符。此 ID 将所有智能体产物文件和审查后的运行产物限定到同一目录。

```bash
RUN_ID=$(date +%Y%m%d-%H%M%S)-$(head -c4 /dev/urandom | od -An -tx1 | tr -d ' ')
mkdir -p ".context/compound-engineering/ce-review/$RUN_ID"
```

将 `{run_id}` 传递给每个角色子智能体，以便它们可以将完整分析写入 `.context/compound-engineering/ce-review/{run_id}/{reviewer_name}.json`。

**仅报告模式：** 跳过 run-id 生成和目录创建。不要将 `{run_id}` 传递给智能体。智能体仅返回紧凑 JSON，不进行文件写入，与仅报告的无写入约定一致。

#### 生成

分派子智能体时省略 `mode` 参数，以便应用用户配置的权限设置。不要传递 `mode: "auto"`。

使用下方包含的子智能体模板将每个选中的角色审查者作为并行子智能体生成。每个角色子智能体接收：

1. 其角色文件内容（身份、失效模式、校准、抑制条件）
2. 下方包含的 diff-scope 引用中的共享 diff-scope 规则
3. 下方包含的发现项 schema 中的 JSON 输出约定
4. PR 元数据：审查 PR 时的标题、正文和 URL（否则为空字符串）。在 `<pr-context>` 块中传递，以便审查者可以针对声明的意图验证代码
5. 审查上下文：意图摘要、文件列表、diff
6. 用于产物文件路径的运行 ID 和审查者名称
7. **仅对于 `project-standards`：** 阶段 3b 的标准文件路径列表，包装在附加到审查上下文的 `<standards-paths>` 块中

角色子智能体相对于项目是**只读**的：它们审查并返回结构化 JSON。它们不编辑项目文件或提议重构。唯一允许的写入是将完整分析保存到输出约定中指定的 `.context/` 产物路径。

只读在这里意味着**非变更性**，而不是"没有 shell 访问"。审查者子智能体可以在需要时使用非变更性检查命令来收集证据或验证范围，包括面向读取的 `git` / `gh` 用法，如 `git diff`、`git show`、`git blame`、`git log` 和 `gh pr view`。它们不得编辑项目文件、切换分支、提交、推送、创建 PR 或以其他方式变更 checkout 或仓库状态。

每个角色子智能体将完整 JSON（所有 schema 字段）写入 `.context/compound-engineering/ce-review/{run_id}/{reviewer_name}.json`，并仅返回带有合并层字段的紧凑 JSON：

```json
{
  "reviewer": "security",
  "findings": [
    {
      "title": "User-supplied ID in account lookup without ownership check",
      "severity": "P0",
      "file": "orders_controller.rb",
      "line": 42,
      "confidence": 0.92,
      "autofix_class": "gated_auto",
      "owner": "downstream-resolver",
      "requires_verification": true,
      "pre_existing": false,
      "suggested_fix": "Add current_user.owns?(account) guard before lookup"
    }
  ],
  "residual_risks": [...],
  "testing_gaps": [...]
}
```

Detail-tier 字段（`why_it_matters`、`evidence`）仅在产物文件中。`suggested_fix` 在两层中都是可选的——当存在时包含在紧凑返回中，以便编排器有修复上下文用于自动应用决策。如果文件写入失败，紧凑返回仍然提供合并所需的一切。

**CE 始终启用智能体**（agent-native-reviewer、learnings-researcher）与角色智能体并行作为标准 Agent 调用分派。给它们与角色相同的审查上下文包：进入模式、阶段 1 收集的任何 PR 元数据、意图摘要、已知时的审查基准分支名、`BASE:` 标记、文件列表、diff 和 `UNTRACKED:` 范围注释。不要用通用的"review this"提示词调用它们。它们的输出是非结构化的，在阶段 6 中单独合成。

**CE 条件智能体**（schema-drift-detector、deployment-verification-agent）在适用时也作为标准 Agent 调用分派。传递相同的审查上下文包加上适用性原因（例如，哪些迁移文件触发了智能体）。特别对于 schema-drift-detector，显式传递解析的审查基准分支，使其从不假设 `main`。它们的输出是非结构化的，必须像 CE 始终启用智能体一样为阶段 6 合成保留。

### 阶段 5：合并发现项

将多个审查者紧凑 JSON 返回转换为单个去重、置信度门控的发现项集合。紧凑返回包含合并层字段（title、severity、file、line、confidence、autofix_class、owner、requires_verification、pre_existing）加上可选的 suggested_fix。Detail-tier 字段（why_it_matters、evidence）在每个智能体的磁盘产物文件中，此阶段不加载。

1. **验证。** 检查每个紧凑返回的必需顶层和每个发现项字段，以及值约束。丢弃格式错误的返回或发现项。记录丢弃数量。
   - **顶层必需：** reviewer（字符串）、findings（数组）、residual_risks（数组）、testing_gaps（数组）。如果任何缺失或类型错误，丢弃整个返回。
   - **每个发现项必需：** title、severity、file、line、confidence、autofix_class、owner、requires_verification、pre_existing
   - **值约束：**
     - severity: P0 | P1 | P2 | P3
     - autofix_class: safe_auto | gated_auto | manual | advisory
     - owner: review-fixer | downstream-resolver | human | release
     - confidence: numeric, 0.0-1.0
     - line: positive integer
     - pre_existing, requires_verification: boolean
   - 此处不要针对完整 schema 验证——完整 schema（包括 why_it_matters 和 evidence）适用于磁盘上的产物文件，而非紧凑返回。
2. **置信度门控。** 抑制低于 0.60 置信度的发现项。例外：0.50+ 置信度的 P0 发现项通过门控——关键但不确定的问题绝不能被静默丢弃。记录抑制数量。这与角色指令和 schema 的置信度阈值匹配。
3. **去重。** 计算指纹：`normalize(file) + line_bucket(line, +/-3) + normalize(title)`。当指纹匹配时，合并：保留最高严重级别、保留最高置信度、记录哪些审查者标记了它。
4. **跨审查者一致。** 当 2 个或更多独立审查者标记同一问题（相同指纹）时，将合并后的置信度提升 0.10（上限为 1.0）。跨审查者一致是强信号——独立审查者汇聚到同一问题比任何单个审查者的置信度更可靠。在输出的 Reviewer 列中注明一致（例如 "security, correctness"）。
5. **分离预先存在的。** 将 `pre_existing: true` 的发现项提取到单独的列表中。
6. **解决分歧。** 当审查者标记同一代码区域但在 severity、autofix_class 或 owner 上存在分歧时，在 Reviewer 列中注明分歧（例如 "security (P0), correctness (P1) -- kept P0"）。这种透明度帮助用户理解为什么发现项被如此路由。
7. **规范化路由。** 对于每个合并后的发现项，设置最终的 `autofix_class`、`owner` 和 `requires_verification`。如果审查者存在分歧，保留最保守的路由。合成可以将发现项从 `safe_auto` 缩小到 `gated_auto` 或 `manual`，但没有新证据绝不能扩大它。
8. **划分工作。** 构建三个集合：
   - skill 内修复器队列：仅 `safe_auto -> review-fixer`
   - 残余可操作队列：最终所有者是 `downstream-resolver` 的未解决 `gated_auto` 或 `manual` 发现项
   - 仅报告队列：`advisory` 发现项加上任何由 `human` 或 `release` 拥有的项目
9. **排序。** 按 severity（P0 优先）-> confidence（降序）-> 文件路径 -> 行号排序。
10. **收集覆盖数据。** 合并所有审查者的 residual_risks 和 testing_gaps。
11. **保留 CE 智能体产物。** 将 learnings、agent-native、schema-drift 和 deployment-verification 输出与合并后的发现项集合一起保留。不要仅仅因为它不符合角色 JSON schema 就丢弃非结构化智能体输出。

### 阶段 6：合成和展示

使用下方包含的审查输出模板中的**管道分隔 markdown 表格**组装最终报告。表格格式在交互模式下对发现项行是强制性的——不要将发现项渲染为自由文本块或用水平线分隔的散文。其他报告部分（已应用修复、学习记录、覆盖等）使用项目符号列表和模板中所示的 `---` 分隔符。

1. **页眉。** 范围、意图、模式、带有每个条件理由的审查者团队。
2. **发现项。** 渲染为按 severity 分组的管道分隔表格（`### P0 -- Critical`、`### P1 -- High`、`### P2 -- Moderate`、`### P3 -- Low`）。每个发现项行显示 #、文件、问题、审查者、置信度和合成路由。省略空的 severity 级别。永远不要将发现项渲染为自由文本块或编号列表。
3. **需求完整性。** 仅在阶段 2b 找到计划时包含。对于计划中的每个需求（R1、R2 等）和实现单元，报告 diff 中是否出现相应的工作。使用简单的检查清单：met / not addressed / partially addressed。路由取决于 `plan_source`：
   - **`explicit`**（调用者提供或 PR 正文）：将未解决的需求标记为 `autofix_class: manual`、`owner: downstream-resolver` 的 P1 发现项。这些进入残余可操作队列并可成为待办。
   - **`inferred`**（自动发现）：将未解决的需求标记为 `autofix_class: advisory`、`owner: human` 的 P3 发现项。这些仅保留在报告中——没有待办，没有自主跟进。推断的计划匹配是提示，不是约定。
   当没有找到计划时完全省略此部分——不要提及缺少计划。
4. **已应用修复。** 仅当本次调用中运行了修复阶段时包含。
5. **残余可操作工作。** 当未解决的可操作发现项被移交或应该被移交时包含。
6. **预先存在的。** 单独的部分，不计入 verdict。
7. **学习记录与过去解决方案。** 展示 learnings-researcher 结果：如果过去的解决方案相关，将其标记为 "Known Pattern" 并链接到 docs/solutions/ 文件。
8. **智能体原生缺口。** 展示 agent-native-reviewer 结果。如果没有找到缺口，省略此部分。
9. **Schema 漂移检查。** 如果 schema-drift-detector 运行了，总结是否发现漂移。如果存在漂移，列出无关的 schema 对象和所需的清理命令。如果干净，简要说明。
10. **部署说明。** 如果 deployment-verification-agent 运行了，展示关键 Go/No-Go 项目：阻塞性部署前检查、最重要的验证查询、回滚注意事项和监控重点领域。保持检查清单可操作，而不是将其丢入 Coverage。
11. **覆盖。** 抑制数量、残余风险、测试缺口、失败/超时的审查者，以及非交互模式携带的任何意图不确定性。
12. **Verdict。** Ready to merge / Ready with fixes / Not ready。如果适用，给出修复顺序。当 `explicit` 计划有未解决的需求时，verdict 必须反映这一点——代码干净但缺少计划需求的 PR 是 "Not ready"，除非遗漏是故意的。当 `inferred` 计划有未解决的需求时，在 verdict 推理中注明它，但不要单独因此阻塞。

不要包含时间估计。

**格式验证：** 在交付报告之前，验证发现项部分使用管道分隔表格行（`| # | File | Issue | ... |`）而不是自由文本。如果你发现自己将发现项渲染为用水平线或项目符号分隔的散文块，停止并重新格式化为表格。

### 无头输出格式

在 `mode:headless` 中，用结构化文本包络替换交互式管道分隔表格报告。包络遵循与 document-review 无头输出相同的结构模式（完成页眉、元数据块、按 autofix_class 分组的发发现项、尾部部分），同时使用 ce:review 自己的部分标题和每个发现项字段。

```
Code review complete (headless mode).

Scope: <scope-line>
Intent: <intent-summary>
Reviewers: <reviewer-list with conditional justifications>
Verdict: <Ready to merge | Ready with fixes | Not ready>
Artifact: .context/compound-engineering/ce-review/<run-id>/

Applied N safe_auto fixes.

Gated-auto findings (concrete fix, changes behavior/contracts):

[P1][gated_auto -> downstream-resolver][needs-verification] File: <file:line> -- <title> (<reviewer>, confidence <N>)
  Why: <why_it_matters>
  Suggested fix: <suggested_fix or "none">
  Evidence: <evidence[0]>
  Evidence: <evidence[1]>

Manual findings (actionable, needs handoff):

[P1][manual -> downstream-resolver] File: <file:line> -- <title> (<reviewer>, confidence <N>)
  Why: <why_it_matters>
  Evidence: <evidence[0]>

Advisory findings (report-only):

[P2][advisory -> human] File: <file:line> -- <title> (<reviewer>, confidence <N>)
  Why: <why_it_matters>

Pre-existing issues:
[P2][gated_auto -> downstream-resolver] File: <file:line> -- <title> (<reviewer>, confidence <N>)
  Why: <why_it_matters>

Residual risks:
- <risk>

Learnings & Past Solutions:
- <learning>

Agent-Native Gaps:
- <gap description>

Schema Drift Check:
- <drift status>

Deployment Notes:
- <deployment note>

Testing gaps:
- <gap>

Coverage:
- Suppressed: <N> findings below 0.60 confidence (P0 at 0.50+ retained)
- Untracked files excluded: <file1>, <file2>
- Failed reviewers: <reviewer>

Review complete
```

**Detail enrichment（仅无头）：** 无头包络包含 `Why:`、`Evidence:` 和 `Suggested fix:` 行。合并（阶段 5）之后，仅从 `.context/compound-engineering/ce-review/{run_id}/` 中读取通过去重和置信度门控的幸存发现项的每个智能体产物文件。
   - **字段层级：** `Why:` 和 `Evidence:` 是 detail-tier——从每个智能体的产物文件中加载。`Suggested fix:` 是 merge-tier——直接从紧凑返回中使用，无需查找产物。
   - **产物匹配：** 对于每个幸存发现项，在其贡献审查者的产物文件中查找其 detail-tier 字段。在每个贡献审查者的产物内，使用 `file + line_bucket(line, +/-3)`（与阶段 5 去重中使用的相同容差）进行匹配。当多个产物条目落在线桶内时，应用 `normalize(title)` 作为合并发现项标题和每个候选条目标题的决胜条件。
   - **审查者顺序：** 按合并发现项审查者列表中出现的顺序尝试贡献审查者；使用第一个匹配。
   - **无匹配回退：** 如果没有产物文件包含匹配（所有写入都失败，或发现项是在合并期间合成的），省略该发现项的 `Why:` 和 `Evidence:` 行，并在 Coverage 中注明缺口。`Suggested fix:` 行仍然可以从紧凑返回中填充，因为它是 merge-tier。

**格式化规则：**
- `[needs-verification]` 标记仅出现在 `requires_verification: true` 的发现项上。
- `Artifact:` 行给调用者提供完整运行产物的路径，以便机器可读地访问完整发现项 schema。文本包络是主要交接内容；产物用于调试和全保真访问。
- `owner: release` 的发现项出现在 Advisory 部分（它们是操作/发布项目，不是代码修复）。
- `pre_existing: true` 的发现项无论 autofix_class 如何都出现在 Pre-existing 部分。
- Verdict 出现在元数据页眉中（故意从交互式格式中的底部重新排序），以便程序化调用者优先获得 verdict。
- 省略任何项目数为零的部分。
- 如果所有审查者都失败或超时，发出 `Code review degraded (headless mode). Reason: 0 of N reviewers returned results.` 后跟 "Review complete"。
- 以 "Review complete" 作为终端信号结束，以便调用者可以检测完成。

## 质量门

在交付审查之前，验证：

1. **每个发现项都是可操作的。** 重新阅读每个发现项。如果它说 "consider"、"might want to" 或 "could be improved" 而没有具体修复，用具体动作重写它。模糊的发现项浪费工程时间。
2. **没有来自浏览的误报。** 对于每个发现项，验证周围的代码确实被阅读过。检查 "bug" 是否没有在同一函数的其他地方处理，"unused import" 是否没有在类型注解中使用，"missing null check" 是否没有被调用者保护。
3. **严重级别已校准。** 风格挑剔永远不会是 P0。SQL 注入永远不会是 P3。重新检查每个严重级别分配。
4. **行号准确。** 根据文件内容验证每个引用的行号。指向错误行的发现项比没有发现项更糟。
5. **受保护产物得到尊重。** 丢弃任何建议删除或 gitignore `docs/brainstorms/`、`docs/plans/` 或 `docs/solutions/` 中文件的发现项。
6. **发现项不重复 linter 输出。** 不要标记项目 linter/格式化工具会捕获的内容（缺少分号、错误缩进）。专注于语义问题。

## 语言感知条件

当 diff 明显需要时，此 skill 使用栈特定的审查者智能体。让这些智能体保持有主见。它们不是通用语言检查器；它们在始终启用和跨领域角色之上添加了独特的审查视角。

不要仅根据文件扩展名机械地生成它们。触发条件是该栈中有意义的变更行为、架构或 UI 状态。

## 审查之后

### 模式驱动的审查后流程

在展示发现项和 verdict（阶段 6）之后，按模式路由下一步。每个模式中的审查和合成保持不变；只有变更和移交行为改变。

#### 步骤 1：构建操作集合

- **干净审查** 意味着抑制和预先存在分离后零发现项。当审查干净时跳过修复/移交阶段。
- **修复器队列：** 最终路由到 `safe_auto -> review-fixer` 的发现项。
- **残余可操作队列：** 最终所有者是 `downstream-resolver` 的未解决 `gated_auto` 或 `manual` 发现项。
- **仅报告队列：** `advisory` 发现项和任何由 `human` 或 `release` 拥有的输出。
- **永远不要将仅建议输出转换为修复工作或待办。** 部署说明、残余风险和 release 拥有的项目保留在报告中。

#### 步骤 2：按模式选择策略

**交互模式**

- 自动应用 `safe_auto -> review-fixer` 发现项，无需询问。这些按定义是安全的。
- 仅当安全修复后仍有 `gated_auto` 或 `manual` 发现项时，**使用平台的阻塞式提问工具**（Claude Code 中的 `AskUserQuestion`、Codex 中的 `request_user_input`、Gemini 中的 `ask_user`）询问策略问题。不要用开放式对话问题替代。根据实际剩余内容调整选项：

  **当存在 `gated_auto` 发现项时**（有或没有 `manual`）：
  ```
  Safe fixes have been applied. What should I do with the remaining findings?
  1. Review and approve specific gated fixes (Recommended)
  2. Leave as residual work
  3. Report only -- no further action
  ```

  **当仅剩余 `manual` 发现项时**（没有 `gated_auto`）：
  ```
  Safe fixes have been applied. The remaining findings need manual resolution. What should I do?
  1. Leave as residual work (Recommended)
  2. Report only -- no further action
  ```

  如果没有可用的阻塞式提问工具，以文本形式展示适用的编号选项，并在继续之前等待用户选择。
- 如果安全修复后没有剩余的 `gated_auto` 或 `manual` 发现项，完全跳过策略问题——报告修复了什么并继续下一步。
- 只有在用户明确批准具体项目后，才将 `gated_auto` 发现项包含在修复器队列中。不要仅根据严重级别扩大队列。

**自动修复模式**

- 不问问题。
- 仅应用 `safe_auto -> review-fixer` 队列。
- 留下 `gated_auto`、`manual`、`human` 和 `release` 项目未解决。
- 仅为最终所有者是 `downstream-resolver` 的未解决可操作发现项准备残余工作。

**仅报告模式**

- 不问问题。
- 不要构建修复器队列。
- 不要创建残余待办或 `.context` 产物。
- 阶段 6 后停止。所有内容保留在报告中。

**无头模式**

- 不问问题。
- 仅单遍应用 `safe_auto -> review-fixer` 队列。不要进入有限重新审查循环（步骤 3）。生成一个修复子智能体，应用修复，然后直接进入步骤 4。
- 留下 `gated_auto`、`manual`、`human` 和 `release` 项目未解决——它们出现在结构化文本输出中。
- 输出无头输出包络（见阶段 6）而不是交互式报告。
- 写入运行产物（步骤 4）但不创建待办文件。
- 结构化文本输出和 "Review complete" 信号后停止。不提交/推送/PR。

#### 步骤 3：用一个修复器进行有限轮次修复

- 为当前修复器队列在当前 checkout 中恰好生成一个修复子智能体。该修复器在一致的树中一次性应用所有批准的变更并运行相关的针对性测试。
- 不要对同一 checkout 分发多个修复器。并行修复器需要隔离的 worktree/分支和刻意的合并回。
- 修复落地后仅重新审查变更范围。
- 用 `max_rounds: 2` 限定循环。如果第二轮后仍有问题，停止并将它们作为残余工作或未解决的报告移交。
- 如果任何已应用发现项有 `requires_verification: true`，在针对性验证运行之前，该轮次不算完整。
- 不要在同一 checkout 上与浏览器测试并发启动变更性审查轮次。未来想要两者的编排器必须要么在并行阶段运行 `mode:report-only`，要么将变更性审查隔离在自己的 checkout/worktree 中。

#### 步骤 4：发出产物和下游移交

- 在交互、自动修复和无头模式下，在 `.context/compound-engineering/ce-review/<run-id>/` 下写入每次运行的产物，包含：
  - 合成发现项（阶段 5 的合并输出）
  - 已应用修复
  - 残余可操作工作
  - 仅建议输出
  每个智能体的完整详情 JSON 文件（`{reviewer_name}.json`）已从阶段 4 分派时存在于此目录中。
- 在自动修复模式下，仅为最终所有者是 `downstream-resolver` 的未解决可操作发现项创建持久待办文件。加载 `todo-create` skill 获取规范目录路径、命名约定、YAML frontmatter 结构和模板。每个待办应将发现项的 severity 映射到待办优先级（`P0`/`P1` -> `p1`、`P2` -> `p2`、`P3` -> `p3`）并设置 `status: ready`，因为这些发现项已经过合成分类。
- 不要为 `advisory` 发现项、`owner: human`、`owner: release` 或受保护产物清理建议创建待办。
- 如果仅剩余建议输出，不创建待办。
- 交互模式可能会在外部化残余可操作工作后提供，但完成审查并不要求这样做。

#### 步骤 5：最终下一步

**仅交互模式：** 修复-审查循环完成后（干净 verdict 或用户选择停止），根据进入模式提供下一步。在已知时重用阶段 1 解析的审查基准/默认分支；不要只硬编码 `main`/`master`。

- **PR 模式（通过 PR 号/URL 进入）：**
  - **Push fixes** -- push commits to the existing PR branch
  - **Exit** -- done for now
- **分支模式（没有 PR 的功能分支，且不是解析的审查基准/默认分支）：**
  - **Create a PR (Recommended)** -- push and open a pull request
  - **Continue without PR** -- stay on the branch
  - **Exit** -- done for now
- **在解析的审查基准/默认分支上：**
  - **Continue** -- proceed with next steps
  - **Exit** -- done for now

如果选择 "Create a PR"：首先用 `git push --set-upstream origin HEAD` 发布分支，然后使用从分支变更派生的标题和摘要运行 `gh pr create`。
如果选择 "Push fixes"：用 `git push` 推送分支以更新现有 PR。

**自动修复、仅报告和无头模式：** 在报告、产物发出和残余工作移交后停止。不要提交、推送或创建 PR。

## 回退

如果平台不支持并行子智能体，顺序运行审查者。其他所有内容（阶段、输出格式、合并管道）保持不变。

---

## 包含的引用

### 角色目录

@./references/persona-catalog.md

### 子智能体模板

@./references/subagent-template.md

### Diff 范围规则

@./references/diff-scope.md

### 发现项 Schema

@./references/findings-schema.json

### 审查输出模板

@./references/review-output-template.md
