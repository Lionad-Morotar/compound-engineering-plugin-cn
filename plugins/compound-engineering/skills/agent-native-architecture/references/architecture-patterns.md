<overview>
构建智能体原生系统的架构模式。这些模式源自五项核心原则：对等性、粒度、可组合性、涌现能力以及持续改进。

特性是智能体在循环中运行时达成的结果，而不是你编写的函数。工具是原子原语。智能体负责判断；提示词定义结果。

另请参阅：
- [files-universal-interface.md](./files-universal-interface.md) 文件组织与 context.md 模式
- [agent-execution-patterns.md](./agent-execution-patterns.md) 完成信号与部分完成
- [product-implications.md](./product-implications.md) 渐进披露与审批模式
</overview>

<pattern name="event-driven-agent">
## 事件驱动智能体架构

智能体作为长期运行的进程响应事件。事件转化为提示词。

```
┌─────────────────────────────────────────────────────────────┐
│                    智能体循环                                │
├─────────────────────────────────────────────────────────────┤
│  事件源 → 智能体 (Claude) → 工具调用 → 响应                  │
└─────────────────────────────────────────────────────────────┘
                          │
          ┌───────────────┼───────────────┐
          ▼               ▼               ▼
    ┌─────────┐    ┌──────────┐    ┌───────────┐
    │ 内容工具 │    │  自身工具  │    │  数据工具  │
    └─────────┘    └──────────┘    └───────────┘
    (write_file)   (read_source)   (store_item)
                   (restart)       (list_items)
```

**关键特征：**
- 事件（消息、Webhook、定时器）触发智能体回合
- 智能体根据系统提示词决定如何响应
- 工具是 IO 原语，而非业务逻辑
- 状态通过数据工具在事件之间持久化

**示例：Discord 反馈机器人**
```typescript
// 事件源
client.on("messageCreate", (message) => {
  if (!message.author.bot) {
    runAgent({
      userMessage: `来自 ${message.author} 的新消息："${message.content}"`,
      channelId: message.channelId,
    });
  }
});

// 系统提示词定义行为
const systemPrompt = `
当有人分享反馈时：
1. 热情地确认他们的反馈
2. 如有需要，提出澄清问题
3. 使用反馈工具存储它
4. 更新反馈站点

运用你的判断力来决定重要性和分类。
`;
```
</pattern>

<pattern name="two-layer-git">
## 双层 Git 架构

对于自修改智能体，将代码（共享）与数据（实例特定）分离。

```
┌─────────────────────────────────────────────────────────────┐
│                     GitHub（共享仓库）                        │
│  - src/           （智能体代码）                              │
│  - site/          （Web 界面）                                │
│  - package.json   （依赖项）                                  │
│  - .gitignore     （排除 data/、logs/）                       │
└─────────────────────────────────────────────────────────────┘
                          │
                     git clone
                          │
                          ▼
┌─────────────────────────────────────────────────────────────┐
│                  实例（服务器）                                │
│                                                              │
│  来自 GitHub（受追踪）：                                       │
│  - src/           → 代码变更时推送回                          │
│  - site/          → 推送，触发部署                            │
│                                                              │
│  仅本地（不受追踪）：                                          │
│  - data/          → 实例特定存储                              │
│  - logs/          → 运行时日志                                │
│  - .env           → 密钥                                      │
└─────────────────────────────────────────────────────────────┘
```

**为什么有效：**
- 代码和站点受版本控制（GitHub）
- 原始数据保留在本地（实例特定）
- 站点由数据生成，因此可复现
- 通过 Git 历史自动回滚
</pattern>

<pattern name="multi-instance">
## 多实例分支

每个智能体实例都有自己的分支，同时共享核心代码。

```
main                        # 共享特性、缺陷修复
├── instance/feedback-bot   # 每个 Reader 反馈机器人
├── instance/support-bot    # 客户支持机器人
└── instance/research-bot   # 研究助手
```

**变更流：**
| 变更类型 | 工作分支 | 后续操作 |
|-------------|---------|------|
| 核心特性 | main | 合并到实例分支 |
| 缺陷修复 | main | 合并到实例分支 |
| 实例配置 | 实例分支 | 完成 |
| 实例数据 | 实例分支 | 完成 |

**同步工具：**
```typescript
tool("self_deploy", "从 main 拉取最新代码，重建，重启", ...)
tool("sync_from_instance", "从另一个实例合并", ...)
tool("propose_to_main", "创建 PR 以共享改进", ...)
```
</pattern>

<pattern name="site-as-output">
## 站点作为智能体输出

智能体将生成和维护网站视为自然输出，而非通过专门的站点工具。

```
Discord 消息
      ↓
智能体处理并提取洞察
      ↓
智能体决定需要哪些站点更新
      ↓
智能体使用 write_file 原语写入文件
      ↓
Git commit + push 触发部署
      ↓
站点自动更新
```

**核心洞察：** 不要构建站点生成工具。给智能体文件工具，并在提示词中教它如何创建好的站点。

```markdown
## 站点管理

你维护一个公共反馈站点。当反馈进来时：
1. 使用 write_file 更新 site/public/content/feedback.json
2. 如果站点的 React 组件需要改进，修改它们
3. 提交变更并推送以触发 Vercel 部署

站点应具备：
- 简洁、现代的仪表板美学
- 清晰的视觉层次
- 状态组织（收件箱、活跃、已完成）

你决定结构。把它做好。
```
</pattern>

<pattern name="approval-gates">
## 审批门模式

将“提议”与“应用”分离，用于危险操作。

```typescript
// 待处理变更单独存储
const pendingChanges = new Map<string, string>();

tool("write_file", async ({ path, content }) => {
  if (requiresApproval(path)) {
    // 存储以待审批
    pendingChanges.set(path, content);
    const diff = generateDiff(path, content);
    return {
      text: `变更需要审批。\n\n${diff}\n\n回复 "yes" 以应用。`
    };
  } else {
    // 立即应用
    writeFileSync(path, content);
    return { text: `已写入 ${path}` };
  }
});

tool("apply_pending", async () => {
  for (const [path, content] of pendingChanges) {
    writeFileSync(path, content);
  }
  pendingChanges.clear();
  return { text: "已应用所有待处理变更" };
});
```

**需要审批的内容：**
- src/*.ts（智能体代码）
- package.json（依赖项）
- 系统提示词变更

**不需要审批的内容：**
- data/*（实例数据）
- site/*（生成内容）
- docs/*（文档）
</pattern>

<pattern name="unified-agent-architecture">
## 统一智能体架构

一个执行引擎，多种智能体类型。所有智能体使用相同的编排器，但配置不同。

```
┌─────────────────────────────────────────────────────────────┐
│                    AgentOrchestrator                         │
├─────────────────────────────────────────────────────────────┤
│  - 生命周期管理（启动、暂停、恢复、停止）                      │
│  - 检查点/恢复（用于后台执行）                                │
│  - 工具执行                                                  │
│  - 聊天集成                                                  │
└─────────────────────────────────────────────────────────────┘
          │                    │                    │
    ┌─────┴─────┐        ┌─────┴─────┐        ┌─────┴─────┐
    │  研究     │        │   聊天    │        │  个人资料  │
    │  智能体   │        │  智能体   │        │  智能体   │
    └───────────┘        └───────────┘        └───────────┘
    - web_search         - read_library       - read_photos
    - write_file         - publish_to_feed    - write_file
    - read_file          - web_search         - analyze_image
```

**实现：**

```swift
// 所有智能体使用相同的编排器
let session = try await AgentOrchestrator.shared.startAgent(
    config: ResearchAgent.create(book: book),  // 配置不同
    tools: ResearchAgent.tools,                 // 工具不同
    context: ResearchAgent.context(for: book)   // 上下文不同
)

// 智能体类型定义自己的配置
struct ResearchAgent {
    static var tools: [AgentTool] {
        [
            FileTools.readFile(),
            FileTools.writeFile(),
            WebTools.webSearch(),
            WebTools.webFetch(),
        ]
    }

    static func context(for book: Book) -> String {
        """
        你正在研究 \(book.title)，作者是 \(book.author)。
        将发现保存到 Documents/Research/\(book.id)/
        """
    }
}

struct ChatAgent {
    static var tools: [AgentTool] {
        [
            FileTools.readFile(),
            FileTools.writeFile(),
            BookTools.readLibrary(),
            BookTools.publishToFeed(),  // 聊天可以直接发布
            WebTools.webSearch(),
        ]
    }

    static func context(library: [Book]) -> String {
        """
        你帮助用户进行阅读。
        可用书籍：\(library.map { $0.title }.joined(separator: ", "))
        """
    }
}
```

**优势：**
- 所有智能体类型具有一致的生命周期管理
- 自动检查点/恢复（对移动端至关重要）
- 共享工具协议
- 易于添加新智能体类型
- 集中式错误处理和日志记录
</pattern>

<pattern name="agent-to-ui-communication">
## 智能体与 UI 通信

当智能体执行操作时，UI 应立即反映出来。用户应该看到智能体做了什么。

**模式 1：共享数据存储（推荐）**

智能体通过与 UI 观察的相同服务写入：

```swift
// 共享服务
class BookLibraryService: ObservableObject {
    static let shared = BookLibraryService()
    @Published var books: [Book] = []
    @Published var feedItems: [FeedItem] = []

    func addFeedItem(_ item: FeedItem) {
        feedItems.append(item)
        persist()
    }
}

// 智能体工具通过共享服务写入
tool("publish_to_feed", async ({ bookId, content, headline }) => {
    let item = FeedItem(bookId: bookId, content: content, headline: headline)
    BookLibraryService.shared.addFeedItem(item)  // UI 使用的同一服务
    return { text: "已发布到动态" }
})

// UI 观察同一服务
struct FeedView: View {
    @StateObject var library = BookLibraryService.shared

    var body: some View {
        List(library.feedItems) { item in
            FeedItemRow(item)
            // 当智能体添加项目时自动更新
        }
    }
}
```

**模式 2：文件系统观察**

对于基于文件的数据，观察文件系统：

```swift
class ResearchWatcher: ObservableObject {
    @Published var files: [URL] = []
    private var watcher: DirectoryWatcher?

    func watch(bookId: String) {
        let path = documentsURL.appendingPathComponent("Research/\(bookId)")

        watcher = DirectoryWatcher(path: path) { [weak self] in
            self?.reload(from: path)
        }

        reload(from: path)
    }
}

// 智能体写入文件
tool("write_file", { path, content }) => {
    writeFile(documentsURL.appendingPathComponent(path), content)
    // DirectoryWatcher 自动触发 UI 更新
}
```

**模式 3：事件总线（跨组件）**

对于具有多个独立组件的复杂应用：

```typescript
// 共享事件总线
const agentEvents = new EventEmitter();

// 智能体工具发出事件
tool("publish_to_feed", async ({ content }) => {
    const item = await feedService.add(content);
    agentEvents.emit('feed:new-item', item);
    return { text: "已发布" };
});

// UI 组件订阅
function FeedView() {
    const [items, setItems] = useState([]);

    useEffect(() => {
        const handler = (item) => setItems(prev => [...prev, item]);
        agentEvents.on('feed:new-item', handler);
        return () => agentEvents.off('feed:new-item', handler);
    }, []);

    return <FeedList items={items} />;
}
```

**应避免的做法：**

```swift
// 不好：UI 不观察智能体变更
// 智能体直接写入数据库
tool("publish_to_feed", { content }) {
    database.insert("feed", content)  // UI 看不到这个
}

// UI 只在启动时加载一次，从不刷新
struct FeedView: View {
    let items = database.query("feed")  // 已过时！
}
```
</pattern>

<pattern name="model-tier-selection">
## 模型层级选择

不同的智能体需要不同的智能水平。使用能实现目标的最低成本模型。

| 智能体类型 | 推荐层级 | 原因 |
|------------|-----------------|-----------|
| 聊天/对话 | Balanced | 快速响应，良好推理 |
| 研究 | Balanced | 工具循环，非超复杂综合 |
| 内容生成 | Balanced | 有创意但非重度综合 |
| 复杂分析 | Powerful | 多文档综合、细致判断 |
| 个人资料/引导 | Powerful | 照片分析、复杂模式识别 |
| 简单查询 | Fast/Haiku | 快速查找、简单转换 |

**实现：**

```swift
enum ModelTier {
    case fast      // claude-3-haiku: 快速、便宜、简单任务
    case balanced  // claude-3-sonnet: 大多数任务的良好平衡
    case powerful  // claude-3-opus: 复杂推理、综合
}

struct AgentConfig {
    let modelTier: ModelTier
    let tools: [AgentTool]
    let systemPrompt: String
}

// 研究智能体：balanced 层级
let researchConfig = AgentConfig(
    modelTier: .balanced,
    tools: researchTools,
    systemPrompt: researchPrompt
)

// 个人资料分析：powerful 层级（复杂照片解读）
let profileConfig = AgentConfig(
    modelTier: .powerful,
    tools: profileTools,
    systemPrompt: profilePrompt
)

// 快速查找：fast 层级
let lookupConfig = AgentConfig(
    modelTier: .fast,
    tools: [readLibrary],
    systemPrompt: "回答关于用户书库的快速问题。"
)
```

**成本优化策略：**
- 从 balanced 层级开始，仅当质量不足时升级
- 对于工具密集型循环且每轮都简单的任务，使用 fast 层级
- 将 powerful 层级保留给综合任务（比较多个来源）
- 考虑每轮 token 限制以控制成本
</pattern>

<design_questions>
## 设计时应问的问题

1. **什么事件触发智能体回合？**（消息、Webhook、定时器、用户请求）
2. **智能体需要什么原语？**（读取、写入、调用 API、重启）
3. **智能体应该做哪些决策？**（格式、结构、优先级、操作）
4. **哪些决策应该硬编码？**（安全边界、审批要求）
5. **智能体如何验证其工作？**（健康检查、构建验证）
6. **智能体如何从错误中恢复？**（Git 回滚、审批门）
7. **UI 如何知道智能体何时改变状态？**（共享存储、文件观察、事件）
8. **每种智能体类型需要什么模型层级？**（fast、balanced、powerful）
9. **智能体如何共享基础设施？**（统一编排器、共享工具）
</design_questions>
