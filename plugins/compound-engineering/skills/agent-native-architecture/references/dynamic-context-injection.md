<overview>
如何将动态运行时上下文注入智能体系统提示词。智能体需要了解应用中有什么，才能知道它可以处理什么。静态提示词不够——智能体需要看到与用户相同的上下文。

**核心原则：** 用户的上下文就是智能体的上下文。
</overview>

<why_context_matters>
## 为什么需要动态上下文注入？

静态系统提示词告诉智能体它**能**做什么。动态上下文告诉它现在**立刻**能用用户的实际数据做什么。

**失败案例：**
```
用户："在我的阅读动态里写一点关于叶卡捷琳娜大帝的内容"
智能体："你在说什么系统？我不确定阅读动态是什么意思。"
```

智能体失败是因为它不知道：
- 用户书库中有哪些书
- “阅读动态”是什么
- 它有什么工具可以发布到那里

**修复方法：** 将应用状态的运行时上下文注入系统提示词。
</why_context_matters>

<pattern name="context-injection">
## 上下文注入模式

动态构建系统提示词，包含当前应用状态：

```swift
func buildSystemPrompt() -> String {
    // 收集当前状态
    let availableBooks = libraryService.books
    let recentActivity = analysisService.recentRecords(limit: 10)
    let userProfile = profileService.currentProfile

    return """
    # 你的身份

    你是 \(userProfile.name) 书库的阅读助手。

    ## 用户书库中的可用书籍

    \(availableBooks.map { "- \"\($0.title)\" 作者 \($0.author) (id: \($0.id))" }.joined(separator: "\n"))

    ## 近期阅读活动

    \(recentActivity.map { "- 分析了 \"\($0.bookTitle)\": \($0.excerptPreview)" }.joined(separator: "\n"))

    ## 你的能力

    - **publish_to_feed**: 创建出现在动态标签页中的洞察
    - **read_library**: 查看书籍、高亮和分析
    - **web_search**: 在互联网上搜索研究资料
    - **write_file**: 将研究保存到 Documents/Research/{bookId}/

    当用户提到 "the feed" 或 "reading feed" 时，他们指的是显示洞察的动态标签页。使用 `publish_to_feed` 在那里创建内容。
    """
}
```
</pattern>

<what_to_inject>
## 注入什么上下文

### 1. 可用资源

智能体可以访问哪些数据/文件？

```swift
## 用户书库中的可用内容

书籍：
- "Moby Dick" 作者 Herman Melville (id: book_123)
- "1984" 作者 George Orwell (id: book_456)

研究文件夹：
- Documents/Research/book_123/ (3 个文件)
- Documents/Research/book_456/ (1 个文件)
```

### 2. 当前状态

用户最近做了什么？当前上下文是什么？

```swift
## 近期活动

- 2 小时前：高亮了 "1984" 中关于监控的段落
- 昨天：完成了 "Moby Dick" 鲸鱼象征意义的研究
- 本周：向书库添加了 3 本新书
```

### 3. 能力映射

什么工具映射到什么 UI 功能？使用用户的语言。

```swift
## 你能做什么

| 用户说的话 | 你应该使用 | 结果 |
|-----------|----------------|--------|
| "my feed" / "reading feed" | `publish_to_feed` | 在动态标签页中创建洞察 |
| "my library" / "my books" | `read_library` | 显示他们的书籍收藏 |
| "research this" | `web_search` + `write_file` | 保存到研究文件夹 |
| "my profile" | `read_file("profile.md")` | 显示阅读个人资料 |
```

### 4. 领域词汇

解释用户可能使用的应用特定术语。

```swift
## 词汇表

- **Feed**：显示阅读洞察和分析的动态标签页
- **Research folder**：Documents/Research/{bookId}/，存储研究资料的位置
- **Reading profile**：描述用户阅读偏好的 markdown 文件
- **Highlight**：用户在书中标记的段落
```
</what_to_inject>

<implementation_patterns>
## 实现模式

### 模式 1：基于服务的注入（Swift/iOS）

```swift
class AgentContextBuilder {
    let libraryService: BookLibraryService
    let profileService: ReadingProfileService
    let activityService: ActivityService

    func buildContext() -> String {
        let books = libraryService.books
        let profile = profileService.currentProfile
        let activity = activityService.recent(limit: 10)

        return """
        ## 书库（\(books.count) 本书）
        \(formatBooks(books))

        ## 个人资料
        \(profile.summary)

        ## 近期活动
        \(formatActivity(activity))
        """
    }

    private func formatBooks(_ books: [Book]) -> String {
        books.map { "- \"\($0.title)\" (id: \($0.id))" }.joined(separator: "\n")
    }
}

// 在智能体初始化中使用
let context = AgentContextBuilder(
    libraryService: .shared,
    profileService: .shared,
    activityService: .shared
).buildContext()

let systemPrompt = basePrompt + "\n\n" + context
```

### 模式 2：基于 Hook 的注入（TypeScript）

```typescript
interface ContextProvider {
  getContext(): Promise<string>;
}

class LibraryContextProvider implements ContextProvider {
  async getContext(): Promise<string> {
    const books = await db.books.list();
    const recent = await db.activity.recent(10);

    return `
## 书库
${books.map(b => `- "${b.title}" (${b.id})`).join('\n')}

## 近期活动
${recent.map(r => `- ${r.description}`).join('\n')}
    `.trim();
  }
}

// 组合多个提供者
async function buildSystemPrompt(providers: ContextProvider[]): Promise<string> {
  const contexts = await Promise.all(providers.map(p => p.getContext()));
  return [BASE_PROMPT, ...contexts].join('\n\n');
}
```

### 模式 3：基于模板的注入

```markdown
# 系统提示词模板（system-prompt.template.md）

你是一个阅读助手。

## 可用书籍

{{#each books}}
- "{{title}}" 作者 {{author}} (id: {{id}})
{{/each}}

## 能力

{{#each capabilities}}
- **{{name}}**: {{description}}
{{/each}}

## 近期活动

{{#each recentActivity}}
- {{timestamp}}: {{description}}
{{/each}}
```

```typescript
// 在运行时渲染
const prompt = Handlebars.compile(template)({
  books: await libraryService.getBooks(),
  capabilities: getCapabilities(),
  recentActivity: await activityService.getRecent(10),
});
```
</implementation_patterns>

<context_freshness>
## 上下文新鲜度

上下文应在智能体初始化时注入，并在长会话期间可选地刷新。

**初始化时：**
```swift
// 启动智能体时始终注入新鲜上下文
func startChatAgent() async -> AgentSession {
    let context = await buildCurrentContext()  // 新鲜上下文
    return await AgentOrchestrator.shared.startAgent(
        config: ChatAgent.config,
        systemPrompt: basePrompt + context
    )
}
```

**长会话期间（可选）：**
```swift
// 对于长期运行的智能体，提供一个刷新工具
tool("refresh_context", "获取当前应用状态") { _ in
    let books = libraryService.books
    let recent = activityService.recent(10)
    return """
    当前书库：\(books.count) 本书
    近期：\(recent.map { $0.summary }.joined(separator: ", "))
    """
}
```

**不要做的事：**
```swift
// 不要：使用应用启动时的陈旧上下文
let cachedContext = appLaunchContext  // 已过时！
// 书籍可能已被添加，活动可能已改变
```
</context_freshness>

<examples>
## 真实案例：Every Reader

Every Reader 应用为其聊天智能体注入上下文：

```swift
func getChatAgentSystemPrompt() -> String {
    // 获取当前书库状态
    let books = BookLibraryService.shared.books
    let analyses = BookLibraryService.shared.analysisRecords.prefix(10)
    let profile = ReadingProfileService.shared.getProfileForSystemPrompt()

    let bookList = books.map { book in
        "- \"\(book.title)\" 作者 \(book.author) (id: \(book.id))"
    }.joined(separator: "\n")

    let recentList = analyses.map { record in
        let title = books.first { $0.id == record.bookId }?.title ?? "Unknown"
        return "- 来自 \"\(title)\": \"\(record.excerptPreview)\""
    }.joined(separator: "\n")

    return """
    # 阅读助手

    你帮助用户进行阅读和书籍研究。

    ## 用户书库中的可用书籍

    \(bookList.isEmpty ? "还没有书籍。" : bookList)

    ## 近期阅读日志（最新分析）

    \(recentList.isEmpty ? "还没有分析。" : recentList)

    ## 阅读个人资料

    \(profile)

    ## 你的能力

    - **发布到动态**：使用 `publish_to_feed` 创建出现在动态标签页中的洞察
    - **书库访问**：使用 `read_library` 查看书籍和高亮
    - **研究**：搜索网页并保存到 Documents/Research/{bookId}/
    - **个人资料**：读取/更新用户的阅读个人资料

    当用户要求你 "为他们的动态写点什么" 或 "添加到我的阅读动态" 时，
    使用 `publish_to_feed` 工具并传入相关的 book_id。
    """
}
```

**结果：** 当用户说 "在我的阅读动态里写一点关于叶卡捷琳娜大帝的内容" 时，智能体：
1. 看到 "reading feed" → 知道使用 `publish_to_feed`
2. 看到可用书籍 → 找到相关的书籍 ID
3. 为动态标签页创建适当的内容
</examples>

<checklist>
## 上下文注入检查清单

在启动智能体之前：
- [ ] 系统提示词包含当前资源（书籍、文件、数据）
- [ ] 智能体可以看到近期活动
- [ ] 能力已映射到用户词汇
- [ ] 领域特定术语已解释
- [ ] 上下文是新鲜的（在智能体启动时收集，非缓存）

添加新特性时：
- [ ] 新资源已包含在上下文注入中
- [ ] 新能力已在系统提示词中记录
- [ ] 该特性的用户词汇已映射
</checklist>
