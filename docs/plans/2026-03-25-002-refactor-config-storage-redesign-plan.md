---
title: "refactor: 为 compound-engineering 重新设计配置与工作树安全存储"
type: refactor
status: active
date: 2026-03-25
deepened: 2026-03-25
origin: docs/brainstorms/2026-03-25-config-storage-redesign-requirements.md
---

# 重新设计 Config 与工作树安全存储

## 概述

用双作用域状态模型替换旧版仓库本地配置和存储假设：

- `user_state_dir` 用于用户级 CE 状态和每个项目的持久存储
- `repo_state_dir` 用于仓库本地 CE 配置

本工作保留已在该分支上添加的新 `/ce-doctor` + `/ce-setup` 依赖流程，但将其指向新的状态契约，并将持久插件状态从 `.context/compound-engineering/...` 和 `todos/` 中迁移出来。

## 问题框架

当前插件仍将仓库本地的 `.context/compound-engineering/...` 和旧版 `compound-engineering.local.md` 视为稳定的运行时契约。这在 git worktree 中会失效，使设置迁移未定义，并将旧假设泄漏到文档、测试和转换器 fixture 中。Main 分支也已移除了设置管理的审阅者选择，因此本次重构不能在新配置文件中重新创建该模式。（参见来源：`docs/brainstorms/2026-03-25-config-storage-redesign-requirements.md`）

## 需求追溯

- R1-R10. 在 `repo_state_dir` 下引入 YAML 配置，保持兼容性元数据最小化，并让 `/ce-setup` 成为旧配置唯一迁移所有者。
- R11-R16. 在 `AGENTS.md` 中将标准配置/存储契约部分成文化，保持跨智能体和低摩擦，并将迁移警告集中在核心入口 skill 和 `/ce-doctor` 中。
- R17-R23. 在 `user_state_dir/projects/<project-slug>/` 下解析持久 CE 状态，保留旧版 todo 读取，并将未来的持久写入移至该处。
- R24-R31. 围绕新的配置/存储契约扩展 `/ce-doctor` 和 `/ce-setup`，同时保留注册表驱动的依赖流程和全新扫描。
- R32-R33. 从 skill、测试和转换器表面移除旧配置/存储契约，不引入提供商特定的路径。

## 范围边界

- 不要将审阅智能体选择或审阅上下文存储重新引入插件管理的配置。
- 不要主动将历史每次运行的临时目录从仓库本地 `.context/compound-engineering/...` 迁移出去。
- 不要为孤立的项目目录添加垃圾回收或修剪机制。
- 不要将 `compound-engineering.local.md` 长期保留为双写格式；仅将其视为旧版迁移输入。
- 不要将工作扩展到项目依赖管理（如 `bundle install`）、应用设置或团队编写的配置工作流之外，仅限于铺设仓库本地配置结构。

## 背景与研究

### 相关代码和模式

- [plugins/compound-engineering/skills/ce-setup/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-setup/SKILL.md) 现在仅专注于依赖设置；审阅智能体配置已在 main 上移除。
- [plugins/compound-engineering/skills/ce-doctor/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-doctor/SKILL.md) 和 [plugins/compound-engineering/skills/ce-doctor/scripts/check-health](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-doctor/scripts/check-health) 已提供共享诊断表面和脚本优先依赖检查。
- [plugins/compound-engineering/skills/ce-brainstorm/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-brainstorm/SKILL.md)、[plugins/compound-engineering/skills/ce-plan/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-plan/SKILL.md) 和 [plugins/compound-engineering/skills/ce-work/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-work/SKILL.md) 是目前缺少任何共享迁移警告契约的具体核心入口 skill。
- [plugins/compound-engineering/skills/todo-create/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/todo-create/SKILL.md)、[plugins/compound-engineering/skills/todo-triage/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/todo-triage/SKILL.md) 和 [plugins/compound-engineering/skills/todo-resolve/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/todo-resolve/SKILL.md) 编码了当前 todo 路径契约和旧版排空语义。
- [plugins/compound-engineering/skills/ce-review/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-review/SKILL.md)、[plugins/compound-engineering/skills/feature-video/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/feature-video/SKILL.md) 和 [plugins/compound-engineering/skills/deepen-plan/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/deepen-plan/SKILL.md) 仍是硬编码 `.context/compound-engineering/...` 的最高信号每次运行产物消费者。
- 转换器/测试表面仍在 [tests/converter.test.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/tests/converter.test.ts)、[tests/codex-converter.test.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/tests/codex-converter.test.ts)、[tests/copilot-converter.test.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/tests/copilot-converter.test.ts)、[tests/pi-converter.test.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/tests/pi-converter.test.ts)、[tests/review-skill-contract.test.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/tests/review-skill-contract.test.ts)、[src/utils/codex-agents.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/src/utils/codex-agents.ts) 和 [src/converters/claude-to-pi.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/src/converters/claude-to-pi.ts) 中编码旧契约。
- [docs/solutions/skill-design/beta-skills-framework.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/docs/solutions/skill-design/beta-skills-framework.md) 是一篇活跃的解决方案文档，仍引用旧配置契约，因此文档清理不能仅限于测试和插件 README。
- 仓库级指令表面位于 [AGENTS.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/AGENTS.md) 和 [plugins/compound-engineering/AGENTS.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/AGENTS.md)。

### 机构经验

- [docs/solutions/skill-design/compound-refresh-skill-improvements.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/docs/solutions/skill-design/compound-refresh-skill-improvements.md)：保持 skill 指令平台无关，避免硬编码工具名，优先使用专用文件工具而非 shell 探索以减少提示词。
- [docs/solutions/workflow/todo-status-lifecycle.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/docs/solutions/workflow/todo-status-lifecycle.md)：todo 状态是负载承载的；任何路径迁移都必须保留 pending/ready/complete 流程，而不是扁平化它。
- [docs/solutions/codex-skill-prompt-entrypoints.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/docs/solutions/codex-skill-prompt-entrypoints.md)：复制的 `SKILL.md` 内容通常大部分原样传递，因此 skill 措辞必须在无需目标特定重写假设的情况下保持有意义。

### 外部参考

- 无。仓库已包含本次规划所需的足够当前模式。

## 关键技术决策

- **状态词汇保留两个命名目录。** 使用 `user_state_dir` 和 `repo_state_dir`，将每个项目的存储路径视为派生子路径 `<user_state_dir>/projects/<project-slug>/`，而不是命名第三个根目录。
- **所有 skill 统一使用标题加选择性前言。** 每个 skill 都带有一个紧凑的配置/存储标题，使词汇和回退行为保持一致。只有独立可调用、诊断配置状态或读/写持久 CE 状态的 skill 才携带完整的配置解析前言。父 skill 将解析后的值传递给派生的子智能体，除非子智能体本身也是独立可调用的。
- **不恢复旧版审阅配置。** `compound-engineering.local.md` 仅是废弃的清理输入。任何幸存的 YAML 配置应仅存储真正的持久 CE 状态，如最小兼容性元数据，而不是运行时可以确定性推导的值。
- **迁移状态以用户行动为导向。** 运行时只需要区分四种实际状态：尚无新配置、存在需要迁移的旧版/冲突配置、需要重新运行 `/ce-setup` 的过时兼容性契约、当前配置。除非执行发现用户可见差异需要不同的修复，否则不要拆分 "迁移版本" 和 "设置版本"。
- **让 `/ce-setup` 成为迁移状态的唯一写入者。** `/ce-doctor` 诊断，入口 skill 警告，但只有 `/ce-setup` 协调旧版和新配置。
- **将路径推导视为运行时契约，而非持久配置。** 独立可调用的配置/存储消费者应直接从标准前言推导 `user_state_dir`、`repo_state_dir` 和每个项目路径。`/ce-setup` 不应预写派生的每个项目路径以使后续 skill 工作。
- **将项目身份视为共享存储保证。** 每个项目路径必须从共享的仓库身份解析，而不是当前 checkout 身份。使用 `git rev-parse --path-format=absolute --git-common-dir` 作为主要身份来源，以便链接的 worktree 映射到同一个 CE 项目。将目录 slug 推导为 `<sanitized-repo-name>-<short-hash>`，其中仓库名来自 `${git_common_dir%/.git}` 的 basename，哈希来自完整绝对路径 `git_common_dir`。如果无法解析 git 身份，执行可以使用确定性绝对路径回退，但 worktree 安全路径必须是默认契约。
- **缺失 CE 状态时降级而非阻塞。** 核心入口 skill 应发出简短的迁移警告并指向 `/ce-setup`，但默认情况下缺失的 CE 配置或存储不应阻塞主工作流。完整前言 skill 应在可能时推导规范路径，否则本地降级：不要写入旧版或猜测的回退路径，报告无法持久化的内容，并在主任务仍然安全可完成时继续。
- **保留 todo 迁移语义，而非每次运行产物历史。** Todo 在排空期间保留双读兼容性；每次运行产物目录仅改变未来的写入。
- **保持一条活跃的规划链。** 当前操作表面应直接采用新契约，早期的设置/todo 需求和规划文档应并入本计划，而不是作为相互竞争的活跃指导留下。
- **对现在具有操作重要性的提示词表面使用契约测试。** 现有转换器和审阅契约测试已经验证提示文本；添加 setup/ce-doctor 或存储聚焦的契约覆盖，而不是仅依赖手动检查。

## 待解决问题

### 规划中已解决

- **本计划是否应假设审阅智能体配置仍然存在？** 否。Main 已经移除了设置管理的审阅者选择，因此本次重构不能重新创建它。
- **存储词汇是否应保留命名的项目根变量？** 否。使用 `user_state_dir` 和 `repo_state_dir`；直接引用 `<user_state_dir>/projects/<project-slug>/`。
- **每个项目的 slug 如何推导？** 使用 `git rev-parse --path-format=absolute --git-common-dir` 的共享 git 身份，然后推导一个人类可读的目录安全 slug 为 `<sanitized-repo-name>-<short-hash>`。这有意在同一个仓库的链接 worktree 之间保持稳定，在不同克隆之间有意不同。
- **哪些 skill 应携带迁移警告？** 具体警告表面为 [plugins/compound-engineering/skills/ce-setup/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-setup/SKILL.md)、[plugins/compound-engineering/skills/ce-doctor/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-doctor/SKILL.md)、[plugins/compound-engineering/skills/ce-brainstorm/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-brainstorm/SKILL.md)、[plugins/compound-engineering/skills/ce-plan/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-plan/SKILL.md)、[plugins/compound-engineering/skills/ce-work/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-work/SKILL.md) 和 [plugins/compound-engineering/skills/ce-review/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-review/SKILL.md)。非核心 skill 仅在独立可调用且确实需要配置或持久存储时才继承该契约。
- **每个旧引用都应重写吗？** 否。活跃文档和测试应采用新契约。历史需求/计划应保留以维持可追溯性，仅在其可能被误认为当前运行时指导时才添加注释。
- **需要外部研究吗？** 否。仓库已包含相关的提示词、转换器和生命周期模式。

### 推迟到实施阶段

- **兼容性元数据形状：** 本计划假设最小兼容性契约，但执行应最终确定这是单个修订键还是小型结构化对象，一旦周围的提示文本更新完成。
- **共享引用产物 vs. 仅 AGENTS 措辞：** 本计划假设 `AGENTS.md` 是配置/存储契约部分的主要来源。执行可以决定是否单独的引用文件能实质减少重复。

## 高层技术设计

> *这说明了预期方法，是供审阅的方向性指导，而非实施规范。实施智能体应将其视为上下文，而非要复制的代码。*

```text
user_state_dir/
  config.yaml                      # 可选的全局默认值 / 兼容性状态（如需要）
  projects/
    <project-slug>/
      todos/
      ce-review/<run-id>/
      deepen-plan/<run-id>/
      feature-video/<run-id>/
      ...

<repo>/repo_state_dir/
  config.yaml                      # 可选的跟踪仓库级 CE 配置（预留/未来）
  config.local.yaml                # 可选的机本机 CE 配置；gitignore 此文件，而非整个目录

解析流程：
1. 将 repo_state_dir 解析为 `<repo>/.compound-engineering`
2. 从记录的回退链解析 user_state_dir
3. 在 user_state_dir/projects/<project-slug>/ 下推导每个项目路径
4. 仅在需要且存在时读取配置层
5. 如果兼容性或迁移状态过时，将用户路由到 /ce-setup

项目 slug：
- 身份来源：`git rev-parse --path-format=absolute --git-common-dir`
- 可读前缀：`${git_common_dir%/.git}` 的净化 basename
- 稳定后缀：完整绝对 `git_common_dir` 的短哈希
- 格式：`<sanitized-repo-name>-<short-hash>`

行动模型：
- 尚无仓库本地 CE 文件 -> 仅在相关时警告，`/ce-doctor` 解释当前状态，`/ce-setup` 在需要时初始化或刷新
- 存在旧版 `compound-engineering.local.md` -> 核心入口 skill 中警告，`/ce-doctor` 解释其已过时，`/ce-setup` 在解释后删除它
- 新配置低于所需契约 -> 核心入口 skill 中警告，`/ce-doctor` 解释需重新运行，`/ce-setup` 刷新
- 当前配置 -> 继续，无迁移警告
- 可推导规范存储但 CE 状态不完整 -> 使用规范路径继续，并在相关时警告
- 无法安全推导规范存储 -> 不写入旧版或猜测的回退路径；本地降级，报告无法持久化的内容，并将用户指向 `/ce-setup`
```

## 实施单元

- [ ] **单元 1：将状态契约和编写规则成文化**

**目标：** 在触及单个 skill 之前，先将 `user_state_dir` / `repo_state_dir` 术语和标准配置/存储契约部分确立为单一的提示词编写契约。

**需求：** R1-R5、R11-R14、R31-R32

**依赖：** 无

**文件：**
- 修改：[AGENTS.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/AGENTS.md)
- 修改：[plugins/compound-engineering/AGENTS.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/AGENTS.md)
- 修改：[plugins/compound-engineering/README.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/README.md)

**方法：**
- 更新仓库和插件指令表面，使 skill 作者拥有一个稳定的词汇和一个两层编写契约可复制：
  - 每个 skill 都需要紧凑标题
  - 仅独立可调用的配置/存储消费者需要完整配置解析前言
- 明确 `repo_state_dir` 用于仓库本地 CE 配置，`user_state_dir` 用于用户级 CE 状态，每个项目路径从后者派生。
- 明确定义紧凑标题内容：状态词汇、skill 自行解析配置还是期望调用者传递值、在所需配置/存储无法安全解析时警告或路由到 `/ce-setup` 的规则。
- 明确定义完整前言触发条件：仅在独立可调用、诊断迁移/配置状态或读/写持久 CE 所属状态的 skill 中使用。
- 明确定义完整前言内容：
  - 优先使用调用者传递的解析值
  - 确定性解析 `repo_state_dir`、`user_state_dir` 和每个项目路径
  - 仅在需要且存在时读取配置层
  - 需要迁移或重新运行时警告并路由到 `/ce-setup`
  - 当无法推导规范存储时，不写入旧版或猜测的回退路径
  - 默认情况下本地降级并报告无法持久化的内容，而非阻塞主任务
- 遵循当前插件 AGENTS 惯例，保持能力优先和跨平台。

**参考模式：**
- [plugins/compound-engineering/AGENTS.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/AGENTS.md)
- [docs/solutions/skill-design/compound-refresh-skill-improvements.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/docs/solutions/skill-design/compound-refresh-skill-improvements.md)

**测试场景：**
- 新 skill 作者无需推断隐藏术语即可确定配置从何处读取、持久项目状态位于何处。
- skill 作者能从契约中判断 skill 只需要紧凑标题还是完整配置解析前言。
- 派生的辅助/委托 skill 可以依赖调用者传递的解析值，而非重新读取配置层。
- 记录的配置部分在 Claude Code、Codex、Gemini 和复制 skill 目标中仍然有意义。

**验证：**
- 两个 AGENTS 文件描述相同的契约，路径术语无冲突。
- 本计划不再将 "标题 vs 完整前言" 作为实施时的选择留下。
- README 不再暗示 CE 运行时状态属于仓库本地 `.context/compound-engineering/...`。

- [ ] **单元 2：将 `/ce-setup` 和 `/ce-doctor` 移至新配置和迁移契约**

**目标：** 让 `/ce-setup` 拥有废弃文件清理加任何幸存兼容性迁移工作，让 `/ce-doctor` 除了依赖项外还诊断兼容性、存储状态和 gitignore 安全性，并为核心入口 skill 提供一致的迁移警告契约。

**需求：** R6-R10、R15-R16、R20、R24-R31

**依赖：** 单元 1

**文件：**
- 修改：[plugins/compound-engineering/skills/ce-setup/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-setup/SKILL.md)
- 修改：[plugins/compound-engineering/skills/ce-doctor/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-doctor/SKILL.md)
- 修改：[plugins/compound-engineering/skills/ce-brainstorm/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-brainstorm/SKILL.md)
- 修改：[plugins/compound-engineering/skills/ce-plan/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-plan/SKILL.md)
- 修改：[plugins/compound-engineering/skills/ce-work/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-work/SKILL.md)
- 修改：[plugins/compound-engineering/skills/ce-review/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-review/SKILL.md)
- 修改：[plugins/compound-engineering/skills/ce-doctor/scripts/check-health](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-doctor/scripts/check-health)
- 修改：[plugins/compound-engineering/skills/ce-doctor/references/dependency-registry.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-doctor/references/dependency-registry.md)
- 创建：[tests/ce-setup-skill-contract.test.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/tests/ce-setup-skill-contract.test.ts)
- 创建：[tests/ce-doctor-skill-contract.test.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/tests/ce-doctor-skill-contract.test.ts)
- 创建：[tests/entry-skill-config-warning-contract.test.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/tests/entry-skill-config-warning-contract.test.ts)

**方法：**
- 将当前 "仅依赖设置" 语言替换为同时移除已废弃的 `compound-engineering.local.md` 文件（在解释为何不再使用后），并仅在幸存的 CE 契约真正需要持久状态时才写入机本机配置。
- 扩展 doctor 脚本和包装 skill，在存在时报告解析的配置层、推导的每个项目存储路径、是否仍有旧版文件需要清理，以及当该文件存在或预期存在时，仓库本地 gitignore 对 `.compound-engineering/config.local.yaml` 的安全性。
- 让 `/ce-setup` 也成为 gitignore 安全性的修复路径：如果 `.compound-engineering/config.local.yaml` 应该存在且未被忽略，`/ce-setup` 应解释为何该文件是机本机的，并提供添加 `.gitignore` 条目的选项。
- 为核心入口 skill 添加简短的共享警告契约，使它们都从相同状态将用户路由到 `/ce-setup`，而完整前言 skill 在无法解析规范 CE 存储时本地降级，而非阻塞或写入过时路径。
- 保持依赖检测为注册表驱动和 MCP 感知，但更新输出模型，使依赖缺口和配置/存储缺口共享一份诊断报告。

**参考模式：**
- [plugins/compound-engineering/skills/ce-doctor/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-doctor/SKILL.md)
- [plugins/compound-engineering/skills/ce-doctor/scripts/check-health](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-doctor/scripts/check-health)
- [tests/review-skill-contract.test.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/tests/review-skill-contract.test.ts)

**测试场景：**
- 旧版 `compound-engineering.local.md` 存在；`/ce-doctor` 报告需要清理过时文件，`/ce-setup` 成为下一个动作。
- 旧版文件和新仓库本地 CE 文件同时存在；`/ce-doctor` 报告旧版文件已过时，`/ce-setup` 删除它而不尝试语义合并。
- 新配置存在但兼容性元数据过时；`/ce-doctor` 要求重新运行，不依赖原始插件 semver。
- `.compound-engineering/config.local.yaml` 是必需的但未被 gitignore；`/ce-doctor` 报告问题，`/ce-setup` 提供添加 `.gitignore` 条目的选项。
- `ce:brainstorm` 和 `ce:plan` 警告并继续，因为它们仍然可以安全地读/写持久文档，无需项目状态写入。
- `ce:work` 和 `ce:review` 共享相同的警告词汇，尽可能推导规范路径，否则报告降级持久化，而非写入旧版路径。
- 依赖检查仍然区分 CLI 存在、MCP 存在和缺失状态。

**验证：**
- `/ce-setup` 提示词不再暗示旧版 markdown 配置目标。
- `/ce-doctor` 输出契约除了依赖健康外还覆盖配置/存储状态。
- `/ce-doctor` 检查 `.compound-engineering/config.local.yaml` 的 gitignore 安全性，而非旧版仓库本地存储路径。
- `/ce-setup` 可以修复 `.compound-engineering/config.local.yaml` 的 gitignore 安全性，而非仅暴露问题。
- 核心入口 skill 不再发明自己的迁移措辞或修复指令。
- 规范的项目存储无需 `/ce-setup` 预写该路径到配置中即可推导。
- 新契约测试固定迁移/报告语言，防止未来编辑回归。

- [ ] **单元 3：将 todo 系统移至每个项目的持久存储并保留旧版读取**

**目标：** 将持久 todo 生命周期重新安置到 `<user_state_dir>/projects/<project-slug>/todos/`，同时保留从 `todos/` 和 `.context/compound-engineering/todos/` 的现有旧版排空行为。

**需求：** R17-R23、R31-R32

**依赖：** 单元 2

**文件：**
- 修改：[plugins/compound-engineering/skills/todo-create/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/todo-create/SKILL.md)
- 修改：[plugins/compound-engineering/skills/todo-triage/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/todo-triage/SKILL.md)
- 修改：[plugins/compound-engineering/skills/todo-resolve/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/todo-resolve/SKILL.md)
- 修改：[plugins/compound-engineering/skills/ce-review/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-review/SKILL.md)
- 修改：[plugins/compound-engineering/skills/test-browser/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/test-browser/SKILL.md)
- 修改：[plugins/compound-engineering/skills/test-xcode/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/test-xcode/SKILL.md)
- 创建：[tests/todo-storage-contract.test.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/tests/todo-storage-contract.test.ts)

**方法：**
- 更新 `todo-create`，将 `user_state_dir` 下的每个项目路径视为规范路径，但在排空期结束前，两个旧版目录仍保留在读取/ID 生成故事中。
- 保持状态生命周期不变：`pending` 和 `ready` 仍然是负载承载的，只有存储位置改变。
- 更新所有产生 todo 的 skill，使其遵循 `todo-create` 约定，而非内联硬编码规范路径。

**参考模式：**
- [docs/solutions/workflow/todo-status-lifecycle.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/docs/solutions/workflow/todo-status-lifecycle.md)
- [plugins/compound-engineering/skills/todo-create/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/todo-create/SKILL.md)

**测试场景：**
- 新 todo 创建写入 `user_state_dir` 下的每个项目路径。
- 下一个 ID 生成在 ID 跨两个旧版目录和新规范路径存在时避免冲突。
- `todo-triage` 和 `todo-resolve` 仍然从两个旧版位置找到 pending/ready 项。
- `ce:review`、`test-browser` 和 `test-xcode` 继续创建可操作的 todo，而不嵌入过时路径。

**验证：**
- Todo 契约测试证明规范写入 + 旧版读取行为。
- 没有产生 todo 的 skill 仍然声称 `.context/compound-engineering/todos/` 是长期规范位置。

- [ ] **单元 4：将每次运行产物 skill 移至派生的每个项目路径**

**目标：** 将每次运行产物指令从仓库本地 `.context/compound-engineering/...` 重新指向 `<user_state_dir>/projects/<project-slug>/<workflow>/...`，不尝试历史迁移。

**需求：** R17-R23、R31-R32

**依赖：** 单元 2

**文件：**
- 修改：[plugins/compound-engineering/skills/ce-review/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-review/SKILL.md)
- 修改：[plugins/compound-engineering/skills/deepen-plan/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/deepen-plan/SKILL.md)
- 修改：[plugins/compound-engineering/skills/feature-video/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/feature-video/SKILL.md)
- 修改：[tests/review-skill-contract.test.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/tests/review-skill-contract.test.ts)
- 创建：[tests/storage-skill-contract.test.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/tests/storage-skill-contract.test.ts)

**方法：**
- 更新运行产物指令，使用派生的每个项目路径术语，而非硬编码的 `.context/compound-engineering/...`。
- 尽可能使仅报告禁止路径无关，以便该策略在未来目录变更中幸存。
- 不要为旧产物目录添加主动迁移逻辑；只需更改未来写入指令。

**参考模式：**
- [plugins/compound-engineering/skills/ce-review/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-review/SKILL.md)
- [tests/review-skill-contract.test.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/tests/review-skill-contract.test.ts)

**测试场景：**
- `ce:review` 契约测试仍然强制执行产物写入规则，但针对新的路径词汇。
- `feature-video` 和 `deepen-plan` 示例不再要求仓库本地 `.context/compound-engineering/...`。
- 仅报告指导仍然禁止外部化写入，无论确切路径措辞如何。

**验证：**
- 最高信号的每次运行产物 skill 不再将 `.context/compound-engineering/...` 视为其运行时契约。
- 存储契约测试固定新的路径期望，供未来编辑参考。

- [ ] **单元 5：从转换器和兼容性表面移除旧契约**

**目标：** 更新转换器指令、fixture 和契约测试，使安装后的目标不再将 `compound-engineering.local.md`、`todos/` 或 `.context/compound-engineering/...` 断言为稳定的 CE 契约。

**需求：** R31-R32

**依赖：** 单元 1-4

**文件：**
- 修改：[src/utils/codex-agents.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/src/utils/codex-agents.ts)
- 修改：[src/converters/claude-to-pi.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/src/converters/claude-to-pi.ts)
- 修改：[docs/solutions/skill-design/beta-skills-framework.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/docs/solutions/skill-design/beta-skills-framework.md)
- 修改：[tests/converter.test.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/tests/converter.test.ts)
- 修改：[tests/codex-converter.test.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/tests/codex-converter.test.ts)
- 修改：[tests/copilot-converter.test.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/tests/copilot-converter.test.ts)
- 修改：[tests/pi-converter.test.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/tests/pi-converter.test.ts)

**方法：**
- 将关于旧版配置/todo 路径的文字断言替换为关于新状态词汇或转换后仍保持平台无关的 skill 文本的断言。
- 更新 PI/Codex 辅助文本，使转换后的 skill 指导不再教授过时的 todo/配置位置。
- 更新仍将旧运行时契约作为当前指导呈现的活跃解决方案文档，同时保留明确的历史规划/需求文档，除非它们需要简短的已取代注释。
- 保持路径重写逻辑最小化；如果新措辞足够目标无关，优先更新 fixture/测试，而非添加新的目标特定重写行为。

**参考模式：**
- [docs/solutions/codex-skill-prompt-entrypoints.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/docs/solutions/codex-skill-prompt-entrypoints.md)
- [tests/converter.test.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/tests/converter.test.ts) 中的现有转换器测试

**测试场景：**
- 转换后的命令/skill 主体不再将 `compound-engineering.local.md` 断言为规范配置目标。
- PI 转换不再将 todo 工作流描述为 `todos/ + /skill:todo-create`。
- Copilot/Codex 测试仍然证明目标在真正拥有路径转换时的特定重写。

**验证：**
- 转换器和 skill 契约套件的 `bun test` 通过。
- 描述当前 CE 运行时行为的活跃文档不再将 `compound-engineering.local.md` 或仓库本地持久存储教授为实时契约。
- 没有测试 fixture 仍将旧 CE 运行时契约编码为预期行为。

## 系统级影响

- **交互图：** `/ce-setup` 成为唯一的迁移写入者；`/ce-doctor` 和核心工作流 skill 成为迁移状态读取者；todo/审阅/媒体/规划 skill 成为派生的每个项目存储路径的消费者。
- **错误传播：** 错误的兼容性元数据或仓库身份解析可能导致旧路径回退、错误的"重新运行设置"警告，或 worktree 之间的存储碎片化。
- **状态生命周期风险：** Todo ID 冲突、过时的废弃文件清理行为，以及意外提交 `.compound-engineering/config.local.yaml` 是主要的持久状态风险。
- **用户体验风险：** 如果入口 skill 之间的警告措辞发生漂移，用户将收到关于是否可以继续或必须重新运行 `/ce-setup` 的矛盾指导。
- **API 表面对等性：** 转换器输出和复制的 skill 必须继续在 Claude Code、Codex、Copilot、PI 和其他透传目标中有意义，不假设某一平台的 shell/工具命名。
- **集成覆盖：** 仅靠单元测试无法证明提示词契约的正确性；契约测试加上转换器套件需要覆盖现在编码运行时模型的文本表面。

## 风险与依赖

- 旧版 `compound-engineering.local.md` 清理是有意破坏性的；设置消息必须明确，以便用户理解该文件已过时，不再承载受支持的 CE 状态。
- 路径推导契约依赖于跨 worktree 的稳定项目 slug 解析；如果该规范不足，用户可能最终得到分裂的项目状态。
- 入口 skill 警告契约跨越多个高流量工作流；如果文案没有刻意保持简短，本次重构可能为插件最常用的表面增加提示词膨胀。
- 根和插件 AGENTS 更改现在是运行时契约的一部分；如果它们与 skill 主体发生漂移，未来的 skill 将退化为混合术语和 shell 繁重的配置加载。
- 转换器/测试清理依赖于新状态词汇的最终措辞。如果执行再次更改词汇，此处很可能发生变动。

## 文档/操作说明

- 当 setup/ce-doctor/存储行为变更时，更新 [plugins/compound-engineering/README.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/README.md)。
- 运行 `bun test`，因为转换器和契约测试表面直接受影响。
- 运行 `bun run release:validate`，因为 skill 描述和插件文档正在更新。
- 不要手动编辑发布拥有的版本或变更日志。

## 来源与参考

- **来源文档：** [docs/brainstorms/2026-03-25-config-storage-redesign-requirements.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/docs/brainstorms/2026-03-25-config-storage-redesign-requirements.md)
- 相关代码：[plugins/compound-engineering/skills/ce-doctor/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-doctor/SKILL.md)
- 相关代码：[plugins/compound-engineering/skills/ce-setup/SKILL.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/plugins/compound-engineering/skills/ce-setup/SKILL.md)
- 相关测试：[tests/review-skill-contract.test.ts](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/freetown-v1/tests/review-skill-contract.test.ts)
