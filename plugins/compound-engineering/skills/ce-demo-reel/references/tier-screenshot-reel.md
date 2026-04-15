# 层级：截图演示动画

从文本渲染样式化的终端帧，并拼接成动画 GIF。每一帧展示一个 CLI 演示的一步（命令 + 输出）。

**最适用于：** 以离散步骤展示的 CLI 工具（命令 -> 输出 -> 下一个命令 -> 输出）。当 VHS 在引号或特殊字符上出错时也很有用。
**输出：** GIF（通过 ffmpeg 从 silicon PNG 拼接而成）
**标签：** "Demo"
**所需工具：** silicon、ffmpeg

## 步骤 1：编写演示内容

创建一个文本文件，用 `---` 分隔符区分各帧。每一帧展示一步的终端状态：

写入 `[RUN_DIR]/demo-steps.txt`：

```
$ your-cli-command --flag value
Output line 1
Output line 2
Success: feature works correctly
---
$ your-cli-command --another-flag
Different output showing another aspect
Result: 42 items processed
---
$ your-cli-command --verify
All checks passed
```

**技巧：**
- 包含 `$` 提示符以展示用户输入的内容
- 每帧宽度保持在约 80 个字符以内以确保可读性
- 3-5 帧为最佳 -- 足以讲述故事，又不会让 GIF 过大
- 去除 silicon 默认字体无法渲染的 Unicode 字符（对勾、花哨箭头）

## 步骤 2：拆分为帧文件

在 `---` 行处拆分演示内容，生成单独的文本文件，每帧一个：

- `[RUN_DIR]/frame-001.txt`
- `[RUN_DIR]/frame-002.txt`
- `[RUN_DIR]/frame-003.txt`
- 等等

## 步骤 3：渲染并拼接

使用捕获流水线脚本，在一次调用中将每一帧文本通过 silicon 渲染并拼接成动画 GIF：

```bash
python3 scripts/capture-demo.py screenshot-reel --output [RUN_DIR]/demo.gif --duration 2.5 --text [RUN_DIR]/frame-001.txt [RUN_DIR]/frame-002.txt [RUN_DIR]/frame-003.txt
```

该脚本处理 silicon 渲染、尺寸规范化、两遍调色板生成，以及当 GIF 超过限制时的自动帧缩减。默认每帧持续 2.5 秒（比浏览器演示动画更快，因为终端帧阅读起来更快）。

**如果脚本失败**（silicon 渲染错误、拼接错误、空输出）：回退到静态截图层级。将原始终端输出作为代码块包含在 PR 描述中。标记为 "Terminal output"，而不是 "Screenshots"。

## 步骤 4：清理

删除单个 PNG 和文本文件。仅保留最终的 GIF 用于上传。

继续执行 `references/upload-and-approval.md`。
