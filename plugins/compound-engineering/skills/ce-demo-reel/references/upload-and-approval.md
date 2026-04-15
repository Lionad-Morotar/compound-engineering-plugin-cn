# 上传与审批

将临时预览上传供用户审核，获批后提升到永久托管。

## 步骤 1：预览上传（临时）

将证据文件（GIF 或 PNG）上传到 litterbox，生成 1 小时有效期的临时预览：

```bash
python3 scripts/capture-demo.py preview [ARTIFACT_PATH]
```

输出的最后一行是预览 URL（例如 `https://litter.catbox.moe/abc123.gif`）。该 URL 在 1 小时后过期 —— 无需清理。

对于多个文件（静态截图层级），请分别上传每个文件。

**如果上传失败** 且重试后仍失败，回退到使用平台文件打开器打开本地文件（macOS 用 `open`，Linux 用 `xdg-open`），以便用户仍能查看。在审批问题中使用本地路径代替 URL。

## 步骤 2：审批关卡

将预览 URL 呈现给用户以供审批。使用平台的阻塞式提问工具（Claude Code 中的 `AskUserQuestion`、Codex 中的 `request_user_input`、Gemini 中的 `ask_user`）。

**问题：** "Evidence preview (1h link): [PREVIEW_URL]"

**选项：**
1. **Use this in the PR** —— 提升到永久托管
2. **Recapture** —— 提供需要修改的说明
3. **Proceed without evidence** —— 将 evidence 设为 null 并继续

如果提问工具不可用（无头/后台模式），请呈现编号选项并等待用户回复后再继续。

### 选择 "Recapture"

返回到层级执行步骤。用户的说明将指导下一次录制尝试的修改内容。重新录制后，上传新的预览并重复审批关卡。

### 选择 "Proceed without evidence"

将 evidence 设为 null 并继续。预览链接会自行过期。

## 步骤 3：提升到永久托管

用户审批通过后，上传到 catbox 永久托管。该命令接受预览 URL（优先）或本地文件路径（回退）：

```bash
python3 scripts/capture-demo.py upload [PREVIEW_URL or ARTIFACT_PATH]
```

如果步骤 1 生成了预览 URL，请在这里传入 —— catbox 会直接从 litterbox 复制，无需重新上传。如果步骤 1 回退到本地查看（没有预览 URL），请传入本地产物路径。

输出的最后一行是永久 URL（例如 `https://files.catbox.moe/abc123.gif`）。在输出中使用这个 URL，而不是预览 URL。

对于多个文件，请分别提升每个文件。

## 步骤 4：返回输出

返回 SKILL.md 输出部分中定义的结构化输出：`Tier`、`Description` 和 `URL`（永久的 catbox URL）。调用方会将证据格式化为 PR 描述。ce-demo-reel 不生成 markdown。

## 步骤 5：清理

删除 `[RUN_DIR]` 临时目录和所有临时文件。不要保留任何内容 —— 证据现在已保存在永久 URL 上。
