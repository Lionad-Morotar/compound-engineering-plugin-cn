import { describe, expect, test } from "bun:test"
import { promises as fs } from "fs"
import path from "path"
import os from "os"
import { writeCopilotBundle } from "../src/targets/copilot"
import type { CopilotBundle } from "../src/types/copilot"

async function exists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath)
    return true
  } catch {
    return false
  }
}

describe("writeCopilotBundle", () => {
  test("写入智能体、生成的 skill、复制的 skill 和 MCP 配置", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "copilot-test-"))
    const bundle: CopilotBundle = {
      agents: [
        {
          name: "security-reviewer",
          content: "---\ndescription: Security\nuser-invocable: true\n---\n\nReview code.",
        },
      ],
      generatedSkills: [
        {
          name: "plan",
          content: "---\nname: plan\ndescription: Planning\n---\n\nPlan the work.",
        },
      ],
      skillDirs: [
        {
          name: "skill-one",
          sourceDir: path.join(import.meta.dir, "fixtures", "sample-plugin", "skills", "skill-one"),
        },
      ],
      mcpConfig: {
        playwright: {
          type: "local",
          command: "npx",
          args: ["-y", "@anthropic/mcp-playwright"],
          tools: ["*"],
        },
      },
    }

    await writeCopilotBundle(tempRoot, bundle)

    expect(await exists(path.join(tempRoot, ".github", "agents", "security-reviewer.agent.md"))).toBe(true)
    expect(await exists(path.join(tempRoot, ".github", "skills", "plan", "SKILL.md"))).toBe(true)
    expect(await exists(path.join(tempRoot, ".github", "skills", "skill-one", "SKILL.md"))).toBe(true)
    expect(await exists(path.join(tempRoot, ".github", "copilot-mcp-config.json"))).toBe(true)

    const agentContent = await fs.readFile(
      path.join(tempRoot, ".github", "agents", "security-reviewer.agent.md"),
      "utf8",
    )
    expect(agentContent).toContain("Review code.")

    const skillContent = await fs.readFile(
      path.join(tempRoot, ".github", "skills", "plan", "SKILL.md"),
      "utf8",
    )
    expect(skillContent).toContain("Plan the work.")

    const mcpContent = JSON.parse(
      await fs.readFile(path.join(tempRoot, ".github", "copilot-mcp-config.json"), "utf8"),
    )
    expect(mcpContent.mcpServers.playwright.command).toBe("npx")
  })

  test("智能体使用 .agent.md 文件扩展名", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "copilot-ext-"))
    const bundle: CopilotBundle = {
      agents: [{ name: "test-agent", content: "Agent content" }],
      generatedSkills: [],
      skillDirs: [],
    }

    await writeCopilotBundle(tempRoot, bundle)

    expect(await exists(path.join(tempRoot, ".github", "agents", "test-agent.agent.md"))).toBe(true)
    // 不应创建普通的 .md 文件
    expect(await exists(path.join(tempRoot, ".github", "agents", "test-agent.md"))).toBe(false)
  })

  test("直接写入 .github 输出根目录，避免双重嵌套", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "copilot-home-"))
    const githubRoot = path.join(tempRoot, ".github")
    const bundle: CopilotBundle = {
      agents: [{ name: "reviewer", content: "Reviewer agent content" }],
      generatedSkills: [{ name: "plan", content: "Plan content" }],
      skillDirs: [],
    }

    await writeCopilotBundle(githubRoot, bundle)

    expect(await exists(path.join(githubRoot, "agents", "reviewer.agent.md"))).toBe(true)
    expect(await exists(path.join(githubRoot, "skills", "plan", "SKILL.md"))).toBe(true)
    // 不应在 .github/.github 下双重嵌套
    expect(await exists(path.join(githubRoot, ".github"))).toBe(false)
  })

  test("优雅处理空 bundle", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "copilot-empty-"))
    const bundle: CopilotBundle = {
      agents: [],
      generatedSkills: [],
      skillDirs: [],
    }

    await writeCopilotBundle(tempRoot, bundle)
    expect(await exists(tempRoot)).toBe(true)
  })

  test("将多个智能体写入为独立的 .agent.md 文件", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "copilot-multi-"))
    const githubRoot = path.join(tempRoot, ".github")
    const bundle: CopilotBundle = {
      agents: [
        { name: "security-sentinel", content: "Security rules" },
        { name: "performance-oracle", content: "Performance rules" },
        { name: "code-simplicity-reviewer", content: "Simplicity rules" },
      ],
      generatedSkills: [],
      skillDirs: [],
    }

    await writeCopilotBundle(githubRoot, bundle)

    expect(await exists(path.join(githubRoot, "agents", "security-sentinel.agent.md"))).toBe(true)
    expect(await exists(path.join(githubRoot, "agents", "performance-oracle.agent.md"))).toBe(true)
    expect(await exists(path.join(githubRoot, "agents", "code-simplicity-reviewer.agent.md"))).toBe(true)
  })

  test("在覆盖前备份现有的 copilot-mcp-config.json", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "copilot-backup-"))
    const githubRoot = path.join(tempRoot, ".github")
    await fs.mkdir(githubRoot, { recursive: true })

    // 写入已有配置
    const mcpPath = path.join(githubRoot, "copilot-mcp-config.json")
    await fs.writeFile(mcpPath, JSON.stringify({ mcpServers: { old: { type: "local", command: "old-cmd", tools: ["*"] } } }))

    const bundle: CopilotBundle = {
      agents: [],
      generatedSkills: [],
      skillDirs: [],
      mcpConfig: {
        newServer: { type: "local", command: "new-cmd", tools: ["*"] },
      },
    }

    await writeCopilotBundle(githubRoot, bundle)

    // 新配置应包含新内容
    const newContent = JSON.parse(await fs.readFile(mcpPath, "utf8"))
    expect(newContent.mcpServers.newServer.command).toBe("new-cmd")

    // 应存在备份文件
    const files = await fs.readdir(githubRoot)
    const backupFiles = files.filter((f) => f.startsWith("copilot-mcp-config.json.bak."))
    expect(backupFiles.length).toBeGreaterThanOrEqual(1)
  })

  test("在复制的 SKILL.md 文件中转换 Task 调用", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "copilot-skill-transform-"))
    const sourceSkillDir = path.join(tempRoot, "source-skill")
    await fs.mkdir(sourceSkillDir, { recursive: true })
    await fs.writeFile(
      path.join(sourceSkillDir, "SKILL.md"),
      `---
name: ce:plan
description: Planning workflow
---

Run these research agents:

- Task compound-engineering:research:repo-research-analyst(feature_description)
- Task compound-engineering:research:learnings-researcher(feature_description)
- Task compound-engineering:review:code-simplicity-reviewer()
`,
    )

    const bundle: CopilotBundle = {
      agents: [],
      generatedSkills: [],
      skillDirs: [{ name: "ce:plan", sourceDir: sourceSkillDir }],
    }

    await writeCopilotBundle(tempRoot, bundle)

    const installedSkill = await fs.readFile(
      path.join(tempRoot, ".github", "skills", "ce-plan", "SKILL.md"),
      "utf8",
    )

    expect(installedSkill).toContain("使用 repo-research-analyst skill 来: feature_description")
    expect(installedSkill).toContain("使用 learnings-researcher skill 来: feature_description")
    expect(installedSkill).toContain("使用 code-simplicity-reviewer skill")
    expect(installedSkill).not.toContain("Task compound-engineering:")
  })

  test("重新安装时移除过期的插件 MCP 服务器", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "copilot-converge-"))
    const githubRoot = path.join(tempRoot, ".github")

    const bundle1: CopilotBundle = {
      agents: [],
      generatedSkills: [],
      skillDirs: [],
      mcpConfig: { old: { type: "local", command: "old-server", tools: ["*"] } },
    }
    const bundle2: CopilotBundle = {
      agents: [],
      generatedSkills: [],
      skillDirs: [],
      mcpConfig: { fresh: { type: "local", command: "new-server", tools: ["*"] } },
    }

    await writeCopilotBundle(tempRoot, bundle1)
    await writeCopilotBundle(tempRoot, bundle2)

    const result = JSON.parse(await fs.readFile(path.join(githubRoot, "copilot-mcp-config.json"), "utf8"))
    expect(result.mcpServers.fresh).toBeDefined()
    expect(result.mcpServers.old).toBeUndefined()
  })

  test("当 bundle 不包含任何 MCP 服务器时清理所有插件 MCP 服务器", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "copilot-zero-"))
    const githubRoot = path.join(tempRoot, ".github")

    const bundle1: CopilotBundle = {
      agents: [],
      generatedSkills: [],
      skillDirs: [],
      mcpConfig: { old: { type: "local", command: "old-server", tools: ["*"] } },
    }
    const bundle2: CopilotBundle = {
      agents: [],
      generatedSkills: [],
      skillDirs: [],
      // 无 mcpConfig
    }

    await writeCopilotBundle(tempRoot, bundle1)
    await writeCopilotBundle(tempRoot, bundle2)

    const result = JSON.parse(await fs.readFile(path.join(githubRoot, "copilot-mcp-config.json"), "utf8"))
    expect(result.mcpServers.old).toBeUndefined()
    expect(result._compound_managed_mcp).toEqual([])
  })

  test("当插件没有 MCP 服务器时不删除未跟踪的用户配置", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "copilot-untracked-"))
    const githubRoot = path.join(tempRoot, ".github")
    await fs.mkdir(githubRoot, { recursive: true })

    // 预先存在的用户配置，没有跟踪键（之前未安装过该插件）
    await fs.writeFile(
      path.join(githubRoot, "copilot-mcp-config.json"),
      JSON.stringify({
        mcpServers: { "user-tool": { type: "local", command: "my-tool", tools: ["*"] } },
      }),
    )

    // 插件安装时无 MCP 服务器
    await writeCopilotBundle(githubRoot, {
      agents: [],
      generatedSkills: [],
      skillDirs: [],
    })

    const result = JSON.parse(await fs.readFile(path.join(githubRoot, "copilot-mcp-config.json"), "utf8"))
    expect(result.mcpServers["user-tool"]).toBeDefined()
    expect(result._compound_managed_mcp).toEqual([])
  })

  test("在零 MCP -> 有 MCP 的往返过程中保留用户服务器", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "copilot-roundtrip-"))
    const githubRoot = path.join(tempRoot, ".github")
    const mcpPath = path.join(githubRoot, "copilot-mcp-config.json")

    // 1. 安装带插件 MCP 的版本
    await writeCopilotBundle(tempRoot, {
      agents: [], generatedSkills: [], skillDirs: [],
      mcpConfig: { plugin: { type: "local", command: "plugin-server", tools: ["*"] } },
    })

    // 2. 用户添加自己的服务器
    const afterInstall = JSON.parse(await fs.readFile(mcpPath, "utf8"))
    afterInstall.mcpServers["user-tool"] = { type: "local", command: "my-tool", tools: ["*"] }
    await fs.writeFile(mcpPath, JSON.stringify(afterInstall))

    // 3. 安装零插件 MCP 版本
    await writeCopilotBundle(tempRoot, {
      agents: [], generatedSkills: [], skillDirs: [],
    })

    // 4. 再次安装带插件 MCP 的版本
    await writeCopilotBundle(tempRoot, {
      agents: [], generatedSkills: [], skillDirs: [],
      mcpConfig: { new_plugin: { type: "local", command: "new-plugin", tools: ["*"] } },
    })

    const result = JSON.parse(await fs.readFile(mcpPath, "utf8"))
    expect(result.mcpServers["user-tool"]).toBeDefined()
    expect(result.mcpServers.new_plugin).toBeDefined()
    expect(result.mcpServers.plugin).toBeUndefined()
  })

  test("在重新安装过程中保留用户添加的 MCP 服务器", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "copilot-user-mcp-"))
    const githubRoot = path.join(tempRoot, ".github")
    await fs.mkdir(githubRoot, { recursive: true })

    // 用户自己的 MCP 服务器与插件管理的服务器并存（跟踪键已存在）
    await fs.writeFile(
      path.join(githubRoot, "copilot-mcp-config.json"),
      JSON.stringify({
        mcpServers: { "user-tool": { type: "local", command: "my-tool", tools: ["*"] } },
        _compound_managed_mcp: [],
      }),
    )

    const bundle: CopilotBundle = {
      agents: [],
      generatedSkills: [],
      skillDirs: [],
      mcpConfig: { plugin: { type: "local", command: "plugin-server", tools: ["*"] } },
    }

    await writeCopilotBundle(githubRoot, bundle)

    const result = JSON.parse(await fs.readFile(path.join(githubRoot, "copilot-mcp-config.json"), "utf8"))
    expect(result.mcpServers["user-tool"]).toBeDefined()
    expect(result.mcpServers.plugin).toBeDefined()
  })

  test("从没有跟踪键的遗留配置中清理过期服务器", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "copilot-legacy-"))
    const githubRoot = path.join(tempRoot, ".github")
    await fs.mkdir(githubRoot, { recursive: true })

    // 模拟旧写入器输出：有 mcpServers 但没有 _compound_managed_mcp
    await fs.writeFile(
      path.join(githubRoot, "copilot-mcp-config.json"),
      JSON.stringify({
        mcpServers: {
          old: { type: "local", command: "old-server", tools: ["*"] },
          renamed: { type: "local", command: "renamed-server", tools: ["*"] },
        },
      }),
    )

    const bundle: CopilotBundle = {
      agents: [],
      generatedSkills: [],
      skillDirs: [],
      mcpConfig: { fresh: { type: "local", command: "new-server", tools: ["*"] } },
    }

    await writeCopilotBundle(githubRoot, bundle)

    const result = JSON.parse(await fs.readFile(path.join(githubRoot, "copilot-mcp-config.json"), "utf8"))
    expect(result.mcpServers.fresh).toBeDefined()
    expect(result.mcpServers.old).toBeUndefined()
    expect(result.mcpServers.renamed).toBeUndefined()
    expect(result._compound_managed_mcp).toEqual(["fresh"])
  })

  test("创建带 SKILL.md 的 skill 目录", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "copilot-genskill-"))
    const bundle: CopilotBundle = {
      agents: [],
      generatedSkills: [
        {
          name: "deploy",
          content: "---\nname: deploy\ndescription: Deploy skill\n---\n\nDeploy steps.",
        },
      ],
      skillDirs: [],
    }

    await writeCopilotBundle(tempRoot, bundle)

    const skillPath = path.join(tempRoot, ".github", "skills", "deploy", "SKILL.md")
    expect(await exists(skillPath)).toBe(true)

    const content = await fs.readFile(skillPath, "utf8")
    expect(content).toContain("Deploy steps.")
  })
})
