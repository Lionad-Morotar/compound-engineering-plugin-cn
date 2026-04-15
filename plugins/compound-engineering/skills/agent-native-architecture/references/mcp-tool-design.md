<overview>
如何按照提示词原生原则设计 MCP 工具。工具应当是赋能能力的原始工具，而不是编码决策的工作流。

**核心原则：** 用户能做的，智能体也应该能做。不要人为限制智能体——给它与高级用户相同的原始工具。
</overview>

<principle name="primitives-not-workflows">
## 工具是原始工具，不是工作流

**错误做法：** 编码业务逻辑的工具
```typescript
tool("process_feedback", {
  feedback: z.string(),
  category: z.enum(["bug", "feature", "question"]),
  priority: z.enum(["low", "medium", "high"]),
}, async ({ feedback, category, priority }) => {
  // 工具决定如何处理
  const processed = categorize(feedback);
  const stored = await saveToDatabase(processed);
  const notification = await notify(priority);
  return { processed, stored, notification };
});
```

**正确做法：** 赋能任何工作流的原始工具
```typescript
tool("store_item", {
  key: z.string(),
  value: z.any(),
}, async ({ key, value }) => {
  await db.set(key, value);
  return { text: `Stored ${key}` };
});

tool("send_message", {
  channel: z.string(),
  content: z.string(),
}, async ({ channel, content }) => {
  await messenger.send(channel, content);
  return { text: "Sent" };
});
```

智能体根据系统提示词决定分类、优先级和何时通知。
</principle>

<principle name="descriptive-names">
## 工具应具有描述性的原始名称

名称应描述能力，而不是用例：

| 错误 | 正确 |
|-------|-------|
| `process_user_feedback` | `store_item` |
| `create_feedback_summary` | `write_file` |
| `send_notification` | `send_message` |
| `deploy_to_production` | `git_push` |

提示词告诉智能体*何时*使用原始工具。工具只提供*能力*。
</principle>

<principle name="simple-inputs">
## 输入应当简单

工具接受数据。它们不接受决策。

**错误：** 工具接受决策
```typescript
tool("format_content", {
  content: z.string(),
  format: z.enum(["markdown", "html", "json"]),
  style: z.enum(["formal", "casual", "technical"]),
}, ...)
```

**正确：** 工具接受数据，智能体决定格式
```typescript
tool("write_file", {
  path: z.string(),
  content: z.string(),
}, ...)
// 智能体决定写 index.html 配 HTML 内容，还是 data.json 配 JSON
```
</principle>

<principle name="rich-outputs">
## 输出应当丰富

返回足够的信息供智能体验证和迭代。

**错误：** 最小化输出
```typescript
async ({ key }) => {
  await db.delete(key);
  return { text: "Deleted" };
}
```

**正确：** 丰富输出
```typescript
async ({ key }) => {
  const existed = await db.has(key);
  if (!existed) {
    return { text: `Key ${key} did not exist` };
  }
  await db.delete(key);
  return { text: `Deleted ${key}. ${await db.count()} items remaining.` };
}
```
</principle>

<design_template>
## 工具设计模板

```typescript
import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

export const serverName = createSdkMcpServer({
  name: "server-name",
  version: "1.0.0",
  tools: [
    // 读取操作
    tool(
      "read_item",
      "Read an item by key",
      { key: z.string().describe("Item key") },
      async ({ key }) => {
        const item = await storage.get(key);
        return {
          content: [{
            type: "text",
            text: item ? JSON.stringify(item, null, 2) : `Not found: ${key}`,
          }],
          isError: !item,
        };
      }
    ),

    tool(
      "list_items",
      "List all items, optionally filtered",
      {
        prefix: z.string().optional().describe("Filter by key prefix"),
        limit: z.number().default(100).describe("Max items"),
      },
      async ({ prefix, limit }) => {
        const items = await storage.list({ prefix, limit });
        return {
          content: [{
            type: "text",
            text: `Found ${items.length} items:\n${items.map(i => i.key).join("\n")}`,
          }],
        };
      }
    ),

    // 写入操作
    tool(
      "store_item",
      "Store an item",
      {
        key: z.string().describe("Item key"),
        value: z.any().describe("Item data"),
      },
      async ({ key, value }) => {
        await storage.set(key, value);
        return {
          content: [{ type: "text", text: `Stored ${key}` }],
        };
      }
    ),

    tool(
      "delete_item",
      "Delete an item",
      { key: z.string().describe("Item key") },
      async ({ key }) => {
        const existed = await storage.delete(key);
        return {
          content: [{
            type: "text",
            text: existed ? `Deleted ${key}` : `${key} did not exist`,
          }],
        };
      }
    ),

    // 外部操作
    tool(
      "call_api",
      "Make an HTTP request",
      {
        url: z.string().url(),
        method: z.enum(["GET", "POST", "PUT", "DELETE"]).default("GET"),
        body: z.any().optional(),
      },
      async ({ url, method, body }) => {
        const response = await fetch(url, { method, body: JSON.stringify(body) });
        const text = await response.text();
        return {
          content: [{
            type: "text",
            text: `${response.status} ${response.statusText}\n\n${text}`,
          }],
          isError: !response.ok,
        };
      }
    ),
  ],
});
```
</design_template>

<example name="feedback-server">
## 示例：反馈存储服务器

这个服务器提供存储反馈的原始工具。它**不**决定如何分类或组织反馈——那是通过提示词交给智能体的工作。

```typescript
export const feedbackMcpServer = createSdkMcpServer({
  name: "feedback",
  version: "1.0.0",
  tools: [
    tool(
      "store_feedback",
      "Store a feedback item",
      {
        item: z.object({
          id: z.string(),
          author: z.string(),
          content: z.string(),
          importance: z.number().min(1).max(5),
          timestamp: z.string(),
          status: z.string().optional(),
          urls: z.array(z.string()).optional(),
          metadata: z.any().optional(),
        }).describe("Feedback item"),
      },
      async ({ item }) => {
        await db.feedback.insert(item);
        return {
          content: [{
            type: "text",
            text: `Stored feedback ${item.id} from ${item.author}`,
          }],
        };
      }
    ),

    tool(
      "list_feedback",
      "List feedback items",
      {
        limit: z.number().default(50),
        status: z.string().optional(),
      },
      async ({ limit, status }) => {
        const items = await db.feedback.list({ limit, status });
        return {
          content: [{
            type: "text",
            text: JSON.stringify(items, null, 2),
          }],
        };
      }
    ),

    tool(
      "update_feedback",
      "Update a feedback item",
      {
        id: z.string(),
        updates: z.object({
          status: z.string().optional(),
          importance: z.number().optional(),
          metadata: z.any().optional(),
        }),
      },
      async ({ id, updates }) => {
        await db.feedback.update(id, updates);
        return {
          content: [{ type: "text", text: `Updated ${id}` }],
        };
      }
    ),
  ],
});
```

系统提示词随后告诉智能体*如何*使用这些原始工具：

```markdown
## 反馈处理

当有人分享反馈时：
1. 提取作者、内容和任何 URL
2. 根据可执行性评定重要性 1-5
3. 使用 feedback.store_feedback 存储
4. 如果重要性高（4-5），通知频道

关于重要性评级，使用你的判断。
```
</example>

<principle name="dynamic-capability-discovery">
## 动态能力发现 vs 静态工具映射

**这个模式专门用于智能体原生应用**，你希望智能体能完全访问外部 API——与高级用户相同的访问权限。它遵循智能体原生的核心原则：“用户能做的，智能体也能做。”

如果你正在构建一个能力受限的受限智能体，静态工具映射可能是有意的。但对于与 HealthKit、HomeKit、GraphQL 或类似 API 集成的智能体原生应用：

**静态工具映射（智能体原生的反模式）：**
为每个 API 能力构建单独的工具。永远过时，把智能体限制在你预先设想的范围内。

```typescript
// ❌ 静态：每种 API 类型都需要硬编码工具
tool("read_steps", async ({ startDate, endDate }) => {
  return healthKit.query(HKQuantityType.stepCount, startDate, endDate);
});

tool("read_heart_rate", async ({ startDate, endDate }) => {
  return healthKit.query(HKQuantityType.heartRate, startDate, endDate);
});

tool("read_sleep", async ({ startDate, endDate }) => {
  return healthKit.query(HKCategoryType.sleepAnalysis, startDate, endDate);
});

// 当 HealthKit 新增血糖追踪... 你需要改代码
```

**动态能力发现（推荐）：**
构建一个元工具来发现运行时可用什么，以及一个可以访问任何内容的通用工具。

```typescript
// ✅ 动态：智能体发现并使用任何能力

// 发现工具 - 返回运行时可用什么
tool("list_available_capabilities", async () => {
  const quantityTypes = await healthKit.availableQuantityTypes();
  const categoryTypes = await healthKit.availableCategoryTypes();

  return {
    text: `Available health metrics:\n` +
          `Quantity types: ${quantityTypes.join(", ")}\n` +
          `Category types: ${categoryTypes.join(", ")}\n` +
          `\nUse read_health_data with any of these types.`
  };
});

// 通用访问工具 - type 是字符串，由 API 验证
tool("read_health_data", {
  dataType: z.string(),  // 不是 z.enum - 让 HealthKit 验证
  startDate: z.string(),
  endDate: z.string(),
  aggregation: z.enum(["sum", "average", "samples"]).optional()
}, async ({ dataType, startDate, endDate, aggregation }) => {
  // HealthKit 验证类型，无效时返回有用的错误
  const result = await healthKit.query(dataType, startDate, endDate, aggregation);
  return { text: JSON.stringify(result, null, 2) };
});
```

**何时使用每种方法：**

| 动态（智能体原生） | 静态（受限智能体） |
|------------------------|---------------------------|
| 智能体应能访问用户能访问的任何东西 | 智能体有意限制范围 |
| 外部 API 有很多端点（HealthKit、HomeKit、GraphQL） | 内部领域，操作固定 |
| API 独立于你的代码演进 | 紧耦合的领域逻辑 |
| 想要完全的行为对等 | 想要严格的护栏 |

**智能体原生的默认选择是动态。** 只有在你有意限制智能体能力时才使用静态。

**完整的动态模式：**

```swift
// 1. 发现工具：我能访问什么？
tool("list_health_types", "Get available health data types") { _ in
    let store = HKHealthStore()

    let quantityTypes = HKQuantityTypeIdentifier.allCases.map { $0.rawValue }
    let categoryTypes = HKCategoryTypeIdentifier.allCases.map { $0.rawValue }
    let characteristicTypes = HKCharacteristicTypeIdentifier.allCases.map { $0.rawValue }

    return ToolResult(text: """
        Available HealthKit types:

        ## Quantity Types (numeric values)
        \(quantityTypes.joined(separator: ", "))

        ## Category Types (categorical data)
        \(categoryTypes.joined(separator: ", "))

        ## Characteristic Types (user info)
        \(characteristicTypes.joined(separator: ", "))

        Use read_health_data or write_health_data with any of these.
        """)
}

// 2. 通用读取：通过名称访问任何类型
tool("read_health_data", "Read any health metric", {
    dataType: z.string().describe("Type name from list_health_types"),
    startDate: z.string(),
    endDate: z.string()
}) { request in
    // 让 HealthKit 验证类型名称
    guard let type = HKQuantityTypeIdentifier(rawValue: request.dataType)
                     ?? HKCategoryTypeIdentifier(rawValue: request.dataType) else {
        return ToolResult(
            text: "Unknown type: \(request.dataType). Use list_health_types to see available types.",
            isError: true
        )
    }

    let samples = try await healthStore.querySamples(type: type, start: startDate, end: endDate)
    return ToolResult(text: samples.formatted())
}

// 3. 上下文注入：在系统提示词中告诉智能体可用什么
func buildSystemPrompt() -> String {
    let availableTypes = healthService.getAuthorizedTypes()

    return """
    ## Available Health Data

    You have access to these health metrics:
    \(availableTypes.map { "- \($0)" }.joined(separator: "\n"))

    Use read_health_data with any type above. For new types not listed,
    use list_health_types to discover what's available.
    """
}
```

**好处：**
- 智能体可以使用任何 API 能力，包括你的代码发布后新增的
- API 是验证器，不是你的枚举定义
- 更小的工具面（2-3 个工具 vs N 个工具）
- 智能体通过提问自然发现能力
- 适用于任何可自省的 API（HealthKit、GraphQL、OpenAPI）
</principle>

<principle name="crud-completeness">
## CRUD 完整性

智能体能创建的每种数据类型，都应该能读取、更新和删除。不完整的 CRUD = 破坏的行为对等。

**反模式：仅创建工具**
```typescript
// ❌ 能创建但不能修改或删除
tool("create_experiment", { hypothesis, variable, metric })
tool("write_journal_entry", { content, author, tags })
// 用户："删除那个实验" → 智能体："我做不到"
```

**正确：每个实体都有完整 CRUD**
```typescript
// ✅ 完整 CRUD
tool("create_experiment", { hypothesis, variable, metric })
tool("read_experiment", { id })
tool("update_experiment", { id, updates: { hypothesis?, status?, endDate? } })
tool("delete_experiment", { id })

tool("create_journal_entry", { content, author, tags })
tool("read_journal", { query?, dateRange?, author? })
tool("update_journal_entry", { id, content, tags? })
tool("delete_journal_entry", { id })
```

**CRUD 审计：**
对于应用中的每种实体类型，验证：
- [ ] Create：智能体可以创建新实例
- [ ] Read：智能体可以查询/搜索/列出实例
- [ ] Update：智能体可以修改现有实例
- [ ] Delete：智能体可以删除实例

如果缺少任何操作，用户最终会提出需求，而智能体会失败。
</principle>

<checklist>
## MCP 工具设计检查清单

**基础：**
- [ ] 工具名称描述能力，而不是用例
- [ ] 输入是数据，不是决策
- [ ] 输出丰富（足够智能体验证）
- [ ] CRUD 操作是分离的工具（不是一个大而全的工具）
- [ ] 工具实现中没有业务逻辑
- [ ] 通过 `isError` 清晰传达错误状态
- [ ] 描述解释工具做什么，而不是何时使用它

**动态能力发现（针对智能体原生应用）：**
- [ ] 对于智能体应完全访问的外部 API，使用动态发现
- [ ] 为每个 API 面包含一个 `list_*` 或 `discover_*` 工具
- [ ] 当 API 负责验证时，使用字符串输入（而非枚举）
- [ ] 在运行时将可用能力注入系统提示词
- [ ] 只有在你有意限制智能体范围时才使用静态工具映射

**CRUD 完整性：**
- [ ] 每个实体都有创建、读取、更新、删除操作
- [ ] 每个 UI 操作都有对应的智能体工具
- [ ] 测试："智能体能撤销它刚才做的事吗？"
</checklist>
