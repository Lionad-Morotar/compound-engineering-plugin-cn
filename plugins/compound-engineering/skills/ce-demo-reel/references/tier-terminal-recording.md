# 层级：终端录制

使用 VHS（charmbracelet/vhs）录制终端会话，生成 GIF 演示。

**最适合：** CLI 工具、脚本、具有交互或动态效果的命令行功能（打字、流式输出、渐进渲染）。
**输出：** GIF（直接由 VHS 生成）
**标签：** "Demo"
**必需工具：** vhs

## 步骤 1：规划录制

在生成 .tape 文件之前，先确定：

- **运行什么命令** —— 实际的产品命令，不是测试命令。"我运行了 npm test" 是测试证据，不是演示。
- **预期输出** —— 命令成功时终端应显示的内容。
- **终端尺寸** —— 宽度足以容纳最长的输出行，高度足以避免滚动。
- **时长** —— 目标总时长 5-10 秒。每条命令后留出足够的 sleep 时间让输出渲染。

## 步骤 2：生成 .tape 文件

将 VHS tape 文件写入 `[RUN_DIR]/demo.tape`：

```tape
Output [RUN_DIR]/demo.gif

Set FontSize 16
Set Width 800
Set Height 500
Set Theme "Catppuccin Mocha"
Set TypingSpeed 40ms

# 隐藏无聊的准备步骤
Hide
Type "cd /path/to/project"
Enter
Sleep 500ms
Show

# 演示
Type "your-cli-command --flag value"
Sleep 500ms
Enter
Sleep 3s

# 让观众有时间阅读输出
Sleep 2s
```

**关键 .tape 指令：**
- `Output [path]` —— GIF 输出位置（必须是第一行）
- `Set FontSize [14-18]` —— 越大越易读
- `Set Width/Height [pixels]` —— 根据内容需求调整
- `Set Theme [name]` —— "Catppuccin Mocha" 或 "Dracula" 是易读的默认主题
- `Set TypingSpeed [ms]` —— 30-50ms 感觉自然
- `Hide`/`Show` —— 跳过无聊的准备步骤（cd、source、npm install）
- `Type [text]` —— 输入字符（不执行）
- `Enter` —— 按下回车（执行已输入的命令）
- `Sleep [duration]` —— 等待输出渲染

**避免：**
- 非确定性输出（随机 ID、每次运行都会变化的时间戳）
- 需要交互式输入的命令（提示、密码输入）
- 过长导致滚出屏幕的输出

## 步骤 3：运行 VHS

使用 capture pipeline 脚本执行 tape 文件并验证输出：

```bash
python3 scripts/capture-demo.py terminal-recording --output [RUN_DIR]/demo.gif --tape [RUN_DIR]/demo.tape
```

脚本会运行 VHS，验证输出是否存在，并报告文件大小。如果 GIF 超过 10 MB，通过调整 .tape 文件来减小：更小的终端尺寸（`Set Width/Height`）、更短的录制时长（减少 sleep）、或更小的字体大小。然后重新运行。

## 步骤 4：质量检查

读取生成的 GIF 以验证：

1. 命令可见且清晰可读
2. 输出完整渲染（没有被截断）
3. 演示的功能清晰展示
4. 没有暴露密钥、凭据或敏感路径

如果质量不佳，修改 .tape 文件并重新录制。

**如果 VHS 失败**（崩溃、生成空 GIF、或被演示的命令本身失败）：回退到 screenshot reel 层级。将相同的命令和预期输出写成文本帧，通过 silicon + ffmpeg 拼接。如果 silicon 也不可用，回退到静态截图。

继续阅读 `references/upload-and-approval.md`。
