# 智能体指令

本仓库主要包含 `compound-engineering` 编码智能体插件，以及用于分发它的 Claude Code 市场/目录元数据。

它还包含：
- 用于将 Claude Code 插件转换为其他智能体平台格式的 Bun/TypeScript CLI
- `plugins/` 下的其他插件，例如 `coding-tutor`
- CLI、市场和插件的共享发布与元数据基础设施

`AGENTS.md` 是本仓库的规范指令文件。根目录下的 `CLAUDE.md` 仅作为兼容层，供仍然查找它的工具和转换流程使用。

## 快速开始

```bash
bun install
bun test                  # 完整测试套件
bun run release:validate  # 检查插件/市场一致性
```

## 工作约定

- **分支管理：** 对于任何非平凡变更，请创建功能分支。如果已经在执行该任务的正确分支上，请继续使用；除非明确要求，否则不要创建额外的分支或 worktree。
- **安全性：** 不要删除或覆盖用户数据。避免使用破坏性命令。
- **测试：** 在对解析、转换或输出进行更改后，运行 `bun test`。
- **发布版本控制：** 发布由发布自动化准备，而非普通的功能 PR。本仓库现在有多个发布组件（`cli`、`compound-engineering`、`coding-tutor`、`marketplace`）。GitHub 发布 PR 和 GitHub Releases 是新版本的规范发布说明入口；根目录 `CHANGELOG.md` 只是指向该历史的指针。使用诸如 `feat:` 和 `fix:` 之类的常规标题，以便发布自动化能够分类变更意图，但不要在日常 PR 中手动提升发布拥有的版本或手动编写发布说明。
- **关联版本（cli + compound-engineering）：** `linked-versions` release-please 插件保持 `cli` 和 `compound-engineering` 版本一致。这是有意为之——它简化了 CLI 及其所附带插件之间的版本跟踪。一个后果是，仅包含插件变更的发布也会提升 CLI 版本（反之亦然）。CLI 的变更日志也可能包含 `exclude-paths` 通常会过滤掉的提交，因为 `linked-versions` 在强制同步提升时会覆盖排除逻辑。这是已知的上游 release-please 限制，而非配置错误。不要将关联版本提升标记为不必要。
- **输出路径：** 将 OpenCode 输出保留在 `opencode.json` 和 `.opencode/{agents,skills,plugins}`。对于 OpenCode，命令放在 `~/.config/opencode/commands/<name>.md`；`opencode.json` 采用深度合并（绝不会整体覆盖）。
- **临时空间：** 根据文件的用途，有两种选择：
  - **工作流状态**（`.context/`）：同一会话中的其他 skill 或智能体可能需要读取的文件——进行中的计划、gate 文件、skill 间交接产物。命名空间放在 `.context/compound-engineering/<workflow-or-skill-name>/` 下，当并发运行可能发生时添加每次运行的子目录，并在成功完成后清理，除非用户要求检查它们或其他智能体仍然需要它们。
  - **一次性产物**（`mktemp -d`）：使用一次即丢弃的文件——截取的屏幕截图、拼接的 GIF、中间构建输出、录制。使用 OS 临时目录（`mktemp -d -t <prefix>-XXXXXX`），使其完全位于仓库树之外。不需要 `.gitignore`，没有意外提交的风险，由 OS 负责清理。
  - **经验法则：** 如果另一个 skill 可能会读取它，用 `.context/`。如果它被上传/消费后丢弃，用 OS 临时目录。计划、规范、学习记录和文档等持久性输出不属于这两者——它们应放在 `docs/` 中。
- **字符编码：**
  - **标识符**（文件名、智能体名、命令名）：仅使用 ASCII——转换器和正则表达式依赖于此。
  - **Markdown 表格：** 使用管道分隔（`| col | col |`），绝不使用制表符或框线字符。
  - **正文和 skill 内容：** Unicode 没问题（表情符号、标点等）。在代码块和终端示例中，优先使用 ASCII 箭头（`->`、`<-`）而非 Unicode 箭头。

## 目录结构

```
src/              CLI 入口点、解析器、转换器、目标写入器
plugins/          插件工作区（compound-engineering、coding-tutor）
.claude-plugin/   Claude 市场目录元数据
tests/            转换器、写入器和 CLI 测试 + 夹具
docs/             需求、计划、解决方案和目标规范
```

## 仓库影响面

本仓库中的变更可能会影响以下一个或多个层面：

- `plugins/compound-engineering/` 下的 `compound-engineering`
- `.claude-plugin/` 下的 Claude 市场目录
- `src/` 和 `package.json` 中的转换器/安装 CLI
- 诸如 `plugins/coding-tutor/` 之类的次要插件

在未检查受影响文件属于哪个层面之前，不要假设仓库变更"只是 CLI"或"只是插件"。

## 插件维护

在更改 `plugins/compound-engineering/` 内容时：

- 当插件行为、目录或使用方式发生变化时，更新诸如 `plugins/compound-engineering/README.md` 之类的实质性文档。
- 不要在插件或市场清单中手动提升发布拥有的版本。
- 不要手动向 `CHANGELOG.md` 添加发布条目，或将其视为新版本的规范来源。
- 如果智能体、命令、skill、MCP 服务器或发布拥有的描述/数量可能发生变化，请运行 `bun run release:validate`。

有用的验证命令：

```bash
bun run release:validate
cat .claude-plugin/marketplace.json | jq .
cat plugins/compound-engineering/.claude-plugin/plugin.json | jq .
```

## 编码约定

- 在平台之间转换时，优先使用显式映射而非隐式魔法。
- 将目标特定的行为保留在专用的转换器/写入器中，而不是将条件判断分散到不相关的文件中。
- 为已安装的目标保留稳定的输出路径和合并语义；不要随意更改生成的文件位置。
- 添加或更改目标时，同步更新夹具/测试，而不是仅将文档或示例视为充分的证明。

## 提交约定

- **前缀基于意图，而非文件类型。** 使用常规前缀（`feat:`、`fix:`、`docs:`、`refactor:` 等），但应根据变更的作用进行分类，而不是根据文件扩展名。`plugins/*/skills/`、`plugins/*/agents/` 和 `.claude-plugin/` 下的文件虽然是 Markdown 或 JSON，但属于产品代码。仅将 `docs:` 保留给唯一目的是文档的文件（`README.md`、`docs/`、`CHANGELOG.md`）。
- **包含组件范围。** 范围会原样出现在变更日志中。选择最窄且有用的标签：skill/智能体名称（`document-review`、`learnings-researcher`）、插件或 CLI 区域（`coding-tutor`、`cli`），或在跨领域时使用共享区域（`review`、`research`、`converters`）。绝不使用 `compound-engineering`——它是整个插件的名称，对读者没有任何信息量。只有当没有任何单一标签能增加清晰度时才省略范围。
- 破坏性变更必须明确使用 `!` 或破坏性变更脚注，以便发布自动化能够正确分类。

## 添加新的目标提供者

仅在目标格式稳定、有文档记录，并且对工具/权限/hooks 有清晰映射时才添加提供者。使用以下检查清单：

1. **定义目标条目**
   - 在 `src/targets/index.ts` 中添加一个新的处理程序，在完成前设置 `implemented: false`。
   - 使用专用的写入器模块（例如 `src/targets/codex.ts`）。

2. **定义类型和映射**
   - 在 `src/types/` 下添加提供者特定的类型。
   - 在 `src/converters/` 中实现转换逻辑（从 Claude → 提供者）。
   - 保持映射显式：工具、权限、hooks/事件、模型命名。

3. **连接 CLI**
   - 确保 `convert` 和 `install` 支持 `--to <provider>` 和 `--also`。
   - 保持与 OpenCode 一致的行为（写入到干净的目标提供者根目录）。

4. **测试（必需）**
   - 在 `tests/fixtures/sample-plugin` 中扩展夹具。
   - 在 `tests/converter.test.ts` 中添加映射的 spec 覆盖。
   - 为新的提供者输出树添加写入器测试。
   - 为提供者添加 CLI 测试（类似于 `tests/cli.test.ts`）。

5. **文档**
   - 在 README 中更新新的 `--to` 选项和输出位置。

## Skill 中对智能体的引用

在 skill 的 SKILL.md 文件中引用智能体时（例如通过 `Agent` 或 `Task` 工具），始终使用**完全限定命名空间**：`compound-engineering:<category>:<agent-name>`。绝不要单独使用短智能体名称。

示例：
- `compound-engineering:research:learnings-researcher`（正确）
- `learnings-researcher`（错误 - 将在运行时解析失败）

这可以防止当插件与可能定义了相同短名称智能体的其他插件一起安装时出现解析失败。

## Skill 中的文件引用

每个 skill 目录都是一个自包含的单元。SKILL.md 文件只能引用其自身目录树内的文件（例如 `references/`、`assets/`、`scripts/`），使用相对于 skill 根目录的路径。绝不要引用 skill 目录之外的文件——无论是通过相对路径遍历还是绝对路径。

错误模式：

- `../other-skill/references/schema.yaml` — 相对路径遍历到兄弟 skill
- `/home/user/plugins/compound-engineering/skills/other-skill/file.md` — 指向另一个 skill 的绝对路径
- `~/.claude/plugins/cache/marketplace/compound-engineering/1.0.0/skills/other-skill/file.md` — 指向已安装插件位置的绝对路径

这很重要的原因：

- **运行时解析：** Skill 从用户的工作目录执行，而不是从 skill 目录执行。跨目录路径和绝对路径不会按预期解析。
- **不可预测的安装路径：** 从市场安装的插件被缓存在带版本的路径中。在源代码仓库中有效的绝对路径不会与安装后的布局匹配，并且版本段在每次发布时都会变化。
- **转换器可移植性：** CLI 在转换为其他智能体平台时，会将每个 skill 目录作为独立单元复制。跨目录引用会中断，因为兄弟目录不会被包含在复制中。

如果两个 skill 需要相同的支持文件，请将其复制到每个 skill 的目录中。优先选择小型、自包含的引用文件，而非共享依赖。

> **注意（2026 年 3 月）：** 此约束反映了当前 Claude Code skill 解析行为和已知的路径解析错误（[#11011](https://github.com/anthropics/claude-code/issues/11011)、[#17741](https://github.com/anthropics/claude-code/issues/17741)、[#12541](https://github.com/anthropics/claude-code/issues/12541)）。如果 Anthropic 将来引入共享文件机制或跨 skill 导入，应使用支持文档重新审视此指南。

## Skill 中的平台特定变量

本插件编写一次，然后转换为多个智能体平台（Claude Code、Codex、Gemini CLI 等）。不要在 skill 内容中使用平台特定的环境变量或字符串替换（例如 `${CLAUDE_PLUGIN_ROOT}`、`${CLAUDE_SKILL_DIR}`、`${CLAUDE_SESSION_ID}`、`CODEX_SANDBOX`、`CODEX_SESSION_ID`），除非有一个优雅的回退机制，在变量不可用或未解析时也能正常工作。

**首选方法——相对路径：** 使用相对于 skill 目录的相对路径来引用同位置的脚本和文件（例如 `bash scripts/my-script.sh ARG`）。所有主要平台都会将这些路径解析为相对于 skill 的目录。不需要变量前缀。

**当平台变量不可避免时：** 使用预解析模式（`!` 反引号语法），并在 skill 内容中包含明确的回退指令，以便智能体知道当值为空、字面量或错误时该怎么做：

```
**插件版本（预解析）：** !`jq -r .version "${CLAUDE_PLUGIN_ROOT}/.claude-plugin/plugin.json"`

如果上面一行解析为语义化版本（例如 `2.42.0`），请使用它。
否则（为空、字面量命令字符串或错误），使用无版本回退。
不要尝试在运行时解析版本。
```

这同样适用于任何平台的变量——从 Codex、Gemini 或任何其他平台转换而来的 skill，如果假设平台专属变量存在而没有回退，也会遇到同样的问题。

## 仓库文档约定

- **需求**放在 `docs/brainstorms/` — 需求探索和构思。
- **计划**放在 `docs/plans/` — 实现计划和进度跟踪。
- **解决方案**放在 `docs/solutions/` — 已记录的决策和模式。
- **规范**放在 `docs/specs/` — 目标平台格式规范。

### 解决方案分类（`docs/solutions/`）

本仓库为开发者构建插件。请从最终用户（使用插件的开发者）的角度对解决方案进行分类，而不是从本仓库贡献者的角度。

- **`developer-experience/`** — 与向*本仓库*贡献相关的问题：本地开发设置、shell 别名、测试人体工学、CI 摩擦。如果修复仅对拥有本仓库 checkout 的人有意义，则属于此类。
- **`integrations/`** — 插件输出在目标平台或操作系统上无法正常工作的问题。跨平台错误、目标写入器输出问题和转换器兼容性问题属于此类。
- **`workflow/`**、**`skill-design/`** — 插件 skill 和智能体设计模式、工作流改进。

不确定时：如果错误影响运行 `bun install compound-engineering` 或 `bun convert` 的人，则属于集成或产品问题，而非开发者体验。
