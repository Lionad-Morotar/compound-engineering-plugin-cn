---
title: "feat: 为代码和文档添加对抗性审阅智能体"
type: feat
status: completed
date: 2026-03-26
deepened: 2026-03-26
---

# feat: 为代码和文档添加对抗性审阅智能体

## 概述

为 compound-engineering 插件添加两个对抗性审阅智能体 —— 一个用于代码审阅，一个用于文档审阅。这些智能体与现有审阅者采取根本不同的立场：不是根据已知标准评估质量，而是主动尝试通过构建破坏产物的场景、挑战假设和探测模式匹配审阅者遗漏的问题来*证伪*产物。

两个智能体都作为条件审阅者集成到现有审阅集合中，由 skill 级过滤激活。两者都根据产物大小和风险信号内部自动缩放深度。两者都使用标准 JSON 契约生成发现，以便干净地合并到现有合成流程中。

## 问题框架

现有审阅基础设施非常全面 —— 24 个代码审阅智能体和 6 个文档审阅智能体，涵盖正确性、安全性、可靠性、可维护性、性能、范围、可行性和连贯性。但所有审阅者共享一种*评估性*立场：根据已知的质量标准检查产物。

缺失的是一种*证伪*立场 —— 主动构建破坏产物的场景、挑战决策背后的假设、探测没有任何单一模式审阅者会捕捉到的涌现故障。这正是 gstack 对抗性评估所填补的空白（跨模型挑战模式、规范审阅循环、代理怀疑主义、影子路径追踪），也是 compound-engineering 目前所缺乏的。

## 需求追溯

- R1. 代码对抗性审阅智能体，通过构建故障场景来尝试破坏实现
- R2. 文档对抗性审阅智能体，挑战计划/需求中的前提、假设和决策
- R3. 两个智能体都为其各自的流程使用标准 JSON 发现契约
- R4. Skill 级过滤：编排 skill 决定是否派发对抗性审阅
- R5. 智能体级自动缩放：智能体根据产物大小和风险自行调节深度（快速/标准/深度）
- R6. 直接调用：智能体不仅在 skill 流程中工作，也支持直接调用
- R7. 清晰边界：每个智能体都有明确的 "不标记" 规则，以防止与现有审阅者重叠

## 范围边界

- 没有跨模型对抗性审阅（没有 Codex/外部模型集成）—— 这是单独的功能
- 不改变发现 schema —— 两个智能体都按原样使用现有 schema
- 没有新 skill —— 智能体集成到现有的 `ce-review` 和 `document-review` skill 中
- 不改变合成/去重流程 —— 智能体生成现有流程处理的标准输出
- 没有 beta 框架 —— 这些是附加的条件审阅者，对现有行为没有风险

## 背景与研究

### 相关代码和模式

- `plugins/compound-engineering/agents/review/*.md` — 24 个现有代码审阅智能体遵循一致的结构（身份、狩猎列表、置信度校准、抑制条件、输出格式）
- `plugins/compound-engineering/agents/document-review/*.md` — 6 个现有文档审阅智能体（身份、分析焦点、置信度校准、抑制条件）
- `plugins/compound-engineering/skills/ce-review/SKILL.md` — 代码审阅编排，采用分层角色集合
- `plugins/compound-engineering/skills/ce-review/references/persona-catalog.md` — 审阅者注册表，包含始终开启、跨领域条件和特定技术栈条件层级
- `plugins/compound-engineering/skills/document-review/SKILL.md` — 文档审阅编排，采用 2 个始终开启 + 4 个条件角色
- `plugins/compound-engineering/skills/ce-review/references/findings-schema.json` — 代码审阅发现契约
- `plugins/compound-engineering/skills/document-review/references/findings-schema.json` — 文档审阅发现契约

### 机构经验

- 审阅者选择是智能体判断，而非关键词匹配 —— 编排者读取 diff 并推理激活哪些条件审阅者
- 每个角色的置信度校准和明确的抑制条件是主要的噪声控制机制
- 意图塑造审阅深度（每个审阅者查找多深），而非审阅者选择
- 分歧时的保守路由：合并的发现收窄但从不无证据扩大
- 子智能体模板模式将角色 + schema + 上下文包装起来，实现一致的派发

### 外部参考

- 分析的 gstack 对抗性模式：`/codex` 挑战模式（混沌工程师提示词）、`/plan-ceo-review`（代理怀疑主义、独立规范审阅循环）、`/plan-design-review`（按 diff 大小自动缩放）、`/plan-eng-review`（错误与救援地图、影子路径追踪）、`/cso`（20 条硬排除规则 + 22 条先例）

## 关键技术决策

- **两个智能体，而非一个**：文档和代码对抗性审阅需要根本不同的推理技术（战略怀疑主义 vs 混沌工程）。单个智能体需要如此 sprawling 的提示词，以至于两者都会失去锐度。
- **条件层级，而非始终开启**：对抗性审阅成本高昂。小的配置更改和微不足道的修复不需要它。Skill 级过滤控制派发；智能体级自动缩放控制深度。
- **两个流程中使用相同的短角色名**：两个智能体都在其 JSON 输出中使用 `"reviewer": "adversarial"`。这是安全的，因为两个流程（ce-review 和 document-review）永远不会相互合并发现。
- **深度由产物大小 + 风险信号决定**：智能体读取产物并确定快速/标准/深度。调用者可以通过意图摘要覆盖深度（例如，"这是关键的身份验证更改，深度审阅"）。
- **智能体内部自动缩放，而非模板驱动**：没有现有审阅智能体自动缩放深度 —— 这是插件中的新模式。子智能体模板传递完整原始 diff/文档，但不传递大小元数据（无行数、字数或风险分类）。与其用新变量扩展共享模板（这会影响所有审阅者），不如让每个对抗性智能体从已接收的原始内容中估计大小。代码智能体计算 diff hunk 行数；文档智能体从文本中估计字数/需求数。这保持了变更的附加性 —— 无需模板修改，无需编排者更改。
- **基于 gstack 先例的自动缩放阈值**：50 行代码阈值与 gstack 的 `plan-design-review` 小 diff 截止点匹配，在该点对抗性审阅完全跳过。200 行阈值与 gstack 升级为完整多轮对抗性审阅的点匹配。文档阈值（1000/3000 字）按比例设置 —— 1000 字的文档大致是轻量级计划，3000 字的文档是标准/深度计划。这些是基于使用的起始调优值。
- **设计上不与现有审阅者重叠**：每个智能体的 "What you don't flag" 部分明确委托给现有专家。对抗性智能体发现从系统的*组合*或*假设*中涌现的问题，而非单个模式中的问题。

## 待解决问题

### 规划中已解决

- **智能体应该共享一个名称吗？** 是的 —— 在各自目录中都是 `adversarial-reviewer`。完全限定名（`compound-engineering:review:adversarial-reviewer` 和 `compound-engineering:document-review:adversarial-reviewer`）是不同的。角色目录使用 FQ 名。
- **它们应该使用什么模型？** 两者都使用 `model: inherit`，与所有其他审阅智能体匹配。对抗性审阅受益于最强的可用模型。
- **什么置信度阈值？** 代码对抗性：0.60 下限（匹配 ce-review 流程）。文档对抗性：0.50 下限（匹配 document-review 流程）。高置信度（0.80+）需要具有可追溯证据的具体构建场景。

### 推迟到实施阶段

- 系统提示词场景和示例的确切措辞 —— 这些将在智能体编写过程中根据清晰度进行细化
- 深度自动缩放阈值（代码 50/200 行，文档 1000/3000 字）是否需要调整 —— 从这些开始，根据使用情况进行调整

---

## 实施单元

- [x] **单元 1：创建代码对抗性审阅智能体**

  **目标：** 定义用于代码 diff 的对抗性审阅者，通过构建故障场景来尝试破坏实现

  **需求：** R1、R3、R5、R6、R7

  **依赖：** 无

  **文件：**
  - 创建：`plugins/compound-engineering/agents/review/adversarial-reviewer.md`

  **方法：**
  遵循标准代码审阅智能体结构（身份、狩猎列表、置信度校准、抑制条件、输出格式）。关键区别在于 *hunting list* —— 这些不是要匹配的模式，而是 *场景构建技术*：

  1. **假设违反** —— 识别代码对其环境所做的假设（API 总是返回 JSON、配置总是已设置、队列从不为空、输入总是在范围内），并构建这些假设被破坏的场景。不同于 correctness-reviewer 在假设*给定*的情况下检查逻辑。
  2. **组合故障** —— 追踪跨组件边界的交互，其中每个组件单独正确但组合失败（顺序假设、共享状态突变、调用方与被调用方之间的契约不匹配）。不同于 correctness-reviewer 检查单个代码路径。
  3. **级联构建** —— 构建多步故障链："A 超时，导致 B 重试，压垮 C。" 不同于 reliability-reviewer 检查单个故障处理。
  4. **滥用案例** —— 找到看起来合法但导致不良结果的使用模式："用户提交这个 1000 次"、"请求在部署期间到达"、"两个用户同时编辑同一资源"。不是安全漏洞（security-reviewer），也不是性能反模式（performance-reviewer）—— 是涌现的异常行为。

  系统提示词中的自动缩放逻辑。智能体通过子智能体模板的 `{diff}` 变量接收完整原始 diff，通过 `{intent_summary}` 接收意图摘要。没有预先计算的大小元数据 —— 智能体从接收的内容中估计 diff 大小，并从自由文本意图摘要中提取风险信号（例如，"简化税务计算" = 低风险；"为支付提供商添加 OAuth2 流程" = 高风险）。

  - **快速**（<50 更改行）：仅假设违反扫描 —— 识别代码所做的 2-3 个假设以及它们是否可能被违反
  - **标准**（50-199 行）：+ 场景构建 + 滥用案例
  - **深度**（200+ 行 或 风险信号如身份验证/支付/数据突变）：+ 组合故障 + 级联构建 + 多轮

  抑制条件（不标记什么）：
  - 无跨组件影响的单个逻辑 bug（correctness-reviewer）
  - 已知漏洞模式如 SQL 注入、XSS（security-reviewer）
  - 单个缺失错误处理（reliability-reviewer）
  - 性能反模式如 N+1 查询（performance-reviewer）
  - 代码风格、命名、结构问题（maintainability-reviewer）
  - 测试覆盖缺口（testing-reviewer）
  - API 契约更改（api-contract-reviewer）

  **参考模式：**
  - `plugins/compound-engineering/agents/review/correctness-reviewer.md` — 最接近的结构类比
  - `plugins/compound-engineering/agents/review/reliability-reviewer.md` — 用于级联/故障链框架

  **测试场景：**
  - 智能体文件解析出有效的 YAML frontmatter（name、description、model、tools、color 字段存在）
  - 系统提示词包含所有 4 种狩猎技术及其具体描述
  - 置信度校准有 3 层，匹配 ce-review 阈值（0.80+、0.60-0.79、低于 0.60）
  - 抑制条件明确命名每个被委托领土的现有审阅者
  - 输出格式部分匹配标准 JSON 骨架，带有 `"reviewer": "adversarial"`
  - 自动缩放阈值记录在系统提示词中

  **验证：**
  - `bun run release:validate` 通过
  - 智能体文件遵循现有审阅智能体的确切章节顺序

---

- [x] **单元 2：创建文档对抗性审阅智能体**

  **目标：** 定义用于规划/需求文档的对抗性审阅者，挑战前提、假设和决策

  **需求：** R2、R3、R5、R6、R7

  **依赖：** 无

  **文件：**
  - 创建：`plugins/compound-engineering/agents/document-review/adversarial-reviewer.md`

  **方法：**
  遵循标准文档审阅智能体结构（身份、分析焦点、置信度校准、抑制条件）。分析技术：

  1. **前提挑战** —— 质疑所述问题是否真的是问题。"文档说 X 是目标 —— 但描述的需求实际上解决了 Y。到底是哪个？" 不同于 coherence-reviewer 在不质疑目标本身是否正确的情况下检查内部一致性。
  2. **假设浮现** —— 将未陈述的假设强制浮出水面。"这个计划假设 Z 总是成立。这在何处陈述？如果不成立会发生什么？" 不同于 feasibility-reviewer 在给定假设的情况下检查方法是否有效。
  3. **决策压力测试** —— 对于每个主要技术或范围决策："什么会让这是错误的选择？什么证据会证伪这个决策？" 不同于 scope-guardian 检查所述范围与所述目标之间的一致性，而非目标本身是否选择得当。
  4. **简化压力** —— "能验证这一点的最简单版本是什么？这个抽象是否物有所值？什么可以在不失去核心价值的情况下移除？" 不同于 scope-guardian 检查范围蔓延，而非范围内过度工程化。
  5. **替代盲区** —— "哪些方法未被考虑？为什么选择了这条路径而非明显的替代方案？" 不同于 feasibility-reviewer 评估提出的方法，而非遗留在桌上的选项。

  自动缩放逻辑。智能体通过子智能体模板的 `{document_content}` 变量接收完整文档文本，通过 `{document_type}` 接收文档类型（"requirements" 或 "plan"）。没有预先计算的字数或需求数 —— 智能体从内容中估计。风险信号来自文档内容本身（领域关键词、抽象提案、范围大小）。

  - **快速**（小文档，<1000 字或 <5 个需求）：仅前提检查 + 简化压力
  - **标准**（中等文档）：+ 假设浮现 + 决策压力测试
  - **深度**（大文档，>3000 字或 >10 个需求，或高风险领域如身份验证/支付/迁移）：+ 替代盲区 + 多轮

  抑制条件：
  - 内部矛盾或术语漂移（coherence-reviewer）
  - 技术可行性或架构冲突（feasibility-reviewer）
  - 范围-目标一致性或优先级依赖问题（scope-guardian-reviewer）
  - UI/UX 质量或用户流完整性（design-lens-reviewer）
  - 计划级别的安全影响（security-lens-reviewer）
  - 产品框架或商业论证（product-lens-reviewer）

  **参考模式：**
  - `plugins/compound-engineering/agents/document-review/scope-guardian-reviewer.md` — 最接近的结构类比（也挑战范围决策）
  - `plugins/compound-engineering/agents/document-review/feasibility-reviewer.md` — 用于假设相邻框架

  **测试场景：**
  - 智能体文件解析出有效的 YAML frontmatter（name、description、model 字段存在）
  - 系统提示词包含所有 5 种分析技术及其具体描述
  - 置信度校准有 3 层，匹配 document-review 阈值（0.80+、0.60-0.79、低于 0.50）
  - 抑制条件明确命名每个被委托领土的现有文档审阅者
  - 自动缩放阈值记录在系统提示词中
  - 没有输出格式部分（文档审阅智能体从子智能体模板获取输出契约）

  **验证：**
  - `bun run release:validate` 通过
  - 智能体文件遵循现有文档审阅智能体的结构惯例

---

- [x] **单元 3：将代码对抗性审阅智能体集成到 ce-review skill 中**

  **目标：** 在 ce-review 角色目录中将 adversarial-reviewer 注册为跨领域条件审阅者，并将选择逻辑添加到 skill 中

  **需求：** R4、R5

  **依赖：** 单元 1

  **文件：**
  - 修改：`plugins/compound-engineering/skills/ce-review/references/persona-catalog.md`
  - 修改：`plugins/compound-engineering/skills/ce-review/SKILL.md`

  **方法：**

  *角色目录：*
  将 `adversarial` 添加到跨领域条件层级表：
  ```
  | `adversarial` | `compound-engineering:review:adversarial-reviewer` | 当 diff >=50 更改行时选择，或触及身份验证、支付、数据突变、外部 API 集成或其他高风险领域时 |
  ```

  *Skill 选择逻辑（第 3 阶段）：*
  将 adversarial-reviewer 添加到条件选择中，激活规则如下：
  - diff 大小 >= 50 更改行（排除测试文件、生成文件、lockfile）
  - 或 diff 触及高风险领域：身份验证/授权、支付处理、数据突变/迁移、外部 API 集成、加密
  - 意图摘要传递给智能体以通知自动缩放深度（智能体决定快速/标准/深度，而非 skill）

  *宣布格式：*
  ```
  - adversarial -- 147 更改行跨越身份验证控制器和支付服务
  ```

  **参考模式：**
  - 角色目录跨领域条件表中 `security` 的列出方式
  - 第 3 阶段中 `reliability` 选择逻辑的描述方式

  **测试场景：**
  - 角色目录在跨领域条件表中有 adversarial，FQ 智能体名称正确
  - 选择逻辑引用大小阈值和风险领域触发器
  - 宣布格式匹配现有条件审阅者模式（`名称 -- 理由`）

  **验证：**
  - `bun run release:validate` 通过
  - 角色目录表在 markdown 预览中正确渲染

---

- [x] **单元 4：将文档对抗性审阅智能体集成到 document-review skill 中**

  **目标：** 在 document-review skill 中将 adversarial-reviewer 注册为带激活信号的条件审阅者

  **需求：** R4、R5

  **依赖：** 单元 2

  **文件：**
  - 修改：`plugins/compound-engineering/skills/document-review/SKILL.md`

  **方法：**

  将 adversarial-reviewer 添加到条件角色选择（第 1 阶段）中，激活信号如下：
  - 文档包含 >5 个不同的需求或实施单元
  - 文档做出带有陈述理由的明确架构或范围决策
  - 文档涵盖高风险领域（身份验证、支付、数据迁移、外部集成）
  - 文档提出新的抽象、框架或重要的架构模式

  宣布格式：
  ```
  - adversarial-reviewer -- 计划提出了一个跨越身份验证和支付的 8 个需求的新抽象层
  ```

  **参考模式：**
  - `scope-guardian-reviewer` 激活信号的列出方式（在 "activate when the document contains:" 下的项目符号）
  - `security-lens-reviewer` 激活信号引用领域关键词的方式

  **测试场景：**
  - 激活信号以与现有条件审阅者相同的格式列出
  - 宣布格式匹配现有模式
  - 如果 skill 记录了上限，则更新最大审阅者数量（当前最大 6 —— 现在可能 7）

  **验证：**
  - `bun run release:validate` 通过

---

- [x] **单元 5：更新插件元数据和文档**

  **目标：** 在插件 README 中更新智能体数量并记录新的对抗性审阅者

  **需求：** 无（内务整理）

  **依赖：** 单元 1-4

  **文件：**
  - 修改：`plugins/compound-engineering/README.md`（智能体数量，如有审阅者表则添加）
  - 修改：`.claude-plugin/marketplace.json`（如果它跟踪智能体数量）
  - 修改：`plugins/compound-engineering/.claude-plugin/plugin.json`（如果它跟踪智能体数量）

  **方法：**
  - 更新任何智能体数量引用（24 个代码审阅智能体 -> 25，6 个文档审阅智能体 -> 7）
  - 在任何智能体列表表中添加对抗性审阅者
  - 保持描述与智能体 frontmatter 描述一致

  **参考模式：**
  - 现有 README 列出智能体的格式
  - 之前添加智能体时如何更新元数据

  **测试场景：**
  - `bun run release:validate` 通过（这会验证 plugin.json 和实际文件之间的智能体数量匹配）
  - README 准确反映新的智能体数量

  **验证：**
  - `bun run release:validate` 无警告通过

## 系统级影响

- **交互图：** 对抗性智能体是通过子智能体模板派发的只读审阅者。它们不修改代码或文档。它们的发现以 unchanged 的方式进入现有合成流程（置信度门控、去重、路由）。
- **错误传播：** 如果对抗性智能体失败或返回无效 JSON，现有合成流程以处理任何审阅者失败的相同方式处理它 —— 审阅继续处理其他审阅者的发现。
- **Token 成本：** 对抗性审阅在激活时为每个流程增加一个额外的子智能体。自动缩放机制（快速/标准/深度）按产物大小比例限制 token 使用。在快速深度，智能体产生最小发现；在深度，它可能产生集合中最详细的发现。
- **与对抗性发现的去重行为：** ce-review 去重指纹是 `normalize(file) + line_bucket(line, ±3) + normalize(title)`。同一代码位置的对抗性发现和基于模式的发现通常会有不同的标题（例如，"API 假设 JSON 响应格式" vs. "API 响应上缺少空值检查"），因此 `normalize(title)` 防止了错误合并。这通过分析现有重叠区域（correctness vs. reliability 在同一 `rescue` 块，correctness vs. security 在参数解析行）得到确认 —— 标题组件足以区分真正不同的问题。Document-review 流程使用 `normalize(section) + normalize(title)`，由于粒度更粗，碰撞风险更低。对抗性智能体应使用独特的、面向场景的标题（例如，"级联：支付超时触发无界重试循环"），这些标题自然与基于模式的审阅者标题不同。
- **意图摘要交互：** 代码对抗性智能体接收意图摘要为 2-3 行自由文本（例如，"为支付提供商添加 OAuth2 流程。不得回归现有会话管理。"）。智能体用它检测自动缩放的风险信号 —— "auth"、"payment"、"migration" 等域关键词触发更深审阅。意图不是结构化数据，因此智能体必须启发式解析。这与今天所有其他审阅者接收意图的方式匹配。
- **集合动态：** 添加条件审阅者不会改变现有审阅者的行为。每个对抗性智能体中的抑制条件最小化上游重叠；去重指纹在合成时处理残余的偶然重叠。

## 风险与依赖

- **风险：噪声生成** —— 对抗性审阅本质上可能产生主观或推测性的发现。缓解：严格的置信度校准（0.80+ 的高置信度对抗性发现需要具有可追溯证据的具体构建场景）、明确的抑制条件，以及合成中现有的 0.60/0.50 置信度门控。
- **风险：尽管有抑制条件，审阅者仍可能重叠** —— 一些对抗性发现可能针对与 correctness 或 reliability 发现相同的代码位置。缓解：去重指纹的 `normalize(title)` 组件区分真正不同的问题（通过分析现有审阅者重叠区域确认）。对抗性智能体应使用自然与基于模式的标题不同的面向场景标题。
- **风险：自动缩放由提示词控制，而非程序化** —— 如果智能体忽略深度指导并在小 diff 上深入，没有程序化防护。这是插件中所有智能体行为的固有特性（没有现有智能体具有程序化深度控制）。缓解：置信度校准和抑制条件无论深度如何都限制发现数量；嘈杂的快速模式审阅仍会在合成时被 0.60 置信度门控。
- **依赖：现有合成流程处理新角色** —— `"reviewer": "adversarial"` 角色名是新的，但遵循相同的 JSON 契约。无需流程更改。

## 来源与参考

- 竞争分析：`~/Code/gstack/` 的 gstack 插件 —— `/codex`、`/plan-ceo-review`、`/plan-design-review`、`/plan-eng-review`、`/cso` skill 中的对抗性模式
- 现有智能体惯例：`plugins/compound-engineering/agents/review/correctness-reviewer.md`、`plugins/compound-engineering/agents/document-review/scope-guardian-reviewer.md`
- 角色目录：`plugins/compound-engineering/skills/ce-review/references/persona-catalog.md`
- 发现 schema：`plugins/compound-engineering/skills/ce-review/references/findings-schema.json`、`plugins/compound-engineering/skills/document-review/references/findings-schema.json`
