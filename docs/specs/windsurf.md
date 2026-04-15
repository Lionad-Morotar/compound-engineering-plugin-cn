# Windsurf 编辑器全局配置指南

> **目的**：以编程方式创建和管理 Windsurf 的全局 Skill、工作流和规则的技术参考。
>
> **来源**：官方 Windsurf 文档 [docs.windsurf.com](https://docs.windsurf.com) + 本地文件分析。
>
> **最后更新**：2026 年 2 月

---

## 目录

1. [概述](#概述)
2. [基础目录结构](#基础目录结构)
3. [Skills](#skills)
4. [工作流](#工作流)
5. [规则](#规则)
6. [记忆](#记忆)
7. [系统级配置（企业版）](#系统级配置企业版)
8. [程序化创建参考](#程序化创建参考)
9. [最佳实践](#最佳实践)

---

## 概述

Windsurf 提供三种主要自定义机制：

| 功能 | 目的 | 调用方式 |
|---------|---------|------------|
| **Skills** | 复杂多步骤任务，附带支持资源 | 自动（渐进式披露）或 `@skill-name` |
| **工作流** | 可复用的分步程序 | 斜杠命令 `/workflow-name` |
| **规则** | 行为准则和偏好 | 基于触发器（始终开启、glob、手动或由模型决定） |

这三种都支持**工作区级别**（项目专属）和**全局级别**（用户范围）两种作用域。

---

## 基础目录结构

### 全局配置根目录

| 操作系统 | 路径 |
|----|------|
| **Windows** | `C:\Users\{USERNAME}\.codeium\windsurf\` |
| **macOS** | `~/.codeium/windsurf/` |
| **Linux** | `~/.codeium/windsurf/` |

### 目录布局

```
~/.codeium/windsurf/
├── skills/                    # 全局 skills（目录）
│   └── {skill-name}/
│       └── SKILL.md
├── global_workflows/           # 全局工作流（平铺 .md 文件）
│   └── {workflow-name}.md
├── rules/                     # 全局规则（平铺 .md 文件）  
│   └── {rule-name}.md
├── memories/
│   ├── global_rules.md        # 始终开启的全局规则（纯文本）
│   └── *.pb                   # 自动生成的记忆（protobuf）
├── mcp_config.json            # MCP 服务器配置
└── user_settings.pb           # 用户设置（protobuf）
```

---

## Skills

Skills 将指令与支持资源打包在一起，用于复杂的多步骤任务。Cascade 使用**渐进式披露**在相关时自动调用 skill。

### 存储位置

| 作用域 | 位置 |
|-------|----------|
| **全局** | `~/.codeium/windsurf/skills/{skill-name}/SKILL.md` |
| **工作区** | `.windsurf/skills/{skill-name}/SKILL.md` |

### 目录结构

每个 skill 是一个**目录**（不是单个文件），包含：

```
{skill-name}/
├── SKILL.md              # 必需：主 skill 定义
├── references/           # 可选：参考文档
├── assets/               # 可选：图片、图表等
├── scripts/              # 可选：辅助脚本
└── {any-other-files}     # 可选：模板、配置等
```

### SKILL.md 格式

```markdown
---
name: skill-name
description: Brief description shown to model to help it decide when to invoke the skill
---

# Skill Title

Instructions for the skill go here in markdown format.

## Section 1
Step-by-step guidance...

## Section 2
Reference supporting files using relative paths:
- See [deployment-checklist.md](./deployment-checklist.md)
- Run script: [deploy.sh](./scripts/deploy.sh)
```

### 必需的 YAML Frontmatter 字段

| 字段 | 必需 | 说明 |
|-------|----------|-------------|
| `name` | **是** | 唯一标识符（仅小写字母、数字、连字符）。必须与目录名一致。 |
| `description` | **是** | 解释 skill 的作用和何时使用。对自动调用至关重要。 |

### 命名约定

- 使用 **lowercase-kebab-case**：`deploy-to-staging`、`code-review`、`setup-dev-environment`
- 名称必须与目录名完全一致

### 调用方式

1. **自动**：Cascade 在请求匹配 skill 描述时自动调用
2. **手动**：在 Cascade 输入中输入 `@skill-name`

### 示例：完整 Skill

```
~/.codeium/windsurf/skills/deploy-to-production/
├── SKILL.md
├── deployment-checklist.md
├── rollback-procedure.md
└── config-template.yaml
```

**SKILL.md：**
```markdown
---
name: deploy-to-production
description: Guides the deployment process to production with safety checks. Use when deploying to prod, releasing, or pushing to production environment.
---

## Pre-deployment Checklist
1. Run all tests
2. Check for uncommitted changes
3. Verify environment variables

## Deployment Steps
Follow these steps to deploy safely...

See [deployment-checklist.md](./deployment-checklist.md) for full checklist.
See [rollback-procedure.md](./rollback-procedure.md) if issues occur.
```

---

## 工作流

工作流定义通过斜杠命令调用的分步程序。它们引导 Cascade 完成重复性任务。

### 存储位置

| 作用域 | 位置 |
|-------|----------|
| **全局** | `~/.codeium/windsurf/global_workflows/{workflow-name}.md` |
| **工作区** | `.windsurf/workflows/{workflow-name}.md` |

### 文件格式

工作流是**单个 markdown 文件**（不是目录）：

```markdown
---
description: Short description of what the workflow does
---

# Workflow Title

> Arguments: [optional arguments description]

Step-by-step instructions in markdown.

1. First step
2. Second step
3. Third step
```

### 必需的 YAML Frontmatter 字段

| 字段 | 必需 | 说明 |
|-------|----------|-------------|
| `description` | **是** | 在 UI 中显示的简短标题/描述 |

### 调用方式

- 斜杠命令：`/workflow-name`
- 文件名即为命令（例如 `deploy.md` → `/deploy`）

### 约束

- **字符限制**：每个工作流文件最多 12,000 个字符
- 工作流可以调用其他工作流：包含类似 "Call `/other-workflow`" 的指令

### 示例：完整工作流

**文件**：`~/.codeium/windsurf/global_workflows/address-pr-comments.md`

```markdown
---
description: Address all PR review comments systematically
---

# Address PR Comments

> Arguments: [PR number]

1. Check out the PR branch: `gh pr checkout [id]`

2. Get comments on PR:
   ```bash
   gh api --paginate repos/[owner]/[repo]/pulls/[id]/comments | jq '.[] | {user: .user.login, body, path, line}'
   ```

3. For EACH comment:
   a. Print: "(index). From [user] on [file]:[lines] — [body]"
   b. Analyze the file and line range
   c. If unclear, ask for clarification
   d. Make the change before moving to next comment

4. Summarize what was done and which comments need attention
```

---

## 规则

规则提供持久的行为准则，影响 Cascade 的响应方式。

### 存储位置

| 作用域 | 位置 |
|-------|----------|
| **全局** | `~/.codeium/windsurf/rules/{rule-name}.md` |
| **工作区** | `.windsurf/rules/{rule-name}.md` |

### 文件格式

规则是**单个 markdown 文件**：

```markdown
---
description: When to use this rule
trigger: activation_mode
globs: ["*.py", "src/**/*.ts"]
---

Rule instructions in markdown format.

- Guideline 1
- Guideline 2
- Guideline 3
```

### YAML Frontmatter 字段

| 字段 | 必需 | 说明 |
|-------|----------|-------------|
| `description` | **是** | 描述何时使用该规则 |
| `trigger` | 可选 | 激活模式（见下文） |
| `globs` | 可选 | 用于 glob 触发器的文件模式 |

### 激活模式（trigger 字段）

| 模式 | 值 | 说明 |
|------|-------|-------------|
| **手动** | `manual` | 通过 Cascade 输入中的 `@mention` 激活 |
| **始终开启** | `always` | 应用于每次对话 |
| **模型决定** | `model_decision` | 模型根据描述决定 |
| **Glob** | `glob` | 处理匹配模式的文件时应用 |

### 约束

- **字符限制**：每个规则文件最多 12,000 个字符

### 示例：完整规则

**文件**：`~/.codeium/windsurf/rules/python-style.md`

```markdown
---
description: Python coding standards and style guidelines. Use when writing or reviewing Python code.
trigger: glob
globs: ["*.py", "**/*.py"]
---

# Python Coding Guidelines

- Use type hints for all function parameters and return values
- Follow PEP 8 style guide
- Use early returns when possible
- Always add docstrings to public functions and classes
- Prefer f-strings over .format() or % formatting
- Use pathlib instead of os.path for file operations
```

---

## 记忆

### 全局规则（始终开启）

**位置**：`~/.codeium/windsurf/memories/global_rules.md`

这是一个特殊文件，用于**始终应用**于所有对话的规则。与 `rules/` 目录中的规则不同，此文件：

- **不需要** YAML frontmatter
- 是纯文本/markdown
- 始终激活（无需触发器配置）

**格式：**
```markdown
Plain text rules that always apply to all conversations.

- Rule 1
- Rule 2
- Rule 3
```

### 自动生成的记忆

Cascade 会在对话过程中自动创建记忆，以 `.pb`（protobuf）文件的形式存储在 `~/.codeium/windsurf/memories/` 中。这些由 Windsurf 管理，不应手动编辑。

---

## 系统级配置（企业版）

企业组织可以部署系统级配置，全局应用且终端用户无法修改。

### 系统级路径

| 类型 | Windows | macOS | Linux/WSL |
|------|---------|-------|-----------|
| **规则** | `C:\ProgramData\Windsurf\rules\*.md` | `/Library/Application Support/Windsurf/rules/*.md` | `/etc/windsurf/rules/*.md` |
| **工作流** | `C:\ProgramData\Windsurf\workflows\*.md` | `/Library/Application Support/Windsurf/workflows/*.md` | `/etc/windsurf/workflows/*.md` |

### 优先级顺序

当同名项存在于多个级别时：

1. **系统**（最高优先级）- 组织范围，由 IT 部署
2. **工作区** - 项目专属，位于 `.windsurf/`
3. **全局** - 用户定义，位于 `~/.codeium/windsurf/`
4. **内置** - Windsurf 提供的默认项

---

## 程序化创建参考

### 快速参考表

| 类型 | 路径模式 | 格式 | 关键字段 |
|------|--------------|--------|------------|
| **Skill** | `skills/{name}/SKILL.md` | YAML frontmatter + markdown | `name`, `description` |
| **工作流** | `global_workflows/{name}.md`（全局）或 `workflows/{name}.md`（工作区） | YAML frontmatter + markdown | `description` |
| **规则** | `rules/{name}.md` | YAML frontmatter + markdown | `description`, `trigger`, `globs` |
| **全局规则** | `memories/global_rules.md` | 纯文本/markdown | 无 |

### 最小模板

#### Skill（SKILL.md）
```markdown
---
name: my-skill
description: What this skill does and when to use it
---

Instructions here.
```

#### 工作流
```markdown
---
description: What this workflow does
---

1. Step one
2. Step two
```

#### 规则
```markdown
---
description: When this rule applies
trigger: model_decision
---

- Guideline one
- Guideline two
```

### 验证清单

以编程方式创建项时：

- [ ] **Skills**：目录存在且内部有 `SKILL.md`
- [ ] **Skills**：`name` 字段与目录名完全一致
- [ ] **Skills**：名称仅使用小写字母、数字、连字符
- [ ] **工作流/规则**：文件扩展名为 `.md`
- [ ] **所有**：YAML frontmatter 使用 `---` 分隔符
- [ ] **所有**：`description` 字段存在且有意义
- [ ] **所有**：文件大小在 12,000 字符以内（工作流/规则）

---

## 最佳实践

### 编写有效的描述

`description` 字段对自动调用至关重要。要具体：

**好的示例：**
```yaml
description: Guides deployment to staging environment with pre-flight checks. Use when deploying to staging, testing releases, or preparing for production.
```

**差的示例：**
```yaml
description: Deployment stuff
```

### 格式指南

- 使用项目符号和编号列表（Cascade 更容易遵循）
- 使用 markdown 标题组织章节
- 保持规则简洁且具体
- 避免像 "write good code" 这样的通用规则（已内置）

### 用于分组的 XML 标签

XML 标签可以有效地将相关规则分组：

```markdown
<coding_guidelines>
- Use early returns when possible
- Always add documentation for new functions
- Prefer composition over inheritance
</coding_guidelines>

<testing_requirements>
- Write unit tests for all public methods
- Maintain 80% code coverage
</testing_requirements>
```

### Skills vs 规则 vs 工作流

| 使用场景 | 推荐 |
|----------|-------------|
| 附带支持文件的多步骤程序 | **Skill** |
| 可重复的 CLI/自动化序列 | **工作流** |
| 编码风格偏好 | **规则** |
| 项目约定 | **规则** |
| 部署程序 | **Skill** 或 **工作流** |
| 代码审查清单 | **Skill** |

---

## 其他资源

- **官方文档**：[docs.windsurf.com](https://docs.windsurf.com)
- **Skills 规范**：[agentskills.io](https://agentskills.io/home)
- **规则模板**：[windsurf.com/editor/directory](https://windsurf.com/editor/directory)
