---
date: 2026-03-25
topic: config-storage-redesign
---

# 配置与工作树安全存储重构

## 问题框架

当前分支改进了 `/ce-doctor` 和 `/ce-setup`，但仍假设了两个不成立的基础：

1. 插件状态存储在仓库内的 `.context/compound-engineering/` 或 `todos/` 下，这在跨 git worktree 和 Conductor 管理的并行检出中会失效。
2. 旧版插件流程写入了 `compound-engineering.local.md`，仓库中仍有部分地方引用它，但 main 分支已不再将 review-agent 选择视为活跃的设置关注点。任何新的仓库/用户级配置系统都不应复活该已移除的模型。

这项工作比依赖设置本身更广泛。它需要一个统一的模型来覆盖：

- 用户级默认值
- 仓库级覆盖
- 机器本地覆盖
- 工作树安全的持久存储
- setup 和 doctor 行为
- 当前硬编码了 `compound-engineering.local.md` 或 `.context/compound-engineering/...` 的 skill 说明、文档和测试

本文档术语：

- `user_state_dir` = 用户级 Compound Engineering 目录，默认 `~/.compound-engineering`
- `repo_state_dir` = 仓库本地 Compound Engineering 目录，位于 `<repo>/.compound-engineering`
- 按项目存储路径 = `<user_state_dir>/projects/<project-slug>/`

## 整合说明

本文档是设置、配置和工作树安全存储工作的活跃整合需求文档。它取代了早期的 setup-dependency-management 和 todo-path-consolidation 头脑风暴文档，并纳入了并行 `gwangju` 工作区中的外部工作树安全存储草稿。

它改变了两个早期工作的方向：

- 依赖管理工作仍在范围内，但 `/ce-setup` 不能再写入 `compound-engineering.local.md`；任何保留下来的 YAML 配置都是可选且极简的。
- todo 路径整合工作被主目录存储取代。持久化 todo 文件的双读迁移逻辑仍然重要，但 `.context/compound-engineering/todos/` 不再是最终状态。

## 需求

- R1. 本工作引入的任何新插件配置必须使用 `repo_state_dir` 下的纯 YAML 文件，具体为 `config.yaml` 和 `config.local.yaml`。配置是数据，不是 markdown 文档。
- R2. 配置必须支持三层级联，优先级为 `local > project > global`，按 key 首次命中生效：
  - `<user_state_dir>/config.yaml`
  - `<repo_state_dir>/config.yaml`
  - `<repo_state_dir>/config.local.yaml`
- R3. 配置模型必须仅持久化真正需要持久存储的活跃插件级行为，从规划后可能仍需要的最小兼容性元数据开始。`user_state_dir` 下的确定性路径推导是运行时逻辑，不是配置数据。
- R4. 新配置模型不得重新引入已移除的 review-agent 选择或 review-context 存储行为。评审者选择现在在 `/ce:review` 中是自动的，项目特定指导应放在 `CLAUDE.md` 或 `AGENTS.md` 中，而非插件管理的配置文件。
- R5. YAML 配置结构可以重组 key（例如将 review 相关设置归入 `review` 对象），但任何此类重构必须一致地应用于所有读取或写入配置的 skill、文档和测试。
- R6. 新配置格式必须仅包含插件判断是否需要再次运行 `/ce-setup` 所需的最小兼容性元数据。
- R7. 兼容性检查不能仅依赖插件语义版本。如果需要显式版本控制，优先使用单一的 setup 或配置契约版本号，回答实际问题"是否需要重新运行 `/ce-setup`？"可选的诊断元数据可以单独存储，但需求不应假设需要多个独立的版本计数器，除非规划证明它们必要。
- R8. `/ce-setup` 必须将旧版 `compound-engineering.local.md` 视为过时。如果现存的 CE 契约仍需要机器本地持久状态，`/ce-setup` 可以写入 `repo_state_dir/config.local.yaml`；否则不应为了镜像确定性运行时路径推导而虚构存储值。由于旧版文件不再包含任何有效的第一类 CE 设置，`/ce-setup` 应说明它已过时，并在清理过程中删除它，而不是尝试语义迁移。
- R9. `/ce-setup` 必须是执行配置清理和任何剩余兼容性迁移的规范入口。该流程应可安全地重复运行，并至少处理以下情况：
  - 旧版 `compound-engineering.local.md` 存在且尚无仓库本地 CE 文件
  - 旧版 `compound-engineering.local.md` 与 `repo_state_dir/config.local.yaml` 并存
  - 尚无仓库本地 CE 文件，但确定性存储推导仍然有效
- R10. 当旧版 `compound-engineering.local.md` 和新的仓库本地 CE 文件同时存在时，新的 CE 契约具有权威性。`/ce-setup` 应说明旧版文件已过时并删除它，而不是尝试将已移除的设置合并回新模型。

- R11. `AGENTS.md` 必须将配置/存储契约部分定义为标准的 skill 编写准则：每个 skill 都应包含批准的紧凑头部，即使该 skill 当前不消费配置值，也要保持整个插件的一致性。
- R12. 标准配置部分及其说明必须具有跨编码智能体的兼容性。不能假设仅 Claude Code 或仅 Codex 的工具名称、交互模式或权限模型。
- R13. 标准配置部分必须针对速度和执行可靠性进行优化：
  - 优先使用最少数量的读取/工具调用
  - 配置建立后避免不必要的 shell 回退
  - 在平台允许的情况下减少权限提示
  - 措辞简洁，使智能体更可能正确执行
- R14. 可独立调用的、依赖配置或存储的 skill 必须使用一个标准的完整前言，该前言：
  - 优先使用调用方传入的已解析值
  - 确定性解析 `repo_state_dir`、`user_state_dir` 和按项目存储路径
  - 当这些层级存在时，以相同的优先级规则读取 local、project 和 global YAML 层级
  - 在需要迁移或重新运行 `/ce-setup` 时发出警告并引导用户
  - 当无法安全解析规范配置或存储时，以降级行为继续，而不是写入旧版或猜测的回退路径
  `AGENTS.md` 还必须定义并强制执行委托规则：当父 skill 生成需要配置或存储值的 agent 时，父 skill 必须将已解析值传入 agent 提示词，而不是让生成的 agent 重新解析，除非该 agent 是可独立调用的。
- R15. 迁移警告行为必须集中化，而不是在整个插件中重复。一小部分核心入口 skill，包括 `/ce-setup`、 `/ce-doctor`、 `/ce:brainstorm`、 `/ce:plan`、 `/ce:work` 和 `/ce:review`，必须检测仅旧版或冲突的配置状态，并引导用户运行 `/ce-setup` 进行迁移。非核心 skill 不应各自实现自己的迁移流程。
- R16. 核心入口 skill 和 `/ce-doctor` 必须使用兼容性元数据来区分对用户有意义的可操作状态：
  - 尚无新配置
  - 仅旧版或冲突配置存在，需要运行 `/ce-setup` 迁移
  - 新配置存在但低于所需契约，需要重新运行 `/ce-setup`
  - 配置为当前版本，无需重新运行

- R17. 所有持久化插件存储必须在仓库树外解析到 `user_state_dir` 下，`user_state_dir` 的确定使用以下回退链：
  - `$COMPOUND_ENGINEERING_HOME`
  - 当 `XDG_DATA_HOME` 已设置时，`$XDG_DATA_HOME/compound-engineering`
  - `~/.compound-engineering`
- R18. 持久化按项目存储必须位于 `<user_state_dir>/projects/<project-slug>/`，其中 slug 是确定性的，在同一仓库的各 worktree 之间保持稳定。
- R19. 项目身份必须从共享的仓库身份解析，以便同一仓库的所有 worktree 在 `user_state_dir` 下共享相同的按项目存储路径。主要身份来源是 `git rev-parse --path-format=absolute --git-common-dir`，目录安全的 slug 应推导为 `<sanitized-repo-name>-<short-hash>`。非 git 场景必须有确定性回退。
- R20. 标准完整前言必须足以让可独立调用的 skill 确定性解析规范按项目存储路径，而无需 `/ce-setup` 预先将该路径写入配置。
- R21. 读取或写入持久化插件状态的 skill 必须使用 `user_state_dir` 下的按项目存储路径，而非仓库本地的 `.context/compound-engineering/...` 或 `todos/` 路径。
- R22. 持久化 todo 文件必须保留从仓库本地 `todos/` 和 `.context/compound-engineering/todos/` 的旧版读取兼容性，直到它们自然耗尽。新的 todo 写入必须仅进入 `<user_state_dir>/projects/<project-slug>/todos/`。
- R23. 每次运行的 scratch 和运行产物目录无需主动从仓库本地 `.context/compound-engineering/...` 迁移；新写入转移到 `<user_state_dir>/projects/<project-slug>/<workflow>/...`。

- R24. `/ce-doctor` 必须保持为独立入口点，并从依赖/环境检查扩展为同时报告配置和存储健康状态：
  - 已解析的配置层级
  - 已解析的 `user_state_dir`
  - 已解析的 `repo_state_dir`
  - 已解析的按项目存储路径
  - 旧版 `compound-engineering.local.md` 的存在
  - 是否尚无仓库本地 CE 文件
  - 是否需要设置关注（因为旧版文件仍存在或兼容性元数据已过期）
  - 是否需要重新运行 setup（因为存储的兼容性元数据低于所需契约）
  - `.compound-engineering/config.local.yaml` 是否已被安全地 gitignored
- R25. `/ce-doctor` 必须继续使用集中化的依赖注册表，列出已知的 CLI、MCP 支持的能力、相关环境变量、安装指南、分级以及依赖它们的 skill/agent。
- R26. `/ce-doctor` 保持纯信息性。它报告依赖、环境、配置和存储状态，但不安装工具或修改用户配置（诊断除外）。
- R27. `/ce-setup` 必须继续包含本分支中已设计的依赖和环境流程，但其输出和指导必须针对新存储契约和任何存活的 YAML 配置状态，而不虚构技能可以确定性推导的持久化路径值。
- R28. 如果 `.compound-engineering/config.local.yaml` 是存活 CE 契约的一部分且未被安全地 gitignored，`/ce-setup` 必须解释为什么该文件是机器本地的，并提供为其添加适当 `.gitignore` 条目的选项。
- R29. `/ce-setup` 必须按层级展示缺失的可安装依赖，一次提供一项安装并征得用户批准，验证每次安装，并在流程中的适当时机提示相关环境变量。
- R30. 对于同时具有 MCP 和 CLI 路径的依赖，诊断和设置必须首先检测 MCP 可用性，然后检测 CLI 可用性，仅在两者都不满足时才提供 CLI 安装。
- R31. 依赖和环境检查必须在每次运行时重新扫描，而不是依赖持久化的安装状态。

- R32. Skill 内容、文档和测试必须停止将 `.context/compound-engineering/...` 和 `compound-engineering.local.md` 视为稳定契约。
- R33. 配置和存储契约必须保持跨 Claude Code、Codex、Gemini CLI、OpenCode、Copilot 和 Conductor worktree 的工具无关性。这项工作不应引入新的提供商特定配置路径。

## 成功标准

- 用户可以在主检出目录或任何 worktree 中运行 `/ce-setup`，最终得到相同的解析项目存储位置。
- 需要 CE 状态的可独立调用的 skill 可以推导出相同的规范按项目存储路径，而无需 `/ce-setup` 预先将该路径写入配置。
- 使用旧版配置格式的用户获得清晰的迁移路径，通过 `/ce-setup` 完成，无需每个单独的 skill 都自行发明迁移行为。
- 核心 skill 和 `/ce-doctor` 可以在不依赖原始插件语义版本比较或过多不必要的版本计数器的情况下，判断是否需要重新运行 `/ce-setup`。
- Todo 和其他持久化工作产物无需符号链接、git 钩子或手动复制即可跨 worktree 保持可用。
- 拥有仓库本地 todo 文件的现有用户不会失去对未完成工作的访问。
- 旧版 `compound-engineering.local.md` 文件在 `/ce-setup` 简短说明后被清理，不会复活已移除的 review-agent 选择行为。
- `/ce-doctor` 可以在一份报告中同时解释依赖缺口和配置/存储配置错误。
- `/ce-setup` 可以安全地将 `.compound-engineering/config.local.yaml` 纳入 gitignore，而不是仅事后警告。
- 依赖注册表仍然是 `/ce-doctor` 和 `/ce-setup` 的单一事实来源，而不是将依赖元数据分散到多个文档或 skill 中。
- 提供商转换测试和插件文档反映新契约，而非旧的文件/路径名称。

## 范围边界

- 不要在 `/ce-setup` 中添加完整的团队管理编写工作流来跟踪项目配置；读取项目层在范围内，编写项目是单独的工作。
- 不要自动迁移每次运行的 scratch 或历史运行产物出 `.context/compound-engineering/...`。
- 不要在此变更中添加存储垃圾回收或项目目录清理。
- 迁移后不要将 markdown-frontmatter 配置作为长期支持的格式保留；旧版支持仅用于导入/迁移，不支持双写。
- 不要为此功能引入提供商特定的配置目录。
- 未经用户明确批准，不要自动安装依赖。
- 不要将工作扩展到项目依赖管理，如 `bundle install`、`npm install` 或应用特定的环境设置。

## 关键决策

- **主目录存储是持久化的答案：** 仓库本地的 `.context` 对于单一检出的 scratch 来说没问题，但对于共享多 worktree 状态来说是错误的基础原语。
- **纯 YAML 取代旧版 markdown 配置格式：** 如果这项工作引入插件管理的配置，应使用 `repo_state_dir` 中的文件，而不是扩展 `compound-engineering.local.md`。
- **旧版 review 配置不是目标模型：** main 分支已经移除了 setup 管理的评审者选择。新配置系统应聚焦于当前 setup 拥有的状态，如存储和兼容性元数据，而不是在新文件中重现评审者偏好。
- **兼容性元数据应保持最小化：** 仅插件语义版本过于粗糙，但解决方案不是在各处添加版本字段。仅保留回答"是否需要重新运行 `/ce-setup`？"所需的元数据。
- **迁移应有一个所有者：** `/ce-setup` 执行迁移，`/ce-doctor` 报告迁移状态，一小部分入口 skill 发出警告。将迁移逻辑分散到每个 skill 会导致漂移和不一致的用户体验。
- **Todo 迁移值得特殊处理：** 与每次运行的产物不同，todo 文件具有多会话生命周期。过渡期间保留读取兼容性是值得的。
- **标准前言，而非通用提示膨胀：** 对可独立调用的配置/存储消费者使用一个共享的配置加载模式，并让父 skill 将已解析值传递给委托。要求每个 skill 都加载配置，即使它不需要，也会增加携带成本而价值不足。
- **标准部分应放在 AGENTS.md 中：** skill 级别的配置说明应被编码为仓库编写规则，以便未来的 skill 继承相同结构，而不是逐渐偏离。
- **跨智能体和低摩擦措辞很重要：** 配置部分应针对能力类别、最少读取和低提示执行模式进行编写，以便在 Claude Code、Codex、Gemini、OpenCode、Copilot 和 Conductor 上都能良好工作。
- **`/ce-doctor` 和 `/ce-setup` 保持耦合但独立：** doctor 诊断；setup 安装/配置。新架构应深化这种关系，而非取代它。
- **本分支的依赖设计继续沿用：** 注册表驱动的检查、分级安装、环境变量提示和 MCP 优先检测仍在范围内。它们只需要针对新的配置/存储契约。
- **Gitignore 安全是功能的一部分，不是后续跟进：** 如果 `/ce-setup` 将 `.compound-engineering/config.local.yaml` 写入仓库，插件还必须验证用户不会意外提交它。gitignore 规则应针对该机器本地文件，而不是整个 `.compound-engineering/` 目录。

## 依赖 / 假设

- 当前的 `/ce-doctor` 依赖注册表和安装流程仍然是这项工作依赖部分的起点。
- 当前引用 `.context/compound-engineering/...` 或 `compound-engineering.local.md` 的 skill 和文档将需要一次基于清单的更新。
- 断言旧配置名称或旧存储路径的转换器和契约测试是受影响的表面的一部分，不是附带的清理。
- `git worktree` 元数据在正常 git 仓库中可用；规划仍需要定义非 git 场景和边缘情况的确切回退行为。

## 待解决问题

### 推迟到规划阶段

- [影响 R3][技术] 为任何存活的 setup 拥有的配置（如兼容性元数据和未来仍属于插件管理配置的任何 key）选择确切的 YAML 结构。
- [影响 R5][技术] 定义能可靠告诉插件是否需要重新运行 `/ce-setup` 的最小兼容性元数据结构，仅在诊断元数据能实质性改善行为时才添加额外元数据。
- [影响 R15][技术] 决定插件变更何时应提升 setup 或迁移要求，何时应视为向后兼容。
- [影响 R17][技术] 为 git 仓库、链接 worktree 和非 git 目录定义精确的 slug 化和回退算法。
- [影响 R21][技术] 决定旧版 todo 读取兼容性保留多长时间，以及在何处记录最终移除。
- [影响 R13][技术] 建立需要直接加载配置/存储 versus 父 skill 传递值的可独立调用 skill 的清单。
- [影响 R23][技术] 定义配置/存储警告和迁移指导的 doctor 输出格式。
- [影响 R30][需要研究] 盘点所有编码旧配置/存储契约的文档、测试和转换夹具。

## 下一步

-> `/ce:plan` 制定分阶段实施计划，从规范新配置模式和迁移策略开始，然后更新 `/ce-setup` 和 `/ce-doctor`，最后迁移存储消费者和测试。
