import { readFile } from "fs/promises"
import path from "path"
import { describe, expect, test } from "bun:test"

async function readRepoFile(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8")
}

describe("ce:work 审查契约", () => {
  test("在交付前要求代码审查", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-work/SKILL.md")
    // 审查内容提取到 references/shipping-workflow.md
    const shipping = await readRepoFile("plugins/compound-engineering/skills/ce-work/references/shipping-workflow.md")

    // SKILL.md 不应包含已提取的内容
    expect(content).not.toContain("2. **Code Review**")
    expect(content).not.toContain("Consider Code Review")
    expect(content).not.toContain("Code Review** (Optional)")

    // 阶段 3 在引用文件中包含强制性的代码审查步骤
    expect(shipping).toContain("2. **Code Review**")

    // 引用文件中包含两级评分标准
    expect(shipping).toContain("**Tier 1: Inline self-review**")
    expect(shipping).toContain("**Tier 2: Full review (default)**")
    expect(shipping).toContain("ce:review")
    expect(shipping).toContain("mode:autofix")

    // 质量检查清单包含审查
    expect(shipping).toContain("Code review completed (inline self-review or full `ce:review`)")
  })

  test("将提交和 PR 委托给专门的 skill", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-work/SKILL.md")
    // 提交/PR 委托内容提取到 references/shipping-workflow.md
    const shipping = await readRepoFile("plugins/compound-engineering/skills/ce-work/references/shipping-workflow.md")

    expect(shipping).toContain("`git-commit-push-pr` skill")
    expect(shipping).toContain("`git-commit` skill")

    // 不应包含内联 PR 模板或归因占位符
    expect(content).not.toContain("gh pr create")
    expect(content).not.toContain("[HARNESS_URL]")
  })

  test("ce:work-beta 镜像审查和提交委托", async () => {
    const beta = await readRepoFile("plugins/compound-engineering/skills/ce-work-beta/SKILL.md")
    // 审查/提交内容提取到 references/shipping-workflow.md
    const shipping = await readRepoFile("plugins/compound-engineering/skills/ce-work-beta/references/shipping-workflow.md")

    // 引用文件中包含已提取的内容
    expect(shipping).toContain("2. **Code Review**")
    expect(shipping).toContain("`git-commit-push-pr` skill")
    expect(shipping).toContain("`git-commit` skill")

    // 否定断言保留在 SKILL.md 上
    expect(beta).not.toContain("Consider Code Review")
    expect(beta).not.toContain("gh pr create")
  })

  test("在执行循环中包含每项任务的测试审议", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-work/SKILL.md")

    // 执行循环中存在测试审议
    expect(content).toContain("评估测试覆盖")

    // 审议位于 "变更后运行测试" 和 "将任务标记为已完成" 之间
    const runTestsIdx = content.indexOf("变更后运行测试")
    const assessIdx = content.indexOf("评估测试覆盖")
    const markDoneIdx = content.indexOf("将任务标记为已完成")
    expect(runTestsIdx).toBeLessThan(assessIdx)
    expect(assessIdx).toBeLessThan(markDoneIdx)
  })

  test("质量检查清单使用 '测试已处理' 而非 'Tests pass'", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-work/SKILL.md")
    // 质量检查清单提取到 references/shipping-workflow.md
    const shipping = await readRepoFile("plugins/compound-engineering/skills/ce-work/references/shipping-workflow.md")

    // 引用文件中包含新的表述
    expect(shipping).toContain("测试已处理")

    // 旧表述从两者中完全移除
    expect(content).not.toContain("Tests pass (run project's test command)")
    expect(content).not.toContain("- All tests pass")
    expect(shipping).not.toContain("Tests pass (run project's test command)")
  })

  test("ce:work-beta 镜像测试审议和检查清单变更", async () => {
    const beta = await readRepoFile("plugins/compound-engineering/skills/ce-work-beta/SKILL.md")
    // 检查清单提取到 references/shipping-workflow.md
    const shipping = await readRepoFile("plugins/compound-engineering/skills/ce-work-beta/references/shipping-workflow.md")

    // 测试审议保留在 SKILL.md 中（阶段 2 内容）
    expect(beta).toContain("评估测试覆盖")

    // 引用文件中包含新的检查清单表述
    expect(shipping).toContain("测试已处理")

    // 旧表述从两者中移除
    expect(beta).not.toContain("Tests pass (run project's test command)")
    expect(beta).not.toContain("- All tests pass")
    expect(shipping).not.toContain("Tests pass (run project's test command)")
  })

  test("SKILL.md 存根指向 shipping-workflow 引用", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-work/SKILL.md")

    // 存根引用 shipping-workflow 文件
    expect(content).toContain("`references/shipping-workflow.md`")

    // 提取的内容不在 SKILL.md 中
    expect(content).not.toContain("2. **Code Review**")
    expect(content).not.toContain("## Quality Checklist")
    expect(content).not.toContain("## Code Review Tiers")
  })

  test("ce:work-beta SKILL.md 存根指向 shipping-workflow 引用", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-work-beta/SKILL.md")

    // 存根引用 shipping-workflow 文件
    expect(content).toContain("`references/shipping-workflow.md`")

    // 提取的内容不在 SKILL.md 中
    expect(content).not.toContain("2. **Code Review**")
    expect(content).not.toContain("## Quality Checklist")
    expect(content).not.toContain("## Code Review Tiers")
  })

  test("ce:work 保持稳定的非委托表面", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-work/SKILL.md")

    expect(content).not.toContain("## 参数解析")
    expect(content).not.toContain("## Codex 委托模式")
    expect(content).not.toContain("delegate:codex")
  })
})

describe("ce:work-beta codex 委托契约", () => {
  test("具有带委托标记的参数解析", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-work-beta/SKILL.md")

    // 参数解析部分存在，并包含委托标记
    expect(content).toContain("## 参数解析")
    expect(content).toContain("`delegate:codex`")
    expect(content).toContain("`delegate:local`")

    // 解析链存在
    expect(content).toContain("### Settings Resolution Chain")
    expect(content).toContain("work_delegate")
    expect(content).toContain("config.local.yaml")
  })

  test("argument-hint 包含 delegate:codex 以提高可发现性", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-work-beta/SKILL.md")

    expect(content).toContain("argument-hint:")
    expect(content).toContain("delegate:codex")
  })

  test("在推出期间保持手动调用的 beta 状态", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-work-beta/SKILL.md")

    expect(content).toContain("disable-model-invocation: true")
    expect(content).toContain("手动调用 `ce:work-beta`")
    expect(content).toContain("planning and workflow handoffs remain pointed at stable `ce:work`")
  })

  test("SKILL.md 包含指向引用的委托路由存根", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-work-beta/SKILL.md")

    expect(content).toContain("## Codex 委托模式")
    expect(content).toContain("references/codex-delegation-workflow.md")
    // 委托详情不在 SKILL.md 正文中 —— 它们在引用文件中
    expect(content).not.toContain("### 委托前检查")
    expect(content).not.toContain("### Prompt Template")
    expect(content).not.toContain("### Execution Loop")
  })

  test("阶段 1 第 4 步中的委托路由门控", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-work-beta/SKILL.md")

    const gateIdx = content.indexOf("Delegation routing gate")
    const strategyTableIdx = content.indexOf("| **Inline**")
    expect(gateIdx).toBeGreaterThan(0)
    expect(gateIdx).toBeLessThan(strategyTableIdx)
    expect(content).toContain("Codex delegation requires a plan file")
  })

  test("阶段 2 任务循环中的委托分支", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-work-beta/SKILL.md")

    expect(content).toContain("如果 delegation_active：分支到 Codex 委托执行循环")
  })

  test("委托引用包含所有必需的部分", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-work-beta/references/codex-delegation-workflow.md")

    // 委托前检查
    expect(content).toContain("## 委托前检查")
    expect(content).toContain("Platform Gate")
    expect(content).toContain("CODEX_SANDBOX")
    expect(content).toContain("command -v codex")
    expect(content).toContain("Consent Flow")

    // 批处理
    expect(content).toContain("## Batching")

    // 提示词模板
    expect(content).toContain("## Prompt Template")
    expect(content).toContain("<task>")
    expect(content).toContain("<constraints>")
    expect(content).toContain("<output_contract>")
    expect(content).toContain("the orchestrator will not re-run verification independently")

    // 结果模式和执行循环
    expect(content).toContain("## Result Schema")
    expect(content).toContain("## Execution Loop")
    expect(content).toContain("codex exec")

    // 熔断器
    expect(content).toContain("consecutive_failures")
    expect(content).toContain("3 consecutive failures")

    // 回滚安全
    expect(content).toContain("git diff --quiet HEAD")
    expect(content).toContain("git checkout -- .")
    expect(content).toContain("Do NOT use bare `git clean -fd` without path arguments")

    // 混合模型归因
    expect(content).toContain("## Mixed-Model Attribution")
  })

  test("委托引用包含 ask 模式的决策提示词", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-work-beta/references/codex-delegation-workflow.md")

    expect(content).toContain("## 委托决策")
    expect(content).toContain("work_delegate_decision")
    expect(content).toContain("Execute with Claude Code instead")
    expect(content).toContain("Delegate to Codex anyway")
    expect(content).toContain("the cost of delegating outweighs having Claude Code do them")
  })

  test("设置解析包含委托决策设置", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-work-beta/SKILL.md")

    expect(content).toContain("work_delegate_decision")
    expect(content).toContain("`auto`")
    expect(content).toContain("`ask`")
  })

  test("包含从 beta 移植的前端设计指导", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-work-beta/SKILL.md")

    expect(content).toContain("**Frontend Design Guidance**")
    expect(content).toContain("`frontend-design` skill")
  })
})

describe("ce:plan 在 ce:work-beta 推出期间保持中立", () => {
  test("移除委托特定的执行姿态指导", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-plan/SKILL.md")

    // 从执行姿态信号中移除旧标签
    expect(content).not.toContain("add `Execution target: external-delegate`")

    // 从执行注释示例中移除旧标签
    expect(content).not.toContain("Execution note: Execution target: external-delegate")

    // 规划者保持中立，而不是教授仅 beta 可用的调用方式
    expect(content).not.toContain("delegate:codex")
  })
})

describe("ce:brainstorm 审查契约", () => {
  test("在交接前要求文档审查", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-brainstorm/SKILL.md")

    // 阶段 3.5 存在并运行 document-review
    expect(content).toContain("### 阶段 3.5：文档审查")
    expect(content).toContain("`document-review` skill")

    // 阶段 3 和阶段 4 提取到引用文件中以优化 token
    expect(content).toContain("`references/requirements-capture.md`")
    expect(content).toContain("`references/handoff.md`")

    // 交接选项用于额外轮次，而非首次审查（现在在提取的引用文件中）
    const handoff = await readRepoFile("plugins/compound-engineering/skills/ce-brainstorm/references/handoff.md")
    expect(handoff).toContain("**Run additional document review**")
    expect(handoff).not.toContain("**Review and refine**")
  })
})

describe("ce:plan 测试契约", () => {
  test("将功能单元上的空白测试场景标记为不完整", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-plan/SKILL.md")

    // 阶段 5.1 审查检查清单处理空白测试场景
    expect(content).toContain("空白或缺失的测试场景")
    expect(content).toContain("Test expectation: none")

    // 模板注释提到注释约定
    expect(content).toContain("Test expectation: none -- [reason]")
  })
})

describe("ce:plan 审查契约", () => {
  test("在置信度检查后要求文档审查", async () => {
    // 文档审查说明提取到 references/plan-handoff.md
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-plan/references/plan-handoff.md")

    // 阶段 5.3.8 在最终检查（5.3.9）之前运行 document-review
    expect(content).toContain("## 5.3.8 Document Review")
    expect(content).toContain("`document-review` skill")

    // 文档审查必须在最终检查之前进行，以便自动应用的编辑得到验证
    const docReviewIdx = content.indexOf("5.3.8 Document Review")
    const finalChecksIdx = content.indexOf("5.3.9 Final Checks")
    expect(docReviewIdx).toBeLessThan(finalChecksIdx)
  })

  test("SKILL.md 存根指向 plan-handoff 引用", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-plan/SKILL.md")

    // 存根引用交接文件并将文档审查标记为强制
    expect(content).toContain("`references/plan-handoff.md`")
    expect(content).toContain("文档审查是强制的")
  })

  test("在流水线上下文中使用无头模式", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-plan/references/plan-handoff.md")

    // 流水线模式以无头方式运行 document-review，而不是跳过它
    expect(content).toContain("document-review` with `mode:headless`")
    expect(content).not.toContain("skip document-review and return control")
  })

  test("交接选项在审查后推荐 ce:work", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-plan/references/plan-handoff.md")

    // 推荐 ce:work（审查已完成）
    expect(content).toContain("**Start `/ce:work`** - Begin implementing this plan in the current environment (recommended)")

    // 文档审查选项用于额外轮次
    expect(content).toContain("**Run additional document review**")

    // 不基于计划深度的条件排序（审查已运行）
    expect(content).not.toContain("**Options when document-review is recommended:**")
    expect(content).not.toContain("**Options for Standard or Lightweight plans:**")
  })
})
