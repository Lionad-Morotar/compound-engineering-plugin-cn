<overview>
移动端是智能体原生应用的一流平台。它有独特的约束和机会。本指南涵盖移动端为何重要、iOS 存储架构、检查点/恢复模式，以及成本感知设计。
</overview>

<why_mobile>
## 移动端为何重要

移动设备为智能体原生应用提供了独特优势：

### 文件系统
智能体可以自然地处理文件，使用与其他地方相同的原始工具。文件系统是通用接口。

### 丰富的上下文
一个你能获得访问权限的围墙花园。健康数据、位置、照片、日历——这些在桌面或网页上都不存在的上下文。这使得深度个性化的智能体体验成为可能。

### 本地应用
每个人都有自己的应用副本。这打开了尚未充分实现的机会：可以自我修改、自我分叉、按用户演进的应用。App Store 政策今天限制了其中一些，但基础已经存在。

### 跨设备同步
如果你在 iCloud 中使用文件系统，所有设备共享同一个文件系统。智能体在一个设备上的工作会出现在所有设备上——无需你搭建服务器。

### 挑战

**智能体是长时间运行的。移动应用不是。**

一个智能体可能需要 30 秒、5 分钟或一个小时来完成任务。但 iOS 会在应用不活跃几秒后将其后台化，并可能为了回收内存而完全杀死它。用户可能会切换应用、接电话或锁屏，打断正在进行的任务。

这意味着移动智能体应用需要：
- **检查点（Checkpointing）** — 保存状态，防止工作丢失
- **恢复（Resuming）** — 中断后从断点继续
- **后台执行** — 明智利用 iOS 给予的有限后台时间
- **本地 vs 云端决策** — 什么在本地运行，什么需要服务器
</why_mobile>

<ios_storage>
## iOS 存储架构

> **需要验证：** 这是一种效果很好的方法，但可能存在更好的方案。

对于智能体原生 iOS 应用，使用 iCloud Drive 的 Documents 文件夹作为共享工作区。这样无需构建同步层或运行服务器，就能获得**免费、自动的多设备同步**。

### 为什么选择 iCloud Documents？

| 方案 | 成本 | 复杂度 | 离线 | 多设备 |
|----------|------|------------|---------|--------------|
| 自定义后端 + 同步 | $$$ | 高 | 手动 | 是 |
| CloudKit 数据库 | 免费额度限制 | 中 | 手动 | 是 |
| **iCloud Documents** | 免费（用户存储） | 低 | 自动 | 自动 |

iCloud Documents：
- 使用用户现有的 iCloud 存储（免费 5GB，大多数用户有更多）
- 自动跨用户所有设备同步
- 离线可用，联网时同步
- 文件在 Files.app 中可见，透明度高
- 无服务器成本，无需维护同步代码

### 实现：iCloud 优先，本地回退

```swift
// 获取 iCloud Documents 容器
func iCloudDocumentsURL() -> URL? {
    FileManager.default.url(forUbiquityContainerIdentifier: nil)?
        .appendingPathComponent("Documents")
}

// 共享工作区位于 iCloud
class SharedWorkspace {
    let rootURL: URL

    init() {
        // 如果 iCloud 可用则使用，否则回退到本地
        if let iCloudURL = iCloudDocumentsURL() {
            self.rootURL = iCloudURL
        } else {
            // 回退到本地 Documents（用户未登录 iCloud）
            self.rootURL = FileManager.default.urls(
                for: .documentDirectory,
                in: .userDomainMask
            ).first!
        }
    }

    // 所有文件操作都通过这个根目录
    func researchPath(for bookId: String) -> URL {
        rootURL.appendingPathComponent("Research/\(bookId)")
    }

    func journalPath() -> URL {
        rootURL.appendingPathComponent("Journal")
    }
}
```

### iCloud 中的目录结构

```
iCloud Drive/
└── YourApp/                          # 你的应用容器
    └── Documents/                    # 在 Files.app 中可见
        ├── Journal/
        │   ├── user/
        │   │   └── 2025-01-15.md     # 跨设备同步
        │   └── agent/
        │       └── 2025-01-15.md     # 智能体观察也同步
        ├── Research/
        │   └── {bookId}/
        │       ├── full_text.txt
        │       └── sources/
        ├── Chats/
        │   └── {conversationId}.json
        └── context.md                # 智能体累积的知识
```

### 处理 iCloud 文件状态

iCloud 文件可能尚未下载到本地。需要这样处理：

```swift
func readFile(at url: URL) throws -> String {
    // iCloud 可能创建 .icloud 占位文件
    if url.pathExtension == "icloud" {
        // 触发下载
        try FileManager.default.startDownloadingUbiquitousItem(at: url)
        throw FileNotYetAvailableError()
    }

    return try String(contentsOf: url, encoding: .utf8)
}

// 写入时使用协调文件访问
func writeFile(_ content: String, to url: URL) throws {
    let coordinator = NSFileCoordinator()
    var error: NSError?

    coordinator.coordinate(
        writingItemAt: url,
        options: .forReplacing,
        error: &error
    ) { newURL in
        try? content.write(to: newURL, atomically: true, encoding: .utf8)
    }

    if let error = error { throw error }
}
```

### iCloud 能实现什么

1. **用户在 iPhone 上开始实验** → 智能体创建配置文件
2. **用户在 iPad 上打开应用** → 无需同步代码，同一实验可见
3. **智能体在 iPhone 上记录观察** → 自动同步到 iPad
4. **用户在 iPad 上编辑日记** → iPhone 上看到编辑

### 需要的 Entitlements

添加到你的应用 entitlements：

```xml
<key>com.apple.developer.icloud-container-identifiers</key>
<array>
    <string>iCloud.com.yourcompany.yourapp</string>
</array>
<key>com.apple.developer.icloud-services</key>
<array>
    <string>CloudDocuments</string>
</array>
<key>com.apple.developer.ubiquity-container-identifiers</key>
<array>
    <string>iCloud.com.yourcompany.yourapp</string>
</array>
```

### 何时不应使用 iCloud Documents

- **敏感数据** - 改用 Keychain 或加密本地存储
- **高频写入** - iCloud 同步有延迟；使用本地 + 定期同步
- **大媒体文件** - 考虑 CloudKit Assets 或按需资源
- **多用户共享** - iCloud Documents 是单用户的；共享用 CloudKit
</ios_storage>

<background_execution>
## 后台执行与恢复

> **需要验证：** 这些模式有效，但可能存在更好的方案。

移动应用可能随时被挂起或终止。智能体必须优雅地处理这种情况。

### 挑战

```
用户启动研究智能体
     ↓
智能体开始网络搜索
     ↓
用户切换到其他应用
     ↓
iOS 将你的应用后台化
     ↓
智能体执行到一半... 会发生什么？
```

### 检查点/恢复模式

在应用进入后台前保存智能体状态，返回前台时恢复：

```swift
class AgentOrchestrator: ObservableObject {
    @Published var activeSessions: [AgentSession] = []

    // 应用即将进入后台时调用
    func handleAppWillBackground() {
        for session in activeSessions {
            saveCheckpoint(session)
            session.transition(to: .backgrounded)
        }
    }

    // 应用返回前台时调用
    func handleAppDidForeground() {
        for session in activeSessions where session.state == .backgrounded {
            if let checkpoint = loadCheckpoint(session.id) {
                resumeFromCheckpoint(session, checkpoint)
            }
        }
    }

    private func saveCheckpoint(_ session: AgentSession) {
        let checkpoint = AgentCheckpoint(
            sessionId: session.id,
            conversationHistory: session.messages,
            pendingToolCalls: session.pendingToolCalls,
            partialResults: session.partialResults,
            timestamp: Date()
        )
        storage.save(checkpoint, for: session.id)
    }

    private func resumeFromCheckpoint(_ session: AgentSession, _ checkpoint: AgentCheckpoint) {
        session.messages = checkpoint.conversationHistory
        session.pendingToolCalls = checkpoint.pendingToolCalls

        // 如果有待处理的工具调用，恢复执行
        if !checkpoint.pendingToolCalls.isEmpty {
            session.transition(to: .running)
            Task { await executeNextTool(session) }
        }
    }
}
```

### 智能体生命周期状态机

```swift
enum AgentState {
    case idle           // 未运行
    case running        // 正在执行
    case waitingForUser // 暂停，等待用户输入
    case backgrounded   // 应用后台化，状态已保存
    case completed      // 成功完成
    case failed(Error)  // 出错完成
}

class AgentSession: ObservableObject {
    @Published var state: AgentState = .idle

    func transition(to newState: AgentState) {
        let validTransitions: [AgentState: Set<AgentState>] = [
            .idle: [.running],
            .running: [.waitingForUser, .backgrounded, .completed, .failed],
            .waitingForUser: [.running, .backgrounded],
            .backgrounded: [.running, .completed],
        ]

        guard validTransitions[state]?.contains(newState) == true else {
            logger.warning("Invalid transition: \(state) → \(newState)")
            return
        }

        state = newState
    }
}
```

### 后台任务扩展（iOS）

在后台化期间的关键操作请求额外时间：

```swift
class AgentOrchestrator {
    private var backgroundTask: UIBackgroundTaskIdentifier = .invalid

    func handleAppWillBackground() {
        // 请求额外时间保存状态
        backgroundTask = UIApplication.shared.beginBackgroundTask { [weak self] in
            self?.endBackgroundTask()
        }

        // 保存所有检查点
        Task {
            for session in activeSessions {
                await saveCheckpoint(session)
            }
            endBackgroundTask()
        }
    }

    private func endBackgroundTask() {
        if backgroundTask != .invalid {
            UIApplication.shared.endBackgroundTask(backgroundTask)
            backgroundTask = .invalid
        }
    }
}
```

### 用户沟通

让用户知道发生了什么：

```swift
struct AgentStatusView: View {
    @ObservedObject var session: AgentSession

    var body: some View {
        switch session.state {
        case .backgrounded:
            Label("Paused (app in background)", systemImage: "pause.circle")
                .foregroundColor(.orange)
        case .running:
            Label("Working...", systemImage: "ellipsis.circle")
                .foregroundColor(.blue)
        case .waitingForUser:
            Label("Waiting for your input", systemImage: "person.circle")
                .foregroundColor(.green)
        // ...
        }
    }
}
```
</background_execution>

<permissions>
## 权限处理

移动智能体可能需要访问系统资源。请优雅地处理权限请求。

### 常见权限

| 资源 | iOS 权限 | 用例 |
|----------|---------------|----------|
| 照片库 | PHPhotoLibrary | 从照片生成画像 |
| 文件 | Document picker | 读取用户文档 |
| 相机 | AVCaptureDevice | 扫描书籍封面 |
| 位置 | CLLocationManager | 基于位置的推荐 |
| 网络 | （自动） | 网页搜索、API 调用 |

### 感知权限的工具

执行前检查权限：

```swift
struct PhotoTools {
    static func readPhotos() -> AgentTool {
        tool(
            name: "read_photos",
            description: "Read photos from the user's photo library",
            parameters: [
                "limit": .number("Maximum photos to read"),
                "dateRange": .string("Date range filter").optional()
            ],
            execute: { params, context in
                // 先检查权限
                let status = await PHPhotoLibrary.requestAuthorization(for: .readWrite)

                switch status {
                case .authorized, .limited:
                    // 继续读取照片
                    let photos = await fetchPhotos(params)
                    return ToolResult(text: "Found \(photos.count) photos", images: photos)

                case .denied, .restricted:
                    return ToolResult(
                        text: "Photo access needed. Please grant permission in Settings → Privacy → Photos.",
                        isError: true
                    )

                case .notDetermined:
                    return ToolResult(
                        text: "Photo permission required. Please try again.",
                        isError: true
                    )

                @unknown default:
                    return ToolResult(text: "Unknown permission status", isError: true)
                }
            }
        )
    }
}
```

### 优雅降级

当权限未被授予时，提供替代方案：

```swift
func readPhotos() async -> ToolResult {
    let status = PHPhotoLibrary.authorizationStatus(for: .readWrite)

    switch status {
    case .denied, .restricted:
        // 建议替代方案
        return ToolResult(
            text: """
            I don't have access to your photos. You can either:
            1. Grant access in Settings → Privacy → Photos
            2. Share specific photos directly in our chat

            Would you like me to help with something else instead?
            """,
            isError: false  // 不是硬错误，只是限制
        )
    // ...
    }
}
```

### 权限请求时机

不要一启动就请求权限：

```swift
// 不好：启动时请求所有权限
func applicationDidFinishLaunching() {
    requestPhotoAccess()
    requestCameraAccess()
    requestLocationAccess()
    // 用户被权限弹窗淹没
}

// 好：使用功能时再请求
tool("analyze_book_cover", async ({ image }) => {
    // 只在用户尝试扫描封面时请求相机权限
    let status = await AVCaptureDevice.requestAccess(for: .video)
    if status {
        return await scanCover(image)
    } else {
        return ToolResult(text: "Camera access needed for book scanning")
    }
})
```
</permissions>

<cost_awareness>
## 成本感知设计

移动用户可能使用蜂窝数据，或担心 API 成本。设计智能体时要注重效率。

### 模型层级选择

使用能达成目标的最低成本模型：

```swift
enum ModelTier {
    case fast      // claude-3-haiku: ~$0.25/1M tokens
    case balanced  // claude-3-sonnet: ~$3/1M tokens
    case powerful  // claude-3-opus: ~$15/1M tokens

    var modelId: String {
        switch self {
        case .fast: return "claude-3-haiku-20240307"
        case .balanced: return "claude-3-sonnet-20240229"
        case .powerful: return "claude-3-opus-20240229"
        }
    }
}

// 根据任务复杂度匹配模型
let agentConfigs: [AgentType: ModelTier] = [
    .quickLookup: .fast,        // "我的书库里有什么？"
    .chatAssistant: .balanced,  // 一般对话
    .researchAgent: .balanced,  // 网页搜索 + 综合
    .profileGenerator: .powerful, // 复杂照片分析
    .introductionWriter: .balanced,
]
```

### Token 预算

限制每个智能体会话的 token：

```swift
struct AgentConfig {
    let modelTier: ModelTier
    let maxInputTokens: Int
    let maxOutputTokens: Int
    let maxTurns: Int

    static let research = AgentConfig(
        modelTier: .balanced,
        maxInputTokens: 50_000,
        maxOutputTokens: 4_000,
        maxTurns: 20
    )

    static let quickChat = AgentConfig(
        modelTier: .fast,
        maxInputTokens: 10_000,
        maxOutputTokens: 1_000,
        maxTurns: 5
    )
}

class AgentSession {
    var totalTokensUsed: Int = 0

    func checkBudget() -> Bool {
        if totalTokensUsed > config.maxInputTokens {
            transition(to: .failed(AgentError.budgetExceeded))
            return false
        }
        return true
    }
}
```

### 网络感知执行

将重操作推迟到 WiFi：

```swift
class NetworkMonitor: ObservableObject {
    @Published var isOnWiFi: Bool = false
    @Published var isExpensive: Bool = false  // 蜂窝或热点

    private let monitor = NWPathMonitor()

    func startMonitoring() {
        monitor.pathUpdateHandler = { [weak self] path in
            DispatchQueue.main.async {
                self?.isOnWiFi = path.usesInterfaceType(.wifi)
                self?.isExpensive = path.isExpensive
            }
        }
        monitor.start(queue: .global())
    }
}

class AgentOrchestrator {
    @ObservedObject var network = NetworkMonitor()

    func startResearchAgent(for book: Book) async {
        if network.isExpensive {
            // 警告用户或推迟
            let proceed = await showAlert(
                "Research uses data",
                message: "This will use approximately 1-2 MB of cellular data. Continue?"
            )
            if !proceed { return }
        }

        // 继续研究
        await runAgent(ResearchAgent.create(book: book))
    }
}
```

### 批量 API 调用

合并多个小请求：

```swift
// 不好：大量小 API 调用
for book in books {
    await agent.chat("Summarize \(book.title)")
}

// 好：批量成一个请求
let bookList = books.map { $0.title }.joined(separator: ", ")
await agent.chat("Summarize each of these books briefly: \(bookList)")
```

### 缓存

缓存昂贵的操作：

```swift
class ResearchCache {
    private var cache: [String: CachedResearch] = [:]

    func getCachedResearch(for bookId: String) -> CachedResearch? {
        guard let cached = cache[bookId] else { return nil }

        // 24 小时后过期
        if Date().timeIntervalSince(cached.timestamp) > 86400 {
            cache.removeValue(forKey: bookId)
            return nil
        }

        return cached
    }

    func cacheResearch(_ research: CachedResearch, for bookId: String) {
        cache[bookId] = CachedResearch(
            research: research,
            timestamp: Date()
        )
    }
}

// 在研究工具中
tool("web_search", async ({ query, bookId }) => {
    // 先检查缓存
    if let cached = cache.getCachedResearch(for: bookId) {
        return ToolResult(text: cached.research.summary, cached: true)
    }

    // 否则执行搜索
    let results = await webSearch(query)
    cache.cacheResearch(results, for: bookId)
    return ToolResult(text: results.summary)
})
```

### 成本可见性

向用户展示花费：

```swift
struct AgentCostView: View {
    @ObservedObject var session: AgentSession

    var body: some View {
        VStack(alignment: .leading) {
            Text("Session Stats")
                .font(.headline)

            HStack {
                Label("\(session.turnCount) turns", systemImage: "arrow.2.squarepath")
                Spacer()
                Label(formatTokens(session.totalTokensUsed), systemImage: "text.word.spacing")
            }

            if let estimatedCost = session.estimatedCost {
                Text("Est. cost: \(estimatedCost, format: .currency(code: "USD"))")
                    .font(.caption)
                    .foregroundColor(.secondary)
            }
        }
    }
}
```
</cost_awareness>

<offline_handling>
## 离线优雅降级

优雅地处理离线场景：

```swift
class ConnectivityAwareAgent {
    @ObservedObject var network = NetworkMonitor()

    func executeToolCall(_ toolCall: ToolCall) async -> ToolResult {
        // 检查工具是否需要网络
        let requiresNetwork = ["web_search", "web_fetch", "call_api"]
            .contains(toolCall.name)

        if requiresNetwork && !network.isConnected {
            return ToolResult(
                text: """
                I can't access the internet right now. Here's what I can do offline:
                - Read your library and existing research
                - Answer questions from cached data
                - Write notes and drafts for later

                Would you like me to try something that works offline?
                """,
                isError: false
            )
        }

        return await executeOnline(toolCall)
    }
}
```

### 离线优先工具

某些工具应完全离线工作：

```swift
let offlineTools: Set<String> = [
    "read_file",
    "write_file",
    "list_files",
    "read_library",  // 本地数据库
    "search_local",  // 本地搜索
]

let onlineTools: Set<String> = [
    "web_search",
    "web_fetch",
    "publish_to_cloud",
]

let hybridTools: Set<String> = [
    "publish_to_feed",  // 离线可用，稍后同步
]
```

### 队列操作

将需要网络的操作排队：

```swift
class OfflineQueue: ObservableObject {
    @Published var pendingActions: [QueuedAction] = []

    func queue(_ action: QueuedAction) {
        pendingActions.append(action)
        persist()
    }

    func processWhenOnline() {
        network.$isConnected
            .filter { $0 }
            .sink { [weak self] _ in
                self?.processPendingActions()
            }
    }

    private func processPendingActions() {
        for action in pendingActions {
            Task {
                try await execute(action)
                remove(action)
            }
        }
    }
}
```
</offline_handling>

<battery_awareness>
## 电池感知执行

尊重设备电池状态：

```swift
class BatteryMonitor: ObservableObject {
    @Published var batteryLevel: Float = 1.0
    @Published var isCharging: Bool = false
    @Published var isLowPowerMode: Bool = false

    var shouldDeferHeavyWork: Bool {
        return batteryLevel < 0.2 && !isCharging
    }

    func startMonitoring() {
        UIDevice.current.isBatteryMonitoringEnabled = true

        NotificationCenter.default.addObserver(
            forName: UIDevice.batteryLevelDidChangeNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            self?.batteryLevel = UIDevice.current.batteryLevel
        }

        NotificationCenter.default.addObserver(
            forName: NSNotification.Name.NSProcessInfoPowerStateDidChange,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            self?.isLowPowerMode = ProcessInfo.processInfo.isLowPowerModeEnabled
        }
    }
}

class AgentOrchestrator {
    @ObservedObject var battery = BatteryMonitor()

    func startAgent(_ config: AgentConfig) async {
        if battery.shouldDeferHeavyWork && config.isHeavy {
            let proceed = await showAlert(
                "Low Battery",
                message: "This task uses significant battery. Continue or defer until charging?"
            )
            if !proceed { return }
        }

        // 根据电池状态调整模型层级
        let adjustedConfig = battery.isLowPowerMode
            ? config.withModelTier(.fast)
            : config

        await runAgent(adjustedConfig)
    }
}
```
</battery_awareness>

<on_device_vs_cloud>
## 本地 vs 云端

理解移动智能体原生应用中哪些在哪里运行：

| 组件 | 本地 | 云端 |
|-----------|-----------|-------|
| 编排 | ✅ | |
| 工具执行 | ✅（文件操作、照片访问、HealthKit） | |
| 大语言模型调用 | | ✅（Anthropic API） |
| 检查点 | ✅（本地文件） | 通过 iCloud 可选 |
| 长时间运行智能体 | 受 iOS 限制 | 可通过服务器实现 |

### 影响

**网络是推理必需的：**
- 应用需要网络连接才能调用大语言模型
- 设计工具在网络不可用时优雅降级
- 考虑为常见查询做离线缓存

**数据留在本地：**
- 文件操作在设备上发生
- 敏感数据永远不会离开设备，除非显式同步
- 默认保护隐私

**长时间运行智能体：**
对于真正长时间运行的智能体（数小时），考虑使用服务器端编排器，它可以无限期运行，而移动应用作为查看器和输入机制。
</on_device_vs_cloud>

<checklist>
## 移动智能体原生检查清单

**iOS 存储：**
- [ ] iCloud Documents 作为主要存储（或有意识的替代方案）
- [ ] iCloud 不可用时回退到本地 Documents
- [ ] 处理 `.icloud` 占位文件（触发下载）
- [ ] 写入时使用 NSFileCoordinator 避免冲突

**后台执行：**
- [ ] 为所有智能体会话实现检查点/恢复
- [ ] 智能体生命周期状态机（idle、running、backgrounded 等）
- [ ] 后台任务扩展用于关键保存（30 秒窗口）
- [ ] 后台化智能体的用户可见状态

**权限：**
- [ ] 只在需要时请求权限，不在启动时请求
- [ ] 权限被拒绝时优雅降级
- [ ] 清晰的错误信息，包含设置深层链接
- [ ] 权限不可用时提供替代路径

**成本感知：**
- [ ] 模型层级与任务复杂度匹配
- [ ] 每个会话的 token 预算
- [ ] 网络感知（重操作推迟到 WiFi）
- [ ] 昂贵操作的缓存
- [ ] 向用户展示成本

**离线处理：**
- [ ] 识别支持离线的工具
- [ ] 仅在线功能的优雅降级
- [ ] 联网时同步的操作队列
- [ ] 清晰地向用户传达离线状态

**电池感知：**
- [ ] 重操作监控电池状态
- [ ] 检测低电量模式
- [ ] 根据电池状态推迟或降级
</checklist>
