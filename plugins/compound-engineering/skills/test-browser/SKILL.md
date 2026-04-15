---
name: test-browser
description: 对当前 PR 或分支影响的页面运行浏览器测试
argument-hint: "[PR 编号、分支名、'current'，或 --port PORT]"
---

# 浏览器测试 Skill

使用 `agent-browser` CLI 对 PR 或分支更改影响的页面运行端到端浏览器测试。

## 仅将 `agent-browser` 用于浏览器自动化

本工作流专门使用 `agent-browser` CLI。不要使用任何替代的浏览器自动化系统、浏览器 MCP 集成或内置的浏览器控制工具。如果平台提供多种控制浏览器的方式，始终选择 `agent-browser`。

使用 `agent-browser` 进行：打开页面、点击元素、填写表单、截取屏幕截图和抓取渲染后的内容。

平台特定提示：
- 在 Claude Code 中，不要使用 Chrome MCP 工具（`mcp__claude-in-chrome__*`）。
- 在 Codex 中，不要替换为不相关的浏览工具。

## 前提条件

- 本地开发服务器正在运行（例如 `bin/dev`、`rails server`、`npm run dev`）
- `agent-browser` CLI 已安装（见下面的设置）
- 带有待测试更改的 Git 仓库

## 设置

检查 `agent-browser` 是否已安装：

```bash
command -v agent-browser >/dev/null 2>&1 && echo "已安装" || echo "未安装"
```

如果未安装，告知用户："`agent-browser` 未安装。运行 `/ce-setup` 安装所需依赖。" 然后停止——没有 agent-browser，本 skill 无法运行。

## 工作流

### 1. 验证安装

开始前，验证 `agent-browser` 是否可用：

```bash
command -v agent-browser >/dev/null 2>&1 && echo "就绪" || echo "未安装"
```

如果未安装，告知用户："`agent-browser` 未安装。运行 `/ce-setup` 安装所需依赖。" 然后停止。

### 2. 询问浏览器模式

询问用户是要运行 headed 还是 headless（使用平台的提问工具——例如 Claude Code 中的 `AskUserQuestion`、Codex 中的 `request_user_input`、Gemini 中的 `ask_user`——或列出选项并等待回复）：

```
你想观看浏览器测试运行吗？

1. Headed（观看）- 打开可见浏览器窗口，这样你可以看到测试运行
2. Headless（更快）- 在后台运行，更快但不可见
```

存储选择，当用户选择选项 1 时使用 `--headed` 标志。

### 3. 确定测试范围

**如果提供了 PR 编号：**
```bash
gh pr view [number] --json files -q '.files[].path'
```

**如果是 'current' 或为空：**
```bash
git diff --name-only main...HEAD
```

**如果提供了分支名：**
```bash
git diff --name-only main...[branch]
```

### 4. 将文件映射到路由

将更改的文件映射到可测试的路由：

| 文件模式 | 路由 |
|-------------|----------|
| `app/views/users/*` | `/users`、`/users/:id`、`/users/new` |
| `app/controllers/settings_controller.rb` | `/settings` |
| `app/javascript/controllers/*_controller.js` | 使用该 Stimulus 控制器的页面 |
| `app/components/*_component.rb` | 渲染该组件的页面 |
| `app/views/layouts/*` | 所有页面（至少测试首页） |
| `app/assets/stylesheets/*` | 关键页面的视觉回归测试 |
| `app/helpers/*_helper.rb` | 使用该 helper 的页面 |
| `src/app/*` (Next.js) | 对应的路由 |
| `src/components/*` | 使用这些组件的页面 |

根据映射构建要测试的 URL 列表。

### 5. 检测开发服务器端口

按以下优先级确定开发服务器端口：

1. **显式参数** — 如果用户传了 `--port 5000`，直接使用
2. **项目说明** — 检查 `AGENTS.md`、`CLAUDE.md` 或其他说明文件中是否有端口引用
3. **package.json** — 检查 dev/start 脚本中是否有 `--port` 标志
4. **环境文件** — 检查 `.env`、`.env.local`、`.env.development` 中是否有 `PORT=`
5. **默认值** — 回退到 `3000`

```bash
PORT="${EXPLICIT_PORT:-}"
if [ -z "$PORT" ]; then
  PORT=$(grep -Eio '(port\s*[:=]\s*|localhost:)([0-9]{4,5})' AGENTS.md 2>/dev/null | grep -Eo '[0-9]{4,5}' | head -1)
  if [ -z "$PORT" ]; then
    PORT=$(grep -Eio '(port\s*[:=]\s*|localhost:)([0-9]{4,5})' CLAUDE.md 2>/dev/null | grep -Eo '[0-9]{4,5}' | head -1)
  fi
fi
if [ -z "$PORT" ]; then
  PORT=$(grep -Eo '\-\-port[= ]+[0-9]{4,5}' package.json 2>/dev/null | grep -Eo '[0-9]{4,5}' | head -1)
fi
if [ -z "$PORT" ]; then
  PORT=$(grep -h '^PORT=' .env .env.local .env.development 2>/dev/null | tail -1 | cut -d= -f2)
fi
PORT="${PORT:-3000}"
echo "Using dev server port: $PORT"
```

### 6. 验证服务器是否运行

```bash
agent-browser open http://localhost:${PORT}
agent-browser snapshot -i
```

如果服务器未运行，告知用户：

```
端口 ${PORT} 上没有运行服务器

请启动你的开发服务器：
- Rails: `bin/dev` 或 `rails server`
- Node/Next.js: `npm run dev`
- 自定义端口：使用 `--port <你的端口>` 重新运行本 skill

然后重新运行本 skill。
```

### 7. 测试每个受影响的页面

对于每个受影响的路由：

**导航并捕获快照：**
```bash
agent-browser open "http://localhost:${PORT}/[route]"
agent-browser snapshot -i
```

**对于 headed 模式：**
```bash
agent-browser --headed open "http://localhost:${PORT}/[route]"
agent-browser --headed snapshot -i
```

**验证关键元素：**
- 使用 `agent-browser snapshot -i` 获取带 refs 的交互元素
- 页面标题/标题存在
- 主要内容已渲染
- 没有可见的错误信息
- 表单具有预期的字段

**测试关键交互：**
```bash
agent-browser click @e1
agent-browser snapshot -i
```

**截取屏幕截图：**
```bash
agent-browser screenshot page-name.png
agent-browser screenshot --full page-name-full.png
```

### 8. 需要时的人工验证

当测试触及需要外部交互的流程时，暂停等待人工输入：

| 流程类型 | 询问内容 |
|-----------|-------------|
| OAuth | "请使用 [提供者] 登录并确认它正常工作" |
| 邮件 | "检查你的收件箱中的测试邮件并确认收到" |
| 支付 | "在沙盒模式下完成一次测试购买" |
| 短信 | "验证你收到了短信验证码" |
| 外部 API | "确认 [服务] 集成正常工作" |

使用平台的提问工具询问用户，或列出编号选项并等待：

```
需要人工验证

本测试触及 [流程类型]。请：
1. [要执行的操作]
2. [要验证的内容]

它是否正常工作？
1. 是 - 继续测试
2. 否 - 描述问题
```

### 9. 处理失败

当测试失败时：

1. **记录失败：**
   - 截取错误状态的屏幕截图：`agent-browser screenshot error.png`
   - 记录确切的复现步骤

2. **询问用户如何继续：**

   ```
   测试失败：[路由]

   问题：[描述]
   控制台错误：[如果有]

   如何继续？
   1. 立即修复 - 我来帮你调试和修复
   2. 创建待办 - 添加一个稍后处理的待办（使用 todo-create skill）
   3. 跳过 - 继续测试其他页面
   ```

3. **如果选择"立即修复"：** 调查、提出修复方案、应用、重新运行失败的测试
4. **如果选择"创建待办"：** 加载 `todo-create` skill 并创建一个优先级为 p1、描述为 `browser-test-{描述}` 的待办，然后继续
5. **如果选择"跳过"：** 记录为已跳过，继续

### 10. 测试摘要

所有测试完成后，展示摘要：

```markdown
## 浏览器测试结果

**测试范围：** PR #[编号] / [分支名]
**服务器：** http://localhost:${PORT}

### 已测试页面：[数量]

| 路由 | 状态 | 备注 |
|-------|--------|-------|
| `/users` | 通过 | |
| `/settings` | 通过 | |
| `/dashboard` | 失败 | 控制台错误：[消息] |
| `/checkout` | 跳过 | 需要支付凭证 |

### 控制台错误：[数量]
- [列出的任何错误]

### 人工验证：[数量]
- OAuth 流程：已确认
- 邮件发送：已确认

### 失败：[数量]
- `/dashboard` - [问题描述]

### 创建的待办：[数量]
- `005-pending-p1-browser-test-dashboard-error.md`

### 结果：[通过 / 失败 / 部分通过]
```

## 快速使用示例

```bash
# 测试当前分支更改（自动检测端口）
/test-browser

# 测试特定 PR
/test-browser 847

# 测试特定分支
/test-browser feature/new-dashboard

# 在特定端口上测试
/test-browser --port 5000
```

## agent-browser CLI 参考

运行 `agent-browser --help` 查看所有命令。

关键命令：

```bash
# 导航
agent-browser open <url>           # 导航到 URL
agent-browser back                 # 返回
agent-browser close                # 关闭浏览器

# 快照（获取元素 refs）
agent-browser snapshot -i          # 带 refs 的交互元素（@e1、@e2 等）
agent-browser snapshot -i --json   # JSON 输出

# 交互（使用来自 snapshot 的 refs）
agent-browser click @e1            # 点击元素
agent-browser fill @e1 "text"      # 填充输入
agent-browser type @e1 "text"      # 输入而不清除
agent-browser press Enter          # 按键

# 屏幕截图
agent-browser screenshot out.png       # 视口截图
agent-browser screenshot --full out.png # 整页截图

# Headed 模式（可见浏览器）
agent-browser --headed open <url>      # 用可见浏览器打开
agent-browser --headed click @e1       # 在可见浏览器中点击

# 等待
agent-browser wait @e1             # 等待元素
agent-browser wait 2000            # 等待毫秒数
```
