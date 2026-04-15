---
title: "feat: Add issue-grounded ideation mode to ce:ideate"
type: feat
status: complete
date: 2026-03-16
origin: docs/brainstorms/2026-03-16-issue-grounded-ideation-requirements.md
---

# feat: 为 ce:ideate 添加基于 issue 的构思模式

## 概述

添加一个 issue 智能体并将其集成到 ce:ideate 中，以便当用户的参数表明他们希望将 issue 跟踪器数据作为输入时，该 skill 能够获取、聚类和分析 GitHub issue —— 然后使用生成的主题来驱动构思框架。该智能体在 ce:ideate 之外也可以独立使用，以了解项目的 issue 全景。

## 问题陈述 / 动机

currently，ce:ideate 仅基于代码库上下文和过往学习进行构思 grounding。团队的 issue 跟踪器蕴藏着关于真实用户痛点、反复失败和严重模式的重要信号，而构思过程会遗漏这些。目标是基于 bug 模式（"投资于协作可靠性"）而非单个 bug 修复（"修复 LIVE_DOC_UNAVAILABLE"）的战略改进创意。

（参见头脑风暴：docs/brainstorms/2026-03-16-issue-grounded-ideation-requirements.md —— R1-R9）

## 建议方案

两个交付项：

1. **新智能体**：`agents/research/` 中的 `issue-intelligence-analyst` —— 通过 `gh` CLI 获取 GitHub issue，按主题聚类，返回结构化分析。可独立使用。
2. **ce:ideate 修改**：在参数中检测 issue 跟踪器意图，将该智能体作为第三个 Phase 1 扫描进行调度，使用混合策略从 issue 聚类中推导 Phase 2 构思框架。

## 技术方法

### 交付项 1：Issue Intelligence Analyst 智能体

**文件**：`plugins/compound-engineering/agents/research/issue-intelligence-analyst.md`

**前置元数据：**
```yaml
---
name: issue-intelligence-analyst
description: "获取并分析 GitHub issue 以揭示反复出现的主题、痛点模式和严重性趋势。在了解项目的 issue 全景、分析构思的 bug 模式或总结用户报告内容时使用。"
model: inherit
---
```

**智能体方法论（按执行顺序）：**

1. **前置条件检查** —— 按顺序验证，任何失败都快速失败并显示清晰消息：
   - 当前目录是 git 仓库
   - 存在 GitHub 远程仓库（fork 工作流优先使用 `upstream` 而非 `origin`）
   - 已安装 `gh` CLI
   - `gh auth status` 成功

2. **获取 issue** —— 优先级感知，最小字段（无正文、无评论）：

   **优先级感知的打开 issue 获取：**
   - 首先，扫描可用标签以检测优先级信号：`gh label list --json name --limit 100`
   - 如果存在优先级/严重性标签（例如 `P0`、`P1`、`priority:critical`、`severity:high`、`urgent`）：
     - 先获取高优先级 issue：`gh issue list --state open --label "{high-priority-labels}" --limit 50 --json number,title,labels,createdAt`
     - 用剩余 issue 回填至总共 100 个：`gh issue list --state open --limit 100 --json number,title,labels,createdAt`（对已获取的去重）
     - 这确保了一个有 500 个 issue 的仓库中的 50 个 P0 始终被分析，而不是被埋在 100 个最近的 P3 之下
   - 如果未检测到优先级标签，按最近程度获取最多 100 个（默认 `gh` 排序）：`gh issue list --state open --limit 100 --json number,title,labels,createdAt`

   **最近关闭的 issue：**
   - `gh issue list --state closed --limit 50 --json number,title,labels,createdAt,stateReason,closedAt` —— 客户端过滤最近 30 天的，排除 `stateReason: "not_planned"` 和带有常见 won't-fix 模式标签（`wontfix`、`won't fix`、`duplicate`、`invalid`、`by design`）的 issue

3. **第一轮聚类** —— 核心分析步骤。将 issue 分组为代表**系统性弱点或用户痛点领域**的主题，而非单个 bug。这是智能体输出有价值的地方。

   **聚类方法：**
   - 存在标签时以标签作为强聚类提示（例如 `subsystem:collab` 将协作 issue 分组）。当标签缺失或不一致时，按标题相似性和推断的问题域进行聚类。
   - 按**根本原因或系统领域**聚类，而非按症状。来自 proof 仓库的示例：25 个提到 `LIVE_DOC_UNAVAILABLE` 的 issue 和 5 个提到 `PROJECTION_STALE` 的 issue 都是症状 —— 主题是"协作写入路径可靠性"。在系统级别聚类，而不是错误消息级别。
   - 跨越多个主题的 issue 应在主聚类中注明并附带交叉引用，不要在多个聚类中重复。
   - 相关时区分 issue 来源：机器人/智能体生成的 issue（例如 `agent-report` 标签）通常具有不同的信号质量，与人类报告的 issue 不同。注明每个聚类的来源混合情况 —— 一个包含 25 个智能体报告和 0 个人类报告的聚类与一个包含 5 个人类报告和 2 个智能体报告的聚类是不同的。
   - 将 bug 与增强请求分开。两者都是有效的输入，但代表不同类型的信号（当前痛点 vs 期望能力）。
   - 目标为 3-8 个主题。少于 3 个表明 issue 过于同质或仓库 issue 较少。超过 8 个表明聚类过于细化 —— 合并相关主题。

   **什么是好的聚类：**
   - 它命名的是一个系统性问题，而非特定的错误或工单
   - 产品或工程负责人会将其识别为"我们需要投资的领域"
   - 它在战略层面是可操作的（可以推动一项 initiative，而不仅仅是一个补丁）

4. **样本正文读取** —— 对于每个新兴聚类，使用单独的 `gh issue view {number} --json body` 调用读取 2-3 个代表性 issue（最近或反应最多的）的完整正文。用于：
   - 确认聚类分组是否正确（标题可能具有误导性）
   - 了解症状背后的实际用户/操作员体验
   - 识别元数据中未捕获的严重性和影响信号
   - 揭示已经讨论过的任何建议解决方案或变通方法

5. **主题综合** —— 对于每个聚类，生成：
   - `theme_title`：简短的描述性名称
   - `description`：该模式是什么以及它关于系统说明了什么
   - `why_it_matters`：用户影响、严重性分布、频率
   - `issue_count`：该聚类中的 issue 数量
   - `trend_direction`：increasing/stable/decreasing（比较聚类内最近 30 天打开与关闭的 issue）
   - `representative_issues`：前 3 个 issue 编号及标题
   - `confidence`：基于标签一致性和聚类凝聚力的 high/medium/low

6. **返回结构化输出** —— 按 issue 数量降序排列的主题，外加一行包含分析的总 issue 数、聚类数量和覆盖日期范围的摘要。

**输出格式（返回给调用者）：**

```markdown
## Issue Intelligence Report

**仓库：** {owner/repo}
**分析：** {N} 个打开 + {M} 个最近关闭的 issue（{date_range}）
**识别主题：** {K}

### Theme 1: {theme_title}
**Issue：** {count} | **趋势：** {increasing/stable/decreasing} | **置信度：** {high/medium/low}

{description — 该模式是什么以及它关于系统说明了什么}

**为什么重要：** {user impact, severity, frequency}

**代表性 issue：** #{num} {title}, #{num} {title}, #{num} {title}

### Theme 2: ...

### Minor / Unclustered
{不适合任何主题的 issue，附带简要说明}
```

此格式对人类可读（独立使用），且结构足够供编排器消费（ce:ideate 使用）。

**数据源优先级：**
1. **`gh` CLI（首选）** —— 最可靠，适用于所有终端环境，无 MCP 依赖
2. **GitHub MCP 服务器**（回退）—— 如果 `gh` 不可用但已连接 GitHub MCP 服务器，则改用其 issue 列表/读取工具。聚类逻辑相同；仅获取机制改变。

如果两者都不可用，则按前置条件检查优雅失败。

**Token 高效获取：**

该智能体作为具有自己上下文窗口的子智能体运行。获取的每个 issue 数据 token 都与聚类推理所需的空间竞争。最小化输入，最大化分析。

- **元数据通道（所有 issue）：** 仅获取聚类所需的字段：`--json number,title,labels,createdAt,stateReason,closedAt`。省略 `body`、`comments`、`assignees`、`milestone` —— 这些很昂贵，初始分组不需要。
- **正文读取（仅样本）：** 聚类出现后，使用单独的 `gh issue view {number} --json body` 调用获取每个聚类 2-3 个代表性 issue 的完整正文。选择每个聚类中反应最多或最近的 issue。
- **切勿批量获取所有正文。** 100 个 issue 正文在分析开始前可能轻松消耗 50k+ token。

**工具指南**（根据 AGENTS.md 约定）：
- 使用 `gh` CLI 获取 issue（一次一个简单的命令，不链式连接）
- 使用原生文件搜索/glob 进行任何仓库探索
- 使用原生内容搜索/grep 进行标签或模式搜索
- 不要使用 `&&`、`||`、`;` 或管道链式连接 shell 命令

### 交付项 2：ce:ideate Skill 修改

**文件**：`plugins/compound-engineering/skills/ce-ideate/SKILL.md`

四项针对性修改：

#### 修改 1：Phase 0.2 —— 添加 issue 跟踪器意图检测

在现有的聚焦上下文和数量覆盖解释之后，添加第三个推断：

- **Issue 跟踪器意图** —— 检测用户是否希望将 issue 数据作为输入

检测使用与现有数量提示相同的"合理解释而非正式解析"方法。在参数意图明显与 issue/bug 分析相关时触发：`bugs`、`github issues`、`open issues`、`issue patterns`、`what users are reporting`、`bug reports`。

在参数仅将 bug 作为聚焦提及时不触发：`bug in auth`、`fix the login issue` —— 这些是聚焦提示。

当与其他维度组合时（例如 `top 3 bugs in authentication`）：先解析 issue 触发器，再解析数量覆盖，剩余部分为聚焦提示。聚焦提示缩小哪些 issue 重要；数量覆盖控制幸存者数量。

#### 修改 2：Phase 1 —— 添加第三个并行智能体

向 Phase 1 并行调度添加第三个编号项：

```
3. **Issue intelligence**（条件）—— 如果在 Phase 0.2 中检测到 issue 跟踪器意图，
   则调度 `compound-engineering:research:issue-intelligence-analyst` 并传递聚焦提示。
   如果存在聚焦提示，则传递它以便智能体可以对其聚类进行加权。
```

更新 grounding 摘要整合，以包含一个单独的 **Issue Intelligence** 部分（与代码库上下文不同），以便构思子智能体能够区分代码观察到的痛点和用户报告的痛点。

如果智能体返回错误（gh 未安装、无远程仓库、认证失败），向用户记录警告（"Issue 分析不可用：{reason}。继续使用标准构思。"）并继续使用现有的两个智能体 grounding。

如果智能体返回的 issue 总数少于 5 个，则注明"主题分析的 issue 信号不足"并继续使用默认构思。

#### 修改 3：Phase 2 —— 动态框架推导

在现有的框架分配（第 8 步）之前添加条件逻辑：

当 issue 跟踪器意图处于活动状态且 issue intelligence 智能体返回了主题时：
- 每个 `confidence: high` 或 `confidence: medium` 的主题都成为一个构思框架。框架提示词使用主题标题和描述作为起始偏向。
- 如果聚类推导的框架少于 4 个，则按顺序用默认框架填充："leverage and compounding effects"、"assumption-breaking or reframing"、"inversion, removal, or automation of a painful step"（这些通过推动超越报告的问题来最好地补充 issue-grounded 主题）。
- 总共限制为 6 个框架（如果主题超过 6 个，则按 issue 数量取前 6 个；剩余主题作为"minor themes"进入 grounding 摘要）。

当 issue 跟踪器意图**未**激活时：现有行为不变。

#### 修改 4：Phase 0.1 —— 恢复感知

在检查近期构思文档时，将 issue-grounded 和非 issue 构思视为不同的主题。当当前参数表明 issue 跟踪器意图时，现有的 `docs/ideation/YYYY-MM-DD-open-ideation.md` 不应作为恢复候选提供，反之亦然。

### 更改的文件

| 文件 | 更改 |
|------|--------|
| `agents/research/issue-intelligence-analyst.md` | **新文件** —— 智能体 |
| `skills/ce-ideate/SKILL.md` | **修改** —— 4 项针对性修改（Phase 0.1、0.2、1、2） |
| `.claude-plugin/plugin.json` | **修改** —— 增加智能体数量、将智能体添加到列表、更新描述 |
| `../../.claude-plugin/marketplace.json` | **修改** —— 用新的智能体数量更新描述 |
| `README.md` | **修改** —— 将智能体添加到研究智能体表 |

### 未更改

- Phase 3（对抗性筛选）—— 不变
- Phase 4（呈现）—— 不变，幸存者已经包含一行概述
- Phase 5（产物）—— 不变，grounding 摘要自然包含 issue 上下文
- Phase 6（refining/交接）—— 不变
- 未修改其他智能体
- 无新 skill

## 验收标准

- [ ] 新智能体文件存在于 `agents/research/issue-intelligence-analyst.md`，具有正确的前置元数据
- [ ] 智能体优雅地处理前置条件失败（无 gh、无远程仓库、无认证）并显示清晰消息
- [ ] 智能体处理 fork 工作流（优先使用 upstream 远程仓库而非 origin）
- [ ] 智能体使用优先级感知获取（扫描优先级/严重性标签，先获取高优先级）
- [ ] 智能体将获取限制在 100 个打开 + 50 个最近关闭的 issue
- [ ] 当 `gh` CLI 不可用但 MCP 已连接时，智能体回退到 GitHub MCP
- [ ] 智能体将 issue 聚类为主题，而非单个 bug 报告
- [ ] 智能体每个聚类读取 2-3 个样本正文以进行丰富
- [ ] 智能体输出包含 theme title、description、why_it_matters、issue_count、trend、representative issues、confidence
- [ ] 智能体在直接调度时具有独立使用价值（不仅作为 ce:ideate 子智能体）
- [ ] ce:ideate 从 `bugs`、`github issues` 等参数中检测 issue 跟踪器意图
- [ ] ce:ideate 在 `bug in auth` 等聚焦提示上**不**触发 issue 模式
- [ ] 触发时，ce:ideate 将 issue intelligence 智能体作为第三个并行 Phase 1 扫描调度
- [ ] 智能体失败时，ce:ideate 回退到默认构思并发出警告
- [ ] ce:ideate 从 issue 聚类中推导构思框架（混合：聚类 + 默认填充）
- [ ] ce:ideate 限制为 6 个框架，当聚类少于 4 个时用默认值填充
- [ ] 在 proof 仓库上运行 `/ce:ideate bugs` 会从 25+ 个 LIVE_DOC_UNAVAILABLE 变体中产生聚类主题，而不是 25 个单独的创意
- [ ] 幸存的创意是战略改进，而非单个 bug 修复
- [ ] plugin.json、marketplace.json、README.md 已用正确的数量更新

## 依赖与风险

- **`gh` CLI 依赖**：智能体需要安装并认证 `gh`。通过优雅回退到标准构思来缓解。
- **Issue 数量**：具有数千个 issue 的仓库可能产生嘈杂的聚类。通过获取上限（100 个打开 + 50 个关闭）和框架上限（最多 6 个）来缓解。
- **标签质量差异**：没有结构化标签的仓库依赖标题/正文聚类，可能产生较低置信度的主题。通过 confidence 字段和样本正文读取来缓解。
- **上下文窗口**：获取 150 个 issue + 读取 15-20 个正文可能在智能体上下文中消耗大量 token。通过仅元数据初始获取和仅样本正文读取来缓解。
- **优先级标签检测**：没有标准命名约定。通过扫描可用标签并匹配常见模式（P0/P1、priority:*、severity:*、urgent、critical）来缓解。当不存在优先级标签时，回退到基于最近程度的获取。

## 来源与参考

- **来源头脑风暴：** [docs/brainstorms/2026-03-16-issue-grounded-ideation-requirements.md](docs/brainstorms/2026-03-16-issue-grounded-ideation-requirements.md) —— 关键决策：模式优先构思、混合框架策略、灵活的参数检测、添加到 Phase 1、独立智能体
- **示例智能体：** `plugins/compound-engineering/agents/research/repo-research-analyst.md` —— 智能体结构模式
- **ce:ideate skill：** `plugins/compound-engineering/skills/ce-ideate/SKILL.md` —— 集成目标
- **机构学习：** `docs/solutions/skill-design/compound-refresh-skill-improvements.md` —— 影响聚类模式、平台无关的工具引用、证据优先交互
- **真实测试仓库：** `EveryInc/proof`（555 个 issue，25+ 个 LIVE_DOC_UNAVAILABLE 重复项，结构化标签）
