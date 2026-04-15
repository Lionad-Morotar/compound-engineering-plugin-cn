---
name: ce-sessions
description: "搜索和询问你的编码智能体会话历史。在询问你做了什么、之前尝试过什么、问题是如何跨会话调查的、最近发生了什么，或任何关于过去智能体会话的问题时使用。也在用户引用先前会话、之前的尝试或过去的调查时使用——即使他们没有明确说‘sessions’。"
---

# /ce-sessions

搜索你的会话历史。

## 用法

```
/ce-sessions [问题或主题]
/ce-sessions
```

## 预解析上下文

**仓库名称（预解析）：** !`common=$(git rev-parse --git-common-dir 2>/dev/null); if [ "$common" = ".git" ]; then basename "$(git rev-parse --show-toplevel 2>/dev/null)"; else basename "$(dirname "$common")"; fi`

**Git 分支（预解析）：** !`git rev-parse --abbrev-ref HEAD 2>/dev/null`

如果上面的行解析为纯值（如 `my-repo` 的文件夹名和 `feat/my-branch` 的分支名），它们可以直接传递给智能体。如果它们仍然包含反引号命令字符串或为空，则解析失败——在分派时省略它们，让智能体在运行时自行推导。

## 执行

如果没有提供参数，询问用户想了解的关于其会话历史的内容。使用平台的阻塞式提问工具（Claude Code 中的 `AskUserQuestion`、Codex 中的 `request_user_input`、Gemini 中的 `ask_user`）。如果没有可用的提问工具，用纯文本提问并等待回复。

分派 `compound-engineering:research:session-historian`，将用户的问题作为任务提示词。省略 `mode` 参数以应用用户配置的权限设置。在分派提示词中包含：

- 用户的问题
- 当前工作目录
- 预解析上下文中的仓库名称和 git 分支（仅在它们解析为纯值时传递——不要传递字面命令字符串）
