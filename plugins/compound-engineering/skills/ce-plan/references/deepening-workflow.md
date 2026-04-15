# Deepening Workflow

此文件包含置信度检查执行路径（5.3.3-5.3.7）。仅在 5.3.2 处的深化门槛判定需要深化时才加载它。

## 5.3.3 评分置信度缺口

使用清单优先、风险加权的评分方式。

对于每个部分，计算：
- **触发计数** - 适用的清单问题数量
- **风险加成** - 如果主题是高风险的，且该部分与该风险实质相关，则加 1
- **关键部分加成** - 对于 `Standard` 或 `Deep` 计划中的 `Key Technical Decisions`、`Implementation Units`、`System-Wide Impact`、`Risks & Dependencies` 或 `Open Questions`，加 1

当一个部分满足以下条件时，将其视为候选：
- 总计达到 **2+ 分**，或
- 在高风险领域达到 **1+ 分**，且该部分实质重要

只选择得分最高的 **2-5** 个部分。如果深化的是一个轻量级计划（高风险例外），上限为 **1-2** 个部分。

如果计划已经有一个 `deepened:` 日期：
- 如果得分相当，优先选择尚未被实质加强的部分
- 仅当已深化部分的得分仍明显高于其他替代项时，才重新访问它

**部分检查清单：**

**Requirements Trace**
- 需求模糊或与实现单元脱节
- 成功标准缺失或未在下游体现
- 单元没有明确推进所追溯的需求
- 原始需求没有被清晰继承

**Context & Research / Sources & References**
- 命名了相关的仓库模式，但从未在决策或实现单元中使用
- 引用的学习记录或参考资料没有实质性地塑造计划
- 高风险工作缺乏适当的外部或内部支撑
- 研究过于泛泛，没有与这个仓库或这个计划关联

**Key Technical Decisions**
- 决策被陈述但没有理由
- 理由没有解释权衡或拒绝的替代方案
- 决策没有回连到范围、需求或原始上下文
- 存在一个明显的设计分叉，但计划从未说明为何选择某条路径

**Open Questions**
- 产品阻碍被隐藏为假设
- 计划所属的问题被不正确地推迟到实现阶段
- 已解决的问题没有明确的仓库上下文、研究或原始决策依据
- 延迟项过于模糊，对后续没有用处

**High-Level Technical Design（当存在时）**
- 草图使用了错误的媒介来表达工作
- 草图包含实现代码而非伪代码
- 非规定性框架缺失或薄弱
- 草图没有连接到关键技术决策或实现单元

**High-Level Technical Design（当缺失时）** *（仅限 Standard 或 Deep 计划）*
- 工作涉及 DSL 设计、API 表面设计、多组件集成、复杂数据流或重度状态生命周期
- 如果有高层技术设计表示，关键技术决策将更容易验证
- 实现单元的 approach 部分过于单薄，高层技术设计可以提供上下文

**Implementation Units**
- 依赖顺序不明确或可能错误
- 在应该明确的地方缺少文件路径或测试文件路径
- 单元过大、过于模糊或被拆分成微步骤
- approach notes 过于单薄，或没有命名要遵循的模式
- 测试场景模糊（没有命名输入和预期输出）、跳过了适用的类别（例如，对于有失败模式的单元没有错误路径，对于跨层的单元没有集成场景），或与单元复杂度不成比例
- 承载功能的单元具有空白或缺失的测试场景（承载功能的单元需要实际的测试场景；`Test expectation: none` 标注仅对非承载功能的单元有效）
- 验证结果模糊或未表达为可观察的结果

**System-Wide Impact**
- 缺失受影响接口、回调、中间件、入口点或等价表面
- 失败传播探索不足
- 在相关的地方缺少状态生命周期、缓存或数据完整性风险
- 跨层工作的集成覆盖薄弱

**Risks & Dependencies / Documentation / Operational Notes**
- 风险被列出但没有缓解措施
- 在有需要时缺失推广、监控、迁移或支持影响
- 外部依赖假设薄弱或未说明
- 在明显适用的地方缺失安全、隐私、性能或数据风险

使用计划自身的 `Context & Research` 和 `Sources & References` 作为证据。如果这些部分引用了一个模式、学习记录或风险，但从未影响决策、实现单元或验证，则将其视为置信度缺口。

## 5.3.4 报告并分派定向研究

在分派智能体之前，报告正在加强哪些部分以及原因：

```text
Strengthening [section names] — [brief reason for each, e.g., "decision rationale is thin", "cross-boundary effects aren't mapped"]
```

对于每个选中的部分，选择最小的有用智能体集合。**不要**运行所有智能体。每个部分最多使用 **1-3 个智能体**，通常总共不超过 **8 个智能体**。

在 Task 调用中使用完全限定名的智能体名称。

**确定性的部分到智能体映射：**

**Requirements Trace / Open Questions 分类**
- `compound-engineering:workflow:spec-flow-analyzer` 用于缺失的用户流程、边界情况和交接缺口
- `compound-engineering:research:repo-research-analyst`（范围：`architecture, patterns`）用于基于仓库的模式、约定和实现现实检查

**Context & Research / Sources & References 缺口**
- `compound-engineering:research:learnings-researcher` 用于机构知识和过去已解决的问题
- `compound-engineering:research:framework-docs-researcher` 用于官方框架或库行为
- `compound-engineering:research:best-practices-researcher` 用于当前外部模式和行业指导
- 仅当历史依据或先例实质缺失时，才添加 `compound-engineering:research:git-history-analyzer`

**Key Technical Decisions**
- `compound-engineering:review:architecture-strategist` 用于设计完整性、边界和架构权衡
- 当决策需要超出仓库证据的外部支撑时，添加 `compound-engineering:research:framework-docs-researcher` 或 `compound-engineering:research:best-practices-researcher`

**High-Level Technical Design**
- `compound-engineering:review:architecture-strategist` 用于验证技术设计是否准确表达了预期方法并识别缺口
- `compound-engineering:research:repo-research-analyst`（范围：`architecture, patterns`）用于将技术设计建立在现有仓库模式和约定之上
- 当技术设计涉及 DSL、API 表面或可从外部验证中受益的模式时，添加 `compound-engineering:research:best-practices-researcher`

**Implementation Units / Verification**
- `compound-engineering:research:repo-research-analyst`（范围：`patterns`）用于具体文件目标、要遵循的模式和仓库特定的排序线索
- `compound-engineering:review:pattern-recognition-specialist` 用于一致性、重复风险和与现有模式的对齐
- 当排序依赖于用户流程或交接完整性时，添加 `compound-engineering:workflow:spec-flow-analyzer`

**System-Wide Impact**
- `compound-engineering:review:architecture-strategist` 用于跨边界影响、接口表面和架构连锁影响
- 添加与风险匹配的特定专家：
  - `compound-engineering:review:performance-oracle` 用于可扩展性、延迟、吞吐量和资源风险分析
  - `compound-engineering:review:security-sentinel` 用于认证、验证、攻击表面和安全边界审查
  - `compound-engineering:review:data-integrity-guardian` 用于迁移、持久状态安全、一致性和数据生命周期风险

**Risks & Dependencies / Operational Notes**
- 使用与实际风险匹配的专家：
  - `compound-engineering:review:security-sentinel` 用于安全、认证、隐私和攻击风险
  - `compound-engineering:review:data-integrity-guardian` 用于持久数据安全、约束和事务边界
  - `compound-engineering:review:data-migration-expert` 用于迁移现实性、回填和生产数据转换风险
  - `compound-engineering:review:deployment-verification-agent` 用于推广检查清单、回滚计划和发布验证
  - `compound-engineering:review:performance-oracle` 用于容量、延迟和扩展问题

**智能体提示词形状：**

对于每个选中的部分，传递：
- 当智能体支持范围调用时的上述范围前缀
- 一个简短的计划摘要
- 该部分的确切文本
- 为何选择该部分，包括哪些清单触发器被触发
- 计划深度和风险概况
- 一个需要回答的具体问题

指示智能体返回：
- 改变计划质量的发现
- 更强的理由、排序、验证、风险处理或参考
- 不要实现代码
- 不要 shell 命令

## 5.3.5 选择研究执行模式

使用最轻量但有效的模式：

- **Direct mode** - 默认。当选中的部分集合较小，且父级可以安全地内联读取智能体输出时使用。
- **Artifact-backed mode** - 仅当选中的研究范围足够大，内联返回会造成不必要的上下文压力时才使用。

证明 artifact-backed 模式合理性的信号：
- 超过 5 个智能体可能返回有意义的发现
- 选中的部分摘录足够长，在多个智能体输出中重复它们会是浪费
- 主题是高风险的，可能吸引 bulky source-backed 分析

如果 artifact-backed 模式没有明显必要，保持在 direct mode。

Artifact-backed 模式使用 `.context/compound-engineering/ce-plan/deepen/` 下的每次运行暂存目录。

## 5.3.6 运行定向研究

使用上述选择的执行模式并行启动选中的智能体。如果当前平台不支持并行分派，则改为顺序运行。分派时省略 `mode` 参数，以便应用用户配置的权限设置。

优先使用本地仓库和机构证据。仅当缺口无法从仓库上下文或已引用来源中负责任地填补时，才使用外部研究。

如果通过更仔细地阅读原始文档可以改进选中的部分，在分派外部智能体之前先这样做。

**Direct mode：** 让每个选中的智能体直接返回其发现给父级。保持返回负载聚焦：只保留最强的发现、重要的证据或来源、以及发现所暗示的具体计划改进。

**Artifact-backed mode：** 对于每个选中的智能体，指示它在暂存目录中写入一个紧凑的 artifact 文件，并只返回一个简短的完成摘要。每个 artifact 应包含：目标部分、选择原因、3-7 条发现、有来源支撑的理由、每条发现所暗示的具体计划变更。不要实现代码，不要 shell 命令。

如果 artifact 缺失或明显格式错误，重新运行该智能体或对该部分回退到 direct-mode 推理。

如果智能体输出冲突：
- 优先选择基于仓库和基于原始来源的证据，而非泛泛的建议
- 当冲突涉及库行为时，优先选择官方框架文档而非二手最佳实践总结
- 如果真实的权衡仍然存在，在计划中明确记录

## 5.3.6b 交互式发现审查（仅交互模式）

在自动模式下跳过此步骤 — 直接进入 5.3.7。

在交互模式下，在集成之前向用户展示每个智能体的发现。对于每个返回发现的智能体：

1. **总结智能体及其目标部分** — 例如，"architecture-strategist 审查了 Key Technical Decisions，发现："
2. **简洁地展示发现** — 用项目符号列出关键点，而不是原始智能体输出。包含足够的上下文让用户评估：智能体发现了什么、什么证据支持它、以及它暗示什么计划变更。
3. 当可用时，使用平台的阻塞式提问工具询问用户（参见交互方式）：
   - **接受** — 将这些发现集成到计划中
   - **拒绝** — 完全丢弃这些发现
   - **讨论** — 用户想在决定前讨论这些发现

如果用户选择"讨论"，就这些发现进行简短对话，然后重新询问，只提供接受/拒绝（第二次询问没有讨论选项）。用户无论如何都要做出明确选择。

当展示来自多个针对同一部分智能体的发现时，一次展示一个智能体，以便用户可以独立决策。不要在展示前合并来自不同智能体的发现。

在所有智能体都被审查后，只将接受的发现带入 5.3.7。

如果用户没有接受任何发现，报告"No findings accepted — plan unchanged."。如果使用了 artifact-backed 模式，在继续前清理暂存目录。然后直接进入第 5.4 阶段（跳过 document-review 和合成 — 计划未被修改）。这个仅交互模式的跳过不适用于自动模式；自动模式始终通过 5.3.7 和 5.3.8 进行。

如果接受了发现且计划被修改，正常通过 5.3.7 和 5.3.8 — document-review 作为变更的质量门槛。

## 5.3.7 合成并更新计划

只加强选中的部分。保持计划连贯并保留其整体结构。

**在交互模式下：** 只集成用户在 5.3.6b 中接受的发现。如果来自不同智能体的某些发现触及同一部分，连贯地调和它们，但不要重新引入被拒绝的发现。

允许的变更：
- 澄清或加强决策理由
- 收紧需求追溯或原始保真度
- 当排序薄弱时重新排序或拆分实现单元
- 添加缺失的模式引用、文件/测试路径或验证结果
- 在有依据的地方扩展系统范围影响、风险或推广处理
- 当证据支持变更时，在 `Resolved During Planning` 和 `Deferred to Implementation` 之间重新分类开放问题
- 当工作需要且当前表示薄弱时，加强、替换或添加 High-Level Technical Design 部分
- 当单元的 approach 不明显时，加强或添加每个单元的技术设计字段
- 当计划被实质改进时，在前言中添加或更新 `deepened: YYYY-MM-DD`

**不要**：
- 添加实现代码 — 不要 imports、精确方法签名或框架特定语法。允许伪代码草图和 DSL 语法
- 添加 git 命令、提交编排或精确的测试命令配方
- 到处添加泛泛的 `Research Insights` 子部分
- 从头重写整个计划
- 在没有明确提出的情况下发明新的产品需求、范围变更或成功标准

如果研究揭示了一个应该改变行为或范围的产品级模糊性：
- 不要在这里默默决定
- 将其记录在 `Open Questions` 下
- 如果缺口真正定义了产品，推荐 `ce:brainstorm`
