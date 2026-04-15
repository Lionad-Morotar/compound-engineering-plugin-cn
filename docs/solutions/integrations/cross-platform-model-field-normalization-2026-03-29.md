---
title: "目标转换器的跨平台 model 字段规范化"
date: 2026-03-29
category: integration-issues
module: src/converters
problem_type: integration_issue
component: tooling
symptoms:
  - "目标平台收到无法解析的原始 Claude model 别名（例如 'sonnet'）"
  - "Qwen 转换器将 model 别名映射到错误的规范名称（claude-sonnet 而非 claude-sonnet-4-6）"
  - "OpenClaw 和 Copilot 以目标平台无法使用的格式传递未规范化的 model 值"
  - "CLAUDE_FAMILY_ALIASES 和 normalizeModel 逻辑在转换器之间重复，且别名值不一致"
root_cause: config_error
resolution_type: code_fix
severity: medium
tags:
  - model-normalization
  - converters
  - cross-platform
  - opencode
  - qwen
  - droid
  - copilot
  - openclaw
  - codex
---

# 目标转换器的跨平台 model 字段规范化

## 问题

Claude Code 在 agent 和 command frontmatter 中使用裸 model 别名（`model: sonnet`、`model: haiku`、`model: opus`）。每个目标平台对 model 字段期望不同的格式，但转换器对此处理不一致 —— 有些直接透传原始值，有些则有重复且别名映射错误的规范化逻辑。

## 症状

- OpenClaw 直接透传 `model: sonnet` —— 在期望 `anthropic/claude-sonnet-4-6` 的平台上无效
- Qwen 将 `sonnet` 映射为 `anthropic/claude-sonnet` 而非 `anthropic/claude-sonnet-4-6`（其本地副本的 `CLAUDE_FAMILY_ALIASES` 中别名错误）
- Copilot 直接透传原始 Claude model ID 如 `claude-sonnet-4-20250514` —— Copilot 使用显示名称格式（"Claude Opus 4.5"），而非 model ID
- Codex 未输出 model 字段 —— 行为正确，但纯属偶然（没有刻意处理）
- Droid 直接透传 —— 行为正确，但未记录为有意为之
- OpenCode 和 Qwen 转换器中存在两份 `CLAUDE_FAMILY_ALIASES` 副本，且值不同

## 尝试过但无效的方案

- **直接透传 model**：对 Droid 有效（Factory 原生解析裸别名），但会破坏 OpenClaw/Qwen/OpenCode
- **将裸别名映射到不完整的 model 名称**：Qwen 的 `sonnet` -> `claude-sonnet` 是错误的；正确应为 `claude-sonnet-4-6`
- **假设所有目标都想要相同的 model 格式**：每个平台有着根本不同的期望
- **假设 Codex skill 支持 frontmatter 中的 model 覆盖**：不支持 —— 已由 Rust 源码 `SkillFrontmatter` 结构体验证，该结构仅包含 `name` 和 `description`
- **最初假设 Qwen 应该完全丢弃 model**：错误 —— Qwen 是多提供商平台，通过 `settings.json` 中的 `anthropic` 提供商配置支持 Anthropic model
- **最初假设 Copilot 不支持 model**：错误 —— Copilot 支持多 model（包括 Claude），但确切格式不确定（显示名称 vs model ID）

## 解决方案

在 `src/utils/model.ts` 中创建了共享的规范化工具：

```typescript
// 裸 Claude 家族别名的单一事实来源
export const CLAUDE_FAMILY_ALIASES: Record<string, string> = {
  haiku: "claude-haiku-4-5",
  sonnet: "claude-sonnet-4-6",
  opus: "claude-opus-4-6",
}

// 解析裸别名，不带提供商前缀（由 Droid 使用）
export function resolveClaudeFamilyAlias(model: string): string

// 基于命名约定添加提供商前缀
export function addProviderPrefix(model: string): string

// 组合：解析 + 前缀（由 OpenCode、Qwen、OpenClaw 使用）
export function normalizeModelWithProvider(model: string): string
```

每个转换器现在使用适当的共享工具：

| 目标平台 | 行为 | `model: sonnet` 的输出 |
|--------|------|----------------------------|
| OpenCode | 解析别名 + 添加提供商前缀 | `anthropic/claude-sonnet-4-6` |
| Qwen | 解析别名 + 添加提供商前缀 | `anthropic/claude-sonnet-4-6` |
| OpenClaw | 解析别名 + 添加提供商前缀 | `anthropic/claude-sonnet-4-6` |
| Droid | 直接透传 | `sonnet` |
| Copilot | 完全丢弃 | （省略） |
| Codex | 完全丢弃 | （省略） |

---

## 为什么有效

每个平台有着根本不同的 model 处理需求：

**需要规范化的平台（OpenCode、Qwen、OpenClaw）：** 这些是多提供商平台，支持 Anthropic、OpenAI、Google 和其他 model 提供商。它们需要带提供商前缀的 ID，如 `anthropic/claude-sonnet-4-6`，以将请求路由到正确的后端。`normalizeModelWithProvider` 函数解析裸别名并添加适当的前缀。

**Droid (Factory) — 透传：** Factory 是多提供商平台，但内部原生解析 Claude 的裸别名（`sonnet`、`opus`、`haiku`）。透传是正确的，并且比规范化为 Factory 也能接受但不需要的格式更简单。Factory 也接受完整的带日期 model ID，如 `claude-sonnet-4-5-20250929`，以及以 `custom:` 为前缀的非 Anthropic model。

**Copilot — 丢弃：** Copilot 在 `.agent.md` frontmatter 中支持 `model` 字段（记录在 `docs/specs/copilot.md` 中），但期望值是 Copilot 特定的显示名称，如 "Claude Opus 4.5" —— 而非 Claude model ID 如 `claude-sonnet-4-20250514` 或裸别名如 `sonnet`。透传 Claude 特定的值会输出一个 Copilot 无法使用的字段。与 Droid（内部解析 `sonnet`）不同，Copilot 没有文档记录的 Claude model ID 解析方式。丢弃更安全：规范说明 "If unset, inherits the default model."。

**Codex — 丢弃：** Codex skill frontmatter（`SKILL.md`）仅支持 `name` 和 `description` 字段。这已通过检查 Rust 源码（`codex-rs/core-skills/src/loader.rs` 中的 `SkillFrontmatter` 结构体）得到确认。Codex 中的 model 选择是通过 `config.toml` 全局设置或运行时的 `/model` 命令，而非按 skill 设置。

---

## 目标平台 model 字段参考

本参考记录了截至 2026-03-29 的研究结果。

### OpenCode
- **Model 格式：** `provider/model-id`（例如 `anthropic/claude-sonnet-4-6`）
- **提供商前缀：** `anthropic/`、`openai/`、`google/`
- **文档：** 在 `.opencode/agents/*.md` 中定义的 agent

### Qwen
- **Model 格式：** `provider/model-id`（例如 `anthropic/claude-sonnet-4-6`）
- **多提供商：** 是 —— 通过 `settings.json` 支持 Anthropic、OpenAI、Google GenAI
- **配置示例：** `"anthropic": [{"id": "claude-sonnet-4-20250514", "name": "Claude Sonnet 4", "envKey": "ANTHROPIC_API_KEY"}]`
- **常见误解：** Qwen 不仅限于其自身的基础 model

### Droid (Factory)
- **Model 格式：** 裸名称（`sonnet`、`claude-sonnet-4-5-20250929`）或 `custom:<model>`（用于 BYOK）
- **原生别名解析：** Factory 内部解析 `sonnet`、`opus`、`haiku`
- **多提供商：** 是 —— 支持 Anthropic、OpenAI、Google 以及 Factory 自己的 `droid-core`
- **文档：** 在 `.factory/droids/*.md` 中定义的自定义 droid

### Copilot
- **Model 格式：** 显示名称（例如 "Claude Opus 4.5"、"GPT-5.2"），可能支持数组语法 `model: ['Claude Opus 4.5', 'GPT-5.2']`
- **多提供商：** 是 —— 支持 Claude 和 GPT model
- **当前转换器行为：** 丢弃（Claude model ID 无法映射到 Copilot 期望的格式）
- **注意：** 规范说明 "may be ignored on github.com" —— model 选择在 IDE 中有效，但在 GitHub web 平台上可能不适用
- **文档：** 在 `.github/agents/*.agent.md` 中定义的 agent

### OpenClaw
- **Model 格式：** `provider/model-id`（与 OpenCode 相同）
- **文档：** 在 `skills/*/SKILL.md` 中定义的 skill

### Codex
- **Skill frontmatter 中的 model 字段：** 不支持
- **支持的 frontmatter 字段：** 仅 `name`、`description`
- **Model 配置：** 全局 `config.toml`（`model = "gpt-5.4"`）或运行时 `/model` 命令
- **有效的 model ID（截至 2026-03）：** `gpt-5.4`（旗舰版）、`gpt-5.4-mini`（快速版）、`gpt-5.3-codex`（编程专用版）
- **已弃用：** `codex-mini-latest`（2026 年 2 月移除）
- **文档：** 在 `.codex/skills/*/SKILL.md` 或 `.agents/skills/*/SKILL.md` 中定义的 skill

---

## 预防措施

1. **实现前先调研：** 添加新的转换器目标时，先通过外部文档调研其 model 字段格式，再假设透传或从其他转换器复制。不同平台之间的格式差异显著。

2. **单一事实来源：** `src/utils/model.ts` 中的 `CLAUDE_FAMILY_ALIASES` 映射是规范的别名映射。当新的 Claude model 世代发布时，只在该文件中更新 —— 不要在各个转换器中分别更新。

3. **测试覆盖：** 在 model 相关变更后运行 `bun test`。测试套件覆盖了所有转换器的 model 处理（`tests/model-utils.test.ts` 以及每个转换器的测试文件）。

4. **不要从字段名假设格式：** frontmatter 中的 `model` 字段并不意味着各平台的格式相同。OpenCode 想要 `anthropic/claude-sonnet-4-6`，Factory 想要 `sonnet`，Copilot 想要 "Claude Sonnet 4"，而 Codex 完全不支持该字段。

5. **不确定时，丢弃：** 如果你无法确信能生成目标平台期望的格式，请省略该字段，而不是输出一个可能无效的值。大多数平台在 model 未设置时都会回退到合理的默认值。

## 相关问题

- `docs/solutions/adding-converter-target-providers.md` —— 转换器架构文档；应更新以将 model 规范化作为转换模式的一部分进行引用
- `docs/solutions/integrations/colon-namespaced-names-break-windows-paths-2026-03-26.md` —— 结构类比：相同的逐目标边界规范化模式
- `docs/specs/codex.md` —— 平台规范（上次验证 2026-01-21）；确认了 skill frontmatter 的限制
