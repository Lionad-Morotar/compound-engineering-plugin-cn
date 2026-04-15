---
name: ce-slack-research
description: "在 Slack 中搜索被解读过的组织上下文 — 决策、约束条件和影响当前任务的讨论脉络。产出一份包含跨领域分析和研究价值评估的研究摘要，而非原始消息列表。在规划、头脑风暴或任何组织知识重要的任务中搜索 Slack 上下文时使用。触发短语：'search slack for'、'what did we discuss about'、'slack context for'、'organizational context about'、'what does the team think about'、'any slack discussions on'。与 slack:find-discussions 不同，后者返回单个消息结果而不进行综合。"
---

# /ce-slack-research

在 Slack 中搜索组织上下文，并收到一份经过解读的研究摘要。

## 用法

```
/ce-slack-research [topic or question]
/ce-slack-research
```

## 示例

```
/ce-slack-research free trial
/ce-slack-research What did we say about free trial recently?
/ce-slack-research free trial in #proj-reverse-trial
/ce-slack-research onboarding flow after:2026-03-01
```

输入可以是关键词、自然语言问题，或包含 Slack 搜索修饰符（如频道提示 `in:#channel` 和日期过滤 `after:YYYY-MM-DD`）。智能体从任何形式的输入中提取主题并构建搜索。

## 执行

如果未提供参数，询问要研究什么主题。使用平台的阻塞式提问工具（Claude Code 中的 `AskUserQuestion`、Codex 中的 `request_user_input`、Gemini 中的 `ask_user`）。如果没有提问工具可用，以纯文本形式提问并等待回复。

分派 `compound-engineering:research:slack-researcher`，将用户的主题作为任务提示词。省略 `mode` 参数，以使用用户配置的权限设置。

智能体从这里接管一切 — Slack MCP 发现、搜索执行、线程阅读和综合。它返回的摘要包含：

- **Workspace identifier**，以便用户验证搜索的是正确的 Slack 实例
- **研究价值评估**（high / moderate / low / none）及理由
- **按主题组织的发现**，包含来源频道和日期
- **跨领域分析**，揭示发现之间的模式

如果智能体报告 Slack 不可用（MCP 未连接或授权已过期），将消息转达给用户。不要尝试替代研究方法。
