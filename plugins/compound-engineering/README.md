# Compounding Engineering Plugin

由 AI 驱动的开发工具，越用越聪明。让每一单位的工程工作都比上一次更轻松。

## 快速开始

安装后，在任何项目中运行 `/ce-setup`。它会诊断你的环境、安装缺失的工具，并在一个交互式流程中引导项目配置。

## 组件

| 组件 | 数量 |
|-----------|-------|
| 智能体 | 50+ |
| skill | 42+ |

## Skills

### 核心工作流

工程工作的主要入口点，以斜杠命令形式调用：

| Skill | 描述 |
|-------|-------------|
| `/ce:ideate` | 通过发散性创意和对抗性筛选，发现高影响力的项目改进点 |
| `/ce:brainstorm` | 在制定计划前探索需求和方法 |
| `/ce:plan` | 为任何多步骤任务创建结构化计划 —— 软件功能、研究工作流、活动、学习计划 —— 并自动进行置信度检查 |
| `/ce:review` | 结构化代码审查，采用分层角色智能体、置信度门槛和去重流水线 |
| `/ce:work` | 系统地执行工作项 |
| `/ce-debug` | 系统地找到根本原因并修复 bug —— 追踪因果链，形成可测试的假设，并实施测试优先的修复 |
| `/ce:compound` | 记录已解决的问题，以复利方式积累团队知识 |
| `/ce:compound-refresh` | 刷新陈旧或偏离的学习记录，并决定保留、更新、替换或归档它们 |
| `/ce-optimize` | 运行迭代优化循环，包含并行实验、测量门槛和基于大语言模型评判的质量评分 |

关于 `/ce-optimize`，请参阅 [`skills/ce-optimize/README.md`](./skills/ce-optimize/README.md) 了解使用指南、示例规格说明以及 schema 和工作流文档的链接。

### 研究与上下文

| Skill | 描述 |
|-------|-------------|
| `/ce-sessions` | 跨 Claude Code、Codex 和 Cursor 询问会话历史相关问题 |
| `/ce-slack-research` | 搜索 Slack 以获取可解读的组织上下文 —— 决策、约束和讨论脉络 |

### Git 工作流

| Skill | 描述 |
|-------|-------------|
| `ce-pr-description` | 根据当前分支或指定的 PR 撰写或重新生成以价值优先的 PR 标题和正文；可直接使用或由其他 skill 调用 |
| `git-clean-gone-branches` | 清理远程跟踪分支已不存在的本地分支 |
| `git-commit` | 创建一条能够传达价值的 git 提交信息 |
| `git-commit-push-pr` | 提交、推送并打开 PR，附带自适应描述；也可更新现有 PR 描述（将标题/正文生成委托给 `ce-pr-description`） |
| `git-worktree` | 管理 Git worktree 以进行并行开发 |

### 工作流工具

| Skill | 描述 |
|-------|-------------|
| `/changelog` | 为最近的合并创建引人入胜的变更日志 |
| `/ce-demo-reel` | 为 PR 捕获视觉演示集锦（GIF 演示、终端录屏、截图），支持基于项目类型的层级选择 |
| `/report-bug-ce` | 报告 compound-engineering 插件中的 bug |
| `/resolve-pr-feedback` | 并行解决 PR 审查反馈 |
| `/sync` | 跨机器同步 Claude Code 配置 |
| `/test-browser` | 对 PR 影响的页面运行浏览器测试 |
| `/test-xcode` | 使用 XcodeBuildMCP 在模拟器上构建和测试 iOS 应用 |
| `/onboarding` | 生成 `ONBOARDING.md`，帮助新贡献者理解代码库 |
| `/ce-setup` | 诊断环境、安装缺失工具并引导项目配置 |
| `/ce-update` | 检查 compound-engineering 插件版本并修复过期缓存（仅 Claude Code） |
| `/todo-resolve` | 并行解决待办事项 |
| `/todo-triage` | 对未处理的待办事项进行分类和优先级排序 |

### 开发框架

| Skill | 描述 |
|-------|-------------|
| `agent-native-architecture` | 使用面向提示词的原生架构构建 AI 智能体 |
| `andrew-kane-gem-writer` | 遵循 Andrew Kane 的模式编写 Ruby gem |
| `dhh-rails-style` | 以 DHH 的 37signals 风格编写 Ruby/Rails 代码 |
| `dspy-ruby` | 使用 DSPy.rb 构建类型安全的大语言模型应用 |
| `frontend-design` | 创建生产级前端界面 |

### 审查与质量

| Skill | 描述 |
|-------|-------------|
| `claude-permissions-optimizer` | 根据会话历史优化 Claude Code 权限 |
| `document-review` | 使用并行角色智能体审查文档，获取角色特定的反馈 |

### 内容与协作

| Skill | 描述 |
|-------|-------------|
| `every-style-editor` | 按照 Every 的风格指南审查文案 |
| `proof` | 通过 Proof 协作编辑器创建、编辑和分享文档 |
| `todo-create` | 基于文件的待办事项跟踪系统 |

### 自动化与工具

| Skill | 描述 |
|-------|-------------|
| `gemini-imagegen` | 使用 Google 的 Gemini API 生成和编辑图像 |

### 测试版 / 实验性

| Skill | 描述 |
|-------|-------------|
| `/lfg` | 完全自主的工程工作流 |

## 智能体

智能体是由 skill 调用的专业化子智能体 —— 通常你不会直接调用它们。

### 审查

| 智能体 | 描述 |
|-------|-------------|
| `agent-native-reviewer` | 验证功能是否为智能体原生（行动 + 上下文对等） |
| `api-contract-reviewer` | 检测破坏性的 API 契约变更 |
| `cli-agent-readiness-reviewer` | 根据 7 项核心原则评估 CLI 的智能体友好性 |
| `cli-readiness-reviewer` | 用于 ce:review 的 CLI 智能体就绪角色（条件性、结构化 JSON） |
| `architecture-strategist` | 分析架构决策和合规性 |
| `code-simplicity-reviewer` | 最后把关，确保简洁和极简 |
| `correctness-reviewer` | 逻辑错误、边界情况、状态 bug |
| `data-integrity-guardian` | 数据库迁移和数据完整性 |
| `data-migration-expert` | 验证 ID 映射与生产环境一致，检查是否存在互换值 |
| `data-migrations-reviewer` | 结合置信度校准评估迁移安全性 |
| `deployment-verification-agent` | 为高风险数据变更创建 Go/No-Go 部署检查清单 |
| `dhh-rails-reviewer` | 从 DHH 的视角进行 Rails 审查 |
| `julik-frontend-races-reviewer` | 审查 JavaScript/Stimulus 代码中的竞态条件 |
| `kieran-rails-reviewer` | 遵循严格规范的 Rails 代码审查 |
| `kieran-python-reviewer` | 遵循严格规范的 Python 代码审查 |
| `kieran-typescript-reviewer` | 遵循严格规范的 TypeScript 代码审查 |
| `maintainability-reviewer` | 耦合度、复杂度、命名、死代码 |
| `pattern-recognition-specialist` | 分析代码中的模式和反模式 |
| `performance-oracle` | 性能分析和优化 |
| `performance-reviewer` | 结合置信度校准的运行时性能审查 |
| `reliability-reviewer` | 生产可靠性和故障模式 |
| `schema-drift-detector` | 检测 PR 中无关的 schema.rb 变更 |
| `security-reviewer` | 结合置信度校准的可利用漏洞审查 |
| `security-sentinel` | 安全审计和漏洞评估 |
| `testing-reviewer` | 测试覆盖缺口、弱断言 |
| `project-standards-reviewer` | CLAUDE.md 和 AGENTS.md 合规性检查 |
| `adversarial-reviewer` | 构建失败场景，以跨组件边界破坏实现 |

### 文档审查

| 智能体 | 描述 |
|-------|-------------|
| `coherence-reviewer` | 审查文档的内部一致性、矛盾和术语漂移 |
| `design-lens-reviewer` | 审查计划中缺失的设计决策、交互状态和 AI 粗制滥造风险 |
| `feasibility-reviewer` | 评估提出的技术方案是否能在现实中落地 |
| `product-lens-reviewer` | 质疑问题定义、评估范围决策、揭示目标不一致 |
| `scope-guardian-reviewer` | 质疑不合理的复杂度、范围蔓延和过早抽象 |
| `security-lens-reviewer` | 在计划层面评估安全缺口（认证、数据、API） |
| `adversarial-document-reviewer` | 质疑前提、揭示未言明的假设，并对决策进行压力测试 |

### 研究

| 智能体 | 描述 |
|-------|-------------|
| `best-practices-researcher` | 收集外部最佳实践和示例 |
| `framework-docs-researcher` | 研究框架文档和最佳实践 |
| `git-history-analyzer` | 分析 git 历史和代码演进 |
| `issue-intelligence-analyst` | 分析 GitHub issue 以发现重复主题和痛点模式 |
| `learnings-researcher` | 在机构学习记录中搜索相关的过往解决方案 |
| `repo-research-analyst` | 研究仓库结构和约定 |
| `session-historian` | 在之前的 Claude Code、Codex 和 Cursor 会话中搜索相关的调查上下文 |
| `slack-researcher` | 搜索 Slack 以获取与当前任务相关的组织上下文 |

### 设计

| 智能体 | 描述 |
|-------|-------------|
| `design-implementation-reviewer` | 验证 UI 实现是否与 Figma 设计一致 |
| `design-iterator` | 通过系统化设计迭代逐步优化 UI |
| `figma-design-sync` | 将 Web 实现与 Figma 设计同步 |

### 工作流

| 智能体 | 描述 |
|-------|-------------|
| `pr-comment-resolver` | 处理 PR 评论并实施修复 |
| `spec-flow-analyzer` | 分析用户流程并识别规格说明中的缺口 |

### 文档

| 智能体 | 描述 |
|-------|-------------|
| `ankane-readme-writer` | 按照 Ankane 风格模板为 Ruby gem 创建 README |

## 安装

```bash
claude /plugin install compound-engineering
```

然后运行 `/ce-setup` 检查你的环境并安装推荐工具。

## 版本历史

请参阅仓库根目录的 [CHANGELOG.md](../../CHANGELOG.md) 了解官方发布历史。

## 许可证

MIT
