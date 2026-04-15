---
title: "feat: Add ce:ideate open-ended ideation skill"
type: feat
status: completed
date: 2026-03-15
origin: docs/brainstorms/2026-03-15-ce-ideate-skill-requirements.md
deepened: 2026-03-16
---

# feat: 添加 ce:ideate 开放式构思 skill

## 概述

为 compound-engineering 插件添加一个新的 `ce:ideate` skill，为任何项目执行开放式、先发散再收敛的创意生成。该 skill 深入扫描代码库，生成约 30 个创意，自我批判并筛选它们，然后将前 5-7 个作为带结构化分析的排名列表呈现。它利用智能体智能来提升候选池质量而不取代核心提示词机制，在幸存者被审查后将持久产物写入 `docs/ideation/`，并将选中的创意移交给 `ce:brainstorm`。

## 问题框架

ce:* 工作流管道在最开始存在一个缺口。`ce:brainstorm` 要求用户自带创意 —— 它 refining 但不 generating。希望 AI 主动提出改进建议的用户必须诉诸临时提示词，这缺乏代码库 grounding、结构化输出、持久产物和管道集成。（参见来源：docs/brainstorms/2026-03-15-ce-ideate-skill-requirements.md）

## 需求追溯

- R1. `plugins/compound-engineering/skills/ce-ideate/` 中的独立 skill
- R2. 可选的自由格式参数作为聚焦提示（概念、路径、约束或为空）
- R3. 生成创意前通过研究智能体进行深度代码库扫描
- R4. 保留经过验证的提示词机制：先生成大量创意，然后残酷筛选，再详细阐述幸存者
- R5. 带有明确拒绝理由的自我批判
- R6. 呈现前 5-7 个并附带结构化分析（描述、理由、缺点、置信度 0-100%、复杂度）
- R7. 拒绝摘要（每个被拒绝的创意一行）
- R8. `docs/ideation/YYYY-MM-DD-<topic>-ideation.md` 中的持久产物
- R9. 数量可通过参数覆盖
- R10. 交接：构思一个创意、refining、分享到 Proof 或结束会话
- R11. 始终将选中的创意路由到 ce:brainstorm 进行后续跟进
- R12. 会话结束时提供提交选项
- R13. 从现有的构思文档恢复（30 天内的近期窗口）
- R14. 在写入持久产物前呈现幸存者
- R15. 在交接/分享/结束前写入产物
- R16. 在 refining 时保留 refined 状态并就地更新文档
- R17. 将智能体智能用作核心机制的辅助，而非替代
- R18. 使用研究智能体进行 grounding；构思/批判子智能体是提示词定义的角色
- R19. 将 grounding 摘要、聚焦提示和数量目标传递给构思子智能体
- R20. 聚焦提示影响生成和筛选
- R21. 使用来自构思子智能体的标准化结构化输出
- R22. 编排器拥有最终评分、排名和幸存者决策
- R23. 使用广泛的提示词框架方法来鼓励创意扩散，而不对构思过度约束
- R24. 使用最小有用的子智能体集合，而不是硬编码的固定数量
- R25. 在 brainstorm 后将创意标记为"已探索"

## 范围边界

- v1 中不进行外部研究（竞争分析、类似项目）（参见来源）
- 无可配置深度模式 —— 固定数量，可通过参数覆盖（参见来源）
- 不修改 ce:brainstorm —— 仅通过 skill 描述发现（参见来源）
- 无已弃用的 `workflows:ideate` 别名 —— `workflows:*` 前缀已弃用
- 无 `references/` 拆分 —— 估计 skill 长度约 300 行，远低于 500 行阈值

## 背景与研究

### 相关代码和模式

- `plugins/compound-engineering/skills/ce-brainstorm/SKILL.md` —— 最近的同级 skill。镜像：恢复行为（Phase 0.1）、产物前置元数据（date + topic）、通过平台问题工具进行交接选项、文档审查集成、Proof 分享
- `plugins/compound-engineering/skills/ce-plan/SKILL.md` —— 智能体调度模式：`Task compound-engineering:research:repo-research-analyst(context)` 并行运行。Phase 0.2 上游文档检测
- `plugins/compound-engineering/skills/ce-work/SKILL.md` —— 会话完成：增量提交模式、暂存特定文件、常规提交格式
- `plugins/compound-engineering/skills/ce-compound/SKILL.md` —— 并行研究组装：子智能体仅返回文本，编排器写入单个文件
- `plugins/compound-engineering/skills/document-review/SKILL.md` —— 实用调用："加载 `document-review` skill 并将其应用于..." 返回 "Review complete" 信号
- `plugins/compound-engineering/skills/deepen-plan/SKILL.md` —— 广泛的并行智能体调度模式
- PR #277（`fix: codex workflow conversion for compound-engineering`）—— 为 canonical `ce:*` 工作流建立了 Codex 模型：canonical 入口点的提示词包装器、转换后的工作流内交接、以及省略已弃用的 `workflows:*` 别名

### 机构学习

- `docs/solutions/plugin-versioning-requirements.md` —— 不要在功能 PR 中升级版本或撰写变更日志条目。但要更新 README 数量和 plugin.json 描述。
- `docs/solutions/codex-skill-prompt-entrypoints.md`（来自 PR #277）—— 对于 Codex 中的 compound-engineering 工作流，提示词是面向用户的 canonical 入口点，复制的 skill 是其下的可重用实现单元

## 关键技术决策

- **代码库扫描的智能体调度**：并行使用 `repo-research-analyst` + `learnings-researcher`（与 ce:plan Phase 1.1 匹配）。默认跳过 `git-history-analyzer` —— 对构思的边际价值不足以抵消成本。聚焦提示（R2）作为上下文传递给两个智能体。
- **核心机制优先，智能体其次**：核心设计仍然是用户经过验证的提示词模式：先生成大量创意，然后 aggressively 拒绝，再仅解释幸存者。智能体智能提升了候选池和批判质量，但不取代此机制。
- **提示词定义的构思和批判子智能体**：使用具有不同框架方法的提示词形状子智能体进行构思和可选的怀疑性批判，而不是强制重用现有命名审查智能体（其用途不同）。
- **编排器拥有的合成和评分**：编排器合并并去重子智能体输出，应用一致的评分标准，并决定最终评分/排名。子智能体可以发出轻量级本地信号，但不能发出权威最终排名。
- **产物前置元数据**：`date`、`topic`、`focus`（可选）。最小化，与 brainstorm 的 `date` + `topic` 模式并行。
- **通过自然语言覆盖数量**：skill 说明告诉 Claude 将参数中的数字模式（"top 3"、"100 ideas"）解释为数量覆盖。无正式解析。
- **产物时机**：先呈现幸存者，允许简短的问题或轻量级澄清，然后在任何交接、Proof 分享或会话结束前写入/更新持久产物。
- **无 `disable-model-invocation`**：当用户说"我应该改进什么？"、"给我这个项目的创意"、"构思改进"之类的话时，skill 应该是可自动加载的。遵循与 ce:brainstorm 相同的模式。
- **提交模式**：仅暂存 `docs/ideation/<filename>`，使用常规格式 `docs: add ideation for <topic>`，提供但不强制。
- **与 PR #277 的关系**：`ce:ideate` 必须遵循与其他 canonical `ce:*` 工作流相同的 Codex 工作流模型。原因：如果没有 #277 的提示词包装器和工作流内交接重写模型，复制的 workflow skill 仍然可能指向 Codex 中不存在连贯性的 Claude 风格斜杠交接。`ce:ideate` 应该作为同一表面上另一个 canonical `ce:*` 工作流引入，而不是一次性的透传 skill。

## 开放问题

### 规划期间已解决

- **代码库扫描使用哪些智能体？** → `repo-research-analyst` + `learnings-researcher`。理由：与 ce:plan 相同的经过验证的模式，涵盖当前代码和机构知识。
- **每个创意是否需要额外的分析字段？** → 保持 R6 中指定的内容。"What this unlocks" 会渗入 brainstorm 范围。YAGNI。
- **数量覆盖检测？** → 自然语言解释。skill 说明描述了如何检测覆盖。不需要正式解析。
- **产物前置元数据字段？** → `date`、`topic`、`focus`（可选）。遵循 brainstorm 模式。
- **需要 references/ 拆分吗？** → 不需要。估计约 300 行，低于 500 行阈值。
- **需要弃用别名吗？** → 不需要。`workflows:*` 已弃用；新 skill 直接使用 `ce:*`。
- **文档再生应如何在计划中体现？** → 签入的树目前不包含先前假设的生成文件（`docs/index.html`、`docs/pages/skills.html`）。将 `/release-docs` 视为可能更新跟踪生成产物的仓库维护验证步骤，而不是对预定文件路径的 guaranteed edit。
- **数量验证应如何在产物间保持一致？** → 不要强制每个表面上的数量统一。插件清单应反映解析器发现的 skill 目录，而 `plugins/compound-engineering/README.md` 应保留其面向人类的工作流命令与独立 skill 的分类法。
- **对 PR #277 的依赖是什么？** → 将 #277 视为 Codex 正确性的上游先决条件。如果它先合并，`ce:ideate` 应该插入其 canonical `ce:*` 工作流模型。如果它没有先合并，则必须在认为此功能完成之前包含等效的 Codex 工作流行为。
- **智能体智能应如何应用？** → 研究智能体用于 grounding，提示词定义的子智能体用于扩大候选池并批判它，编排器仍然是最终裁判。
- **谁应该为创意评分？** → 编排器，默认情况下不是构思子智能体，也不是单独的评分子智能体。
- **产物应该何时写入？** → 在幸存者被呈现和审查到足以保留之后，但始终在交接、分享或会话结束前。

### 推迟到实施

- **发散构思提示词部分的确切措辞**：计划指定了结构和机制，但精确措辞将在实施期间 refining。这是一个本质上需要迭代的设计元素。
- **自我批判说明的确切措辞**：同样 —— 结构已定义，确切散文在实施时确定。

## 实施单元

- [x] **单元 1：创建 ce:ideate SKILL.md**

**目标：** 编写包含所有阶段、构思提示词结构、可选子智能体支持、产物模板和交接选项的完整 skill 定义。

**需求：** R1-R25（所有需求 —— 这是核心交付项）

**依赖：** 无

**文件：**
- 创建：`plugins/compound-engineering/skills/ce-ideate/SKILL.md`
- 测试（条件）：`tests/claude-parser.test.ts`、`tests/cli.test.ts`

**方法：**

- 除非实施发现真正的解析器或打包缺口，否则保持此单元主要为纯内容。`loadClaudePlugin()` 已经可以发现任何 `skills/*/SKILL.md`，大多数目标转换器/写入器已经将 `plugin.skills` 作为 `skillDirs` 传递。
- 不要依赖 Codex 的纯透传。因为 PR #277 为 compound-engineering 的 `ce:*` 工作流在 Codex 中提供了 canonical 提示词包装器模型，`ce:ideate` 必须针对该模型进行验证，如果 #277 尚未存在，则可能需要在 Codex 目标上进行更新。
- 将产物生命周期规则视为 skill 契约的一部分，而非润色：恢复检测、先呈现后写入、refining 就地、brainstorm 交接状态都存在于此 SKILL.md 中，必须内部一致。
- 将提示词部分基于 Phase 1 的发现进行 grounding，以使构思质量不会退化为通用产品建议。
- 将用户原始的提示词机制作为工作流的支柱。额外的智能体结构应该加强该机制而不是取代它。
- 使用子智能体时，保持它们为提示词定义且轻量级：共享 grounding/focus/volume 输入、结构化输出、编排器拥有的合并/去重/评分。

该 skill 遵循 ce:brainstorm 的阶段结构，但阶段本质不同：

```
Phase 0: 恢复与路由
  0.1 检查 docs/ideation/ 中是否有近期的构思文档（R13）
  0.2 解析参数 —— 提取聚焦提示和任何数量覆盖（R2, R9）
  0.3 如果没有参数，则进行完全开放式构思（不阻塞询问）

Phase 1: 代码库扫描
  1.1 并行调度研究智能体（R3）：
      - Task compound-engineering:research:repo-research-analyst(focus context)
      - Task compound-engineering:research:learnings-researcher(focus context)
  1.2 将扫描结果整合为代码库理解摘要

Phase 2: 发散生成（R4, R17-R21, R23-R24）
  核心构思说明告诉 Claude 去：
  - 生成约 30 个创意（或覆盖数量）作为编号列表
  - 每个创意在此阶段是一句话
  - 突破显而易见的建议 —— 前 10-15 个会是安全/显而易见的，
    有趣的创意在后面
  - 每个创意都基于 Phase 1 的具体代码库发现进行 grounding
  - 创意在合理的情况下应跨越多个维度
  - 如果提供了关注领域，则向其倾斜但不要排除
    其他强有力的创意
  - 保留用户原始的先生成大量创意的机制
  可选子智能体支持：
  - 如果平台支持，调度一小批有用的构思子智能体，
    使用相同的 grounding 摘要、聚焦提示和数量目标
  - 给每个智能体一个不同的提示词框架方法（例如 friction、未满足的
    需求、反转、打破假设、杠杆、极端情况）
  - 要求结构化的创意输出，以便编排器可以合并和去重
  - 不要使用子智能体取代核心构思机制

Phase 3: 自我批判与筛选（R5, R7, R20-R22）
  批判说明告诉 Claude 去：
  - 逐一审查每个创意并进行批判性评估
  - 对于每次拒绝，写一行理由
  - 拒绝标准：不可行、过于模糊、相对于价值过于昂贵、
    已存在、与另一个创意重复、未基于实际代码库状态进行 grounding
  - 目标：保留 5-7 个幸存者（或覆盖数量）
  - 如果超过 7 个通过审查，则进行更高标准的第二轮
  - 如果少于 5 个通过，则如实说明而不是降低标准
  可选批判子智能体支持：
  - 怀疑性子智能体可以从不同角度攻击合并后的列表
  - 编排器综合批判并拥有最终评分/排名

Phase 4: 呈现结果（R6, R7, R14）
  - 显示带结构化分析的排名幸存者，每个创意包含：
    标题、描述（2-3 句话）、理由、缺点、
    置信度（0-100%）、估计复杂度（低/中/高）
  - 显示拒绝摘要：折叠部分，每个被拒绝的创意一行
  - 在归档写入前允许简短的问题或轻量级澄清

Phase 5: 写入产物（R8, R15, R16）
  - mkdir -p docs/ideation/
  - 在幸存者被充分审查到足以保留后写入构思文档
  - 产物包含：元数据、代码库上下文摘要、排名
    幸存者及完整分析、拒绝摘要
  - 始终在 brainstorm 交接、Proof 分享或会话结束前写入/更新

Phase 6: 交接（R10, R11, R12, R15-R16, R25）
  6.1 通过平台问题工具呈现选项：
      - 构思一个创意（按编号选择 → 输入到 ce:brainstorm）（R11）
      - Refining（R15）
      - 分享到 Proof
      - 结束会话（R12）
  6.2 处理选择：
      - Brainstorm：更新文档以将创意标记为"已探索"（R16），
        然后使用创意描述调用 ce:brainstorm
      - Refining：询问要哪种 refining，然后路由：
        "添加更多创意" / "探索新角度" → 返回 Phase 2
        "重新评估" / "提高标准" → 返回 Phase 3
        "深入挖掘创意 #N" → 就地扩展该创意的分析
        在保留 refined 状态时，每次 refining 后更新文档（R16）
      - 分享到 Proof：使用标准 curl POST 模式上传构思文档
        （与 ce:brainstorm 相同），返回选项
      - 结束：提供提交构思文档的选项（R12），显示结束摘要
```

前置元数据：
```yaml
---
name: ce:ideate
description: '通过深度代码库分析和发散-收敛思维，为任何项目生成并批判性评估改进创意。当用户说"我应该改进什么"、"给我一些创意"、"构思"、"给我一些改进的惊喜"、"你会改变这个项目的什么"，或者当他们希望 AI 生成项目改进建议而不是 refining 自己的想法时使用。'
argument-hint: "[optional: focus area, path, or constraint]"
---
```

产物模板：
```markdown
---
date: YYYY-MM-DD
topic: <kebab-case-topic>
focus: <focus area if provided, omit if open>
---

# 构思：<Topic or "Open Exploration">

## 代码库上下文
[扫描揭示的内容的简要摘要 —— 项目结构、模式、痛点、机会]

## 排名创意

### 1. <Idea Title>
**描述：** [2-3 句话]
**理由：** [为什么这会是一个好的改进]
**缺点：** [风险或成本]
**置信度：** [0-100%]
**复杂度：** [低 / 中 / 高]

### 2. <Idea Title>
...

## 拒绝摘要
| # | 创意 | 拒绝理由 |
|---|------|---------------------|
| 1 | ... | ... |

## 会话日志
- [日期]: 初始构思 —— 生成 [N] 个，[M] 个幸存
```

**遵循的模式：**
- ce:brainstorm SKILL.md —— 阶段结构、前置元数据风格、参数处理、恢复模式、交接选项、Proof 分享、交互规则
- ce:plan SKILL.md —— 智能体调度语法（`Task compound-engineering:research:*`）
- ce:work SKILL.md —— 会话完成提交模式
- Plugin CLAUDE.md —— skill 合规检查清单（祈使语气、跨平台问题工具、不用第二人称）

**测试场景：**
- 不带参数调用 → 完全开放式构思，生成创意，呈现幸存者，然后在保留结果时写入产物
- 带聚焦领域调用（`/ce:ideate DX improvements`）→ 向聚焦倾斜的构思
- 带路径调用（`/ce:ideate plugins/compound-engineering/skills/`）→ 限定范围扫描
- 带数量覆盖调用（`/ce:ideate give me your top 3`）→ 调整数量
- 恢复：当存在近期构思文档时调用 → 提供继续或重新开始
- 恢复 + refining 循环：重新审视现有构思文档，添加更多创意，然后重新运行批判而不创建重复产物
- 如果使用子智能体：每个都接收 grounding + focus + volume 上下文并返回结构化输出供编排器合并
- 如果使用批判子智能体：编排器仍然是最终评分者和排名者
- Brainstorm 交接：选择一个创意 → 文档更新"已探索"标记，调用 ce:brainstorm
- Refining：要求深入挖掘 → 文档就地更新 refined 分析
- 结束会话：提供提交 → 仅暂存构思文档，常规消息
- 初始审查检查点：幸存者可以在归档写入前被提问
- PR #277 后的 Codex 安装路径：`ce:ideate` 作为 canonical `ce:ideate` 工作流入口点暴露，而不仅仅是复制的原始 skill
- Codex 工作流内交接：复制的 `SKILL.md` 中对 `/ce:*` 路由的引用解析为 canonical Codex 提示词表面，不发出已弃用的 `workflows:ideate` 别名

**验证：**
- SKILL.md 低于 500 行
- 前置元数据包含 `name`、`description`、`argument-hint`
- 描述包含用于自动发现的触发短语
- 所有 25 个需求都在阶段结构中得到解决
- 写作风格是祈使/不定式，不用第二人称
- 跨平台问题工具模式带回退
- 无 `disable-model-invocation`（可自动加载）
- 仓库仍然正常加载插件 skill，因为 `ce:ideate` 作为 `skillDirs` 条目被发现
- Codex 输出遵循 PR #277 的 compound-engineering 工作流模型，适用于这个新的 canonical `ce:*` 工作流

---

- [x] **单元 2：更新插件元数据和文档**

**目标：** 更新所有出现组件数量和 skill 列表的位置。

**需求：** R1（skill 存在于插件中）

**依赖：** 单元 1

**文件：**
- 修改：`plugins/compound-engineering/.claude-plugin/plugin.json` —— 更新描述中的新 skill 数量
- 修改：`.claude-plugin/marketplace.json` —— 更新插件描述中的新 skill 数量
- 修改：`plugins/compound-engineering/README.md` —— 将 ce:ideate 添加到 skill 表/列表，更新数量

**方法：**
- 添加 ce:ideate 后计算实际 skill 目录数量，用于面向清单的描述（`plugin.json`、`.claude-plugin/marketplace.json`）
- 保留 README 现有的面向人类的 Commands vs Skills 分类，而不是强制它等于清单级别的 skill 目录数量
- 按照现有表格式，在 README skill 部分添加 ce:ideate 及简要描述
- 不要升级版本号（根据插件版本控制需求）
- 不要添加 CHANGELOG.md 发布条目

**遵循的模式：**
- CLAUDE.md 检查清单："Updating the Compounding Engineering Plugin"
- README.md 中现有的 skill 条目描述格式
- `src/parsers/claude.ts` 加载模型：清单和目标从发现的 `skills/*/SKILL.md` 目录派生 skill 清单

**测试场景：**
- 清单描述反映更改后的 skill 目录数量
- README 组件表和 skill 列表与 README 自身的分类法保持内部一致
- JSON 文件保持有效
- README skill 列表包含 ce:ideate

**验证：**
- `grep -o "Includes [0-9]* specialized agents" plugins/compound-engineering/.claude-plugin/plugin.json` 与实际的智能体数量匹配
- 面向清单的 skill 数量与 `plugins/compound-engineering/skills/` 下的 skill 目录数量匹配
- README 数量和表是内部一致的，即使它们有意与面向清单的 skill 目录总数不同
- `jq . < .claude-plugin/marketplace.json` 成功
- `jq . < plugins/compound-engineering/.claude-plugin/plugin.json` 成功

---

- [x] **单元 3：如果本地文档工作流产生跟踪更改，则刷新生成的文档产物**

**目标：** 保持生成的文档输出同步，而不发明当前树中不存在的真实来源文件。

**需求：** R1（skill 在文档中可见）

**依赖：** 单元 2

**文件：**
- 修改（条件）：本地文档发布工作流在此签出中产生的 `docs/` 下的跟踪文件（如果有）

**方法：**
- 在持久源文件更新后运行仓库维护文档再生工作流
- 仅审查它实际更改的跟踪产物，而不是假设特定的生成路径
- 如果本地文档工作流在此签出中没有产生跟踪更改，则停止，不手动编辑猜测的 HTML 文件

**遵循的模式：**
- CLAUDE.md："在 ANY 对智能体、命令、skill 或 MCP 服务器进行更改后，运行 `/release-docs`"

**测试场景：**
- 生成的文档（如果存在）从更新的源中获取 ce:ideate 和更新后的数量
- 文档再生不会在生成的产物中引入无关的数量偏差

**验证：**
- 任何跟踪的生成文档差异都与更新的插件元数据和 README 机械一致
- 不存在为工作树中缺失的文件手动编辑 HTML 的情况

## 系统范围影响

- **交互图：** `ce:ideate` 位于 `ce:brainstorm` 之前，并调用 `repo-research-analyst`、`learnings-researcher`、平台问题工具、可选的 Proof 分享和可选的本地提交流程。该计划必须保留这是一个跨越多个现有工作流接缝的编排 skill，而不仅仅是独立的文档生成器。
- **错误传播：** 恢复不匹配、先呈现后写入失败或 refining 就地写入失败可能使构思产物与用户看到的内容不同步。skill 应优先选择保守路由和显式状态更新，而不是乐观的措辞。
- **状态生命周期风险：** `docs/ideation/` 成为一个新的持久状态表面。主题 slug、30 天恢复匹配、refining 更新和 brainstorm 交接的"已探索"标记需要稳定的规则，以便重复运行不会创建重复或矛盾的构思记录。
- **API 表面对等性：** 大多数目标可以继续依赖复制的 `skillDirs`，但 Codex 现在由于 PR #277 而成为 compound-engineering 的特殊情况工作流表面。`ce:ideate` 需要在那里与 canonical `ce:*` 工作流模型对等：显式提示词入口点、重写的工作流内交接、不重复已弃用的别名。
- **集成覆盖：** 仅单元级读取 SKILL.md 是不够的。验证必须覆盖端到端工作流行为：初始构思、产物持久化、恢复/refining 循环以及交接给 `ce:brainstorm` 而不丢失构思状态。

## 风险与依赖

- **发散构思质量难以在规划时验证**：Phase 2 和 Phase 3 的自我提示说明是新颖的设计元素。其有效性取决于确切措辞以及 Phase 1 发现如何很好地反馈到构思中。缓解：在真实仓库上使用开放式和聚焦式提示词进行验证，然后仅在 grounding 或拒绝质量较弱的地方收紧提示词结构。
- **跨恢复/refining/交接的产物状态漂移**：该功能依赖于重复更新同一个构思文档。薄弱的状态模型可能会重复文档、丢失"已探索"标记或在 refining 后呈现过时的幸存者。缓解：为每个会话/主题保持一个 canonical 构思文件，并使每个 refining/交接路径在返回控制前显式更新该文件。
- **文档和清单间的数量分类法漂移**：此仓库已经在不同表面上使用不同的数量语义。天真的"让每个数字匹配"的实现可能会破坏清单描述或扭曲 README 分类法。缓解：根据每个产物自身的预期计数模型进行验证，并在计划中记录该区别。
- **对 PR #277 的 Codex 工作流正确性依赖**：`ce:ideate` 是另一个 canonical `ce:*` 工作流，因此其 Codex 安装表面不应退回到旧的仅复制 skill 行为。缓解：先合并 #277，或在认为此功能完成之前显式包含相同的 Codex 工作流行为。
- **本地文档工作流依赖**：`/release-docs` 是仓库维护工作流，不是分布式插件的一部分。其生成输出可能因环境而异，或者可能不在当前签出中产生跟踪文件。缓解：将文档再生视为持久源编辑后的条件维护验证，而不是主要真实来源。
- **Skill 长度**：估计约 300 行。如果构思和自我批判说明需要更多细节，skill 可能接近 500 行限制。缓解：在实施期间监控，仅在最终内容真正需要时才拆分到 `references/`。

## 文档 / 运营说明

- README.md 在单元 2 中更新
- 生成的文档产物仅在本地文档工作流在此签出中产生跟踪更改时才刷新
- 本地 `release-docs` 工作流作为此仓库中的 Claude 斜杠命令存在，但无法直接从用于此次实施通过的 shell 环境中运行
- 此 PR 无 CHANGELOG 条目（根据版本控制需求）
- 无版本升级（自动化发布流程处理此问题）

## 来源与参考

- **来源文档：** [docs/brainstorms/2026-03-15-ce-ideate-skill-requirements.md](docs/brainstorms/2026-03-15-ce-ideate-skill-requirements.md)
- 相关代码：`plugins/compound-engineering/skills/ce-brainstorm/SKILL.md`、`plugins/compound-engineering/skills/ce-plan/SKILL.md`、`plugins/compound-engineering/skills/ce-work/SKILL.md`
- 相关机构学习：`docs/solutions/plugin-versioning-requirements.md`
- 相关 PR：#277（`fix: codex workflow conversion for compound-engineering`）—— 此计划现在依赖的上游 Codex 工作流模型
- 相关机构学习：`docs/solutions/codex-skill-prompt-entrypoints.md`
