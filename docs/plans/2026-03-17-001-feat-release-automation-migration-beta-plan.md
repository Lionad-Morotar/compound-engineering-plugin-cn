---
title: "feat: 将仓库发布迁移至手动 release-please 并集中管理 changelog"
type: feat
status: active
date: 2026-03-17
origin: docs/brainstorms/2026-03-17-release-automation-requirements.md
---

# feat: 将仓库发布迁移至手动 release-please 并集中管理 changelog

## 概述

用基于 `release-please` 的仓库级发布系统取代当前的单行 `semantic-release` 流程和维护者本地的 `release-docs` 工作流。新模型采用单一累积发布 PR、明确的组件版本归属、发布自动化拥有的元数据/计数更新，以及集中式的根目录 `CHANGELOG.md`。通过将生成的发布 PR 的合并作为发布动作来保持发布时间的手动控制，同时支持在 `main` 分支上有新合并时自动维护发布 PR 和干运行预览。

## 问题框架

当前仓库混合了自动化的根 CLI 发布线与手动的插件发布约定，以及过时的文档/工具。`publish.yml` 在每次推送到 `main` 时都会发布，`.releaserc.json` 只理解根包，`release-docs` 仍编码着过时的仓库结构，而插件级别的版本/changelog 归属并不一致。结果是根 changelog 历史、插件清单、计算出的计数和贡献者指南之间出现了漂移。原始需求定义了不同的目标：手动发布时间、整个仓库一个发布 PR、独立的组件版本、未改动的插件不 bump、集中式 changelog 归属，以及 CI 拥有的发布权限。（参见 origin: docs/brainstorms/2026-03-17-release-automation-requirements.md）

## 需求追溯

- R1. 手动发布；不在每次合并到 `main` 时发布
- R2. 可发布的变更可以在 `main` 上累积
- R3. 整个仓库一个发布 PR，自动累积可发布的合并
- R4. `cli`、`compound-engineering`、`coding-tutor` 和 `marketplace` 独立版本 bump
- R5. 未改动的组件不 bump
- R6. 根目录 `CHANGELOG.md` 保持为权威来源
- R7. 根 changelog 使用顶级组件-版本条目
- R8. 保留现有 changelog 历史
- R9. `plugins/compound-engineering/CHANGELOG.md` 不再作为权威来源
- R10. 废弃 `release-docs` 作为发布权限
- R11. 用窄范围脚本替换 `release-docs`
- R12. 发布自动化拥有版本、计数和发布元数据
- R13. 支持无副作用的干运行
- R14. 干运行汇总提议的组件 bump、changelog 条目和阻塞项
- R15. 仅当 marketplace 级别变更时才 bump marketplace 版本
- R16. 插件版本变更不意味着 marketplace 版本 bump
- R17. 仅插件内容变更不强制 CLI 版本 bump
- R18. 保持与当前安装行为的兼容性，即 npm CLI 在运行时从 GitHub 获取插件内容
- R19. 发布流程可通过 CI 由维护者或 AI 智能体触发
- R20. 模型必须能扩展到额外的插件
- R21. 仍需常规的发布意图信号，但标题中的组件 scope 保持可选
- R22. 组件归属主要从变更文件推断，而非仅依赖标题 scope
- R23. 仓库强制要求可解析的常规 PR 或合并标题，但不要求每次变更都带组件 scope
- R24. 手动 CI 发布支持显式的 bump 覆盖，以应对特殊情况，无需伪造提交
- R25. bump 覆盖是按组件而非仅按整个仓库
- R26. 干运行清晰显示推断的 bump 和应用的覆盖

## 范围边界

- 不改变 Claude Code 消费 marketplace/插件版本字段的方式
- v1 中不为非 Claude  harness 提供终端用户自动更新发现流程
- 不采用每个插件独立的权威 changelog 模型
- v1 中不采用全自动定时发布节奏

## 背景与研究

### 相关代码和模式

- `.github/workflows/publish.yml` 目前在每次推送到 `main` 时运行 `npx semantic-release`；这是正在废弃的行为。
- `.releaserc.json` 是当前的单线发布配置，只写入 `CHANGELOG.md` 和 `package.json`。
- `package.json` 已经暴露了仓库维护脚本，是添加发布预览/验证脚本入口的自然位置。
- `src/commands/install.ts` 通过克隆 GitHub 仓库并在运行时读取 `plugins/<name>` 来解析命名插件安装；这意味着当 CLI 代码未变更时，插件内容发布可以保持独立于 npm CLI 发布。
- `.claude-plugin/marketplace.json`、`plugins/compound-engineering/.claude-plugin/plugin.json` 和 `plugins/coding-tutor/.claude-plugin/plugin.json` 是当前承载版本的元数据表面，需要明确的归属。
- `.claude/commands/release-docs.md` 已经过时，混合了文档生成、元数据同步、验证和发布指导；应该替换而不是就地现代化。
- `docs/plans/` 中现有的规划文档遵循每个计划一个文件、带 `origin` 的 frontmatter，以及按依赖排序的实现单元和显式文件路径；本计划遵循该模式。

### 制度性经验

- `docs/solutions/plugin-versioning-requirements.md` 已经编码了一个重要约束：版本 bump 和 changelog 条目应由发布拥有，而不是在常规功能 PR 中添加。迁移应在将权限移入 CI 的同时保留这一原则。

### 外部参考

- `release-please` 发布 PR 模型支持维护一个常驻发布 PR，随着更多工作进入默认分支而更新。
- `release-please` manifest 模式支持多组件仓库和按组件的额外文件更新，非常适合插件清单和 marketplace 元数据。
- GitHub Actions `workflow_dispatch` 为干运行预览工作流提供了稳定的手动触发界面。

## 关键技术决策

- **使用 `release-please` 进行版本规划和发布 PR 生命周期**：仓库需要一个累积发布 PR，包含多个独立版本化的组件；这更接近 `release-please` 的原生模型，而不是 `semantic-release`。
- **保持一个集中式的根 changelog**：根 `CHANGELOG.md` 仍然是权威 changelog。发布自动化必须将带组件标签的条目渲染到这一个文件中，而不是将权威历史分散到插件本地 changelog 文件。
- **在根 changelog 中使用顶级组件-版本条目**：每个发布的组件版本都在 `CHANGELOG.md` 中获得自己的顶级条目，标题中包含组件名称、版本和发布日期。这保持了一个集中文件，同时保留了可读的独立版本历史。
- **将组件版本化和 changelog 渲染视为相关但独立的关注点**：`release-please` 可以拥有组件版本 bump 和发布 PR 状态，但根 changelog 格式化可能需要仓库特定的渲染逻辑来保留单一可读的权威文件。
- **使用显式发布脚本处理仓库特定逻辑**：计数计算、元数据同步、干运行汇总和根 changelog 塑形应存在于版本化脚本中，而不是隐藏于维护者本地的命令提示词中。
- **保留当前的插件交付假设**：插件内容更新不会强制 CLI 版本 bump，除非 `src/` 中的转换器/安装器行为发生变化。
- **Marketplace 是目录级别的**：Marketplace 版本 bump 取决于 marketplace 文件变更，例如插件的添加/移除或 marketplace 元数据编辑，而不是常规的插件发布版本更新。
- **使用常规类型作为发布意图，而非强制组件 scope**：`feat`、`fix` 和显式的破坏性变更标记仍然是重要的发布信号，但 PR 或合并标题中的组件 scope 是可选的，不应要求常规 compound-engineering 工作都带 scope。
- **文件归属是组件选择的权威依据**：可选的标题 scope 可以帮助注释和验证，但变更文件归属规则应决定哪些组件 bump。
- **支持手动 bump 覆盖作为显式逃生通道**：推断 bump 仍然是默认行为，但 CI 驱动的发布流程应允许按组件进行 `patch` / `minor` / `major` 覆盖，以应对特殊情况，而无需在 `main` 上制造合成提交。
- **废弃而非依赖旧的 changelog/文档表面**：`plugins/compound-engineering/CHANGELOG.md` 和 `release-docs` 应停止作为活跃权威；在新流程就位后，应将其移除、冻结或缩减为仅指针指导。

## 根 Changelog 格式

根 `CHANGELOG.md` 应仍然是唯一的权威 changelog，并应使用组件-版本条目而非仓库范围的发布事件条目。

### 格式规则

- 每个发布的组件获得自己的顶级条目。
- 条目标题包含组件名称、版本和发布日期。
- 条目在单一根文件中按最新优先排序。
- 当多个组件从同一个合并的发布 PR 中发布时，它们作为相邻条目出现，日期相同。
- 每个条目仅包含与该组件相关的变更。
- 文件保留一个简短的标题注释，说明它是仓库的权威 changelog，且版本是按组件划分的。
- 历史根 changelog 条目保持原位；迁移仅添加注释，并仅对切换后的新条目更改格式。

### 推荐的标题形式

```md
## compound-engineering v2.43.0 - 2026-04-10

### Features
- ...

### Fixes
- ...
```

其他示例：

```md
## coding-tutor v1.2.2 - 2026-04-18

### Fixes
- ...

## marketplace v1.3.0 - 2026-04-18

### Changed
- 将 `new-plugin` 添加到 marketplace 目录。

## cli v2.43.1 - 2026-04-21

### Fixes
- 修正 OpenClaw 安装路径处理。
```

### 迁移规则

- 保留所有已发布的根 changelog 历史。
- 在顶部附近添加一个简短的迁移注释，说明从切换发布开始，条目在根文件中按组件版本记录。
- 不要试图将所有旧条目重写或规范化为新结构。
- `plugins/compound-engineering/CHANGELOG.md` 在切换后不应再接收新的权威条目。

## 组件发布规则

发布系统应使用显式的文件到组件归属规则，以避免未更改的组件意外 bump。

### 组件定义

- **`cli`**：通过 npm 分发的 `@every-env/compound-plugin` 包及其发布拥有的根元数据。
- **`compound-engineering`**：根植于 `plugins/compound-engineering/` 的插件。
- **`coding-tutor`**：根植于 `plugins/coding-tutor/` 的插件。
- **`marketplace`**：根植于 `.claude-plugin/` 的 marketplace 级别元数据，以及未来仓库拥有的任何仅 marketplace 的表面。

### 文件到组件映射

#### `cli`

应触发 `cli` 发布的变更：

- `src/**`
- `package.json`
- `bun.lock`
- 验证根 CLI 行为的仅 CLI 测试或 fixtures：
  - `tests/cli.test.ts`
  - 其他主题为 CLI 本身的顶级测试
- 仅当反映 CLI 发布而非其他组件时的发布拥有的根文件：
  - 为 `cli` 组件生成根 `CHANGELOG.md` 条目

不应单独触发 `cli` 的变更：

- `plugins/**` 下的插件内容变更
- `.claude-plugin/**` 下的 marketplace 元数据变更
- 文档或头脑风暴/计划文档，除非仓库明确决定将仅文档变更作为 CLI 的可发布内容

#### `compound-engineering`

应触发 `compound-engineering` 发布的变更：

- `plugins/compound-engineering/**`
- 主要目的是验证 compound-engineering 内容或从该插件派生的转换结果的测试或 fixtures
- compound-engineering 插件的发布拥有的元数据更新：
  - `plugins/compound-engineering/.claude-plugin/plugin.json`
- 为 `compound-engineering` 组件生成根 `CHANGELOG.md` 条目

不应单独触发 `compound-engineering` 的变更：

- `plugins/coding-tutor/**`
- `src/**` 中的根 CLI 实现变更
- 仅 marketplace 的元数据变更

#### `coding-tutor`

应触发 `coding-tutor` 发布的变更：

- `plugins/coding-tutor/**`
- 主要目的是验证 coding-tutor 内容或从该插件派生的转换结果的测试或 fixtures
- coding-tutor 插件的发布拥有的元数据更新：
  - `plugins/coding-tutor/.claude-plugin/plugin.json`
- 为 `coding-tutor` 组件生成根 `CHANGELOG.md` 条目

不应单独触发 `coding-tutor` 的变更：

- `plugins/compound-engineering/**`
- `src/**` 中的根 CLI 实现变更
- 仅 marketplace 的元数据变更

#### `marketplace`

应触发 `marketplace` 发布的变更：

- `.claude-plugin/marketplace.json`
- 如果未来引入，仅 marketplace 的文档或配置文件
- 在 `plugins/` 下添加新插件目录，且该添加伴有 marketplace 目录变更
- 从 marketplace 目录中移除插件
- Marketplace 元数据变更，如所有者信息、目录描述或目录级别结构变更

不应单独触发 `marketplace` 的变更：

- 现有插件清单的常规版本 bump
- `plugins/compound-engineering/**` 或 `plugins/coding-tutor/**` 下的仅插件内容变更
- `src/**` 中的根 CLI 实现变更

### 多组件规则

- 单个合并的 PR 可能在其变更的文件属于多个组件时触发多个组件。
- 插件内容变更加上 CLI 行为变更应同时发布插件和 `cli`。
- 添加新插件应至少发布新插件和 `marketplace`；仅当 CLI 行为、插件发现逻辑或安装 UX 也发生变化时才发布 `cli`。
- 根 `CHANGELOG.md` 本身不应作为主要组件检测信号使用；它是发布输出，不是输入。
- 发布流程生成的发布拥有的元数据写入不应在后续运行中递归地导致无关组件 bump。

### 发布意图规则

- 仓库应继续要求常规的发布意图标记，如 `feat:`、`fix:` 和显式的破坏性变更标记。
- 组件 scope 如 `feat(coding-tutor): ...` 是可选的，应保持可选。
- 当存在 scope 时，应将其视为可改善发布说明分组或错配检测的顾问元数据。
- 当不存在 scope 时，发布自动化仍应通过使用变更文件归属来确定受影响组件，从而正确工作。
- 仅文档、仅计划或仅维护的标题如 `docs:` 或 `chore:` 应保持可解析，即使它们不意味着可发布的组件 bump。

### 手动覆盖规则

- 自动 bump 推断仍然是所有组件的默认行为。
- 手动 CI 工作流应至少支持 `patch`、`minor` 和 `major` 的覆盖值。
- 覆盖应是按组件可选的，而不是仅整个仓库的覆盖。
- 覆盖应被视为例外的操作控制，而不是常规发布路径。
- 当存在覆盖时，发布输出应同时显示：
  - 推断的 bump
  - 应用覆盖后的 bump
- 覆盖应影响准备的发布状态，而无需维护者在 `main` 上添加伪造提交。

### 歧义解决规则

- 如果文件主要存在于支持某个插件的内容或 fixtures，则将其映射到该插件而不是 `cli`。
- 如果 `src/` 中的共享工具变更了所有安装/转换的行为，即使直接动机来自某个插件，也将其视为 `cli` 变更。
- 如果变更仅更新文档、头脑风暴、计划或仓库说明，默认不发布，除非仓库以后有意添加仅文档的发布语义。
- 当未来引入新插件时，将其作为自己明确的组件添加，而不是合并到 `marketplace` 或 `cli` 中。

## 发布工作流行为

发布流程应具有三种不同的模式，共享相同的组件检测和元数据渲染逻辑。

### 发布 PR 维护

- 在推送到 `main` 时自动运行。
- 如果尚不存在，为仓库创建一个发布 PR。
- 当额外的可发布变更进入 `main` 时，更新现有的开放发布 PR。
- 仅包含由发布意图解析和文件归属规则选中的组件。
- 仅在发布 PR 分支上更新发布拥有的文件，不直接修改 `main`。
- 在此维护步骤中绝不发布 npm、创建最终 GitHub 发布或标记版本。

维护的发布 PR 应使以下输出可见：
- 组件版本 bump
- 草稿根 changelog 条目
- 发布拥有的元数据变更，如插件版本字段和计算出的计数

### 手动干运行

- 仅通过 `workflow_dispatch` 运行。
- 计算与当前开放的发布 PR 相同的结果，或在没有时将要创建的结果。
- 在工作流输出中生成人类可读的汇总，并可选择生成 artifact。
- 验证组件归属、常规发布意图、元数据同步、计数更新和根 changelog 渲染。
- 不推送提交、创建或更新分支、合并 PR、发布包、创建标签或创建 GitHub 发布。

干运行汇总应包括：
- 检测到的可发布组件
- 每个组件的当前版本 -> 提议版本
- 草稿根 changelog 条目
- 将要变更的元数据文件
- 阻塞性验证失败和非阻塞性警告

### 实际发布执行

- 仅在生成的发布 PR 被有意合并时发生。
- 合并将发布拥有的版本和 changelog 变更写入 `main`。
- 合并后的发布自动化仅对合并发布中包含的组件执行发布步骤。
- 仅当 `cli` 组件属于合并发布时，才运行 npm 发布。
- 非 CLI 组件发布仍会更新权威版本表面和发布说明，即使没有 npm 发布发生。

### 安全规则

- 普通功能合并到 `main` 绝不能自行发布。
- 干运行必须保持无副作用。
- 发布 PR 维护、干运行和合并后发布必须使用相同的基础发布状态计算。
- 发布生成的版本和元数据写入不应递归触发仅包含自身生成变更的后续发布。
- 发布 PR 合并仍然是可审计的手动边界；不要用直接写入 `main` 的发布提交来替代它。

## 开放问题

### 规划中已解决

- **发布时间应保持手动吗？** 是的。发布 PR 可以自动维护，但发布仅在生成的发布 PR 被有意合并时发生。
- **发布 PR 应在更多合并进入 `main` 时自动更新吗？** 是的。这是核心的批处理行为，应保持自动。
- **发布预览应与发布执行分开吗？** 是的。干运行应是一个无副作用的手动工作流，预览相同的发布状态而不修改分支或发布任何内容。
- **根 changelog 历史应保持集中吗？** 是的。根 `CHANGELOG.md` 保持权威，以避免历史碎片化。
- **什么 changelog 结构最适合集中式模型？** 根 changelog 中的顶级组件-版本条目是首选格式。这保持了文件的集中性，同时使独立版本历史可读。
- **什么应驱动组件 bump？** 显式的文件到组件归属规则。`src/**` 驱动 `cli`，每个 `plugins/<name>/**` 树驱动自己的插件，`.claude-plugin/marketplace.json` 驱动 `marketplace`。
- **常规格式应有多严格？** 常规类型应足够严格以满足发布工具和发布说明生成的需要，但组件 scope 应保持可选以匹配仓库的工作方式。
- **应支持例外的手动 bump 吗？** 是的。发布工作流应暴露按组件的 patch/minor/major 覆盖控制，而不是强制使用合成提交来操纵推断版本。
- **仅当列出的插件版本变化时，marketplace 版本应 bump 吗？** 不。Marketplace bump 保留给 marketplace 级别的变更。
- **`release-docs` 应保留为发布权威的一部分吗？** 不。应将其废弃并用窄范围脚本替换。

### 推迟到实现

- `release-please` 配置和自定义后处理的哪种确切组合能在不太对抗工具的情况下产生选定的根 changelog 输出？
- 常规格式强制应发生在 PR 标题、压缩合并标题、提交消息，还是它们的组合上？
- `plugins/compound-engineering/CHANGELOG.md` 应在迁移稳定后直接删除，还是替换为简短的指针注释？
- 发布预览应通过直接以干运行模式调用 `release-please` 实现，还是通过仓库拥有的脚本从组件规则和当前 git 状态计算相同的汇总来实现？
- 最终的合并后发布执行应放在根据合并发布 PR 状态触发专用发布工作流中，还是保留在当前 `publish.yml` 的重命名/改编版本中？
- 覆盖输入应仅编码到发布工作流输入中，还是也应持久化到生成的发布 PR 正文中以供审计？

## 实现单元

- [x] **单元 1：定义新的发布组件模型和配置脚手架**

**目标：** 用面向 `release-please` 的仓库配置替换单线 `semantic-release` 配置，表达四个发布组件及其版本表面。

**需求：** R1、R3、R4、R5、R15、R16、R17、R20

**依赖：** 无

**文件：**
- 创建：`.release-please-config.json`
- 创建：`.release-please-manifest.json`
- 修改：`package.json`
- 修改：`.github/workflows/publish.yml`
- 删除或冻结：`.releaserc.json`

**方法：**
- 为 `cli`、`compound-engineering`、`coding-tutor` 和 `marketplace` 定义组件。
- 使用 manifest 配置，使版本线独立且未改动的组件不 bump。
- 重新设计现有的发布工作流，使其不再在每次推送到 `main` 时发布，而是支持 `release-please` 驱动的模型。
- 添加包脚本用于发布预览、元数据同步和验证，使 CI 可以调用稳定的入口点，而不是内嵌发布逻辑。
- 定义仓库的发布意图合约：常规类型必需、破坏性变更显式、组件 scope 可选、文件归属权威。
- 定义覆盖合约：按组件 `auto | patch | minor | major`，默认 `auto`。

**遵循的模式：**
- 根目录的现有仓库级配置文件（`package.json`、`.releaserc.json`、`.github/workflows/*.yml`）
- `docs/solutions/plugin-versioning-requirements.md` 中记录的当前发布归属

**测试场景：**
- 仅插件变更映射到该插件组件，不暗示 CLI 或 marketplace bump。
- Marketplace 元数据/目录变更仅映射到 marketplace。
- `src/` 的 CLI 行为变更映射到 CLI 组件。
- 组合变更在一个发布 PR 内产生多个组件更新。
- 像 `fix: adjust ce:plan-beta wording` 这样的标题在没有组件 scope 时仍然有效，并且仍能从文件产生正确的组件映射。
- 手动覆盖可以将一个组件的推断 patch bump 提升为 minor，而不影响无关组件。

**验证：**
- 仓库包含所有版本化组件的单一权威发布配置模型。
- 旧的每次推送自动 `semantic-release` 路径已移除或失效。
- 包脚本存在用于 preview/sync/validate 入口点。
- 发布意图规则有文档记录，但不强制常规 CE 工作带重复的组件 scope。

- [x] **单元 2：构建仓库拥有的发布脚本，用于元数据同步、计数和预览**

**目标：** 用显式脚本替换 `release-docs` 和临时发布簿记，计算发布拥有的元数据更新并生成干运行汇总。

**需求：** R10、R11、R12、R13、R14、R18、R19

**依赖：** 单元 1

**文件：**
- 创建：`scripts/release/sync-metadata.ts`
- 创建：`scripts/release/render-root-changelog.ts`
- 创建：`scripts/release/preview.ts`
- 创建：`scripts/release/validate.ts`
- 修改：`package.json`

**方法：**
- `sync-metadata.ts` 应拥有计数计算和同步写入发布拥有的元数据字段（如清单描述和版本镜像）。
- `render-root-changelog.ts` 应以商定的组件-版本格式生成集中式根 changelog 条目。
- `preview.ts` 应汇总提议的组件 bump、生成的 changelog 条目、受影响文件和验证阻塞项，而不修改仓库或发布任何内容。
- `validate.ts` 应为组件计数、清单一致性和 changelog 格式化预期提供稳定的 CI 检查。
- `preview.ts` 应接受可选的按组件覆盖，并在汇总输出中同时显示推断和有效的 bump 级别。

**遵循的模式：**
- 仓库其他地方已使用的 TypeScript/Bun 脚本
- 根包脚本作为稳定的仓库入口点

**测试场景：**
- 当智能体/skill 变化时，计数计算正确更新插件描述。
- 预览输出仅包含已更改的组件。
- 预览模式不执行文件写入。
- 当清单计数或版本归属规则漂移时，验证失败。
- 根 changelog 渲染器以稳定的排序和标题生成组件-版本条目。
- 使用覆盖时，预览输出清晰区分推断 bump 和应用覆盖后的 bump。

**验证：**
- `release-docs` 的职责由显式脚本覆盖。
- 干运行可以在 CI 中无副作用地运行。
- 元数据/计数漂移可以在发布前被确定性检测。

- [x] **单元 3：在 CI 中连接发布 PR 维护和手动发布执行**

**目标：** 建立一个常驻发布 PR，随着新的可发布工作进入而自动更新，同时保持实际发布动作的手动控制。

**需求：** R1、R2、R3、R13、R14、R19

**依赖：** 单元 1-2

**文件：**
- 创建：`.github/workflows/release-pr.yml`
- 创建：`.github/workflows/release-preview.yml`
- 修改：`.github/workflows/ci.yml`
- 修改：`.github/workflows/publish.yml`

**方法：**
- `release-pr.yml` 应在推送到 `main` 时运行，并维护整个仓库的常驻发布 PR。
- 实际发布事件应保持为生成的发布 PR 的合并；普通合并到 `main` 不应触发自动发布。
- `release-preview.yml` 应使用带显式干运行输入的 `workflow_dispatch`，并将人类可读的汇总发布到工作流日志和/或 artifacts。
- 决定 npm 发布是保留在 `publish.yml` 中还是移入 `release-please` 驱动的工作流，但确保仅当 CLI 组件实际发布时才运行。
- 保持正常的 `ci.yml` 专注于验证，而非发布。
- 为 PR 或合并标题上的发布意图格式添加轻量级验证，不要求组件 scope。
- 确保发布 PR 维护、干运行和合并后发布都调用相同的基础发布状态计算，使它们不会漂移。
- 为按组件的 bump 覆盖添加工作流输入，并确保在维护者或 AI 智能体显式调用时可以塑造准备的发布状态。

**遵循的模式：**
- `.github/workflows/` 中现有的 GitHub 工作流布局
- `publish.yml` 中当前的手动 `workflow_dispatch` 存在

**测试场景：**
- 普通合并到 `main` 更新或创建发布 PR，但不发布。
- 手动干运行工作流生成汇总，不创建标签、提交或发布。
- 合并发布 PR 仅对已更改的组件创建发布。
- 排除 CLI 的发布不尝试 npm 发布。
- 标题为 `feat: add new plan-beta handoff guidance` 的 PR 在没有组件 scope 时通过验证。
- 标题带有显式矛盾 scope 的 PR 可以在文件归属明显不同意时被 surfaced 为警告或失败。
- 第二次可发布合并到 `main` 更新现有的开放发布 PR，而不是创建竞争的发布 PR。
- 在发布 PR 开放时执行的干运行报告与 PR 内容相同的提议组件集和版本。
- 合并发布 PR 不会立即创建仅包含发布生成的元数据变更的后续发布 PR。
- 手动工作流可以将一个组件覆盖为 `major`，同时让其他组件保持在推断的 `auto` 上。

**验证：**
- 维护者可以检查当前发布 PR 以查看待发布的批次。
- 干运行和实际发布路径是不同且安全的。
- 发布系统可以通过 CI 触发，无需仅限本地维护者的工具。
- 相同的提议发布状态在发布 PR 维护、干运行和合并后发布执行中一致可见。
- 例外的发布覆盖可以在没有 `main` 上合成提交的情况下实现。

- [x] **单元 4：集中 changelog 归属并废弃插件本地的权威发布历史**

**目标：** 使根 changelog 成为唯一的权威 changelog，同时保留历史并防止未来的碎片化。

**需求：** R6、R7、R8、R9

**依赖：** 单元 1-3

**文件：**
- 修改：`CHANGELOG.md`
- 修改或替换：`plugins/compound-engineering/CHANGELOG.md`
- 可选创建：`plugins/coding-tutor/CHANGELOG.md`，仅当需要作为非权威指针或未来占位符时

**方法：**
- 在根 changelog 顶部附近添加迁移注释，澄清它是仓库的权威 changelog 和未来发布。
- 将未来的权威条目以顶级组件-版本条目的形式渲染到根文件中，使用商定的标题形式。
- 停止向 `plugins/compound-engineering/CHANGELOG.md` 写入未来的权威条目。
- 根据实现过程中发现的最不令人困惑的路径，将插件本地 changelog 替换为简短的指针注释或冻结的历史文件。
- 保持现有的根 changelog 条目完整；不要试图追溯性地将历史发布重写为新结构。

**遵循的模式：**
- 现有的 Keep a Changelog 风格根文件
- 头脑风暴中倾向于集中历史而非碎片化的每插件 changelog 的决策

**测试场景：**
- 迁移后历史根 changelog 条目保持完整。
- 新的生成条目以预期的组件-版本格式出现在根 changelog 中。
- 同一天发布的多个组件作为独立的相邻条目出现，而不是合并到一个发布事件块中。
- 组件特定的说明不会将无关变更泄漏到错误的条目中。
- 插件本地 CE changelog 不再作为活跃的发布目标。

**验证：**
- 阅读仓库的维护者可以明确识别出一个权威 changelog。
- 没有历史丢失或被静默重写。

- [x] **单元 5：移除旧的发布指导并替换为新的权威模型**

**目标：** 更新仓库说明和文档，使贡献者遵循新的发布系统，而不是过时的 `semantic-release` 或 `release-docs` 指导。

**需求：** R10、R11、R12、R19、R20

**依赖：** 单元 1-4

**文件：**
- 修改：`AGENTS.md`
- 修改：`CLAUDE.md`
- 修改：`plugins/compound-engineering/AGENTS.md`
- 修改：`docs/solutions/plugin-versioning-requirements.md`
- 删除：`.claude/commands/release-docs.md` 或替换为废弃存根

**方法：**
- 更新所有面向贡献者的文档，使其描述发布 PR 维护、手动发布合并、集中式根 changelog 归属，以及用于 sync/preview/validate 的新脚本。
- 移除告诉贡献者运行 `release-docs` 或依赖过时文档生成假设的参考。
- 保留贡献者规则：发布拥有的元数据不应在普通 PR 中手动 bump，但将该规则指向发布自动化而非本地维护者的斜杠命令。
- 显式记录发布意图策略：常规类型必需、组件 scope 可选、破坏性变更显式。

**遵循的模式：**
- 已用作权威工作流文档的现有贡献者指导文件

**测试场景：**
- 没有任何面向用户的文档仍将 `release-docs` 指向必需的发布工作流。
- 没有任何贡献者指导仍声称插件本地 changelog 对 CE 具有权威性。
- 发布归属指导在根和插件级别的说明文件中保持一致。

**验证：**
- 新维护者仅凭文档就能理解发布流程，无需隐藏的本地工作流。
- 文档不再编码过时的仓库结构或陈旧的发布表面。

- [x] **单元 6：为组件检测、元数据同步和发布预览添加自动化覆盖**

**目标：** 通过测试组件规则、元数据更新和预览行为来保护新的发布模型免受回归影响。

**需求：** R4、R5、R12、R13、R14、R15、R16、R17

**依赖：** 单元 1-5

**文件：**
- 创建：`tests/release-metadata.test.ts`
- 创建：`tests/release-preview.test.ts`
- 创建：`tests/release-components.test.ts`
- 修改：`package.json`

**方法：**
- 为文件变更到组件的映射添加基于 fixtures 的测试。
- 对代表性发布案例的快照或断言进行干运行汇总。
- 验证元数据同步仅更新预期的文件和计数。
- 覆盖 marketplace 特定规则，使仅插件版本变更不会触发 marketplace bump。
- 显式编码歧义解决案例，使未来贡献者可以在不猜测应 bump 哪个组件的情况下添加新插件。
- 为发布意图解析添加验证覆盖，使常规标题保持必需但可选 scope 在省略时不会阻塞。
- 为覆盖路径添加覆盖，使手动 bump 覆盖在预览模式下保持范围限定、可见且无副作用。

**遵循的模式：**
- `tests/` 下现有的顶级 Bun 测试文件
- 转换器和写入器当前使用的基于 fixtures 的测试风格

**测试场景：**
- 仅变更 `plugins/coding-tutor/**`，确认只有 `coding-tutor` bump。
- 仅变更 `plugins/compound-engineering/**`，确认只有 CE bump。
- 仅变更 marketplace 目录元数据，确认只有 marketplace bump。
- 仅变更 `src/**`，确认只有 CLI bump。
- 组合 `src/**` + 插件变更产生两个组件 bump。
- 仅变更文档，确认默认情况下没有组件 bump。
- 添加新插件目录加 marketplace 目录条目，确认新插件 + marketplace bump，而不强制无关的现有插件 bump。
- 干运行预览列出的组件与组件检测器识别的相同。
- 没有 scope 的常规 `fix:` / `feat:` 标题通过验证。
- 显式的破坏性变更标记被识别。
- 当存在可选 scope 时，可以与文件归属进行比较而不会成为强制要求。
- 在预览中覆盖一个组件，确认只有该组件的有效 bump 发生变化。
- 覆盖不会为未改动的组件创建幻影 bump。

**验证：**
- 发布模型由自动化测试覆盖，而不仅仅是 CI 试运行。
- 未来的插件添加可以遵循相同的组件检测模式，风险较低。

## 全系统影响

- **交互图：** 发布配置、CI 工作流、承载元数据的 JSON 文件、贡献者文档和 changelog 生成都相互耦合。本计划故意将配置、脚本、发布 PR 维护和文档清理分开，以便一层变更不会遮蔽另一层。
- **错误传播：** 发布元数据漂移应在发布 PR 或发布路径继续之前，在预览/验证中失败。CI 需要清晰的失败报告，因为发布错误会影响面向用户的版本表面。
- **状态生命周期风险：** 部分迁移是有风险的。同时运行旧的和新的发布权威可能会双重写入 changelog 条目、版本字段或发布流程。迁移应在信任新路径之前显式禁用旧路径。
- **API 表面一致性：** `AGENTS.md`、`CLAUDE.md` 和插件级别说明中的贡献者面向工作流都必须描述相同的发布权威模型，否则维护者会继续使用遗留的本地命令。
- **集成覆盖：** 仅脚本的单元测试是不够的。发布 PR 维护、干运行预览和条件 CLI 发布之间的工作流交互需要至少一条 CI 中的集成级验证路径。

## 风险与依赖

- `release-please` 可能无法原生表达你想要的精确根 changelog 形式；可能需要自定义渲染。
- 如果在迁移期间旧的 `semantic-release` 和新的 `release-please` 流程重叠，很可能会出现重复或冲突的发布写入。
- 承载版本的元数据和描述性/计数性元数据之间的区别必须保持明确；否则脚本可能会覆盖应保持手动的用户编辑文档。
- 发布预览质量很重要。如果干运行模糊或嘈杂，维护者会绕过它，手动批处理目标将被削弱。
- 移除 `release-docs` 可能会暴露其他隐藏的文档/部署假设，特别是如果 GitHub Pages 或文档生成仍依赖于陈旧路径。

## 文档/操作说明

- 记录一个权威的发布路径：推送到 `main` 时维护发布 PR，手动调度时进行干运行预览，合并生成的发布 PR 时进行实际发布。
- 记录一个权威的 changelog：根 `CHANGELOG.md`。
- 记录一个贡献者规则：普通功能 PR 不手动 bump 发布拥有的版本或 changelog 条目。
- 在任何旧发布说明可能被重新发现的地方添加简短的迁移注释，特别是在 `plugins/compound-engineering/CHANGELOG.md` 和已移除的 `release-docs` 命令周围。
- 合并后，运行一次实时的 GitHub Actions 验证，以端到端确认 `release-please` 标签/输出接线和条件 CLI 发布行为。

## 来源与参考

- **原始文档：** [docs/brainstorms/2026-03-17-release-automation-requirements.md](docs/brainstorms/2026-03-17-release-automation-requirements.md)
- 现有发布工作流：`.github/workflows/publish.yml`
- 现有 semantic-release 配置：`.releaserc.json`
- 现有发布拥有的指导：`docs/solutions/plugin-versioning-requirements.md`
- 需要退休的遗留仓库维护命令：`.claude/commands/release-docs.md`
- 安装行为参考：`src/commands/install.ts`
- 外部文档：`release-please` manifest 和发布 PR 文档，GitHub Actions `workflow_dispatch`
