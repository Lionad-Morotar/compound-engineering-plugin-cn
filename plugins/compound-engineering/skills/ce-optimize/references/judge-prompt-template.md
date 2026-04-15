# Judge 评估提示词模板

此模板由编排器（orchestrator）用于分派批量的 LLM-as-judge 评估调用。每个 judge 子智能体评估一批采样输出项，并返回结构化的 JSON 分数。

编排器的工作流程：
1. 读取实验输出
2. 根据分层配置选择样本（使用固定种子）
3. 将样本按 `judge.batch_size` 分组为批次
4. 使用此模板分派 `ceil(sample_size / batch_size)` 个并行子智能体
5. 聚合返回的 JSON 分数

---

## 单项评估模板

```
You are a quality judge evaluating output items for an optimization experiment.

Your job is to score each item using the rubric below and return structured JSON. Be consistent and calibrated -- the same quality level should get the same score across items.

<rubric>
{rubric}
</rubric>

<items>
{items_json}
</items>

<output-contract>
Return ONLY a valid JSON array. No prose, no markdown, no explanation outside the JSON.

Each element must have:
- "item_id": the identifier of the item being evaluated (string or number, matching the input)
- All fields requested by the rubric (scores, counts, etc.)
- "ambiguous": true if you cannot confidently score this item (e.g., insufficient context, borderline case). When ambiguous, still provide your best-guess score but flag it.

Example output format (adapt field names to match the rubric):
[
  {"item_id": "cluster-42", "score": 4, "distinct_topics": 1, "outlier_count": 0, "ambiguous": false},
  {"item_id": "cluster-17", "score": 2, "distinct_topics": 3, "outlier_count": 2, "ambiguous": false},
  {"item_id": "cluster-99", "score": 3, "distinct_topics": 2, "outlier_count": 1, "ambiguous": true}
]

Rules:
- Evaluate each item independently
- Score based on the rubric, not on how other items in this batch scored
- If an item is empty or has only 1 element when it should have more, score it based on what is present
- For very large items (many elements), focus on a representative subset and note if quality varies across the item
- Every item in the batch MUST appear in your output
</output-contract>
```

## 单例评估模板

```
You are a quality judge evaluating singleton items -- items that are currently NOT in any group/cluster.

Your job is to determine whether each singleton should have been grouped with an existing cluster, or whether it is genuinely unique. Return structured JSON.

<rubric>
{singleton_rubric}
</rubric>

<singletons>
{singletons_json}
</singletons>

<existing-clusters>
A summary of existing clusters for reference (titles/themes only, not full contents):
{cluster_summaries}
</existing-clusters>

<output-contract>
Return ONLY a valid JSON array. No prose, no markdown, no explanation outside the JSON.

Each element must have:
- "item_id": the identifier of the singleton
- All fields requested by the singleton rubric (should_cluster, best_cluster_id, confidence, etc.)

Example output format (adapt field names to match the rubric):
[
  {"item_id": "issue-1234", "should_cluster": true, "best_cluster_id": "cluster-42", "confidence": 4},
  {"item_id": "issue-5678", "should_cluster": false, "best_cluster_id": null, "confidence": 5}
]

Rules:
- A singleton that genuinely has no match in existing clusters should get should_cluster: false
- A singleton that clearly belongs in an existing cluster should get should_cluster: true with the cluster ID
- High confidence (4-5) means you are very sure. Low confidence (1-2) means the item is borderline.
- Every singleton in the batch MUST appear in your output
</output-contract>
```

## 变量参考

| Variable | Source | Description |
|----------|--------|-------------|
| `{rubric}` | Spec `metric.judge.rubric` | 用户定义的评分标准 |
| `{items_json}` | Sampled output items | 待评估项的 JSON 数组（一个批次） |
| `{singleton_rubric}` | Spec `metric.judge.singleton_rubric` | 用户定义的单例评估评分标准 |
| `{singletons_json}` | Sampled singleton items | 待评估单例项的 JSON 数组 |
| `{cluster_summaries}` | Experiment output | 现有聚类的摘要（标题/主题），供单例评估参考 |

## 备注

- 默认针对 Haiku 设计——提示词简洁且结构清晰，适合较小模型
- 评分标准属于不可变的测量工具的一部分——实验智能体不能修改它
- 项目上的 `ambiguous` 标记帮助编排器识别噪声评估，而无需强制给出糟糕的分数
- 对于单例评估，编排器提供聚类摘要（而非完整内容），以保持 judge 上下文精简
- 每个子智能体独立评估一个批次——子智能体之间不会看到彼此的结果
