# `/ce-optimize` 使用指南

## 此 skill 的用途

`/ce-optimize` 适用于以下类型的困难工程问题：

1. 你可以尝试多种代码或配置变体。
2. 你可以对每个变体运行相同的评估。
3. 你希望 skill 保留好的变体，丢弃差的变体。

它最适合"搜索空间并评分结果"的工作，而非一次性实现工作。

## 何时使用它

当问题看起来像这样时，请使用 `/ce-optimize`：

- "找到能阻止 OOM 崩溃且不浪费 RAM 的最小内存限制。"
- "调整聚类参数，避免所有内容都坍缩成一个垃圾聚类。"
- "找到一个更便宜但仍能生成足够好的摘要以供下游聚类使用的提示词。"
- "在同一套评估工具下比较多种排序、检索、批处理或阈值策略。"

当成功是客观的且测量成本低廉时，选择 `type: hard`：

- 内存使用
- 延迟
- 吞吐量
- 测试通过率
- 构建时间

当数字指标可能被操纵或人类可用性更重要时，选择 `type: judge`：

- 聚类一致性
- 搜索相关性
- 摘要质量
- 提示词质量
- 带有语义边缘情况的分类质量

## 何时不使用它

以下情况通常不适合使用 `/ce-optimize`：

- 修复显而易见，无需实验
- 没有可重复的测量工具
- 搜索空间是虚假的，只有一个看似合理的答案
- 评估变体的成本过高，无法支持多次运行

## 如何理解它

模式如下：

1. 定义目标。
2. 首先构建或验证测量工具。
3. 生成多个合理的变体。
4. 对每个变体运行相同的评估循环。
5. 保留在不违反护栏的前提下改善目标的变体。

核心规则很简单：

- 如果硬指标能捕捉"更好"，就优化硬指标。
- 如果硬指标可能被操纵，就添加 LLM-as-judge。

示例：降低聚类阈值可能会增加聚类覆盖率。这听起来不错，直到所有内容都落入一个巨大的聚类中。硬指标可能会说"改善了"；而一个采样真实聚类的 LLM judge 则可以说"这是垃圾"。

## 首次运行建议

对于首次运行：

- 优先使用 `execution.mode: serial`
- 设置 `execution.max_concurrent: 1`
- 保持 `stopping.max_iterations` 较小
- 保持 `stopping.max_hours` 较小
- 在基线可信之前，避免引入新依赖
- 在 judge 模式下，使用小样本和低成本上限

首次运行的目标是验证工具，而不是立即赢得优化。

## 示例提示词

### 1. 内存调优

```text
Use /ce-optimize to find the smallest memory setting that keeps this service stable under our load test.

The current container limit is 512 MB and the app sometimes OOM-crashes. Do not just jump to 8 GB. Try a small set of realistic memory limits, run the same load test for each one, and score the results using:
- did the process OOM
- did tail latency spike badly
- did GC pauses become excessive

Prefer the smallest memory limit that passes the guard rails.
```

### 2. 聚类质量

```text
Use /ce-optimize to improve issue and PR clustering quality.

We have about 18k open issues and PRs. We want to test changes that improve clustering quality, reduce singleton clusters, and improve match quality within each cluster.

Do not mutate the shared default database. Copy it for the run, then use per-experiment copies when needed.

Do not optimize only for coverage. Use LLM-as-judge to sample clusters and confirm they still preserve real semantic similarity instead of collapsing into giant low-quality clusters.
```

### 3. 提示词优化

```text
Use /ce-optimize to create a summarization prompt for issues and PRs that minimizes token spend while still producing summaries that are good enough for downstream clustering.

I want the loop to compare prompt variants, measure token cost, and judge whether the summaries preserve the distinctions needed to cluster related issues together without merging unrelated ones.
```

## 在硬指标和 Judge 模式之间选择

仅在以下情况单独使用硬指标：

- "更好"从数字上看是显而易见的。

在以下情况添加 judge 模式：

- 数字可能改善，但实际输出却变差了。

常见模式：

- 硬指标门槛用于拒绝损坏的输出。
- Judge 模式对通过门槛的候选者进行实际有用性评分。

这种混合设置通常是排序、聚类和提示词工作的最佳默认选择。
