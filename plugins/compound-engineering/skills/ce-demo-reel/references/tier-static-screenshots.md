# 层级：静态截图

捕获单独的 PNG 截图。无动画，无拼接。

**最适用于：** 当其他工具不可用时作为回退、库演示，或动画没有附加价值的功能。
**输出：** PNG 文件
**标签：** "Screenshots"
**所需工具：** 视情况而定（Web 用 agent-browser，CLI 用 silicon，或原生截图）

## 按项目类型捕获

### Web 应用或桌面应用（agent-browser 可用）

如果 `agent-browser` 未安装，告知用户："`agent-browser` 未安装。请运行 `/ce-setup` 安装所需依赖。" 然后跳转到下方的 CLI 或回退部分。

```bash
agent-browser open [URL]
```

```bash
agent-browser wait 2000
```

```bash
agent-browser screenshot [RUN_DIR]/screenshot-01.png
```

捕获 1-3 张截图：之前的状态、功能展示、结果状态。

### CLI 工具（silicon 可用）

运行命令，将其输出捕获到文本文件，然后用 silicon 渲染：

```bash
silicon [RUN_DIR]/output.txt -o [RUN_DIR]/screenshot-01.png --theme Dracula -l bash --pad-horiz 20 --pad-vert 20
```

### CLI 工具（无 silicon）

运行命令并捕获原始终端输出。将输出作为代码块包含在 PR 描述中，而不是作为图片。将其标记为 "Terminal output"，绝不能标记为 "Screenshot"。

### 库

运行示例代码以使用新 API。按上述方式捕获输出（silicon 可用时用 silicon，否则用代码块）。

## 上传

每张 PNG 单独上传。对每个文件继续执行 `references/upload-and-approval.md`，或全部上传后一起展示以供审批。

对于多张截图，markdown 嵌入使用多行图片语法：

```markdown
## Screenshots

![Before](url-1)
![After](url-2)
```
