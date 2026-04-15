---
title: 项目指令文件中已记录解决方案的可发现性检查
date: 2026-03-30
category: skill-design
module: compound-engineering
problem_type: best_practice
component: tooling
severity: medium
applies_when:
  - 为知识累积型 skill 添加写入后验证步骤
  - 确保新会话中的智能体能够发现已记录的知识
  - 设计可能修改项目指令文件的 skill
  - 接入一个会读取自身指令文件的新智能体平台
tags:
  - discoverability
  - ce-compound
  - ce-compound-refresh
  - instruction-files
  - skill-design
  - knowledge-compounding
---

# 项目指令文件中已记录解决方案的可发现性检查

## 背景

知识库——存放解决方案、模式与经验的结构化目录——只有在智能体能够找到它们时才会不断累积价值。一个项目可能在 `docs/solutions/` 下积累了数十份分类良好、带有 YAML frontmatter、分类目录和可搜索字段的文档，但新会话中的智能体、使用不同工具的协作者，或未使用原始插件的人，永远不会想到要去那里查找。

根本原因：项目指令文件（`AGENTS.md`、`CLAUDE.md`、`.cursorrules` 等）是通用的发现入口。每个智能体平台在会话开始时都会读取它们。如果指令文件没有提到知识库，智能体就没有理由去搜索它——即便偶然发现，也不知道该期望什么样的结构。

随着知识库的增长，这一缺口的代价越来越高。每一份未被发现的解决方案都意味着智能体重新推导已知结论、浪费 token 进行探索，或因为从未找到先前的决策而得出矛盾的方法。

## 指导原则

在写入或更新知识库条目后，验证项目的根指令文件是否为智能体提供了足够的信息来发现和使用该知识库。检查分为三个部分：

**1. 确定实质性的指令文件。**

项目通常有多个指令文件，其中一个是转接到另一个的 shim（例如，`CLAUDE.md` 只包含 `@AGENTS.md`）。目标是包含实际内容的文件，而不是 shim。

**2. 语义化评估可发现性——而非字符串存在性。**

智能体阅读指令文件后应能回答三个问题：
- 该项目是否存在可搜索的知识库？
- 它的结构是什么（位置、分类、元数据格式）？
- 我应该在什么时候搜索它？

这是语义检查，不是对路径字符串的 grep。某个文件可能在目录树中提到了 `docs/solutions/`，但没有传达它是可搜索的或何时使用它。反之，某个文件可能描述了知识库，即使没有使用确切的目录路径。

**3. 起草最小且有效的补充内容。**

如果可发现性缺失，补充内容应尽可能简洁，并在风格上保持一致：

- 优先扩展现有章节（目录列表、架构描述），而非新增一个带标题的章节
- 与文件现有的密度和语气保持一致——简洁的文件应配简洁的补充
- 使用信息性语气，而非命令式——描述存在什么、何时相关，而不是发号施令

**4. 征得用户同意。**

永远不要在没有询问的情况下编辑指令文件。在交互模式下，使用平台的问题工具展示拟议的更改并请求批准。在自动或自动修复模式下，仅提出建议而不应用。

## 为什么这很重要

没有可发现性，知识库对于写入它的会话之外就没有任何价值。知识累积的全部前提是未来会话能够建立在过去的会话之上。如果未来的会话找不到知识库，每次会话都要从头开始。

代价与知识库的规模成正比：一个拥有 50 份已记录解决方案但智能体从不搜索的项目，比只有 3 份的项目浪费更多精力。这种浪费是静默的——没有错误，没有警告，只有冗余的工作和偶尔矛盾的决策。

保持补充内容的最小化和信息性可以避免一个次要问题：命令式指令如"在实施前始终搜索知识库"会导致智能体在活跃工作流已经包含专用搜索步骤时执行冗余读取。指令文件应使知识库可被发现，而不是强制规定围绕它的特定工作流。

语义化方法（评估智能体是否会发现知识库）而非语法匹配（grep 路径）可以避免两种错误：假阳性（路径出现在树中但没有传达可搜索性）和假阴性（描述使用了不同的措辞但充分传达了知识库的用途）。

## 何时应用

- **首次创建知识库时** —— 最关键的时刻，因为之前没有任何会话有理由提到它
- **在现有知识库中写入或刷新一条学习记录后** —— 检查成本低廉，可捕获被重构或重新生成时遗漏了可发现性说明的指令文件
- **接入新的智能体平台时** —— 如果项目在现有 `AGENTS.md` 旁新增了 `.cursorrules`，新文件也需要同样的可发现性支持
- **当指令文件被大幅重写时** —— 重新组织可能会删除之前存在的提及

以下情况无需检查：
- 当前会话刚刚验证过指令文件
- 知识库属于注入了自身发现机制的插件（该插件的智能体已经知道去哪里查找）

## 示例

**现有目录列表——添加一行：**

Before:
```
src/              Application source code
tests/            Test suite and fixtures
docs/             Project documentation
scripts/          Build and deploy scripts
```

After:
```
src/              Application source code
tests/            Test suite and fixtures
docs/             Project documentation
docs/solutions/   Categorized solutions with YAML frontmatter; relevant when implementing or debugging in areas with prior decisions
scripts/          Build and deploy scripts
```

一行内容，匹配现有风格，传达了三个要点：知识库存在、它有结构、何时使用它。

---

**没有自然的插入点——小型标题章节：**

Before:
```markdown
# Project Instructions

Use TypeScript strict mode. Run `npm test` before committing.
Prefer composition over inheritance.
```

After:
```markdown
# Project Instructions

Use TypeScript strict mode. Run `npm test` before committing.
Prefer composition over inheritance.

## Knowledge Store

`docs/solutions/` contains categorized solution documents with YAML frontmatter
(category, severity, tags). Searching this directory is useful when implementing
features or debugging issues in areas where prior decisions have been recorded.
```

---

**Shim 文件——跳过：**

```markdown
@AGENTS.md
```

该文件完全委托给 `AGENTS.md`。可发现性说明应放在 `AGENTS.md` 中，而不是这里。在 shim 文件中添加内容会违背其目的。

## 相关

- [#111](https://github.com/EveryInc/compound-engineering-plugin/issues/111) —— 增强：为 `docs/solutions/` 模式添加项目脚手架 + 智能体反馈循环。可发现性检查是该 issue 中"中期"建议的轻量级部分解决方案，即让 ce:compound 检查脚手架。
- [#171](https://github.com/EveryInc/compound-engineering-plugin/issues/171) —— 闭环自改进系统。可发现性检查通过确保智能体能够找到 `docs/solutions/` 内容，帮助闭合部分循环。
- `docs/solutions/skill-design/compound-refresh-skill-improvements.md` —— 记录了 ce:compound-refresh skill 的重新设计。可发现性检查为该 skill 的工作流增加了一个新步骤。
