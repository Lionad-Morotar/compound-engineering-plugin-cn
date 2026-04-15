<overview>
用于构建健壮智能体循环的智能体执行模式。涵盖智能体如何发出完成信号、跟踪部分进度以便恢复、选择合适的模型层级，以及处理上下文限制。
</overview>

<completion_signals>
## 完成信号

智能体需要一种明确的方式来表达"我完成了"。

### 反模式：启发式检测

通过启发式方法检测完成状态是脆弱的：

- 连续多次迭代没有工具调用
- 检查预期的输出文件
- 跟踪"无进展"状态
- 基于时间的超时

这些在边界情况下会失效，并产生不可预测的行为。

### 模式：显式完成工具

提供一个 `complete_task` 工具，它：
- 接收已完成工作的摘要
- 返回一个停止循环的信号
- 在所有智能体类型中以相同方式工作

```typescript
tool("complete_task", {
  summary: z.string().describe("Summary of what was accomplished"),
  status: z.enum(["success", "partial", "blocked"]).optional(),
}, async ({ summary, status = "success" }) => {
  return {
    text: summary,
    shouldContinue: false,  // Key: signals loop should stop
  };
});
```

### ToolResult 模式

构建工具结果以区分成功与继续执行：

```swift
struct ToolResult {
    let success: Bool           // Did tool succeed?
    let output: String          // What happened?
    let shouldContinue: Bool    // Should agent loop continue?
}

// Three common cases:
extension ToolResult {
    static func success(_ output: String) -> ToolResult {
        // Tool succeeded, keep going
        ToolResult(success: true, output: output, shouldContinue: true)
    }

    static func error(_ message: String) -> ToolResult {
        // Tool failed but recoverable, agent can try something else
        ToolResult(success: false, output: message, shouldContinue: true)
    }

    static func complete(_ summary: String) -> ToolResult {
        // Task done, stop the loop
        ToolResult(success: true, output: summary, shouldContinue: false)
    }
}
```

### 核心洞察

**这与成功/失败是不同的概念：**

- 一个工具可以**成功**并发出**停止**信号（任务完成）
- 一个工具可以**失败**并发出**继续**信号（可恢复的错误，尝试其他方法）

```typescript
// Examples:
read_file("/missing.txt")
// -> { success: false, output: "File not found", shouldContinue: true }
// Agent can try a different file or ask for clarification

complete_task("Organized all downloads into folders")
// -> { success: true, output: "...", shouldContinue: false }
// Agent is done

write_file("/output.md", content)
// -> { success: true, output: "Wrote file", shouldContinue: true }
// Agent keeps working toward the goal
```

### System Prompt 引导

告诉智能体何时完成任务：

```markdown
## Completing Tasks

When you've accomplished the user's request:
1. Verify your work (read back files you created, check results)
2. Call `complete_task` with a summary of what you did
3. Don't keep working after the goal is achieved

If you're blocked and can't proceed:
- Call `complete_task` with status "blocked" and explain why
- Don't loop forever trying the same thing
```
</completion_signals>

<partial_completion>
## 部分完成

对于多步骤任务，在任务级别跟踪进度以实现恢复能力。

### 任务状态跟踪

```swift
enum TaskStatus {
    case pending      // Not yet started
    case inProgress   // Currently working on
    case completed    // Finished successfully
    case failed       // Couldn't complete (with reason)
    case skipped      // Intentionally not done
}

struct AgentTask {
    let id: String
    let description: String
    var status: TaskStatus
    var notes: String?  // Why it failed, what was done
}

struct AgentSession {
    var tasks: [AgentTask]

    var isComplete: Bool {
        tasks.allSatisfy { $0.status == .completed || $0.status == .skipped }
    }

    var progress: (completed: Int, total: Int) {
        let done = tasks.filter { $0.status == .completed }.count
        return (done, tasks.count)
    }
}
```

### UI 进度展示

向用户展示正在发生的事情：

```
Progress: 3/5 tasks complete (60%)
✅ [1] Find source materials
✅ [2] Download full text
✅ [3] Extract key passages
❌ [4] Generate summary - Error: context limit exceeded
⏳ [5] Create outline - Pending
```

### 部分完成场景

**智能体在完成任务前达到最大迭代次数：**
- 某些任务已完成，某些仍处于待处理状态
- 保存当前状态的检查点
- 恢复时从上次中断处继续，而不是从头开始

**智能体在一个任务上失败：**
- 任务标记为 `.failed`，并在 notes 中记录错误
- 其他任务可以继续（由智能体决定）
- 编排器不会自动中止整个会话

**任务中途发生网络错误：**
- 当前迭代抛出异常
- 会话标记为 `.failed`
- 检查点保留到该点为止的所有消息
- 可以从检查点恢复

### 检查点结构

```swift
struct AgentCheckpoint: Codable {
    let sessionId: String
    let agentType: String
    let messages: [Message]          // Full conversation history
    let iterationCount: Int
    let tasks: [AgentTask]           // Task state
    let customState: [String: Any]   // Agent-specific state
    let timestamp: Date

    var isValid: Bool {
        // Checkpoints expire (default 1 hour)
        Date().timeIntervalSince(timestamp) < 3600
    }
}
```

### 恢复流程

1. 应用启动时，扫描有效的检查点
2. 向用户显示："你有一个未完成的会话。是否恢复？"
3. 恢复时：
   - 将消息恢复到对话中
   - 恢复任务状态
   - 从上次中断处继续智能体循环
4. 忽略时：
   - 删除检查点
   - 如果用户再次尝试，则重新开始
</partial_completion>

<model_tier_selection>
## 模型层级选择

不同的智能体需要不同的智能水平。使用能够实现目标的最便宜的模型。

### 层级指南

| Agent Type | Recommended Tier | Reasoning |
|------------|-----------------|-----------|
| Chat/Conversation | Balanced (Sonnet) | Fast responses, good reasoning |
| Research | Balanced (Sonnet) | Tool loops, not ultra-complex synthesis |
| Content Generation | Balanced (Sonnet) | Creative but not synthesis-heavy |
| Complex Analysis | Powerful (Opus) | Multi-document synthesis, nuanced judgment |
| Profile Generation | Powerful (Opus) | Photo analysis, complex pattern recognition |
| Quick Queries | Fast (Haiku) | Simple lookups, quick transformations |
| Simple Classification | Fast (Haiku) | High volume, simple decisions |

### 实现方式

```swift
enum ModelTier {
    case fast      // claude-3-haiku: Quick, cheap, simple tasks
    case balanced  // claude-sonnet: Good balance for most tasks
    case powerful  // claude-opus: Complex reasoning, synthesis

    var modelId: String {
        switch self {
        case .fast: return "claude-3-haiku-20240307"
        case .balanced: return "claude-sonnet-4-20250514"
        case .powerful: return "claude-opus-4-20250514"
        }
    }
}

struct AgentConfig {
    let name: String
    let modelTier: ModelTier
    let tools: [AgentTool]
    let systemPrompt: String
    let maxIterations: Int
}

// Examples
let researchConfig = AgentConfig(
    name: "research",
    modelTier: .balanced,
    tools: researchTools,
    systemPrompt: researchPrompt,
    maxIterations: 20
)

let quickLookupConfig = AgentConfig(
    name: "lookup",
    modelTier: .fast,
    tools: [readLibrary],
    systemPrompt: "Answer quick questions about the user's library.",
    maxIterations: 3
)
```

### 成本优化策略

1. **从 balanced 开始，如果质量不足则升级**
2. **对于工具调用密集的循环使用 fast 层级**，每次轮询都很简单
3. **将 powerful 层级保留给综合任务**（比较多个来源）
4. **考虑每轮 token 限制**以控制成本
5. **缓存昂贵的操作**以避免重复调用
</model_tier_selection>

<context_limits>
## 上下文限制

智能体会话可以无限延伸，但上下文窗口不行。从一开始就设计有界上下文。

### 问题所在

```
Turn 1: User asks question -> 500 tokens
Turn 2: Agent reads file -> 10,000 tokens
Turn 3: Agent reads another file -> 10,000 tokens
Turn 4: Agent researches -> 20,000 tokens
...
Turn 10: Context window exceeded
```

### 设计原则

**1. 工具应支持迭代细化**

不要设计成全有或全无，而是支持摘要 -> 详情 -> 完整内容：

```typescript
// Good: Supports iterative refinement
tool("read_file", {
  path: z.string(),
  preview: z.boolean().default(true),  // Return first 1000 chars by default
  full: z.boolean().default(false),    // Opt-in to full content
}, ...);

tool("search_files", {
  query: z.string(),
  summaryOnly: z.boolean().default(true),  // Return matches, not full files
}, ...);
```

**2. 提供整合工具**

给智能体一种在会话中期整合所学内容的方式：

```typescript
tool("summarize_and_continue", {
  keyPoints: z.array(z.string()),
  nextSteps: z.array(z.string()),
}, async ({ keyPoints, nextSteps }) => {
  // Store summary, potentially truncate earlier messages
  await saveSessionSummary({ keyPoints, nextSteps });
  return { text: "Summary saved. Continuing with focus on: " + nextSteps.join(", ") };
});
```

**3. 为截断设计**

假设编排器可能会截断早期消息。重要上下文应该放在：
- system prompt 中（始终存在）
- 文件中（可以重新读取）
- context.md 的摘要中

### 实现策略

```swift
class AgentOrchestrator {
    let maxContextTokens = 100_000
    let targetContextTokens = 80_000  // Leave headroom

    func shouldTruncate() -> Bool {
        estimateTokens(messages) > targetContextTokens
    }

    func truncateIfNeeded() {
        if shouldTruncate() {
            // Keep system prompt + recent messages
            // Summarize or drop older messages
            messages = [systemMessage] + summarizeOldMessages() + recentMessages
        }
    }
}
```

### System Prompt 引导

```markdown
## Managing Context

For long tasks, periodically consolidate what you've learned:
1. If you've gathered a lot of information, summarize key points
2. Save important findings to files (they persist beyond context)
3. Use `summarize_and_continue` if the conversation is getting long

Don't try to hold everything in memory. Write it down.
```
</context_limits>

<orchestrator_pattern>
## 统一智能体编排器

一个执行引擎，多种智能体类型。所有智能体使用相同的编排器，但配置不同。

```swift
class AgentOrchestrator {
    static let shared = AgentOrchestrator()

    func run(config: AgentConfig, userMessage: String) async -> AgentResult {
        var messages: [Message] = [
            .system(config.systemPrompt),
            .user(userMessage)
        ]

        var iteration = 0

        while iteration < config.maxIterations {
            // Get agent response
            let response = await claude.message(
                model: config.modelTier.modelId,
                messages: messages,
                tools: config.tools
            )

            messages.append(.assistant(response))

            // Process tool calls
            for toolCall in response.toolCalls {
                let result = await executeToolCall(toolCall, config: config)
                messages.append(.toolResult(result))

                // Check for completion signal
                if !result.shouldContinue {
                    return AgentResult(
                        status: .completed,
                        output: result.output,
                        iterations: iteration + 1
                    )
                }
            }

            // No tool calls = agent is responding, might be done
            if response.toolCalls.isEmpty {
                // Could be done, or waiting for user
                break
            }

            iteration += 1
        }

        return AgentResult(
            status: iteration >= config.maxIterations ? .maxIterations : .responded,
            output: messages.last?.content ?? "",
            iterations: iteration
        )
    }
}
```

### 优势

- 所有智能体类型具有一致的生命周期管理
- 自动检查点/恢复（对移动端至关重要）
- 共享工具协议
- 易于添加新智能体类型
- 集中式错误处理和日志记录
</orchestrator_pattern>

<checklist>
## 智能体执行检查清单

### 完成信号
- [ ] 提供了 `complete_task` 工具（显式完成）
- [ ] 没有使用启发式完成检测
- [ ] 工具结果包含 `shouldContinue` 标志
- [ ] System prompt 引导何时完成任务

### 部分完成
- [ ] 任务按状态跟踪（pending、in_progress、completed、failed）
- [ ] 为恢复保存检查点
- [ ] 进度对用户可见
- [ ] 恢复时从上次中断处继续

### 模型层级
- [ ] 根据任务复杂度选择层级
- [ ] 考虑了成本优化
- [ ] 简单操作使用 fast 层级
- [ ] 综合任务保留 powerful 层级

### 上下文限制
- [ ] 工具支持迭代细化（preview vs full）
- [ ] 提供整合机制
- [ ] 重要上下文持久化到文件
- [ ] 定义了截断策略
</checklist>
