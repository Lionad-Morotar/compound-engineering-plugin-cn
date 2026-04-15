---
name: document-review
description: 使用并行 persona 智能体检视需求或计划文档中的角色特定问题。当存在需求文档或计划文档且用户希望改进它时使用。
argument-hint: "[mode:headless] [path/to/document.md]"
---

# 文档审查

通过多 persona 分析审查需求或计划文档。并行分派专门的 reviewer 智能体，自动修复质量问题，并为用户决策呈现战略性问题。

## 阶段 0：检测模式

检查 skill 参数中是否包含 `mode:headless`。参数可能包含文档路径、`mode:headless` 或两者。以 `mode:` 开头的 token 是标志，不是文件路径——将它们从参数中剥离，并将剩余的 token（如果有）作为阶段 1 的文档路径。

如果存在 `mode:headless`，则为工作流的其余部分设置 **headless 模式**。

**Headless 模式**改变的是交互模型，而非分类边界。Document-review 仍然对"什么是明确正确 fix"与"什么需要用户判断"应用相同的判断。唯一的区别是非 auto finding 的交付方式：
- `auto` fixes 静默应用（与交互模式相同）
- `present` findings 作为结构化文本返回给调用方处理——没有 AskUserQuestion 提示，没有交互式批准
- 阶段 5 立即返回 "Review complete"（没有 refine/complete 问题）

调用方接收带有原始分类的 findings 并决定如何处理它们。

调用方通过在 skill 参数中包含 `mode:headless` 来调用 headless 模式，例如：
```
Skill("compound-engineering:document-review", "mode:headless docs/plans/my-plan.md")
```


如果未提供 `mode:headless`，skill 以其默认交互模式运行，行为不变。

## 阶段 1：获取并分析文档

**如果提供了文档路径：** 读取它，然后继续。

**如果未指定文档（交互模式）：** 询问要审查哪个文档，或使用文件搜索/glob 工具（例如 Claude Code 中的 Glob）在 `docs/brainstorms/` 或 `docs/plans/` 中查找最新的文档。

**如果未指定文档（headless 模式）：** 输出 "Review failed: headless mode requires a document path. Re-invoke with: Skill(\"compound-engineering:document-review\", \"mode:headless <path>\")"，不要分派智能体。

### 分类文档类型

读取后，对文档进行分类：
- **requirements** —— 来自 `docs/brainstorms/`，关注构建什么以及为什么
- **plan** —— 来自 `docs/plans/`，关注如何构建及实现细节

### 选择条件性 Personas

分析文档内容以确定激活哪些条件性 personas。检查以下信号：

**product-lens** —— 当文档就"构建什么以及为什么"提出了可质疑的主张，或所提议的工作超出了即时问题之外具有战略分量时激活。系统的用户可能是终端用户、开发者、运维人员、维护者或任何其他受众——标准是领域无关的。检查以下任一条件：

*条件 1 —— 前提主张：* 文档就构建什么或为什么采取了某种立场，而有见识的利益相关者可以合理地质疑——不仅仅是描述任务或重述已知需求：
- 问题框架中，所述需求并非不言自明或存在争议，无法从现有上下文中自然得出
- 解决方案选择中存在合理的替代方案（隐含或明确）
- 明确权衡构建什么与推迟什么的优先级决策
- 目标陈述预测了具体的用户结果，而不仅仅是重述约束或描述可交付成果

*条件 2 —— 战略分量：* 即使前提是合理的，所提议的工作仍可能影响系统轨迹、用户感知或竞争定位：
- 影响系统被感知方式或它因何而知名的变更
- 影响采用、上手或认知负荷的复杂化或简化赌注
- 开启或关闭未来方向的工作（路径依赖、架构承诺）
- 机会成本影响——构建这个意味着不构建其他东西

**design-lens** —— 当文档包含以下内容时激活：
- UI/UX 引用、前端组件或视觉设计语言
- 用户流程、线框图、屏幕/页面/视图提及
- 交互描述（表单、按钮、导航、模态框）
- 响应式行为或可访问性引用

**security-lens** —— 当文档包含以下内容时激活：
- 认证/授权提及、登录流程、会话管理
- 暴露给外部客户端的 API 端点
- 数据处理、PII、支付、token、凭证、加密
- 具有信任边界影响的第三方集成

**scope-guardian** —— 当文档包含以下内容时激活：
- 多个优先级层级（P0/P1/P2，must-have/should-have/nice-to-have）
- 大量需求（>8 个不同的需求或实现单元）
- 延伸目标、nice-to-haves 或"future work"章节
- 与 stated goals 不一致的范围边界语言
- 与需求没有明确关联的目标

**adversarial** —— 当文档包含以下内容时激活：
- 超过 5 个不同的需求或实现单元
- 带有 stated rationale 的明确架构或范围决策
- 高风险领域（认证、支付、数据迁移、外部集成）
- 新抽象、框架或重要架构模式的提案

## 阶段 2：宣布并分派 Personas

### 宣布审查团队

告诉用户将使用哪些 personas 进行审查以及原因。对于条件性 personas，包含激活理由：

```
Reviewing with:
- coherence-reviewer (always-on)
- feasibility-reviewer (always-on)
- scope-guardian-reviewer -- plan has 12 requirements across 3 priority levels
- security-lens-reviewer -- plan adds API endpoints with auth flow
```

### 构建智能体列表

始终包含：
- `compound-engineering:document-review:coherence-reviewer`
- `compound-engineering:document-review:feasibility-reviewer`

添加激活的条件性 personas：
- `compound-engineering:document-review:product-lens-reviewer`
- `compound-engineering:document-review:design-lens-reviewer`
- `compound-engineering:document-review:security-lens-reviewer`
- `compound-engineering:document-review:scope-guardian-reviewer`
- `compound-engineering:document-review:adversarial-document-reviewer`

### 分派

使用平台的 task/agent 工具（例如 Claude Code 中的 Agent 工具、Codex 中的 spawn）**并行**分派所有智能体。省略 `mode` 参数以使用用户配置的权限设置。每个智能体接收根据下方包含的子智能体模板构建的提示词，并填充以下变量：

| Variable | Value |
|----------|-------|
| `{persona_file}` | 智能体 markdown 文件的完整内容 |
| `{schema}` | 下方包含的 findings schema 内容 |
| `{document_type}` | 阶段 1 分类中的 "requirements" 或 "plan" |
| `{document_path}` | 文档路径 |
| `{document_content}` | 文档的完整文本 |

向每个智能体传递**完整文档**——不要拆分成章节。

**错误处理：** 如果某个智能体失败或超时，继续使用已完成智能体的 findings。在 Coverage 部分记录失败的智能体。不要让单个智能体失败阻塞整个审查。

**分派限制：** 即使在最大数量（7 个智能体）时，也使用并行分派。这些是阅读单篇文档的有界范围文档 reviewer——并行是安全且快速的。

## 阶段 3-5：综合、展示与下一步行动

所有分派的智能体返回后，读取 `references/synthesis-and-presentation.md` 以了解综合管道（验证、门槛、去重、提升、解决矛盾、按 autofix class 路由）、auto-fix 应用、finding 展示和下一步操作菜单。在智能体分派完成之前不要加载此文件。

---

## 包含的参考资料

### 子智能体模板

@./references/subagent-template.md

### Findings Schema

@./references/findings-schema.json
