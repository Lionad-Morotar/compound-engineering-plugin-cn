<overview>
如何将现有的智能体代码重构为遵循提示词原生原则。目标：将行为从代码迁移到提示词中，并将工具简化为原子能力。
</overview>

<diagnosis>
## 诊断非提示词原生代码

你的智能体不是提示词原生的迹象：

**工具中编码了工作流：**
```typescript
// 红旗：工具包含业务逻辑
tool("process_feedback", async ({ message }) => {
  const category = categorize(message);        // 逻辑在代码中
  const priority = calculatePriority(message); // 逻辑在代码中
  await store(message, category, priority);    // 编排逻辑在代码中
  if (priority > 3) await notify();            // 决策在代码中
});
```

**智能体调用函数而不是自己思考：**
```typescript
// 红旗：智能体只是函数调用器
"Use process_feedback to handle incoming messages"
// vs.
"When feedback comes in, decide importance, store it, notify if high"
```

**对智能体能力设置人为限制：**
```typescript
// 红旗：工具阻止智能体做用户能做的事
tool("read_file", async ({ path }) => {
  if (!ALLOWED_PATHS.includes(path)) {
    throw new Error("Not allowed to read this file");
  }
  return readFile(path);
});
```

**提示词指定 HOW 而不是 WHAT：**
```markdown
// 红旗：对智能体微观管理
When creating a summary:
1. Use exactly 3 bullet points
2. Each bullet must be under 20 words
3. Format with em-dashes for sub-points
4. Bold the first word of each bullet
```
</diagnosis>

<refactoring_workflow>
## 逐步重构

**第 1 步：识别工作流工具**

列出所有工具。标记任何具有以下特征的：
- 包含业务逻辑（分类、计算、决策）
- 编排多个操作
- 代替智能体做决策
- 包含基于内容的条件逻辑（if/else）

**第 2 步：提取原子能力**

对于每个工作流工具，识别其底层原子能力：

| 工作流工具 | 隐藏的原子能力 |
|---------------|-------------------|
| `process_feedback` | `store_item`, `send_message` |
| `generate_report` | `read_file`, `write_file` |
| `deploy_and_notify` | `git_push`, `send_message` |

**第 3 步：将行为迁移到提示词**

将工作流工具中的逻辑用自然语言表达：

```typescript
// 重构前（在代码中）：
async function processFeedback(message) {
  const priority = message.includes("crash") ? 5 :
                   message.includes("bug") ? 4 : 3;
  await store(message, priority);
  if (priority >= 4) await notify();
}
```

```markdown
// 重构后（在提示词中）：
## Feedback Processing

When someone shares feedback:
1. Rate importance 1-5:
   - 5: Crashes, data loss, security issues
   - 4: Bug reports with clear reproduction steps
   - 3: General suggestions, minor issues
2. Store using store_item
3. If importance >= 4, notify the team

Use your judgment. Context matters more than keywords.
```

**第 4 步：将工具简化为原子能力**

```typescript
// 重构前：1 个工作流工具
tool("process_feedback", { message, category, priority }, ...complex logic...)

// 重构后：2 个原子工具
tool("store_item", { key: z.string(), value: z.any() }, ...simple storage...)
tool("send_message", { channel: z.string(), content: z.string() }, ...simple send...)
```

**第 5 步：移除人为限制**

```typescript
// 重构前：能力受限
tool("read_file", async ({ path }) => {
  if (!isAllowed(path)) throw new Error("Forbidden");
  return readFile(path);
});

// 重构后：完整能力
tool("read_file", async ({ path }) => {
  return readFile(path);  // Agent can read anything
});
// Use approval gates for WRITES, not artificial limits on READS
```

**第 6 步：以结果而非流程进行测试**

不要测试"它是否调用了正确的函数？"，而是测试"它是否达成了目标结果？"

```typescript
// 重构前：测试流程
expect(mockProcessFeedback).toHaveBeenCalledWith(...)

// 重构后：测试结果
// Send feedback → Check it was stored with reasonable importance
// Send high-priority feedback → Check notification was sent
```
</refactoring_workflow>

<before_after>
## 重构前后示例

**示例 1：反馈处理**

重构前：
```typescript
tool("handle_feedback", async ({ message, author }) => {
  const category = detectCategory(message);
  const priority = calculatePriority(message, category);
  const feedbackId = await db.feedback.insert({
    id: generateId(),
    author,
    message,
    category,
    priority,
    timestamp: new Date().toISOString(),
  });

  if (priority >= 4) {
    await discord.send(ALERT_CHANNEL, `High priority feedback from ${author}`);
  }

  return { feedbackId, category, priority };
});
```

重构后：
```typescript
// 简单存储原子能力
tool("store_feedback", async ({ item }) => {
  await db.feedback.insert(item);
  return { text: `Stored feedback ${item.id}` };
});

// 简单消息原子能力
tool("send_message", async ({ channel, content }) => {
  await discord.send(channel, content);
  return { text: "Sent" };
});
```

系统提示词：
```markdown
## Feedback Processing

When someone shares feedback:
1. Generate a unique ID
2. Rate importance 1-5 based on impact and urgency
3. Store using store_feedback with the full item
4. If importance >= 4, send a notification to the team channel

Importance guidelines:
- 5: Critical (crashes, data loss, security)
- 4: High (detailed bug reports, blocking issues)
- 3: Medium (suggestions, minor bugs)
- 2: Low (cosmetic, edge cases)
- 1: Minimal (off-topic, duplicates)
```

**示例 2：报告生成**

重构前：
```typescript
tool("generate_weekly_report", async ({ startDate, endDate, format }) => {
  const data = await fetchMetrics(startDate, endDate);
  const summary = summarizeMetrics(data);
  const charts = generateCharts(data);

  if (format === "html") {
    return renderHtmlReport(summary, charts);
  } else if (format === "markdown") {
    return renderMarkdownReport(summary, charts);
  } else {
    return renderPdfReport(summary, charts);
  }
});
```

重构后：
```typescript
tool("query_metrics", async ({ start, end }) => {
  const data = await db.metrics.query({ start, end });
  return { text: JSON.stringify(data, null, 2) };
});

tool("write_file", async ({ path, content }) => {
  writeFileSync(path, content);
  return { text: `Wrote ${path}` };
});
```

系统提示词：
```markdown
## Report Generation

When asked to generate a report:
1. Query the relevant metrics using query_metrics
2. Analyze the data and identify key trends
3. Create a clear, well-formatted report
4. Write it using write_file in the appropriate format

Use your judgment about format and structure. Make it useful.
```
</before_after>

<common_challenges>
## 常见重构挑战

**"但智能体可能会犯错！"**

是的，你可以迭代。修改提示词以添加指导：
```markdown
// 重构前
Rate importance 1-5.

// 重构后（如果智能体总是评分过高）
Rate importance 1-5. Be conservative—most feedback is 2-3.
Only use 4-5 for truly blocking or critical issues.
```

**"工作流很复杂！"**

复杂的工作流仍然可以用提示词表达。智能体很聪明。
```markdown
When processing video feedback:
1. Check if it's a Loom, YouTube, or direct link
2. For YouTube, pass URL directly to video analysis
3. For others, download first, then analyze
4. Extract timestamped issues
5. Rate based on issue density and severity
```

**"我们需要确定性行为！"**

有些操作应该保留在代码中。这没问题。提示词原生不是全有或全无。

保留在代码中：
- 安全验证
- 速率限制
- 审计日志
- 精确格式要求

迁移到提示词：
- 分类决策
- 优先级判断
- 内容生成
- 工作流编排

**"那测试怎么办？"**

测试结果，而非流程：
- "Given this input, does the agent achieve the right result?"
- "Does stored feedback have reasonable importance ratings?"
- "Are notifications sent for truly high-priority items?"
</common_challenges>

<checklist>
## 重构检查清单

诊断：
- [ ] 列出了所有包含业务逻辑的工具
- [ ] 识别了对智能体能力的人为限制
- [ ] 找到了微观管理 HOW 的提示词

重构：
- [ ] 从工作流工具中提取了原子能力
- [ ] 将业务逻辑迁移到系统提示词
- [ ] 移除了人为限制
- [ ] 将工具输入简化为数据而非决策

验证：
- [ ] 智能体用原子能力达成了相同结果
- [ ] 行为可以通过编辑提示词来改变
- [ ] 无需新工具即可添加新特性
</checklist>
