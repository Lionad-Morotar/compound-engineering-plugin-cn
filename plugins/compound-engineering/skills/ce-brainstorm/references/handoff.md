# 交接

此内容在 Phase 4 开始时加载——即在需求文档编写完成并通过审查之后。

---

#### 4.1 呈现下一步选项

在可用时使用平台的阻塞式提问工具呈现下一步选项（参见主 skill 中的交互规则）。否则在聊天中呈现编号选项并结束本轮。

如果 `Resolve Before Planning` 中包含任何项目：
- 默认情况下，现在逐个提出阻塞式问题
- 如果用户明确希望继续推进，首先将每个剩余项目转化为明确的决策、假设或 `Deferred to Planning` 问题
- 如果用户选择暂停，将交接状态呈现为暂停或阻塞，而非完成
- 在 `Resolve Before Planning` 仍非空时，不要提供 `Proceed to planning` 或 `Proceed directly to work` 选项

**当没有阻塞式问题时的提问：** "Brainstorm complete. What would you like to do next?"

**当仍有阻塞式问题且用户希望暂停时的提问：** "Brainstorm paused. Planning is blocked until the remaining questions are resolved. What would you like to do next?"

仅呈现适用的选项：
- **Proceed to planning (Recommended)** - 运行 `/ce:plan` 进行结构化实现规划
- **Proceed directly to work** - 仅当范围较轻量、成功标准明确、范围边界清晰且不存在有意义的技术或研究问题时提供此选项
- **Run additional document review** - 仅当存在需求文档时提供。运行另一轮审查以进一步细化
- **Ask more questions** - 继续澄清范围、偏好或边界情况
- **Share to Proof** - 仅当存在需求文档时提供
- **Done for now** - 稍后返回

如果 direct-to-work 的门槛未满足，完全省略该选项。

#### 4.2 处理所选选项

**如果用户选择 "Proceed to planning (Recommended)":**

立即在当前会话中运行 `/ce:plan`。当存在需求文档时传递其路径；否则传递最终头脑风暴决策的简明摘要。不要先打印结束摘要。

**如果用户选择 "Proceed directly to work":**

立即在当前会话中运行 `/ce:work`，使用最终头脑风暴输出作为上下文。如果存在紧凑的需求文档，传递其路径。不要先打印结束摘要。

**如果用户选择 "Share to Proof":**

```bash
CONTENT=$(cat docs/brainstorms/YYYY-MM-DD-<topic>-requirements.md)
TITLE="Requirements: <topic title>"
RESPONSE=$(curl -s -X POST https://www.proofeditor.ai/share/markdown \
  -H "Content-Type: application/json" \
  -d "$(jq -n --arg title "$TITLE" --arg markdown "$CONTENT" --arg by "ai:compound" '{title: $title, markdown: $markdown, by: $by}')")
PROOF_URL=$(echo "$RESPONSE" | jq -r '.tokenUrl')
```

醒目地显示 URL：`View & collaborate in Proof: <PROOF_URL>`

如果 curl 失败，静默跳过。然后返回 Phase 4 选项。

**如果用户选择 "Ask more questions":** 返回 Phase 1.3（协作对话），继续逐个向用户提问以进一步细化设计。深入探查边界情况、约束、偏好或未探索的领域。直到用户满意，然后返回 Phase 4。此时不要显示结束摘要。

**如果用户选择 "Run additional document review":**

加载 `document-review` skill 并将其应用于需求文档进行另一轮审查。

当 document-review 返回 "Review complete" 后，返回正常的 Phase 4 选项，并仅呈现仍然适用的选项。此时不要显示结束摘要。

#### 4.3 结束摘要

仅当本次工作流运行即将结束或交接时，才使用结束摘要；返回 Phase 4 选项时不使用。

当完成并准备好进入规划时，显示：

```text
Brainstorm complete!

Requirements doc: docs/brainstorms/YYYY-MM-DD-<topic>-requirements.md  # if one was created

Key decisions:
- [Decision 1]
- [Decision 2]

Recommended next step: `/ce:plan`
```

如果用户在 `Resolve Before Planning` 仍有内容时暂停，显示：

```text
Brainstorm paused.

Requirements doc: docs/brainstorms/YYYY-MM-DD-<topic>-requirements.md  # if one was created

Planning is blocked by:
- [Blocking question 1]
- [Blocking question 2]

Resume with `/ce:brainstorm` when ready to resolve these before planning.
```
