---
name: agent-native-architecture
description: 构建以智能体为一流公民的应用。在设计自主智能体、创建 MCP 工具、实现自修改系统，或构建以智能体在循环中运行达成结果为特性的应用时使用此 skill。
---

<why_now>
## 为什么是现在

软件智能体现在可以可靠地工作。Claude Code 已经证明，一个能够访问 bash 和文件工具的大语言模型，在循环中运行直到达成目标，可以自主完成复杂的多步骤任务。

一个令人惊讶的发现：**一个真正优秀的编码智能体实际上也是一个真正优秀的通用智能体。** 让 Claude Code 能够重构代码库的相同架构，也可以让智能体帮你整理文件、管理阅读清单，或自动化你的工作流。

Claude Code SDK 让这一切变得触手可及。你可以构建这样的应用：功能不是你所编写的代码——而是你所描述的结果，由拥有工具的智能体在循环中运行直到达成结果来实现。

这开辟了一个新领域：像 Claude Code 一样工作的软件，应用于远超编码的各个领域。
</why_now>

<core_principles>
## 核心原则

### 1. 对等性（Parity）

**用户通过 UI 能做的任何事情，智能体都应该能够通过工具实现。**

这是基础原则。没有它，其他一切都无关紧要。

想象你构建了一个笔记应用，拥有精美的界面来创建、组织和标记笔记。用户问智能体："创建一条总结我会议的笔记，并将其标记为紧急。"

如果你构建了创建笔记的 UI，但没有赋予智能体同样的能力，那么智能体就束手无策。它可能会道歉或提出澄清问题，但它帮不上忙——尽管对人类来说使用界面完成这个动作轻而易举。

**解决方案：** 确保智能体拥有工具（或工具组合），能够完成 UI 能做的任何事情。

这不是要将 UI 按钮与工具一一映射。而是要确保智能体能够**达成相同的结果**。有时这是一个单一工具（`create_note`），有时则是组合原语（以正确格式向笔记目录执行 `write_file`）。

**纪律：** 在添加任何 UI 能力时，都要问：智能体能实现这个结果吗？如果不能，添加必要的工具或原语。

能力映射表会有所帮助：

| 用户操作 | 智能体如何实现 |
|-------------|----------------------|
| 创建笔记 | 向笔记目录执行 `write_file`，或使用 `create_note` 工具 |
| 将笔记标记为紧急 | 更新文件元数据，或使用 `tag_note` 工具 |
| 搜索笔记 | 使用 `search_files` 或 `search_notes` 工具 |
| 删除笔记 | 使用 `delete_file` 或 `delete_note` 工具 |

**测试：** 在 UI 中挑选任何一个用户可以执行的操作。将其描述给智能体。它能达成结果吗？

---

### 2. 粒度（Granularity）

**优先使用原子原语。功能是由在循环中运行的智能体达成的结果。**

工具是一种原始能力：读取文件、写入文件、运行 bash 命令、存储记录、发送通知。

一个**功能**不是你所编写的函数。它是你在提示词中描述的结果，由拥有工具并在循环中运行直到达成结果的智能体来实现。

**粒度较低（限制智能体）：**
```
Tool: classify_and_organize_files(files)
→ 你编写了决策逻辑
→ 智能体执行你的代码
→ 要改变行为，你需要重构
```

**粒度较高（赋能智能体）：**
```
Tools: read_file, write_file, move_file, list_directory, bash
Prompt: "Organize the user's downloads folder. Analyze each file,
        determine appropriate locations based on content and recency,
        and move them there."
Agent: Operates in a loop—reads files, makes judgments, moves things,
       checks results—until the folder is organized.
→ 智能体做出决策
→ 要改变行为，你只需编辑提示词
```

**关键转变：** 智能体是在运用判断力追求一个结果，而不是执行一套编排好的序列。它可能会遇到意料之外的文件类型，调整方法，或提出澄清问题。循环持续直到结果达成。

你的工具越原子化，智能体使用它们的灵活性就越高。如果你将决策逻辑打包进工具中，你就把判断力移回了代码里。

**测试：** 要改变某个功能的行为，你是编辑文字还是重构代码？

---

### 3. 可组合性（Composability）

**有了原子工具和对等性，你只需编写新的提示词就能创建新功能。**

这是前两个原则的回报。当你的工具是原子化的，并且智能体能够做用户能做的任何事情时，新功能就只是新的提示词。

想要一个"每周回顾"功能，总结活动并建议优先级？那就是一个提示词：

```
"Review files modified this week. Summarize key changes. Based on
incomplete items and approaching deadlines, suggest three priorities
for next week."
```

智能体使用 `list_files`、`read_file` 和它的判断力来完成这个任务。你没有编写每周回顾的代码。你描述了一个结果，智能体在循环中运行直到达成它。

**这对开发者和用户都有效。** 你可以通过添加提示词来发布新功能。用户可以通过修改提示词或创建自己的提示词来自定义行为。"当我说 'file this' 时，总是把它移到我的 Action 文件夹并标记为紧急"就变成了一个用户级别的提示词，扩展了应用。

**约束条件：** 这只有在工具足够原子化以至于能以你意想不到的方式组合，并且智能体拥有与用户相同的关键能力时才有效。如果工具编码了太多逻辑，或者智能体无法访问关键能力，组合就会失效。

**测试：** 你能仅通过编写一个新的提示词章节来添加新功能，而无需添加新代码吗？

---

### 4. 涌现能力（Emergent Capability）

**智能体能够完成你没有明确设计的事情。**

当工具是原子化的、对等性得到保持、提示词是可组合的，用户会向智能体提出你从未预料到的请求。而通常，智能体能够想出解决办法。

*"将我的会议笔记与任务清单进行交叉引用，告诉我哪些是我已承诺但尚未安排的。"*

你没有构建一个"承诺追踪器"功能。但如果智能体能够阅读笔记、阅读任务，并对它们进行推理——在循环中运行直到找到答案——它就能完成这个任务。

**这揭示了潜在需求。** 与其猜测用户想要什么功能，不如观察他们要求智能体做什么。当模式出现时，你可以用领域专用工具或专用提示词来优化它们。但你不需要预先预料它们——你是发现它们的。

**飞轮效应：**
1. 用原子工具和对等性构建
2. 用户提出你未预料到的事情
3. 智能体组合工具来完成它们（或失败，揭示一个差距）
4. 你观察请求中的模式
5. 添加领域工具或提示词，使常见模式更高效
6. 重复

这改变了你构建产品的方式。你不是试图预先想象每一个功能。你是在创建一个有能力的基础，并从涌现的事物中学习。

**测试：** 给智能体一个与你的领域相关的开放式请求。它能想出一个合理的方法，在循环中运行直到成功吗？如果它只是说"我没有这个功能"，你的架构就太受限了。

---

### 5. 随时间改进

**智能体原生应用通过累积上下文和提示词优化来变得更好。**

与传统软件不同，智能体原生应用无需发布代码就能改进：

**累积上下文：** 智能体可以跨会话维护状态——有什么、用户做了什么、什么有效、什么无效。智能体读取和更新的 `context.md` 文件是第一层。更复杂的方法涉及结构化记忆和学习到的偏好。

**多层次的提示词优化：**
- **开发者层面：** 你发布更新的提示词，改变所有用户的智能体行为
- **用户层面：** 用户为他们的工作流自定义提示词
- **智能体层面：** 智能体根据反馈修改自己的提示词（高级）

**自我修改（高级）：** 能够编辑自己提示词甚至自己代码的智能体。对于生产用例，请考虑添加安全护栏——审批门、自动检查点以便回滚、健康检查。这是未来的发展方向。

改进机制仍在被发现中。上下文和提示词优化已被证明有效。自我修改正在涌现。有一点是明确的：这种架构支持以传统软件无法做到的方式变得更好。

**测试：** 应用在使用一个月后是否比第一天更好，即使没有代码更改？
</core_principles>

<intake>
## 你在智能体原生架构的哪个方面需要帮助？

1. **设计架构** - 从零开始规划一个新的智能体原生系统
2. **文件与工作空间** - 将文件作为通用接口，共享工作空间模式
3. **工具设计** - 构建原语工具、动态能力发现、CRUD 完整性
4. **领域工具** - 了解何时添加领域工具而非保持使用原语
5. **执行模式** - 完成信号、部分完成、上下文限制
6. **系统提示词** - 在提示词中定义智能体行为、判断标准
7. **上下文注入** - 将运行时应用状态注入智能体提示词
8. **动作对等性** - 确保智能体能够做用户能做的所有事情
9. **自我修改** - 使智能体能够安全地自我进化
10. **产品设计** - 渐进式披露、潜在需求、审批模式
11. **移动端模式** - iOS 存储、后台执行、检查点/恢复
12. **测试** - 测试智能体原生应用的能力和对等性
13. **重构** - 使现有代码更加智能体原生

**等待回复后再继续。**
</intake>

<routing>
| 回复 | 操作 |
|----------|--------|
| 1, "design", "architecture", "plan" | 阅读 `references/architecture-patterns.md`，然后应用下方的架构检查清单 |
| 2, "files", "workspace", "filesystem" | 阅读 `references/files-universal-interface.md` 和 `references/shared-workspace-architecture.md` |
| 3, "tool", "mcp", "primitive", "crud" | 阅读 `references/mcp-tool-design.md` |
| 4, "domain tool", "when to add" | 阅读 `references/from-primitives-to-domain-tools.md` |
| 5, "execution", "completion", "loop" | 阅读 `references/agent-execution-patterns.md` |
| 6, "prompt", "system prompt", "behavior" | 阅读 `references/system-prompt-design.md` |
| 7, "context", "inject", "runtime", "dynamic" | 阅读 `references/dynamic-context-injection.md` |
| 8, "parity", "ui action", "capability map" | 阅读 `references/action-parity-discipline.md` |
| 9, "self-modify", "evolve", "git" | 阅读 `references/self-modification.md` |
| 10, "product", "progressive", "approval", "latent demand" | 阅读 `references/product-implications.md` |
| 11, "mobile", "ios", "android", "background", "checkpoint" | 阅读 `references/mobile-patterns.md` |
| 12, "test", "testing", "verify", "validate" | 阅读 `references/agent-native-testing.md` |
| 13, "review", "refactor", "existing" | 阅读 `references/refactoring-to-prompt-native.md` |

**阅读完参考资料后，将这些模式应用于用户的具体上下文。**
</routing>

<architecture_checklist>
## 架构审查检查清单

在设计智能体原生系统时，请在实现**之前**验证以下事项：

### 核心原则
- [ ] **对等性：** 每个 UI 操作都有对应的智能体能力
- [ ] **粒度：** 工具是原语；功能是由提示词定义的结果
- [ ] **可组合性：** 新功能可以仅通过提示词添加
- [ ] **涌现能力：** 智能体能够处理你领域中的开放式请求

### 工具设计
- [ ] **动态 vs 静态：** 对于外部 API，如果智能体应该拥有完全访问权限，使用动态能力发现
- [ ] **CRUD 完整性：** 每个实体都有创建、读取、更新和删除
- [ ] **原语而非工作流：** 工具赋能能力，不编码业务逻辑
- [ ] **API 作为验证器：** 当 API 会进行验证时，使用 `z.string()` 输入而不是 `z.enum()`

### 文件与工作空间
- [ ] **共享工作空间：** 智能体和用户在同一个数据空间中工作
- [ ] **context.md 模式：** 智能体读取/更新上下文文件以获取累积知识
- [ ] **文件组织：** 按实体划分的目录，具有一致的命名

### 智能体执行
- [ ] **完成信号：** 智能体拥有显式的 `complete_task` 工具（而非启发式检测）
- [ ] **部分完成：** 多步骤任务跟踪进度以便恢复
- [ ] **上下文限制：** 从一开始就为有界上下文而设计

### 上下文注入
- [ ] **可用资源：** 系统提示词包含存在什么（文件、数据、类型）
- [ ] **可用能力：** 系统提示词用用户词汇记录工具
- [ ] **动态上下文：** 上下文在长时间会话中刷新（或提供 `refresh_context` 工具）

### UI 集成
- [ ] **智能体 → UI：** 智能体的更改反映在 UI 中（共享服务、文件监听或事件总线）
- [ ] **无静默操作：** 智能体的写入会立即触发 UI 更新
- [ ] **能力发现：** 用户可以了解智能体能做什么

### 移动端（如适用）
- [ ] **检查点/恢复：** 优雅地处理 iOS 应用挂起
- [ ] **iCloud 存储：** iCloud 优先，本地回退以实现多设备同步
- [ ] **成本意识：** 模型层级选择（Haiku/Sonnet/Opus）

**设计架构时，请在计划中明确回应每个复选框。**
</architecture_checklist>

<quick_start>
## 快速开始：构建一个智能体原生功能

**步骤 1：定义原子工具**
```typescript
const tools = [
  tool("read_file", "Read any file", { path: z.string() }, ...),
  tool("write_file", "Write any file", { path: z.string(), content: z.string() }, ...),
  tool("list_files", "List directory", { path: z.string() }, ...),
  tool("complete_task", "Signal task completion", { summary: z.string() }, ...),
];
```

**步骤 2：在系统提示词中编写行为**
```markdown
## Your Responsibilities
When asked to organize content, you should:
1. Read existing files to understand the structure
2. Analyze what organization makes sense
3. Create/move files using your tools
4. Use your judgment about layout and formatting
5. Call complete_task when you're done

You decide the structure. Make it good.
```

**步骤 3：让智能体在循环中工作**
```typescript
const result = await agent.run({
  prompt: userMessage,
  tools: tools,
  systemPrompt: systemPrompt,
  // Agent loops until it calls complete_task
});
```
</quick_start>

<reference_index>
## 参考文件

`references/` 中的所有参考资料：

**核心模式：**
- `references/architecture-patterns.md` - 事件驱动、统一编排器、智能体到 UI
- `references/files-universal-interface.md` - 为什么选择文件、组织模式、context.md
- `references/mcp-tool-design.md` - 工具设计、动态能力发现、CRUD
- `references/from-primitives-to-domain-tools.md` - 何时添加领域工具、升级到代码
- `references/agent-execution-patterns.md` - 完成信号、部分完成、上下文限制
- `references/system-prompt-design.md` - 功能即提示词、判断标准

**智能体原生规范：**
- `references/dynamic-context-injection.md` - 运行时上下文、注入什么
- `references/action-parity-discipline.md` - 能力映射、对等性工作流
- `references/shared-workspace-architecture.md` - 共享数据空间、UI 集成
- `references/product-implications.md` - 渐进式披露、潜在需求、审批
- `references/agent-native-testing.md` - 测试结果、对等性测试

**平台特定：**
- `references/mobile-patterns.md` - iOS 存储、检查点/恢复、成本意识
- `references/self-modification.md` - 基于 Git 的进化、护栏
- `references/refactoring-to-prompt-native.md` - 迁移现有代码
</reference_index>

<anti_patterns>
## 反模式

### 常见但不够智能体原生的方法

这些不一定是错的——它们可能适合你的用例。但值得认识到它们与本文档描述的架构不同。

**智能体作为路由器** — 智能体弄清楚用户想要什么，然后调用正确的函数。智能体的智能用于路由，而不是行动。这可以工作，但你只使用了智能体能力的一小部分。

**先构建应用，再添加智能体** — 你以传统方式（作为代码）构建功能，然后将它们暴露给智能体。智能体只能做你现有功能已经能做的事情。你不会得到涌现能力。

**请求/响应思维** — 智能体获得输入，做一件事，返回输出。这错过了循环：智能体获得一个要达成的结果，运行直到完成，一路上处理意外情况。

**防御性工具设计** — 你因为习惯了防御式编程而过度约束工具输入。严格的枚举、每一层都验证。这很安全，但它阻止了智能体做你未预料到的事情。

**快乐路径在代码中，智能体只是执行** — 传统软件在代码中处理边缘情况——你编写了当 X 出错时会发生什么逻辑。智能体原生让智能体运用判断力处理边缘情况。如果你的代码处理了所有边缘情况，智能体就只是一个调用者。

---

### 具体反模式

** cardinal sin：智能体执行你的代码而不是自己想办法 **

```typescript
// WRONG - You wrote the workflow, agent just executes it
tool("process_feedback", async ({ message }) => {
  const category = categorize(message);      // Your code decides
  const priority = calculatePriority(message); // Your code decides
  await store(message, category, priority);   // Your code orchestrates
  if (priority > 3) await notify();           // Your code decides
});

// RIGHT - Agent figures out how to process feedback
tools: store_item, send_message  // Primitives
prompt: "Rate importance 1-5 based on actionability, store feedback, notify if >= 4"
```

**工作流形状的工具** — `analyze_and_organize` 将判断力打包进工具中。将其拆分为原语，让智能体组合它们。

**上下文匮乏** — 智能体不知道应用中有什么资源。
```
User: "Write something about Catherine the Great in my feed"
Agent: "What feed? I don't understand what system you're referring to."
```
修复：将可用资源、能力和词汇注入系统提示词。

**孤儿 UI 操作** — 用户可以通过 UI 做某事，但智能体无法实现。修复：保持对等性。

**静默操作** — 智能体改变了状态但 UI 没有更新。修复：使用具有响应式绑定的共享数据存储，或文件系统观察。

**启发式完成检测** — 通过启发式方法检测智能体完成（连续多次迭代没有工具调用、检查预期的输出文件）。这很脆弱。修复：要求智能体通过 `complete_task` 工具显式发出完成信号。

**动态 API 的静态工具映射** — 当 `discover` + `access` 模式会提供更大灵活性时，为 50 个 API 端点构建 50 个工具。
```typescript
// WRONG - Every API type needs a hardcoded tool
tool("read_steps", ...)
tool("read_heart_rate", ...)
tool("read_sleep", ...)
// When glucose tracking is added... code change required

// RIGHT - Dynamic capability discovery
tool("list_available_types", ...)  // Discover what's available
tool("read_health_data", { dataType: z.string() }, ...)  // Access any type
```

**不完整的 CRUD** — 智能体可以创建但不能更新或删除。
```typescript
// User: "Delete that journal entry"
// Agent: "I don't have a tool for that"
tool("create_journal_entry", ...)  // Missing: update, delete
```
修复：每个实体都需要完整的 CRUD。

**沙盒隔离** — 智能体在与用户隔离的独立数据空间中工作。
```
Documents/
├── user_files/        ← User's space
└── agent_output/      ← Agent's space (isolated)
```
修复：使用共享工作空间，让双方在相同文件上操作。

**无理由的门控** — 领域工具是做某事的唯一方式，而你并没有打算限制访问。默认是开放的。除非有特定理由进行门控，否则保持原语可用。

**人为的能力限制** — 出于模糊的安全顾虑而限制智能体能做什么，而不是基于具体风险。 thoughtfully 考虑限制能力。智能体通常应该能够做用户能做的事情。
</anti_patterns>

<success_criteria>
## 成功标准

当你满足以下条件时，你就构建了一个智能体原生应用：

### 架构
- [ ] 智能体能够实现用户通过 UI 实现的任何事情（对等性）
- [ ] 工具是原子原语；领域工具是快捷方式，不是门（粒度）
- [ ] 新功能可以通过编写新提示词来添加（可组合性）
- [ ] 智能体能够完成你没有明确设计的事情（涌现能力）
- [ ] 改变行为意味着编辑提示词，而不是重构代码

### 实现
- [ ] 系统提示词包含关于应用状态的动态上下文
- [ ] 每个 UI 操作都有对应的智能体工具（动作对等性）
- [ ] 智能体工具在系统提示词中用用户词汇进行文档化
- [ ] 智能体和用户在同一个数据空间中工作（共享工作空间）
- [ ] 智能体的操作会立即反映在 UI 中
- [ ] 每个实体都有完整的 CRUD（创建、读取、更新、删除）
- [ ] 智能体显式发出完成信号（无启发式检测）
- [ ] context.md 或等效机制用于累积知识

### 产品
- [ ] 简单请求无需学习曲线即可立即工作
- [ ] 高级用户可以推动系统向意想不到的方向发展
- [ ] 你通过观察用户要求智能体做什么来了解他们想要什么
- [ ] 审批要求与风险和可逆性相匹配

### 移动端（如适用）
- [ ] 检查点/恢复处理应用中断
- [ ] iCloud 优先存储，本地回退
- [ ] 后台执行明智地利用可用时间
- [ ] 模型层级与任务复杂度匹配

---

### 终极测试

**向智能体描述一个在你应用领域内但你没有为其构建特定功能的结果。**

它能想出如何实现它，在循环中运行直到成功吗？

如果是，你就构建了一个智能体原生的东西。

如果它说"我没有这个功能"——你的架构仍然太受限了。
</success_criteria>
