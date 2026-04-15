---
title: "fix: Setup skill fails silently on non-Claude LLMs due to AskUserQuestion dependency"
type: fix
status: active
date: 2026-03-01
---

## 增强摘要

**深入日期：** 2026-03-01
**使用的研究智能体：** best-practices-researcher、architecture-strategist、code-simplicity-reviewer、scope-explorer

### 关键改进
1. 将前言从 16 行简化为 4 行 —— 删除平台名称列表和示例块引用（YAGNI）
2. 扩展范围：`create-new-skill.md` 也包含 `AskUserQuestion`，需要相同的修复
3. 明确 `codex-agents.ts` 的更改仅帮助命令/智能体上下文 —— 无法触及 skill 执行（skill 不会经过转换器转换）
4. 将 CLAUDE.md skill 合规政策作为第三个交付项添加，以防止再次发生
5. 区分两种截然不同的故障模式：工具未找到错误 vs 静默自动配置

### 新发现的问题
- 只有 Pi 转换器会转换 `AskUserQuestion`（不完整）；所有其他转换器都逐字传递 skill 内容 —— `codex-agents.ts` 的修复与 skill 执行无关
- `add-workflow.md` 和 `audit-skill.md` 已明确禁止 `AskUserQuestion` —— 这一未记录的政策应正式化
- 散文式回退是概率性的（取决于大语言模型的遵从度）；转换器级别的转换才是正确的长期架构修复
- `brainstorming` skill 完全避免使用 `AskUserQuestion`，且跨平台工作正常 —— 这是黄金标准模式

---

# fix: 为非 Claude 大语言模型添加 Setup Skill 跨平台回退

## 概述

`setup` skill 在 5 个决策点使用 `AskUserQuestion`。在非 Claude 平台（Codex、Gemini、OpenCode、Copilot、Kiro 等）上，此工具不存在 —— 大语言模型读取 skill 正文但无法调用该工具，导致静默失败或未征得同意的自动配置。通过向 skill 正文添加最小回退说明、将同样的处理应用于 `create-new-skill.md`，并在 CLAUDE.md skill 检查清单中添加政策以防止再次发生，从而修复此问题。

## 问题陈述

**两种截然不同的故障模式：**

1. **工具未找到错误** —— 大语言模型尝试将 `AskUserQuestion` 作为函数调用；平台返回错误。设置中断。
2. **静默跳过** —— 大语言模型将 `AskUserQuestion` 读取为散文，忽略决策门，自动配置。用户从未被咨询。这更糟 —— 生成了一份用户从未批准的 `compound-engineering.local.md`。

`plugins/compound-engineering/skills/ce-setup/SKILL.md` 包含 5 个 `AskUserQuestion` 块：

| 行 | 决策点 |
|------|----------------|
| 13 | 检查现有配置：重新配置 / 查看 / 取消 |
| 44 | 技术栈检测：自动配置 / 自定义 |
| 67 | 技术栈覆盖（多选项） |
| 85 | 关注领域（multiSelect） |
| 104 | 审查深度：详尽 / 快速 / 全面 |

`plugins/compound-engineering/skills/create-agent-skills/workflows/create-new-skill.md` 的第 22 和 45 行也使用了 `AskUserQuestion`。

只有 Pi 转换器会转换引用（不完整）。所有其他转换器（Codex、Gemini、Copilot、Kiro、Droid、Windsurf）都逐字传递 skill 内容 —— **skill 不会被转换器转换**。

## 建议方案

三个交付项，分别针对不同层面：

### 1. 向 `setup/SKILL.md` 添加 4 行"交互方式"前言

在 `# Compound Engineering Setup` 标题之后立即插入：

```markdown
## 交互方式

如果 `AskUserQuestion` 可用，请在以下所有提示中使用它。

如果不可用，请将每个问题以编号列表形式呈现，并在进入下一步之前等待回复。对于 multiSelect 问题，接受逗号分隔的数字（例如 `1, 3`）。切勿跳过或自动配置。
```

**为什么是 4 行而不是 16 行：** 大语言模型知道编号列表是什么 —— 不需要示例块引用。分支条件是工具可用性，而非平台身份 —— 不需要平台名称列表（YAGNI：新平台会不断添加，列表容易过时）。在此处一次性说明"切勿跳过"规则；不要在 `codex-agents.ts` 中重复。

**为什么有效：** 当调用 `/ce-setup` 时，在所有平台上大语言模型都会读取 skill 正文。智能体无论工具是否可用都会遵循散文说明。这与 `brainstorming/SKILL.md` 使用的模式相同 —— 它完全避免使用 `AskUserQuestion`，而是使用内联编号列表 —— 这是黄金标准的跨平台方法。

### 2. 将同样的前言应用于 `create-new-skill.md`

`plugins/compound-engineering/skills/create-agent-skills/workflows/create-new-skill.md` 在第 22 和 45 行使用了 `AskUserQuestion`。在该文件顶部应用相同的前言。

### 3. 加强 `codex-agents.ts` 的 AskUserQuestion 映射

此更改**不会**修复 skill 执行（skill 绕过转换器管道）。它改进了 Codex 命令/智能体上下文的 AGENTS.md 指南。

替换（`src/utils/codex-agents.ts` 第 21 行）：
```
- AskUserQuestion/Question: ask the user in chat
```

为：
```
- AskUserQuestion/Question: present choices as a numbered list in chat and wait for a reply number. For multi-select (multiSelect: true), accept comma-separated numbers. Never skip or auto-configure — always wait for the user's response before proceeding.
```

### 4. 向 CLAUDE.md skill 合规检查清单添加 lint 规则

添加到 `plugins/compound-engineering/CLAUDE.md` 中的 "Skill Compliance Checklist"：

```
### AskUserQuestion 使用

- [ ] 如果 skill 使用了 `AskUserQuestion`，则必须包含一个"交互方式"前言，解释非 Claude 环境中的编号列表回退方式
- [ ] 对于打算跨平台运行的 skill，优先完全避免使用 `AskUserQuestion`（参见 brainstorming/SKILL.md 模式）
```

## 技术考量

- `setup/SKILL.md` 具有 `disable-model-invocation: true` —— 这仅控制会话启动时的上下文加载，而非调用时的 skill 正文执行
- 散文式回退是概率性的（取决于大语言模型遵从度），不是构建时保证。正确的长期架构修复是转换器级别的 skill 内容转换（在每个转换器中添加 `transformSkillContent()` 通道），但这超出了当前范围
- 包含 `AskUserQuestion` 的命令（`ce/brainstorm.md`、`ce/plan.md`、`test-browser.md` 等）存在相同的缺口，但超出范围 —— 明确记录为未来的任务

## 验收标准

- [ ] `setup/SKILL.md` 在开篇标题后有一个 4 行的"交互方式"前言
- [ ] `create-new-skill.md` 具有相同的前言
- [ ] skill 仍然主要使用 `AskUserQuestion` —— Claude Code 行为不变
- [ ] `codex-agents.ts` 的 AskUserQuestion 行已更新为结构化指南
- [ ] `plugins/compound-engineering/CLAUDE.md` 的 skill 检查清单包含 AskUserQuestion 政策
- [ ] 无回归：在 Claude Code 上，setup 的工作方式与之前完全相同

## 文件

- `plugins/compound-engineering/skills/ce-setup/SKILL.md` —— 在第 8 行后添加 4 行前言
- `plugins/compound-engineering/skills/create-agent-skills/workflows/create-new-skill.md` —— 在顶部添加相同前言
- `src/utils/codex-agents.ts` —— 加强 AskUserQuestion 映射（第 21 行）
- `plugins/compound-engineering/CLAUDE.md` —— 向 skill 合规检查清单添加 AskUserQuestion 政策

## 未来工作（超出范围）

- 所有目标的转换器级别 `transformSkillContent()` —— 构建时保证而非散文式回退
- 包含 `AskUserQuestion` 的命令（`ce/brainstorm.md`、`ce/plan.md`、`test-browser.md`）—— 相同故障模式，单独修复

## 来源与参考

- Issue: [#204](https://github.com/EveryInc/compound-engineering-plugin/issues/204)
- `plugins/compound-engineering/skills/ce-setup/SKILL.md`
- `plugins/compound-engineering/skills/create-agent-skills/workflows/create-new-skill.md:22,45`
- `src/utils/codex-agents.ts:21`
- `src/converters/claude-to-pi.ts:106` —— Pi 转换器（参考模式）
- `plugins/compound-engineering/skills/brainstorming/SKILL.md` —— 黄金标准跨平台 skill（无 AskUserQuestion）
- `plugins/compound-engineering/skills/create-agent-skills/workflows/add-workflow.md:12,37` —— 现有的 "DO NOT use AskUserQuestion" 政策
- `docs/solutions/adding-converter-target-providers.md`
