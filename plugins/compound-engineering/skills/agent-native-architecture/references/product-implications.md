<overview>
智能体原生架构不仅影响产品的构建方式，还会影响产品的使用体验。本文档涵盖复杂度的渐进式披露、通过智能体使用发现潜在需求，以及设计符合风险与可逆性的审批流。
</overview>

<progressive_disclosure>
## 复杂度的渐进式披露

最优秀的智能体原生应用起步简单，但潜力无限。

### Excel 类比

Excel 是经典范例：你可以用它写购物清单，也可以构建复杂的财务模型。同一个工具，使用深度截然不同。

Claude Code 也具有这种特质：修复一个拼写错误，或重构整个代码库。界面相同——自然语言——但能力随需求而扩展。

### 模式

智能体原生应用应以此为目标：

**简单入门：** 基本请求无需学习即可立即生效
```
User: "整理我的下载文件夹"
Agent: [立即执行，无需配置]
```

**可发现的深度：** 用户在探索中发现更多能力
```
User: "按项目整理我的下载文件夹"
Agent: [根据偏好自适应]

User: "每周一回顾上周的下载内容"
Agent: [设置周期性工作流]
```

**没有上限：** 高级用户可以以你未曾预料的方式推动系统
```
User: "将我的下载内容与日历交叉比对，
       标记出我在会议期间下载但尚未跟进的事项"
Agent: [组合能力以完成此任务]
```

### 如何自然涌现

这不是你能直接设计出来的东西。它**自然涌现于架构本身：**

1. 当特性是提示词、工具可组合时……
2. 用户可以从简单开始（"整理我的下载文件夹"）……
3. 并逐渐发现复杂度（"每周一，回顾上周的……"）……
4. 无需你为每一层级显式构建

智能体在用户所在之处与他们相遇。

### 设计启示

- **不要强制前置配置** - 让用户立即开始
- **不要隐藏能力** - 通过使用让它们可被自然发现
- **不要限制复杂度** - 只要智能体能做到，就允许用户提出需求
- **要提供提示** - 帮助用户发现可能性
</progressive_disclosure>

<latent_demand_discovery>
## 潜在需求发现

传统产品开发：想象用户想要什么，构建它，验证猜测是否正确。

智能体原生产品开发：构建一个有能力的基础，观察用户让智能体做什么，将涌现出的模式形式化。

### 转变

**传统方式：**
```
1. 想象用户可能想要的功能
2. 构建它们
3. 发布
4. 希望猜对了
5. 如果错了，重新构建
```

**智能体原生方式：**
```
1. 构建有能力的基础（原子工具、对等能力）
2. 发布
3. 用户向智能体提出各种需求
4. 观察他们在问什么
5. 模式涌现
6. 将模式形式化为领域工具或提示词
7. 重复
```

### 飞轮效应

```
用原子工具和对等能力构建
           ↓
用户提出你未曾预料到的需求
           ↓
智能体组合工具来完成它们
（或失败，暴露能力缺口）
           ↓
你观察请求中的模式
           ↓
添加领域工具或提示词以优化常见模式
           ↓
（重复）
```

### 你能学到什么

**当用户提出需求且智能体成功时：**
- 这是真实需求
- 你的架构支持它
- 如果很常见，考虑用领域工具优化

**当用户提出需求但智能体失败时：**
- 这是真实需求
- 你存在能力缺口
- 修复缺口：添加工具、修复对等能力、改进上下文

**当用户没有提出某种需求时：**
- 也许他们不需要
- 或者他们不知道这可能（能力被隐藏了）

### 实现

**记录智能体请求：**
```typescript
async function handleAgentRequest(request: string) {
  // 记录用户在问什么
  await analytics.log({
    type: 'agent_request',
    request: request,
    timestamp: Date.now(),
  });

  // 处理请求……
}
```

**追踪成功/失败：**
```typescript
async function completeAgentSession(session: AgentSession) {
  await analytics.log({
    type: 'agent_session',
    request: session.initialRequest,
    succeeded: session.status === 'completed',
    toolsUsed: session.toolCalls.map(t => t.name),
    iterations: session.iterationCount,
  });
}
```

**审查模式：**
- 用户最常问什么？
- 什么在失败？为什么？
- 什么会受益于领域工具？
- 什么需要更好的上下文注入？

### 示例：发现"每周回顾"

```
第 1 周：用户开始问"总结我这周的活动"
        智能体：组合 list_files + read_file，能完成但较慢

第 2 周：更多用户问类似问题
        模式涌现：每周回顾是常见需求

第 3 周：添加每周回顾的提示词段落
        更快、更一致，仍然灵活

第 4 周：如果仍然常见且性能重要
        添加领域工具：generate_weekly_summary
```

你无需猜测每周回顾会受欢迎。你发现了它。
</latent_demand_discovery>

<approval_and_agency>
## 审批与用户能动性

当智能体采取主动行为——自主做事而非仅响应明确请求时——你需要决定赋予它多大的自主性。

> **注意：** 本框架适用于智能体的主动行为。如果用户明确要求智能体做某事（"发送那封邮件"），这本身就是审批——智能体直接执行即可。

### 风险/可逆性矩阵

考虑两个维度：
- **风险（Stakes）：** 如果出错，后果有多严重？
- **可逆性（Reversibility）：** 撤销有多容易？

| 风险 | 可逆性 | 模式 | 示例 |
|--------|---------------|---------|---------|
| 低 | 容易 | **自动应用** | 整理文件 |
| 低 | 困难 | **快速确认** | 发布到私人动态 |
| 高 | 容易 | **建议+应用** | 可撤销的代码变更 |
| 高 | 困难 | **显式审批** | 发送邮件、支付 |

### 模式详解

**自动应用（低风险、容易撤销）：**
```
Agent: [将文件整理到文件夹中]
Agent: "我已将您的下载内容按类型整理到文件夹中。
        您可以用 Cmd+Z 撤销，或手动移回。"
```
用户无需审批——容易撤销且后果不大。

**快速确认（低风险、难以撤销）：**
```
Agent: "我起草了一篇关于您阅读见解的动态。
        发布到您的 feed？"
        [发布] [先编辑] [取消]
```
一键确认，因为风险低，但发布难以撤回。

**建议+应用（高风险、容易撤销）：**
```
Agent: "我推荐以下代码变更来修复这个 bug：
        [显示 diff]
        是否应用？可以通过 git 回退。"
        [应用] [修改] [取消]
```
展示将要发生什么，并明确说明可撤销。

**显式审批（高风险、难以撤销）：**
```
Agent: "我起草了这封关于截止日期变更的邮件：
        [显示完整邮件]
        发送后将立即发出，无法撤回。
        输入 'send' 以确认。"
```
需要显式操作，并明确后果。

### 实现

```swift
enum ApprovalLevel {
    case autoApply       // 直接执行
    case quickConfirm    // 一键审批
    case suggestApply    // 显示预览，请求应用
    case explicitApproval // 需要显式确认
}

func approvalLevelFor(action: AgentAction) -> ApprovalLevel {
    let stakes = assessStakes(action)
    let reversibility = assessReversibility(action)

    switch (stakes, reversibility) {
    case (.low, .easy): return .autoApply
    case (.low, .hard): return .quickConfirm
    case (.high, .easy): return .suggestApply
    case (.high, .hard): return .explicitApproval
    }
}

func assessStakes(_ action: AgentAction) -> Stakes {
    switch action {
    case .organizeFiles: return .low
    case .publishToFeed: return .low
    case .modifyCode: return .high
    case .sendEmail: return .high
    case .makePayment: return .high
    }
}

func assessReversibility(_ action: AgentAction) -> Reversibility {
    switch action {
    case .organizeFiles: return .easy  // 可以移回
    case .publishToFeed: return .hard  // 可能已被看到
    case .modifyCode: return .easy     // Git 回退
    case .sendEmail: return .hard      // 无法撤回
    case .makePayment: return .hard    // 资金已转移
    }
}
```

### 自我修改的考量

当智能体能修改自身行为——更改提示词、更新偏好、调整工作流时——目标是：

1. **可见性：** 用户能看到什么发生了变化
2. **可理解性：** 用户理解其影响
3. **可回滚：** 用户可以撤销变更

审批流是实现这些目标的一种方式。带有便捷回滚的审计日志也可以是另一种。**原则是：让它清晰可读。**

```swift
// 当智能体修改自己的提示词时
func agentSelfModify(change: PromptChange) async {
    // 记录变更
    await auditLog.record(change)

    // 创建检查点以便回滚
    await createCheckpoint(currentState)

    // 通知用户（可以异步/批量）
    await notifyUser("我已调整我的方法：\(change.summary)")

    // 应用变更
    await applyChange(change)
}
```
</approval_and_agency>

<capability_visibility>
## 能力可见性

用户需要发现智能体能做什么。隐藏的能力会导致利用率不足。

### 问题

```
User: "帮我处理阅读相关的事"
Agent: "您希望获得哪方面的帮助？"
// 智能体没有提到它可以发布到动态、研究书籍、
// 生成导读、分析主题……
```

智能体可以做这些事，但用户不知道。

### 解决方案

**入门提示：**
```
Agent: "我可以在多个方面帮助您处理阅读：
        - 研究任何书籍（网络搜索 + 保存发现）
        - 生成个性化导读
        - 将见解发布到您的阅读动态
        - 分析您书库中的主题
        您对什么感兴趣？"
```

**上下文建议：**
```
User: "我刚读完《1984》"
Agent: "好选择！您想让我：
        - 研究历史背景？
        - 与您书库中的其他书进行比较？
        - 在您的动态上发布一条相关见解？"
```

**渐进式揭示：**
```
// 在用户使用了基础功能之后
Agent: "顺便一提，您还可以让我设置
        周期性任务，比如'每周一回顾我的
        阅读进度'。随时告诉我！"
```

### 平衡

- **不要一次性 overwhelm** 所有能力
- **要通过使用自然揭示** 能力
- **不要假设** 用户会自己发现
- **要在相关时** 让能力可见
</capability_visibility>

<designing_for_trust>
## 为信任而设计

智能体原生应用需要信任。用户正在赋予 AI 相当大的能力。通过以下方式建立信任：

### 透明度

- 展示智能体在做什么（工具调用、进度）
- 在重要时解释推理过程
- 让所有智能体工作可检查（文件、日志）

### 可预测性

- 相似请求有一致的行为
- 何时需要审批有清晰的模式
- 智能体能访问什么没有意外

### 可逆性

- 智能体行为容易撤销
- 重大变更前有检查点
- 回滚路径清晰

### 可控性

- 用户可以随时停止智能体
- 用户可以调整智能体行为（提示词、偏好）
- 用户可以根据需要限制能力

### 实现

```swift
struct AgentTransparency {
    // 展示正在发生什么
    func onToolCall(_ tool: ToolCall) {
        showInUI("正在使用 \(tool.name)...")
    }

    // 解释推理
    func onDecision(_ decision: AgentDecision) {
        if decision.needsExplanation {
            showInUI("我选择这个是因为：\(decision.reasoning)")
        }
    }

    // 让工作可检查
    func onOutput(_ output: AgentOutput) {
        // 所有输出都在用户可见的文件中
        // 或在可见的 UI 状态中
    }
}
```
</designing_for_trust>

<checklist>
## 产品设计检查清单

### 渐进式披露
- [ ] 基本请求立即生效（无需配置）
- [ ] 深度可通过使用自然发现
- [ ] 不对复杂度设置人为上限
- [ ] 提供能力提示

### 潜在需求发现
- [ ] 记录智能体请求
- [ ] 追踪成功/失败
- [ ] 定期审查模式
- [ ] 将常见模式形式化为工具/提示词

### 审批与能动性
- [ ] 为每种行为类型评估风险
- [ ] 为每种行为类型评估可逆性
- [ ] 审批模式与风险/可逆性匹配
- [ ] 自我修改清晰可读（可见、可理解、可撤销）

### 能力可见性
- [ ] 入门时揭示关键能力
- [ ] 提供上下文建议
- [ ] 不指望用户猜测可能性

### 信任
- [ ] 智能体行为透明
- [ ] 行为可预测
- [ ] 行为可逆
- [ ] 用户拥有控制权
</checklist>
