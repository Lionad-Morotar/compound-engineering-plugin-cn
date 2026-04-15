---
title: "基于 release-please 与 GitHub Releases 的多组件插件及市场发布"
category: workflow
date: 2026-03-17
created: 2026-03-17
severity: process
component: release-automation
tags:
  - release-please
  - semantic-release
  - github-releases
  - marketplace
  - plugin-versioning
  - ci
  - automation
  - release-process
---

# 基于 release-please 与 GitHub Releases 的多组件插件及市场发布

## 问题

仓库原本只有一条针对 npm CLI 的自动化发布路径，但实际发布模型却分散在多个地方：

- 仅作用于根目录的 `semantic-release`
- 通过 `release-docs` 执行的本地维护者工作流
- 多个携带版本信息的元数据文件
- 不一致的发布说明归属

这使得在 `main` 分支上批量合并变得困难，多位维护者难以共享发布职责，发布说明、插件清单、市场元数据以及计算出的统计数字很容易失去同步。

## 根本原因

发布意图、组件归属、发布说明归属以及元数据同步被拆分到了不同的系统中：

- 合并到 `main` 的 PR 离实际发布事件太近
- 只有根目录 CLI 拥有真正的 CI 托管发布路径
- 插件和市场发布依赖于本地知识和过时的文档
- 仓库存在多个发布面（`cli`、`compound-engineering`、`coding-tutor`、`marketplace`），却没有单一的发布权威

一个相关的贡献者指南问题让情况更糟：根目录的 `CLAUDE.md` 已经变成了一份庞大、过时且部分重复的指令文件，而 `AGENTS.md` 才是更好的规范仓库指南入口。

## 解决方案

将仓库迁移到手动 `release-please` 模式，使用一个常驻发布 PR 并明确各组件归属。

关键决策：

- 对五个发布组件使用 `release-please` manifest 模式：
  - `cli`
  - `compound-engineering`
  - `coding-tutor`
  - `marketplace`（Claude 市场，`.claude-plugin/`）
  - `cursor-marketplace`（Cursor 市场，`.cursor-plugin/`）
- 发布时机保持手动：实际发布在生成的发布 PR 被合并时才发生
- 发布 PR 的维护在推送到 `main` 时自动进行
- 使用 GitHub 发布 PR 和 GitHub Releases 作为新版本的规范发布说明入口
- 用仓库自有的预览、元数据同步和校验脚本替换 `release-docs`
- PR 标题中的 scope 保持可选；通过文件路径判断受影响的组件
- 将 `AGENTS.md` 作为规范文件，并将根目录 `CLAUDE.md` 缩减为兼容性 shim

## 发现的关键限制

`release-please` 不允许包级别的 changelog 路径使用 `..` 向上穿越目录。

第一次线上运行直接暴露了这个问题：

- `release-please failed: illegal pathing characters in path: plugins/compound-engineering/../../CHANGELOG.md`

这意味着多组件仓库无法通过如下 `changelog-path` 值强制将子包发布记录合并到单一的根级 changelog 文件中：

- `../../CHANGELOG.md`
- `../CHANGELOG.md`

实际修复方案：

- 在 `.github/release-please-config.json` 中为所有组件设置 `skip-changelog: true`
- 将 GitHub Releases 作为规范的发布说明入口
- 将 `CHANGELOG.md` 缩减为简单的指针文件
- 在仓库校验中提前拦截非法的向上 changelog 路径，避免合入后才在工作流中失败

## 最终的发布流程

迁移完成后：

1. 常规功能 PR 合并到 `main`。
2. `Release PR` 工作流为仓库更新一个常驻发布 PR。
3. 额外的可发布合并会累积到同一个发布 PR 中。
4. 维护者可以检查该常驻发布 PR，或运行手动预览流程。
5. 实际发布仅在生成的发布 PR 被合并时发生。
6. npm 发布仅在 `cli` 组件属于该次发布时才运行。
7. 各组件的发布说明通过 GitHub releases 发布，例如 `cli-vX.Y.Z` 和 `compound-engineering-vX.Y.Z`。

## 组件规则

- PR 标题决定发布意图：
  - `feat` => minor
  - `fix` / `perf` / `refactor` / `revert` => patch
  - `!` => major
- 文件路径决定组件归属：
  - `src/**`、`package.json`、`bun.lock`、`tests/cli.test.ts` => `cli`
  - `plugins/compound-engineering/**` => `compound-engineering`
  - `plugins/coding-tutor/**` => `coding-tutor`
  - `.claude-plugin/marketplace.json` => `marketplace`
  - `.cursor-plugin/marketplace.json` => `cursor-marketplace`
- 标题中的可选 scope 仅供参考。

这样可以在保持标题简洁的同时，让发布系统决定正确的组件升级。

## 示例

### 一次合并发生，但尚未切分发布

- 一个 `fix:` PR 合并到 `main`
- 常驻发布 PR 更新
- 尚未发布任何内容

### 发布前有更多工作合并

- 之后一个 `feat:` PR 合并到 `main`
- 同一个开放的发布 PR 更新，包含两次变更
- 待发布的升级幅度可能根据全部未发布工作而增加

### 仅插件发布

- 一次变更仅落在 `plugins/coding-tutor/**` 下
- 只有 `coding-tutor` 应该升级
- `compound-engineering`、`marketplace` 和 `cli` 保持不动
- 除非 `cli` 也在该次发布中，否则不应运行 npm 发布

### 仅市场发布

- 新插件被添加到目录，或市场元数据发生变更
- `marketplace` 升级
- 现有插件版本无需因目录变更而强制升级

### 特殊的手动升级

- 维护者认为推断出的升级幅度过小
- 他们使用预览/发布覆盖路径，而不是伪造提交
- 发布仍然通过相同的 CI 托管流程进行

## 发布说明模型

- 待发布状态在一个常驻发布 PR 中可见。
- 已发布的发布历史以 GitHub Releases 为准。
- 组件身份通过组件专属标签体现，例如：
  - `cli-vX.Y.Z`
  - `compound-engineering-vX.Y.Z`
  - `coding-tutor-vX.Y.Z`
  - `marketplace-vX.Y.Z`
  - `cursor-marketplace-vX.Y.Z`
- 根目录 `CHANGELOG.md` 只是指向 GitHub Releases 的指针，不是新版本的规范来源。

## 关键文件

- `.github/release-please-config.json`
- `.github/.release-please-manifest.json`
- `.github/workflows/release-pr.yml`
- `.github/workflows/release-preview.yml`
- `.github/workflows/ci.yml`
- `src/release/components.ts`
- `src/release/metadata.ts`
- `scripts/release/preview.ts`
- `scripts/release/sync-metadata.ts`
- `scripts/release/validate.ts`
- `AGENTS.md`
- `CLAUDE.md`

## 预防措施

- 仅将发布权限保留在 CI 中。
- 不要重新引入仅本地维护者可执行的发布流程或手动管理的版本升级。
- 保持 `AGENTS.md` 的规范地位。如果某个工具仍然需要 `CLAUDE.md`，仅将其用作兼容性 shim。
- 如果工具本身不支持，不要试图将多组件发布说明强制合并到一个提交的 changelog 文件中。
- 在 CI 中校验 `.github/release-please-config.json`，以便在不支持向上 changelog 路径的值到达 GitHub Actions 之前就失败。
- 当插件清单、发布说明描述或市场条目可能发生变更时，运行 `bun run release:validate`。
- 对于通用问题，优先使用维护良好的 CI action，而非自定义校验逻辑。

## 验证清单

合并前：

- 确认 PR 标题通过语义化校验。
- 运行 `bun test`。
- 运行 `bun run release:validate`。
- 对具有代表性的变更文件运行 `bun run release:preview ...`。

将发布系统变更合并到 `main` 后：

- 确认恰好创建或更新了一个常驻发布 PR。
- 确认普通合并到 `main` 不会直接发布 npm。
- 检查发布 PR 中的组件选择、版本和元数据更新是否正确。

合并生成的发布 PR 前：

- 确认未受影响的组件没有变化。
- 确认 `marketplace` 仅在市场级别变更时才升级。
- 确认仅插件变更不会连带影响 `cli`，除非 `src/` 也发生了变化。

合并生成的发布 PR 后：

- 确认 npm 发布仅在 `cli` 属于该次发布时才运行。
- 确认不会出现仅包含生成性改动的递归后续发布 PR。
- 确认预期的组件 GitHub releases 已创建，且发布拥有的元数据与已发布组件一致。

## 相关文档

- `docs/solutions/plugin-versioning-requirements.md`
- `docs/solutions/adding-converter-target-providers.md`
- `AGENTS.md`
- `plugins/compound-engineering/AGENTS.md`
- `docs/specs/kiro.md`
