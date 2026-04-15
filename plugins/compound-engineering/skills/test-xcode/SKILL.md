---
name: test-xcode
description: "Build and test iOS apps on simulator using XcodeBuildMCP. Use after making iOS code changes, before creating a PR, or when verifying app behavior and checking for crashes on simulator."
argument-hint: "[scheme name or 'current' to use default]"
disable-model-invocation: true
---

# Xcode Test Skill

使用 XcodeBuildMCP 在模拟器上构建、安装和测试 iOS 应用。捕获截图、日志并验证应用行为。

## 前置条件

- 已安装 Xcode 及命令行工具
- 已连接 XcodeBuildMCP MCP 服务器
- 有效的 Xcode 项目或工作区
- 至少有一个可用的 iOS 模拟器

## 工作流

### 0. 验证 XcodeBuildMCP 是否可用

通过调用 `list_simulators` 工具检查 XcodeBuildMCP MCP 服务器是否已连接。

不同平台的 MCP 工具名称：
- Claude Code: `mcp__xcodebuildmcp__list_simulators`
- 其他平台：使用 `XcodeBuildMCP` 服务器的 `list_simulators` 方法对应的等效 MCP 工具调用

如果未找到该工具或报错，告知用户需要添加 XcodeBuildMCP MCP 服务器：

```
XcodeBuildMCP not installed

通过 Homebrew 安装：
  brew tap getsentry/xcodebuildmcp && brew install xcodebuildmcp

或通过 npx 安装（无需全局安装）：
  npx -y xcodebuildmcp@latest mcp

然后在你的智能体配置中将 "XcodeBuildMCP" 添加为 MCP 服务器，
并重启你的智能体。
```

在确认 XcodeBuildMCP 正常工作之前，不要继续执行。

### 1. 发现项目和 Scheme

调用 XcodeBuildMCP 的 `discover_projs` 工具查找可用项目，然后使用项目路径调用 `list_schemes` 获取可用的 scheme。

如果提供了参数，则使用该 scheme 名称。如果是 "current"，则使用默认/最近使用的 scheme。

### 2. 启动模拟器

调用 `list_simulators` 查找可用的模拟器。使用 `boot_simulator` 和模拟器的 UUID 启动首选模拟器（推荐 iPhone 15 Pro）。

在继续之前，等待模拟器准备就绪。

### 3. 构建应用

使用项目路径和 scheme 名称调用 `build_ios_sim_app`。

**失败时：**
- 捕获构建错误
- 为每个构建错误创建一个 P1 todo
- 向用户报告具体的错误详情

**成功时：**
- 记录构建出的应用路径以供安装
- 继续执行第 4 步

### 4. 安装并启动

1. 使用构建出的应用路径和模拟器 UUID 调用 `install_app_on_simulator`
2. 使用 bundle ID 和模拟器 UUID 调用 `launch_app_on_simulator`
3. 使用模拟器 UUID 和 bundle ID 调用 `capture_sim_logs` 开始捕获日志

### 5. 测试关键页面

对于应用中的每个关键页面：

**截图：**
使用模拟器 UUID 和一个描述性的文件名（例如 `screen-home.png`）调用 `take_screenshot`。

**检查截图：**
- UI 元素是否正确渲染
- 是否没有可见的错误信息
- 是否显示了预期的内容
- 布局是否正确

**检查日志中的错误：**
使用模拟器 UUID 调用 `get_sim_logs`。查找：
- 崩溃
- 异常
- 错误级别的日志信息
- 失败的网络请求

**已知的自动化限制 — SwiftUI Text 链接：**
模拟点击（通过 XcodeBuildMCP 或任何模拟器自动化工具）无法触发带有内联 `AttributedString` 链接的 SwiftUI `Text` 视图上的手势识别器。点击报告成功，但没有任何效果。这是平台限制 — 内联链接在可访问性树中不会作为独立元素暴露。当点击 Text 链接没有可见效果时，提示用户手动在模拟器中点击。如果目标 URL 已知，可以使用 `xcrun simctl openurl <device> <URL>` 直接打开作为回退方案。

### 6. 人工验证（需要时）

在测试需要设备交互的触控流程时，暂停等待人工输入。

| 流程类型 | 询问内容 |
|-----------|-------------|
| Sign in with Apple | "请在模拟器上完成 Sign in with Apple" |
| 推送通知 | "发送一条测试推送并确认它出现" |
| 应用内购买 | "完成一次沙盒购买" |
| 相机/照片 | "授予权限并验证相机是否正常工作" |
| 定位 | "允许定位访问并验证地图是否更新" |
| SwiftUI Text 链接 | "请手动点击 [元素描述] — 自动化点击无法触发内联文本链接" |

使用平台的提问工具向用户提问（例如 Claude Code 中的 `AskUserQuestion`、Codex 中的 `request_user_input`、Gemini 中的 `ask_user`）——或列出编号选项并等待：

```
需要人工验证

此测试需要 [流程类型]。请：
1. [在模拟器上执行的操作]
2. [需要验证的内容]

是否正常工作？
1. 是 - 继续测试
2. 否 - 描述问题
```

### 7. 处理失败

当测试失败时：

1. **记录失败：**
   - 截取错误状态的截图
   - 捕获控制台日志
   - 记录复现步骤

2. **询问用户如何处理：**

   ```
   测试失败：[页面/功能]

   问题：[描述]
   日志：[相关的错误信息]

   如何处理？
   1. 立即修复 - 我将协助调试和修复
   2. 创建 todo - 使用 todo-create skill 添加一个待办事项
   3. 跳过 - 继续测试其他页面
   ```

3. **如果选择 "立即修复"：** 调查、提出修复方案、重新构建并重新测试
4. **如果选择 "创建 todo"：** 加载 `todo-create` skill 并创建一个优先级为 p1、描述为 `xcode-{描述}` 的 todo，然后继续
5. **如果选择 "跳过"：** 记录为已跳过，继续测试

### 8. 测试总结

所有测试完成后，呈现总结：

```markdown
## Xcode 测试结果

**项目：** [项目名称]
**Scheme：** [scheme 名称]
**模拟器：** [模拟器名称]

### 构建：成功 / 失败

### 测试页面数：[数量]

| 页面 | 状态 | 备注 |
|--------|--------|-------|
| 启动 | 通过 | |
| 首页 | 通过 | |
| 设置 | 失败 | 点击时崩溃 |
| 个人资料 | 跳过 | 需要登录 |

### 控制台错误：[数量]
- [列出的任何错误]

### 人工验证：[数量]
- Sign in with Apple: 已确认
- 推送通知: 已确认

### 失败：[数量]
- 设置页面 - 导航时崩溃

### 创建的 Todos：[数量]
- `006-pending-p1-xcode-settings-crash.md`

### 结果：[通过 / 失败 / 部分通过]
```

### 9. 清理

测试完成后：

1. 使用模拟器 UUID 调用 `stop_log_capture`
2. 可选：使用模拟器 UUID 调用 `shutdown_simulator`

## 快速使用示例

```bash
# 使用默认 scheme 测试
/test-xcode

# 测试特定 scheme
/test-xcode MyApp-Debug

# 在做出更改后测试
/test-xcode current
```

## 与 ce:review 的集成

在审查涉及 iOS 代码的 PR 时，`ce:review` 工作流可以生成一个智能体来运行此 skill，在模拟器上构建、测试关键页面并检查崩溃。
