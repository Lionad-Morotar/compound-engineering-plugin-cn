# 插件说明

以下说明适用于在 `plugins/compound-engineering/` 下工作时。
它们是对仓库根目录 `AGENTS.md` 的补充。

# Compound Engineering 插件开发

## 版本控制要求

**重要**：常规 PR 不应为此插件发布新版本。

仓库使用自动发布流程来准备插件发布，包括版本选择和变更日志生成。由于多个 PR 可能在下次发布前合并，贡献者无法从单个 PR 中得知最终发布的版本。

### 贡献者规则

- 在普通功能 PR 中，**不要**手动提升 `.claude-plugin/plugin.json` 的版本。
- 在普通功能 PR 中，**不要**手动提升 `.claude-plugin/marketplace.json` 中的插件版本。
- 在普通功能 PR 中，**不要**在规范的根目录 `CHANGELOG.md` 中切割发布区块。
- 确实需要更新属于实际变更的实质性文档，例如 `README.md`、组件表格、使用说明，或在它们会变得不准确时更新数量统计。

### 提交前检查清单

在提交任何变更之前：

- [ ] `.claude-plugin/plugin.json` 中没有手动提升发布版本
- [ ] `.claude-plugin/marketplace.json` 中没有手动提升发布版本
- [ ] 根目录 `CHANGELOG.md` 中没有手动添加发布条目
- [ ] README.md 中的组件数量已核实
- [ ] README.md 中的表格准确（智能体、命令、skills）
- [ ] plugin.json 的描述与当前数量匹配

### 目录结构

```
agents/
├── review/           # 代码审查智能体
├── document-review/  # 计划和需求文档审查智能体
├── research/         # 研究和分析智能体
├── design/           # 设计和 UI 智能体
└── docs/             # 文档智能体

skills/
├── ce-*/          # 核心工作流 skills（ce:plan、ce:review 等）
└── */             # 所有其他 skills
```

> **注意：** 命令在 v2.39.0 中迁移为 skills。所有以前的
> `/command-name` 斜杠命令现在都位于 `skills/command-name/SKILL.md`
> 下，并在 Claude Code 中完全相同地工作。其他目标平台可能会以不同方式转换或映射这些引用。

## 调试插件 Bug

本插件的开发者也通过市场安装（`~/.claude/plugins/`）来使用它。当开发者报告他们在使用某个 skill 或智能体时遇到的 bug 时，安装的版本可能比仓库中的版本旧。在 `~/.claude/plugins/` 下全局搜索组件名称，并将安装的内容与仓库版本进行 diff。

- **仓库已有修复**：开发者的安装已过时。告诉他们重新安装插件，或使用 `--plugin-dir` 从仓库 checkout 加载 skills。不需要代码变更。
- **两个版本都有 bug**：正常进行修复。

重要：仅仅因为开发者安装的插件可能已过时，旧版本和当前仓库版本都有 bug 也是可能的。正确的做法仍然是修复仓库版本。

## 命令命名约定

**工作流命令**使用 `ce:` 前缀，以明确将其标识为 compound-engineering 命令：
- `/ce:brainstorm` - 在计划之前探索需求和方法
- `/ce:plan` - 创建实现计划
- `/ce:review` - 运行全面的代码审查
- `/ce:work` - 系统地执行工作项
- `/ce:compound` - 记录已解决的问题

**为什么用 `ce:`？** Claude Code 有内置的 `/plan` 和 `/review` 命令。`ce:` 命名空间（compound-engineering 的缩写）可以立即表明这些命令属于本插件。

## Skill 合规检查清单

在添加或修改 skills 时，请验证其是否符合 skill 规范：

### YAML Frontmatter（必需）

- [ ] `name:` 存在且与目录名匹配（小写连字符格式）
- [ ] `description:` 存在且描述**它做什么以及何时使用**（根据官方规范："用图表解释代码。在探索代码工作原理时使用。"）
- [ ] 如果 `description:` 的值包含冒号，则必须用引号括起来（单引号或双引号）——未加引号的冒号会破坏 `js-yaml` 的严格解析，并导致 `install --to opencode/codex` 崩溃。运行 `bun test tests/frontmatter.test.ts` 进行验证。

### 引用文件包含（如果存在 references/ 则必需）

- [ ] 不要使用 markdown 链接如 `[filename.md](./references/filename.md)`——智能体会将其解释为以 CWD 为基准路径的 Read 指令，而 CWD 永远不是 skill 目录，因此会失败
- [ ] **默认：使用反引号路径。** 大多数引用文件应使用反引号路径引用，以便智能体可以按需加载：
  ```
  `references/architecture-patterns.md`
  ```
  这可以保持 skill 精简，避免在加载时膨胀 token 占用。适用于：大型参考文档、路由表目标、代码脚手架、可执行脚本/模板
- [ ] **例外：对小型结构文件使用 `@` 行内包含**，这些文件是 skill 正常运行所必需且行数在 150 行以内（schema、输出契约、子智能体分派模板）。单独一行使用 `@` 文件包含：
  ```
  @./references/schema.json
  ```
  这会相对于 SKILL.md 解析并替换内容，然后模型才能看到。如果文件超过约 150 行，即使总是需要，也优先使用反引号路径
- [ ] 对于智能体需要*执行*的文件（脚本、shell 模板），始终使用反引号路径——`@` 会将脚本作为文本内容行内插入，而不是保持其为可执行文件

### 条件性和晚期序列提取

在触发时加载的 skill 内容会在后续每条消息中携带——每个工具调用、智能体分派和回复。这种携带成本在会话中会不断累积。对于编排大量工具或智能体调用的 skills，当某些区块是条件性的（仅在特定条件下执行）或晚期序列性的（仅在多次先前调用后才需要）并且占 skill 的相当大比例（约 20% 以上）时，将其提取到 `references/` 中。工具/智能体调用越多的 skill，提取应越积极。将提取的区块替换为 1-3 行的存根，说明条件并给出反引号路径引用（例如，"Read `references/deepening-workflow.md`"）。永远不要对提取的区块使用 `@`——它会在加载时行内插入内容，使提取失去意义。

### 写作风格

- [ ] 使用祈使/不定式形式（动词开头的指令）
- [ ] 避免第二人称（"you should"）——使用客观语言（"To accomplish X, do Y"）

### 跨平台用户交互

- [ ] 当 skill 需要向用户提问时，指示使用平台的阻塞式提问工具，并列出已知的等效工具（Claude Code 中的 `AskUserQuestion`、Codex 中的 `request_user_input`、Gemini 中的 `ask_user`）
- [ ] 为没有提问工具的环境包含回退方案（例如，列出编号选项并等待用户回复后再继续）

### 跨平台任务跟踪

- [ ] 当 skill 需要创建或跟踪任务时，描述意图（例如，"create a task list"）并列出已知的等效工具（Claude Code 中的 `TaskCreate`/`TaskUpdate`/`TaskList`、Codex 中的 `update_plan`）
- [ ] 不要引用 `TodoWrite` 或 `TodoRead`——这些是已被 `TaskCreate`/`TaskUpdate`/`TaskList` 取代的旧版 Claude Code 工具
- [ ] 当 skill 分派子智能体时，优先并行执行，但也要为不支持并行分派的平台包含顺序回退方案

### Skill 中的脚本路径引用

- [ ] 在 bash 代码块中，使用相对路径引用同位置的脚本（例如，`bash scripts/my-script ARG`）——而不是 `${CLAUDE_PLUGIN_ROOT}` 或其他平台特定的变量
- [ ] 所有平台都会将脚本路径解析为相对于 skill 目录的路径；不需要环境变量前缀
- [ ] 使用反引号路径引用脚本（例如，`` `scripts/my-script` ``），以便智能体可以定位它；不需要 markdown 链接，因为 bash 代码块已经提供了调用方式

### 跨平台引用规则

本插件编写一次，然后转换为其他智能体平台。命令和智能体在转换期间会被转换，但 `plugin.skills` 通常几乎原样复制。

- [ ] 因此，命令或智能体内容中的斜杠引用在指向真实已发布命令时是可以接受的；目标特定的转换可以重新映射它们。
- [ ] 在直接传递的 `SKILL.md` 中，不要假设斜杠引用会被另一个平台重新映射。按照 skill 被原样复制后仍然有意义的方式来编写引用。
- [ ] 当一个 skill 引用另一个 skill 时，优先使用语义化措辞，例如 "load the `document-review` skill"，而不是斜杠语法。
- [ ] 仅在引用实际的已发布命令或工作流（如 `/ce:work` 或 `/ce:compound`）时才使用斜杠语法。

### 智能体和 Skill 中的工具选择

探索代码库的智能体和 skills 必须优先使用原生工具而非 shell 命令。

原因：重度依赖 shell 的探索会在子智能体工作流中引发不必要的权限提示；原生文件搜索、内容搜索和文件读取工具可以避免这一点。

- [ ] 永远不要指示智能体通过 shell 使用 `find`、`ls`、`cat`、`head`、`tail`、`grep`、`rg`、`wc` 或 `tree` 进行常规文件发现、内容搜索或文件读取
- [ ] 按能力类别描述工具，并附带平台提示——例如，"Use the native file-search/glob tool (e.g., Glob in Claude Code)"——而不仅仅是 Claude Code 特定的工具名称
- [ ] 当 shell 是唯一选择时（例如 `ast-grep`、`bundle show`、git 命令），一次只指示一个简单的命令——不要动作链（`cmd1 && cmd2`、`cmd1 ; cmd2`）和错误抑制（`2>/dev/null`、`|| true`）。if/while 守卫中的布尔条件（`[ -n "$X" ] || [ -n "$Y" ]`）是可以的——这是正常的条件逻辑，不是动作链。简单的管道（例如 `| jq .field`）和输出重定向（例如 `> file`）在不掩盖失败的情况下是可以接受的
- [ ] **预解析例外：** `!` 反引号预解析命令在 skill 加载时运行，而不是在智能体运行时。它们可以使用链式（`&&`、`||`）、错误抑制（`2>/dev/null`）和回退哨兵（例如 `|| echo '__NO_CONFIG__'`）来为模型生成一个干净、可解析的值。这是环境探测（CLI 可用性、配置文件读取）的首选模式，否则这些探测将需要在运行时使用链式 shell 调用。示例：`` !`command -v codex >/dev/null 2>&1 && echo "AVAILABLE" || echo "NOT_FOUND"` ``
- [ ] 当原生工具可以胜任时，不要为常规探索编码 shell 方案；而是编码意图和首选工具类别
- [ ] 对于仅 shell 的工作流（例如 `gh`、`git`、`bundle show`、项目 CLI），当命令简单、任务范围明确且没有链式组合时，显式命令示例是可以接受的

### 向子智能体传递参考资料

当 skill 编排需要代码库参考资料的子智能体时，优先传递文件路径而非文件内容。子智能体只读取它需要的内容。对于小型、静态的完整消费内容（例如 50 行以内的 JSON schema），传递内容是可以的。

### 子智能体权限模式

在分派子智能体时，**除非 skill 明确需要特定模式（例如计划审批工作流的 `mode: "plan"`），否则省略 `mode` 参数**。传递 `mode: "auto"` 或任何其他值会覆盖用户配置的权限设置（例如其用户级配置中的 `bypassPermissions`），这对于常规子智能体分派永远不是预期行为。省略 `mode` 可以让用户自己的 `defaultMode` 设置生效。

### 从 Skills 中读取配置文件

插件配置位于仓库根目录的 `.compound-engineering/config.local.yaml`。该文件被 gitignore（机器本地设置），这带来了两个陷阱：

1. **路径解析：** 永远不要相对于 CWD 读取配置——用户可能从子目录调用 skill。始终从仓库根目录解析。在预解析命令中，使用 `git rev-parse --show-toplevel` 查找根目录。

2. **Worktrees：** 被 gitignore 的文件是按 worktree 的。在主 checkout 中创建的配置文件在 worktrees 中不存在。读取配置时，如果当前 worktree 中缺少该文件，请回退到主仓库根目录：
   ```
   !`cat "$(git rev-parse --show-toplevel 2>/dev/null)/.compound-engineering/config.local.yaml" 2>/dev/null || cat "$(dirname "$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null)")/.compound-engineering/config.local.yaml" 2>/dev/null || echo '__NO_CONFIG__'`
   ```
   第一个 `cat` 尝试当前 worktree 根目录。第二个从 `git-common-dir` 推导出主仓库根目录作为回退。在常规（非 worktree）checkout 中，两个路径是相同的。

如果两个路径都没有该文件，则回退到默认值——永远不要因缺少配置而失败或阻塞。

### 快速验证命令

```bash
# 检查损坏的 markdown 链接引用（应该没有返回）
grep -E '\[.*\]\(\./references/|\[.*\]\(\./assets/|\[.*\]\(references/|\[.*\]\(assets/' skills/*/SKILL.md

# 检查 description 格式 - 应该描述 what + when
grep -E '^description:' skills/*/SKILL.md
```

## 添加组件

- **新 skill：** 创建 `skills/<name>/SKILL.md`，包含必需的 YAML frontmatter（`name`、`description`）。引用文件放在 `skills/<name>/references/` 中。在 `README.md` 的相应类别表格中添加该 skill 并更新 skill 数量。
- **新 agent：** 创建 `agents/<category>/<name>.md`，包含 frontmatter。类别：`review`、`document-review`、`research`、`design`、`docs`、`workflow`。在 `README.md` 中添加该智能体并更新智能体数量。

## Beta Skills

Beta skills 使用 `-beta` 后缀和 `disable-model-invocation: true` 来防止意外自动触发。命名、验证和晋升规则请参见 `docs/solutions/skill-design/beta-skills-framework.md`。

### Stable/Beta 同步

在修改一个带有 `-beta` 对应版本的 skill（或反之）时，始终检查另一个版本，并在提交前**明确说明你的同步决定**——例如，"Propagated to beta — shared test guidance" 或 "Not propagating — this is the experimental delegate mode beta exists to test."。同步到两者、仅稳定版、仅 beta 版都是有效的结果。目标是经过深思熟虑的推理，而不是默认规则。

## 文档

详细的版本控制工作流请参见 `docs/solutions/plugin-versioning-requirements.md`。
