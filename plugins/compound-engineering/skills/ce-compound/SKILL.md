---
name: ce:compound
description: 记录一个最近解决的问题，以复利方式积累团队知识
---

# /compound

协调多个子智能体并行工作，记录一个最近解决的问题。

## Purpose

在上下文尚新鲜时捕获问题解决方案，在 `docs/solutions/` 中创建带有 YAML frontmatter 的结构化文档，便于搜索和未来参考。使用并行的子智能体以最大化效率。

**为什么叫 "compound"？** 每一份被记录的解决方案都会让你的团队知识产生复利。第一次解决问题需要研究。把它记录下来，下次遇到只需要几分钟。知识会复利增长。

## Usage

```bash
/ce:compound                    # 记录最近的修复
/ce:compound [brief context]    # 提供额外的上下文提示
```

## Support Files

这些文件是工作流的持久化契约。在需要它们的步骤中按需读取 —— 不要在 skill 启动时批量加载。

- `references/schema.yaml` —— frontmatter 字段和枚举值的规范（在校验 YAML 时读取）
- `references/yaml-schema.md` —— 从 problem_type 到目录的分类映射（在分类时读取）
- `assets/resolution-template.md` —— 新文档的章节结构（在组装时读取）

在生成子智能体时，将相关文件内容传入任务提示词中，这样它们就拥有契约而不需要跨 skill 路径引用。

## Execution Strategy

在继续之前，向用户展示两个选项，使用平台的阻塞式提问工具（Claude Code 中的 `AskUserQuestion`、Codex 中的 `request_user_input`、Gemini 中的 `ask_user`）。如果没有提问工具可用，展示选项并等待用户回复。

```
1. Full（推荐）—— 完整的 compound 工作流。会进行研究、
   交叉引用并审查你的解决方案，生成能够复利积累
   团队知识的文档。

2. Lightweight —— 同样的文档，单次生成。更快、使用
   更少的 token，但不会检测重复或交叉引用现有文档。
   最适合简单修复或接近上下文上限的长会话。
```

不要预先选择模式。不要跳过此提示。在继续之前等待用户的选择。

**如果用户选择 Full**，在继续之前再问一个后续问题。检测当前运行的 harness（Claude Code、Codex 或 Cursor）并询问：

```
你是否还希望搜索你的 [harness 名称] 会话历史，
以获取有助于 Compound 过程的相关知识？这会增加
时间和 token 消耗。
```

如果用户同意，在 Phase 1 中分派 Session Historian。如果不同意，跳过它。不要在 lightweight 模式中询问此问题。

---

### Full Mode

<critical_requirement>
**主要输出是一个文件 —— 最终文档。**

Phase 1 的子智能体向编排器返回文本数据。它们**不得**使用 Write、Edit 或创建任何文件。只有编排器写入文件：Phase 2 中的解决方案文档，以及 —— 如果可发现性检查发现了缺口 —— 对项目指令文件（AGENTS.md 或 CLAUDE.md）的小幅编辑。指令文件编辑属于维护性工作，不是第二个交付物；它确保未来的智能体能够发现知识库。
</critical_requirement>

### Phase 0.5: Auto Memory Scan

在启动 Phase 1 子智能体之前，检查 auto memory 目录中是否有与正在记录的问题相关的笔记。

1. 从 auto memory 目录读取 MEMORY.md（路径从系统提示词上下文中已知）
2. 如果目录或 MEMORY.md 不存在、为空或无法读取，跳过此步骤并继续进入 Phase 1
3. 扫描条目，寻找与正在记录的问题相关的内容 —— 使用语义判断，而非关键字匹配
4. 如果找到相关条目，准备一个带标签的摘录块：

```
## 来自 auto memory 的补充笔记
视为额外上下文，而非主要证据。
会话历史和代码库发现优先于这些笔记。

[相关条目在此]
```

5. 将此块作为额外上下文传递给 Phase 1 中的 Context Analyzer 和 Solution Extractor 任务提示词。如果任何 memory 笔记最终进入文档（例如作为调查步骤或根本原因分析的一部分），请用 "(auto memory [claude])" 标注，以便未来读者清楚其来源。

如果没有找到相关条目，继续进入 Phase 1，不传递 memory 上下文。

### Phase 1: Research

启动研究子智能体。每个都向编排器返回文本数据。

**分派顺序：**
- 并行（后台）启动 `Context Analyzer`、`Solution Extractor` 和 `Related Docs Finder`
- 然后前台分派 `session-historian` —— 它读取工作目录之外的会话文件，后台智能体可能无法访问这些文件
- 前台分派在后台智能体工作的同时运行，不增加实际等待时间

<parallel_tasks>

#### 1. **Context Analyzer**
   - 提取会话历史
   - 读取 `references/schema.yaml` 进行枚举校验和 **track 分类**
   - 根据 problem_type 确定 track（bug 或 knowledge）
   - 识别问题类型、组件和 track 适用的字段：
     - **Bug track**: symptoms、root_cause、resolution_type
     - **Knowledge track**: applies_when（symptoms/root_cause/resolution_type 可选）
   - 将 auto memory 摘录（如编排器提供）作为补充证据纳入
   - 读取 `references/yaml-schema.md` 获取到 `docs/solutions/` 的分类映射
   - 建议使用 `[sanitized-problem-slug]-[date].md` 的文件名模式
   - 返回：YAML frontmatter 骨架（必须包含从 problem_type 映射的 `category:` 字段）、分类目录路径、建议文件名以及适用的 track
   - 不凭空编造枚举值、分类或 frontmatter 字段；读取上述 schema 和映射文件
   - 不将 bug-track 字段强加到 knowledge-track 的学习上，反之亦然

#### 2. **Solution Extractor**
   - 读取 `references/schema.yaml` 进行 track 分类（bug vs knowledge）
   - 根据 problem_type 的 track 调整输出结构
   - 将 auto memory 摘录（如编排器提供）作为补充证据纳入 —— 会话历史和已验证的修复优先；如果 memory 笔记与会话矛盾，将矛盾之处作为警示性上下文注明

   **Bug track 输出章节：**

   - **Problem**：1-2 句话描述问题
   - **Symptoms**：可观察的症状（错误信息、行为）
   - **What Didn't Work**：失败的调查尝试及其失败原因
   - **Solution**：实际修复，包含代码示例（适用时提供 before/after）
   - **Why This Works**：根本原因解释以及解决方案为何能解决它
   - **Prevention**：避免复发的策略、最佳实践和测试用例。尽可能包含具体的代码示例（例如 gem 配置、测试断言、linting 规则）

   **Knowledge track 输出章节：**

   - **Context**：产生此指导的情境、缺口或摩擦点
   - **Guidance**：实践、模式或建议，必要时包含代码示例
   - **Why This Matters**：遵循或不遵循此指导的理由和影响
   - **When to Apply**：适用条件或情境
   - **Examples**：具体的 before/after 或使用示例，展示实践的实际应用

#### 3. **Related Docs Finder**
   - 搜索 `docs/solutions/` 中的相关文档
   - 识别交叉引用和链接
   - 查找相关的 GitHub issue
   - 标记任何可能已过时、被矛盾或过于宽泛的相关学习或模式文档
   - **评估重叠**：从五个维度评估与新文档的重叠：问题陈述、根本原因、解决方案方法、引用的文件、预防规则。评分标准：
     - **High**：4-5 个维度匹配 —— 本质上是同一个问题再次解决
     - **Moderate**：2-3 个维度匹配 —— 同一领域但角度或解决方案不同
     - **Low**：0-1 个维度匹配 —— 相关但不同
   - 返回：链接、关系、刷新候选以及重叠评估（分数 + 匹配的维度）

   **搜索策略（grep-first 过滤以提高效率）：**

   1. 从问题上下文中提取关键词：模块名、技术术语、错误信息、组件类型
   2. 如果问题分类明确，将搜索范围缩小到对应的 `docs/solutions/<category>/` 目录
   3. 在读取任何内容之前，使用原生内容搜索工具（例如 Claude Code 中的 Grep）预先过滤候选文件。并行运行多个搜索，不区分大小写，针对 frontmatter 字段。这些是模板模式 —— 替换实际关键词：
      - `title:.*<keyword>`
      - `tags:.*(<keyword1>|<keyword2>)`
      - `module:.*<module name>`
      - `component:.*<component>`
   4. 如果搜索结果超过 25 个候选，用更具体的模式重新运行。如果少于 3 个，扩大到全文搜索
   5. 只读取候选文件的前 30 行（frontmatter）来评分相关性
   6. 只完整读取强/中度匹配的文件
   7. 返回提炼后的链接和关系，而非原始文件内容

   **GitHub issue 搜索：**

   优先使用 `gh` CLI 搜索相关 issue：`gh issue list --search "<keywords>" --state all --limit 5`。如果未安装 `gh`，则回退到 GitHub MCP 工具（例如 `unblocked` data_retrieval），如有可用。如果都不可用，跳过 GitHub issue 搜索并在输出中注明已跳过。

</parallel_tasks>

#### 4. **Session Historian**（前台，在上述启动之后 —— 仅在用户选择加入时）
   - 如果用户在后续问题中拒绝了会话历史，**完全跳过**
   - 以 `compound-engineering:research:session-historian` 分派
   - **前台**分派 —— 此智能体读取工作目录之外的会话文件（`~/.claude/projects/`、`~/.codex/sessions/`、`~/.cursor/projects/`），后台智能体可能无法访问这些文件
   - 搜索同一项目在之前 Claude Code、Codex 和 Cursor 会话中的相关调查上下文
   - 通过仓库名跨所有平台关联会话（匹配来自主 checkout、worktree 和 Conductor workspace 的会话）
   - 在分派提示词中传递：
     - 正在记录的问题的具体描述 —— 不是泛泛的主题，而是具体的问题（错误信息、模块名、什么坏了以及如何修复的）。这是智能体过滤其发现的依据。
     - 当前 git 分支和工作目录
     - 指令："Only surface findings from prior sessions that are directly relevant to this specific problem. Ignore unrelated work from the same sessions or branches."
     - 输出格式：

       ```
       按以下章节组织你的回复（无发现则省略）：
       - What was tried before: 之前针对此特定问题的尝试方法
       - What didn't work: 之前会话中对此问题的失败尝试
       - Key decisions: 关于此问题做出的选择及其理由
       - Related context: 之前会话中任何直接有助于此问题文档化的其他内容
       ```
   - 省略 `mode` 参数，以使用用户配置的权限设置
   - 在中等模型上分派（例如 Claude Code 中的 `model: "sonnet"`）—— 合成结果将进入 compound 组装，不需要前沿推理能力
   - 返回：之前会话中发现的有结构摘要，或 "no relevant prior sessions"（如果未找到）

### Phase 2: Assembly & Write

<sequential_tasks>

**在继续之前等待所有 Phase 1 子智能体完成。**

编排智能体（主会话）执行以下步骤：

1. 收集所有 Phase 1 子智能体的文本结果
2. **在决定写什么之前，检查 Related Docs Finder 的重叠评估**：

   | Overlap | Action |
   |---------|--------|
   | **High** —— 现有文档涵盖相同的问题、根本原因和解决方案 | **更新现有文档**，用更新的上下文（新的代码示例、更新的引用、额外的预防提示）替代创建重复文档。现有文档的路径和结构保持不变。 |
   | **Moderate** —— 同一问题领域但角度、根本原因或解决方案不同 | 正常**创建新文档**。将重叠标记给 Phase 2.5 以建议合并审查。 |
   | **Low or none** | 正常**创建新文档**。 |

   选择更新而非创建的原因：两篇描述相同问题和解决方案的文档不可避免地会分道扬镳。更新的上下文更新鲜、更可信，因此将其整合到现有文档中，而不是创建一个立即需要合并的第二篇文档。

   更新现有文档时，保留其文件路径和 frontmatter 结构。更新解决方案、代码示例、预防提示和任何过时引用。在 frontmatter 中添加 `last_updated: YYYY-MM-DD` 字段。除非问题框架发生了实质性变化，否则不要更改标题。

3. **整合会话历史发现**（如有）。当 Session History Researcher 返回了相关的先前会话上下文时：
   - 将调查死胡同和失败方法融入 **What Didn't Work** 章节（bug track）或 **Context** 章节（knowledge track）
   - 使用跨会话模式丰富 **Prevention** 或 **Why This Matters** 章节
   - 用 "(session history)" 标注来自会话的内容，以便未来读者清楚其来源
   - 如果发现很单薄或 "no relevant prior sessions"，则继续，不带会话上下文
4. 从收集的片段组装完整的 markdown 文件，读取 `assets/resolution-template.md` 获取新文档的章节结构
5. 根据 `references/schema.yaml` 校验 YAML frontmatter
6. 如需创建目录：`mkdir -p docs/solutions/[category]/`
7. 写入文件：要么是更新的现有文档，要么是新的 `docs/solutions/[category]/[filename].md`

创建新文档时，除非用户明确要求不同的结构，否则保留 `assets/resolution-template.md` 中的章节顺序。

</sequential_tasks>

### Phase 2.5: Selective Refresh Check

在写入新学习文档后，判断这个新解决方案是否意味着较旧的文档应该被刷新。

`ce:compound-refresh` **不是**默认后续步骤。当新学习表明较旧的学习或模式文档可能不再准确时，有选择地使用它。

当以下一个或多个条件为真时，调用 `ce:compound-refresh` 是有意义的：

1. 相关的学习或模式文档推荐的方法现在被新修复所矛盾
2. 新修复明显取代了一个较旧的已记录解决方案
3. 当前工作涉及重构、迁移、重命名或依赖升级，可能使旧文档中的引用失效
4. 一个模式文档现在看起来过于宽泛、过时或不再被刷新后的现实所支持
5. Related Docs Finder 在同一问题空间中提出了高置信度的刷新候选
6. Related Docs Finder 报告了与现有文档的 **moderate overlap** —— 可能存在合并机会，值得进行重点审查

调用 `ce:compound-refresh` **没有**意义的情况是：

1. 没有找到相关文档
2. 相关文档仍然与新学习一致
3. 重叠是表面的，不改变先前的指导
4. 刷新需要广泛的历史审查且证据薄弱

使用以下规则：

- 如果**有一个明显过时的候选**，在新学习写入后，用狭窄的范围提示调用 `ce:compound-refresh`
- 如果**同一区域有多个候选**，询问用户是否要为该模块、分类或模式集运行有针对性的刷新
- 如果上下文已经紧张或你处于 lightweight 模式，不要自动扩大到广泛的刷新；而是将 `ce:compound-refresh` 作为下一步推荐，附带范围提示

在调用或推荐 `ce:compound-refresh` 时，明确说明要传递的参数。优先选择最窄但有用的范围：

- **特定文件**，当一个学习或模式文档可能是过时的产物时
- **模块或组件名**，当几个相关文档可能需要审查时
- **分类名**，当漂移集中在一个解决方案区域时
- **模式文件名或模式主题**，当过时的指导存在于 `docs/solutions/patterns/` 中时

示例：

- `/ce:compound-refresh plugin-versioning-requirements`
- `/ce:compound-refresh payments`
- `/ce:compound-refresh performance-issues`
- `/ce:compound-refresh critical-patterns`

单个范围提示仍可能扩展到同一领域、分类或模式区域内的多个相关文档，当变更是跨领域的时候。

除非用户明确要求广泛扫描，否则不要不带参数调用 `ce:compound-refresh`。

始终先捕获新学习。刷新是有针对性的维护后续步骤，不是文档化的先决条件。

### Discoverability Check

在学习文档写入并做出刷新决定后，检查项目的指令文件是否会引导智能体在开始处理已记录区域之前发现并搜索 `docs/solutions/`。这一步每次都运行 —— 只有当智能体能找到知识库时，它才会产生复利价值。

1. 识别存在哪些根级指令文件（AGENTS.md、CLAUDE.md 或两者）。读取文件并确定哪个包含有实质内容 —— 一个文件可能只是 shim，通过 `@`-引用另一个文件（例如 `CLAUDE.md` 只包含 `@AGENTS.md`，反之亦然）。有实质内容的文件是评估和编辑目标；忽略 shim。如果两个文件都不存在，完全跳过此检查。
2. 评估阅读指令文件的智能体是否能学到三件事：
   - 存在一个可搜索的已记录解决方案知识库
   - 足够的结构信息以有效搜索（分类组织、YAML frontmatter 字段如 `module`、`tags`、`problem_type`）
   - 何时搜索它（在实现功能、调试问题或在已记录区域做决策之前 —— 学习可能涵盖 bug、最佳实践、工作流模式或其他机构知识）

   这是语义评估，不是字符串匹配。信息可以出现在架构章节的一行中、gotchas 章节的 bullet 中、分散在多个地方，或者从未使用确切的 `docs/solutions/` 路径来表达。使用判断力 —— 如果一个智能体在阅读文件后会合理地发现并愿意使用知识库，则检查通过。

3. 如果精神已经满足，无需操作 —— 继续。
4. 如果没有：
   a. 根据文件现有的结构、语调和密度，确定在哪里自然地提及。在创建新章节之前，检查信息是否可以作为最接近相关章节的单行 —— 架构树、目录列表、文档章节或约定块。添加到现有章节的一行几乎总是比新章节更好。只有当文件有清晰的章节结构且没有任何 remotely 相关的内容时，才作为最后手段添加新章节。
   b. 起草最小的补充，传达这三件事。匹配文件现有的风格和密度。补充应描述知识库本身，而非插件 —— 没有插件的智能体仍然应该能从中发现价值。

      保持语调信息性，而非命令式。将时机表达为描述而非指令 —— "在已记录区域实现或调试时相关" 而非 "在实现或调试前检查"。像 "always search before implementing" 这样的命令式指令会在工作流已包含专用搜索步骤时导致冗余读取。目标是意识：智能体知道这个文件夹存在以及里面有什么，然后自行判断何时查阅它。

      校准示例（不是模板 —— 根据文件调整）：

      当已有目录列表或架构章节时 —— 添加一行：
      ```
      docs/solutions/  # 过去问题的已记录解决方案（bug、最佳实践、工作流模式），按分类组织并带有 YAML frontmatter（module、tags、problem_type）
      ```

      当文件中没有自然契合点时 —— 一个小章节是合适的：
      ```
      ## Documented Solutions

      `docs/solutions/` —— 过去问题的已记录解决方案（bug、最佳实践、工作流模式），按分类组织并带有 YAML frontmatter（`module`、`tags`、`problem_type`）。在已记录区域实现或调试时相关。
      ```
   c. 在 full 模式中，向用户解释这为什么重要 —— 在此仓库中工作的智能体（包括新会话、其他工具或没有插件的协作者）不会知道检查 `docs/solutions/`，除非指令文件将其呈现出来。展示建议的更改以及它将放在哪里，然后使用平台的阻塞式提问工具（Claude Code 中的 `AskUserQuestion`、Codex 中的 `request_user_input`、Gemini 中的 `ask_user`）获取同意后再进行编辑。如果没有提问工具可用，展示提案并等待用户回复。在 lightweight 模式中，输出一行注释并继续

### Phase 3: Optional Enhancement

**在继续之前等待 Phase 2 完成。**

<parallel_tasks>

根据问题类型，可选地调用专业智能体审查文档：

- **performance_issue** -> `compound-engineering:review:performance-oracle`
- **security_issue** -> `compound-engineering:review:security-sentinel`
- **database_issue** -> `compound-engineering:review:data-integrity-guardian`
- 任何代码密集型问题 -> 始终运行 `compound-engineering:review:code-simplicity-reviewer`，并额外运行与仓库主技术栈匹配的 kieran reviewer：
  - Ruby/Rails -> 也运行 `compound-engineering:review:kieran-rails-reviewer`
  - Python -> 也运行 `compound-engineering:review:kieran-python-reviewer`
  - TypeScript/JavaScript -> 也运行 `compound-engineering:review:kieran-typescript-reviewer`
  - 其他技术栈 -> 不需要 kieran reviewer

</parallel_tasks>

---

### Lightweight Mode

<critical_requirement>
**单次生成替代方案 —— 同样的文档，更少的 token。**

此模式完全跳过并行子智能体。编排器在单次生成中完成所有工作，不交叉引用或检测重复，产出同样的解决方案文档。
</critical_requirement>

编排器（主会话）按顺序执行以下所有步骤：

1. **从会话中提取**：从会话历史中识别问题和解决方案。如果 auto memory 目录中存在 MEMORY.md，也读取它 —— 将任何相关笔记作为补充上下文与会话历史一起使用。用 "(auto memory [claude])" 标注任何融入最终文档的 memory 来源内容
2. **分类**：读取 `references/schema.yaml` 和 `references/yaml-schema.md`，然后确定 track（bug vs knowledge）、分类和文件名
3. **写入最小文档**：使用 `assets/resolution-template.md` 中的相应 track 模板，创建 `docs/solutions/[category]/[filename].md`，包含：
   - 带 track 适用字段的 YAML frontmatter
   - Bug track：Problem、根本原因、带关键代码片段的解决方案、一条预防提示
   - Knowledge track：Context、带关键示例的指导、一条适用性说明
4. **跳过专业智能体审查**（Phase 3）以节省上下文

**Lightweight 输出：**
```
✓ 文档完成（lightweight 模式）

已创建文件：
- docs/solutions/[category]/[filename].md

[如果可发现性检查发现指令文件未呈现知识库：]
提示：你的 AGENTS.md/CLAUDE.md 没有向智能体呈现 docs/solutions/ ——
简单提及一下有助于所有智能体发现这些学习文档。

注意：这是以 lightweight 模式创建的。如需更丰富的文档
（交叉引用、详细的预防策略、专业审查），
请在新会话中重新运行 /compound。
```

**不启动子智能体。没有并行任务。只写入一个文件。**

在 lightweight 模式中，重叠检查被跳过（没有 Related Docs Finder 子智能体）。这意味着 lightweight 模式可能会创建与现有文档重叠的文档。这是可以接受的 —— `ce:compound-refresh` 稍后会发现它。只有当存在一个明显的狭窄刷新目标时，才建议 `ce:compound-refresh`。不要从 lightweight 会话扩大到广泛的刷新扫描。

---

## What It Captures

- **Problem symptom**：确切的错误信息、可观察的行为
- **Investigation steps tried**：什么方法没用以及为什么
- **Root cause analysis**：技术解释
- **Working solution**：带代码示例的分步修复
- **Prevention strategies**：未来如何避免
- **Cross-references**：相关 issue 和文档的链接

## Preconditions

<preconditions enforcement="advisory">
  <check condition="problem_solved">
    问题已解决（非进行中）
  </check>
  <check condition="solution_verified">
    解决方案已验证有效
  </check>
  <check condition="non_trivial">
    非琐碎问题（非简单拼写错误或明显错误）
  </check>
</preconditions>

## What It Creates

**有组织的文档：**

- 文件：`docs/solutions/[category]/[filename].md`

**从问题自动检测的分类：**

Bug track:
- build-errors/
- test-failures/
- runtime-errors/
- performance-issues/
- database-issues/
- security-issues/
- ui-bugs/
- integration-issues/
- logic-errors/

Knowledge track:
- best-practices/
- workflow-issues/
- developer-experience/
- documentation-gaps/

## Common Mistakes to Avoid

| ❌ 错误 | ✅ 正确 |
|----------|-----------|
| 子智能体写入 `context-analysis.md`、`solution-draft.md` 等文件 | 子智能体返回文本数据；编排器只写入一个最终文件 |
| 研究和组装并行运行 | 研究完成 -> 然后组装运行 |
| 工作流期间创建多个文件 | 只写入或更新一个解决方案文档：`docs/solutions/[category]/[filename].md`（加上一个可选的小型项目指令文件编辑以提高可发现性） |
| 当现有文档涵盖相同问题时创建新文档 | 检查重叠评估；当重叠度高时更新现有文档 |

## Success Output

```
✓ 文档完成

Auto memory: 2 条相关条目用作补充证据

Subagent Results:
  ✓ Context Analyzer: 识别出 brief_system 中的 performance_issue，分类：performance-issues/
  ✓ Solution Extractor: 3 处代码修复，预防策略
  ✓ Related Docs Finder: 2 个相关 issue
  ✓ Session History: 同一分支上的 3 个先前会话，2 个失败方法被呈现

Specialized Agent Reviews (Auto-Triggered):
  ✓ performance-oracle: 验证了查询优化方法
  ✓ kieran-rails-reviewer: 代码示例符合 Rails 约定
  ✓ code-simplicity-reviewer: 解决方案足够精简

已创建文件：
- docs/solutions/performance-issues/n-plus-one-brief-generation.md

此文档将在未来类似问题发生时可供搜索参考，
涉及 Email Processing 或 Brief System 模块。

What's next?
1. Continue workflow (recommended)
2. Link related documentation
3. Update other references
4. View documentation
5. Other
```

**在显示成功输出后，使用平台的阻塞式提问工具呈现 "What's next?" 选项**（Claude Code 中的 `AskUserQuestion`、Codex 中的 `request_user_input`、Gemini 中的 `ask_user`）。如果没有提问工具可用，展示编号选项并等待用户回复后再继续。不要在用户做出选择前继续工作流或结束本轮。

**替代输出（由于高重叠而更新现有文档时）：**

```
✓ 文档已更新（现有文档已用当前上下文刷新）

检测到重叠：docs/solutions/performance-issues/n-plus-one-queries.md
  匹配维度：problem statement、root cause、solution、referenced files
  操作：用更新的代码示例和预防提示更新了现有文档

已更新文件：
- docs/solutions/performance-issues/n-plus-one-queries.md (added last_updated: 2026-03-24)
```

## The Compounding Philosophy

这创建了一个复利知识系统：

1. 第一次解决 "N+1 query in brief generation" -> 研究（30 分钟）
2. 记录解决方案 -> docs/solutions/performance-issues/n-plus-one-briefs.md（5 分钟）
3. 下次遇到类似问题 -> 快速查找（2 分钟）
4. 知识复利 -> 团队变得更聪明

反馈循环：

```
Build -> Test -> Find Issue -> Research -> Improve -> Document -> Validate -> Deploy
    ↑                                                                      ↓
    └──────────────────────────────────────────────────────────────────────┘
```

**每一份工程工作都应该让后续工作更轻松 —— 而非更困难。**

## Auto-Invoke

<auto_invoke> <trigger_phrases> - "that worked" - "it's fixed" - "working now" - "problem solved" </trigger_phrases>

<manual_override> 使用 /ce:compound [context] 立即记录，无需等待自动检测。 </manual_override> </auto_invoke>

## Output

将最终学习文档直接写入 `docs/solutions/`。

## Applicable Specialized Agents

根据问题类型，这些智能体可以增强文档：

### Code Quality & Review
- **compound-engineering:review:kieran-rails-reviewer**：审查代码示例是否符合 Rails 最佳实践
- **compound-engineering:review:kieran-python-reviewer**：审查代码示例是否符合 Python 最佳实践
- **compound-engineering:review:kieran-typescript-reviewer**：审查代码示例是否符合 TypeScript 最佳实践
- **compound-engineering:review:code-simplicity-reviewer**：确保解决方案代码精简清晰
- **compound-engineering:review:pattern-recognition-specialist**：识别反模式或重复问题

### Specific Domain Experts
- **compound-engineering:review:performance-oracle**：分析 performance_issue 分类的解决方案
- **compound-engineering:review:security-sentinel**：审查 security_issue 解决方案的漏洞
- **compound-engineering:review:data-integrity-guardian**：审查 database_issue 的迁移和查询

### Enhancement & Research
- **compound-engineering:research:best-practices-researcher**：用行业最佳实践丰富解决方案
- **compound-engineering:research:framework-docs-researcher**：链接到框架/库的文档引用

### When to Invoke
- **Auto-triggered**（可选）：智能体可以在文档完成后运行以增强效果
- **Manual trigger**：用户可以在 /ce:compound 完成后调用智能体进行更深入审查

## Related Commands

- `/research [topic]` - 深度调查（搜索 docs/solutions/ 中的模式）
- `/ce:plan` - 规划工作流（引用已记录的解决方案）
