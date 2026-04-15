---
name: ce-setup
description: "诊断并配置 compound-engineering 环境。检查 CLI 依赖、插件版本和仓库本地配置。为缺失的工具提供引导式安装。在排查缺失工具、验证设置或 onboarding 前使用。"
disable-model-invocation: true
---

# Compound Engineering 设置

## 交互方式

使用平台的阻塞式提问工具逐个向用户提问（例如 Claude Code 中的 `AskUserQuestion`、Codex 中的 `request_user_input`、Gemini 中的 `ask_user`）。如果没有结构化提问工具可用，则将每个问题以编号列表形式呈现，并在继续前等待回复。对于多选问题，接受逗号分隔的数字（例如 `1, 3`）。绝不要跳过或自动配置。

compound-engineering 的交互式设置 — 诊断环境健康状况、清理过时的仓库本地 CE 配置，并帮助配置所需工具。审查智能体选择由 `ce:review` 自动处理；项目特定的审查指南应放在 `CLAUDE.md` 或 `AGENTS.md` 中。

## 阶段 1：诊断

### 步骤 1：确定插件版本

通过读取插件元数据或清单来检测已安装的 compound-engineering 插件版本。这是平台特定的 — 使用任何可用的机制（例如从插件根目录或缓存目录读取 `plugin.json`）。如果无法确定版本，跳过此步骤。

如果找到了版本，通过 `--version` 传递给检查脚本。否则省略该参数。

### 步骤 2：运行健康检查脚本

在运行脚本前，显示："Compound Engineering -- checking your environment..."

运行捆绑的检查脚本。不要手动检查依赖 — 脚本会一次性处理所有 CLI 工具、仓库本地 CE 文件检查和 `.gitignore` 指导。

```bash
bash scripts/check-health --version VERSION
```

如果步骤 1 无法确定版本，则不带版本参数运行：

```bash
bash scripts/check-health
```

脚本参考：`scripts/check-health`

将脚本输出展示给用户。

### 步骤 3：评估结果

**平台检测（预解析）：** !`[ -n "${CLAUDE_PLUGIN_ROOT}" ] && echo "CLAUDE_CODE" || echo "OTHER"`

如果上面一行解析为 `CLAUDE_CODE`，说明这是 Claude Code 会话，`/ce-update` 可用。否则，从输出中省略任何 `/ce-update` 引用。

在诊断报告之后，检查以下情况：

- 是否有依赖缺失（脚本输出中标记为黄色）
- `compound-engineering.local.md` 是否存在且需要清理
- `.compound-engineering/config.local.yaml` 不存在或未安全加入 gitignore
- `.compound-engineering/config.local.example.yaml` 缺失或已过时

如果所有工具都已安装、无需清理仓库本地文件、且 `.compound-engineering/config.local.yaml` 已存在并加入了 gitignore，则显示工具列表和完成消息。从脚本输出中解析工具名称，并用绿色圆圈列出每个工具：

```
 ✅ Compound Engineering setup complete

    Tools: 🟢 agent-browser  🟢 gh  🟢 jq  🟢 vhs  🟢 silicon  🟢 ffmpeg
    Config: ✅

    Run /ce-setup anytime to re-check.
```

如果这是 Claude Code 会话，在消息末尾追加："Run /ce-update to grab the latest plugin version."

在此处停止。

否则进入阶段 2 解决任何问题。先处理仓库本地清理（步骤 4），然后是配置引导（步骤 5），最后是缺失依赖（步骤 6）。

## 阶段 2：修复

### 步骤 4：解决仓库本地 CE 问题

解析仓库根目录（`git rev-parse --show-toplevel`）。如果 `compound-engineering.local.md` 存在于仓库根目录，说明它已过时，因为审查智能体选择是自动的，且 CE 现在使用 `.compound-engineering/config.local.yaml` 来保存任何剩余的机器本地状态。询问是否立即删除它。删除时使用仓库根目录路径。

### 步骤 5：引导项目配置

解析仓库根目录（`git rev-parse --show-toplevel`）。以下所有路径均相对于仓库根目录，而非当前工作目录。

**示例文件（始终刷新）：** 将 `references/config-template.yaml` 复制到 `<repo-root>/.compound-engineering/config.local.example.yaml`，必要时创建目录。此文件会提交到仓库，并始终用最新模板覆盖，以便团队成员可以看到可用设置。

**本地配置（仅创建一次）：** 如果 `.compound-engineering/config.local.yaml` 不存在，询问是否创建：

```
Set up a local config file for this project?
This saves your Compound Engineering preferences (like which tools to use and how workflows behave).
Everything starts commented out -- you only enable what you need.

1. Yes, create it (Recommended)
2. No thanks
```

如果用户同意，将 `references/config-template.yaml` 复制到 `<repo-root>/.compound-engineering/config.local.yaml`。如果 `.compound-engineering/config.local.yaml` 尚未被 `.gitignore` 覆盖，主动添加以下条目：

```text
.compound-engineering/*.local.yaml
```

如果本地配置已存在，检查它是否已安全加入 gitignore。如果没有，主动添加上述 `.gitignore` 条目。

### 步骤 6：提供安装选项

使用多选问题展示缺失的依赖，所有项目默认预选。使用脚本诊断输出中的安装命令和 URL。

```
The following tools are missing. Select which to install:
(All items are pre-selected)

Recommended:
  [x] agent-browser - Browser automation for testing and screenshots
  [x] gh - GitHub CLI for issues and PRs
  [x] jq - JSON processor
  [x] vhs (charmbracelet/vhs) - Create GIFs from CLI output
  [x] silicon (Aloxaf/silicon) - Generate code screenshots
  [x] ffmpeg - Video processing for feature demos
```

仅显示实际缺失的依赖。已安装的项目省略。

### 步骤 7：安装选中的依赖

按顺序处理每个选中的依赖：

1. **显示安装命令**（来自诊断输出）并请求批准：

   ```
   Install agent-browser?
   Command: CI=true npm install -g agent-browser --no-audit --no-fund --loglevel=error && agent-browser install && npx skills add https://github.com/vercel-labs/agent-browser --skill agent-browser -g -y

   1. Run this command
   2. Skip - I'll install it manually
   ```

2. **如果批准：** 使用 shell 执行工具运行安装命令。命令完成后，通过运行依赖的检查命令（例如 `command -v agent-browser`）验证安装。

3. **如果验证成功：** 报告成功。

4. **如果验证失败或安装出错：** 显示项目 URL 作为回退，并继续处理下一个依赖。

### 步骤 8：总结

显示简要总结：

```
 ✅ Compound Engineering setup complete

    Installed: agent-browser, gh, jq
    Skipped:   rtk

    Run /ce-setup anytime to re-check.
```

如果这是 Claude Code 会话（根据步骤 3 中的平台检测），追加："Run /ce-update to grab the latest plugin version."
