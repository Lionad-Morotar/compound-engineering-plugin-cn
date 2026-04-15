---
name: report-bug-ce
description: 报告 compound-engineering 插件中的 bug
argument-hint: "[可选：bug 的简要描述]"
disable-model-invocation: true
---

# 报告 Compound Engineering 插件 Bug

报告使用 compound-engineering 插件时遇到的 bug。本 skill 收集结构化信息，并为维护者创建 GitHub issue。

## 步骤 1：收集 Bug 信息

向用户询问以下问题（使用平台的阻塞式提问工具——例如 Claude Code 中的 `AskUserQuestion`、Codex 中的 `request_user_input`、Gemini 中的 `ask_user`——或列出编号选项并等待回复）：

**问题 1：Bug 类别**
- 你遇到了什么类型的问题？
- 选项：智能体无法工作、命令无法工作、skill 无法工作、MCP 服务器问题、安装问题、其他

**问题 2：具体组件**
- 哪个具体组件受到影响？
- 询问智能体、命令、skill 或 MCP 服务器的名称

**问题 3：发生了什么（实际行为）**
- 询问："使用这个组件时发生了什么？"
- 获取对实际行为的清晰描述

**问题 4：应该发生什么（预期行为）**
- 询问："你期望发生什么？"
- 获取对预期行为的清晰描述

**问题 5：复现步骤**
- 询问："在 bug 发生前你执行了哪些步骤？"
- 获取复现步骤

**问题 6：错误信息**
- 询问："你是否看到了任何错误信息？如果有，请分享。"
- 捕获任何错误输出

## 步骤 2：收集环境信息

自动收集环境详情。检测编码智能体平台并收集可用信息：

**操作系统信息（所有平台）：**
```bash
uname -a
```

**插件版本：** 读取插件清单或已安装插件元数据。常见位置：
- Claude Code: `~/.claude/plugins/installed_plugins.json`
- Codex: `.codex/plugins/` 或项目配置
- 其他平台：检查平台的插件注册表

**智能体 CLI 版本：** 运行平台的版本命令：
- Claude Code: `claude --version`
- Codex: `codex --version`
- 其他平台：使用相应的 CLI 版本标志

如果任何命令失败，记录 "unknown" 并继续——不要阻塞报告。

## 步骤 3：格式化 Bug 报告

创建结构良好的 bug 报告：

```markdown
## Bug 描述

**组件：** [类型] - [名称]
**摘要：** [来自参数或收集信息的简要描述]

## 环境

- **插件版本：** [来自插件清单/注册表]
- **智能体平台：** [例如 Claude Code, Codex, Copilot, Pi, Kilo]
- **智能体版本：** [来自 CLI 版本命令]
- **操作系统：** [来自 uname]

## 实际行为

[实际行为描述]

## 预期行为

[预期行为描述]

## 复现步骤

1. [步骤 1]
2. [步骤 2]
3. [步骤 3]

## 错误信息

[任何错误输出]

## 附加上下文

[任何其他相关信息]

---
*通过 `/report-bug-ce` skill 报告*
```

## 步骤 4：创建 GitHub Issue

使用 GitHub CLI 创建 issue：

```bash
gh issue create \
  --repo EveryInc/compound-engineering-plugin \
  --title "[compound-engineering] Bug: [简要描述]" \
  --body "[来自步骤 3 的格式化 bug 报告]" \
  --label "bug,compound-engineering"
```

**注意：** 如果标签不存在，则不带标签创建：
```bash
gh issue create \
  --repo EveryInc/compound-engineering-plugin \
  --title "[compound-engineering] Bug: [简要描述]" \
  --body "[格式化 bug 报告]"
```

## 步骤 5：确认提交

Issue 创建后：
1. 向用户显示 issue URL
2. 感谢他们报告 bug
3. 告知维护者（Kieran Klaassen）会收到通知

## 输出格式

```
Bug 报告提交成功！

Issue: https://github.com/EveryInc/compound-engineering-plugin/issues/[编号]
标题: [compound-engineering] Bug: [描述]

感谢你帮助改进 compound-engineering 插件！
维护者会尽快审阅你的报告并回复。
```

## 错误处理

- 如果 `gh` CLI 未安装或未认证：提示用户先安装/认证
- 如果 issue 创建失败：显示格式化报告，以便用户手动创建 issue
- 如果缺少必需信息：重新提示该特定字段

## 隐私声明

本 skill 不会收集：
- 个人信息
- API 密钥或凭证
- 项目中的私有代码
- 除基本操作系统信息之外的文件路径

报告中仅包含关于 bug 的技术信息。
