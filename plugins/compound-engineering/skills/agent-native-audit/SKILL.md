---
name: agent-native-audit
description: 运行带评分的智能体原生架构全面审查
argument-hint: "[可选：要审计的特定原则]"
disable-model-invocation: true
---

# 智能体原生架构审计

针对智能体原生架构原则对代码库进行全面审查，为每项原则启动并行的子智能体，并生成带评分的报告。

## 审计核心原则

1. **Action Parity（行为对等）** - "用户能做的，智能体也能做"
2. **Tools as Primitives（工具即原语）** - "工具提供能力，而非行为"
3. **Context Injection（上下文注入）** - "系统提示词包含应用状态的动态上下文"
4. **Shared Workspace（共享工作区）** - "智能体和用户在同一数据空间中工作"
5. **CRUD Completeness（CRUD 完整性）** - "每个实体都具有完整的增删改查能力"
6. **UI Integration（UI 集成）** - "智能体的操作会立即反映在 UI 中"
7. **Capability Discovery（能力发现）** - "用户可以发现智能体能做什么"
8. **Prompt-Native Features（提示词原生功能）** - "功能是由提示词定义的结果，而非代码"

## 工作流

### 步骤 1：加载智能体原生架构 skill

首先，调用 agent-native-architecture skill 以了解所有原则：

```
/compound-engineering:agent-native-architecture
```

选择选项 7（action parity）以加载完整的参考资料。

### 步骤 2：启动并行子智能体

使用 Task 工具并设置 `subagent_type: Explore`，启动 8 个并行的子智能体，每个原则一个。每个智能体应：

1. 枚举代码库中所有的实例（用户操作、工具、上下文、数据存储等）
2. 检查是否符合该原则
3. 提供一个具体的评分，格式为 "X out of Y (percentage%)"
4. 列出具体的差距和建议

<sub-agents>

**智能体 1：Action Parity（行为对等）**
```
审计 ACTION PARITY - "用户能做的，智能体也能做。"

任务：
1. 枚举前端中所有的用户操作（API 调用、按钮点击、表单提交）
   - 搜索 API 服务文件、fetch 调用、表单处理程序
   - 检查路由和组件中的用户交互
2. 检查哪些操作有对应的智能体工具
   - 搜索智能体工具定义
   - 将用户操作映射到智能体能力
3. 评分："智能体可以完成 X out of Y 项用户操作"

格式：
## Action Parity 审计
### 发现的用户操作
| 操作 | 位置 | 智能体工具 | 状态 |
### 评分：X/Y (percentage%)
### 缺失的智能体工具
### 建议
```

**智能体 2：Tools as Primitives（工具即原语）**
```
审计 TOOLS AS PRIMITIVES - "工具提供能力，而非行为。"

任务：
1. 查找并阅读所有智能体工具文件
2. 将每个工具分类为：
   - PRIMITIVE（良好）：read、write、store、list - 提供能力而不包含业务逻辑
   - WORKFLOW（不良）：编码了业务逻辑、做出决策、编排步骤
3. 评分："X out of Y 个工具是合适的原语"

格式：
## Tools as Primitives 审计
### 工具分析
| 工具 | 文件 | 类型 | 原因 |
### 评分：X/Y (percentage%)
### 有问题的工具（应该是原语的工作流）
### 建议
```

**智能体 3：Context Injection（上下文注入）**
```
审计 CONTEXT INJECTION - "系统提示词包含应用状态的动态上下文"

任务：
1. 查找上下文注入代码（搜索 "context"、"system prompt"、"inject"）
2. 阅读智能体提示词和系统消息
3. 枚举已注入的内容与应该注入的内容：
   - 可用资源（文件、草稿、文档）
   - 用户偏好/设置
   - 最近活动
   - 列出的可用能力
   - 会话历史
   - 工作区状态

格式：
## Context Injection 审计
### 上下文类型分析
| 上下文类型 | 是否注入？ | 位置 | 备注 |
### 评分：X/Y (percentage%)
### 缺失的上下文
### 建议
```

**智能体 4：Shared Workspace（共享工作区）**
```
审计 SHARED WORKSPACE - "智能体和用户在同一个数据空间中工作"

任务：
1. 识别所有数据存储/表/模型
2. 检查智能体是否读取/写入相同的表，还是单独的表
3. 查找沙箱隔离反模式（智能体有单独的数据空间）

格式：
## Shared Workspace 审计
### 数据存储分析
| 数据存储 | 用户访问 | 智能体访问 | 是否共享？ |
### 评分：X/Y (percentage%)
### 隔离的数据（反模式）
### 建议
```

**智能体 5：CRUD Completeness（CRUD 完整性）**
```
审计 CRUD COMPLETENESS - "每个实体都具有完整的 CRUD"

任务：
1. 识别代码库中的所有实体/模型
2. 对每个实体，检查是否存在以下智能体工具：
   - Create（创建）
   - Read（读取）
   - Update（更新）
   - Delete（删除）
3. 对每个实体和总体进行评分

格式：
## CRUD Completeness 审计
### 实体 CRUD 分析
| 实体 | 创建 | 读取 | 更新 | 删除 | 评分 |
### 总体评分：X/Y 个实体具有完整 CRUD (percentage%)
### 不完整的实体（列出缺失的操作）
### 建议
```

**智能体 6：UI Integration（UI 集成）**
```
审计 UI INTEGRATION - "智能体的操作会立即反映在 UI 中"

任务：
1. 检查智能体的写入/更改如何传播到前端
2. 查找：
   - 流式更新（SSE、WebSocket）
   - 轮询机制
   - 共享状态/服务
   - 事件总线
   - 文件监听
3. 识别 "静默操作" 反模式（智能体更改了状态但 UI 未更新）

格式：
## UI Integration 审计
### 智能体操作 → UI 更新分析
| 智能体操作 | UI 机制 | 是否即时？ | 备注 |
### 评分：X/Y (percentage%)
### 静默操作（反模式）
### 建议
```

**智能体 7：Capability Discovery（能力发现）**
```
审计 CAPABILITY DISCOVERY - "用户可以发现智能体能做什么"

任务：
1. 检查以下 7 种发现机制：
   - 展示智能体能力的引导流程
   - 帮助文档
   - UI 中的能力提示
   - 智能体在响应中自我描述
   - 建议的提示词/操作
   - 空状态引导
   - 斜杠命令（/help、/tools）
2. 针对 7 种机制进行评分

格式：
## Capability Discovery 审计
### 发现机制分析
| 机制 | 是否存在？ | 位置 | 质量 |
### 评分：X/7 (percentage%)
### 缺失的发现机制
### 建议
```

**智能体 8：Prompt-Native Features（提示词原生功能）**
```
审计 PROMPT-NATIVE FEATURES - "功能是由提示词定义的结果，而非代码"

任务：
1. 阅读所有智能体提示词
2. 将每个功能/行为分类为定义在：
   - PROMPT（良好）：用自然语言定义结果
   - CODE（不良）：业务逻辑被硬编码
3. 检查行为更改是需要修改提示词还是修改代码

格式：
## Prompt-Native Features 审计
### 功能定义分析
| 功能 | 定义位置 | 类型 | 备注 |
### 评分：X/Y (percentage%)
### 由代码定义的功能（反模式）
### 建议
```

</sub-agents>

### 步骤 3：编译总结报告

所有智能体完成后，编译包含以下内容的总结：

```markdown
## 智能体原生架构审查：[项目名称]

### 总体评分摘要

| 核心原则 | 评分 | 百分比 | 状态 |
|----------------|-------|------------|--------|
| Action Parity | X/Y | Z% | ✅/⚠️/❌ |
| Tools as Primitives | X/Y | Z% | ✅/⚠️/❌ |
| Context Injection | X/Y | Z% | ✅/⚠️/❌ |
| Shared Workspace | X/Y | Z% | ✅/⚠️/❌ |
| CRUD Completeness | X/Y | Z% | ✅/⚠️/❌ |
| UI Integration | X/Y | Z% | ✅/⚠️/❌ |
| Capability Discovery | X/Y | Z% | ✅/⚠️/❌ |
| Prompt-Native Features | X/Y | Z% | ✅/⚠️/❌ |

**总体智能体原生评分：X%**

### 状态图例
- ✅ 优秀（80%+）
- ⚠️ 部分达标（50-79%）
- ❌ 需要改进（<50%）

### 按影响力排序的前 10 条建议

| 优先级 | 行动 | 原则 | 工作量 |
|----------|--------|-----------|--------|

### 表现优秀的方面

[列出前 5 个优势]
```

## 成功标准

- [ ] 所有 8 个子智能体完成审计
- [ ] 每个原则都有具体的数字评分（X/Y 格式）
- [ ] 总结表格显示所有评分和状态指示器
- [ ] 前 10 条建议按影响力排序
- [ ] 报告同时识别优势和差距

## 可选：单一原则审计

如果 $ARGUMENTS 指定了单一原则（例如，"action parity"），则只运行该子智能体，并单独提供该原则的详细发现。

有效参数：
- `action parity` 或 `1`
- `tools` 或 `primitives` 或 `2`
- `context` 或 `injection` 或 `3`
- `shared` 或 `workspace` 或 `4`
- `crud` 或 `5`
- `ui` 或 `integration` 或 `6`
- `discovery` 或 `7`
- `prompt` 或 `features` 或 `8`
