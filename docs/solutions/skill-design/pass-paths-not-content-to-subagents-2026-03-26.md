---
title: "向子智能体分派任务时传递路径，而非内容"
problem_type: best_practice
component: tooling
root_cause: inadequate_documentation
resolution_type: workflow_improvement
severity: medium
tags: [orchestration, subagent, token-efficiency, skill-design, multi-agent]
date: 2026-03-26
---

## 问题

当编排需要代码库参考材料（配置文件、标准文档等）的子智能体时，在子智能体提示词中传递完整文件内容会膨胀上下文，并让编排器执行昂贵的前期工作，而这些工作可能最终未被使用。

## 症状

- 编排器 skill 读取多个文件，将其内容拼接成一个块（例如包含完整 CLAUDE.md/AGENTS.md 内容的 `<standards>` 块），并注入到子智能体提示词中
- 无论子智能体的具体任务需要多少，它都会收到所有内容
- 在具有目录级配置文件的仓库中，编排器必须在调用单个子智能体之前发现并读取每个文件
- 子智能体提示词随参考文件数量线性增长，即使智能体只需要特定章节

## 无效的做法

让编排器读取所有相关文件内容并在一个内容块中传递。这是 ce:review 中 `project-standards-reviewer` 智能体的初始方法：第 3b 阶段将所有 CLAUDE.md/AGENTS.md 内容收集到一个 `<standards>` 块中，传递给子智能体提示词。

问题：
- 编排器执行了可能部分浪费的昂贵读取工作
- 子智能体提示词因可能未完全使用的内容而膨胀
- 随着目录级配置文件数量增长，扩展性很差
- 子智能体失去了决定什么是相关的自主权

## 解决方案

将发现（廉价）与读取（昂贵）分离。编排器通过 glob 或搜索发现文件路径，传递路径列表，子智能体只读取它需要的文件和章节。

**来自 Anthropic code-review 命令的模式：**

> "Use another Haiku agent to give you a list of file paths to (but not the contents of) any relevant CLAUDE.md files from the codebase: the root CLAUDE.md file (if one exists), as well as any CLAUDE.md files in the directories whose files the pull request modified"

审查智能体随后收到这些路径并自行读取文件。

**我们在 ce:review 中的应用方式：**

1. 第 3b 阶段：编排器在变更目录中 glob 查找 CLAUDE.md/AGENTS.md 路径，输出一个 `<standards-paths>` 块
2. 子智能体提示词：`project-standards-reviewer` 自行读取列出的文件，针对与变更文件类型相关的章节
3. 独立回退：如果没有 `<standards-paths>` 块，智能体独立发现路径

**通用模板：**

```
编排器：
1. 发现路径（glob/搜索）-> 输出 <reference-paths> 块
2. 将路径列表传递给子智能体

子智能体：
1. 如果存在 <reference-paths>，读取列出的文件
2. 如果不存在，独立发现路径（独立回退）
3. 只读取与具体任务相关的章节
```

## 为什么这有效

发现是廉价的；读取和处理文件内容是昂贵的。子智能体更接近任务（它知道自己在审查什么），更能判断哪些文件的哪些章节是相关的。这是应用于智能体编排的惰性求值：在确定需要内容之前，不要支付读取成本。

## 预防措施

在设计需要仓库参考材料的编排器 skill 时：

1. **默认传递路径。** 编排器发现路径，子智能体读取内容。
2. **包含独立回退。** 如果路径块缺失，子智能体自行发现路径。这支持编排调用和独立调用两种模式。
3. **内容传递仅在以下情况可接受：** 参考材料很小、静态，且每次调用都保证被完全消费（例如一个始终需要完整内容的 50 行以下 JSON schema）。
4. **重构信号：** 如果你发现编排器在调用子智能体前读取文件内容，将其视为路径传递模式的候选。

## 指令措辞比元规则更重要

经验测试表明，skill 如何措辞搜索指令对工具调用次数有巨大影响。对于同一任务（为变更路径查找祖先 CLAUDE.md/AGENTS.md 文件）：

| 指令措辞 | Claude Code 工具调用 | Codex shell 命令 |
|---|---|---|
| "for each changed file, walk its ancestor directories and check for X at each level" | 14 | 2 |
| "find all X in the repo, then filter to ancestors of changed files" | 2 | 2 |

"逐项遍历"措辞导致 Claude Code 在每个目录级别单独 glob。"批量查找再过滤"措辞总共只产生两次 glob。Codex 对两种措辞都具有弹性（无论哪种它都会写 Python 脚本来批处理）。

当不确定某种指令措辞是否高效时，在提交前进行经验测试。`claude -p` 和 `codex exec` 都支持揭示工具调用次数的 JSON 输出：

```bash
# Claude Code: stream-json + verbose 显示每次工具调用
claude -p "instruction here" --output-format stream-json --verbose 2>/dev/null > out.jsonl

# Codex: --json 显示 command_execution 事件
codex exec --json --full-auto "instruction here" > out.jsonl
```

这对于驱动搜索或文件发现的编排密集型 skill 是值得的——措辞上的微小变化可能在工具调用次数、延迟和 token 成本上产生巨大差异。不是每条指令都需要基准测试，但对于会在每次审查或每次计划中运行的 skill，成本会不断累积。

## 相关

- `docs/solutions/skill-design/compound-refresh-skill-improvements.md` —— 确立了"子智能体中不使用 shell 命令进行文件操作"；关于让子智能体使用适当工具而非代其编排读取的互补模式
- `docs/solutions/skill-design/script-first-skill-architecture.md` —— 互补模式：脚本预处理大数据集，编排器无需加载原始数据
- `docs/solutions/agent-friendly-cli-principles.md` —— 原则 #7（有界、高信号响应）强化了智能体为额外输出支付真实成本；路径是有界的，内容不是
