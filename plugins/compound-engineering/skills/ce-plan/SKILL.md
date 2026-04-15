---
name: ce:plan
description: "为任何多步骤任务创建结构化计划 — 软件功能、研究工作流、活动、学习计划，或任何能从结构化分解中受益的目标。当用户说 'plan this'、'create a plan'、'write a tech plan'、'plan the implementation'、'how should we build'、'what's the approach for'、'break this down'、'plan a trip'、'create a study plan'，或当头脑风暴/需求文档已准备好进入规划阶段时使用。当用户说 'deepen the plan'、'deepen my plan'、'deepening pass'，或在提到计划时使用 'deepen' 时，用于计划深化。"
argument-hint: "[可选：功能描述、需求文档路径、要深化的计划路径，或任何要规划的任务]"
---

# 创建技术计划

**注意：当前年份是 2026。** 在标注计划日期和搜索近期文档时使用此信息。

`ce:brainstorm` 定义 **要构建什么**。`ce:plan` 定义 **如何构建**。`ce:work` 执行计划。先前的头脑风暴是有用的上下文，但从来不是必需的 — `ce:plan` 可以从任何输入开始工作：需求文档、bug 报告、功能想法或粗略描述。

**当被直接调用时，始终进行规划。** 永远不要将直接调用归类为"不是规划任务"而放弃工作流。如果输入不清楚，提出澄清问题或使用规划引导（阶段 0.4）来建立足够的上下文 — 但始终保持在规划工作流中。

此工作流产出一份持久的实施计划。它**不**实现代码、运行测试，或从执行时结果中学习。如果答案依赖于更改代码并观察结果，那属于 `ce:work`，而不是这里。

## 交互方式

在可用时使用平台的提问工具。当向用户提问时，优先使用平台的阻塞式提问工具（Claude Code 中的 `AskUserQuestion`、Codex 中的 `request_user_input`、Gemini 中的 `ask_user`）。否则，在聊天中列出编号选项并等待用户回复后再继续。

一次只问一个问题。当存在自然选项时，优先使用简洁的单选。

## 功能描述

<feature_description> #$ARGUMENTS </feature_description>

**如果上面的功能描述为空，询问用户：** "您想规划什么？描述您心中的任务、目标或项目。" 然后等待他们的回复后再继续。

如果输入存在但不清楚或不够明确，不要放弃 — 问一两个澄清问题，或进入阶段 0.4 的规划引导来建立足够的上下文。目标始终是帮助用户规划，永远不要退出工作流。

**重要：计划文档中的所有文件引用必须使用仓库相对路径（例如 `src/models/user.rb`），绝不能使用绝对路径（例如 `/Users/name/Code/project/src/models/user.rb`）。这适用于所有地方 — 实现单元的文件列表、模式引用、来源文档链接和散文提及。绝对路径会破坏跨机器、worktree 和团队成员的可移植性。**

## 核心原则

1. **将需求作为真相来源** - 如果 `ce:brainstorm` 产出了需求文档，规划应基于它构建，而不是重新发明行为。
2. **决策，而非代码** - 捕获方法、边界、文件、依赖、风险和测试场景。不要预先编写实现代码或 shell 命令编排。当它们有助于审阅者验证方向时，欢迎伪代码草图或传达高层技术设计的 DSL 语法 — 但必须明确将其框定为方向性指导，而非实现规范。
3. **先研究再构建结构** - 在最终确定计划之前，在需要时探索代码库、机构经验和外部指导。
4. **让产物尺寸合适** - 小工作获得紧凑的计划。大工作获得更多的结构。哲学在每个深度上都保持一致。
5. **将规划与执行发现分离** - 在这里解决规划时的问题。明确将执行时的未知因素推迟到实现阶段。
6. **保持计划可移植** - 计划应作为活的文档、审阅产物或 issue 正文有效，而不嵌入工具特定的执行器指令。
7. **在重要时轻描淡写地携带执行姿态** - 如果请求、来源文档或仓库上下文明显暗示了测试优先、特征化优先或其他非默认执行姿态，将其作为轻量级信号反映在计划中。不要把计划变成逐步执行编排。

## 计划质量标准

每个计划都应包含：
- 清晰的问题框架和范围边界
- 回到请求或来源文档的具体需求可追溯性
- 所提议工作的仓库相对文件路径（绝不是绝对路径 — 参见规划规则）
- 承载功能的实现单元的显式测试文件路径
- 带有理由的决策，而不仅仅是任务
- 要遵循的现有模式或代码引用
- 每个承载功能单元的枚举测试场景，足够具体以至于实现者无需自行发明覆盖率
- 清晰的依赖关系和排序

当实现者可以在不需要计划为他们编写代码的情况下自信地开始时，计划就准备好了。

## 工作流

### 阶段 0：恢复、来源和范围

#### 0.1 在适当时恢复现有计划工作

如果用户引用了现有计划文件，或在 `docs/plans/` 中有明显近期的匹配计划：
- 读取它
- 确认是就地更新还是创建新计划
- 如果是更新，保留已完成的复选框，仅修改仍然相关的部分

**深化意图：** "deepen"（或 "deepening"）在提到计划时是深化快速路径的主要触发词。当用户说 "deepen the plan"、"deepen my plan"、"run a deepening pass" 或类似表达时，目标文档是 `docs/plans/` 中的**计划**，而不是需求文档。使用用户提供的任何路径、关键词或上下文来识别正确的计划。如果提供了路径，请验证它确实是一份计划文档。如果匹配不明显，在继续之前与用户确认。

像 "strengthen"、"confidence"、"gaps" 和 "rigor" 这样的词本身不足以触发深化。它们出现在正常的编辑请求中（"加强关于图表的那一节"、"测试场景有缺口"），不应导致整体深化通过。只有当请求明显针对整个计划，并且没有命名要更改的特定部分或内容区域时，才将它们视为深化意图 — 即便如此，在进入深化流程之前，也最好与用户确认。

一旦计划被识别并看起来完整（所有主要部分都存在，实现单元已定义，`status: active`）：
- 如果计划缺少 YAML frontmatter（非软件计划使用简单的 `# Title` 标题和 `Created:` 日期，而不是 frontmatter），将其路由到 `references/universal-planning.md` 进行编辑或深化，而不是阶段 5.3。非软件计划不使用软件置信度检查。
- 否则，短路到阶段 5.3（置信度检查与深化）的**交互模式**。这避免了重新运行完整的规划工作流，并让用户控制整合哪些发现。

正常的编辑请求（例如，"更新测试场景"、"添加一个新的实现单元"、"加强风险部分"）**不应**触发快速路径 — 它们遵循标准的恢复流程。

如果计划已经有一个 `deepened: YYYY-MM-DD` frontmatter 字段，并且没有明确的用户请求要求重新深化，快速路径仍然应用相同的置信度缺口评估 — 它不会强制深化。

#### 0.1b 分类任务领域

如果任务涉及构建、修改或架构软件（引用代码、仓库、API、数据库，或要求构建/修改/部署），继续到阶段 0.2。

如果任务涉及非软件领域，并且描述了一个值得规划的多步骤目标，请读取 `references/universal-planning.md` 并遵循该工作流。跳过所有后续阶段。

如果确实模糊不清（例如，没有任何其他上下文的 "plan a migration"），在路由之前询问用户。

对于其他所有情况（快速问题、错误信息、事实查询）**仅在自动选择时**，直接回复而不使用任何规划工作流。当被用户直接调用时，将输入视为规划请求 — 如果需要，提出澄清问题，但不要退出工作流。

#### 0.2 查找上游需求文档

在提出规划问题之前，搜索 `docs/brainstorms/` 中匹配 `*-requirements.md` 的文件。

**相关性标准：** 需求文档在以下情况下是相关的：
- 主题在语义上与功能描述匹配
- 它在最近 30 天内创建（如果文档明显仍然相关或明显过时，请使用判断力覆盖）
- 它似乎涵盖了相同的用户问题或范围

如果多个来源文档匹配，在可用时使用平台的阻塞式提问工具询问使用哪一个（参见交互方式）。否则，在聊天中列出编号选项并等待用户回复后再继续。

#### 0.3 将来源文档作为主要输入

如果存在相关的需求文档：
1. 彻底阅读它
2. 宣布它将作为规划的起源文档
3. 携带以下内容：
   - 问题框架
   - 需求和成功标准
   - 范围边界
   - 关键决策和理由
   - 依赖或假设
   - 未决问题，保留它们是阻塞性的还是推迟的
4. 将来源文档作为规划和研究的主要输入
5. 在计划中用 `(see origin: <source-path>)` 引用重要的继承决策
6. 不要默默遗漏来源内容 — 如果来源文档讨论过，计划必须涉及，即使只是简要提及。在最终确定之前，扫描来源文档的每个部分以验证没有遗漏任何内容。

如果不存在相关的需求文档，规划可以直接从用户的请求开始。

#### 0.4 规划引导（无需求文档或输入不清楚）

如果不存在相关的需求文档，或输入需要更多结构：
- 评估请求是否已经足够清楚，可以直接进行技术规划 — 如果是，继续到阶段 0.5
- 如果模糊性主要在于产品框架、用户行为或范围定义，建议 `ce:brainstorm` 作为建议 — 但始终也提供在这里继续规划的选项
- 如果用户想在这里继续（或已经明确表示想要一个计划），运行下面的规划引导

规划引导应建立：
- 问题框架
- 预期行为
- 范围边界和明显的非目标
- 成功标准
- 阻塞性问题或假设

保持这个引导简短。它的存在是为了保留直接输入的便利性，而不是取代完整的头脑风暴。

如果引导揭示了重大的未解决产品问题：
- 再次建议 `ce:brainstorm`
- 如果用户仍然想继续，要求在继续之前明确假设

如果引导揭示了不同的工作流会更适合用户：

- **有症状但无根本原因**（用户描述了损坏行为但尚未确定原因）— 宣布在规划之前需要调查，并加载 `ce:debug` skill。计划需要一个已知的问题来解决；调试才能确定问题是什么。清楚地宣布路由："This needs investigation before planning — switching to ce:debug to find the root cause."
- **明确的任务准备执行**（已知根本原因，明显的修复，没有架构决策）— 建议 `ce:work` 作为更快的替代方案，同时继续规划。由用户决定。

#### 0.5 在规划前分类未决问题

如果来源文档包含 `Resolve Before Planning` 或类似的阻塞性问题：
- 在继续之前审查每一个
- **仅当**它实际上是一个技术、架构或研究问题时，才将其重新归类为规划拥有的工作
- 如果它会改变产品行为、范围或成功标准，则保持为阻塞项

如果真正的产品阻塞项仍然存在：
- 清楚地提出它们
- 在可用时使用平台的阻塞式提问工具询问用户（参见交互方式），是否：
  1. 恢复 `ce:brainstorm` 来解决它们
  2. 将它们转化为明确的假设或决策并继续
- 在真正的阻塞项未解决时，不要继续规划

#### 0.6 评估计划深度

将工作分类为以下计划深度之一：

- **轻量级** - 小型、边界清晰、模糊性低
- **标准** - 具有一些需要记录的技术决策的正常功能或边界清晰的重构
- **深度** - 跨领域、战略性、高风险或高度模糊的实现工作

如果深度不清楚，问一个针对性问题然后继续。

### 阶段 1：收集上下文

#### 1.1 本地研究（始终运行）

准备一份简洁的规划上下文摘要（一两段），作为输入传递给研究智能体：
- 如果存在来源文档，总结该文档中的问题框架、需求和关键决策
- 否则直接使用功能描述

并行运行这些智能体：

- Task compound-engineering:research:repo-research-analyst(Scope: technology, architecture, patterns. {planning context summary})
- Task compound-engineering:research:learnings-researcher(planning context summary)
收集：
- 技术栈和版本（在第 1.2 节中用于做出更精准的外部研究决策）
- 要遵循的架构模式和约定
- 实现模式、相关文件、模块和测试
- 对计划有重大影响的 AGENTS.md 指导，仅在存在时将 CLAUDE.md 用作兼容性回退
- 来自 `docs/solutions/` 的机构经验

**Slack 上下文**（可选）— 永远不要自动分派。按条件路由：

- **工具可用 + 用户要求**：并行分派 `compound-engineering:research:slack-researcher` 与其他阶段 1.1 智能体，传递规划上下文摘要。如果来源文档有 Slack 上下文部分，原样传递以便研究者关注缺口。将发现纳入整合。
- **工具可用 + 用户未要求**：在输出中注明："检测到 Slack 工具。随时要求我搜索 Slack 以获取组织上下文，或在您的下一条提示中包含它。"
- **无工具 + 用户要求**：在输出中注明："用户要求了 Slack 上下文，但没有可用的 Slack 工具。安装并认证 Slack 插件以启用组织上下文搜索。"

#### 1.1b 检测执行姿态信号

决定计划是否应携带轻量级的执行姿态信号。

寻找诸如以下的信号：
- 用户明确要求 TDD、测试优先或特征化优先工作
- 来源文档要求测试优先实现或遗留代码的探索性加固
- 本地研究表明目标区域是遗留的、测试薄弱的或历史上脆弱的，建议在改变行为之前进行特征化覆盖

当信号清晰时，在相关的实现单元中静默携带它。

仅当姿态会实质性地改变排序或风险，且无法被负责任地推断时，才询问用户。

#### 1.2 决定外部研究

基于来源文档、用户信号和本地发现，决定外部研究是否增加价值。

**读懂言外之意。** 注意到目前为止对话中的信号：
- **用户熟悉度** — 他们是否指向特定的文件或模式？他们可能很了解代码库。
- **用户意图** — 他们想要速度还是彻底性？探索还是执行？
- **主题风险** — 安全、支付、外部 API 无论用户信号如何都值得更多谨慎。
- **不确定程度** — 方法是清晰的还是仍然开放的？

**利用 repo-research-analyst 的技术上下文：**

repo-research-analyst 输出包含结构化的技术与基础设施摘要。使用它来做出更精准的外部研究决策：

- 如果检测到特定的框架和版本（例如 Rails 7.2、Next.js 14、Go 1.22），将这些精确标识符传递给 framework-docs-researcher，以便它获取版本特定的文档
- 如果功能触及扫描发现仓库中已成熟建立的技术层（例如，在规划新后台任务时已有现有的 Sidekiq 作业），倾向于跳过外部研究 — 本地模式可能已足够
- 如果功能触及扫描发现仓库中缺失或薄弱的技术层（例如，在规划新 gRPC 服务时没有现有的 proto 文件），倾向于外部研究 — 没有本地模式可遵循
- 如果扫描检测到部署基础设施（Docker、K8s、serverless），在传递给下游智能体的规划上下文中注明，以便它们可以考虑部署约束
- 如果扫描检测到 monorepo 并限定到特定服务，将该项服务的技术上下文传递给下游研究智能体 — 而不是所有服务的聚合。如果扫描呈现了工作区映射但没有限定范围，在继续研究之前使用功能描述来识别相关服务

**在以下情况下始终倾向于外部研究：**
- 主题是高风险的：安全、支付、隐私、外部 API、迁移、合规
- 代码库缺少相关的本地模式 — 此计划需要的模式少于 3 个直接示例
- 本地模式存在于相邻领域但不完全匹配 — 例如，代码库有 HTTP 客户端但没有 webhook 接收器，或者有后台任务但没有事件驱动的 pub/sub。相邻模式表明团队对该技术层感到舒适，但可能不了解领域特定的陷阱。当这个信号存在时，将外部研究查询框定在特定的领域缺口上，而不是一般技术
- 用户正在探索不熟悉的领域
- 技术扫描发现相关层在代码库中缺失或薄弱

**在以下情况下跳过外部研究：**
- 代码库已经显示出强大的本地模式 — 多个直接示例（不是相邻领域），最近 touched，遵循当前约定
- 用户已经知道预期的形状
- 额外的外部上下文会增加很少的实际价值
- 技术扫描发现相关层已成熟建立，有现有示例可遵循

在继续之前简要宣布决策。例如：
- "Your codebase has solid patterns for this. Proceeding without external research."
- "This involves payment processing, so I'll research current best practices first."

#### 1.3 外部研究（条件性）

如果步骤 1.2 表明外部研究有用，并行运行这些智能体：

- Task compound-engineering:research:best-practices-researcher(planning context summary)
- Task compound-engineering:research:framework-docs-researcher(planning context summary)

#### 1.4 整合研究

总结：
- 相关的代码库模式和文件路径
- 相关的机构经验
- 如果收集了 Slack 对话中的组织上下文（先前的讨论、决策或与功能相关的领域知识）
- 如果收集了外部引用和最佳实践
- 相关的 issue、PR 或先例
- 任何应该实质性塑造计划的约束

#### 1.4b 当研究发现外部契约面时重新分类深度

如果当前分类是**轻量级**，并且阶段 1 研究发现工作触及了以下任何外部契约面，请重新分类为**标准**：

- 被外部系统、CI 或其他仓库使用的环境变量
- 导出的公共 API、CLI 标志或命令行界面契约
- CI/CD 配置文件（`.github/workflows/`、`Dockerfile`、部署脚本）
- 被下游消费者导入的共享类型或接口
- 被外部 URL 引用或从其他系统链接的文档

这确保了流分析（阶段 1.5）运行，并且置信度检查（阶段 5.3）应用关键部分加分。简要宣布重新分类："Reclassifying to Standard — this change touches [environment variables / exported APIs / CI config] with external consumers."

#### 1.5 流程和边界情况分析（条件性）

对于**标准**或**深度**计划，或当用户流程完整性仍不清楚时，运行：

- Task compound-engineering:workflow:spec-flow-analyzer(planning context summary, research findings)

使用输出来：
- 识别缺失的边界情况、状态转换或交接缺口
- 收紧需求追溯或验证策略
- 仅添加能实质性地改善计划的流程细节

### 阶段 2：解决规划问题

从以下来源构建规划问题列表：
- 来源文档中的推迟问题
- 在仓库或外部研究中发现的知识缺口
- 产生有用计划所需的技术决策

对于每个问题，决定它应该被：
- **在规划期间解决** - 答案可以从仓库上下文、文档或用户选择中得知
- **推迟到实现** - 答案依赖于代码更改、运行时行为或执行时发现

仅当答案会实质性地影响架构、范围、排序或风险，且无法被负责任地推断时，才询问用户。在可用时使用平台的阻塞式提问工具（参见交互方式）。

**不要**在此阶段运行测试、构建应用或探测运行时行为。目标是一个强有力的计划，而不是部分执行。

### 阶段 3：构建计划结构

#### 3.1 标题和文件命名

- 使用常规格式起草一个清晰、可搜索的标题，例如 `feat: Add user authentication` 或 `fix: Prevent checkout double-submit`
- 确定计划类型：`feat`、`fix` 或 `refactor`
- 按照仓库约定构建文件名：`docs/plans/YYYY-MM-DD-NNN-<type>-<descriptive-name>-plan.md`
  - 如果不存在，创建 `docs/plans/`
  - 检查今天的日期的现有文件以确定下一个序列号（零填充到 3 位，从 001 开始）
  - 保持描述性名称简洁（3-5 个词），使用短横线连接
  - 示例：`2026-01-15-001-feat-user-authentication-flow-plan.md`、`2026-02-03-002-fix-checkout-race-condition-plan.md`
  - 避免：缺少序列号、模糊的名称如 "new-feature"、无效字符（冒号、空格）

#### 3.2 利益相关者和影响意识

对于**标准**或**深度**计划，简要考虑谁受到此更改的影响 — 最终用户、开发者、运维、其他团队 — 以及这应该如何塑造计划。对于跨领域的工作，在系统范围影响部分注明受影响的各方。

#### 3.3 将工作分解为实现单元

将工作分解为逻辑实现单元。每个单元应代表一个有意义的变化，实现者通常可以将其作为一个原子提交落地。

好的单元是：
- 聚焦于一个组件、行为或集成接缝
- 通常触及一小簇相关文件
- 按依赖关系排序
- 足够具体以便执行，无需预先编写代码
- 使用复选框语法进行进度跟踪

避免：
- 2-5 分钟的微步骤
- 跨越多个无关关注点的单元
- 如此模糊以至于实现者仍然必须发明计划的单元

#### 3.4 高级技术设计（可选）

在详细说明实现单元之前，决定是否需要一个概述来帮助审阅者验证预期的方法。本节传达解决方案的*形状* — 各部分如何组合在一起 — 而不规定实现。

**何时包含它：**

| 工作涉及... | 最佳概述形式 |
|---|---|
| DSL 或 API 表面设计 | 伪代码语法或契约草图 |
| 多组件集成 | Mermaid 序列图或组件图 |
| 数据管道或转换 | 数据流草图 |
| 状态繁重的生命周期 | 状态图 |
| 复杂分支逻辑 | 流程图 |
| 模式/标志组合或多输入行为 | 决策矩阵（输入 -> 结果） |
| 具有非明显形状的单一组件 | 伪代码草图 |

**何时跳过它：**
- 散文和文件路径就能讲述整个故事的 well-patterned 工作
- 直接的 CRUD 或遵循约定的更改
- 方法显而易见的轻量级计划

选择适合工作的媒介。当图表沟通效果更好时，不要默认使用伪代码，反之亦然。

用以下话语框定每个草图：*"This illustrates the intended approach and is directional guidance for review, not implementation specification. The implementing agent should treat it as context, not code to reproduce."*

保持草图简洁 — 足以验证方向，但不足以复制粘贴到生产环境。

#### 3.4b 输出结构（可选）

对于创建新目录结构的绿地计划（新插件、服务、包或模块），包含一个 `## Output Structure` 部分，用文件树显示预期的布局。这让审阅者在深入了解每个单元之前先看到整体形状。

**何时包含它：**
- 计划在新目录层次结构中创建 3 个以上新文件
- 目录布局本身是一个有意义的设计决策

**何时跳过它：**
- 计划只修改现有文件
- 计划在现有目录中创建 1-2 个文件 — 每个单元的文件列表已足够

这棵树是一个范围声明，显示预期的输出形状。它不是约束 — 如果实现揭示了更好的布局，实现者可以调整结构。每个单元的 `**Files:**` 部分仍然是每个单元创建或修改什么的权威依据。

#### 3.5 定义每个实现单元

对于每个单元，包含：
- **Goal** - 这个单元完成了什么
- **Requirements** - 它推进了哪些需求或成功标准
- **Dependencies** - 什么必须先存在
- **Files** - 要创建、修改或测试的仓库相对文件路径（绝不是绝对路径）
- **Approach** - 关键决策、数据流、组件边界或集成说明
- **Execution note** - 可选，仅当单元受益于非默认执行姿态（如测试优先或特征化优先）时
- **Technical design** - 可选的伪代码或图表，当单元的方法非显而易见且仅靠散文会留下模糊性时。明确框定为方向性指导，而非实现规范
- **Patterns to follow** - 要模仿的现有代码或约定
- **Test scenarios** - 枚举实现者应该编写的具体测试用例，根据单元的复杂度和风险调整规模。考虑下面的每个类别，并包含适用于该单元的每个类别中的场景。一个简单的配置更改可能只需要一个场景；一个支付流程可能需要十几个。质量信号是具体性 — 每个场景都应该命名输入、动作和预期结果，以便实现者无需发明覆盖率。对于没有行为变化的单元（纯配置、脚手架、样式），使用 `Test expectation: none -- [reason]` 而不是将该字段留空。
  - **Happy path behaviors** - 具有预期输入和输出的核心功能
  - **Edge cases**（当单元有有意义的边界时）- 边界值、空输入、nil/null 状态、并发访问
  - **Error and failure paths**（当单元有失败模式时）- 无效输入、下游服务故障、超时行为、权限拒绝
  - **Integration scenarios**（当单元跨越层时）- 仅靠模拟无法证明的行为，例如 "creating X triggers callback Y which persists Z"。对于任何触及回调、中间件或多层交互的单元，都包含这些
- **Verification** - 实现者应该如何知道单元已完成，以结果而非 shell 命令脚本的形式表达

每个承载功能的单元都应该在 `**Files:**` 中包含测试文件路径。

谨慎使用 `Execution note`。好的用例包括：
- `Execution note: Start with a failing integration test for the request/response contract.`
- `Execution note: Add characterization coverage before modifying this legacy parser.`
- `Execution note: Implement new domain behavior test-first.`

不要将单元扩展为字面意义上的 `RED/GREEN/REFACTOR` 子步骤。

#### 3.6 将规划时未知与实现时未知分开

如果某事很重要但尚不可知，请明确记录在推迟的实现说明下，而不是假装在计划中解决了它。

例如：
- 确切的方法或辅助函数名称
- 接触真实代码后的最终 SQL 或查询细节
- 依赖于看到实际测试失败的运行时行为
- 一旦开始实现可能变得不必要的重构

### 阶段 4：撰写计划

在所有深度上使用一种规划哲学。改变细节量，而不是规划与执行之间的边界。

#### 4.1 计划深度指导

**轻量级**
- 保持计划紧凑
- 通常 2-4 个实现单元
- 省略增加很少价值可选部分

**标准**
- 使用完整的核心模板，省略对此特定工作没有价值可选部分（包括高级技术设计）
- 通常 3-6 个实现单元
- 在相关时包含风险、推迟问题和系统范围影响

**深度**
- 在需要时使用完整的核心模板加可选分析部分
- 通常 4-8 个实现单元
- 在有助于清晰度时将单元分组为阶段
- 在需要时包含备选方案、文档影响和更深入的风险处理

#### 4.1b 可选的深度计划扩展

对于足够大、有风险或跨领域的工作，添加真正有帮助的部分：
- **Alternative Approaches Considered**
- **Success Metrics**
- **Dependencies / Prerequisites**
- **Risk Analysis & Mitigation**
- **Phased Delivery**
- **Documentation Plan**
- **Operational / Rollout Notes**
- **Future Considerations** 仅当它们实质性地影响当前设计时

不要将它们作为样板添加。仅在它们能提高执行质量或利益相关者一致性时才包含。

#### 4.2 核心计划模板

对于轻量级计划，省略明显不适用的可选部分。

```markdown
---
title: [Plan Title]
type: [feat|fix|refactor]
status: active
date: YYYY-MM-DD
origin: docs/brainstorms/YYYY-MM-DD-<topic>-requirements.md  # 从需求文档规划时包含
deepened: YYYY-MM-DD  # 可选，当置信度检查实质性地加强计划时设置
---

# [Plan Title]

## Overview

[What is changing and why]

## Problem Frame

[Summarize the user/business problem and context. Reference the origin doc when present.]

## Requirements Trace

- R1. [Requirement or success criterion this plan must satisfy]
- R2. [Requirement or success criterion this plan must satisfy]

## Scope Boundaries

- [Explicit non-goal or exclusion]

<!-- Optional: When some items are planned work that will happen in a separate PR, issue,
     or repo, use this sub-heading to distinguish them from true non-goals. -->
### Deferred to Separate Tasks

- [Work that will be done separately]: [Where or when -- e.g., "separate PR in repo-x", "future iteration"]

## Context & Research

### Relevant Code and Patterns

- [Existing file, class, component, or pattern to follow]

### Institutional Learnings

- [Relevant `docs/solutions/` insight]

### External References

- [Relevant external docs or best-practice source, if used]

## Key Technical Decisions

- [Decision]: [Rationale]

## Open Questions

### Resolved During Planning

- [Question]: [Resolution]

### Deferred to Implementation

- [Question or unknown]: [Why it is intentionally deferred]

<!-- Optional: Include when the plan creates a new directory structure (greenfield plugin,
     new service, new package). Shows the expected output shape at a glance. Omit for plans
     that only modify existing files. This is a scope declaration, not a constraint --
     the implementer may adjust the structure if implementation reveals a better layout. -->
## Output Structure

    [directory tree showing new directories and files]

<!-- Optional: Include this section only when the work involves DSL design, multi-component
     integration, complex data flow, state-heavy lifecycle, or other cases where prose alone
     would leave the approach shape ambiguous. Omit it entirely for well-patterned or
     straightforward work. -->
## High-Level Technical Design

> *This illustrates the intended approach and is directional guidance for review, not implementation specification. The implementing agent should treat it as context, not code to reproduce.*

[Pseudo-code grammar, mermaid diagram, data flow sketch, or state diagram — choose the medium that best communicates the solution shape for this work.]

## Implementation Units

- [ ] **Unit 1: [Name]**

**Goal:** [What this unit accomplishes]

**Requirements:** [R1, R2]

**Dependencies:** [None / Unit 1 / external prerequisite]

**Files:**
- Create: `path/to/new_file`
- Modify: `path/to/existing_file`
- Test: `path/to/test_file`

**Approach:**
- [Key design or sequencing decision]

**Execution note:** [Optional test-first, characterization-first, or other execution posture signal]

**Technical design:** *(optional -- pseudo-code or diagram when the unit's approach is non-obvious. Directional guidance, not implementation specification.)*

**Patterns to follow:**
- [Existing file, class, or pattern]

**Test scenarios:**
<!-- Include only categories that apply to this unit. Omit categories that don't. For units with no behavioral change, use "Test expectation: none -- [reason]" instead of leaving this section blank. -->
- [Scenario: specific input/action -> expected outcome. Prefix with category — Happy path, Edge case, Error path, or Integration — to signal intent]

**Verification:**
- [Outcome that should hold when this unit is complete]

## System-Wide Impact

- **Interaction graph:** [What callbacks, middleware, observers, or entry points may be affected]
- **Error propagation:** [How failures should travel across layers]
- **State lifecycle risks:** [Partial-write, cache, duplicate, or cleanup concerns]
- **API surface parity:** [Other interfaces that may require the same change]
- **Integration coverage:** [Cross-layer scenarios unit tests alone will not prove]
- **Unchanged invariants:** [Existing APIs, interfaces, or behaviors that this plan explicitly does not change — and how the new work relates to them. Include when the change touches shared surfaces and reviewers need blast-radius assurance]

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| [Meaningful risk] | [How it is addressed or accepted] |

## Documentation / Operational Notes

- [Docs, rollout, monitoring, or support impacts when relevant]

## Sources & References

- **Origin document:** [docs/brainstorms/YYYY-MM-DD-<topic>-requirements.md](path)
- Related code: [path or symbol]
- Related PRs/issues: #[number]
- External docs: [url]
```

对于更大的 `Deep` 计划，仅在有用时扩展核心模板，例如以下部分：

```markdown
## Alternative Approaches Considered

- [Approach]: [Why rejected or not chosen]

## Success Metrics

- [How we will know this solved the intended problem]

## Dependencies / Prerequisites

- [Technical, organizational, or rollout dependency]

## Risk Analysis & Mitigation

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| [Risk] | [Low/Med/High] | [Low/Med/High] | [How addressed] |

## Phased Delivery

### Phase 1
- [What lands first and why]

### Phase 2
- [What follows and why]

## Documentation Plan

- [Docs or runbooks to update]

## Operational / Rollout Notes

- [Monitoring, migration, feature flag, or rollout considerations]
```

#### 4.3 规划规则

- **所有文件路径必须是仓库相对的** — 永远不要使用像 `/Users/name/Code/project/src/file.ts` 这样的绝对路径。改用 `src/file.ts`。绝对路径使计划无法跨机器、worktree 和团队成员移植。当计划针对与文档所在不同的仓库时，在计划顶部声明一次目标仓库（例如 `**Target repo:** my-other-project`），并在整个计划中使用仓库相对路径
- 优先使用路径加类/组件/模式引用，而不是脆弱的行号
- 使用 `- [ ]` 语法保持实现单元可勾选以进行进度跟踪
- 不要包含实现代码 — 没有 import、确切的方法签名或框架特定的语法
- 当伪代码草图和 DSL 语法在高级技术设计部分和每个单元的技术设计字段中传达设计方向时，它们是允许的。明确将它们框定为方向性指导，而非实现规范
- 当它们澄清仅靠散文难以理解的关系或流程时，鼓励使用 Mermaid 图表 — 数据模型更改用 ERD，多服务交互用序列图，生命周期转换用状态图，复杂分支逻辑用流程图
- 不要包含 git 命令、提交消息或确切的测试命令配方
- 不要将实现单元扩展为微步骤的 `RED/GREEN/REFACTOR` 指令
- 不要为了计划看起来完整而假装执行时的问题已经解决

#### 4.4 计划文档中的视觉传达

当计划包含 4 个以上具有非线性依赖的实现单元、系统范围影响中有 3 个以上交互面、概述或问题框架中有 3 种以上行为模式/变体，或关键技术决策中有 3 个以上交互决策或备选方案中有 3 个以上替代项时，请阅读 `references/visual-communication.md` 以获取图表和表格指导。这涵盖计划结构视觉（依赖图、交互图、对比表）— 不是解决方案设计图，后者在第 3.4 节中涵盖。

### 阶段 5：最终审阅、写入文件和交接

#### 5.1 写入前审阅

在最终确定之前，检查：
- 计划没有发明本应在 `ce:brainstorm` 中定义的产品行为
- 如果没有来源文档，有边界的规划引导建立了足够的产品清晰度以负责任地规划
- 每个重大决策都基于来源文档或研究
- 每个实现单元都是具体的、按依赖排序的、且可立即实施的
- 如果测试优先或特征化优先姿态是明确的或强烈暗示的，相关单元以轻量级的 `Execution note` 携带它
- 每个承载功能的单元都有来自每个适用类别的测试场景（快乐路径、边界情况、错误路径、集成）— 根据单元的复杂度调整规模，不要填充或偷工减料
- 测试场景命名具体的输入、动作和预期结果，但不要变成测试代码
- 承载功能的单元具有空白或缺失的测试场景被标记为不完整 — 承载功能的单元必须有实际的测试场景，而不仅仅是注释。`Test expectation: none -- [reason]` 注释仅对非承载功能单元（纯配置、脚手架、样式）有效
- 推迟的事项是明确的，而不是隐藏为虚假的确定性
- 如果包含高级技术设计部分，它使用了适合工作的媒介，带有非规定性框定，且不包含实现代码（没有 import、确切签名或框架特定语法）
- 每个单元的技术设计字段（如果存在）是简洁和方向性的，而不是可以直接复制粘贴的
- 如果计划创建了一个新的目录结构，输出结构树是否有助于审阅者看到整体形状？
- 如果范围边界列出了将在单独的 PR 或任务中完成的工作项，它们是否在 `### Deferred to Separate Tasks` 下，而不是与真正的非目标混在一起？
- 视觉辅助（依赖图、交互图、对比表）是否比扫描散文更能帮助读者更快地掌握计划结构？

如果计划来源于需求文档，请重新阅读该文档并验证：
- 所选的方法仍然符合产品意图
- 范围边界和成功标准被保留
- 阻塞性问题要么已解决，要么被明确假设，要么被送回 `ce:brainstorm`
- 来源文档的每个部分都在计划中得到了处理 — 扫描每个部分以确认没有遗漏任何内容

#### 5.2 写入计划文件

**必需：在展示任何选项之前，先将计划文件写入磁盘。**

使用 Write 工具将完整计划保存到：

```text
docs/plans/YYYY-MM-DD-NNN-<type>-<descriptive-name>-plan.md
```

确认：

```text
Plan written to docs/plans/[filename]
```

**流水线模式：** 如果从 LFG、SLFG 或任何 `disable-model-invocation` 上下文的自动化工作流中调用，跳过交互式问题。自动做出所需选择并继续写入计划。

#### 5.3 置信度检查和深化

写入计划文件后，自动评估计划是否需要加强。

**两种深化模式：**

- **自动模式**（计划生成期间默认）：无需征求用户批准即可运行。用户看到正在加强的内容，但无需做出决策。子智能体的发现被直接综合到计划中。
- **交互模式**（由阶段 0.1 的重新深化快速路径激活）：用户明确要求深化现有计划。子智能体的发现被单独呈现以供审阅。用户可以接受、拒绝或讨论每个智能体的发现。只有被接受的发现才会被综合到计划中。

交互模式的存在是因为按需深化是一种不同的用户姿态 — 用户已经对他们投入的计划感兴趣，并希望精确控制更改的内容。无论计划是由本 skill 生成的、手写的，还是由其他工具产出的，这都适用。

`document-review` 和此置信度检查是不同的：
- 当文档需要清晰度、简化、完整性或范围控制时，使用 `document-review` skill
- 此置信度检查在计划结构上合理但仍需要更强的基础时，加强理由、排序、风险处理和系统性思维

**流水线模式：** 在流水线/disable-model-invocation 上下文中，此阶段始终在自动模式下运行。无需用户交互。

##### 5.3.1 分类计划深度和主题风险

从文档中确定计划深度：
- **轻量级** - 小型、边界清晰、低模糊性，通常 2-4 个实现单元
- **标准** - 中等复杂度，有一些技术决策，通常 3-6 个单元
- **深度** - 跨领域、高风险或战略重要工作，通常 4-8 个单元或分阶段交付

建立风险画像。将以下视为高风险信号：
- 认证、授权或安全敏感行为
- 支付、计费或财务流程
- 数据迁移、回填或持久数据更改
- 外部 API 或第三方集成
- 隐私、合规或用户数据处理
- 跨界面一致性或多表面行为
- 重大的发布、监控或运维问题

##### 5.3.2 关卡：决定是否深化

- **轻量级**计划通常不需要深化，除非它们是高风险的
- **标准**计划当一个或多个重要部分仍然看起来薄弱时，通常受益
- **深度**或高风险计划通常受益于有针对性的第二次通过
- **薄弱本地基础覆盖：** 如果阶段 1.2 因为本地模式薄弱（少于 3 个直接示例或相邻领域匹配）而触发了外部研究，无论计划看起来多么扎实，始终继续评分。当计划建立在不熟悉的领域上时，关于系统行为的声明更可能是假设而非经过验证的事实。评分通过很便宜 — 如果计划确实扎实，评分不会发现任何问题并迅速退出

如果计划看起来已经足够扎实，且薄弱基础覆盖不适用，报告 "Confidence check passed — no sections need strengthening" 并跳到阶段 5.3.8（文档审阅）。无论是否需要深化，文档审阅始终运行 — 这两个工具捕捉不同类别的问题。

##### 5.3.3–5.3.7 深化执行

当需要深化时，阅读 `references/deepening-workflow.md` 以获取置信度评分检查清单、部分到智能体的分派映射、执行模式选择、研究执行、交互式发现审阅和计划综合指令。执行该文件中的步骤 5.3.3 至 5.3.7，然后返回此处执行 5.3.8。

##### 5.3.8–5.4 文档审阅、最终检查和生成后选项

到达此阶段时，阅读 `references/plan-handoff.md` 以获取文档审阅指令（5.3.8）、最终检查和清理（5.3.9）、生成后选项菜单（5.4）和 issue 创建。不要提前加载此文件。文档审阅是强制性的 — 即使置信度检查已经运行，也不要跳过它。

NEVER CODE! Research, decide, and write the plan.
