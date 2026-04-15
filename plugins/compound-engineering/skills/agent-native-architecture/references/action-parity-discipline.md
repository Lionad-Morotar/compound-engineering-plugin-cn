<overview>
一套结构化的实践准则，用于确保智能体能够完成用户能做的所有事情。每一个 UI 操作都应该有一个对等的智能体工具。这不是一次性检查，而是需要持续融入开发工作流中的实践。

**核心原则：** 在添加 UI 功能时，在同一个 PR 中添加对应的工具。
</overview>

<why_parity>
## 为什么 Action Parity 很重要

**失败案例：**
```
User: "Write something about Catherine the Great in my reading feed"
Agent: "What system are you referring to? I'm not sure what reading feed means."
```

用户可以通过 UI 发布到他们的 feed，但智能体没有 `publish_to_feed` 工具。修复方法很简单——添加这个工具。但背后的洞察是深刻的：

**用户通过 UI 能做的每一个操作，都必须有一个智能体可以调用的等效工具。**

没有这种对等性：
- 用户会要求智能体做它做不到的事
- 智能体会针对它本应该理解的功能提出澄清问题
- 与直接使用应用相比，智能体显得能力有限
- 用户对智能体的能力失去信任
</why_parity>

<capability_mapping>
## 能力映射表

维护一个从 UI 操作到智能体工具的结构化映射：

| UI Action | UI Location | Agent Tool | System Prompt Reference |
|-----------|-------------|------------|-------------------------|
| View library | Library tab | `read_library` | "View books and highlights" |
| Add book | Library -> Add | `add_book` | "Add books to library" |
| Publish insight | Analysis view | `publish_to_feed` | "Create insights for Feed tab" |
| Start research | Book detail | `start_research` | "Research books via web search" |
| Edit profile | Settings | `write_file(profile.md)` | "Update reading profile" |
| Take screenshot | Camera | N/A (user action) | — |
| Search web | Chat | `web_search` | "Search the internet" |

**添加新功能时同步更新此表格。**

### 你的应用模板

```markdown
# Capability Map - [Your App Name]

| UI Action | UI Location | Agent Tool | System Prompt | Status |
|-----------|-------------|------------|---------------|--------|
| | | | | ⚠️ Missing |
| | | | | ✅ Done |
| | | | | 🚫 N/A |
```

状态含义：
- ✅ Done: 工具已存在且已在 system prompt 中记录
- ⚠️ Missing: UI 操作已存在但尚无智能体等效工具
- 🚫 N/A: 仅限用户的操作（例如生物识别认证、相机拍摄）
</capability_mapping>

<parity_workflow>
## Action Parity 工作流

### 添加新功能时

在合并任何添加 UI 功能的 PR 之前：

```
1. 这是什么操作？
   -> "用户可以从分析视图发布洞察到阅读 feed"

2. 是否已有对应的智能体工具？
   -> 检查工具定义
   -> 如果没有：创建该工具

3. 是否已在 system prompt 中记录？
   -> 检查 system prompt 的能力部分
   -> 如果没有：添加文档说明

4. 上下文是否可用？
   -> 智能体是否知道 "feed" 是什么意思？
   -> 智能体是否能看到可用的书籍？
   -> 如果没有：添加到上下文注入中

5. 更新能力映射表
   -> 在跟踪文档中添加一行
```

### PR 检查清单

添加到你的 PR 模板中：

```markdown
## Agent-Native Checklist

- [ ] 每一个新的 UI 操作都有对应的智能体工具
- [ ] System prompt 已更新以提及新能力
- [ ] 智能体可以访问与 UI 相同的数据
- [ ] 能力映射表已更新
- [ ] 已通过自然语言请求测试
```
</parity_workflow>

<parity_audit>
## Parity 审计

定期对你的应用进行 action parity 缺口审计：

### 第一步：列出所有 UI 操作

遍历每一个界面，列出用户可以做的事情：

```
Library Screen:
- View list of books
- Search books
- Filter by category
- Add new book
- Delete book
- Open book detail

Book Detail Screen:
- View book info
- Start research
- View highlights
- Add highlight
- Share book
- Remove from library

Feed Screen:
- View insights
- Create new insight
- Edit insight
- Delete insight
- Share insight

Settings:
- Edit profile
- Change theme
- Export data
- Delete account
```

### 第二步：检查工具覆盖率

对每个操作进行验证：

```
✅ View list of books      -> read_library
✅ Search books            -> read_library (with query param)
⚠️ Filter by category     -> MISSING (add filter param to read_library)
⚠️ Add new book           -> MISSING (need add_book tool)
✅ Delete book             -> delete_book
✅ Open book detail        -> read_library (single book)

✅ Start research          -> start_research
✅ View highlights         -> read_library (includes highlights)
⚠️ Add highlight          -> MISSING (need add_highlight tool)
⚠️ Share book             -> MISSING (or N/A if sharing is UI-only)

✅ View insights           -> read_library (includes feed)
✅ Create new insight      -> publish_to_feed
⚠️ Edit insight           -> MISSING (need update_feed_item tool)
⚠️ Delete insight         -> MISSING (need delete_feed_item tool)
```

### 第三步：确定缺口优先级

并非所有缺口都同等重要：

**高优先级（用户会主动提出）：**
- Add new book
- Create/edit/delete content
- Core workflow actions

**中优先级（偶尔会被提出）：**
- Filter/search variations
- Export functionality
- Sharing features

**低优先级（很少通过智能体请求）：**
- Theme changes
- Account deletion
- Settings that are UI-preference
</parity_audit>

<tool_design_for_parity>
## 为 Parity 设计工具

### 让工具粒度与 UI 粒度保持一致

如果 UI 有独立的 "Edit" 和 "Delete" 按钮，考虑使用独立的工具：

```typescript
// Matches UI granularity
tool("update_feed_item", { id, content, headline }, ...);
tool("delete_feed_item", { id }, ...);

// vs. combined (harder for agent to discover)
tool("modify_feed_item", { id, action: "update" | "delete", ... }, ...);
```

### 在工具名称中使用用户词汇

```typescript
// Good: Matches what users say
tool("publish_to_feed", ...);  // "publish to my feed"
tool("add_book", ...);         // "add this book"
tool("start_research", ...);   // "research this"

// Bad: Technical jargon
tool("create_analysis_record", ...);
tool("insert_library_item", ...);
tool("initiate_web_scrape_workflow", ...);
```

### 返回与 UI 相同的内容

如果 UI 显示带有详细信息的确认消息，工具也应该如此：

```typescript
// UI shows: "Added 'Moby Dick' to your library"
// Tool should return the same:
tool("add_book", async ({ title, author }) => {
  const book = await library.add({ title, author });
  return {
    text: `Added "${book.title}" by ${book.author} to your library (id: ${book.id})`
  };
});
```
</tool_design_for_parity>

<context_parity>
## 上下文对等（Context Parity）

用户能看到什么，智能体就应该能访问什么。

### 问题所在

```swift
// UI shows recent analyses in a list
ForEach(analysisRecords) { record in
    AnalysisRow(record: record)
}

// But system prompt only mentions books, not analyses
let systemPrompt = """
## Available Books
\(books.map { $0.title })
// Missing: recent analyses!
"""
```

用户能看到他们的阅读日志，但智能体看不到。这造成了脱节。

### 修复方法

```swift
// System prompt includes what UI shows
let systemPrompt = """
## Available Books
\(books.map { "- \($0.title)" }.joined(separator: "\n"))

## Recent Reading Journal
\(analysisRecords.prefix(10).map { "- \($0.summary)" }.joined(separator: "\n"))
"""
```

### 上下文对等检查清单

对于应用中的每一个界面：
- [ ] 这个界面显示了什么数据？
- [ ] 这些数据对智能体是否可用？
- [ ] 智能体能否访问相同级别的细节？
</context_parity>

<continuous_parity>
## 持续维护 Parity

### Git Hooks / CI 检查

```bash
#!/bin/bash
# pre-commit hook: check for new UI actions without tools

# Find new SwiftUI Button/onTapGesture additions
NEW_ACTIONS=$(git diff --cached --name-only | xargs grep -l "Button\|onTapGesture")

if [ -n "$NEW_ACTIONS" ]; then
    echo "⚠️  New UI actions detected. Did you add corresponding agent tools?"
    echo "Files: $NEW_ACTIONS"
    echo ""
    echo "Checklist:"
    echo "  [ ] Agent tool exists for new action"
    echo "  [ ] System prompt documents new capability"
    echo "  [ ] Capability map updated"
fi
```

### 自动化 Parity 测试

```typescript
// parity.test.ts
describe('Action Parity', () => {
  const capabilityMap = loadCapabilityMap();

  for (const [action, toolName] of Object.entries(capabilityMap)) {
    if (toolName === 'N/A') continue;

    test(`${action} has agent tool: ${toolName}`, () => {
      expect(agentTools.map(t => t.name)).toContain(toolName);
    });

    test(`${toolName} is documented in system prompt`, () => {
      expect(systemPrompt).toContain(toolName);
    });
  }
});
```

### 定期审计

安排周期性审查：

```markdown
## Monthly Parity Audit

1. Review all PRs merged this month
2. Check each for new UI actions
3. Verify tool coverage
4. Update capability map
5. Test with natural language requests
```
</continuous_parity>

<examples>
## 真实案例：Feed 缺口

**修复前：** Every Reader 有一个展示洞察的 feed，但智能体没有发布到那里的工具。

```
User: "Write something about Catherine the Great in my reading feed"
Agent: "I'm not sure what system you're referring to. Could you clarify?"
```

**诊断：**
- ✅ UI action: 用户可以从分析视图发布洞察
- ❌ Agent tool: 没有 `publish_to_feed` 工具
- ❌ System prompt: 没有提到 "feed" 或如何发布
- ❌ Context: 智能体不知道 "feed" 是什么意思

**修复：**

```swift
// 1. Add the tool
tool("publish_to_feed",
    "Publish an insight to the user's reading feed",
    {
        bookId: z.string().describe("Book ID"),
        content: z.string().describe("The insight content"),
        headline: z.string().describe("A punchy headline")
    },
    async ({ bookId, content, headline }) => {
        await feedService.publish({ bookId, content, headline });
        return { text: `Published "${headline}" to your reading feed` };
    }
);

// 2. Update system prompt
"""
## Your Capabilities

- **Publish to Feed**: Create insights that appear in the Feed tab using `publish_to_feed`.
  Include a book_id, content, and a punchy headline.
"""

// 3. Add to context injection
"""
When the user mentions "the feed" or "reading feed", they mean the Feed tab
where insights appear. Use `publish_to_feed` to create content there.
"""
```

**修复后：**
```
User: "Write something about Catherine the Great in my reading feed"
Agent: [Uses publish_to_feed to create insight]
       "Done! I've published 'The Enlightened Empress' to your reading feed."
```
</examples>

<checklist>
## Action Parity 检查清单

对于每一个包含 UI 变更的 PR：
- [ ] 列出了所有新的 UI 操作
- [ ] 为每个操作验证了智能体工具的存在
- [ ] 在 system prompt 中更新了新的能力
- [ ] 添加到能力映射表
- [ ] 通过自然语言请求进行了测试

对于定期审计：
- [ ] 遍历了每一个界面
- [ ] 列出了所有可能的用户操作
- [ ] 检查了每个操作的工具覆盖率
- [ ] 按用户请求的可能性确定了缺口优先级
- [ ] 为高优先级缺口创建了 issue
</checklist>
