---
date: 2026-03-31
topic: codex-delegation
---

# 为 ce:work 实现 Codex 委托模式

## 问题框架

从 Claude Code（或其他非 Codex 智能体）运行 ce:work 的用户可能希望将实际代码编写工作委托给 Codex。动机有二：(1) Codex 在某些任务上可能产出更优质的代码；(2) 将消耗大量 token 的实现工作委托给 Codex，可节省用户当前模型的 token。

PR #364 曾尝试通过独立的 `ce-work-beta` skill 并以基于文本的委托指令来实现。智能体每次运行都会即兴发挥 CLI 语法，导致结果不稳定 —— 这一点在 PR 作者自己的测试中也得到了确认。根本原因：用文本描述 Codex CLI 调用会让智能体每次做出不同猜测。

ce-work-beta 确实有一个结构化的 7 步外部委托模式（环境守卫、可用性检查、提示词文件写入、熔断器），但 CLI 调用步骤本身是基于文本的，导致了非确定性。本特性保留了有用的结构元素（守卫、熔断器模式），同时将文本调用替换为具体的 bash 模板。

> **实现备注（2026-03-31）：** 最终推广被重定向到 `ce:work-beta`，以便在 beta 期间保持稳定的 `ce:work` 不变。`ce:work-beta` 必须手动调用；`ce:plan` 和工作流交接继续使用稳定的 `ce:work`，直到晋升。

## 委托流程

```
/ce:work delegate:codex ~/plan.md
         │
         ▼
┌──────────────────────────┐
│ 解析参数                  │
│ - 提取委托标志            │
│ - 要求计划文件            │
│ - 检查 local.md 默认值    │
│ - 解析链：                │
│   标志 > local.md > 关闭  │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐     ┌───────────────────────┐
│ 环境守卫                  │────>│ 如果是显式请求则通知，  │
│ $CODEX_SANDBOX 已设置？   │ 是  │ 使用标准模式            │
│ $CODEX_SESSION_ID 已设置？│     └───────────────────────┘
└────────┬─────────────────┘
         │ 否
         ▼
┌──────────────────────────┐     ┌───────────────────────┐
│ 可用性检查                │────>│ 回退到                  │
│ command -v codex          │ 否  │ 标准模式 + 通知         │
└────────┬─────────────────┘     └───────────────────────┘
         │ 是
         ▼
┌──────────────────────────┐     ┌───────────────────────┐
│ 同意 + 模式选择           │────>│ 询问：是否禁用          │
│ work_delegate_consent 已设置？│ 否  │ 委托？                  │
│ 显示警告 + 沙盒模式选择   │     │ 设置 local.md           │
│ (yolo/full-auto)。推荐 yolo。│     └───────────────────────┘
│ (无头模式：要求预先设置)  │
└────────┬─────────────────┘
         │ 已接受
         ▼
┌──────────────────────────┐
│ 逐单元执行循环            │
│ (串行，非并行)            │
│ 对计划中的每个实现单元：  │
│                           │
│ 1. 检查单元资格           │
│    (仓库外？过于琐碎？)   │
│    -> 如果不符合则本地执行│
│ 2. 命名 stash 快照        │
│ 3. 将提示词 + 模式写入    │
│    .context/compound-     │
│    engineering/codex-     │
│    delegation/            │
│ 4. 带标志的 codex exec    │
│ 5. 分类结果：             │
│    CLI 失败 | 任务失败 |  │
│    验证失败 | 成功        │
│ 6. 通过：提交，丢弃 stash │
│    清理临时文件           │
│    失败：回滚，            │
│          计数器递增       │
│ 7. 如果连续 3 次失败：    │
│    回退到标准模式         │
└──────────────────────────┘
```

## 需求

**激活与配置**

- R1. Codex 委托是 ce:work 内部的一个可选模式，而非独立的 skill。ce-work-beta 被取代：其委托逻辑被本特性替换；其非委托特性（例如前端设计指导）如果有价值，应作为单独问题移植到 ce:work。ce-work-beta 的处置（删除 vs. 保留但去除委托）是规划决策，不是产品决策。
- R2. 委托通过解析链触发：(1) 每次调用的参数优先，(2) `.claude/compound-engineering.local.md` 中的 `work_delegate` 设置为回退，(3) 硬编码默认值为 `false`（关闭）。
- R3. 规范的激活参数是 `delegate:codex`。skill 也识别模糊变体：`codex mode`、`codex`、`delegate codex` 以及类似的意图表达。智能体意图识别负责模糊匹配 —— 无需穷举枚举。
- R4. 规范的停用参数是 `delegate:local`。也识别模糊变体如 `no codex`、`local mode`、`standard mode`。
- R5. 委托仅适用于结构化计划执行。没有计划文件的临时提示词始终使用标准模式，无论委托设置如何。当委托模式对某个计划处于激活状态时，默认将每个实现单元委托给 Codex。智能体可以在以下情况以标准模式本地执行单元：(a) 单元明确要求修改仓库根目录之外的文件，或 (b) 单元过于琐碎（单文件配置变更、简单替换），委托开销超过工作本身。智能体在执行每个单元前会说明使用的模式。

**环境安全**

- R6. 当在 Codex 沙盒内部运行时（通过环境变量 `$CODEX_SANDBOX` 或 `$CODEX_SESSION_ID` 检测），委托被禁用，ce:work 以标准模式继续。如果用户显式请求了委托（通过参数），则发出简短通知："已在 Codex 沙盒内部 —— 使用标准模式。" 如果委托仅通过 local.md 默认值启用，则静默继续。
- R7. 所有委托逻辑都存在于 skill 本身。转换器不会为了跨平台兼容性而修改 skill 行为 —— 环境守卫在运行时处理平台检测。

**可用性与回退**

- R8. 委托前检查 `command -v codex`。如果 Codex CLI 不在 PATH 中，则回退到标准模式并发出简短通知："未找到 Codex CLI —— 使用标准模式。"
- R9. 目前不检查最低版本。如果未来的 CLI 变更破坏了委托，调用会大声失败，修复只需更新一行 bash。

**同意与模式选择**

- R10. 首次在项目中激活委托时，显示一次性同意流程，内容包括：(1) 解释委托的作用及安全影响，(2) 呈现沙盒模式选择并给出建议，(3) 记录用户的决定。沙盒模式包括：
  - **yolo**（推荐）：映射到 `--yolo` (`--dangerously-bypass-approvals-and-sandbox`)。包括网络在内的完全系统访问。验证步骤（运行测试、安装依赖）需要此模式。解释为何推荐此模式。
  - **full-auto**：映射到 `--full-auto`。允许写入工作区，无网络访问。需要网络的测试/安装将失败。适用于没有验证依赖的纯代码编写任务。
- R11. 用户接受后，在 `.claude/compound-engineering.local.md` 中存储 `work_delegate_consent: true` 和 `work_delegate_sandbox: yolo`（或 `full-auto`）。同一项目不再显示同意流程。
- R12. 用户拒绝后，询问是否完全禁用 codex 委托。如果是，在 local.md 中设置 `work_delegate: false` 并以标准模式继续。
- R13. 在无头模式下，只有当 local.md 中 `work_delegate_consent` 已经为 `true` 时，委托才会继续。如果未设置或为 `false`，则静默回退到标准模式。无头运行从不提示同意，也绝不会在没有事先交互式同意的情况下静默升级到无沙盒模式。

**执行机制**

- R14. 委托使用具体的 bash 命令，而非文本指令。确切的调用模板：

  ```bash
  # 从设置中读取沙盒模式（默认：yolo）
  if [ "$CODEX_SANDBOX_MODE" = "full-auto" ]; then
    SANDBOX_FLAG="--full-auto"
  else
    SANDBOX_FLAG="--yolo"
  fi

  codex exec \
    $SANDBOX_FLAG \
    --output-schema .context/compound-engineering/codex-delegation/result-schema.json \
    -o .context/compound-engineering/codex-delegation/result-<unit-id>.json \
    - < .context/compound-engineering/codex-delegation/prompt-<unit-id>.md
  ```

  智能体逐字执行此命令 —— 不即兴发挥 CLI 语法。

- R15. 沙盒姿态默认为 `yolo` (`--yolo`，是 `--dangerously-bypass-approvals-and-sandbox` 的简写)，但用户可以在同意流程中选择 `full-auto`（R10）。选择结果存储在 local.md 的 `work_delegate_sandbox` 中。推荐 `yolo` 是因为 `--full-auto` 会阻止网络访问，而验证步骤（运行测试、安装依赖）需要网络。如果选择了 `full-auto` 并导致反复验证失败，熔断器（R18）会处理回退。

- R16. 当委托模式激活时，所有单元都串行执行 —— 包括委托和本地执行的单元。git stash 是一个全局栈；在同一工作树上混用并行和串行执行会导致 stash 纠缠。这意味着委托模式与 swarm 模式（智能体团队）互斥。在每个委托单元之前，循环假设工作树是干净的（由 ce:work 的第 1 阶段设置强制，以及每个成功单元后的强制提交保证）。通过命名 stash 快照工作树：`git stash push --include-untracked -m "ce-codex-<unit-id>"`。失败时回滚：`git checkout -- . && git clean -fd && git stash drop "$(git stash list | grep 'ce-codex-<unit-id>' | head -1 | cut -d: -f1)"`。成功后提交变更，然后丢弃命名 stash。

- R17. 结构化提示词模板写入文件 `.context/compound-engineering/codex-delegation/prompt-<unit-id>.md`，而非通过 stdin 管道传输，以避免大型 CURRENT PATTERNS 部分超出 ARG_MAX 限制。模板包括：TASK（实现单元的目标）、FILES TO MODIFY（文件列表）、CURRENT PATTERNS（相关代码上下文）、APPROACH（来自实现单元）、CONSTRAINTS（不执行 git commit、限制修改在仓库根目录内的文件、范围变更、行数限制、强制结果报告）和 VERIFY（测试/lint 命令）。提示词文件在每个成功单元后清理。

- R18. 连续失败计数器跟踪委托失败。连续 3 次失败后，skill 会通知并回退到标准模式处理剩余单元。

- R19. 失败分类采用多信号方法。`codex exec` 即使在任务失败时也返回退出码 0 —— 退出码仅反映 CLI 基础设施，而非任务成功。

  | 类别 | 信号 | 操作 |
  |---|---|---|
  | **CLI 失败** | 退出码 != 0 | 硬失败 —— 回退到标准模式 |
  | **结果缺失** | 退出码 0，结果 JSON 缺失或格式错误 | 计为任务失败 |
  | **任务失败** | 退出码 0，结果模式 `status: "failed"` | 计入熔断器，回滚 |
  | **任务部分完成** | 退出码 0，结果模式 `status: "partial"` | 保留变更，向主智能体报告缺口 |
  | **验证失败** | 退出码 0，`status: "completed"`，VERIFY 失败 | 计入熔断器，回滚 |
  | **成功** | 退出码 0，`status: "completed"`，VERIFY 通过 | 提交，丢弃 stash，继续 |

- R20. 结果模式文件与提示词文件并排写入。Codex 通过 `--output-schema` 被指示产出符合该模式的结构化 JSON。`-o` 标志将结果写入 `result-<unit-id>.json`。模式：

  ```json
  {
    "type": "object",
    "properties": {
      "status": { "enum": ["completed", "partial", "failed"] },
      "files_modified": { "type": "array", "items": { "type": "string" } },
      "issues": { "type": "array", "items": { "type": "string" } },
      "summary": { "type": "string" }
    },
    "required": ["status", "files_modified", "issues", "summary"],
    "additionalProperties": false
  }
  ```

  提示词 CONSTRAINTS 部分包含强制结果报告指令，告诉 Codex 必须如实填写模式：`status: "completed"` 仅当所有变更都已完成，`"partial"` 如果不完整，`"failed"` 如果没有实质性进展。已知限制：`--output-schema` 仅适用于 `gpt-5` 系列模型，不适用于 `gpt-5-codex` 或 `codex-` 前缀模型（Codex CLI bug #4181）。如果结果 JSON 缺失或格式错误，分类为任务失败。

- R21. 提示词约束告诉 Codex 将所有修改限制在仓库根目录内的文件。如果 Codex 在执行过程中发现需要修改仓库外的文件，它应尽可能完成仓库内的变更，并通过结果模式的 `issues` 字段报告无法完成的内容。主智能体随后以标准模式处理仓库外的工作。仓库外的变更无法通过 git stash 检测或回滚 —— 这是通过提示词约束和逐单元预筛选（R5）来 mitigate 的已接受风险。

**compound-engineering.local.md 中的设置**

- R22. `.claude/compound-engineering.local.md` 中的新增 YAML frontmatter 键：
  - `work_delegate`: `codex`/`false`（默认：`false`）—— 启用时的委托目标
  - `work_delegate_consent`: `true`/`false` —— 用户是否已完成一次性同意流程
  - `work_delegate_sandbox`: `yolo`/`full-auto`（默认：`yolo`）—— codex exec 的沙盒姿态

## 成功标准

- Codex 成功实现来自 ce:plan 输出的各种任务类型的实现单元（新功能、bug 修复、重构）
- CLI 调用是确定性的 —— 跨运行不会由智能体即兴发挥 shell 语法
- 委托仅在显式请求（参数或 local.md）、且存在计划文件、且不在 Codex 内部运行时才激活
- 委托失败通过命名 git stash 干净回滚，不会损坏已跟踪的仓库文件
- 结果模式为成功/失败分类提供可靠信号
- 从未启用委托的用户在 ce:work 行为上体验零变化

## 范围边界

- **不是独立的 skill。** ce-work-beta 被取代。这直接修改 ce:work。
- **无应用服务器集成。** 我们使用裸 `codex exec`，而不是 codex-companion.mjs 应用服务器或 codex 插件的救援 skill。委托模式是发送提示词 -> 等待 -> 检查结果，这正是 `codex exec` 提供的。
- **无临时委托。** 委托仅适用于带计划文件的结构化计划执行。没有计划的裸提示词始终使用标准模式。
- **无最低版本限制。** 如果实际发生破坏性 CLI 变更，以后再添加。
- **无定期重新同意。** 每个项目一次性接受。如果需要，以后可以添加基于版本或日历的重新同意。
- **无转换器变更。** skill 通过环境变量检查在内部处理平台检测。
- **无仓库外检测。** git stash 无法保护仓库外的文件。防御手段是提示词约束 + 逐单元预筛选，而非执行后验证。
- **v1 无超时。** `codex exec` 和最成熟的 codex 集成（osc-work）都没有实现超时。如果用户报告进程挂起，以后再添加。

## 关键决策

- **修改 ce:work，而非独立 skill**：避免 skill 激增。用户留在现有工作流中。ce-work-beta 的委托部分被取代；其结构模式（守卫、熔断器）被移植。
- **`delegate:codex` 命名空间，而非 `mode:codex`**：现有的 `mode:` 标记描述交互风格（无头、自动修复）。委托描述执行目标。分开命名空间避免语义过载。
- **裸 `codex exec` 优于应用服务器**：应用服务器提供结构化输出和线程管理，但需要脆弱地探测另一个插件的版本化安装目录。`codex exec` 是一行 bash，在子智能体中表现一致，且完全符合即发即等委托的需求。
- **用户选择沙盒模式（默认 yolo，可选 full-auto）**：推荐 yolo 是因为 `--full-auto` 会阻止测试/lint 命令所需的网络访问。但偏好沙盒执行的用户可以选择 `full-auto`，接受验证可能失败。熔断器处理反复失败。
- **一次性同意含模式选择**：同意关乎知情意识，而非持续合规。沙盒模式选择是同意流程的一部分，并持久化在 local.md 中。
- **逐单元委托资格，而非全有或全无**：默认委托所有单元，但智能体会预筛选需要仓库外访问或过于琐碎的单元。这避免了在无法成功的非沙盒环境中委托工作，并减少琐碎变更的开销。
- **提示词文件优于 stdin**：将提示词写入 `.context/compound-engineering/codex-delegation/` 可避免 ARG_MAX 限制，在失败时提供调试产物，并遵循仓库的临时空间约定。
- **完成并报告优于出错并回滚**：当 Codex 在执行过程中发现需要仓库外访问时，它完成仓库内变更并报告无法完成的内容。保留有用工作，而非浪费它。
- **仅计划委托**：临时提示词使用标准模式。委托需要结构化计划分解来构建有效提示词并提供有意义的实现单元。
- **委托激活时所有单元串行执行**：git stash 是全局栈。混用并行和串行执行会导致 stash 纠缠。当委托模式开启时，所有单元（包括本地执行的单元）都串行运行。这使委托模式与 swarm 模式（智能体团队）互斥 —— 这是以并行性换取使用 Codex 能力的刻意权衡。
- **`--output-schema` 用于结果分类**：`codex exec` 即使在任务失败时也返回退出码 0。结构化结果模式结合 VERIFY 命令提供可靠的成功/失败信号。提示词强制诚实报告加上与 VERIFY 的交叉验证，可捕捉模型误报。
- **v1 无超时**：`codex exec` 没有内置超时，最成熟的集成（osc-work）也没有实现。如果用户报告进程挂起，以后再添加。

## 依赖 / 假设

- Codex CLI `exec` 子命令及其 `--yolo`、`--full-auto`、`--output-schema`、`-o` 和 `-m` 标志保持稳定
- `--output-schema` 适用于 `gpt-5` 系列模型。已知 bug #4181 使其在 `gpt-5-codex` / `codex-` 前缀模型上失效 —— 委托应使用 `gpt-5` 系列模型（例如 `o4-mini`、`gpt-5.4`）
- 在 Codex 内部运行时，`$CODEX_SANDBOX` 和 `$CODEX_SESSION_ID` 环境变量会继续被设置
- `.claude/compound-engineering.local.md` 的 YAML frontmatter 读写基础设施必须作为本工作的一部分构建 —— 目前没有现有 skill 读取或写入这些键。这是先决条件，不是假设。

## 待解决问题

### 推迟到规划阶段

- [影响 R17][需要调研] 最大化 Codex 代码质量的最佳提示词模板结构是什么？printing-press skill 提供了一个模板；codex 插件的提示词 skill（`gpt-5-4-prompting`）可能提供关于如何为 Codex/GPT 模型专门构建提示词的见解。
- [影响 R14][技术] 在 ce:work 的第 2 阶段任务执行循环中，委托分支应精确插入何处？需要阅读当前的任务工作者分派逻辑，以确定最干净的插入点。
- [影响 R18][技术] 熔断器（连续 3 次失败）应按单元重置还是跨整个计划执行持久化？按单元更宽容；按计划更保守。
- [影响 R22][技术] 智能体如何在运行时解析 `.claude/compound-engineering.local.md` 的 YAML frontmatter？是否存在现有工具，还是必须让 skill 指示智能体通过 bash 直接解析？
- [影响 R20][需要测试] `--output-schema` 对 Codex 最终响应的约束有多可靠？需要用代表性实现提示词进行测试，以验证结果分类方法。测试期间使用 `--ephemeral` 标志避免会话文件杂乱（生产调用不使用 `--ephemeral` —— 会话持久性对调试很有价值）。
- [影响 R20][技术] 当 `--output-schema` 失败时（模型家族错误、输出格式错误）的回退行为：定义结果 JSON 缺失时的精确分类逻辑。

## 下一步

-> `/ce:plan` 进行结构化实施规划
