<overview>
从最原始的工具开始：bash、文件操作、基础存储。这能验证架构是否可行，并揭示智能体真正需要什么。随着模式逐渐浮现，再有意识地添加领域专用工具。本文档涵盖何时以及如何从原始工具演进为领域工具，以及何时升级为优化代码。
</overview>

<start_with_primitives>
## 从纯原始工具开始

每个智能体原生系统都应从尽可能原子的工具起步：

- `read_file` / `write_file` / `list_files`
- `bash`（用于其他一切）
- 基础存储（`store_item` / `get_item`）
- HTTP 请求（`fetch_url`）

**为什么从这里开始：**

1. **验证架构** - 如果原始工具能跑通，说明你的提示词在发挥作用
2. **揭示真实需求** - 你会发现哪些领域概念真正重要
3. **最大灵活性** - 智能体可以做任何事，而不只是你预先设想的事
4. **倒逼优质提示词** - 你无法把工具逻辑当作拐杖

### 示例：从原始工具开始

```typescript
// 一开始只用这些
const tools = [
  tool("read_file", { path: z.string() }, ...),
  tool("write_file", { path: z.string(), content: z.string() }, ...),
  tool("list_files", { path: z.string() }, ...),
  tool("bash", { command: z.string() }, ...),
];

// 提示词负责领域逻辑
const prompt = `
处理反馈时：
1. 从 data/feedback.json 读取现有反馈
2. 添加新反馈，并评估重要性（1-5）
3. 写入更新后的文件
4. 如果重要性 >= 4，在 data/alerts/ 中创建通知文件
`;
```
</start_with_primitives>

<when_to_add_domain_tools>
## 何时添加领域工具

随着模式浮现，你会想要添加领域专用工具。这很好——但要有意识地去做。

### 词汇锚定

**添加领域工具的时机：** 智能体需要理解领域概念时。

一个 `create_note` 工具比“把文件写到 notes 目录并按这个格式”更能教会智能体在你的系统中“note”意味着什么。

```typescript
// 没有领域工具 - 智能体必须推断结构
await agent.chat("Create a note about the meeting");
// 智能体：写到... notes/? documents/? 什么格式？

// 有领域工具 - 词汇被锚定
tool("create_note", {
  title: z.string(),
  content: z.string(),
  tags: z.array(z.string()).optional(),
}, async ({ title, content, tags }) => {
  // 工具强制执行结构，智能体理解 "note"
});
```

### 护栏

**添加领域工具的时机：** 某些操作需要验证或约束，不应留给智能体判断。

```typescript
// publish_to_feed 可能强制执行格式要求或内容策略
tool("publish_to_feed", {
  bookId: z.string(),
  content: z.string(),
  headline: z.string().max(100),  // 强制标题长度
}, async ({ bookId, content, headline }) => {
  // 验证内容是否符合指南
  if (containsProhibitedContent(content)) {
    return { text: "Content doesn't meet guidelines", isError: true };
  }
  // 强制执行正确结构
  await feedService.publish({ bookId, content, headline, publishedAt: new Date() });
});
```

### 效率

**添加领域工具的时机：** 常见操作需要多次原始工具调用才能完成。

```typescript
// 原始方案：多次调用
await agent.chat("Get book details");
// 智能体：读取 library.json、解析、查找书籍、读取 full_text.txt、读取 introduction.md...

// 领域工具：一次调用完成常见操作
tool("get_book_with_content", { bookId: z.string() }, async ({ bookId }) => {
  const book = await library.getBook(bookId);
  const fullText = await readFile(`Research/${bookId}/full_text.txt`);
  const intro = await readFile(`Research/${bookId}/introduction.md`);
  return { text: JSON.stringify({ book, fullText, intro }) };
});
```
</when_to_add_domain_tools>

<the_rule>
## 领域工具的规则

**领域工具应当代表用户视角下的一个概念性动作。**

它们可以包含机械性验证，但**关于做什么或是否做的判断应留在提示词中**。

### 错误：打包判断

```typescript
// 错误 - analyze_and_publish 把判断打包进工具
tool("analyze_and_publish", async ({ input }) => {
  const analysis = analyzeContent(input);      // 工具决定如何分析
  const shouldPublish = analysis.score > 0.7;  // 工具决定是否发布
  if (shouldPublish) {
    await publish(analysis.summary);            // 工具决定发布什么
  }
});
```

### 正确：一个动作，由智能体决定

```typescript
// 正确 - 分离工具，由智能体决定
tool("analyze_content", { content: z.string() }, ...);  // 返回分析结果
tool("publish", { content: z.string() }, ...);          // 发布智能体提供的内容

// 提示词："分析内容。如果质量高，发布一个摘要。"
// 智能体决定什么是"高质量"，以及写什么摘要。
```

### 检验标准

问：“这里是谁在做决定？”

- 如果答案是“工具代码” → 你把判断编码进去了，需要重构
- 如果答案是“基于提示词的智能体” → 很好
</the_rule>

<keep_primitives_available>
## 保持原始工具可用

**领域工具是捷径，不是大门。**

除非有特定理由限制访问（安全、数据完整性），否则智能体仍应能使用底层原始工具处理边缘情况。

```typescript
// 常见情况的领域工具
tool("create_note", { title, content }, ...);

// 但原始工具仍可用于边缘情况
tool("read_file", { path }, ...);
tool("write_file", { path, content }, ...);

// 智能体通常用 create_note，但遇到奇怪的边缘情况时：
// "在非标准位置创建带自定义元数据的 note"
// → 智能体直接使用 write_file
```

### 何时限制访问

限制访问（让领域工具成为唯一途径）适用于：

- **安全：** 用户认证、支付处理
- **数据完整性：** 必须维持不变量的操作
- **审计要求：** 必须以特定方式记录的操作

**默认是开放的。** 当你确实要限制某样东西时，做一个有明确理由的有意识决定。
</keep_primitives_available>

<graduating_to_code>
## 升级为代码

某些操作需要从智能体编排转移到优化代码，以提升性能或可靠性。

### 演进路径

```
阶段 1：智能体使用原始工具循环
         → 灵活，验证概念
         → 慢，可能昂贵

阶段 2：为常见操作添加领域工具
         → 更快，仍由智能体编排
         → 智能体仍决定何时/是否使用

阶段 3：对热点路径，用优化代码实现
         → 快速、确定性
         → 智能体仍可触发，但执行的是代码
```

### 演进示例

**阶段 1：纯原始工具**
```markdown
提示词："当用户请求摘要时，读取 /notes 中的所有笔记，
        分析它们，并将摘要写入 /summaries/{date}.md"

智能体：调用 read_file 20 次，推理内容，写入摘要
时间：30 秒，50k tokens
```

**阶段 2：领域工具**
```typescript
tool("get_all_notes", {}, async () => {
  const notes = await readAllNotesFromDirectory();
  return { text: JSON.stringify(notes) };
});

// 智能体仍决定如何总结，但检索更快
// 时间：10 秒，30k tokens
```

**阶段 3：优化代码**
```typescript
tool("generate_weekly_summary", {}, async () => {
  // 热点路径的完整代码操作
  const notes = await getNotes({ since: oneWeekAgo });
  const summary = await generateSummary(notes);  // 可以用更便宜的模型
  await writeSummary(summary);
  return { text: "Summary generated" };
});

// 智能体只需触发
// 时间：2 秒，5k tokens
```

### 注意事项

**即使操作升级为代码，智能体仍应能够：**

1. 自己触发优化后的操作
2. 对优化路径不处理的边缘情况回退到原始工具

升级是为了效率。**能力对等仍然成立。** 优化不会让智能体失去能力。
</graduating_to_code>

<decision_framework>
## 决策框架

### 我应该添加领域工具吗？

| 问题 | 如果是 |
|----------|--------|
| 智能体对这个概念感到困惑吗？ | 添加用于词汇锚定 |
| 这个操作需要智能体不应决定的验证吗？ | 添加护栏 |
| 这是一个常见的多步操作吗？ | 添加用于提升效率 |
| 修改行为需要改代码吗？ | 保留在提示词中 |

### 我应该升级为代码吗？

| 问题 | 如果是 |
|----------|--------|
| 这个操作被频繁调用吗？ | 考虑升级 |
| 延迟是否显著重要？ | 考虑升级 |
| token 成本是否有问题？ | 考虑升级 |
| 需要确定性行为吗？ | 升级为代码 |
| 操作需要复杂状态管理吗？ | 升级为代码 |

### 我应该限制访问吗？

| 问题 | 如果是 |
|----------|--------|
| 有安全要求吗？ | 适当限制 |
| 这个操作必须保持数据完整性吗？ | 适当限制 |
| 有审计/合规要求吗？ | 适当限制 |
| 只是"更安全"但没有具体风险？ | 保持原始工具可用 |
</decision_framework>

<examples>
## 示例

### 反馈处理的演进

**阶段 1：仅原始工具**
```typescript
tools: [read_file, write_file, bash]
prompt: "将反馈存储在 data/feedback.json 中，重要时通知"
// 智能体自己搞定 JSON 结构、重要性标准、通知方式
```

**阶段 2：用于词汇的领域工具**
```typescript
tools: [
  store_feedback,      // 用正确结构锚定 "feedback" 概念
  send_notification,   // 用正确渠道锚定 "notify"
  read_file,           // 边缘情况仍可用
  write_file,
]
prompt: "使用 store_feedback 存储反馈。重要性 >= 4 时通知。"
// 智能体仍决定重要性，但词汇被锚定
```

**阶段 3：热点路径升级**
```typescript
tools: [
  process_feedback_batch,  // 针对高吞吐量处理优化
  store_feedback,          // 用于单条项目
  send_notification,
  read_file,
  write_file,
]
// 批处理是代码，但智能体仍可在特殊情况下使用 store_feedback
```

### 何时不应添加领域工具

**不要为了"更干净"而添加领域工具：**
```typescript
// 没必要 - 智能体可以组合原始工具
tool("organize_files_by_date", ...)  // 直接用 move_file + 判断即可

// 没必要 - 把决定放错了地方
tool("decide_file_importance", ...)  // 这是提示词的领域
```

**如果行为可能变化，不要添加领域工具：**
```typescript
// 不好 - 被代码锁定
tool("generate_standard_report", ...)  // 如果报告格式会演进怎么办？

// 更好 - 保留在提示词中
prompt: "生成一份涵盖 X、Y、Z 的报告。格式要易读。"
// 可以通过编辑提示词调整格式
```
</examples>

<checklist>
## 检查清单：从原始工具到领域工具

### 起步阶段
- [ ] 从纯原始工具开始（read、write、list、bash）
- [ ] 把行为写在提示词里，而不是工具逻辑里
- [ ] 让模式从实际使用中自然浮现

### 添加领域工具
- [ ] 有明确理由：词汇锚定、护栏或效率
- [ ] 工具代表一个概念性动作
- [ ] 判断留在提示词中，不在工具代码里
- [ ] 原始工具与领域工具并存

### 升级为代码
- [ ] 已识别热点路径（频繁、延迟敏感或昂贵）
- [ ] 优化版本没有移除智能体能力
- [ ] 边缘情况仍可回退到原始工具

### 限制访问的决策
- [ ] 每个限制都有具体理由（安全、完整性、审计）
- [ ] 默认是开放访问
- [ ] 限制是有意识的决定，不是默认值
</checklist>
