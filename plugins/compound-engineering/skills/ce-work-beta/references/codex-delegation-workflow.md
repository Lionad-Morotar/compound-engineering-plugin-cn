# Codex 委托工作流

当 `delegation_active` 为 true 时，代码实现将委托给 Codex CLI (`codex exec`) 而不是直接实现。负责编排的 Claude Code 智能体保留对计划、审查、git 操作和编排的控制权。

## 委托决策

如果 `work_delegate_decision` 为 `ask`，先展示建议并等待用户选择后再继续。

**建议 Codex 委托时：**

> "Codex 委托已激活。[N] 个实现单元 —— 将一次性批量委托。"
> 1. 委托给 Codex *(推荐)*
> 2. 改为使用 Claude Code 执行

**建议 Codex 委托、分多批次时：**

> "Codex 委托已激活。[N] 个实现单元 —— 将分为 [X] 批次委托。"
> 1. 委托给 Codex *(推荐)*
> 2. 改为使用 Claude Code 执行

**建议 Claude Code（所有单元都是微不足道的）：**

> "Codex 委托已激活，但这些改动很小，委托的成本高于让 Claude Code 直接完成。"
> 1. 使用 Claude Code 执行 *(推荐)*
> 2. 仍然委托给 Codex

如果用户选择了委托选项，继续执行下方的“委托前检查”。如果用户选择了 Claude Code 选项，将 `delegation_active` 设为 false 并返回父 skill 的标准执行流程。

如果 `work_delegate_decision` 为 `auto`（默认值），用一行说明执行计划并继续，无需等待："Codex 委托已激活。将 [N] 个单元分 [X] 批次委托。" 如果所有单元都是微不足道的，将 `delegation_active` 设为 false 并继续："Codex 委托已激活。所有单元都是微不足道的 —— 使用 Claude Code 执行。"

## 委托前检查

**在第一批委托前运行一次**这些检查。如果任何检查失败，回退到标准模式完成计划的剩余执行。后续批次无需重新运行。

**0. 平台门控**

仅在编排智能体运行于 Claude Code 中时支持 Codex 委托。如果当前会话是 Codex、Gemini CLI、OpenCode 或其他平台，将 `delegation_active` 设为 false 并以标准模式继续。

**1. 环境守护**

检查当前智能体是否已运行在 Codex sandbox 内部：

```bash
if [ -n "$CODEX_SANDBOX" ] || [ -n "$CODEX_SESSION_ID" ]; then
  echo "inside_sandbox=true"
else
  echo "inside_sandbox=false"
fi
```

如果 `inside_sandbox` 为 true，委托将会递归或失败。

- 若 `delegation_source` 为 `argument`：输出 "Already inside Codex sandbox -- using standard mode." 并将 `delegation_active` 设为 false。
- 若 `delegation_source` 为 `config` 或 `default`：静默地将 `delegation_active` 设为 false。

**2. 可用性检查**

**Codex 可用性（预解析）：**
!`command -v codex >/dev/null 2>&1 && echo "CODEX_AVAILABLE" || echo "CODEX_NOT_FOUND"`

如果上面一行显示 `CODEX_AVAILABLE`，继续下一项检查。
如果显示 `CODEX_NOT_FOUND`，Codex CLI 未安装。输出 "Codex CLI not found (install via `npm install -g @openai/codex` or `brew install codex`) -- using standard mode." 并将 `delegation_active` 设为 false。
如果显示未解析的命令字符串，使用 shell 工具运行 `command -v codex`。如果命令打印出路径，继续。如果失败或无输出，输出相同消息并将 `delegation_active` 设为 false。

**3. 同意流程**

如果 `consent_granted` 不为 true（来自配置 `work_delegate_consent`）：

使用平台的阻塞式提问工具（Claude Code 中的 AskUserQuestion）展示一次性同意警告。同意警告需说明：
- 委托会将实现单元作为结构化提示词发送给 `codex exec`
- **yolo 模式** (`--yolo`)：包括网络访问在内的完整系统访问。运行测试或安装依赖的验证步骤需要此模式。**推荐。**
- **full-auto 模式** (`--full-auto`)：可写入工作区的 sandbox，无网络访问。

展示 sandbox 模式选择：(1) yolo（推荐），(2) full-auto。

接受时：
- 解析仓库根目录：`git rev-parse --show-toplevel`。将 `work_delegate_consent: true` 和 `work_delegate_sandbox: <chosen-mode>` 写入 `<repo-root>/.compound-engineering/config.local.yaml`
- 写入方式：(1) 如果文件或目录不存在，创建 `<repo-root>/.compound-engineering/` 并写入 YAML 文件；(2) 如果文件已存在，合并新键并保留现有键
- 更新已解析状态中的 `consent_granted` 和 `sandbox_mode`

拒绝时：
- 询问是否为此项目完全禁用委托
- 如果是：使用上述相同的仓库根目录，将 `work_delegate: false` 写入 `<repo-root>/.compound-engineering/config.local.yaml`。写入方式：(1) 如果文件或目录不存在，创建 `<repo-root>/.compound-engineering/` 并写入 YAML 文件；(2) 如果文件已存在，合并新键并保留现有键。将 `delegation_active` 设为 false，以标准模式继续
- 如果否：仅将本次调用的 `delegation_active` 设为 false，以标准模式继续

**无头同意：** 如果在无头或非交互式上下文中运行，仅当配置文件中已存在 `work_delegate_consent: true` 时才继续委托。如果未记录同意，静默地将 `delegation_active` 设为 false。

## 分批

一次性委托所有单元。如果计划超过 5 个单元，按计划自身的阶段边界或每组约 5 个进行拆分 —— 绝不要拆分共享文件的单元。如果每个单元都是微不足道的，则完全跳过委托。

## 提示词模板

在委托执行开始时，生成一个简短的唯一运行 ID（例如从时间戳或随机源取 8 位十六进制字符）。本次调用的所有临时文件放在 `.context/compound-engineering/codex-delegation/<run-id>/` 下。如果目录不存在则创建它。

每批委托前，将提示词文件写入 `.context/compound-engineering/codex-delegation/<run-id>/prompt-batch-<batch-num>.md`。

使用以下 XML 标签段落，根据批次的实现单元构建提示词：

```xml
<task>
[单单元批次：来自实现单元的目标。
多单元批次：列出每个单元及其目标，说明具体的
工作、仓库上下文和每个单元的预期最终状态。]
</task>

<files>
[批次中所有单元的合并文件列表 —— 需要创建、修改或读取的文件。]
</files>

<patterns>
[来自所有单元"Patterns to follow"字段的文件路径。如果没有模式：
"No explicit patterns referenced -- follow existing conventions in the
modified files."]
</patterns>

<approach>
[单单元批次：来自单元的方法。
多单元批次：列出每个单元的方法，注明依赖关系
和建议的执行顺序。]
</approach>

<constraints>
- 不要运行 git commit、git push 或创建 PR —— 编排智能体负责所有 git 操作
- 将所有修改限制在仓库根目录内的文件
- 将更改严格限定在所述任务范围内 —— 避免无关的重构、重命名或清理
- 在停止前完整解决任务 —— 不要停在第一个看似合理的答案处
- 如果在执行过程中发现需要修改仓库根目录外的文件，请在仓库内完成力所能及的部分，并通过 result schema 的 issues 字段报告无法完成的内容
</constraints>

<testing>
在编写测试之前，检查计划的测试场景是否覆盖了每个单元适用的所有
类别。在编写测试前补充缺失的部分：
- 主路径：每个单元目标的核心输入/输出配对
- 边界情况：边界值、空/nil 输入、类型不匹配
- 错误/失败路径：无效输入、权限拒绝、下游故障
- 集成：仅靠 mock 无法证明的跨层场景

编写测试时应命名具体输入和预期结果。如果更改的
代码涉及回调、中间件或事件处理器，请验证
交互链是否端到端正常工作。
</testing>

<verify>
实现完成后，使用单个命令一次性运行所有测试文件（而不是
逐个文件运行）。跨文件污染（例如 mock 的全局变量在不同测试文件之间泄漏）只有在同一进程中运行测试时才会暴露。如果测试
失败，修复问题并重新运行直到通过。在验证通过之前不要报告状态为
"completed"。这是你的责任 ——
编排器不会独立重新运行验证。

[项目中的测试和 lint 命令。使用所有单元验证命令的并集作为单个组合调用。]
</verify>

<output_contract>
通过 --output-schema 机制报告结果。填写每个字段：
- status: 仅当所有更改已完成且验证通过时为 "completed"，
  不完整时为 "partial"，无实质性进展时为 "failed"
- files_modified: 你更改的文件路径数组
- issues: 描述发现的任何问题、缺口或超出范围
  工作的字符串数组
- summary: 所做工作的一段描述
- verification_summary: 你运行了什么来验证（命令和结果）。
  示例："Ran `bun test` -- 14 tests passed, 0 failed."
  如果无法进行验证，说明原因。
</output_contract>
```

## 结果 Schema

在委托执行开始时，将结果 schema 写入 `.context/compound-engineering/codex-delegation/<run-id>/result-schema.json`：

```json
{
  "type": "object",
  "properties": {
    "status": { "enum": ["completed", "partial", "failed"] },
    "files_modified": { "type": "array", "items": { "type": "string" } },
    "issues": { "type": "array", "items": { "type": "string" } },
    "summary": { "type": "string" },
    "verification_summary": { "type": "string" }
  },
  "required": ["status", "files_modified", "issues", "summary", "verification_summary"],
  "additionalProperties": false
}
```

每批结果通过 `-o` 标志写入 `.context/compound-engineering/codex-delegation/<run-id>/result-batch-<batch-num>.json`。计划失败时，文件保留在原处以供调试。

如果成功退出代码后结果 JSON 缺失或格式错误，归类为任务失败。

## 执行循环

在第一批之前将 `consecutive_failures` 计数器初始化为 0。

**干净基线预检：** 在第一批之前，验证已跟踪文件没有未提交的更改：

```bash
git diff --quiet HEAD
```

这有意忽略未跟踪文件。只有已暂存或未暂存的已跟踪文件修改才会使回滚不安全。但是，如果未跟踪文件存在于批次的计划文件列表路径中，回滚（`git clean -fd -- <paths>`）将删除它们。如果检测到此类重叠，警告用户并建议在继续之前提交或暂存这些文件。

如果已跟踪文件有脏数据，停止并展示选项：(1) 提交当前更改，(2) 显式暂存（`git stash push -m "pre-delegation"`），(3) 以标准模式继续（将 `delegation_active` 设为 false）。不要自动暂存用户更改。

**委托调用：** 对于每一批，将以下步骤作为**独立的 Bash 工具调用**执行（不要合并为一个）：

**步骤 A — 启动（后台，独立的 Bash 调用）：**

写入提示词文件，然后发起一个设置了 `run_in_background: true` 工具参数的 Bash 工具调用。此调用立即返回，没有超时上限。

```bash
# 替换为从 skill 状态解析出的 sandbox_mode 值（yolo 或 full-auto）
SANDBOX_MODE="<sandbox_mode>"

# 解析 sandbox 标志
if [ "$SANDBOX_MODE" = "full-auto" ]; then
  SANDBOX_FLAG="--full-auto"
else
  SANDBOX_FLAG="--dangerously-bypass-approvals-and-sandbox"
fi

codex exec \
  -m "<delegate_model>" \
  -c 'model_reasoning_effort="<delegate_effort>"' \
  $SANDBOX_FLAG \
  --output-schema .context/compound-engineering/codex-delegation/<run-id>/result-schema.json \
  -o .context/compound-engineering/codex-delegation/<run-id>/result-batch-<batch-num>.json \
  - < .context/compound-engineering/codex-delegation/<run-id>/prompt-batch-<batch-num>.md
```

关键：`run_in_background: true` 必须设置为 **Bash 工具参数**，而不是 shell 的 `&` 后缀。工具参数才是移除超时上限的方式。在前台 Bash 调用中使用 shell `&` 仍会命中 2 分钟的默认超时。

`-c` 标志的引号至关重要：在整个 key=value 外使用单引号，在内部的 TOML 字符串值外使用双引号。示例：`-c 'model_reasoning_effort="high"'`。

不要即兴添加 CLI 标志或修改此调用模板。

**步骤 B — 轮询（前台，独立的 Bash 调用）：**

启动调用返回后，发起一个**新的、独立的**前台 Bash 工具调用来轮询结果文件。这可以保持智能体的回合处于活动状态，防止用户干扰工作树。

```bash
RESULT_FILE=".context/compound-engineering/codex-delegation/<run-id>/result-batch-<batch-num>.json"
for i in $(seq 1 6); do
  test -s "$RESULT_FILE" && echo "DONE" && exit 0
  sleep 10
done
echo "Waiting for Codex..."
```

如果输出是 "Waiting for Codex..."，再次以另一个独立的 Bash 调用发出相同的轮询命令。重复直到输出为 "DONE"，然后读取结果文件并继续分类。

**轮询终止条件：** 满足以下任一条件时停止轮询：

- **结果文件出现**（输出为 "DONE"）—— 正常继续结果分类。
- **后台进程以非零代码退出** —— 归类为 CLI 失败（第 1 行）。回滚并回退到标准模式。
- **后台进程以零代码退出但结果文件缺失** —— 归类为任务失败（第 2 行：exit 0，结果 JSON 缺失）。回滚并递增 `consecutive_failures`。
- **5 轮轮询**过去（约 5 分钟），结果文件未出现且未收到后台进程通知 —— 视为挂起进程。归类为 CLI 失败（第 1 行）。回滚并回退到标准模式。

**结果分类：** Codex 负责在报告之前内部运行验证并修复失败 —— 编排器不会独立重新运行验证。

| # | 信号 | 分类 | 操作 |
|---|--------|---------------|--------|
| 1 | 退出代码 != 0 | CLI 失败 | 回滚到 HEAD。所有剩余工作回退到标准模式。 |
| 2 | 退出代码 0，结果 JSON 缺失或格式错误 | 任务失败 | 回滚到 HEAD。递增 `consecutive_failures`。 |
| 3 | 退出代码 0，`status: "failed"` | 任务失败 | 回滚到 HEAD。递增 `consecutive_failures`。 |
| 4 | 退出代码 0，`status: "partial"` | 部分成功 | 保留 diff。在本地完成剩余工作、验证并提交。递增 `consecutive_failures`。 |
| 5 | 退出代码 0，`status: "completed"` | 成功 | 提交更改。将 `consecutive_failures` 重置为 0。 |

**结果交接 —— 向用户展示：** 在读取结果 JSON 之后、提交或回滚之前，显示摘要以便用户了解发生了什么。格式：

> **Codex batch <batch-num> — <classification>**
> <summary from result JSON>
>
> **Files:** <comma-separated list from files_modified>
> **Verification:** <verification_summary from result JSON>
> **Issues:** <issues list, or "None">

在失败或部分结果时，包含分类原因（例如 "status: failed"、"result JSON missing"），以便用户理解编排器为什么要回滚或在本地完成。

保持简洁 —— 目标是透明，而不是大段文字。每批一个简短块。

**回滚流程：**

```bash
git checkout -- .
git clean -fd -- <paths from the batch's combined Files list>
```

不要使用没有路径参数的裸 `git clean -fd`。

**成功时提交：**

```bash
git add $(git diff --name-only HEAD; git ls-files --others --exclude-standard)
git commit -m "feat(<scope>): <batch summary>"
```

**批次之间**（计划拆分为多批次时）：报告已完成的内容、测试结果和下一步。除非用户干预，否则继续 —— checkpoint 的存在是为了让用户*可以*引导，而不是*必须*引导。

**断路器：** 连续 3 次失败后，将 `delegation_active` 设为 false 并输出："Codex delegation disabled after 3 consecutive failures -- completing remaining units in standard mode."

**临时文件清理：** 最后一批完成后：

```bash
rm -rf .context/compound-engineering/codex-delegation/<run-id>/
```

## 混合模型归因

当部分单元由 Codex 执行，其他在本地执行时：
- 如果所有单元都使用了委托：归因于 Codex 模型
- 如果所有单元都使用了标准模式：归因于当前智能体的模型
- 如果混合使用：在 PR 描述中注明哪些单元被委托，并同时归功于两个模型
