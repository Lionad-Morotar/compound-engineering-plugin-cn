import { describe, expect, test } from "bun:test"
import { promises as fs } from "fs"
import path from "path"
import os from "os"
import { writeWindsurfBundle } from "../src/targets/windsurf"
import type { WindsurfBundle } from "../src/types/windsurf"

async function exists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath)
    return true
  } catch {
    return false
  }
}

const emptyBundle: WindsurfBundle = {
  agentSkills: [],
  commandWorkflows: [],
  skillDirs: [],
  mcpConfig: null,
}

describe("writeWindsurfBundle", () => {
  test("创建包含所有组件的正确目录结构", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "windsurf-test-"))
    const bundle: WindsurfBundle = {
      agentSkills: [
        {
          name: "security-reviewer",
          content: "---\nname: security-reviewer\ndescription: Security-focused agent\n---\n\n# security-reviewer\n\nReview code for vulnerabilities.\n",
        },
      ],
      commandWorkflows: [
        {
          name: "workflows-plan",
          description: "Planning command",
          body: "> 参数: [FOCUS]\n\nPlan the work.",
        },
      ],
      skillDirs: [
        {
          name: "skill-one",
          sourceDir: path.join(import.meta.dir, "fixtures", "sample-plugin", "skills", "skill-one"),
        },
      ],
      mcpConfig: {
        mcpServers: {
          local: { command: "echo", args: ["hello"] },
        },
      },
    }

    await writeWindsurfBundle(tempRoot, bundle)

    // 没有 AGENTS.md — 在 v0.11.0 中已移除
    expect(await exists(path.join(tempRoot, "AGENTS.md"))).toBe(false)

    // 智能体 skill 写入为 skills/<name>/SKILL.md
    const agentSkillPath = path.join(tempRoot, "skills", "security-reviewer", "SKILL.md")
    expect(await exists(agentSkillPath)).toBe(true)
    const agentContent = await fs.readFile(agentSkillPath, "utf8")
    expect(agentContent).toContain("name: security-reviewer")
    expect(agentContent).toContain("description: Security-focused agent")
    expect(agentContent).toContain("Review code for vulnerabilities.")

    // 没有 workflows/agents/ 或 workflows/commands/ 子目录（按规范扁平化）
    expect(await exists(path.join(tempRoot, "workflows", "agents"))).toBe(false)
    expect(await exists(path.join(tempRoot, "workflows", "commands"))).toBe(false)

    // 命令工作流扁平输出到 outputRoot/workflows/
    const cmdWorkflowPath = path.join(tempRoot, "workflows", "workflows-plan.md")
    expect(await exists(cmdWorkflowPath)).toBe(true)
    const cmdContent = await fs.readFile(cmdWorkflowPath, "utf8")
    expect(cmdContent).toContain("description: Planning command")
    expect(cmdContent).toContain("Plan the work.")

    // 复制的 skill 直接位于 outputRoot/skills/
    expect(await exists(path.join(tempRoot, "skills", "skill-one", "SKILL.md"))).toBe(true)

    // MCP 配置直接位于 outputRoot/
    const mcpPath = path.join(tempRoot, "mcp_config.json")
    expect(await exists(mcpPath)).toBe(true)
    const mcpContent = JSON.parse(await fs.readFile(mcpPath, "utf8"))
    expect(mcpContent.mcpServers.local).toEqual({ command: "echo", args: ["hello"] })
  })

  test("转换已复制 SKILL.md 文件中的 Task 调用", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "windsurf-skill-transform-"))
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

    const bundle: WindsurfBundle = {
      ...emptyBundle,
      skillDirs: [{ name: "ce:plan", sourceDir: sourceSkillDir }],
    }

    await writeWindsurfBundle(tempRoot, bundle)

    const installedSkill = await fs.readFile(
      path.join(tempRoot, "skills", "ce-plan", "SKILL.md"),
      "utf8",
    )

    expect(installedSkill).toContain("Use the @repo-research-analyst skill: feature_description")
    expect(installedSkill).toContain("Use the @learnings-researcher skill: feature_description")
    expect(installedSkill).toContain("Use the @code-simplicity-reviewer skill")
    expect(installedSkill).not.toContain("Task compound-engineering:")
  })

  test("直接写入 outputRoot，不嵌套", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "windsurf-direct-"))
    const bundle: WindsurfBundle = {
      ...emptyBundle,
      agentSkills: [
        {
          name: "reviewer",
          content: "---\nname: reviewer\ndescription: A reviewer\n---\n\n# reviewer\n\nReview content.\n",
        },
      ],
    }

    await writeWindsurfBundle(tempRoot, bundle)

    // skill 应直接位于 outputRoot/skills/reviewer/SKILL.md
    expect(await exists(path.join(tempRoot, "skills", "reviewer", "SKILL.md"))).toBe(true)
    // 不应创建 .windsurf 子目录
    expect(await exists(path.join(tempRoot, ".windsurf"))).toBe(false)
  })

  test("空 bundle 被优雅处理", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "windsurf-empty-"))

    await writeWindsurfBundle(tempRoot, emptyBundle)
    expect(await exists(tempRoot)).toBe(true)
    // mcpConfig 为 null 时不生成 mcp_config.json
    expect(await exists(path.join(tempRoot, "mcp_config.json"))).toBe(false)
  })

  test("智能体 skill 名称中的路径遍历被拒绝", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "windsurf-traversal-"))
    const bundle: WindsurfBundle = {
      ...emptyBundle,
      agentSkills: [
        { name: "../escape", content: "Bad content." },
      ],
    }

    expect(writeWindsurfBundle(tempRoot, bundle)).rejects.toThrow("unsafe path")
  })

  test("命令工作流名称中的路径遍历被拒绝", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "windsurf-traversal2-"))
    const bundle: WindsurfBundle = {
      ...emptyBundle,
      commandWorkflows: [
        { name: "../escape", description: "Malicious", body: "Bad content." },
      ],
    }

    expect(writeWindsurfBundle(tempRoot, bundle)).rejects.toThrow("unsafe path")
  })

  test("skill 目录包含性检查防止逃逸", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "windsurf-skill-escape-"))
    const bundle: WindsurfBundle = {
      ...emptyBundle,
      skillDirs: [
        { name: "../escape", sourceDir: "/tmp/fake-skill" },
      ],
    }

    expect(writeWindsurfBundle(tempRoot, bundle)).rejects.toThrow("unsafe path")
  })

  test("智能体 skill 文件包含带 name 和 description 的 YAML frontmatter", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "windsurf-fm-"))
    const bundle: WindsurfBundle = {
      ...emptyBundle,
      agentSkills: [
        {
          name: "test-agent",
          content: "---\nname: test-agent\ndescription: Test agent description\n---\n\n# test-agent\n\nDo test things.\n",
        },
      ],
    }

    await writeWindsurfBundle(tempRoot, bundle)

    const skillPath = path.join(tempRoot, "skills", "test-agent", "SKILL.md")
    const content = await fs.readFile(skillPath, "utf8")
    expect(content).toContain("---")
    expect(content).toContain("name: test-agent")
    expect(content).toContain("description: Test agent description")
    expect(content).toContain("# test-agent")
    expect(content).toContain("Do test things.")
  })

  // MCP 配置合并测试

  test("将 mcp_config.json 写入 outputRoot", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "windsurf-mcp-"))
    const bundle: WindsurfBundle = {
      ...emptyBundle,
      mcpConfig: {
        mcpServers: {
          myserver: { command: "serve", args: ["--port", "3000"] },
        },
      },
    }

    await writeWindsurfBundle(tempRoot, bundle)

    const mcpPath = path.join(tempRoot, "mcp_config.json")
    expect(await exists(mcpPath)).toBe(true)
    const content = JSON.parse(await fs.readFile(mcpPath, "utf8"))
    expect(content.mcpServers.myserver.command).toBe("serve")
    expect(content.mcpServers.myserver.args).toEqual(["--port", "3000"])
  })

  test("与已有 mcp_config.json 合并，保留用户服务器", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "windsurf-merge-"))
    const mcpPath = path.join(tempRoot, "mcp_config.json")

    // 写入包含用户服务器的已有配置
    await fs.writeFile(mcpPath, JSON.stringify({
      mcpServers: {
        "user-server": { command: "my-tool", args: ["--flag"] },
      },
    }, null, 2))

    const bundle: WindsurfBundle = {
      ...emptyBundle,
      mcpConfig: {
        mcpServers: {
          "plugin-server": { command: "plugin-tool" },
        },
      },
    }

    await writeWindsurfBundle(tempRoot, bundle)

    const content = JSON.parse(await fs.readFile(mcpPath, "utf8"))
    // 两个服务器都应存在
    expect(content.mcpServers["user-server"].command).toBe("my-tool")
    expect(content.mcpServers["plugin-server"].command).toBe("plugin-tool")
  })

  test("覆盖前备份已有 mcp_config.json", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "windsurf-backup-"))
    const mcpPath = path.join(tempRoot, "mcp_config.json")

    await fs.writeFile(mcpPath, '{"mcpServers":{}}')

    const bundle: WindsurfBundle = {
      ...emptyBundle,
      mcpConfig: {
        mcpServers: { new: { command: "new-tool" } },
      },
    }

    await writeWindsurfBundle(tempRoot, bundle)

    // 应存在备份文件
    const files = await fs.readdir(tempRoot)
    const backupFiles = files.filter((f) => f.startsWith("mcp_config.json.bak."))
    expect(backupFiles.length).toBeGreaterThanOrEqual(1)
  })

  test("处理损坏的已有 mcp_config.json 并发出警告", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "windsurf-corrupt-"))
    const mcpPath = path.join(tempRoot, "mcp_config.json")

    await fs.writeFile(mcpPath, "not valid json{{{")

    const warnings: string[] = []
    const originalWarn = console.warn
    console.warn = (...msgs: unknown[]) => warnings.push(msgs.map(String).join(" "))

    const bundle: WindsurfBundle = {
      ...emptyBundle,
      mcpConfig: {
        mcpServers: { new: { command: "new-tool" } },
      },
    }

    await writeWindsurfBundle(tempRoot, bundle)
    console.warn = originalWarn

    expect(warnings.some((w) => w.includes("could not be parsed"))).toBe(true)
    const content = JSON.parse(await fs.readFile(mcpPath, "utf8"))
    expect(content.mcpServers.new.command).toBe("new-tool")
  })

  test("处理根为数组的已有 mcp_config.json", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "windsurf-array-"))
    const mcpPath = path.join(tempRoot, "mcp_config.json")

    await fs.writeFile(mcpPath, "[1,2,3]")

    const bundle: WindsurfBundle = {
      ...emptyBundle,
      mcpConfig: {
        mcpServers: { new: { command: "new-tool" } },
      },
    }

    await writeWindsurfBundle(tempRoot, bundle)

    const content = JSON.parse(await fs.readFile(mcpPath, "utf8"))
    expect(content.mcpServers.new.command).toBe("new-tool")
    // 根数组应被替换为对象
    expect(Array.isArray(content)).toBe(false)
  })

  test("保留已有文件中非 mcpServers 的键", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "windsurf-preserve-"))
    const mcpPath = path.join(tempRoot, "mcp_config.json")

    await fs.writeFile(mcpPath, JSON.stringify({
      customSetting: true,
      version: 2,
      mcpServers: { old: { command: "old-tool" } },
    }, null, 2))

    const bundle: WindsurfBundle = {
      ...emptyBundle,
      mcpConfig: {
        mcpServers: { new: { command: "new-tool" } },
      },
    }

    await writeWindsurfBundle(tempRoot, bundle)

    const content = JSON.parse(await fs.readFile(mcpPath, "utf8"))
    expect(content.customSetting).toBe(true)
    expect(content.version).toBe(2)
    expect(content.mcpServers.new.command).toBe("new-tool")
    expect(content.mcpServers.old.command).toBe("old-tool")
  })

  test("服务器名称冲突：插件条目获胜", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "windsurf-collision-"))
    const mcpPath = path.join(tempRoot, "mcp_config.json")

    await fs.writeFile(mcpPath, JSON.stringify({
      mcpServers: { shared: { command: "old-version" } },
    }, null, 2))

    const bundle: WindsurfBundle = {
      ...emptyBundle,
      mcpConfig: {
        mcpServers: { shared: { command: "new-version" } },
      },
    }

    await writeWindsurfBundle(tempRoot, bundle)

    const content = JSON.parse(await fs.readFile(mcpPath, "utf8"))
    expect(content.mcpServers.shared.command).toBe("new-version")
  })

  test("mcp_config.json 以限制权限写入", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "windsurf-perms-"))
    const bundle: WindsurfBundle = {
      ...emptyBundle,
      mcpConfig: {
        mcpServers: { server: { command: "tool" } },
      },
    }

    await writeWindsurfBundle(tempRoot, bundle)

    const mcpPath = path.join(tempRoot, "mcp_config.json")
    const stat = await fs.stat(mcpPath)
    // 在 Unix 上：0o600 = 仅所有者可读写。Windows 上权限机制不同。
    if (process.platform !== "win32") {
      const mode = stat.mode & 0o777
      expect(mode).toBe(0o600)
    }
  })
})
