---
name: ce-optimize
description: "运行指标驱动的迭代优化循环。定义一个可衡量的目标，构建测量脚手架，然后运行并行实验来尝试多种方法，根据硬门槛和/或大语言模型作为裁判的质量评分来衡量每种方法，保留改进项，并收敛到最佳解决方案。用于优化聚类质量、搜索相关性、构建性能、提示词质量或任何可从系统实验中受益的可衡量结果。受 Karpathy 的 autoresearch 启发，推广到多文件代码更改和非机器学习领域。"
argument-hint: "[优化 spec YAML 的路径，或描述优化目标]"
---

# 迭代优化循环

运行指标驱动的迭代优化。定义目标，构建测量脚手架，然后运行并行实验以收敛到最佳解决方案。

## 交互方式

当可用时，使用平台的阻塞式提问工具（Claude Code 中的 `AskUserQuestion`、Codex 中的 `request_user_input`、Gemini 中的 `ask_user`）。否则，在聊天中展示编号选项并等待用户回复后再继续。

## 输入

<optimization_input> #$ARGUMENTS </optimization_input>

如果上面的输入为空，请询问："您想优化什么？描述目标，或提供优化 spec YAML 文件的路径。"

## 优化 Spec 模式

参考 spec 模式以进行验证：

`references/optimize-spec-schema.yaml`

## 实验日志模式

参考实验日志模式以进行状态管理：

`references/experiment-log-schema.yaml`

## 快速开始

首次运行时，优先保证信号和安全性，而非最大吞吐量：

- 当指标是客观的且测量成本低时，从 `references/example-hard-spec.yaml` 开始
- 仅当实际质量需要语义判断时，才使用 `references/example-judge-spec.yaml`
- 优先选择 `execution.mode: serial` 和 `execution.max_concurrent: 1`
- 将首次运行限制在 `stopping.max_iterations: 4` 和 `stopping.max_hours: 1`
- 在基线和测量工具被信任之前，避免引入新依赖
- 对于 judge 模式，开始时使用 `sample_size: 10`、`batch_size: 5` 和 `max_total_cost_usd: 5`

关于此 skill 的友好概述、何时使用硬指标 vs 大语言模型作为裁判，以及示例启动提示词，请参阅：

`references/usage-guide.md`

---

## 持久化规范

**关键：磁盘上的实验日志是唯一事实来源。对话上下文不是持久存储。仅存在于对话中的结果将会丢失。**

`.context/compound-engineering/ce-optimize/<spec-name>/` 下的文件是本地暂存状态。它们被 git 忽略，因此可以在同一台机器上恢复本地工作，但除非用户单独导出，否则不会被提交、分支或推送保留。

此 skill 运行数小时。上下文窗口会被压缩，会话会崩溃，智能体会重启。每一个重要的状态片段**必须**保存在磁盘上，而不是智能体的内存中。

**如果您在对话中生成结果表格但没有先将这些结果写入磁盘，那么您有一个 bug。** 对话是为了用户的便利。实验日志文件是为了持久性。

### 核心规则

1. **在测量后立即将每个实验结果写入磁盘** — 不是在批次之后，不是在评估之后，而是**立即**。一旦指标已知，就立即将实验条目追加到实验日志文件中，在评估下一个实验之前。这是 #1 崩溃安全规则。

2. **验证每一次关键写入** — 写入实验日志后，读回文件并确认条目存在。这可以捕获静默写入失败。在验证通过之前，不要继续下一个实验。

3. **在每个阶段边界和每次决策前从磁盘重新读取** — 永远不要跨阶段转换、批次边界或任何可能耗时较长的操作信任内存中的状态。从磁盘重新读取实验日志和策略摘要。

4. **实验日志在第 3 阶段是仅追加的** — 永远不要重写整个文件。追加新的实验条目。仅在发现新的最佳结果时原地更新 `best` 部分。这可以防止写入中断时的数据丢失。

5. **每个实验的结果标记用于崩溃恢复** — 每个实验在测量后立即在其工作树中写入一个 `result.yaml` 标记。恢复时，扫描这些标记以恢复已测量但尚未记录的实验。

6. **策略摘要在每个批次后、生成新假设前写入** — 智能体在决定下一步尝试时读取摘要（而不是其内存）。

7. **永远不要在没有先将结果写入磁盘的情况下向用户展示结果** — 模式是：测量 -> 写入磁盘 -> 验证 -> **然后** 展示给用户。顺序不能反过来。

### 强制磁盘检查点

这些是不可协商的先写入后验证步骤。在每个检查点，智能体**必须**写入指定文件，然后读回以确认写入成功。

| 检查点 | 写入文件 | 阶段 |
|---|---|---|
| CP-0: Spec 保存 | `spec.yaml` | 第 0 阶段，用户批准后 |
| CP-1: 基线记录 | `experiment-log.yaml`（初始含基线） | 第 1 阶段，基线测量后 |
| CP-2: 假设待办保存 | `experiment-log.yaml`（hypothesis_backlog 部分） | 第 2 阶段，假设生成后 |
| CP-3: 每个实验结果 | `experiment-log.yaml`（追加实验条目） | 第 3.3 阶段，每次测量后立即 |
| CP-4: 批次摘要 | `experiment-log.yaml`（outcomes + best）+ `strategy-digest.md` | 第 3.5 阶段，批次评估后 |
| CP-5: 最终摘要 | `experiment-log.yaml`（最终状态） | 第 4 阶段，收尾时 |

**验证步骤的格式：**
1. 使用原生文件写入工具写入文件
2. 使用原生文件读取工具读回文件
3. 确认预期内容存在
4. 如果验证失败，重试写入。如果失败两次，提醒用户。

### 文件位置（全部位于 `.context/compound-engineering/ce-optimize/<spec-name>/` 下）

| 文件 | 用途 | 写入时机 |
|------|---------|-------------|
| `spec.yaml` | 优化 spec（运行期间不可变） | 第 0 阶段（CP-0） |
| `experiment-log.yaml` | 所有实验的完整历史 | 在 CP-1 初始化，在 CP-3 追加，在 CP-4 更新 |
| `strategy-digest.md` | 用于假设生成的压缩学习记录 | 在每个批次的 CP-4 后写入 |
| `<worktree>/result.yaml` | 每个实验的崩溃恢复标记 | 测量后立即，在 CP-3 之前 |

### 恢复时

当第 0.4 阶段检测到已有运行时：
1. 从磁盘读取实验日志 — 这是事实来源
2. 扫描工作树目录中尚未在日志中的 `result.yaml` 标记
3. 恢复任何已测量但未记录的实验
4. 从日志的最后一个迭代号继续

---

## 第 0 阶段：设置

### 0.1 确定输入类型

检查输入是：
- **Spec 文件路径**（以 `.yaml` 或 `.yml` 结尾）：读取并验证它
- **优化目标的描述**：交互式帮助用户创建 spec

### 0.2 加载或创建 Spec

**如果提供了 spec 文件：**
1. 读取 YAML spec 文件。编排智能体原生解析 YAML — 不需要 shell 脚本解析。
2. 根据 `references/optimize-spec-schema.yaml` 进行验证：
   - 所有必填字段存在
   - `name` 是小写 kebab-case，在 git 引用 / 工作树路径中安全可用
   - `metric.primary.type` 是 `hard` 或 `judge`
   - 如果类型是 `judge`，`metric.judge` 部分存在，包含 `rubric` 和 `scoring`
   - 至少定义了一个退化门槛
   - `measurement.command` 非空
   - `scope.mutable` 和 `scope.immutable` 各至少有一个条目
   - 门槛检查操作符有效（`>=`、`<=`、`>`、`<`、`==`、`!=`）
   - `execution.max_concurrent` 至少为 1
   - 当后端为 `worktree` 时，`execution.max_concurrent` 不超过 6
3. 如果验证失败，报告错误并请用户修复

**如果提供了描述：**
1. 分析项目以了解可以测量什么
2. **检测优化目标是定性的还是定量的** — 这决定了 `type: hard` vs `type: judge`，是 spec 中最重要的一项决策：

   **在以下情况使用 `type: hard`：**
   - 指标是一个标量数字，有明确的"更好"方向
   - 指标可以客观测量（构建时间、测试通过率、延迟、内存使用）
   - 不需要人类判断来评估"这个结果真的好吗？"
   - 示例：减少构建时间、提高测试覆盖率、降低 API 延迟、减少包体积

   **在以下情况使用 `type: judge`：**
   - 输出质量需要语义理解才能评估
   - 人类评审员需要查看结果才能说"这个更好"
   - 代理指标存在但可能误导（例如，"更多聚类"不代表"更好的聚类"）
   - 优化可能产生在纸面上看起来不错的退化解决方案
   - 示例：聚类质量、搜索相关性、摘要质量、代码可读性、UX 文案、推荐相关性

   **重要**：如果目标是定性的，**强烈推荐 `type: judge`**。解释仅靠硬指标会优化代理数字而不检查实际质量。向用户展示三层方法：
   - **退化门槛**（硬、便宜、快速）：捕获明显损坏的解决方案 — 例如，"solo_pct <= 0.95" 捕获全单例，"max_cluster_size <= 500" 捕获超大聚类。先运行。如果门槛失败，跳过昂贵的 judge 步骤。
   - **大语言模型作为裁判**（实际优化目标）：采样输出，根据评分标准打分，聚合。这是循环优化的内容。
   - **诊断指标**（记录，但不作为门槛）：分布统计、计数、时间 — 有助于理解 judge 分数变化的原因。

   如果用户坚持对定性目标使用 `type: hard`，可以继续但警告结果可能优化一个误导性代理指标。

3. **设计采样策略**（用于 `type: judge`）：

   引导用户定义分层采样。关键问题是："你需要在输出空间的哪些部分检查质量？"

   逐条讨论这些问题：
   - **一个"项目"看起来是什么样的？**（一个聚类、一个搜索结果页、一个摘要等）
   - **自然的尺寸/质量分层是什么？**（例如，大聚类 vs 小聚类 vs 单例）
   - **质量失败最可能出现在哪里？**（例如，非常大的聚类可能是退化合并；单例可能是遗漏的分组）
   - **总样本量如何在成本和信号之间取得平衡？**（默认：30 个项目，根据输出量调整）

   聚类的分层采样示例：
   ```yaml
   stratification:
     - bucket: "top_by_size"     # 最大的聚类 — 检查是否存在退化的超大聚类
       count: 10
     - bucket: "mid_range"       # 非单例聚类尺寸范围的中间 — 代表性质量
       count: 10
     - bucket: "small_clusters"  # 包含 2-3 个项目的聚类 — 检查连接是否真实
       count: 10
   singleton_sample: 15          # 单例 — 检查假阴性（本应聚类的项目）
   ```

   采样策略是领域特定的。对于搜索相关性，分层可能是 "top-3 结果"、"结果 4-10"、"尾部结果"。对于摘要，分层可能是 "短文档"、"长文档"、"多主题文档"。

   **当目标涉及覆盖率时，单例评估至关重要** — 使用单例评分标准采样单例，检查系统是否遗漏了明显的分组。

4. **设计评分标准**（用于 `type: judge`）：

   帮助用户定义评分标准。一个好的评分标准：
   - 使用 1-5 分制（或类似），每个级别有具体描述
   - 包含帮助诊断问题的补充字段（例如 `distinct_topics`、`outlier_count`）
   - 足够具体，使得两个裁判会给出相似的分数
   - **不**假设越大/越多越好 — "平均每聚类 3 个项目"本身不是好或坏

   聚类示例：
   ```yaml
   rubric: |
     为这个聚类打分 1-5：
     - 5：所有项目明显关于同一个问题/功能
     - 4：主题很强，有轻微异常值
     - 3：相关但涵盖 2-3 个可以合理拆分的子主题
     - 2：连接较弱 — 项目仅共享表面相似性
     - 1：不相关的项目被分在一起
     同时报告：distinct_topics（整数）、outlier_count（整数）
   ```

5. 引导用户完成剩余的 spec 字段：
   - 应该拒绝哪些退化情况？（门槛 — 例如，"solo_pct <= 0.95" 捕获全单例，"max_cluster_size <= 500" 捕获超大聚类）
   - 什么命令运行测量？
   - 哪些文件可以修改？哪些是不可变的？
   - 有任何约束或依赖吗？
   - 如果是首次运行：推荐 `execution.mode: serial`、`execution.max_concurrent: 1`、`stopping.max_iterations: 4` 和 `stopping.max_hours: 1`
   - 如果是 `type: judge`：在评分标准和工具被信任之前，推荐 `sample_size: 10`、`batch_size: 5` 和 `max_total_cost_usd: 5`
6. 将 spec 写入 `.context/compound-engineering/ce-optimize/<spec-name>/spec.yaml`
7. 在继续前将 spec 展示给用户以获得批准

### 0.3 搜索先前学习记录

分派 `compound-engineering:research:learnings-researcher` 搜索类似主题的先前优化工作。如果存在相关的学习记录，将其纳入方法中。

### 0.4 运行身份检测

检查 `optimize/<spec-name>` 分支是否已存在：

```bash
git rev-parse --verify "optimize/<spec-name>" 2>/dev/null
```

**如果分支存在**，检查 `.context/compound-engineering/ce-optimize/<spec-name>/experiment-log.yaml` 处是否已有实验日志。

通过平台提问工具向用户展示选项：
- **恢复**：从磁盘上的实验日志读取**所有**状态（不要依赖之前会话的任何内存上下文）。通过扫描工作树目录中的 `result.yaml` 标记来恢复任何已测量但未记录的实验。从日志中的最后一个迭代号继续。
- **重新开始**：将旧分支归档到 `optimize-archive/<spec-name>/archived-<timestamp>`，清除实验日志，从头开始

### 0.5 创建优化分支和暂存空间

```bash
git checkout -b "optimize/<spec-name>"  # 或如果恢复则切换到已有分支
```

创建暂存目录：
```bash
mkdir -p .context/compound-engineering/ce-optimize/<spec-name>/
```

---

## 第 1 阶段：测量脚手架

**此阶段是一个硬门槛。用户必须在进入第 2 阶段前批准基线和并行准备情况。**

### 1.1 干净树门槛

验证 `scope.mutable` 或 `scope.immutable` 内的文件没有未提交的更改：

```bash
git status --porcelain
```

根据作用域路径过滤输出。如果任何作用域内文件有未提交的更改：
- 报告哪些文件是脏的
- 请用户在继续前提交或暂存
- 在作用域文件的工作树干净之前**不要**继续

### 1.2 构建或验证测量工具

**如果用户提供了测量工具**（`measurement.command` 已存在）：
1. 通过测量脚本运行一次：
   ```bash
   bash scripts/measure.sh "<measurement.command>" <timeout_seconds> "<measurement.working_directory or .>"
   ```
2. 验证 JSON 输出：
   - 包含所有退化门槛指标名称的键
   - 包含所有诊断指标名称的键
   - 值是数字或布尔值，符合预期
3. 如果验证失败，报告缺失内容并请用户修复工具

**如果智能体必须构建工具：**
1. 分析代码库以了解当前方法和应该测量什么
2. 构建评估脚本（例如 `evaluate.py`、`evaluate.sh` 或等效文件）
3. 将评估脚本路径添加到 `scope.immutable` — 实验智能体不得修改它
4. 运行一次并验证输出
5. 将工具及其输出展示给用户审查

### 1.3 建立基线

在当前代码上运行测量工具。

**如果稳定模式是 `repeat`：**
1. 运行工具 `repeat_count` 次
2. 使用配置的聚合方法（median、mean、min、max）聚合结果
3. 计算跨运行的方差
4. 如果方差超过 `noise_threshold`，警告用户并建议增加 `repeat_count`

在实验日志中记录基线：
```yaml
baseline:
  timestamp: "<当前 ISO 8601 时间戳>"
  gates:
    <gate_name>: <value>
    ...
  diagnostics:
    <diagnostic_name>: <value>
    ...
```

如果主类型是 `judge`，还要在基线输出上运行 judge 评估以建立起始 judge 分数。

### 1.4 并行准备探测

运行并行探测脚本：
```bash
bash scripts/parallel-probe.sh "<project_directory>" "<measurement.command>" "<measurement.working_directory>" <shared_files...>
```

读取 JSON 输出。向用户展示任何阻碍因素及建议的缓解措施。将探测视为有意收窄的：它应该检查测量命令、测量工作目录和显式声明的共享文件，而不是整个仓库。

### 1.5 工作树预算检查

统计现有工作树：
```bash
bash scripts/experiment-worktree.sh count
```

如果 count + `execution.max_concurrent` 会超过 12：
- 警告用户
- 建议清理现有工作树或减少 `max_concurrent`
- 不要阻塞 — 用户可自行承担风险继续

### 1.6 将基线写入磁盘（CP-1）

**强制检查点。** 在向用户展示结果之前，先将包含基线指标的初始实验日志写入磁盘：

1. 在 `.context/compound-engineering/ce-optimize/<spec-name>/experiment-log.yaml` 创建实验日志文件
2. 包含 `references/experiment-log-schema.yaml` 要求的所有顶级部分：`spec`、`run_id`、`started_at`、`baseline`、`experiments` 和 `best`
3. 将 `experiments` 初始化为空数组，将 `best` 从基线快照初始化（使用 `iteration: 0`、基线指标和基线 judge 分数（如果有）），以便后续阶段有有效的当前最佳状态可供比较
4. 也可以在此处预先填充 `hypothesis_backlog: []`，以便日志形状在第 2 阶段填充之前保持稳定
5. **验证**：读回文件并确认所需部分存在且基线值匹配
6. 只有在**那之后**才向用户展示结果

### 1.7 用户批准门槛

通过平台提问工具向用户展示：

- **基线指标**：所有门槛值、诊断值和 judge 分数（如适用）
- **实验日志位置**：展示文件路径以便用户知道结果保存在哪里
- **并行准备情况**：探测结果、任何阻碍因素、已应用的缓解措施
- **干净树状态**：已确认干净
- **工作树预算**：当前数量和预计使用量
- **Judge 预算**：每次实验的估计 judge 成本和配置的 `max_total_cost_usd` 上限（或明确说明支出无上限）

**选项：**
1. **继续** — 批准基线和并行配置，进入第 2 阶段
2. **调整 spec** — 在继续前修改 spec 设置
3. **修复问题** — 用户需要先解决阻碍因素

在获得用户明确批准之前，不要进入第 2 阶段。

如果主类型是 `judge` 且 `max_total_cost_usd` 为 null，将其标记为无上限支出，并在继续前需要明确批准。

**状态重读：** 门槛批准后，从磁盘重新读取 spec 和基线。不要将陈旧的内存值带入后续阶段。

---

## 第 2 阶段：假设生成

### 2.1 分析当前方法

读取 `scope.mutable` 内的代码以了解：
- 当前的实现方法
- 明显的改进机会
- 组件之间的约束和依赖

如果作用域很大或不熟悉，可以选择分派 `compound-engineering:research:repo-research-analyst` 进行更深入的代码库分析。

### 2.2 生成假设列表

生成一组初始假设。每个假设应包含：
- **描述**：尝试什么
- **类别**：标准类别之一（signal-extraction、graph-signals、embedding、algorithm、preprocessing、parameter-tuning、architecture、data-handling）或领域特定类别
- **优先级**：基于预期影响和可行性，分为 high、medium 或 low
- **所需依赖**：任何需要的新包或工具

如果输入中提供了用户提供的假设，也将其包含在内。

初始待办事项中应有 10-30 个假设。根据学习记录，可以在循环期间生成更多假设。

### 2.3 依赖预批准

收集所有假设中所有唯一的新依赖。

如果任何假设需要新依赖：
1. 通过平台提问工具向用户展示完整的依赖列表
2. 请求批量批准
3. 将每个假设的 `dep_status` 标记为 `approved` 或 `needs_approval`

具有未批准依赖的假设保留在待办事项中，但在批次选择期间跳过。它们会在收尾时重新展示以供潜在批准。

### 2.4 记录假设待办事项（CP-2）

**强制检查点。** 将初始待办事项写入实验日志文件并验证：
```yaml
hypothesis_backlog:
  - description: "Remove template boilerplate before embedding"
    category: "signal-extraction"
    priority: high
    dep_status: approved
    required_deps: []
  - description: "Try HDBSCAN clustering algorithm"
    category: "algorithm"
    priority: medium
    dep_status: needs_approval
    required_deps: ["scikit-learn"]
```

---

## 第 3 阶段：优化循环

此阶段按批次重复，直到满足停止条件。

### 3.1 批次选择

为当前批次选择假设：
- 通过排除 `dep_status: needs_approval` 的假设构建可运行待办事项
- 如果 `execution.mode` 是 `serial`，强制 `batch_size = 1`
- 否则，`batch_size = min(runnable_backlog_size, execution.max_concurrent)`
- 优先多样性：尽可能从不同类别中选择
- 在同一类别内，按优先级选择（高优先级优先）

如果待办事项为空且无法生成新假设，进入第 4 阶段（收尾）。
如果待办事项非空但没有可运行假设，因为所有内容都需要批准或以其他方式被阻塞，进入第 4 阶段，以便用户可以批准依赖而不是无限循环。

### 3.2 分派实验

对于批次中的每个假设，根据 `execution.mode` 进行分派。在 `serial` 模式下，在选定下一个假设之前，恰好将一个实验运行到完成。在 `parallel` 模式下，并发分派整个批次。

**Worktree 后端：**
1. 创建实验工作树：
   ```bash
   WORKTREE_PATH=$(bash scripts/experiment-worktree.sh create "<spec_name>" <exp_index> "optimize/<spec_name>" <shared_files...>)  # 创建 optimize-exp/<spec_name>/exp-<NNN>
   ```
2. 如果配置了端口参数化，则应用（为测量脚本设置环境变量）
3. 用以下内容填充实验提示词模板（`references/experiment-prompt-template.md`）：
   - 迭代号、spec 名称
   - 假设描述和类别
   - 当前最佳和基线指标
   - 可变和不可变作用域
   - 约束和已批准依赖
   - 最近 10 个实验的滚动窗口（简明摘要）
4. 分派一个子智能体，使用填充后的提示词，在实验工作树中工作

**Codex 后端：**
1. 检查环境保护 — 如果已经在 Codex 沙箱内，不要委托：
   ```bash
   # 如果这些存在，说明已经在 Codex 中 — 回退到子智能体
   test -n "${CODEX_SANDBOX:-}" || test -n "${CODEX_SESSION_ID:-}" || test ! -w .git
   ```
2. 填充实验提示词模板
3. 将填充后的提示词写入临时文件
4. 通过 Codex 分派：
   ```bash
   cat /tmp/optimize-exp-XXXXX.txt | codex exec --skip-git-repo-check - 2>&1
   ```
5. 安全姿态：使用用户的选择（如果 spec 中未设置，则每会话询问一次）

### 3.3 收集和持久化结果

在实验完成时处理它们 — 不要等待整个批次完成后再写入结果。

对于每个完成的实验，**立即**：

1. **在实验的工作树中运行测量**：
   ```bash
   bash scripts/measure.sh "<measurement.command>" <timeout_seconds> "<worktree_path>/<measurement.working_directory or .>" <env_vars...>
   ```
   - 如果稳定模式是 `repeat`，在该工作目录中运行测量工具 `repeat_count` 次，并像第 1 阶段一样聚合结果，然后再评估门槛或对实验进行排名。
   - 使用聚合指标作为实验的分数；如果方差超过 `noise_threshold`，在学习记录中记录这一点，以便操作员知道结果有噪声。

2. **写入崩溃恢复标记** — 测量后立即在实验工作树中写入 `result.yaml`，包含原始指标。这确保了即使智能体在更新主日志之前崩溃，测量也是可恢复的。

3. **从测量脚本读取原始 JSON 输出**

4. **评估退化门槛**：
   - 对于 `metric.degenerate_gates` 中的每个门槛，解析操作符和阈值
   - 将指标值与阈值比较
   - 如果**任何**门槛失败：将结果标记为 `degenerate`，跳过 judge 评估，节省费用

5. **如果门槛通过且主类型是 `judge`**：
   - 读取实验的输出（聚类分配、搜索结果等）
   - 根据 `metric.judge.stratification` 配置应用分层采样（使用 `sample_seed`）
   - 将样本分组为 `metric.judge.batch_size` 的批次
   - 为每个批次填充 judge 提示词模板（`references/judge-prompt-template.md`）
   - 分派 `ceil(sample_size / batch_size)` 个并行 judge 子智能体
   - 每个子智能体返回结构化 JSON 分数
   - 聚合分数：从 `metric.judge.scoring.primary`（应与 `metric.primary.name` 匹配）计算配置的主 judge 字段，以及任何 `scoring.secondary` 值
   - 如果 `singleton_sample > 0`：还要分派单例评估子智能体

6. **如果门槛通过且主类型是 `hard`**：
   - 直接使用测量输出中的指标值

7. **立即追加到磁盘上的实验日志（CP-3）** — 不要将此推迟到批次评估。现在就将实验条目（迭代、假设、结果、指标、学习记录）写入 `.context/compound-engineering/ce-optimize/<spec-name>/experiment-log.yaml`。一旦实验有了有效指标但尚未与当前最佳比较，使用过渡结果 `measured`。在评估步骤中将结果更新为 `kept`、`reverted` 或其他终止状态，但原始指标已在磁盘上，不受上下文压缩影响。

8. **验证写入（CP-3 验证）** — 从磁盘读回实验日志并确认刚刚写入的条目存在。如果验证失败，重试写入。在条目被确认在磁盘上之前，不要继续下一个实验。

**为什么立即 + 验证？** 智能体的上下文窗口**不是**持久存储。在长运行期间，上下文压缩、会话崩溃和重启是预期情况。如果结果仅存在于智能体的内存中，它们就会丢失。Karpathy 的 autoresearch 在每次实验后写入 `results.tsv` — 此 skill 必须对实验日志做同样的事情。验证步骤捕获了否则会导致数据丢失的静默写入失败。

### 3.4 评估批次

在批次中的所有实验都被测量后：

1. **按主指标改进排序**：
   - 对于硬指标：使用 `metric.primary.direction`（`maximize` 表示越高越好，`minimize` 表示越低越好）与当前最佳比较，并要求绝对改进超过 `measurement.stability.noise_threshold` 才视为真正的胜利
   - 对于 judge 指标：将配置的主 judge 分数（`metric.judge.scoring.primary` / `metric.primary.name`）与当前最佳比较，并要求超过 `minimum_improvement`

2. **找出通过所有门槛并改进了主指标的最佳实验**

3. **如果最佳结果改进了当前最佳：保留**
   - 首先提交实验分支，以便获胜的差异在合并或 cherry-pick 之前作为真实提交存在
   - 该提交中仅包含可变作用域的更改；如果没有符合条件的差异保留，则将该实验视为无改进并回退
   - 将提交的实验分支合并到优化分支
   - 实验提交使用消息 `optimize(<spec-name>): <hypothesis description>`
   - 合并成功后，清理获胜者的实验工作树和分支；优化分支上的集成提交是持久产物
   - 这现在是后续批次的新基线

4. **检查文件不相交的亚军**（最多 `max_runner_up_merges_per_batch`）：
   - 对于每个也改进了的亚军，检查与保留实验的文件级不相交性
   - **文件级不相交**：如果两个实验修改了完全不同的文件，则它们是不相交的。同一文件 = 重叠，即使行不同。
   - 如果不相交：将亚军 cherry-pick 到新基线上，重新运行完整测量
   - 如果组合测量严格更好：保留 cherry-pick（结果：`runner_up_kept`），然后清理该亚军的工作树和分支
   - 否则：回退 cherry-pick，记录为"单独有希望但组合后中性/有害"（结果：`runner_up_reverted`），然后清理该亚军的工作树和分支
   - 第一次组合失败后停止

5. **处理延迟依赖**：需要未批准依赖的实验获得结果 `deferred_needs_approval`

6. **回退所有其他**：清理工作树，记录为 `reverted`

### 3.5 更新状态（CP-4）

**强制检查点。** 到此为止，单个实验结果已经在磁盘上（在第 3.3 步写入）。此步骤更新聚合状态并验证。

1. **从磁盘重新读取实验日志** — 不要信任内存中的状态。日志是事实来源。

2. **最终结果** — 从第 3.4 步评估更新实验条目（标记 `kept`、`reverted`、`runner_up_kept` 等）。立即将这些结果更新写入磁盘。

3. 如果找到新的最佳结果，在实验日志中**更新 `best` 部分**。写入磁盘。

4. 将**策略摘要**写入 `.context/compound-engineering/ce-optimize/<spec-name>/strategy-digest.md`：
   - 到目前为止尝试的类别（含成功/失败计数）
   - 本批次和整体的关键学习记录
   - 探索前沿：还有哪些类别和方法尚未尝试
   - 当前最佳指标和相对于基线的改进

5. 基于学习记录**生成新假设**：
   - 从磁盘重新读取策略摘要（而不是从内存）
   - 从磁盘上的日志读取滚动窗口（最近 10 个实验）
   - **不要**读取完整的实验日志 — 使用摘要获取广泛上下文
   - 将新假设添加到待办事项并将更新后的待办事项写入磁盘

6. **将更新后的假设待办事项写入磁盘** — 实验日志的待办事项部分必须反映新添加的假设和已移除（已测试）的假设。

**CP-4 验证：** 从磁盘读回实验日志。确认：(a) 本批次的所有实验结果已最终确定，(b) `best` 部分反映当前最佳，(c) 假设待办事项已更新。读回 `strategy-digest.md` 并确认它存在。只有在**那之后**才继续到下一个批次或停止条件检查。

**检查点：此时，本批次所有状态都在磁盘上。如果智能体崩溃并重启，它可以从实验日志中无损失地恢复。**

### 3.6 检查停止条件

如果以下**任何**条件为真，则停止循环：
- **目标达成**：`stopping.target_reached` 为 true，`metric.primary.target` 已设置，且主指标根据 `metric.primary.direction`（`maximize` 对应 `>=`，`minimize` 对应 `<=`）达到该目标
- **最大迭代次数**：总实验运行次数 >= `stopping.max_iterations`
- **最大小时数**：自第 3 阶段开始以来的 wall-clock 时间 >= `stopping.max_hours`
- **Judge 预算耗尽**：累计 judge 支出 >= `metric.judge.max_total_cost_usd`（如果已设置）
- **平台期**：连续 `stopping.plateau_iterations` 次实验没有改进
- **手动停止**：用户中断（保存状态并进入第 4 阶段）
- **待办事项为空**：没有剩余假设且无法生成新假设

如果没有满足停止条件，继续到下一个批次（第 3.1 步）。

### 3.7 跨领域关注点

**Codex 失败级联**：跟踪连续的 Codex 委托失败。连续 3 次失败后，自动为剩余实验禁用 Codex 并回退到子智能体分派。记录切换。

**错误处理**：如果实验的测量命令崩溃、超时或产生格式错误的输出：
- 将结果记录为 `error` 或 `timeout`，附带错误消息
- 回退实验（清理工作树）
- 循环继续处理批次中的剩余实验

**进度报告**：每个批次后报告：
- 第 N 批，预估共 M 批（基于待办事项大小）
- 本批次运行的实验数和总数
- 当前最佳指标和相对于基线的改进
- 累计 judge 成本（如适用）

**崩溃恢复**：参见持久化规范部分。每个实验的 `result.yaml` 标记在第 3.3 步写入。单个实验结果在第 3.3 步立即追加到日志中。批次级状态（结果、最佳、摘要）在第 3.5 步写入。恢复时（第 0.4 阶段），磁盘上的日志是事实来源 — 扫描任何尚未反映在日志中的 `result.yaml` 标记。

---

## 第 4 阶段：收尾

### 4.1 展示延迟假设

如果有任何假设因未批准依赖而被延迟：
1. 列出它们及其依赖需求
2. 询问用户是否批准、跳过或留待将来运行
3. 如果批准：添加到待办事项并提供重新进入第 3 阶段再运行一轮的选项

### 4.2 总结结果

展示全面的摘要：

```
Optimization: <spec-name>
Duration: <wall-clock time>
Total experiments: <count>
  Kept: <count> (including <runner_up_kept_count> runner-up merges)
  Reverted: <count>
  Degenerate: <count>
  Errors: <count>
  Deferred: <count>

Baseline -> Final:
  <primary_metric>: <baseline_value> -> <final_value> (<delta>)
  <gate_metrics>: ...
  <diagnostics>: ...

Judge cost: $<total_judge_cost_usd> (if applicable)

Key improvements:
  1. <kept experiment 1 hypothesis> (+<delta>)
  2. <kept experiment 2 hypothesis> (+<delta>)
  ...
```

### 4.3 保留并提供后续步骤

优化分支（`optimize/<spec-name>`）与所有保留实验的提交一起被保留。
实验日志和策略摘要保留在本地 `.context/...` 暂存空间中，仅用于本机上的恢复和审计；它们不会随分支一起传播，因为 `.context/` 被 gitignore。

通过平台提问工具展示完成后的选项：

1. **对累积差异运行 `/ce:review`**（基线至终态）。在优化分支上以 `mode:autofix` 加载 `ce:review` skill。
2. **运行 `/ce:compound`** 将获胜策略记录为机构学习。
3. **创建 PR** 从优化分支到默认分支。
4. **继续**更多实验：以当前状态重新进入第 3 阶段。先重读状态。
5. **完成** — 保留优化分支以供手动审查。

### 4.4 清理

清理暂存空间：
```bash
# 保留实验日志用于本机恢复/审计
# 删除临时批次产物
rm -f .context/compound-engineering/ce-optimize/<spec-name>/strategy-digest.md
```

如果用户可能恢复本地工作或想要本地审计跟踪，不要删除实验日志。如果他们需要持久的共享产物，在清理前将结果汇总或导出到受跟踪的路径。
不要删除仍被引用的实验工作树。
