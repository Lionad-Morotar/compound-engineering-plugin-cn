---
title: "feat: 为 ce:work 添加 Codex 委托模式"
type: feat
status: completed
date: 2026-03-31
origin: docs/brainstorms/2026-03-31-codex-delegation-requirements.md
---

# feat: 为 ce:work 添加 Codex 委托模式

## 概述

为 ce:work 添加一个可选的 Codex 委托模式，使用具体的 bash 模板将代码编写工作委托给 Codex CLI（`codex exec`）。激活时若存在计划文件，每个实现单元都会以结构化提示词和结果模式发送给 Codex，然后进行分类、验证并提交或回滚。这替代了 ce-work-beta 中基于散文的委托（PR #364），后者导致了非确定性的 CLI 调用。

> **实现备注（2026-03-31）：** 最终发布被重定向到 `ce:work-beta`，以便稳定的 `ce:work` 在 beta 期间保持不变。`ce:work-beta` 必须手动调用；`ce:plan` 和其他工作流交接在升级前仍指向稳定的 `ce:work`。

## 问题框架

在 Claude Code（或其他非 Codex 智能体）中运行 ce:work 的用户希望将 token 密集的实现工作委托给 Codex——要么是为了获得更好的代码质量，要么是为了节省 token。PR #364 的方法失败了，因为智能体每次运行都会即兴创作 CLI 语法。ce-work-beta 有一个结构化的 7 步外部委托模式，包含有用的模式（环境防护、断路器），但 CLI 调用步骤本身是基于散文的。本计划移植这些结构模式，并将散文调用替换为具体的、经过测试的 bash 模板。（参见 origin：docs/brainstorms/2026-03-31-codex-delegation-requirements.md）

## 需求追溯

- R1. ce:work 中的可选模式，不是独立的 skill；ce-work-beta 被取代
- R2. 解析链：参数 > local.md > 硬默认值（关闭）
- R3-R4. `delegate:codex` / `delegate:local` 规范令牌，带边界命令式模糊匹配
- R5. 仅计划委托；每单元资格预筛选（仓库外检查、排除琐碎工作）
- R6-R7. 环境防护（Codex 沙盒检测）；skill 级别逻辑，无转换器变更
- R8-R9. 可用性检查；无版本门控
- R10-R13. 在交互式 ce:work 执行期间进行一次性同意，并选择沙盒模式
- R14. 具体的 bash 调用模板（通过实时 CLI 测试验证）
- R15. 用户选择的沙盒：`--yolo`（默认）或 `--full-auto`
- R16. 所有单元串行执行；委托与 swarm 模式互斥；委托执行需要干净的工作树，失败单元回滚到 `HEAD`
- R17. 提示词模板写入 `.context/compound-engineering/codex-delegation/`；XML 标记部分
- R18. 断路器：连续 3 次失败 -> 回退到标准模式
- R19. 多信号失败分类（CLI 失败 / 结果缺失 / 任务失败 / 部分 / 验证失败 / 成功）
- R20. `--output-schema` 用于结构化结果 JSON；已知的 gpt-5-codex 模型 bug
- R21. 通过提示词约束限制在仓库根目录；发现仓库外时完成并报告
- R22. `.claude/compound-engineering.local.md` 中的设置：`work_delegate`、`work_delegate_consent`、`work_delegate_sandbox`

## 范围边界

- 无应用服务器集成（仅裸 `codex exec`）
- 无临时委托（需要计划文件）
- 无最低版本门控
- 无定期重新同意
- 无转换器变更
- v1 无超时
- 无仓库外检测（仅提示词约束 + 预筛选）
- 委托模式下不自动保留预先存在的脏状态
- 委托与 swarm 模式（智能体团队）互斥

## 上下文与研究

### 相关代码与模式

- `plugins/compound-engineering/skills/ce-work/SKILL.md` —— 目标文件；第 1 阶段第 4 步（执行策略，第 126-144 行）和第 2 阶段第 1 步（任务循环，约第 159 行）是插入点
- `plugins/compound-engineering/skills/ce-work-beta/SKILL.md` —— 外部委托模式（第 413-474 行）提供了正在移植的结构模式（防护、断路器、提示词文件写入）
- `plugins/compound-engineering/skills/ce-review/SKILL.md`（第 19-33 行）—— 带有令牌表、解释前剥离、冲突检测的规范参数解析模式
- `plugins/compound-engineering/skills/ce-plan/SKILL.md`（第 167-176、352-356、495 行）—— 当前 `Execution target: external-delegate` 执行备注信号，作为取代工作的一部分需要移除
- `~/.claude/plugins/marketplaces/cli-printing-press/skills/printing-press/SKILL.md` —— 通过 `codex exec --yolo -` 验证过的 codex 委托，带 3 失败断路器
- `~/.claude/plugins/marketplaces/openai-codex/plugins/codex/skills/gpt-5-4-prompting/` —— Codex 提示词最佳实践：XML 标记块、`<completeness_contract>`、`<verification_loop>`、`<action_safety>`

### 机构经验

- **Git 工作流 skill 需要显式状态机**（`docs/solutions/skill-design/git-workflow-skills-need-explicit-state-machines-2026-03-27.md`）：在每个 git 转换时重新读取状态；使用 `git status` 而非 `git diff HEAD` 检查干净性；将非零退出建模为状态转换
- **向子智能体传递路径，而非内容**（`docs/solutions/skill-design/pass-paths-not-content-to-subagents-2026-03-26.md`）：编排器发现路径；子智能体读取内容；指令措辞影响工具调用次数
- **Beta 升级必须原子更新调用方**（`docs/solutions/skill-design/beta-promotion-orchestration-contract.md`）：添加新调用语义时，在同一 PR 中更新所有调用方
- **Compound-refresh 模式检测**（`docs/solutions/skill-design/compound-refresh-skill-improvements.md`）：模式必须通过参数显式选择加入，不能从环境自动检测

## 关键技术决策

- **插入点：** 第 1 阶段第 4 步（执行策略选择）的委托路由门控；第 2 阶段第 1 行约第 159 行（"遵循现有约定实现"）的每单元委托分支。这使委托成为现有执行流中的任务级修饰符，而非单独的阶段。
- **参数解析模式：** 遵循 ce:review 的规范模式——令牌表、解释前剥离、优雅回退。引入 `delegate:` 作为与 `mode:` 分开的新命名空间。不要作为此功能的一部分为 ce:work 添加非交互模式；skill 保持交互性。更新 `argument-hint` frontmatter。
- **模糊匹配边界：** 仅对命令式执行意图短语支持模糊激活，例如 "use codex"、"delegate to codex" 或 "codex mode"。单独提到 "codex" 或关于 Codex 本身的提示词不得激活委托。
- **提示词模板格式：** 遵循 codex `gpt-5-4-prompting` 指导的 XML 标记块——`<task>`、`<files>`、`<patterns>`、`<approach>`、`<constraints>`、`<verify>`、`<output_contract>`。这比 printing-press 的扁平格式更结构化，并与 Codex/GPT-5.4 模型解析指令的方式一致。
- **设置解析：** 不存在工具。skill 包含内联指令让智能体读取 `.claude/compound-engineering.local.md`，提取 `---` 分隔符之间的 YAML，并解释键。对于写入，使用显式处理的读取-修改-写入：(1) 如果文件不存在，用 YAML frontmatter 包装器创建它；(2) 如果文件存在且 frontmatter 有效，合并新键同时保留现有键；(3) 如果文件存在但没有 frontmatter 或 frontmatter 损坏，在前面添加一个有效的 frontmatter 块，并将现有正文内容保留在关闭的 `---` 下方。跨平台路径重写由转换器处理（`.claude/` -> `.codex/` -> `.opencode/`）。
- **断路器在成功时重置，在单元间持续：** 一次成功的委托将计数器重置为 0。连续失败在一次计划执行中的单元间累积。如果委托持续失败，很可能是环境问题（codex 认证、模型问题），而非单元特定问题。
- **委托优先于 swarm：** 当委托激活时，强制执行串行执行并抑制 swarm 模式。即使当 slfg 或用户显式请求 swarm 模式时也适用。委托是更高优先级的执行约束，因为它需要串行执行。Swarm 模式未来可能会重新评估，但委托支持现在更重要。
- **委托执行安全模型：** 不要自动暂存用户预先存在的更改。委托执行仅从当前 checkout 或当前 worktree 中的干净工作树开始。如果树是脏的，停止并告诉用户提交、显式暂存，或继续标准模式。这使回滚到 `HEAD` 安全，并避免将用户数据隐藏在自动化拥有的暂存条目中。
- **部分结果策略：** 将 `status: "partial"` 视为交接，而非完成的单元。保留 diff，立即切换到该同一单元的本地完成，验证并提交后再继续，并将其计入断路器。如果本地完成失败，将该单元回滚到 `HEAD`。
- **ce-work-beta 处理：** 将前端设计指导（第 266-272 行）移植到 ce:work 作为单独的第 2 阶段添加。完全取代外部委托模式部分，并在同一 PR 中从 ce:plan / ce-work-beta 移除旧的 `Execution target: external-delegate` 执行备注合约。暂时保持 ce-work-beta 其他部分完整——删除是单独的清理任务。

## 开放问题

### 规划中已解决

- **最优提示词模板结构（R17）：** 按照 codex `gpt-5-4-prompting` 指导的 XML 标记块。部分：`<task>`、`<files>`、`<patterns>`、`<approach>`、`<constraints>`（包含仓库根目录限制和强制结果报告）、`<verify>`、`<output_contract>`。
- **ce:work 第 2 阶段中的插入点（R14）：** 第 1 阶段第 4 步用于路由/策略门控；第 2 阶段第 1 行约第 159 行用于每单元委托分支。
- **断路器重置语义（R18）：** 每次计划内，成功时重置为 0。理由：重复失败很可能是环境问题，而非单元特定问题。
- **如何解析 local.md YAML（R22）：** 内联 skill 指令——智能体读取文件，提取 `---` 分隔符之间的 YAML，解释键。不存在通用工具；构建通用工具超出范围。
- **当 --output-schema 失败时的回退（R20）：** 如果结果 JSON 缺失或格式错误，按 R19 分类为任务失败。智能体继续处理下一个单元或触发断路器。

### 推迟到实现阶段

- **精确提示词措辞：** XML 标记模板结构已定义；每个部分内的精确散文将在实现期间根据代表性计划单元的测试进行细化。
- **同意流程 UX 文案：** 同意警告内容（R10）——关于 `--yolo` 该说什么、如何呈现沙盒选择——最好在实现期间通过真实交互测试来细化。
- **前端设计指导移植质量：** beta 的前端设计指导部分是否能干净地移植到 ce:work 的结构，还是需要调整。

## 高层技术设计

> *这说明了预期方法，是供审查的方向性指导，而非实现规范。实现智能体应将其视为上下文，而非需要复现的代码。*

委托模式为 ce:work 的 SKILL.md 添加了三个部分：

```
┌─────────────────────────────────────────────────────────────┐
│ SKILL.md 结构（添加项用 + 标记）                            │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│ + ## 参数解析                                               │
│   解析 delegate:codex / delegate:local 令牌                 │
│   读取 local.md 获取 work_delegate 回退                     │
│   解析委托状态：开/关 + 沙盒模式                            │
│                                                             │
│   ## 第 0 阶段：输入分类（现有）                            │
│                                                             │
│   ## 第 1 阶段：快速启动（现有）                            │
│   + 第 4 步修改：如果委托开启 + 计划存在，                  │
│     强制串行执行，阻止 swarm 模式                           │
│                                                             │
│   ## 第 2 阶段：执行（现有）                                │
│   + 第 1 步修改：如果该单元委托开启，                       │
│     分支到 Codex 委托部分而非                               │
│     "遵循现有约定实现"                                      │
│                                                             │
│ + ## Codex 委托模式                                         │
│   + 委托前检查（环境防护、可用性、                          │
│     同意）                                                  │
│   + 提示词模板构建器（XML 标记）                            │
│   + 结果模式定义                                            │
│   + 执行循环（exec -> 分类 ->                               │
│     本地完成/提交/回滚到 HEAD）                             │
│   + 断路器逻辑                                              │
│                                                             │
│   ## 第 3 阶段：质量检查（现有，不变）                      │
│   ## 第 4 阶段：发布（现有，不变）                          │
│   ## Swarm 模式（现有，+ 互斥注释）                         │
│                                                             │
│ + ## 前端设计指导（从 ce-work-beta 移植）                   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## 实现单元

```mermaid
graph TB
    U1[单元 1：参数解析<br/>+ 设置读取] --> U2[单元 2：委托前门控]
    U2 --> U3[单元 3：执行策略门控]
    U3 --> U4[单元 4：委托产物]
    U4 --> U5[单元 5：核心委托循环]
    U5 --> U6[单元 6：ce-work-beta 同步]
```

---

- [x] **单元 1：参数解析和设置读取**

**目标：** 向 ce:work 添加 `delegate:codex` / `delegate:local` 令牌解析，以及读取 local.md 设置的解析链。

**需求：** R2、R3、R4、R22

**依赖：** 无

**文件：**
- 修改：`plugins/compound-engineering/skills/ce-work/SKILL.md`
- 测试：`tests/pipeline-review-contract.test.ts`
- 测试：使用 `delegate:codex`、`delegate:local` 和模糊变体进行手动调用测试

**方法：**
- 在 `## Phase 0: Input Triage` 标题之前（开场叙述之后）立即添加一个 `## Argument Parsing` 部分，遵循 ce:review 的规范模式（令牌表、解释前剥离）。交叉引用高层技术设计图以确定放置位置。
- 令牌表：`delegate:codex`（激活）、`delegate:local`（停用），加上委托激活短语的边界模糊识别。不要在这里添加 `mode:headless`；ce:work 保持交互式工作流。
- 令牌提取后，读取 `.claude/compound-engineering.local.md` 中的 `work_delegate`、`work_delegate_consent`、`work_delegate_sandbox` 键
- 实现解析链：参数标志 > local.md `work_delegate` > 硬默认值 `false`
- 将解析后的委托状态（开/关）和沙盒模式存储在 skill 级别的变量中供下游消费
- 更新 `argument-hint` frontmatter 以包含 `delegate:codex` 以提高可发现性
- 遵循经验：模式必须通过参数显式选择加入，不能自动检测（compound-refresh 模式）

**遵循的模式：**
- `plugins/compound-engineering/skills/ce-review/SKILL.md` 第 19-33 行——令牌表、解释前剥离、冲突检测
- `plugins/compound-engineering/skills/ce-compound-refresh/SKILL.md` 第 13 行——简单令牌剥离
- YAML frontmatter 解析：智能体读取文件，提取 `---` 分隔符之间的内容，解释键

**测试场景：**
- 正常路径：参数中的 `delegate:codex` 开启委托并默认使用 yolo 沙盒
- 正常路径：参数中的 `delegate:local` 关闭委托，即使 local.md 中有 `work_delegate: codex`
- 正常路径：没有委托令牌但 local.md 中有 `work_delegate: codex` 时激活委托
- 正常路径：没有委托令牌且没有 local.md 设置时默认关闭委托
- 边界情况：`delegate:codex` 与计划文件路径组合——两者都正确解析，计划路径保留
- 边界情况：模糊变体 "use codex for this work" 被识别为委托激活
- 边界情况：裸提示词 "fix codex converter bugs" 不激活委托
- 边界情况：缺失或空的 local.md 文件——优雅地回退到硬默认值
- 边界情况：local.md 中 frontmatter 格式错误的 YAML——视为设置缺失，而非致命错误

**验证：**
- 委托状态正确解析参数 + local.md + 默认值的所有组合
- 计划文件路径不会被令牌剥离破坏
- Argument-hint frontmatter 包含 delegate:codex
- 合约测试覆盖新的令牌/措辞预期

---

- [x] **单元 2：委托前门控（环境防护 + 可用性 + 同意）**

**目标：** 添加在委托进行之前运行的检查——环境检测、CLI 可用性和一次性同意及沙盒模式选择。

**需求：** R6、R7、R8、R10、R11、R12、R13

**依赖：** 单元 1（委托状态必须已解析）

**文件：**
- 修改：`plugins/compound-engineering/skills/ce-work/SKILL.md`
- 测试：`tests/pipeline-review-contract.test.ts`
- 测试：在 Codex 沙盒与普通环境中进行手动调用测试

**方法：**
- 在新的 Codex 委托模式部分内添加一个 `### Pre-Delegation Checks` 子部分
- **环境防护：** 检查 `$CODEX_SANDBOX` 和 `$CODEX_SESSION_ID`。如果已设置，禁用委托。仅当用户通过参数显式请求委托时发出通知；当委托仅通过 local.md 默认值启用时静默继续。
- **可用性检查：** `command -v codex`。如果未找到，回退到标准模式并通知。
- **同意流程：** 如果 local.md 中 `work_delegate_consent` 不是 `true`：
  - 显示一次性警告解释 `--yolo`，呈现沙盒模式选择（推荐 yolo，可选 full-auto），记录决定到 local.md
- **同意拒绝路径：** 询问是否完全禁用委托；如果是，在 local.md 中设置 `work_delegate: false`
- 遵循经验：在每个转换时重新读取 git/文件状态而不是缓存（状态机模式）

**遵循的模式：**
- ce-work-beta 外部委托模式第 436-445 行——环境防护结构
- 平台无关的工具引用："使用平台的阻塞式问题工具（Claude Code 中为 AskUserQuestion，Codex 中为 request_user_input）"

**测试场景：**
- 正常路径：在 Codex 外部，CLI 可用，已授予同意——继续委托
- 正常路径：首次同意流程——显示警告，用户接受 yolo，设置写入 local.md
- 正常路径：首次同意——用户选择 full-auto，设置正确存储
- 错误路径：在 Codex 沙盒内使用显式 `delegate:codex` 参数——发出通知，回退到标准模式
- 错误路径：在 Codex 沙盒内仅有 local.md 默认值——静默回退，无通知
- 错误路径：`codex` CLI 不在 PATH 上——发出通知，回退到标准模式
- 错误路径：用户拒绝同意——询问是否禁用，如果是则设置 `work_delegate: false`
- 边界情况：首次调用时通过 local.md 默认值启用委托（无 delegate:codex 参数）——正常显示同意流程，因为 R10 在"首次委托激活时"触发，无论激活来源如何

**验证：**
- 环境防护正确检测 Codex 沙盒并回退
- 缺失的 codex CLI 产生通知并优雅回退
- 同意状态通过 local.md 在调用间持久化
- 同意流程仅在 ce:work 现有的交互式执行模型中提示

---

- [x] **单元 3：执行策略门控和 Swarm 排除**

**目标：** 修改第 1 阶段第 4 步，在委托激活时强制串行执行并阻止 swarm 模式选择。

**需求：** R5、R16

**依赖：** 单元 1（委托状态）

**文件：**
- 修改：`plugins/compound-engineering/skills/ce-work/SKILL.md`
- 测试：`tests/pipeline-review-contract.test.ts`
- 测试：委托 + swarm 模式请求的手动测试

**方法：**
- 在第 1 阶段第 4 步（"选择执行策略"）中，添加一个路由门控：如果委托激活 AND 存在计划文件，将策略覆盖为串行执行
- 添加明确注释说明委托模式和 swarm 模式（智能体团队）互斥
- **委托优先于 swarm 模式。** 当委托激活时（通过单元 1 的解析链解析），强制执行串行执行并抑制 swarm 模式——即使用户或调用方（例如 slfg）请求 swarm 模式。委托需要串行执行，这在机制上与 swarm 不兼容。如果 swarm 模式本会激活但委托已开启，发出通知："委托模式激活——强制执行串行执行，swarm 模式不可用。"此门控在执行策略级别（第 1 阶段第 4 步）运行，在参数解析完成后。
- 在 Swarm Mode 部分添加关于互斥约束的简短注释
- 强制执行仅计划委托：如果委托激活但未提供计划文件（裸提示词），回退到标准模式并附带简短注释

**遵循的模式：**
- 现有第 1 阶段第 4 步执行策略决策树
- Beta 升级经验：添加新调用语义时，原子更新所有调用方

**测试场景：**
- 正常路径：委托激活且存在计划文件——强制执行串行执行
- 正常路径：委托关闭——现有的执行策略选择不变
- 边界情况：委托激活但裸提示词（无计划）——回退到标准模式
- 边界情况：slfg 请求 swarm 模式但 local.md 中有 `work_delegate: codex`——委托获胜，强制执行串行执行，抑制 swarm 模式并发出通知
- 边界情况：用户显式传递 `delegate:codex` AND 请求 swarm 模式——委托获胜，抑制 swarm 并发出通知

**验证：**
- 委托激活且存在计划时强制执行串行执行
- 委托激活时抑制 swarm 模式并发出通知
- 裸提示词始终使用标准模式，无论委托设置如何
- 启用委托的 slfg 调用导致串行执行，而非 swarm 模式

---

- [x] **单元 4：委托产物（提示词模板 + 结果模式）**

**目标：** 定义提示词模板构建器和结果模式，在每次委托调用前写入 `.context/compound-engineering/codex-delegation/`。

**需求：** R17、R20、R21

**依赖：** 单元 2（同意 + 沙盒模式已解析）

**文件：**
- 修改：`plugins/compound-engineering/skills/ce-work/SKILL.md`
- 测试：手动检查生成的提示词文件和模式

**方法：**
- 在 Codex 委托模式部分内添加一个 `### Prompt Template` 子部分
- 定义遵循 `gpt-5-4-prompting` 最佳实践的 XML 标记提示词结构：
  - `<task>` —— 实现单元的目标
  - `<files>` —— 实现单元的文件列表
  - `<patterns>` —— 相关代码上下文（CURRENT PATTERNS）
  - `<approach>` —— 实现单元的方法
  - `<constraints>` —— 不提交 git、限制在仓库根目录、有范围变更、行数限制、强制结果报告
  - `<verify>` —— 项目的测试/lint 命令
  - `<output_contract>` —— 结果报告指令（status/files_modified/issues/summary）
- 按 R20 将结果模式 JSON 定义为静态文件，写入 `.context/compound-engineering/codex-delegation/result-schema.json`
- 将 `.context/compound-engineering/codex-delegation/` 目录创建作为设置合约的一部分
- 提示词文件：`prompt-<unit-id>.md` —— 每个成功单元后清理
- 结果文件：`result-<unit-id>.json` —— 每个成功单元后清理
- 遵循经验：向子智能体传递路径而非内容——提示词模板包含 CURRENT PATTERNS 的文件路径，让 codex 读取它们

**遵循的模式：**
- `gpt-5-4-prompting` skill —— XML 标记块、`<completeness_contract>`、`<action_safety>`
- Printing-press skill —— TASK/FILES TO MODIFY/CURRENT CODE/EXPECTED CHANGE/CONVENTIONS/CONSTRAINTS/VERIFY 结构
- AGENTS.md 临时空间约定：`.context/compound-engineering/<workflow-or-skill-name>/`

**测试场景：**
- 正常路径：从计划实现单元生成的提示词文件包含所有已填充的 XML 部分
- 正常路径：结果模式文件创建为与 R20 模式定义匹配的合法 JSON
- 边界情况：没有 VERIFY 命令的实现单元——`<verify>` 部分包含回退指令（"运行任何可用的测试套件或 lint"）
- 边界情况：没有 CURRENT PATTERNS 的实现单元——`<patterns>` 部分注明缺失而非为空
- 集成：提示词文件可由 `codex exec - < prompt-file.md` 读取——在 brainstorm CLI 测试期间验证

**验证：**
- 生成的提示词文件包含所有必需的 XML 部分
- 结果模式针对 R20 中的 JSON 模式定义进行验证
- 临时目录创建在 `.context/compound-engineering/codex-delegation/`
- 成功委托后清理文件

---

- [x] **单元 5：核心委托执行循环**

**目标：** 实现每单元委托执行：干净基线飞行前检查、codex exec 调用、结果分类、提交或回滚到 `HEAD`、以及断路器。

**需求：** R14、R15、R16、R18、R19

**依赖：** 单元 3（强制执行串行执行）、单元 4（提示词模板 + 模式可用）

**文件：**
- 修改：`plugins/compound-engineering/skills/ce-work/SKILL.md`
- 测试：`tests/pipeline-review-contract.test.ts`
- 测试：使用真实计划文件进行端到端委托手动测试

**方法：**
- 在 Codex 委托模式内添加 `### Execution Loop` 子部分
- **干净基线飞行前检查：** 在第一个委托单元之前，要求当前 checkout/worktree 中的工作树干净（`git status --short` 为空）。如果是脏的，停止并指示用户提交、显式暂存，或继续标准模式。不要自动暂存用户更改。
- **每单元资格检查（R5）：** 委托前，智能体评估单元是否符合 R5 资格：(a) 不需要在仓库根目录外修改，(b) 不是微不足道的小变更（单文件配置变更、委托开销超过工作的简单替换）。如果不符合资格，在标准模式下本地执行，并在执行前说明原因。
- **Codex exec 调用：** R14 的逐字 bash 模板：
  ```
  codex exec $SANDBOX_FLAG --output-schema <schema-path> -o <result-path> - < <prompt-path>
  ```
- **结果分类（R19）：** 多信号方法：
  1. 退出码 != 0 → CLI 失败 → 将当前单元回滚到 `HEAD`，然后所有剩余单元硬回退到标准模式
  2. 退出码 0，结果 JSON 缺失/格式错误 → 任务失败 → 将当前单元回滚到 `HEAD` + 断路器
  3. `status: "failed"` → 任务失败 → 将当前单元回滚到 `HEAD` + 断路器
  4. `status: "partial"` → 保留 diff，立即切换到该同一单元的标准模式完成，验证 + 提交后再继续，计为一次委托失败用于断路器目的
  5. `status: "completed"` + VERIFY 失败 → 验证失败 → 将当前单元回滚到 `HEAD` + 断路器
  6. `status: "completed"` + VERIFY 通过 → 成功 → 提交
- **回滚：** `git checkout -- . && git clean -fd` 回滚到 `HEAD`。这仅被允许是因为委托模式从干净基线开始，且从不自动暂存用户拥有的本地更改。
- **成功时提交：** 每次成功单元后强制提交（为下一个单元强制执行干净工作树）
- **断路器（R18）：** 计数器在一次计划执行中的单元间持续。成功时重置为 0。连续 3 次失败后，回退到所有剩余单元的标准模式并发出通知。
- **部分成功处理：** `partial` 是当前单元的本地交接，不是继续处理脏树的许可。主智能体必须在本地完成同一单元，验证它，并在分派下一个单元之前提交。如果本地完成失败，将该单元回滚到 `HEAD`。

**遵循的模式：**
- ce-work-beta 外部委托模式 7 步工作流（第 447-465 行）
- Printing-press skill codex 调用 + 断路器模式
- Git 状态机经验：在每个转换时重新读取状态；将非零退出建模为预期状态转换

**测试场景：**
- 正常路径：单元委托，codex 成功，结果模式说 "completed"，VERIFY 通过——变更提交
- 正常路径：委托在已隔离的干净 worktree 中运行——无需额外 worktree
- 正常路径：多个单元串行委托——每个单元在前一个提交后以干净工作树开始
- 正常路径：断路器在一次失败后成功时重置
- 错误路径：第一个委托单元前工作树脏——停止并询问用户清理/暂存/提交或继续标准模式
- 错误路径：codex exec 返回退出码 != 0——分类为 CLI 失败，回滚到 `HEAD`，所有剩余单元使用标准模式
- 错误路径：成功退出码后结果 JSON 缺失——分类为任务失败，回滚到 `HEAD`，断路器计数增加
- 错误路径：结果模式报告 "failed"——回滚到 `HEAD`，断路器计数增加
- 错误路径：结果模式报告 "completed" 但 VERIFY 失败——回滚到 `HEAD`，断路器计数增加
- 错误路径：连续 3 次失败——断路器触发，剩余单元回退到标准模式并发出通知
- 边界情况：结果模式报告 "partial"——保留 diff，同一单元在本地完成，验证并提交后再处理下一个单元
- 边界情况：单元预筛选为不符合资格（仓库外）——在本地执行，不委托
- 边界情况：单元预筛选为微不足道的小变更——在本地执行，不委托
- 集成：合约测试断言委托模式干净基线和取代措辞保持同步

**验证：**
- 委托产生确定性的 CLI 调用（无智能体即兴创作）
- 失败的委托干净地回滚到 `HEAD`，不触碰预先存在的用户更改
- 断路器在连续 3 次失败后激活
- 部分成功在当前单元本地完成并提交之前不会推进到下一个单元
- 每次成功委托后都在下一个单元之前提交

---

- [x] **单元 6：ce-work-beta 同步（移植非委托功能 + 取代）**

**目标：** 将 ce-work-beta 的前端设计指导移植到 ce:work，将旧的委托部分标记为已取代，并移除过时的 `external-delegate` 执行备注合约。

**需求：** R1

**依赖：** 单元 5（委托已在 ce:work 中完全实现）

**文件：**
- 修改：`plugins/compound-engineering/skills/ce-work/SKILL.md`
- 修改：`plugins/compound-engineering/skills/ce-work-beta/SKILL.md`
- 修改：`plugins/compound-engineering/skills/ce-plan/SKILL.md`
- 测试：`tests/pipeline-review-contract.test.ts`
- 测试：验证 ce:work 中的前端设计指导正确触发

**方法：**
- **移植前端设计指导**（ce-work-beta 第 266-272 行）到 ce:work 第 2 阶段作为一个新的编号步骤："对于没有 Figma 设计的 UI 任务，在实现前加载 `frontend-design` skill"
- **取代 ce-work-beta 委托：** 在 ce-work-beta 的外部委托模式部分顶部添加注释，说明它已被 ce:work 的 Codex 委托模式取代。不要删除该部分——将其保留为先前方法的文档。
- **移除过时的执行备注合约：** 从 ce:plan 中删除 `Execution target: external-delegate` 指导和示例，并移除 ce-work-beta 中消费该标签的激活路径。此后，委托仅由 ce:work 的解析链控制。
- **混合模型归属：** 将 PR 归属指导（ce-work-beta 第 467-473 行）移植到 ce:work 的 Codex 委托模式部分——当某些任务委托而某些在本地时，PR 应同时归功于两个模型。
- **调用方更新检查：** 移除后验证没有其他 skill 仍然引用 `Execution target: external-delegate`。按照 beta 升级经验，原子删除旧合约，而不是留下双重语义。

**遵循的模式：**
- ce-work-beta 前端设计指导（第 266-272 行）
- ce-work-beta 混合模型归属（第 467-473 行）
- Beta 升级经验：原子更新编排调用方

**测试场景：**
- 正常路径：ce:work 中没有 Figma 设计的 UI 任务——前端设计指导正确触发
- 正常路径：混合委托/本地执行——PR 归属同时归功于两个模型
- 正常路径：ce:plan 不再发出 `Execution target: external-delegate`
- 边界情况：直接调用 ce-work-beta——看到取代注释，委托部分仍存在供参考

**验证：**
- 前端设计指导在 ce:work 第 2 阶段可用
- ce-work-beta 委托部分被标记为已取代
- `external-delegate` 引用从活跃 skill 中移除
- `bun test` 和 `bun run release:validate` 通过，因为 skill 内容已更改

## 系统级影响

- **交互图：** ce:work 的第 2 阶段任务执行循环获得一个委托分支。第 1 阶段第 4 步获得一个路由门控。Swarm Mode 部分获得一个互斥注释。第 3 阶段不变。第 4 阶段仅获得从 ce-work-beta 移植过来的混合模型归属指导。
- **错误传播：** CLI 失败导致当前委托单元回滚到 `HEAD`，所有剩余单元硬回退到标准模式。任务/验证失败计入断路器并触发每单元回滚。部分成功是一条交接路径：在本地完成同一单元，然后提交再继续。
- **状态生命周期风险：** 委托模式现在拒绝从脏树开始，包括现有 worktree checkout 中。这是一个刻意的安全权衡，避免了自动化拥有的暂存状态并保持 `HEAD` 回滚安全。每次成功或本地完成的部分单元后的强制提交防止跨单元纠缠。
- **API 表面对等性：** `delegate:codex` 是新的参数命名空间。转换器将 local.md 引用中的 `.claude/` 路径重写为平台等效路径（`.codex/`、`.opencode/`）。旧的 `Execution target: external-delegate` 合约从活跃 skill 中移除。没有引入新的 ce:work 范围非交互模式。
- **集成覆盖：** 委托流跨越 ce:work -> bash（codex exec）-> codex CLI -> 文件系统（结果 JSON、提示词文件）-> git。端到端测试需要可用的 codex CLI 安装。
- **不变量：** ce:work 现有的文件路径和裸提示词参数处理被保留。从未启用委托的用户体验零行为变更。第 3 阶段保持不变；第 4 阶段除混合模型归属指导外保持现有的发布流程。

## 风险与依赖

| 风险 | 缓解措施 |
|------|----------|
| `--output-schema` 仅适用于 gpt-5 系列模型（bug #4181） | 记录模型约束；将缺失/格式错误的结果 JSON 分类为任务失败 |
| Codex CLI 标志在未来版本中变更 | 调用是一条具体的 bash 行——大声失败，容易修复 |
| 委托模式在脏树上停止，可能比标准模式感觉更严格 | 在提示词中明确说明：当前 checkout/worktree 可以，但委托执行开始前必须是干净的 |
| 同意流程复杂性，在一个之前没有交互式提示的 skill 中 | 遵循 ce:review 的平台无关问题工具使用模式 |
| local.md YAML 解析没有工具——智能体必须内联解析 | 提供清晰的解析指令；格式错误的 YAML 视为缺失（优雅降级） |
| slfg 交互：委托激活时抑制 swarm 模式 | 委托优先；强制执行串行执行。启用委托的 slfg 用户不会获得 swarm 模式——发出通知 |
| `partial` 结果可能使循环处于模糊状态 | 将 `partial` 视为同一单元的本地交接，要求验证 + 提交后再继续，并将其计入断路器 |

## 来源与参考

- **起源文档：** [docs/brainstorms/2026-03-31-codex-delegation-requirements.md](docs/brainstorms/2026-03-31-codex-delegation-requirements.md)
- 相关 PR：#364（ce-work-beta 沙盒选项——已取代）
- 相关 PR：#363（ce-work-beta 原始委托——已取代）
- Codex 提示词：`~/.claude/plugins/marketplaces/openai-codex/plugins/codex/skills/gpt-5-4-prompting/`
- Printing-press 模式：`~/.claude/plugins/marketplaces/cli-printing-press/skills/printing-press/SKILL.md`
- Git 状态机经验：`docs/solutions/skill-design/git-workflow-skills-need-explicit-state-machines-2026-03-27.md`
- Beta 升级经验：`docs/solutions/skill-design/beta-promotion-orchestration-contract.md`
- 传递路径经验：`docs/solutions/skill-design/pass-paths-not-content-to-subagents-2026-03-26.md`
