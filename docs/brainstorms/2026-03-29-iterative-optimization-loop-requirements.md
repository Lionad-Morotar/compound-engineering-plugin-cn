# 迭代优化循环 Skill — 需求头脑风暴

## 问题陈述

CE 拥有强大的知识复利（从过去工作中学习）和多智能体审查（质量关卡）能力，但缺少一种**指标驱动的迭代优化** skill——即定义一个可衡量的目标，搭建测量脚手架，然后运行自动化循环：尝试多种方法、测量每种方法、保留改进、收敛到最佳解决方案的模式。

### 启发示例

一个项目为大型开源仓库构建 issue/PR 聚类。目前只有约 20% 的 issue/PR 落在包含多个项目的聚类中。 suspected 可达到的目标是约 95%。要达到这一目标需要测试许多假设：

- 从噪声中提取信号（PR/issue 模板中的 boilerplate 使所有向量过于相似）
- 使用 issue-to-PR 链接作为新的聚类信号
- 调整相似度阈值
- 尝试不同的嵌入模型或分块策略
- 组合多种信号（文本相似度 + 链接图 + 标签重叠 + 作者模式）
- 在嵌入前对模板部分进行预过滤或归一化

没有任何一个假设能将指标从 20% 提升到 95%。它需要系统性的实验——尝试数十或数百种变体，测量每一种，并在成功的基础上继续构建。

## 领域分析

### Karpathy 的 AutoResearch（2026 年 3 月，21k+ stars）

最简单且最具影响力的模型。核心设计：

- **一个可变文件**（`train.py`）——智能体只编辑这个文件
- **一个不可变评估器**（`prepare.py`）——智能体不能触碰测量逻辑
- **一个指令文件**（`program.md`）——定义目标、约束、停止条件
- **一个指标**（`val_bpb`）——标量，越低越好
- **线性保留/回退循环**：修改 -> 提交 -> 运行 -> 测量 -> 如果有改进则保留，否则 `git reset`
- **历史记录**：`results.tsv` 累积所有实验结果；git 日志保留成功提交
- **结果**：2 天内 700 次实验，20 项发现的优化，约每小时 12 次实验

**优势**：极其简单。基于 git 的历史记录。易于理解和调试。
**劣势**：线性——无法同时探索多个方向。单一标量指标。无法回溯到早期有前景的状态。

### AIDE / WecoAI

- 在解决方案空间中进行**树搜索**——每个脚本是一个节点，大语言模型补丁产生子节点
- 可以回溯到任意先前节点并探索替代方案
- 在 MLE-Bench 上获得的 Kaggle 奖牌数是线性智能体的 4 倍
- 更复杂，但更擅长逃离局部最优

### Sakana AI Scientist v2

- **智能体树搜索**，支持并行实验执行
- 使用 VLM 反馈分析图表
- 自动生成论文并附带自动化同行评审
- 对于代码优化来说过于复杂，但展示了树结构探索的价值

### DSPy（Stanford）

- 针对大语言模型程序的自动化提示词/权重优化
- 贝叶斯优化（MIPROv2）、迭代反馈（GEPA）、坐标上升（COPRO）
- 表明不同的优化策略适合不同的问题形态

### 现有的 Claude Code AutoResearch 分支

- `uditgoenka/autoresearch` — 将该模式打包为 Claude Code skill
- `autoexp` — 泛化为任何具有可量化指标的项目
- 多个团队报告在一夜之间经过 30-70 次迭代后获得 50-80% 的改进

## 关键设计决策

### 1. 线性 vs. 树搜索

| 方法 | 优点 | 缺点 |
|---|---|---|
| 线性（autoresearch） | 简单、易于理解、基于 git | 无法探索多个方向、陷入局部最优 |
| 树搜索（AIDE） | 可回溯、探索替代方案 | 状态管理更复杂、更难审查 |
| 混合：线性 + 手动分支点 | 兼具两者优势——简单为默认，用户决定何时分叉 | 分叉需要用户交互 |

**建议**：默认从线性保留/回退（Karpathy 模型）开始。添加可选的"分支点"支持，用户可以快照当前最佳状态并启动新的探索方向。每个方向有自己的分支。这样核心循环保持简单，同时在需要时允许多方向探索。

### 2. 测量什么——三层指标架构

AutoResearch 使用单一标量指标（val_bpb）。当你拥有明确 ground truth 的目标函数时，这很有效。大多数现实世界的优化问题并非如此——尤其是当输出质量需要人类判断时。

**关键洞察**：硬性标量指标往往并非正确的优化目标。对于聚类，"更大的聚类"本身并不更好。"更少的单例"本身也不更好。一个单例率为 35% 但每个聚类都具有一致性的解决方案，胜过单例率为 5% 但聚类质量糟糕的解决方案。硬性指标用于捕捉*退化*解决方案；*质量*需要判断力。

**三层结构**：

1. **退化情况关卡**（硬性、廉价、完全自动化）：
   - 在昂贵的评估之前拦截明显损坏的解决方案
   - 示例："所有项目在一个聚类中"（退化合并）、"全部为单例"（退化拆分）、"运行时间 > 10 分钟"（性能回退）
   - 这些是快速的布尔检查：通过/失败。如果任何关卡失败，实验立即回退，无需运行昂贵的评审
   - 将它们视为"合理性检查"而非"优化目标"

2. **大语言模型作为评审的质量分数**（实际的优化目标）：
   - 对于质量需要判断力的问题，这才是主要指标
   - 通过分层抽样控制成本（非穷尽式）
   - 产生一个循环可以优化的标量分数
   - 可以包含多个维度（一致性、粒度、完整性）
   - 详见下方设计

3. **诊断信息**（用于理解，不作为关卡依据）：
   - 分布统计、计数、直方图
   - 有助于理解评审分数*为何*变化
   - 示例：中位聚类大小、单例百分比、最大聚类大小、聚类数量
   - 记录在实验记录中，但从不用于保留/回退决策

**何时使用哪种配置**：

| 问题类型 | 退化关卡 | 主要指标 | 示例 |
|---|---|---|---|
| 存在目标函数 | 有 | 硬性指标（标量） | 构建时间、测试通过率、API 延迟 |
| 质量需要判断力 | 有 | 大语言模型评审分数 | 聚类质量、搜索相关性、内容生成 |
| 混合 | 有 | 硬性指标 + 大语言模型评审作为护栏 | 延迟（优化）+ 响应质量（不可下降） |

**建议**：支持全部三层。用户声明主要优化目标是硬性指标还是大语言模型评审分数。退化关卡始终先运行（廉价）。评审仅在通过关卡的实验上运行。

### 3. 智能体可以编辑什么

AutoResearch 将智能体限制在一个文件中。这很优雅，但对大多数软件项目来说过于局限。

**建议**：定义一个明确的可变文件/目录白名单和一个明确的黑名单（测量脚手架、测试夹具、评估数据）。智能体在白名单范围内操作。测量脚手架是不可变的——智能体不能通过改变测量方式来操纵指标。

### 4. 测量脚手架优先

这一点至关重要，也是它与"仅仅循环运行代码"的区别所在：

1. **定义测量规范**在开始任何优化之前
2. **构建并验证测量脚手架**——确保它能产生可靠、可复现的结果
3. **建立基线**——在现有代码上运行脚手架以获得起始指标
4. 然后才进入优化循环

**建议**：将其作为一个硬性阶段关卡。在测量脚手架通过验证检查（成功运行、产生预期的指标类型、基线已记录）之前，skill 拒绝进入优化循环。

### 5. 历史与记忆

跨迭代记住的内容：

- **结果日志**：每次实验的指标、假设和结果（保留/回退）
- **Git 历史**：成功实验是提交；分支被保留
- **假设日志**：尝试了什么、为什么、学到了什么——防止重试失败的方法
- **策略演进**：随着智能体了解什么有效，它应该调整探索策略

**建议**：一个结构化的实验日志（YAML 或 JSON），捕获：迭代编号、假设、所做的更改、改进前后的指标、结果（保留/回退/错误）和学习。智能体在提出下一个假设之前阅读此日志。所有保留实验的 Git 分支都会被保留。

### 6. 运行时长

- AutoResearch 是"无限运行直到手动停止"
- 现实需求：时间预算、迭代预算、指标目标，或"连续 N 次无改进则停止"

**建议**：支持多种停止条件（任意一个触发即停止）：
- 达到目标指标
- 最大迭代次数
- 最大 wall-clock 时间
- 连续 N 次无改进
- 手动停止（用户中断）

### 7. 并行性

AutoResearch 是单线程的。AIDE 和 AI Scientist 运行并行实验。对于 CE：

- **第一阶段（v1）**：单线程线性循环。简单、可调试、与 git worktree 兼容。
- **第二阶段（未来）**：使用多个 worktree 或 Codex sandbox 进行并行实验。每个实验相互独立。

**建议**：从单线程开始。设计实验日志和分支模型以支持未来的并行性。

### 8. 与现有 CE Skill 的集成

优化循环应与现有的 CE 能力组合：

- **`/ce:ideate`** 或 **`/ce:brainstorm`** 生成初始假设空间
- **learnings researcher** 检查是否以前做过类似的优化
- **`/ce:compound`** 在循环结束后将获胜策略捕获为机构知识
- **`/ce:review`** 可选地在最终获胜 diff 合并前对其运行

## 提议的 Skill：`/ce-optimize`

### 工作流阶段

```
Phase 0: 设置
  |-- 读取/创建优化规范（目标指标、护栏、可变文件、约束）
  |-- 搜索 learnings 以查找先前的相关优化尝试
  '-- 验证规范完整性

Phase 1: 测量脚手架（硬性关卡 - 用户必须在进入 Phase 2 前批准）
  |-- 如果用户提供脚手架：
  |     |-- 审查文档（如果无文档则记录用法）
  |     |-- 针对当前实现运行一次脚手架
  |     '-- 与用户确认基线测量准确
  |-- 如果智能体构建脚手架：
  |     |-- 构建测量脚手架（不可变评估器）
  |     |-- 运行验证：脚手架执行成功，产生预期的指标类型
  |     '-- 建立基线指标
  |-- 并行就绪探测：
  |     |-- 检查硬编码端口 -> 通过环境变量参数化
  |     |-- 检查共享数据库文件（SQLite 等）-> 规划复制策略
  |     |-- 检查共享外部服务 -> 警告用户
  |     |-- 检查独占资源需求（GPU 等）
  |     '-- 生成 parallel_readiness 评估
  |-- 稳定性验证（如果 mode: repeat）：
  |     |-- 运行脚手架 repeat_count 次
  |     |-- 验证方差在 noise_threshold 范围内
  |     '-- 确认聚合方法产生稳定的基线
  '-- 关卡：向用户展示基线 + 并行就绪情况。未经批准拒绝继续。

Phase 2: 假设生成 + 依赖项批准
  |-- 分析问题空间（阅读代码、理解当前方法）
  |-- 生成初始假设列表（智能体 + 可选 /ce:ideate）
  |-- 按预期影响和可行性排序
  |-- 识别所有计划假设中的新依赖项
  |-- 展示依赖项列表以批量批准
  '-- 记录假设待办事项（每个假设带有依赖项批准状态）

Phase 3: 优化循环（以并行批次重复）
  |-- 选择一批假设（batch_size = min(待办事项, max_concurrent)）
  |     '-- 优先多样性：每批混合不同类别的假设
  |-- 对批次中的每个实验（默认并行）：
  |     |-- 创建 worktree 或 Codex sandbox
  |     |-- 复制共享资源（数据库文件、数据文件）
  |     |-- 应用参数化（端口、环境变量）
  |     |-- 实现假设（在可变范围内）
  |     |-- 运行测量脚手架（遵循稳定性配置）
  |     '-- 收集指标 + diff
  |-- 等待批次完成
  |-- 评估结果：
  |     |-- 按主要指标改进排序
  |     |-- 通过护栏过滤（拒绝任何违规的）
  |     |-- 如果最佳 > 当前：保留（合并到优化分支）
  |     |-- 如果最佳有未批准的依赖项：标记为 deferred_needs_approval
  |     '-- 其他所有：回退（记录结果，清理 worktree）
  |-- 处理未批准的依赖项：
  |     '-- 搁置，不阻塞流程，在末尾批量询问或检查点询问
  |-- 用所有结果（保留 + 回退）更新实验日志
  |-- 重新基线化：剩余假设针对新的最佳进行评估
  |-- 基于本批次的学习生成新假设
  |-- 检查停止条件
  '-- 下一批次

Phase 4: 收尾
  |-- 展示需要依赖项批准的延迟假设（如果有）
  |-- 总结结果：基线 -> 最终指标、总迭代次数、保留的改进
  |-- 保留所有实验分支以供参考
  |-- 可选地在累积 diff 上运行 /ce:review
  |-- 可选地运行 /ce:compound 将获胜策略捕获为 learning
  '-- 向用户报告
```

### 优化规范文件格式

详见下方"已解决的设计决策"中的"更新后的规范文件格式"，包含并行执行和稳定性配置的完整规范。

### 实验日志格式

```yaml
# .context/compound-engineering/optimize/experiment-log.yaml
spec: "improve-issue-clustering"

baseline:
  timestamp: "2026-03-29T10:00:00Z"
  gates:
    largest_cluster_pct: 0.02
    singleton_pct: 0.79
    cluster_count: 342
    runtime_seconds: 45
  diagnostics:
    singleton_pct: 0.79
    median_cluster_size: 2
    cluster_count: 342
    avg_cluster_size: 2.8
    p95_cluster_size: 7
  judge:
    mean_score: 3.1
    pct_scoring_4plus: 0.33
    mean_distinct_topics: 1.8
    singleton_false_negative_pct: 0.45   # 45% of sampled singletons should be clustered
    sample_seed: 42
    judge_cost_usd: 0.42

experiments:
  - iteration: 1
    batch: 1
    hypothesis: "Remove PR template boilerplate before embedding to reduce noise"
    category: "signal-extraction"
    changes:
      - file: "src/preprocessing/text_cleaner.py"
        summary: "Added template detection and removal using common PR template patterns"
    gates:
      largest_cluster_pct: 0.03
      singleton_pct: 0.62
      cluster_count: 489
      runtime_seconds: 48
    gates_passed: true
    diagnostics:
      singleton_pct: 0.62
      median_cluster_size: 3
      cluster_count: 489
      avg_cluster_size: 3.4
    judge:
      mean_score: 3.8
      pct_scoring_4plus: 0.57
      mean_distinct_topics: 1.4
      singleton_false_negative_pct: 0.31
      judge_cost_usd: 0.38
    outcome: "kept"
    primary_delta: "+0.7"       # mean_score: 3.1 -> 3.8
    learnings: "Template removal significantly improved coherence. Clusters now group by actual issue content rather than shared boilerplate. Singleton rate dropped 17pp."
    commit: "abc123"

  - iteration: 2
    batch: 1                    # same batch as iteration 1 (ran in parallel)
    hypothesis: "Lower similarity threshold from 0.85 to 0.75"
    category: "clustering-algorithm"
    changes:
      - file: "config/clustering.yaml"
        summary: "Changed similarity_threshold from 0.85 to 0.75"
    gates:
      largest_cluster_pct: 0.08
      singleton_pct: 0.35
      cluster_count: 210
      runtime_seconds: 47
    gates_passed: true
    diagnostics:
      singleton_pct: 0.35
      median_cluster_size: 5
      cluster_count: 210
    judge:
      mean_score: 2.4
      pct_scoring_4plus: 0.13
      mean_distinct_topics: 3.1   # clusters covering too many unrelated topics
      singleton_false_negative_pct: 0.12
      judge_cost_usd: 0.41
    outcome: "reverted"
    primary_delta: "-0.7"       # mean_score: 3.1 -> 2.4
    learnings: "Lower threshold pulled in more items but destroyed coherence. Clusters became grab-bags. The hard metrics looked good (fewer singletons!) but judge correctly identified the quality drop. Validates that singleton_pct alone is a misleading optimization target."

  - iteration: 3
    batch: 2                    # new batch, runs on top of iteration 1's changes
    hypothesis: "Use issue-to-PR link graph as additional clustering signal"
    category: "graph-signals"
    changes:
      - file: "src/clustering/signals.py"
        summary: "Added link-graph signal extraction from issue-PR references"
      - file: "src/clustering/merger.py"
        summary: "Combined text similarity with link-graph signal using weighted average"
    gates:
      largest_cluster_pct: 0.04
      singleton_pct: 0.48
      cluster_count: 520
      runtime_seconds: 52
    gates_passed: true
    diagnostics:
      singleton_pct: 0.48
      median_cluster_size: 3
      cluster_count: 520
    judge:
      mean_score: 4.1
      pct_scoring_4plus: 0.70
      mean_distinct_topics: 1.2
      singleton_false_negative_pct: 0.22
      judge_cost_usd: 0.39
    outcome: "kept"
    primary_delta: "+0.3"       # mean_score: 3.8 -> 4.1 (from iteration 1 baseline)
    learnings: "Link graph is a strong complementary signal. Issues referencing the same PR are almost always related. Judge scores jumped — 70% of clusters now score 4+. Singleton false negatives dropped further."
    commit: "def456"

  - iteration: 4
    batch: 2
    hypothesis: "Add scikit-learn HDBSCAN for hierarchical density clustering"
    category: "clustering-algorithm"
    changes: []
    gates_passed: false         # not evaluated — deferred
    outcome: "deferred_needs_approval"
    deferred_reason: "Requires unapproved dependency: scikit-learn"
    learnings: "Set aside for batch approval at end of loop."

best:
  iteration: 3
  judge:
    mean_score: 4.1
    pct_scoring_4plus: 0.70
  total_judge_cost_usd: 1.60   # running total across all experiments
```

## 假设生成策略

对于聚类示例，智能体应该探索以下类型的假设空间：

### 信号提取
- 在嵌入前移除 PR/issue 模板 boilerplate
- 仅提取用户撰写的文本（去除自动生成部分）
- 标题权重高于正文
- 使用提到的代码片段/文件路径作为信号
- 将错误消息和堆栈跟踪作为高信号特征提取

### 基于图的信号
- Issue-to-PR 链接（引用同一 PR 的 issue 是相关的）
- Issue 之间的交叉引用（`#123` 提及）
- 作者模式（同一作者提交类似 issue）
- 标签共现
- 里程碑/项目看板分组

### 嵌入与相似度
- 尝试不同的嵌入模型（不同的大小/质量权衡）
- 在嵌入前对长 issue 进行分块 vs. 截断 vs. 摘要
- 多种相似度信号的加权组合
- 非对称相似度（issue-to-PR vs. issue-to-issue）

### 聚类算法
- 调整相似度阈值（按信号或综合）
- 尝试层次聚类 vs. 基于图的社区检测
- 两阶段：粗聚类然后拆分/合并细化
- 最小聚类大小约束
- 处理真正不应聚类的异常 issue

### 预处理
- 归一化 markdown 格式
- 聚类前对几乎相同的 issue 去重
- 语言检测和多语言仓库的翻译
- 时间衰减加权（近期 issue 权重更高）

## 已解决的设计决策

### D1: 测量脚手架所有权 -> 已决定：智能体构建，用户验证

智能体在 Phase 1 中构建测量脚手架并针对当前实现进行评估。如果用户提供现有脚手架，智能体记录如何使用（或审查现有文档），运行一次，并确认基线测量准确。无论哪种方式，用户在循环开始前审查并批准。这是一个硬性关卡。

### D2: 不稳定指标 -> 已决定：用户可配置，默认稳定

规范支持 `stability` 块：

```yaml
measurement:
  command: "python evaluate.py"
  stability:
    mode: "stable"          # default: run once, trust the result
    # mode: "repeat"        # run N times, aggregate
    # repeat_count: 5       # how many runs
    # aggregation: "median" # median | mean | min | max | custom
    # noise_threshold: 0.02 # improvement must exceed this to count
```

当 `mode: repeat` 时，脚手架运行 `repeat_count` 次。`aggregation` 函数将结果缩减为每个指标的单一值。`noise_threshold` 防止接受噪声 floor 内的改进。默认是 `stable`——运行一次，信任它。

### D3: 新依赖项 -> 已决定：预期内的预先批准，意外情况延迟

在 Phase 2（假设生成）期间，智能体概述所有计划变体中预期的新依赖项并预先获得批量批准。如果循环中的某个实验发现需要未批准的依赖项，智能体：
1. 将该假设搁置（在实验日志中标记为 `deferred_needs_approval`）
2. 继续处理不需要新依赖项的其他假设
3. 在循环结束时（或用户检查点时），展示延迟的假设及其依赖项要求以批量批准
4. 如果获得批准，这些假设进入下一迭代批次

这防止了长时间无人值守运行期间因交互式批准而阻塞流程。

### D4: 大语言模型作为评审 -> 已决定：v1 中包含（通过抽样控制成本）

大语言模型作为评审对于质量需要判断力的问题至关重要——它通常是*实际的*优化目标，而非锦上添花。硬性指标能捕捉退化情况，但无法告诉你聚类是否一致或搜索结果是否相关。

**通过分层抽样控制成本**：
- 不要评审每个输出项——抽取一个有代表性的集合
- 分层抽样确保覆盖边缘情况（小聚类、大聚类、单例）
- 默认：每次评估约 30 个样本（可配置）
- 每次评审调用约 $0.01-0.03，30 个样本 = 每次实验约 $0.30-0.90
- 100 次实验总计 = $30-90——可管理

**抽样策略**：
```yaml
judge:
  sample_size: 30
  stratification:
    - bucket: "small"       # 2-3 items
      count: 10
    - bucket: "medium"      # 4-10 items
      count: 10
    - bucket: "large"       # 11+ items
      count: 10
  # For singletons: sample 10 and ask "should any of these be in a cluster?"
  singleton_sample: 10
```

**基于评分标准的打分**（用户定义，按问题）：
```yaml
judge:
  rubric: |
    Rate this cluster 1-5:
    - 5: All items clearly about the same issue/feature
    - 4: Strong theme, minor outliers
    - 3: Related but covers 2-3 sub-topics
    - 2: Weak connection
    - 1: Unrelated items grouped together

    Also answer:
    - How many distinct sub-topics does this cluster represent?
    - Should any items be removed from this cluster?

  scoring:
    primary: "mean_score"          # mean of 1-5 ratings
    secondary: "pct_scoring_4plus" # % of samples scoring 4 or 5
    output_format: "json"          # {"score": 4, "distinct_topics": 1, "remove_items": []}
```

**评审执行顺序**：
1. 运行退化情况关卡（快速、免费）——拒绝明显损坏的解决方案
2. 运行硬性指标（快速、免费）——收集诊断信息
3. 仅当关卡通过时：在抽样输出上运行大语言模型评审（慢、花钱）
4. 保留/回退决策使用评审分数作为主要指标

**评审一致性**：
- 尽可能在实验间使用相同的样本索引（相同的随机种子）
- 这减少了样本方差带来的噪声——你在比较不同运行中的相同聚类
- 当输出结构变化时（聚类数量不同），重新抽样但记录种子变化

**评审模型选择**：
- 默认：Haiku（快速、便宜、足以应对基于评分标准的打分）
- 选项：Sonnet 用于细微判断（2-3 倍成本）
- 评审提示词是不可变测量脚手架的一部分——智能体不能修改它

**单例评估**（不明显的情况）：
- 低单例率并非自动就是好的。高单例率也并非自动就是坏的。
- 抽取单例并询问评审："鉴于这些其他聚类，这个项目应该属于其中之一吗？哪一个？还是它确实是独特的？"
- 这能捕捉假阴性聚类（应该聚类但没有的项目）并验证真正的单例

### D5: Codex 支持 -> 已决定：从 v1 开始包含

基于 compound-engineering 插件中 PR #364/#365 的模式：

**调度模式**：将实验提示词写入临时文件，通过 stdin 管道传给 `codex exec`：
```bash
cat /tmp/optimize-exp-XXXXX.txt | codex exec --skip-git-repo-check - 2>&1
```

**安全姿态**：用户每会话选择一次（与 ce-work-beta 相同）：
- 工作区写入（`--full-auto`）
- 完全访问（`--dangerously-bypass-approvals-and-sandbox`）

**结果收集**：在 `codex exec` 完成后检查工作目录 diff。没有结构化结果格式——Codex 写入文件，编排器读取 diff 并运行测量脚手架。

**护栏**：
- 检查 `CODEX_SANDBOX` / `CODEX_SESSION_ID` 环境变量以防止递归委托
- 连续 3 次委托失败自动为剩余实验禁用 Codex
- 编排器保留对 git 操作、测量和保留/回退决策的控制权

### D6: 并行执行 -> 已决定：默认并行

实验默认并行运行。如果被测系统需要，用户可以指定串行执行。该 skill 主动探测并行性阻塞因素。

详见下方的完整并行执行设计。

---

## 并行执行设计

### 默认：并行实验

优化循环同时调度多个实验，除非用户明确要求串行执行。这是主要的吞吐量杠杆——并行运行 4-8 个实验 vs. 一次 1 个意味着每小时多 4-8 倍的迭代次数。

### 隔离策略

每个并行实验需要完整的文件系统隔离。两种机制，每会话可选择：

**本地 worktree**（默认）：
```
.claude/worktrees/optimize-exp-001/   # full repo copy
.claude/worktrees/optimize-exp-002/
.claude/worktrees/optimize-exp-003/
```
- 通过 `git worktree add` 创建，每个实验有唯一分支
- 每个 worktree 获得自己的共享资源副本（见下文）
- 测量后清理：保留的实验合并到优化分支，回退的实验移除其 worktree

**Codex sandbox**（可选加入）：
- 每个实验作为独立的 `codex exec` 调用进行调度
- Codex 提供内置的文件系统隔离
- 编排器在完成后收集 diff
- 最适合最大化并行性（没有本地资源限制）

**混合**（未来）：
- 使用 Codex 进行实现，本地 worktree 进行测量
- 当测量需要本地资源时很有用（GPU、特定硬件、大型数据集）

### 并行性阻塞因素检测（Phase 1）

在 Phase 1（测量脚手架）期间，skill 主动探测常见的并行性阻塞因素：

**端口冲突**：
- 运行测量脚手架并检查它是否绑定到固定端口
- 在配置和代码中搜索硬编码端口号
- 如果找到：通过环境变量参数化（例如 `PORT=0` 表示随机，或 `BASE_PORT + experiment_index`）
- 添加到规范：`parallel.port_strategy: "parameterized"` 及环境变量名称

**共享数据库文件**：
- 检查 SQLite 数据库、本地基于文件的存储
- 如果找到：每个实验在其 worktree 中获得数据库的副本
- 清理：测量后移除副本
- 添加到规范：`parallel.shared_files: ["data/clusters.db"]` 及复制策略

**共享外部服务**：
- 检查系统是否写入共享外部数据库、API 或队列
- 如果找到：警告用户，建议串行模式或测试数据库隔离
- 除非用户确认隔离，否则这是并行的硬性阻塞因素

**资源竞争**：
- 检查 GPU 使用、大内存需求
- 如果系统需要独占访问某个资源，则需要串行模式
- 添加到规范：`parallel.exclusive_resources: ["gpu"]`

**检测输出**：Phase 1 生成 `parallel_readiness` 评估：
```yaml
parallel:
  mode: "parallel"            # parallel | serial | user-decision
  max_concurrent: 4           # default, adjustable
  blockers_found: []          # or list of issues
  mitigations_applied:
    - type: "port_parameterization"
      env_var: "EVAL_PORT"
      strategy: "base_port_plus_index"
      base: 9000
    - type: "database_copy"
      source: "data/clusters.db"
      strategy: "copy_per_worktree"
  blockers_unresolved: []     # these force serial unless user resolves
```

### 并行循环机制

```
Orchestrator (main branch)
  |
  |-- Batch N experiments from hypothesis backlog
  |     (batch_size = min(backlog_size, max_concurrent))
  |
  |-- For each experiment in batch (parallel):
  |     |-- Create worktree / Codex sandbox
  |     |-- Copy shared resources (DB files, etc.)
  |     |-- 应用参数化（端口、环境变量）
  |     |-- Implement hypothesis (agent edits mutable files)
  |     |-- Run measurement harness
  |     |-- Collect metrics + diff
  |     |-- Clean up shared resource copies
  |
  |-- Wait for all experiments in batch to complete
  |
  |-- 评估结果：
  |     |-- 按主要指标改进排序
  |     |-- Filter by guard rails
  |     |-- Select best experiment that passes all guards
  |     |-- If best > current best: KEEP (merge to optimization branch)
  |     |-- All others: REVERT (remove worktrees, log results)
  |     |-- If none improve: log all results, advance to next batch
  |
  |-- Update experiment log with all results (kept + reverted)
  |-- Update hypothesis backlog based on learnings from ALL experiments
  |-- 检查停止条件
  |-- Next batch
```

### 支持并行的保留/回退

在并行实验中，多个实验可能改进了指标但相互冲突（它们以不兼容的方式修改了相同文件）。解决策略：

1. **不重叠的更改**：如果最佳实验的更改与第二佳实验不重叠，考虑同时保留两者（顺序合并，合并后重新测量以确认）
2. **重叠的更改**：只保留最佳的。将第二佳记录为"有前景但与实验 N 冲突"，以便将来可能在新基线上重试
3. **重新基线化**：在保留任何实验后，批次中所有被回退的剩余实验都在心理上针对新基线重新测量——它们的假设回到待办事项中以供可能的重试

### 实验提示词模板（用于 Codex 调度）

```markdown
# Optimization Experiment #{iteration}

## Context
You are running experiment #{iteration} for optimization target: {spec.name}
Current best metrics: {current_best_metrics}
Baseline metrics: {baseline_metrics}

## Your Hypothesis
{hypothesis.description}

## What To Change
Modify ONLY files in the mutable scope:
{spec.scope.mutable}

DO NOT modify:
{spec.scope.immutable}

## Constraints
{spec.constraints}
{approved_dependencies}

## Previous Experiments (for context)
{recent_experiment_summaries}

## Instructions
1. Implement the hypothesis
2. Do NOT run the measurement harness (orchestrator handles this)
3. Do NOT commit (orchestrator handles this)
4. Run `git diff --stat` when done so the orchestrator can see your changes
```

### 并发限制

```yaml
parallel:
  max_concurrent: 4           # default for local worktrees
  # max_concurrent: 8         # default for Codex (no local resource limits)
  codex_rate_limit: 10        # max Codex invocations per minute
  worktree_cleanup: "immediate"  # or "batch" (clean up after full batch)
```

---

## 更新后的规范文件格式

### 示例 A：硬性指标为主（构建性能、测试通过率）

```yaml
# .context/compound-engineering/optimize/spec.yaml
name: "reduce-build-time"
description: "Reduce CI build time while maintaining test pass rate"

metric:
  primary:
    type: "hard"               # hard | judge
    name: "build_time_seconds"
    direction: "minimize"
    baseline: null             # filled by Phase 1
    target: 60                 # optional target to stop at

  degenerate_gates:            # fast boolean checks, run first
    - name: "test_pass_rate"
      check: ">= 1.0"         # all tests must pass
    - name: "build_exits_zero"
      check: "== true"

  diagnostics:
    - name: "cache_hit_rate"
    - name: "slowest_step"
    - name: "total_test_count"

measurement:
  command: "python evaluate.py"
  timeout_seconds: 600
  output_format: "json"
  stability:
    mode: "stable"
```

### 示例 B：大语言模型评审为主（聚类质量、搜索相关性）

```yaml
# .context/compound-engineering/optimize/spec.yaml
name: "improve-issue-clustering"
description: "Improve coherence and coverage of issue/PR clusters"

metric:
  primary:
    type: "judge"
    name: "cluster_coherence"
    direction: "maximize"
    baseline: null
    target: 4.2               # mean judge score (1-5 scale)

  degenerate_gates:            # cheap checks that reject obviously broken solutions
    - name: "largest_cluster_pct"
      description: "% of all items in the single largest cluster"
      check: "<= 0.10"        # if >10% of items are in one cluster, it's degenerate
    - name: "singleton_pct"
      description: "% of items that are singletons"
      check: "<= 0.80"        # if >80% singletons, clustering isn't working at all
    - name: "cluster_count"
      check: ">= 10"          # fewer than 10 clusters for 18k items is degenerate
    - name: "runtime_seconds"
      check: "<= 600"

  diagnostics:                 # logged for understanding, never gated on
    - name: "singleton_pct"    # note: same metric can be diagnostic AND gate
    - name: "median_cluster_size"
    - name: "cluster_count"
    - name: "avg_cluster_size"
    - name: "p95_cluster_size"

  judge:
    model: "haiku"             # haiku (cheap) | sonnet (nuanced)
    sample_size: 30
    stratification:
      - bucket: "small"       # 2-3 items per cluster
        count: 10
      - bucket: "medium"      # 4-10 items
        count: 10
      - bucket: "large"       # 11+ items
        count: 10
    singleton_sample: 10       # also sample singletons to check false negatives
    sample_seed: 42            # fixed seed for cross-experiment consistency
    rubric: |
      Rate this cluster 1-5:
      - 5: All items clearly about the same issue/feature
      - 4: Strong theme, minor outliers
      - 3: Related but covers 2-3 sub-topics
      - 2: Weak connection
      - 1: Unrelated items grouped together

      Also answer in JSON:
      - "score": your 1-5 rating
      - "distinct_topics": how many distinct sub-topics this cluster represents
      - "outlier_count": how many items don't belong
    singleton_rubric: |
      This item is currently a singleton (not in any cluster).
      Given the cluster titles listed below, should this item be in one of them?

      Answer in JSON:
      - "should_cluster": true/false
      - "best_cluster_id": cluster ID it belongs in (or null)
      - "confidence": 1-5 how confident you are
    scoring:
      primary: "mean_score"              # what the loop optimizes
      secondary:
        - "pct_scoring_4plus"            # % of samples scoring 4+
        - "mean_distinct_topics"         # lower is better (tighter clusters)
        - "singleton_false_negative_pct" # % of sampled singletons that should be clustered

measurement:
  command: "python evaluate.py"          # outputs JSON with gate + diagnostic metrics
  timeout_seconds: 600
  output_format: "json"
  stability:
    mode: "stable"

scope:
  mutable:
    - "src/clustering/"
    - "src/preprocessing/"
    - "config/clustering.yaml"
  immutable:
    - "evaluate.py"
    - "tests/fixtures/"
    - "data/"

execution:
  mode: "parallel"
  backend: "worktree"
  max_concurrent: 4
  codex_security: null

parallel:
  port_strategy: null
  shared_files: ["data/clusters.db"]
  exclusive_resources: []

dependencies:
  approved: []

constraints:
  - "Do not change the output format of clusters"
  - "Preserve backward compatibility with existing cluster consumers"

stopping:
  max_iterations: 100
  max_hours: 8
  plateau_iterations: 10
  target_reached: true
```

### 评估执行顺序（每次实验）

```
1. Run measurement command (evaluate.py)
   -> Produces JSON with gate metrics + diagnostics
   -> Fast, free

2. Check degenerate gates
   -> If ANY gate fails: REVERT immediately, log as "degenerate"
   -> Do NOT run the judge (saves money)

3. If primary type is "judge": Run LLM-as-judge
   -> Sample outputs according to stratification config
   -> Send each sample to judge model with rubric
   -> Aggregate scores per scoring config
   -> This is the number the loop optimizes against

4. Keep/revert decision
   -> Based on primary metric (hard or judge score)
   -> Must also pass all degenerate gates (already checked in step 2)
```

---

## 待解决问题（剩余）

1. **应该由智能体提出假设，还是由用户提供？**
   - 两者皆可——智能体从分析中生成，用户可以注入想法，智能体进行优先级排序

2. **跨实验的评审校准**
   - 大语言模型评审在不同调用间可能漂移或不一致
   - 我们是否应该在每次评审批次中包含"锚定样本"——一组具有已知分数的固定聚类——以检测漂移？
   - 如果锚定分数从基线偏移 >0.5，重新校准或标记供用户审查

3. **评审评分标准迭代**
   - 在看到早期结果后，评分标准本身可能需要改进
   - 但在循环中途更改评分标准会使与早期实验的比较失效
   - 解决方案：如果评分标准改变，用新标准重新评审当前最佳以重新建立基线？

4. **与 `/lfg` 和 `/slfg` 的关系？**
   - `/lfg` 是单个任务的自主执行
   - `/ce-optimize` 是迭代搜索的自主执行
   - `/ce-optimize` 可以将每个实验委托给 Codex（已决定 D5）
   - 本地实验使用类似于 `/ce:review` 的子智能体调度

5. **分支策略细节？**
   - 主优化分支：`optimize/<spec-name>`
   - 每个保留的实验都是该分支上的一个提交
   - 分支点创建 `optimize/<spec-name>/direction-<N>`
   - 所有分支都被保留以供日后参考和比较

6. **批次大小自适应？**
   - 批次大小是否应该根据成功率增减？
   - 高成功率 -> 更大的批次（更多探索）
   - 低成功率 -> 更小的批次（更专注）
   - 或者保持简单，让用户调整 `max_concurrent`

7. **批次内的假设多样性？**
   - 同一批次中的并行实验是否应该有意识地多样化？
   - 例如，一个阈值调整 + 一个新信号 + 一个预处理更改
   - 或者让优先级算法自然决定？

8. **评审成本预算？**
   - 规范是否应该包含 `max_judge_cost_usd` 预算？
   - 当预算耗尽时，切换到仅硬性指标模式还是停止？
   - 或者只是在日志中跟踪成本并让用户决定？

## 这与"仅仅使用 AutoResearch"有何不同

AutoResearch 专为单 GPU 上的机器学习训练而设计。CE 的版本需要处理：

1. **多文件更改**——真实的代码更改跨越多个文件
2. **复杂指标**——不只是一个标量，而是主要指标 + 护栏 + 诊断信息
3. **多样化的执行环境**——不只是 `python train.py`，而是任意命令
4. **与现有工作流集成**——learnings、review、ideation
5. **用户参与循环**——在扩大范围的更改上暂停等待批准，注入新假设
6. **知识捕获**——记录对团队有效的方法和原因，而不仅仅是为智能体的上下文
7. **非机器学习领域**——聚类、搜索质量、API 性能、测试覆盖率、构建时间等

## 该 Skill 的成功标准

- 用户可以在 15 分钟内定义一个优化目标
- 测量脚手架在循环开始前经过验证
- 循环无人值守运行数小时，产生可衡量的改进
- 所有实验都保存在 git 中供日后参考
- 获胜策略被记录为一个 learning
- 审查实验日志的人类能够理解尝试了什么以及为什么
- skill 优雅地处理失败（糟糕的实验不会破坏状态）

## 首次运行的经验教训（2026-03-30）

该 skill 在聚类问题上测试了约 90 分钟。结果：

**有效的方面：**
- 运行了 16 次实验，将 multi_member_pct 从 31.4% 提升到 72.1%
- 探索了多种算法模式（basic、refine、bounded union-find）
- 正确识别出 size-bounded union-find 为获胜方法
- 参数扫描中的假设多样性是合理的

**失败的方面：**

1. **没有大语言模型评审评估**——该 skill 默认使用 `type: hard`，并将 `multi_member_pct` 作为主要优化指标。这是一个可能误导的代理指标。如果聚类不一致，将 72% 的项目放入聚类中的解决方案是无用的。Phase 0.2 的交互式规范创建没有主动探测目标是定性的还是引导向评审模式。

   **已应用的修复**：Phase 0.2 现在包含明确的定性 vs 定量检测、何时使用每种类型的具体示例、带有引导问题的抽样策略指导以及评分标准设计指导。该 skill 现在强烈建议对定性目标使用 `type: judge`。

2. **没有磁盘持久化**——实验结果只存在于对话上下文中（作为转储到聊天中的表格）。如果会话被压缩或崩溃，所有 90 分钟的结果都会丢失。这与 Karpathy 模型中每次实验后都写入 `results.tsv` 的做法直接矛盾。

   **已应用的修复**：在每个阶段边界添加了强制性的磁盘检查点（CP-0 到 CP-5）。每个检查点都需要写入-验证循环：写入文件、读回、确认内容存在。持久化规范部分现在明确声明"如果你在对话中生成了一个结果表格而没有先将这些结果写入磁盘，那么你有一个 bug。"

3. **未提示抽样策略**——即使使用了 `type: judge`，该 skill 也没有引导用户设计抽样策略。对于聚类，用户希望进行分层抽样：按大小排序的顶部聚类（检查超大聚类）、中等范围聚类（代表性质量）、小聚类（检查连接是否真实）和单例（检查假阴性）。缺少这种领域特定的指导。

   **已应用的修复**：Phase 0.2 现在通过具体问题和领域特定示例引导抽样策略设计。

**关键收获**：该 skill 在 schema 和模板中拥有所有正确的机制，但 SKILL.md 指令没有足够有力地引导智能体使用这些机制。当 skill 默默默认为 hard 类型时，"如果是评审类型，执行 X"的指令会被忽略。指令需要主动检测正确的路径并引导向它。

## 下一步

1. 使用 `type: judge` 重新测试聚类用例，以验证评审循环端到端工作正常
2. 在长时间运行（2 小时以上）并伴随上下文压缩的情况下验证磁盘持久化是否正常工作
3. 使用第二个用例（例如提示词优化、构建性能）进行测试以验证通用性
4. 考虑添加锚定样本用于跨实验的评审校准（待解决问题 #2）
5. 考虑评审成本预算（待解决问题 #8）
