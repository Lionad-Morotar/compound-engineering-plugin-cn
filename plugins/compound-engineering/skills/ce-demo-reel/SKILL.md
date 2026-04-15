---
name: ce-demo-reel
description: "为 PR 描述捕获视觉演示素材（GIF、终端录制、截图）。在交付 UI 变更、CLI 功能或任何具有可观察行为且需要视觉证明的工作时使用。也在被要求添加演示、录制 GIF、截取功能截图、展示视觉上的变化、创建演示素材、捕获证据、为 PR 添加证明或创建前后对比时使用。"
argument-hint: "[要捕获的内容，例如 '新的设置页面' 或 'migrate 命令的 CLI 输出']"
---

# 演示素材

检测项目类型，推荐捕获层级，录制视觉证据，上传到公开 URL，并返回供 PR 使用的 markdown。

**证据意味着使用产品本身，而不是运行测试。** "我运行了 npm test" 是测试证据。证据捕获是运行实际的 CLI 命令、打开 Web 应用、发起 API 调用或触发功能。这个区别是绝对的——测试输出永远不应被标记为"演示"或"截图"。

如果实际使用产品不可行（需要 API 密钥、云端部署、付费服务、机器人令牌），请明确说明："真实证据需要 [X]。建议改用 [回退方案]。" 不要默默跳到"不需要证据"或用测试输出来替代。

永远不要生成虚假或占位符的图片/GIF URL。如果上传失败，报告失败。

## 参数

解析 `$ARGUMENTS`：
- **要捕获的内容**：对要演示的功能或行为的描述。如果提供了，用它来指导要访问的页面、要运行的命令或要捕获的状态。
- 如果为空，从可恢复的分支或 PR 上下文中推断要捕获的内容。如果在那之后目标仍然不明确，在继续之前询问用户想要演示什么。

## 步骤 0：发现捕获目标

将目标发现视为无状态且感知分支的。智能体可能在工作已经完成后的新会话中被调用，所以不要依赖对话历史，也不要假设调用者知道正确的产物。

如果被另一个 skill 调用，将调用者提供的目标视为提示，而非证据。在捕获任何内容之前重新运行目标发现和验证。

使用最轻量的可用上下文来识别最佳证据目标：

- 当前分支名称
- 开放的 PR 标题和描述（如果存在）
- 相对于基础分支的变更文件和 diff
- 最近的提交
- 仅当计划文件明显被分支、PR、参数或调用者上下文引用时才使用它

形成一个捕获假设："最佳证据似乎是 [行为]。"

只有当存在唯一一个高置信度的可观察行为，并且存在从工作空间运行它的合理方式时，才无需询问直接继续。当多个行为都合理、diff 没有揭示如何运行该行为，或请求的目标无法映射到产品表面时，询问用户要演示什么。

当 diff 仅包含文档、仅 markdown、仅配置、仅 CI、仅测试，或是没有可观察输出变化的纯内部重构时，以明确的理由跳过证据收集。

## 步骤 1：运行功能

在捕获任何内容之前，通过实际使用来验证功能是否正常工作：

- **CLI 工具**：运行新增/变更的命令并确认输出正确
- **Web 应用**：导航到新增/变更的页面并确认渲染正确
- **库**：运行使用新增/变更 API 的示例代码
- **Bug 修复**：重现原始的 bug 场景并确认已修复

使用构建功能的工作空间。不要从头重新安装。如果设置需要凭据或服务，使用平台的阻塞式提问工具（Claude Code 中的 `AskUserQuestion`、Codex 中的 `request_user_input`、Gemini 中的 `ask_user`）来询问用户。

## 步骤 2：检测项目类型

使用步骤 0 中的捕获目标来决定要分类哪个目录。如果 diff 触及了具有自己包清单的特定子目录（例如 `packages/cli/`、`apps/web/`），则将该目录作为根传递。否则使用仓库根目录。

```bash
python3 scripts/capture-demo.py detect --repo-root [TARGET_DIR]
```

这会输出包含 `type` 和 `reason` 的 JSON。结果是一个信号，而非门槛。如果智能体在步骤 0 中的理解与脚本的分类相矛盾（例如，diff 明显改变了 CLI 行为，但仓库根目录因为旁边有个 Next.js 应用而分类为 `web-app`），则以智能体的判断为准。

## 步骤 3：评估变更类型

步骤 0 已经处理了"没有可观察行为"的提前退出。此步骤将**确实**有可观察行为的变更分类为 `motion`（动态）或 `states`（状态），以指导层级选择。

如果参数描述了要捕获的内容，则基于描述进行分类。否则，使用步骤 0 中的 diff 上下文。

**变更分类：**

1. **涉及运动或交互？**（动画、输入流程、拖拽、实时更新、持续的 CLI 输出）-> 分类为 `motion`。
2. **涉及离散状态？**（前后 UI、新页面、有输出的命令、API 响应）-> 分类为 `states`。

| 变更特征 | 分类 |
|---|---|
| 动画、输入、拖拽、流式输出 | `motion` |
| 新 UI、前后对比、命令输出、API 响应 | `states` |

**功能 vs Bug 修复 —— 要演示什么：**

- **新功能 (`feat`)**：演示功能正常工作。展示高光时刻——功能正在发挥作用。
- **Bug 修复 (`fix`)**：展示前后对比。重现原始的损坏状态（如果可能），然后展示修复。如果无法重现损坏状态（工作空间中已修复），则捕获修复后的状态并描述之前哪里坏了。

从提交信息、分支名称或计划文件 frontmatter（`type: feat` 或 `type: fix`）推断 feat vs fix。如果不清楚，询问。

## 步骤 4：工具预检

运行预检检查：

```bash
python3 scripts/capture-demo.py preflight
```

这会输出 JSON，包含每个工具的布尔可用性：`agent_browser`、`vhs`、`silicon`、`ffmpeg`、`ffprobe`。根据结果向用户打印一份人类可读的摘要，并注明缺失工具的安装命令（例如 `brew install charmbracelet/tap/vhs` 安装 vhs，`brew install silicon` 安装 silicon，`brew install ffmpeg` 安装 ffmpeg）。

## 步骤 5：创建运行目录

在 OS 临时位置创建一个每次运行的临时目录：

```bash
mktemp -d -t demo-reel-XXXXXX
```

将输出用作 `RUN_DIR`。将这个具体的运行目录传递给每个层级引用。证据产物是临时的——它们会被上传到公开 URL 然后丢弃。OS 临时目录是存放它们的正确位置，而不是仓库树内。

## 步骤 6：推荐层级并询问用户

使用步骤 2 的项目类型、步骤 3 的变更分类和步骤 4 的预检 JSON 运行推荐脚本：

```bash
python3 scripts/capture-demo.py recommend --project-type [TYPE] --change-type [motion|states] --tools '[PREFLIGHT_JSON]'
```

这会输出 JSON，包含 `recommended`（最佳层级）、`available`（工具已存在的层级列表）和 `reasoning`。

通过平台的阻塞式提问工具（Claude Code 中的 `AskUserQuestion`、Codex 中的 `request_user_input`、Gemini 中的 `ask_user`）向用户展示可用层级。标记推荐的层级。始终将"不需要证据"作为最后一个选项。

**问题：** "应该如何为此变更捕获证据？"

**选项**（仅显示 `available` 列表中的层级，按推荐顺序排列）：
1. **Browser reel** —— 智能体浏览器截图拼接成动画 GIF。最适合 Web 应用。
2. **Terminal recording** —— VHS 终端录制为 GIF。最适合有交互/动态的 CLI 工具。
3. **Screenshot reel** —— 样式化的终端帧拼接成动画 GIF。最适合离散的 CLI 步骤。
4. **Static screenshots** —— 单独的 PNG。当其他工具不可用时作为回退。
5. **No evidence needed** —— diff 本身就说明了一切。最适合纯文本或配置变更。

如果提问工具不可用（后台智能体、批处理模式），展示编号选项并等待用户回复后再继续。

## 步骤 7：执行选定的层级

将步骤 0 的捕获假设和步骤 1 的功能运行结果带入层级执行——这些决定了要访问哪些具体页面、要运行哪些命令或要对哪些状态截图。将层级引用中的 `[RUN_DIR]` 替换为步骤 5 中的具体路径。

为选定的层级加载适当的引用文件：

- **Browser reel** -> 阅读 `references/tier-browser-reel.md`
- **Terminal recording** -> 阅读 `references/tier-terminal-recording.md`
- **Screenshot reel** -> 阅读 `references/tier-screenshot-reel.md`
- **Static screenshots** -> 阅读 `references/tier-static-screenshots.md`
- **No evidence needed** -> 跳到输出。将 `evidence_url` 设为 null，`evidence_label` 设为 null。

**运行时失败回退：** 如果选定的层级在执行过程中失败（工具崩溃、服务器不可访问、录制产生空输出），则回退到下一个可用层级，而不是完全失败。回退顺序为：browser reel -> static screenshots，terminal recording -> screenshot reel -> static screenshots，screenshot reel -> static screenshots。Static screenshots 是最终回退——如果连它也失败，报告失败并让用户决定。

## 步骤 8：上传和审批

在选定层级生成产物后，阅读 `references/upload-and-approval.md` 以了解上传到公开主机、用户审批门槛和 markdown 嵌入生成。

## 输出

将这些值返回给调用者（例如 git-commit-push-pr）：

```
=== Evidence Capture Complete ===
Tier: [browser-reel / terminal-recording / screenshot-reel / static / skipped]
Description: [一句话描述证据展示了什么]
URL: [公开 URL 或 "none"（static screenshots 多个 URL 用逗号分隔）]
=== End Evidence ===
```

`Description` 是一行摘要，源自步骤 0 的捕获假设（例如，"CLI detect 命令分类 3 种项目类型并推荐捕获层级"）。调用者决定如何将 URL 格式化为 PR 描述。

- `Tier: skipped` 或 `URL: "none"` 表示没有捕获证据。

**标签约定：**
- Browser reel、terminal recording、screenshot reel：标记为 "Demo"
- Static screenshots：标记为 "Screenshots"
- 调用者在格式化时应用标签。ce-demo-reel 不生成 markdown。
- 测试输出永远不被标记为 "Demo" 或 "Screenshots"
