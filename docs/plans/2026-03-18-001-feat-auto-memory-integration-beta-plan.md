---
title: "feat: 将 auto memory 集成为 ce:compound 和 ce:compound-refresh 的数据源"
type: feat
status: completed
date: 2026-03-18
origin: docs/brainstorms/2026-03-18-auto-memory-integration-requirements.md
---

# 将 Auto Memory 集成为 ce:compound 和 ce:compound-refresh 的数据源

## 概述

将 Claude Code 的 Auto Memory 作为 ce:compound 和 ce:compound-refresh 的只读补充数据源。编排器和调查子智能体检查 auto memory 目录中相关的笔记，以丰富文档或标记现有学习中的漂移。

## 问题框架

Auto memory 被动地跨会话捕获调试洞察、修复模式和偏好。在长会话或压缩后，它保留了对话上下文丢失的洞察。对于 ce:compound-refresh，它可能包含较新的观察，这些观察在没有任何人标记的情况下发出漂移信号。目前这两个 skill 都没有利用这个免费的数据源。（参见 origin: `docs/brainstorms/2026-03-18-auto-memory-integration-requirements.md`）

## 需求追溯

- R1. ce:compound 使用 auto memory 作为补充证据 -- 编排器预读 MEMORY.md，将相关内容传递给 Context Analyzer 和 Solution Extractor 子智能体（参见 origin: R1）
- R2. ce:compound-refresh 调查子智能体检查 auto memory 中关于学习问题域的漂移信号（参见 origin: R2）
- R3. 优雅缺失 -- 如果 auto memory 不存在或为空，skill 将不变地继续，不产生错误（参见 origin: R3）

## 范围边界

- 只读 -- 两个 skill 都不写入 auto memory（参见 origin: 范围边界）
- 不新增子智能体 -- 现有子智能体被增强（参见 origin: 关键决策）
- 不改变 docs/solutions/ 输出结构（参见 origin: 范围边界）
- 仅 MEMORY.md -- topic 文件推迟到未来迭代
- 不改变 auto memory 格式或位置（参见 origin: 范围边界）

## 背景与研究

### 相关代码和模式

- `plugins/compound-engineering/skills/ce-compound/SKILL.md` -- 第 1 阶段子智能体接收隐式上下文（对话历史）；编排器协调启动和组装
- `plugins/compound-engineering/skills/ce-compound-refresh/SKILL.md` -- 调查子智能体接收带工具指导的显式任务提示词；每个返回证据 + 推荐操作
- ce:compound-refresh 已有一个显式的 "When spawning any subagent, include this instruction" 块，可以自然地扩展
- ce:plan 有一个先例模式：编排器在启动智能体之前预读源文档（第 0 阶段需求文档扫描）

### 制度性经验

- `docs/solutions/skill-design/compound-refresh-skill-improvements.md` -- 替换子智能体模式、工具指导约定、上下文隔离原则
- 插件 AGENTS.md 工具选择规则：按能力类别描述工具并带平台提示，而不是仅用 Claude Code 特定的工具名称

## 关键技术决策

- **通过语义判断而非关键词算法进行相关性匹配**：MEMORY.md 最多 200 行。编排器完整读取它，并使用 Claude 的语义理解来识别与问题相关的条目。不需要关键词匹配逻辑。（解决 origin: 推迟 Q1）
- **本迭代仅 MEMORY.md**：Topic 文件被推迟。作为索引的 MEMORY.md 对于第一遍已经足够。在核心集成得到验证之前，扩展到 topic 文件会增加复杂性且价值不确定。（解决 origin: 推迟 Q2）
- **增强现有子智能体，而非新增一个**：ce:compound-refresh 调查子智能体在调查期间需要 memory 上下文。单独的 Memory Scanner 子智能体会导致结果传递太晚。对于 ce:compound，编排器预读一次并传递摘录。（参见 origin: 关键决策）
- **Memory 漂移信号是补充性的，不是主要的**：单个 memory 笔记不能触发 ce:compound-refresh 中的 Replace 或 Archive。Memory 信号可以证实代码库证据或促使更深入的调查。在自主模式下，仅基于 memory 的漂移导致 stale-marking，而不是操作。
- **需要来源标注**：传递给子智能体的 memory 摘录必须包裹在清晰标注的部分中，以便子智能体不会将它们与已验证的对话历史混淆。
- **对话历史是权威的**：当 memory 与当前会话已验证的修复矛盾时，修复优先。memory 矛盾可以作为警示性上下文记录。
- **所有部分 memory 状态都视为缺失**：没有目录、没有 MEMORY.md、空的 MEMORY.md、格式错误的 MEMORY.md -- 全部导致优雅跳过，不产生错误或警告。

## 开放问题

### 规划中已解决

- **ce:compound 中哪些子智能体接收 memory？** 只有 Context Analyzer 和 Solution Extractor。Related Docs Finder 也可能受益，但从窄开始更安全。可以以后扩展。
- **Compact-safe 模式？** 仍然读取 MEMORY.md。200 行在 compact-safe 模式下的上下文成本可以忽略不计。编排器在其单次遍历中内联使用 memory。
- **ce:compound-refresh：谁读取 MEMORY.md？** 每个调查子智能体通过其任务提示词说明读取它。编排器不预过滤，因为每个子智能体都知道自己的调查域，而且每次读取 200 行很便宜。
- **可观察性？** 当 memory 有贡献时，在 ce:compound 成功输出中添加一行。在 ce:compound-refresh 报告中标记 memory 来源的证据。不改变 YAML frontmatter 模式。

### 推迟到实现

- **子智能体说明添加的确切措辞**：精确的 markdown 措辞将在实现过程中细化，以自然适应现有 SKILL.md 的散文风格。
- **是否也增强 Related Docs Finder**：推迟到初始集成显示当前范围是否足够之后。

## 实现单元

- [ ] **单元 1：向 ce:compound SKILL.md 添加 auto memory 集成**

**目标：** 使 ce:compound 能够读取 auto memory 并将相关笔记作为补充证据传递给子智能体。

**需求：** R1、R3

**依赖：** 无

**文件：**
- 修改：`plugins/compound-engineering/skills/ce-compound/SKILL.md`

**方法：**
- 在 Full Mode 关键需求块和第 1 阶段之间插入一个新的 "Phase 0.5: Auto Memory Scan" 部分。该部分指示编排器：
  1. 从 auto memory 目录读取 MEMORY.md（路径从系统提示词上下文中已知）
  2. 如果不存在或为空，跳过并继续到第 1 阶段，不变
  3. 扫描与正在记录的问题相关的条目
  4. 准备一个带来源标记的标注摘录块（"Supplementary notes from auto memory -- treat as additional context, not primary evidence"）
  5. 将该块作为额外上下文传递给 Context Analyzer 和 Solution Extractor 的任务提示词
- 增强第 1 阶段下的 Context Analyzer 描述：在识别问题类型、组件和症状时，将 auto memory 摘录作为补充证据纳入
- 增强第 1 阶段下的 Solution Extractor 描述：将 auto memory 摘录作为补充证据使用；对话历史和已验证的修复优先；将矛盾记录为警示性上下文
- 添加到 Compact-Safe Mode 第 1 步：如果存在，也读取 MEMORY.md，将相关笔记作为补充上下文内联使用
- 向 Success Output 模板添加可选行：`Auto memory: N relevant entries used as supplementary evidence`（仅在 N > 0 时）

**遵循的模式：**
- ce:plan 在启动智能体之前预读源文档的第 0 阶段模式
- ce:compound-refresh 现有的 "When spawning any subagent" 说明块模式
- 插件 AGENTS.md 约定：按能力类别描述工具并带平台提示

**测试场景：**
- Memory 存在相关条目：编排器识别相关笔记并传递给 2 个子智能体；最终文档得到丰富
- Memory 存在但没有相关条目：编排器读取 MEMORY.md，找不到相关内容，继续而不传递 memory 上下文
- Memory 缺失（没有目录）：skill 完全像以前一样继续，没有错误
- Memory 为空（目录存在，MEMORY.md 为空或样板）：skill 完全像以前一样继续
- Compact-safe 模式带 memory：单次遍历流程与对话历史一起内联使用 memory
- 压缩后会话：关于修复的 memory 笔记补偿了丢失的对话上下文

**验证：**
- 修改后的 SKILL.md 读起来自然，新部分融入现有流程
- Phase 0.5 部分清晰描述了优雅缺失行为
- 子智能体增强指定了来源标注
- 成功输出模板显示了可选的 memory 行
- `bun run release:validate` 通过

- [ ] **单元 2：向 ce:compound-refresh SKILL.md 添加 auto memory 检查**

**目标：** 使 ce:compound-refresh 调查子智能体能够将 auto memory 用作补充漂移信号源。

**需求：** R2、R3

**依赖：** 无（可与单元 1 并行完成）

**文件：**
- 修改：`plugins/compound-engineering/skills/ce-compound-refresh/SKILL.md`

**方法：**
- 在第 1 阶段将 "Auto memory" 添加为第五个调查维度（在 References、Recommended solution、Code examples、Related docs 之后）。指示：从 auto memory 目录检查 MEMORY.md 中同一问题域的笔记。描述不同方法的 memory 笔记是一个补充漂移信号。如果 MEMORY.md 不存在或为空，跳过此维度。
- 在 Drift Classification 部分（在 Update/Replace 领域之后）添加一段解释 memory 信号权重的内容：memory 漂移信号是补充性的；它们证实来自代码库的漂移或促使更深入的调查，但单独不能证明 Replace 或 Archive；在自主模式下，仅基于 memory 的漂移导致 stale-marking 而非操作
- 扩展现有的 "When spawning any subagent" 说明块以包括：如果存在，从 auto memory 目录读取 MEMORY.md；检查与学习问题域相关的笔记；在证据部分单独报告 memory 来源的漂移信号，标记为 "(auto memory)"
- 更新输出格式指导，指出 memory 来源的发现应标记为 `(auto memory)`，以区别于代码库来源的证据

**遵循的模式：**
- 第 1 阶段现有的调查维度结构（References、Recommended solution、Code examples、Related docs）
- 现有的 "When spawning any subagent" 说明块
- 现有的 drift classification 指导风格（Update territory vs Replace territory）
- 插件 AGENTS.md 约定：按能力类别描述工具并带平台提示

**测试场景：**
- Memory 包含与学习推荐方法矛盾的笔记：调查子智能体将其报告为 "(auto memory)" 漂移信号，与代码库证据并列
- Memory 包含确认学习方法的笔记：无漂移信号，学习保持为 Keep
- 仅 memory 漂移（代码库仍与学习匹配）：在交互模式下，漂移被记录但不会单独改变分类；在自主模式下，导致 stale-marking
- Memory 缺失：调查完全像以前一样继续，跳过第五维度
- 大范围刷新带 memory：每个并行调查子智能体独立读取 MEMORY.md
- 报告输出：memory 来源的证据在视觉上与代码库证据可区分

**验证：**
- 修改后的 SKILL.md 读起来自然，新维度和 drift 指导融入其中
- "When spawning any subagent" 块干净地将 memory 说明与现有工具指导一起包含
- Drift classification 部分明确说明 memory 信号是补充性的
- `bun run release:validate` 通过

## 风险与依赖

- **Auto memory 格式变更**：如果 Claude Code 在未来版本中更改 MEMORY.md 格式，这些 skill 可能需要更新。缓解措施是 skill 只指示 Claude "read MEMORY.md" -- Claude 自己的语义理解处理格式解释。
- **假设：系统提示词包含 memory 路径**：如果这个假设被打破，skill 将跳过 memory（优雅缺失）。该假设目前在 Claude Code 各版本中稳定。

## 来源与参考

- **原始文档：** [docs/brainstorms/2026-03-18-auto-memory-integration-requirements.md](docs/brainstorms/2026-03-18-auto-memory-integration-requirements.md) -- 关键决策：增强现有子智能体、只读、优雅缺失、ce:compound 编排器预读
- 相关代码：`plugins/compound-engineering/skills/ce-compound/SKILL.md`、`plugins/compound-engineering/skills/ce-compound-refresh/SKILL.md`
- 制度性学习：`docs/solutions/skill-design/compound-refresh-skill-improvements.md`
- 外部文档：https://code.claude.com/docs/en/memory#auto-memory
