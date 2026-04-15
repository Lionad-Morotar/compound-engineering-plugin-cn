---
name: ce-update
description: |
  检查 compound-engineering 插件是否为最新版本，如果不是则修复过期缓存。
  在用户说 "update compound engineering"、"check compound engineering version"、
  "ce update"、"is compound engineering up to date"、"update ce plugin" 或报告可能由
  过时的 compound-engineering 插件版本引起的问题时使用。此 skill 仅在 Claude Code 中有效 —
  它依赖插件 harness 的缓存布局。
disable-model-invocation: true
ce_platforms: [claude]
---

# 检查并修复插件版本

验证已安装的 compound-engineering 插件版本是否与最新发布版本匹配，如果不匹配则修复过时的市场/缓存状态。仅适用于 Claude Code。

## 预解析上下文

以下三个部分包含预解析数据。只有**插件根路径**决定当前会话是否为 Claude Code — 如果它包含错误哨兵、空值或字面量 `${CLAUDE_PLUGIN_ROOT}` 字符串，请告诉用户此 skill 仅在 Claude Code 中可用并停止。其余两个部分即使在有效的 Claude Code 会话中也可能包含错误哨兵；下面的决策逻辑会处理这些情况。

**插件根路径：**
!`echo "${CLAUDE_PLUGIN_ROOT}" 2>/dev/null || echo '__CE_UPDATE_ROOT_FAILED__'`

**最新发布版本：**
!`gh release list --repo Everyinc/compound-engineering-plugin --limit 30 --json tagName --jq '[.[] | select(.tagName | startswith("compound-engineering-v"))][0].tagName | sub("compound-engineering-v";"")' 2>/dev/null || echo '__CE_UPDATE_VERSION_FAILED__'`

**缓存版本文件夹：**
!`ls "${CLAUDE_PLUGIN_ROOT}/cache/every-marketplace/compound-engineering/" 2>/dev/null || echo '__CE_UPDATE_CACHE_FAILED__'`

## 决策逻辑

### 1. 平台门槛

如果**插件根路径**包含 `__CE_UPDATE_ROOT_FAILED__`、字面量 `${CLAUDE_PLUGIN_ROOT}` 字符串，或为空：告诉用户此 skill 需要 Claude Code 并停止。不再进行后续操作。

### 2. 版本比较

如果**最新发布版本**包含 `__CE_UPDATE_VERSION_FAILED__`：告诉用户无法获取最新发布版本（gh 可能不可用或受速率限制）并停止。

如果**缓存版本文件夹**包含 `__CE_UPDATE_CACHE_FAILED__`：不存在市场缓存。告诉用户："No marketplace cache found — this appears to be a local dev checkout or fresh install." 并停止。

获取**最新发布版本**和**缓存文件夹列表**。

**已是最新** — 恰好存在一个缓存文件夹，且其名称与最新版本匹配：
- 告诉用户："compound-engineering **v{version}** is installed and up to date."

**已过时或已损坏** — 存在多个缓存文件夹，或唯一文件夹名称与最新版本不匹配。使用上面获取的**插件根路径**值来构建删除路径。

**清除过期缓存：**
```bash
rm -rf "<plugin-root-path>/cache/every-marketplace/compound-engineering"
```

告诉用户：
- "compound-engineering was on **v{old}** but **v{latest}** is available."
- "Cleared the plugin cache. Now run `/plugin marketplace update` in this session, then restart Claude Code to pick up v{latest}."
