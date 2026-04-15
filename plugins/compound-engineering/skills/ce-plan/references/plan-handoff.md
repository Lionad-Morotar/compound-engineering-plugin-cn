# Plan Handoff

此文件包含计划编写后的指令：文档审查、生成后选项和问题创建。在计划文件已写入且置信度检查（5.3.1-5.3.7）完成后加载它。

## 5.3.8 文档审查

在置信度检查（及任何深化）之后，对计划文件运行 `document-review` skill。将计划路径作为参数传递。当到达此步骤时，这是强制性的 — 不要因为置信度检查已经运行过就跳过它。这两个工具捕获不同类别的问题。

置信度检查和 document-review 是互补的：
- 置信度检查加强理由、排序、风险处理和支撑
- Document-review 检查连贯性、可行性、范围对齐，并揭示特定角色的问题

如果 document-review 返回了自动应用的发现，在展示交接选项时简要提及它们。如果浮现了残留的 P0/P1 发现，提及它们以便用户可以在继续前决定是否处理。

当 document-review 返回"Review complete"时，进入最终检查。

**Pipeline 模式：** 如果从自动化工作流（如 LFG、SLFG 或任何 `disable-model-invocation` 上下文）调用，以 `mode:headless` 和计划路径运行 `document-review`。Headless 模式静默应用自动修复并返回结构化发现，没有交互式提示。在将控制权返回给调用者之前，处理任何 P0/P1 发现。

## 5.3.9 最终检查和清理

在进入生成后选项之前：
- 确认计划以具体方式更强，而不仅仅是更长
- 确认计划边界完好
- 当原始文档存在时，确认原始决策被保留

如果使用了 artifact-backed 模式：
- 在计划安全更新后清理临时暂存目录
- 如果当前平台不方便清理，记录 artifacts 被留下的位置

## 5.4 生成后选项

**Pipeline 模式：** 如果从自动化工作流（如 LFG、SLFG 或任何 `disable-model-invocation` 上下文）调用，跳过下面的交互式菜单并立即将控制权返回给调用者。计划文件已经写入，置信度检查已经运行，document-review 已经运行 — 调用者（例如 lfg、slfg）决定下一步。

Document-review 完成后，当可用时使用平台的阻塞式提问工具展示选项（参见交互方式）。否则在聊天中展示编号选项并等待用户回复后再继续。

**问题：** "Plan ready at `docs/plans/YYYY-MM-DD-NNN-<type>-<name>-plan.md`. What would you like to do next?"

**选项：**
1. **Start `/ce:work`** - 在当前环境中开始实施此计划（推荐）
2. **Open plan in editor** - 在编辑器中打开计划文件以供审查
3. **Run additional document review** - 再运行一轮以进一步细化
4. **Share to Proof** - 上传计划以进行协作审查和分享
5. **Start `/ce:work` in another session** - 当当前平台支持时，在单独的 agent 会话中开始实施
6. **Create Issue** - 在配置的跟踪器中创建问题

根据选择：
- **Open plan in editor** -> 使用当前平台的文件打开或编辑器机制打开 `docs/plans/<plan_filename>.md`（例如 macOS 上的 `open`、Linux 上的 `xdg-open` 或 IDE 的文件打开 API）
- **Run additional document review** -> 用计划路径再次加载 `document-review` skill
- **Share to Proof** -> 上传计划：
  ```bash
  CONTENT=$(cat docs/plans/<plan_filename>.md)
  TITLE="Plan: <plan title from frontmatter>"
  RESPONSE=$(curl -s -X POST https://www.proofeditor.ai/share/markdown \
    -H "Content-Type: application/json" \
    -d "$(jq -n --arg title "$TITLE" --arg markdown "$CONTENT" --arg by "ai:compound" '{title: $title, markdown: $markdown, by: $by}')")
  PROOF_URL=$(echo "$RESPONSE" | jq -r '.tokenUrl')
  ```
  如果成功，显示 `View & collaborate in Proof: <PROOF_URL>`，然后返回选项
- **`/ce:work`** -> 用计划路径调用 `/ce:work`
- **`/ce:work` in another session** -> 如果当前平台支持启动单独的 agent 会话，在那里用计划路径启动 `/ce:work`。否则，简要解释限制并提供在当前会话中运行 `/ce:work` 的替代方案
- **Create Issue** -> 遵循下面的问题创建部分
- **Other** -> 接受自由文本进行修订并循环回选项

## 问题创建

当用户选择"Create Issue"时，从 `AGENTS.md` 或（如果需要兼容性）`CLAUDE.md` 中检测其项目跟踪器：

1. 查找 `project_tracker: github` 或 `project_tracker: linear`
2. 如果是 GitHub：

   ```bash
   gh issue create --title "<type>: <title>" --body-file <plan_path>
   ```

3. 如果是 Linear：

   ```bash
   linear issue create --title "<title>" --description "$(cat <plan_path>)"
   ```

4. 如果没有配置跟踪器：
   - 当可用时，使用平台的阻塞式提问工具询问他们使用哪个跟踪器（参见交互方式）
   - 建议将跟踪器添加到 `AGENTS.md` 以供将来运行使用

问题创建后：
- 显示问题 URL
- 询问是否继续到 `/ce:work`
