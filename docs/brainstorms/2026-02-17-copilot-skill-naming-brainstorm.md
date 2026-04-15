---
date: 2026-02-17
topic: copilot-skill-naming
---

# Copilot Skill 命名：保留命名空间

## 我们在做什么

修改 Copilot 转换器，在将命令转换为 skill 时保留命令命名空间。目前 `workflows:plan` 被扁平化为 `plan`，这个名字过于通用，会在 Copilot 的聊天建议 UI 中与其自带功能发生冲突。

## 为什么选择这个方案

`flattenCommandName` 函数会去掉最后一个冒号之前的所有内容，生成像 `plan`、`review`、`work` 这样过于通用的名称，不利于 Copilot 的 skill 发现 UI。将冒号替换为连字符（`workflows:plan` -> `workflows-plan`）既能保留上下文信息，又符合合法文件名字符的要求。

## 关键决策

- **将冒号替换为连字符**，而不是去掉前缀：`workflows:plan` -> `workflows-plan`
- **仅针对 Copilot** —— 其他转换器（Cursor、Droid 等）保持现有的扁平化行为
- **内容也一并转换** —— 正文中的斜杠命令引用同样使用连字符：`/workflows:plan` -> `/workflows-plan`

## 需要的改动

1. `src/converters/claude-to-copilot.ts` —— 修改 `flattenCommandName`，将冒号替换为连字符
2. `src/converters/claude-to-copilot.ts` —— 更新 `transformContentForCopilot` 中的斜杠命令重写逻辑
3. `tests/copilot-converter.test.ts` —— 更新受影响的测试

## 下一步

-> 直接实现（改动范围小且明确）
