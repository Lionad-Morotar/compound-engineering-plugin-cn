# 层级：浏览器演示动画

捕获 3-5 个关键 UI 状态的浏览器截图，并拼接成动画 GIF。

**最适用于：** Web 应用、可通过 localhost 或 CDP 访问的桌面应用。
**输出：** GIF（通过 ffmpeg 两遍调色板从 PNG 截图拼接而成）
**标签：** "Demo"
**所需工具：** agent-browser、ffmpeg

如果 `agent-browser` 未安装，告知用户："`agent-browser` 未安装。请运行 `/ce-setup` 安装所需依赖。" 然后回退到较低层级（静态截图或跳过）。

## 步骤 1：连接到应用程序

**对于 Web 应用** -- 验证开发服务器是否可访问：

- 读取 `package.json` 中的 `scripts`，查找 `dev`、`start`、`serve` 命令
- 检查 `Procfile`、`Procfile.dev` 或 `bin/dev`（如果存在）
- 检查 `Gemfile` 以确认 Rails（`bin/rails server`）或 Sinatra
- 检查常用端口（3000、5000、8080）上是否有正在运行的进程

如果服务器未运行，告知用户检测到的启动命令，并请用户手动启动它。不要自动启动（它可能需要环境变量、数据库设置等）。

如果用户确认服务器应该正在运行但无法访问，回退到静态截图层级。

一旦可访问，记录基础 URL（例如 `http://localhost:3000`）。

**对于 Electron/桌面应用** -- 通过 Chrome DevTools Protocol (CDP) 连接：

1. 通过探测常用端口检查应用是否已启用 CDP 运行：
   ```bash
   curl -s http://localhost:9222/json/version
   ```
   如果返回 JSON 响应，则应用已就绪 -- 将 agent-browser 连接到它：
   ```bash
   agent-browser connect 9222
   ```

2. 如果未运行，应用需要以 `--remote-debugging-port` 启动。从 `package.json` 检测入口点（查找 `main` 字段或 scripts 中的 `electron`），然后请用户使用以下命令启动它：
   ```
   your-electron-app --remote-debugging-port=9222
   ```
   如果端口 9222 被占用，尝试 9223-9230。

3. 轮询直到 CDP 就绪（30 秒后超时）：
   ```bash
   curl -s http://localhost:9222/json/version
   ```

4. 连接 agent-browser：
   ```bash
   agent-browser connect 9222
   ```

**CDP 优势：** 截图来自渲染器的帧缓冲区，而非 macOS 屏幕捕获 -- 无需辅助功能或屏幕录制权限。

**如果 CDP 连接失败：** 回退到静态截图层级。告知用户："无法通过 CDP 连接到应用。回退到静态截图。"

## 步骤 2：捕获截图

导航到相关页面，并在关键 UI 状态处捕获 3-5 张截图：

1. **初始/空状态** -- 在使用功能之前
2. **导航** -- 用户如何到达该功能（如果不是着陆页）
3. **功能展示** -- 展示功能正常运行的主画面
4. **结果状态** -- 交互之后（数据呈现、项目创建、成功消息）
5. **详情视图**（可选）-- 展开的项目、设置面板、弹窗

对于每张截图，写入由父 skill 创建的具体的 `RUN_DIR`：

```bash
agent-browser open [URL]
```

```bash
agent-browser wait 2000
```

```bash
agent-browser screenshot [RUN_DIR]/frame-01-initial.png
```

**捕获技巧：**
- 使用 URL 导航（`agent-browser open URL`）而不是点击 SPA 元素（在 React/Vue/Svelte SPA 上点击经常失败）
- 导航后等待 2-3 秒让页面稳定
- 捕获完整视口（侧边栏、标题栏为审查者提供上下文）

## 步骤 3：拼接成 GIF

使用捕获流水线脚本规范化帧尺寸，通过两遍调色板拼接，并在超过 10 MB 时自动缩减：

```bash
python3 scripts/capture-demo.py stitch [RUN_DIR]/demo.gif [RUN_DIR]/frame-*.png
```

该脚本处理尺寸规范化（通过 ffprobe + ffmpeg 填充）、拼接 demuxer、调色板生成，以及当 GIF 超过 GitHub 10 MB 内联限制时的自动帧缩减。默认每帧 3 秒。如需调整：

```bash
python3 scripts/capture-demo.py stitch --duration 2.0 [RUN_DIR]/demo.gif [RUN_DIR]/frame-*.png
```

**如果拼接失败：** 使用已捕获的单个 PNG 回退到静态截图层级。如果没有捕获到 PNG，报告失败。

## 步骤 4：清理

GIF 成功创建后，删除单个 PNG 帧。仅保留最终的 GIF 用于上传。

继续执行 `references/upload-and-approval.md`。
