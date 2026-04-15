# `ce-optimize`

针对可以通过相同测量设置尝试多种变体并评分的问题，运行迭代优化循环。

## 何时使用

在以下情况使用 `/ce-optimize`：

- 正确的改动一开始并不明显
- 你可以生成几个合理的变体
- 你有一个可重复的测量工具
- "更好" 可以用硬指标或大语言模型评判来表达

适合的场景：

- 调优内存、超时、并发或批处理大小等设置，你可以测量崩溃、延迟、吞吐量或错误率
- 改进聚类、排序、搜索或推荐质量，仅靠硬指标容易被钻空子
- 优化提示词，同时兼顾输出质量和 token 成本

通常不太适合：

- 根因明显的一次性 bug 修复
- 没有可重复测量工具支持的改动
- "更好" 无法被一致测量或评判的问题

## 快速开始

- 客观目标请从 [`references/example-hard-spec.yaml`](./references/example-hard-spec.yaml) 开始
- 当语义很重要且需要大语言模型评判时，请从 [`references/example-judge-spec.yaml`](./references/example-judge-spec.yaml) 开始
- 在测量工具值得信赖之前，保持第一次运行串行、小规模且低成本
- 在基线和评估循环稳定之前，避免引入新的依赖

## 文档

- [`SKILL.md`](./SKILL.md): 完整的编排工作流和运行时规则
- [`references/usage-guide.md`](./references/usage-guide.md): 示例提示词和实用的"何时/如何使用本 skill"指南
- [`references/optimize-spec-schema.yaml`](./references/optimize-spec-schema.yaml): 优化规范 schema
- [`references/experiment-log-schema.yaml`](./references/experiment-log-schema.yaml): 实验日志 schema
