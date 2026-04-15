# 阶段 3-5：综合、展示与下一步行动

## 阶段 3：综合 findings

通过此管道处理所有智能体的 findings。**顺序很重要**——每一步都依赖于前一步。

### 3.1 验证

检查每个智能体返回的 JSON 是否符合 findings schema：
- 删除 schema 中缺少任何必填字段的 finding
- 删除包含无效枚举值的 finding
- 在 Coverage 部分记录任何输出格式异常的智能体名称

### 3.2 置信度门槛

抑制置信度低于 0.50 的 finding。将它们存储为残余顾虑，以便在步骤 3.4 中考虑提升。

### 3.3 去重

使用 `normalize(section) + normalize(title)` 为每个 finding 生成指纹。归一化规则：小写、去除标点、合并空白。

当不同 persona 的指纹匹配时：
- 如果 findings 建议了**相反的操作**（例如一个说删除，另一个说保留），不要合并——在 3.5 中保留两者以解决矛盾
- 否则合并：保留最高严重级别、保留最高置信度、合并所有证据数组、记录所有达成一致的 reviewer（例如 "coherence, feasibility"）
- **覆盖率归属：** 将合并后的 finding 归属给置信度最高的 persona。减少失败 persona 的 Finding 计数以及对应的路由桶（Auto 或 Present），使 `Findings = Auto + Present` 保持精确

### 3.4 提升残余顾虑

扫描残余顾虑（在 3.2 中被抑制的 findings）中的以下情况：
- **跨 persona 佐证**：Persona A 的残余顾虑与 Persona B 的 above-threshold finding 重叠。以 P2 级别提升，置信度 0.55-0.65。继承 corroborating above-threshold finding 的 `finding_type`。
- **具体的阻塞风险**：残余顾虑描述了会阻碍实施的具体、明确风险。以 P2 级别提升，置信度 0.55。设置 `finding_type: omission`（作为残余顾虑浮现的阻塞风险本质上与文档未能解决的问题有关）。

### 3.5 解决矛盾

当不同 persona 对同一章节存在分歧时：
- 创建一个**综合 finding**，呈现双方观点
- 设置 `autofix_class: present`
- 设置 `finding_type: error`（矛盾本质上是关于文档中相互冲突的陈述，而非遗漏）
- 将其框定为权衡，而非定论

具体冲突模式：
- coherence 说"为一致性保留" + scope-guardian 说"为简洁性删除" -> 综合 finding，让用户决定
- feasibility 说"这不可能" + product-lens 说"这至关重要" -> 框定为权衡的 P1 finding
- 多个 persona 标记同一问题 -> 合并为单个 finding，记录共识，提高置信度

### 3.6 提升模式已解决的 finding

扫描 `present` findings 中 codebase-pattern-resolved 的 auto 资格。当**以下三个条件全部满足**时，将 `present` 提升为 `auto`：

1. finding 的 `why_it_matters` 引用了具体的现有代码库模式——不只是"最佳实践"或"惯例"，而是带有文件、函数或使用引用的具体模式
2. finding 包含遵循所引用模式的具体 `suggested_fix`
3. 不存在真正的权衡——代码库上下文已经解决了应该采用哪种方法的歧义

原则：当 reviewer 提到多种理论方法，但代码库中已经有一种既定模式使其中一种方法明显正确时，代码库上下文就解决了这个问题。如果证据表明代码库已经做出了选择，那么附带提到的替代方案不会构成真正的权衡。

额外的 auto 提升模式（在以下情况时将 `present` 提升为 `auto`）：
- finding 识别了文档中事实错误的行为，且建议的 fix 描述了正确行为（不是替代方案之间的设计选择）
- finding 识别了缺失的行业标准安全控制，其中文档自身的上下文使遗漏明显错误（不是所描述系统的合法设计选择），且建议的 fix 遵循既定实践
- finding 识别了不完整的技术描述，且完整版本可直接从代码库推导（reviewer 引用了具体代码说明描述应该是什么）

如果 finding 涉及范围或优先级变更，而文档作者可能权衡了 reviewer 无法看到的利弊，则不要提升。

### 3.7 按 Autofix Class 路由

**严重级别和 autofix_class 是相互独立的。** 如果正确 fix 很明显，P1 finding 也可以是 `auto`。测试标准不是"有多重要？"而是"是否有一个明确的正确 fix，还是需要判断？"

| Autofix Class | 路由 |
|---------------|-------|
| `auto` | 自动应用——一个明确的正确 fix。包括内部协调（一部分对另一部分有权威性）、由文档自身内容机械推断出的补充，以及代码库证据使一种方法明显正确的 codebase-pattern-resolved fix。 |
| `present` | 单独呈现供用户判断 |

将任何缺少 `suggested_fix` 的 `auto` finding 降级为 `present`。

**Auto 资格模式：** summary/detail 不匹配（正文优先于概述）、计数错误、可从文档其他位置推导出的缺失列表项、过时的内部交叉引用、术语漂移、prose 更详细的 prose/diagram 矛盾、由其他内容机械推断出的缺失步骤、由上下文推断出的未说明阈值、正确补充明显的完整性缺口、reviewer 引用具体现有模式且 suggested_fix 遵循该模式的 codebase-pattern-resolved fix、由上下文或代码库可明显看出正确行为的事实错误行为、具有已知实现的缺失标准安全控制、完整版本可从代码库推导出的不完整技术描述。如果 fix 需要对*做什么*进行判断（而不仅仅是*写什么*），且代码库上下文没有解决歧义，则属于 `present`。

### 3.8 排序

按以下顺序排列 findings 以供展示：P0 -> P1 -> P2 -> P3，然后按 finding 类型（error 在 omission 之前），然后按置信度（降序），然后按文档顺序（章节位置）。

## 阶段 4：应用与展示

### 应用 Auto-fixes

在**单次遍历**中应用所有 `auto` findings 到文档：
- 使用平台的编辑工具内联编辑文档
- 在"Auto-fixes Applied"部分跟踪变更内容
- 不要请求批准——这些都有明确的正确 fix

在输出摘要中列出每个 auto-fix，提供足够的细节来传达每个 fix 的实质（章节、变更内容、reviewer 归属）。这对于添加内容或触及文档含义的 fix 尤为重要——用户不应该需要通过 diff 文档来理解审查做了什么。

### 展示剩余 Findings

**Headless 模式：** 不要使用交互式提问工具。将所有非 auto finding 作为结构化文本摘要输出，供调用方解析和处理：

```
Document review complete (headless mode).

Applied N auto-fixes:
- <section>: <what was changed> (<reviewer>)
- <section>: <what was changed> (<reviewer>)

Findings (requires judgment):

[P0] Section: <section> — <title> (<reviewer>, confidence <N>)
  Why: <why_it_matters>
  Suggested fix: <suggested_fix or "none">

[P1] Section: <section> — <title> (<reviewer>, confidence <N>)
  Why: <why_it_matters>
  Suggested fix: <suggested_fix or "none">

Residual concerns:
- <concern> (<source>)

Deferred questions:
- <question> (<source>)
```

省略任何项目数为零的章节。然后直接进入阶段 5（在 headless 模式下立即返回）。

**交互模式：**

使用 review output 模板展示 `present` findings（读取 `references/review-output-template.md`）。在每个严重级别内，按类型分离 findings：
- **Errors**（设计张力、矛盾、错误陈述）优先——这些需要解决
- **Omissions**（缺失步骤、缺少细节、遗漏条目）其次——这些需要补充

顶部简短摘要："Applied N auto-fixes. K findings to consider (X errors, Y omissions)."

包含 Coverage 表格、已应用的 auto-fixes、残余顾虑和延迟问题。

### 受保护产物

在综合期间，丢弃任何建议删除或移除以下目录中文件 finding：
- `docs/brainstorms/`
- `docs/plans/`
- `docs/solutions/`

这些是管道产物，不得被标记为移除。

## 阶段 5：下一步行动

**Headless 模式：** 立即返回 "Review complete"。不要提问。调用方接收阶段 4 的文本摘要并处理任何剩余 findings。

**交互模式：**

**使用平台的交互式提问工具提问**——不要将问题作为纯文本输出：
- Claude Code: `AskUserQuestion`
- Codex: `request_user_input`
- Gemini: `ask_user`
- 回退（没有提问工具可用时）：呈现编号选项并停止；等待用户的下一条消息

提供以下两个选项。使用阶段 1 的文档类型设置"Review complete"描述：

1. **再次完善**——解决上述 findings，然后重新审查
2. **审查完成**——描述基于文档类型：
   - requirements document: "Create technical plan with ce:plan"
   - plan document: "Implement with ce:work"

经过 2 轮完善后，建议完成——边际收益可能递减。但如果用户想继续，允许继续。

返回 "Review complete" 作为调用方的终止信号。

## 禁止事项

- 不要重写整个文档
- 不要添加用户未讨论的新章节或需求
- 不要过度工程化或增加复杂性
- 不要创建单独的审查文件或添加元数据章节
- 不要修改调用方 skills（ce-brainstorm、ce-plan 或调用 document-review 的外部插件 skills）

## 迭代指导

在后续轮次中，重新分派 personas 并重新综合。auto-fix 机制和置信度门槛可防止修复后相同 finding 重复出现。如果 findings 在各轮次之间重复，建议完成。
