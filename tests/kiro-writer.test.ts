import { describe, expect, test } from "bun:test"
import { promises as fs } from "fs"
import path from "path"
import os from "os"
import { writeKiroBundle } from "../src/targets/kiro"
import type { KiroBundle } from "../src/types/kiro"

async function exists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath)
    return true
  } catch {
    return false
  }
}

const emptyBundle: KiroBundle = {
  agents: [],
  generatedSkills: [],
  skillDirs: [],
  steeringFiles: [],
  mcpServers: {},
}

describe("writeKiroBundle", () => {
  test("写入智能体、skill、steering 和 mcp.json", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "kiro-test-"))
    const bundle: KiroBundle = {
      agents: [
        {
          name: "security-reviewer",
          config: {
            name: "security-reviewer",
            description: "Security-focused agent",
            prompt: "file://./prompts/security-reviewer.md",
            tools: ["*"],
            resources: ["file://.kiro/steering/**/*.md", "skill://.kiro/skills/**/SKILL.md"],
            includeMcpJson: true,
            welcomeMessage: "Switching to security-reviewer.",
          },
          promptContent: "Review code for vulnerabilities.",
        },
      ],
      generatedSkills: [
        {
          name: "workflows-plan",
          content: "---\nname: workflows-plan\ndescription: Planning\n---\n\nPlan the work.",
        },
      ],
      skillDirs: [
        {
          name: "skill-one",
          sourceDir: path.join(import.meta.dir, "fixtures", "sample-plugin", "skills", "skill-one"),
        },
      ],
      steeringFiles: [
        { name: "compound-engineering", content: "# Steering content\n\nFollow these guidelines." },
      ],
      mcpServers: {
        playwright: { command: "npx", args: ["-y", "@anthropic/mcp-playwright"] },
      },
    }

    await writeKiroBundle(tempRoot, bundle)

    // 智能体 JSON 配置
    const agentConfigPath = path.join(tempRoot, ".kiro", "agents", "security-reviewer.json")
    expect(await exists(agentConfigPath)).toBe(true)
    const agentConfig = JSON.parse(await fs.readFile(agentConfigPath, "utf8"))
    expect(agentConfig.name).toBe("security-reviewer")
    expect(agentConfig.includeMcpJson).toBe(true)
    expect(agentConfig.tools).toEqual(["*"])

    // 智能体 prompt 文件
    const promptPath = path.join(tempRoot, ".kiro", "agents", "prompts", "security-reviewer.md")
    expect(await exists(promptPath)).toBe(true)
    const promptContent = await fs.readFile(promptPath, "utf8")
    expect(promptContent).toContain("Review code for vulnerabilities.")

    // 生成的 skill
    const skillPath = path.join(tempRoot, ".kiro", "skills", "workflows-plan", "SKILL.md")
    expect(await exists(skillPath)).toBe(true)
    const skillContent = await fs.readFile(skillPath, "utf8")
    expect(skillContent).toContain("Plan the work.")

    // 复制的 skill
    expect(await exists(path.join(tempRoot, ".kiro", "skills", "skill-one", "SKILL.md"))).toBe(true)

    // Steering 文件
    const steeringPath = path.join(tempRoot, ".kiro", "steering", "compound-engineering.md")
    expect(await exists(steeringPath)).toBe(true)
    const steeringContent = await fs.readFile(steeringPath, "utf8")
    expect(steeringContent).toContain("Follow these guidelines.")

    // MCP 配置
    const mcpPath = path.join(tempRoot, ".kiro", "settings", "mcp.json")
    expect(await exists(mcpPath)).toBe(true)
    const mcpContent = JSON.parse(await fs.readFile(mcpPath, "utf8"))
    expect(mcpContent.mcpServers.playwright.command).toBe("npx")
  })

  test("在复制的 SKILL.md 文件中转换 Task 调用", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "kiro-skill-transform-"))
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

    const bundle: KiroBundle = {
      ...emptyBundle,
      skillDirs: [{ name: "ce:plan", sourceDir: sourceSkillDir }],
    }

    await writeKiroBundle(tempRoot, bundle)

    const installedSkill = await fs.readFile(
      path.join(tempRoot, ".kiro", "skills", "ce-plan", "SKILL.md"),
      "utf8",
    )

    expect(installedSkill).toContain("使用 use_subagent 工具委托给 repo-research-analyst 智能体：feature_description")
    expect(installedSkill).toContain("Use the use_subagent tool to delegate to the learnings-researcher agent: feature_description")
    expect(installedSkill).toContain("使用 use_subagent 工具委托给 code-simplicity-reviewer 智能体")
    expect(installedSkill).not.toContain("Task compound-engineering:")
  })

  test("当输出根目录为 .kiro 时不重复嵌套", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "kiro-home-"))
    const kiroRoot = path.join(tempRoot, ".kiro")
    const bundle: KiroBundle = {
      ...emptyBundle,
      agents: [
        {
          name: "reviewer",
          config: {
            name: "reviewer",
            description: "A reviewer",
            prompt: "file://./prompts/reviewer.md",
            tools: ["*"],
            resources: [],
            includeMcpJson: true,
          },
          promptContent: "Review content.",
        },
      ],
    }

    await writeKiroBundle(kiroRoot, bundle)

    expect(await exists(path.join(kiroRoot, "agents", "reviewer.json"))).toBe(true)
    // 不应在 .kiro/.kiro 下重复嵌套
    expect(await exists(path.join(kiroRoot, ".kiro"))).toBe(false)
  })

  test("优雅地处理空 bundle", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "kiro-empty-"))

    await writeKiroBundle(tempRoot, emptyBundle)
    expect(await exists(tempRoot)).toBe(true)
  })

  test("在覆盖前备份现有的 mcp.json", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "kiro-backup-"))
    const kiroRoot = path.join(tempRoot, ".kiro")
    const settingsDir = path.join(kiroRoot, "settings")
    await fs.mkdir(settingsDir, { recursive: true })

    // 写入现有的 mcp.json
    const mcpPath = path.join(settingsDir, "mcp.json")
    await fs.writeFile(mcpPath, JSON.stringify({ mcpServers: { old: { command: "old-cmd" } } }))

    const bundle: KiroBundle = {
      ...emptyBundle,
      mcpServers: { newServer: { command: "new-cmd" } },
    }

    await writeKiroBundle(kiroRoot, bundle)

    // 新的 mcp.json 应包含新内容
    const newContent = JSON.parse(await fs.readFile(mcpPath, "utf8"))
    expect(newContent.mcpServers.newServer.command).toBe("new-cmd")

    // 应存在备份文件
    const files = await fs.readdir(settingsDir)
    const backupFiles = files.filter((f) => f.startsWith("mcp.json.bak."))
    expect(backupFiles.length).toBeGreaterThanOrEqual(1)
  })

  test("将 mcpServers 合并到现有 mcp.json 中而不覆盖其他键", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "kiro-merge-"))
    const kiroRoot = path.join(tempRoot, ".kiro")
    const settingsDir = path.join(kiroRoot, "settings")
    await fs.mkdir(settingsDir, { recursive: true })

    // 写入包含其他键的现有 mcp.json
    const mcpPath = path.join(settingsDir, "mcp.json")
    await fs.writeFile(mcpPath, JSON.stringify({
      customKey: "preserve-me",
      mcpServers: { old: { command: "old-cmd" } },
    }))

    const bundle: KiroBundle = {
      ...emptyBundle,
      mcpServers: { newServer: { command: "new-cmd" } },
    }

    await writeKiroBundle(kiroRoot, bundle)

    const content = JSON.parse(await fs.readFile(mcpPath, "utf8"))
    expect(content.customKey).toBe("preserve-me")
    expect(content.mcpServers.old.command).toBe("old-cmd")
    expect(content.mcpServers.newServer.command).toBe("new-cmd")
  })

  test("当没有现有文件时全新写入 mcp.json", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "kiro-fresh-"))
    const bundle: KiroBundle = {
      ...emptyBundle,
      mcpServers: { myServer: { command: "my-cmd", args: ["--flag"] } },
    }

    await writeKiroBundle(tempRoot, bundle)

    const mcpPath = path.join(tempRoot, ".kiro", "settings", "mcp.json")
    expect(await exists(mcpPath)).toBe(true)
    const content = JSON.parse(await fs.readFile(mcpPath, "utf8"))
    expect(content.mcpServers.myServer.command).toBe("my-cmd")
    expect(content.mcpServers.myServer.args).toEqual(["--flag"])
  })

  test("智能体 JSON 文件是包含预期字段的有效 JSON", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "kiro-json-"))
    const bundle: KiroBundle = {
      ...emptyBundle,
      agents: [
        {
          name: "test-agent",
          config: {
            name: "test-agent",
            description: "Test agent",
            prompt: "file://./prompts/test-agent.md",
            tools: ["*"],
            resources: ["file://.kiro/steering/**/*.md"],
            includeMcpJson: true,
            welcomeMessage: "Hello from test-agent.",
          },
          promptContent: "Do test things.",
        },
      ],
    }

    await writeKiroBundle(tempRoot, bundle)

    const configPath = path.join(tempRoot, ".kiro", "agents", "test-agent.json")
    const raw = await fs.readFile(configPath, "utf8")
    const parsed = JSON.parse(raw) // 不应抛出异常
    expect(parsed.name).toBe("test-agent")
    expect(parsed.prompt).toBe("file://./prompts/test-agent.md")
    expect(parsed.tools).toEqual(["*"])
    expect(parsed.includeMcpJson).toBe(true)
    expect(parsed.welcomeMessage).toBe("Hello from test-agent.")
  })

  test("skill 名称中的路径遍历尝试被拒绝", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "kiro-traversal-"))
    const bundle: KiroBundle = {
      ...emptyBundle,
      generatedSkills: [
        { name: "../escape", content: "Malicious content" },
      ],
    }

    expect(writeKiroBundle(tempRoot, bundle)).rejects.toThrow("unsafe path")
  })

  test("智能体名称中的路径遍历被拒绝", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "kiro-traversal2-"))
    const bundle: KiroBundle = {
      ...emptyBundle,
      agents: [
        {
          name: "../escape",
          config: {
            name: "../escape",
            description: "Malicious",
            prompt: "file://./prompts/../escape.md",
            tools: ["*"],
            resources: [],
            includeMcpJson: true,
          },
          promptContent: "Bad.",
        },
      ],
    }

    expect(writeKiroBundle(tempRoot, bundle)).rejects.toThrow("unsafe path")
  })
})
