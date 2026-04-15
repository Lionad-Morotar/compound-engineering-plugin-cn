---
title: "refactor: 更新 dspy-ruby skill 到 DSPy.rb v0.34.3 API"
type: refactor
date: 2026-02-09
---

# 更新 dspy-ruby Skill 到 DSPy.rb v0.34.3 API

## 问题

`dspy-ruby` skill 使用了过时的 API 模式（`.forward()`、`result[:field]`、内联 `T.enum([...])`、`DSPy::Tool`），并且缺少 10+ 个功能（events、lifecycle callbacks、GEPA、evaluation framework、BAML/TOON、storage 等）。

## 解决方案

以 engineering skill 为基础（已有正确的 API），用官方文档内容增强，重写所有参考文件和模板。

### 来源优先级（冲突时）

1. **官方文档** (`../dspy.rb/docs/src/`) —— API 正确性的唯一来源
2. **Engineering skill** (`../engineering/.../dspy-rb/SKILL.md`) —— 结构/风格的唯一来源
3. **NavigationContext 头脑风暴** —— 仅用于 Typed Context 模式

## 需要更新的文件

### 核心 (SKILL.md)

1. **`skills/dspy-ruby/SKILL.md`** —— 从 engineering 基础复制，然后：
   - 修复 frontmatter：`name: dspy-rb` → `name: dspy-ruby`，保持长描述格式
   - 在 "Guidelines for Claude" 之前添加：Events System、Lifecycle Callbacks、Fiber-Local LM Context、Evaluation Framework、GEPA Optimization、Typed Context Pattern、Schema Formats (BAML/TOON) 等章节
   - 使用 markdown 链接更新 Resources 部分，包含 5 个 references + 3 assets
   - 将反引号引用修复为 markdown 链接格式

### References（按主题文档批次重写）

2. **`references/core-concepts.md`** —— 重写
   - 来源：`core-concepts/signatures.md`、`modules.md`、`predictors.md`、`advanced/complex-types.md`
   - 覆盖：signatures（Date/Time types、T::Enum、defaults、field descriptions、BAML/TOON、recursive types）、modules（.call() API、lifecycle callbacks、instruction update contract）、predictors（全部 4 种类型、concurrent predictions）、type system（discriminators、union types）

3. **`references/toolsets.md`** —— 新增
   - 来源：`core-concepts/toolsets.md`、`toolsets-guide.md`
   - 覆盖：Tools::Base、Tools::Toolset DSL、使用 Sorbet sigs 的类型安全、schema generation、built-in toolsets、testing

4. **`references/providers.md`** —— 重写
   - 来源：`llms.txt.erb`、engineering SKILL.md、`core-concepts/module-runtime-context.md`
   - 覆盖：per-provider adapters、RubyLLM unified adapter、Rails initializer、fiber-local LM context (`DSPy.with_lm`)、feature-flagged model selection、compatibility matrix

5. **`references/optimization.md`** —— 重写
   - 来源：`optimization/miprov2.md`、`gepa.md`、`evaluation.md`、`production/storage.md`
   - 覆盖：MIPROv2（dspy-miprov2 gem、AutoMode presets）、GEPA（dspy-gepa gem、feedback maps）、Evaluation（DSPy::Evals、built-in metrics、DSPy::Example）、Storage（ProgramStorage）

6. **`references/observability.md`** —— 新增
   - 来源：`production/observability.md`、`core-concepts/events.md`、`advanced/observability-interception.md`
   - 覆盖：event system（module-scoped + global）、dspy-o11y gems、Langfuse（env vars）、score reporting（DSPy.score()）、observation types、DSPy::Context.with_span

### Assets（重写到当前 API）

7. **`assets/signature-template.rb`** —— T::Enum classes、`description:` kwarg、Date/Time types、defaults、union types、`.call()` / `result.field` 使用示例

8. **`assets/module-template.rb`** —— `.call()` API、`result.field`、Tools::Base、lifecycle callbacks、`DSPy.with_lm`、`configure_predictor`

9. **`assets/config-template.rb`** —— RubyLLM adapter、`structured_outputs: true`、`after_initialize` Rails pattern、dspy-o11y env vars、feature-flagged model selection

### 元数据

10. **`.claude-plugin/plugin.json`** —— 版本 `2.31.0` → `2.31.1`

11. **`CHANGELOG.md`** —— 在 `### Changed` 下添加 `[2.31.1] - 2026-02-09` 条目

## 验证

```bash
# 没有旧 API 模式
grep -n '\.forward(\|result\[:\|T\.enum(\[\|DSPy::Tool[^s]' plugins/compound-engineering/skills/dspy-ruby/SKILL.md

# 没有反引号引用
grep -E '`(references|assets|scripts)/' plugins/compound-engineering/skills/dspy-ruby/SKILL.md

# Frontmatter 正确
head -4 plugins/compound-engineering/skills/dspy-ruby/SKILL.md

# JSON 有效
cat plugins/compound-engineering/.claude-plugin/plugin.json | jq .

# 所有文件存在
ls plugins/compound-engineering/skills/dspy-ruby/{references,assets}/
```

## 成功标准

- [x] 所有 API 模式已更新（`.call()`、`result.field`、`T::Enum`、`Tools::Base`）
- [x] 新功能已覆盖：events、callbacks、fiber-local LM、GEPA、evals、BAML/TOON、storage、score API、RubyLLM、typed context
- [x] 5 个 reference 文件已存在（core-concepts、toolsets、providers、optimization、observability）
- [x] 3 个 asset 模板已更新到当前 API
- [x] YAML frontmatter：`name: dspy-ruby`，描述包含 "what" 和 "when"
- [x] 所有 reference 链接使用 `[file.md](./references/file.md)` 格式
- [x] 写作风格：祈使句，没有 "you should"
- [x] 版本提升到 `2.31.1`，CHANGELOG 已更新
- [x] 验证命令全部通过

## 来源材料

- Engineering skill: `/Users/vicente/Workspaces/vicente.services/engineering/plugins/engineering-skills/skills/dspy-rb/SKILL.md`
- 官方文档: `/Users/vicente/Workspaces/vicente.services/dspy.rb/docs/src/`
- NavigationContext 头脑风暴: `/Users/vicente/Workspaces/vicente.services/observo/observo-server/docs/brainstorms/2026-02-09-typed-navigation-context-brainstorm.md`
