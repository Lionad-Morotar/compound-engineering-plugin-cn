import { readFile } from "fs/promises"
import path from "path"
import { describe, expect, test } from "bun:test"
import { parseFrontmatter } from "../src/utils/frontmatter"

async function readRepoFile(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8")
}

describe("ce-review contract", () => {
  test("documents explicit modes and orchestration boundaries", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-review/SKILL.md")

    expect(content).toContain("## 模式检测")
    expect(content).toContain("mode:autofix")
    expect(content).toContain("mode:report-only")
    expect(content).toContain("mode:headless")
    expect(content).toContain(".context/compound-engineering/ce-review/<run-id>/")
    expect(content).toContain("不要创建残余 todo 或 `.context` 产物。")
    expect(content).toContain(
      "不要在同一 checkout 上与浏览器测试并发启动变更审查轮次。",
    )
    expect(content).toContain("mode:report-only 无法切换共享 checkout 来审查 PR 目标")
    expect(content).toContain("mode:report-only 无法切换共享 checkout 来审查另一个分支")
    expect(content).toContain("从 PR 的实际基础仓库解析基准引用，而不是假设 `origin`")
    expect(content).not.toContain("Which severities should I fix?")
  })

  test("documents headless mode contract for programmatic callers", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-review/SKILL.md")

    // Headless mode has its own rules section
    expect(content).toContain("### 无头模式规则")

    // No interactive prompts (cross-platform)
    expect(content).toContain(
      "绝不使用平台问题工具",
    )

    // Structured output format
    expect(content).toContain("### 无头输出格式")
    expect(content).toContain("代码审查完成（无头模式）。")
    expect(content).toContain('"审查完成" 作为终端信号')

    // Applies safe_auto fixes but NOT safe for concurrent use
    expect(content).toContain(
      "在共享 checkout 上并发使用不安全。",
    )

    // Writes artifacts but no todos, no commit/push/PR
    expect(content).toContain("不要创建 todo 文件。")
    expect(content).toContain(
      "绝不提交、推送或创建 PR",
    )

    // Single-pass fixing, no bounded re-review rounds
    expect(content).toContain("没有有界重新审查轮次")

    // Checkout guard — headless shares report-only's guard
    expect(content).toMatch(/mode:headless.*must run in an isolated checkout\/worktree or stop/)

    // Conflicting mode flags
    expect(content).toContain("**冲突的模式标志：**")

    // Structured error for missing scope
    expect(content).toContain("审查失败（无头模式）。原因：未检测到 diff 范围。")

    // Degraded signal when all reviewers fail
    expect(content).toContain("代码审查降级（无头模式）。")
  })

  test("documents policy-driven routing and residual handoff", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-review/SKILL.md")

    expect(content).toContain("## 操作路由")
    expect(content).toContain("只有 `safe_auto -> review-fixer` 会自动进入 skill 内修复器队列。")
    expect(content).toContain(
      "仅在用户明确批准具体项目后，才将 `gated_auto` 发现项包含在修复器队列中。",
    )
    expect(content).toContain(
      "If no `gated_auto` or `manual` findings remain after safe fixes, skip the policy question entirely",
    )
    expect(content).toContain(
      "In autofix mode, create durable todo files only for unresolved actionable findings whose final owner is `downstream-resolver`.",
    )
    expect(content).toContain("If only advisory outputs remain, create no todos.")
    expect(content).toContain("**On the resolved review base/default branch:**")
    expect(content).toContain("git push --set-upstream origin HEAD")
    expect(content).not.toContain("**On main/master:**")
  })

  test("keeps findings schema and downstream docs aligned", async () => {
    const rawSchema = await readRepoFile(
      "plugins/compound-engineering/skills/ce-review/references/findings-schema.json",
    )
    const schema = JSON.parse(rawSchema) as {
      _meta: { confidence_thresholds: { suppress: string } }
      properties: {
        findings: {
          items: {
            properties: {
              autofix_class: { enum: string[] }
              owner: { enum: string[] }
              requires_verification: { type: string }
            }
            required: string[]
          }
        }
      }
    }

    expect(schema.properties.findings.items.required).toEqual(
      expect.arrayContaining(["autofix_class", "owner", "requires_verification"]),
    )
    expect(schema.properties.findings.items.properties.autofix_class.enum).toEqual([
      "safe_auto",
      "gated_auto",
      "manual",
      "advisory",
    ])
    expect(schema.properties.findings.items.properties.owner.enum).toEqual([
      "review-fixer",
      "downstream-resolver",
      "human",
      "release",
    ])
    expect(schema.properties.findings.items.properties.requires_verification.type).toBe("boolean")
    expect(schema._meta.confidence_thresholds.suppress).toContain("0.60")

    const fileTodos = await readRepoFile("plugins/compound-engineering/skills/todo-create/SKILL.md")
    expect(fileTodos).toContain("/ce:review mode:autofix")
    expect(fileTodos).toContain("/todo-resolve")

    const resolveTodos = await readRepoFile("plugins/compound-engineering/skills/todo-resolve/SKILL.md")
    expect(resolveTodos).toContain("ce:review mode:autofix")
    expect(resolveTodos).toContain("safe_auto")
  })

  test("documents stack-specific conditional reviewers for the JSON pipeline", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-review/SKILL.md")
    const catalog = await readRepoFile(
      "plugins/compound-engineering/skills/ce-review/references/persona-catalog.md",
    )

    for (const agent of [
      "compound-engineering:review:dhh-rails-reviewer",
      "compound-engineering:review:kieran-rails-reviewer",
      "compound-engineering:review:kieran-python-reviewer",
      "compound-engineering:review:kieran-typescript-reviewer",
      "compound-engineering:review:julik-frontend-races-reviewer",
    ]) {
      expect(content).toContain(agent)
      expect(catalog).toContain(agent)
    }

    expect(content).toContain("## 语言感知条件")
    expect(content).not.toContain("## Language-Agnostic")
  })

  test("stack-specific reviewer agents follow the structured findings contract", async () => {
    const reviewers = [
      {
        path: "plugins/compound-engineering/agents/review/dhh-rails-reviewer.md",
        reviewer: "dhh-rails",
      },
      {
        path: "plugins/compound-engineering/agents/review/kieran-rails-reviewer.md",
        reviewer: "kieran-rails",
      },
      {
        path: "plugins/compound-engineering/agents/review/kieran-python-reviewer.md",
        reviewer: "kieran-python",
      },
      {
        path: "plugins/compound-engineering/agents/review/kieran-typescript-reviewer.md",
        reviewer: "kieran-typescript",
      },
      {
        path: "plugins/compound-engineering/agents/review/julik-frontend-races-reviewer.md",
        reviewer: "julik-frontend-races",
      },
    ]

    for (const reviewer of reviewers) {
      const content = await readRepoFile(reviewer.path)
      const parsed = parseFrontmatter(content)
      const tools = String(parsed.data.tools ?? "")

      expect(String(parsed.data.description)).toContain("条件性代码审查角色")
      expect(tools).toContain("Read")
      expect(tools).toContain("Grep")
      expect(tools).toContain("Glob")
      expect(tools).toContain("Bash")
      expect(content).toContain("## Confidence calibration")
      expect(content).toContain("## What you don't flag")
      expect(content).toContain("Return your findings as JSON matching the findings schema. No prose outside the JSON.")
      expect(content).toContain(`"reviewer": "${reviewer.reviewer}"`)
    }
  })

  test("leaves data-migration-expert as the unstructured review format", async () => {
    const content = await readRepoFile(
      "plugins/compound-engineering/agents/review/data-migration-expert.md",
    )

    expect(content).toContain("## 审查者检查清单")
    expect(content).toContain("Refuse approval until there is a written verification + rollback plan.")
    expect(content).not.toContain("Return your findings as JSON matching the findings schema.")
  })

  test("fails closed when merge-base is unresolved instead of falling back to git diff HEAD", async () => {
    const content = await readRepoFile("plugins/compound-engineering/skills/ce-review/SKILL.md")

    // No scope path should fall back to `git diff HEAD` or `git diff --cached` — those only
    // show uncommitted changes and silently produce empty diffs on clean feature branches.
    expect(content).not.toContain("git diff --name-only HEAD")
    expect(content).not.toContain("git diff -U10 HEAD")
    expect(content).not.toContain("git diff --cached")

    // PR mode still has an inline error for unresolved base
    expect(content).toContain('echo "ERROR: Unable to resolve PR base branch')

    // Branch and standalone modes delegate to resolve-base.sh and check its ERROR: output.
    // The script itself emits ERROR: when the base is unresolved.
    expect(content).toContain("references/resolve-base.sh")
    const resolveScript = await readRepoFile(
      "plugins/compound-engineering/skills/ce-review/references/resolve-base.sh",
    )
    expect(resolveScript).toContain("ERROR:")

    // Branch and standalone modes must stop on script error, not fall back
    expect(content).toContain(
      "如果脚本输出错误，停止而不是回退到 `git diff HEAD`",
    )
  })

  test("orchestration callers pass explicit mode flags", async () => {
    const lfg = await readRepoFile("plugins/compound-engineering/skills/lfg/SKILL.md")
    expect(lfg).toContain("/ce:review mode:autofix")

  })
})

describe("testing-reviewer contract", () => {
  test("includes behavioral-changes-with-no-test-additions check", async () => {
    const content = await readRepoFile("plugins/compound-engineering/agents/review/testing-reviewer.md")

    // New check exists in "What you're hunting for" section
    expect(content).toContain("没有新增测试的行为变更")

    // Check is distinct from untested branches check
    expect(content).toContain("distinct from untested branches")

    // Non-behavioral changes are excluded
    expect(content).toContain("Non-behavioral changes")
  })
})
