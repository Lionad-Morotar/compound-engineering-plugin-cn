---
title: 插件版本控制与文档要求
category: workflow
tags: [versioning, changelog, readme, plugin, documentation]
created: 2025-11-24
date: 2026-03-17
severity: process
component: plugin-development
---

# 插件版本控制与文档要求

## 问题

在对 compound-engineering 插件进行更改时，文档可能会与实际组件（agent、command、skill）不同步。这会导致对每个版本包含的内容产生困惑，并使得随时间跟踪变更变得困难。

本文档适用于 `compound-engineering` 插件的发布所拥有的元数据和变更日志表面，而非普通的特性工作。

更广泛的仓库级别发布模型现位于：

- `docs/solutions/workflow/manual-release-please-github-releases.md`

该文档涵盖了常驻发布 PR、跨 `cli`、`compound-engineering`、`coding-tutor` 和 `marketplace` 的组件所有权，以及已发布 release note 的 GitHub Releases 模型。本文档保持更窄的范围：它是为更改 `plugins/compound-engineering/**` 的贡献者提供的插件范围提醒。

## 解决方案

**常规 PR 不应切割插件发布。**

嵌入式插件版本是发布所拥有的元数据。发布自动化在决定哪些已合并的变更一起发布后，准备下一个版本和变更日志条目。由于多个 PR 可能在发布前合并，贡献者不应在单个 PR 中猜测发布版本。

贡献者应：

1. **避免在正常 PR 中进行发布簿记**
   - 不要手动提升 `plugins/compound-engineering/.claude-plugin/plugin.json` 的版本
   - 不要手动提升 `.claude-plugin/marketplace.json` 中 `compound-engineering` 条目的版本
   - 不要在根目录 `CHANGELOG.md` 中切割发布章节

2. **保持实质性文档的准确性**
   - 验证组件数量与实际文件匹配
   - 验证 agent/command/skill 表格的准确性
   - 如果功能发生变化，更新描述
   - 当插件清单或发布所拥有的描述可能发生变化时，运行 `bun run release:validate`

## 插件变更检查清单

```markdown
在提交对 compound-engineering 插件的更改之前：

- [ ] 未在 `plugins/compound-engineering/.claude-plugin/plugin.json` 中手动提升版本
- [ ] 未在 `.claude-plugin/marketplace.json` 中的 `compound-engineering` 条目内手动提升版本
- [ ] 未在 `CHANGELOG.md` 中手动添加发布章节
- [ ] 已验证 README.md 的组件数量
- [ ] 已更新 README.md 表格（如果添加/移除/重命名）
- [ ] 如果组件数量发生变化，已更新 plugin.json 描述
- [ ] `bun run release:validate` 通过
```

## 文件位置

- 插件版本由发布拥有：`plugins/compound-engineering/.claude-plugin/plugin.json`
- 市场条目由发布拥有：`.claude-plugin/marketplace.json`
- 发布说明由发布拥有：GitHub release PR 和 GitHub Releases
- 自述文件：`plugins/compound-engineering/README.md`

## 示例工作流

添加新 agent 时：

1. 在 `plugins/compound-engineering/agents/[category]/` 中创建 agent 文件
2. 更新 `plugins/compound-engineering/README.md`
3. 将插件版本选择和规范 release note 生成留给发布自动化
4. 运行 `bun run release:validate`

## 预防措施

本文档作为一个提醒。当维护者或智能体处理此插件时，他们应该：

1. 在提交更改之前查看本文档
2. 遵循上述检查清单
3. 不要在特性 PR 中猜测发布版本
4. 当问题涉及批次处理、发布 PR 行为或多组件所有权而非仅插件簿记时，参考仓库级别的发布学习文档

## 相关文件

- `plugins/compound-engineering/.claude-plugin/plugin.json`
- `plugins/compound-engineering/README.md`
- `package.json`
- `CHANGELOG.md`
- `docs/solutions/workflow/manual-release-please-github-releases.md`
