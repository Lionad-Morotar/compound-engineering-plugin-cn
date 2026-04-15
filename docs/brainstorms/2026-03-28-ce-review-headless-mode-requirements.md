---
date: 2026-03-28
topic: ce-review-headless-mode
---

# ce:review 无头模式

## 问题框架

ce:review 目前有三种模式（interactive、autofix、report-only），但它们都假设存在一定程度的直接用户交互，或者具有不适合程序化调用方的模式专属行为。当另一个 skill 需要将代码审查结果作为结构化输入时，没有任何方式可以在不触发用户提示或基于交互会话假设应用修复的情况下调用 ce:review。

document-review 在 PR #425 中通过 `mode:headless` 模式解决了同样的问题。ce:review 需要具备相同的能力，以便能被其他工作流作为 utility skill 使用。

## 需求

**参数解析**
- R1. 添加 `mode:headless` 参数，与现有模式标志一起解析

**运行时行为**
- R2. 在无头模式下，静默应用 `safe_auto` 修复（与 autofix 行为一致）
- R4. 无头模式下不出现 `AskUserQuestion` 或其他交互式提示
- R5. 以明确的完成信号结束，以便调用方能够检测到审查已完成

**输出格式**
- R3. 将所有非自动发现项（`gated_auto`、`manual`、`advisory`）以结构化文本输出返回，保留其原始分类（severity、autofix_class、owner、confidence、evidence[]、pre_existing）
- R6. 遵循 document-review 的结构化输出模式（相同的外壳格式、相同的章节标题、类似的解析启发式规则），同时按发现项字段适配 ce:review 自己的 schema

## 成功标准

- 另一个 skill 可以使用 `mode:headless` 调用 ce:review，接收结构化发现项，并在无需任何用户交互的情况下对其进行处理
- 输出外壳（章节标题、severity 分组、完成信号）在结构上与 document-review 的无头输出保持一致，以便调用方可以对两者使用类似的消费模式；而按发现项字段则反映 ce:review 自己的 schema

## 范围边界

- 不改变现有的三种模式（interactive、autofix、report-only）
- 不添加新的审查员角色，也不改变审查流程本身
- 不在本次变更中构建特定的调用方工作流——只是启用该能力

## 关键决策

- **在无头模式下应用 safe_auto 修复**：与 document-review 的模式一致，自动修复被静默应用，其余所有内容返回给调用方处理
- **与 document-review 的结构一致性，而非 schema 兼容性**：相同的外壳和章节标题，但按发现项字段使用 ce:review 自己的 schema（具有不同的 autofix_class 值、owner、pre_existing 等）。调用方需要针对 skill 进行感知式解析以处理单个发现项

## 待解决问题

### 推迟到规划阶段

- [影响 R3][技术] 精确的结构化输出格式——应该逐字镜像 document-review 的文本格式，还是适配 ce:review 更丰富的发现项 schema（包含 document-review 没有的 `autofix_class`、`evidence[]`、`pre_existing` 等字段）？
- [影响 R1][技术] `mode:headless` 如何与现有模式解析交互——它是第四种模式，还是一种覆盖 report-only/autofix 行为的叠加层？
- [影响 R5][技术] 完成信号应该是什么样的——"Review complete (headless mode)" 文本，还是更结构化的外壳？
- [影响 R2][技术] 无头模式是否应该写入运行产物（`.context/compound-engineering/ce-review/<run-id>/`）并像 autofix 一样创建持久化的待办文件，还是像 report-only 一样抑制它们？
- [影响 R1][技术] 无头模式在 Stage 1 中应如何处理 checkout/分支切换？程序化调用方可能需要 checkout 保持稳定（像 report-only），尽管无头模式会应用修复（像 autofix）。
- [影响 R1][技术] 当无头模式接收到冲突的模式标志时（例如 `mode:headless` + 现有模式标志）或缺少 diff 范围（无变更、无 PR）时的错误行为。
- [影响 R2][技术] 无头模式是否应该像 autofix 一样支持有界的重新审查轮次（max_rounds: 2），还是仅单遍？

## 下一步

-> `/ce:plan` 进行结构化实现规划
