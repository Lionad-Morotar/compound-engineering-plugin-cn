---
title: Codex 转换 Skill、提示词和规范的入口点
category: architecture
tags: [codex, converter, skills, prompts, workflows, deprecation]
created: 2026-03-15
severity: medium
component: codex-target
problem_type: best_practice
root_cause: outdated_target_model
---

# Codex 转换 Skill、提示词和规范的入口点

## 问题

Codex 目标有两个相互冲突的假设：

1. `ce:brainstorm` 和 `ce:plan` 这类复合工作流入口点在文档中被视为斜杠命令风格的界面。
2. Codex 转换器将这些条目安装为复制的 skill，而不是生成的提示词。

这造成了跨工作流交接的不一致运行时。复制的 skill 内容仍然包含 Claude 风格的引用如 `/ce:plan`，但没有对复制的 `SKILL.md` 文件应用 Codex 原生的翻译，也没有为这些工作流 skill 建立清晰的规范 Codex 入口点模型。

## 我们的发现

### 1. Codex 同时支持 skill 和提示词，它们是不同的界面

- Skill 从 skill 根目录加载，如 `~/.codex/skills`，新版 Codex 代码也支持 `.agents/skills`。
- 提示词是 `.codex/prompts` 下单独的显式入口点界面。
- 一个 skill 不会自动成为提示词，一个提示词也不会自动成为 skill。

对于本仓库，这意味着像 `ce:plan` 这样的复制 skill 只是 skill，除非转换器也为它生成一个提示词包装器。

### 2. Codex 的 skill 名称来自目录名

Codex 从 skill 目录的 basename 派生 skill 名称，而不是从我们规范化的连字符转换器名称派生。

含义：

- `~/.codex/skills/ce:plan` 加载为 skill `ce:plan`
- 将其重写为 `ce-plan` 对 skill 间引用是错误的

### 3. 原始 bug 是结构性的，不只是措辞问题

问题不在于 `ce:brainstorm` 需要稍微不同的散文。真正的问题是：

- 复制的 skill 绕过了 Codex 特定的转换
- 工作流交接引用了一个在已安装的 Codex 产物中没有清晰体现的界面

### 4. 废弃的 `workflows:*` 别名在 Codex 中增加噪音

`workflows:*` 名称仅在 Claude 中为了向后兼容而存在。

将它们复制到 Codex 会：

- 重复用户可见的入口点
- 使交接重写复杂化
- 增加哪个名称是规范的歧义

对于 Codex，更简单的模型是将 `ce:*` 视为唯一规范的工作流命名空间，并从安装输出中省略 `workflows:*` 别名。

## 推荐的 Codex 模型

对工作流入口点使用两层映射：

1. **Skill 仍然是实现单元**
   - 使用精确名称复制规范的工作流 skill，如 `ce:plan`
   - 为任何 Codex skill 引用保留精确的 skill 名称

2. **提示词是显式的入口点层**
   - 为规范的用户可见工作流入口点生成提示词包装器
   - 使用 Codex 安全的提示词 slug，如 `ce-plan`、`ce-work`、`ce-review`
   - 提示词包装器委托给精确的底层 skill 名称，如 `ce:plan`

这为 Codex 提供了一个清晰的手动调用界面，同时在内部保留真实的已加载 skill 名称。

## 重写规则

在转换复制的 `SKILL.md` 内容供 Codex 使用时：

- 对规范工作流入口点的引用应指向生成的提示词包装器
  - `/ce:plan` -> `/prompts:ce-plan`
  - `/ce:work` -> `/prompts:ce-work`
- 对废弃别名的引用应规范化为现代的 `ce:*` 提示词
  - `/workflows:plan` -> `/prompts:ce-plan`
- 对非入口点 skill 的引用应使用精确的 skill 名称，而不是规范化的别名
- 实际转换为 Codex 提示词的 Claude 命令可以继续使用 `/prompts:...`

### 回归加固

重写复制的 `SKILL.md` 文件时，只应重写已知的工作流和命令引用。

不要重写任意斜杠形状的文本，例如：

- 应用路由如 `/users` 或 `/settings`
- API 路径段如 `/state` 或 `/ops`
- URL 如 `https://www.proofeditor.ai/...`

未知的斜杠引用应在复制的 skill 内容中保持不变。否则 Codex 安装会在试图规范工作流交接时静默损坏无关的 skill。

从 `~/.claude/skills` 加载的个人 skill 也需要宽容的元数据解析：

- 格式错误的 YAML frontmatter 不应导致整个 skill 消失
- 保留目录名作为稳定的 skill 名称
- 将 frontmatter 元数据视为尽力而为

## 未来的入口点

不要在转换器中硬编码工作流名称的允许列表。

相反，使用稳定的规则：

- `ce:*` = 规范的工作流入口点
  - 自动生成提示词包装器
- `workflows:*` = 废弃的别名
  - 从 Codex 输出中省略
  - 将引用重写为规范的 `ce:*` 目标
- 非 `ce:*` skill = 默认仅作为 skill
  - 如果非 `ce:*` skill 也应作为提示词入口点，请用 Codex 特定的元数据显式标记

这意味着未来的 skill 如 `ce:ideate` 无需手动修改转换器即可工作。

## 实现指导

对于 Codex 目标：

1. 解析足够的 skill frontmatter 以区分命令式入口点 skill 和后台 skill
2. 从 Codex 安装中过滤掉废弃的 `workflows:*` 别名 skill
3. 为规范的 `ce:*` 工作流 skill 生成提示词包装器
4. 对复制的 `SKILL.md` 文件应用 Codex 特定的转换
5. 内部保留精确的 Codex skill 名称
6. 更新 README 措辞，使 Codex 入口点被记录为 Codex 原生界面，而不是假设与 Claude 斜杠命令完全相同

## 预防

在再次修改 Codex 转换器之前：

1. 验证目标界面是 skill、提示词，还是两者皆是
2. 检查 Codex 如何从已安装产物中派生名称
3. 在复制废弃别名之前决定哪些名称是规范的
4. 为复制的 skill 内容添加测试，而不仅仅是生成的提示词内容

## 相关文件

- `src/converters/claude-to-codex.ts`
- `src/targets/codex.ts`
- `src/types/codex.ts`
- `tests/codex-converter.test.ts`
- `tests/codex-writer.test.ts`
- `README.md`
- `plugins/compound-engineering/skills/ce-brainstorm/SKILL.md`
- `plugins/compound-engineering/skills/ce-plan/SKILL.md`
- `docs/solutions/adding-converter-target-providers.md`
