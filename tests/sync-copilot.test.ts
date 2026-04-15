import { describe, expect, test } from "bun:test"
import { promises as fs } from "fs"
import path from "path"
import os from "os"
import { syncToCopilot } from "../src/sync/copilot"
import type { ClaudeHomeConfig } from "../src/parsers/claude-home"

describe("syncToCopilot", () => {
  test("将 skill 符号链接到 .github/skills/", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "sync-copilot-"))
    const fixtureSkillDir = path.join(import.meta.dir, "fixtures", "sample-plugin", "skills", "skill-one")

    const config: ClaudeHomeConfig = {
      skills: [
        {
          name: "skill-one",
          sourceDir: fixtureSkillDir,
          skillPath: path.join(fixtureSkillDir, "SKILL.md"),
        },
      ],
      mcpServers: {},
    }

    await syncToCopilot(config, tempRoot)

    const linkedSkillPath = path.join(tempRoot, "skills", "skill-one")
    const linkedStat = await fs.lstat(linkedSkillPath)
    expect(linkedStat.isSymbolicLink()).toBe(true)
  })

  test("将个人命令转换为 Copilot skill", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "sync-copilot-cmd-"))

    const config: ClaudeHomeConfig = {
      skills: [],
      commands: [
        {
          name: "workflows:plan",
          description: "Planning command",
          argumentHint: "[goal]",
          body: "Plan the work carefully.",
          sourcePath: "/tmp/workflows/plan.md",
        },
      ],
      mcpServers: {},
    }

    await syncToCopilot(config, tempRoot)

    const skillContent = await fs.readFile(
      path.join(tempRoot, "skills", "workflows-plan", "SKILL.md"),
      "utf8",
    )
    expect(skillContent).toContain("name: workflows-plan")
    expect(skillContent).toContain("Planning command")
    expect(skillContent).toContain("## 参数")
  })

  test("跳过名称无效的 skill", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "sync-copilot-invalid-"))

    const config: ClaudeHomeConfig = {
      skills: [
        {
          name: "../escape-attempt",
          sourceDir: "/tmp/bad-skill",
          skillPath: "/tmp/bad-skill/SKILL.md",
        },
      ],
      mcpServers: {},
    }

    await syncToCopilot(config, tempRoot)

    const skillsDir = path.join(tempRoot, "skills")
    const entries = await fs.readdir(skillsDir).catch(() => [])
    expect(entries).toHaveLength(0)
  })

  test("与现有文件合并 MCP 配置", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "sync-copilot-merge-"))
    const mcpPath = path.join(tempRoot, "mcp-config.json")

    await fs.writeFile(
      mcpPath,
      JSON.stringify({
        mcpServers: {
          existing: { type: "local", command: "node", args: ["server.js"], tools: ["*"] },
        },
      }, null, 2),
    )

    const config: ClaudeHomeConfig = {
      skills: [],
      mcpServers: {
        context7: { url: "https://mcp.context7.com/mcp" },
      },
    }

    await syncToCopilot(config, tempRoot)

    const merged = JSON.parse(await fs.readFile(mcpPath, "utf8")) as {
      mcpServers: Record<string, { command?: string; url?: string; type: string }>
    }

    expect(merged.mcpServers.existing?.command).toBe("node")
    expect(merged.mcpServers.context7?.url).toBe("https://mcp.context7.com/mcp")
    expect(merged.mcpServers.context7?.type).toBe("http")
  })

  test("将 MCP 环境变量名称转换为 COPILOT_MCP_ 前缀", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "sync-copilot-env-"))

    const config: ClaudeHomeConfig = {
      skills: [],
      mcpServers: {
        server: {
          command: "echo",
          args: ["hello"],
          env: { API_KEY: "secret", COPILOT_MCP_TOKEN: "already-prefixed" },
        },
      },
    }

    await syncToCopilot(config, tempRoot)

    const mcpPath = path.join(tempRoot, "mcp-config.json")
    const mcpConfig = JSON.parse(await fs.readFile(mcpPath, "utf8")) as {
      mcpServers: Record<string, { env?: Record<string, string> }>
    }

    expect(mcpConfig.mcpServers.server?.env).toEqual({
      COPILOT_MCP_API_KEY: "secret",
      COPILOT_MCP_TOKEN: "already-prefixed",
    })
  })

  test("以受限权限写入 MCP 配置", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "sync-copilot-perms-"))

    const config: ClaudeHomeConfig = {
      skills: [],
      mcpServers: {
        server: { command: "echo", args: ["hello"] },
      },
    }

    await syncToCopilot(config, tempRoot)

    const mcpPath = path.join(tempRoot, "mcp-config.json")
    const stat = await fs.stat(mcpPath)
    // 检查所有者读写权限（0o600 的十进制为 33216，掩码后得到文件权限）
    const perms = stat.mode & 0o777
    expect(perms).toBe(0o600)
  })

  test("没有 MCP 服务器时不写入 MCP 配置", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "sync-copilot-nomcp-"))
    const fixtureSkillDir = path.join(import.meta.dir, "fixtures", "sample-plugin", "skills", "skill-one")

    const config: ClaudeHomeConfig = {
      skills: [
        {
          name: "skill-one",
          sourceDir: fixtureSkillDir,
          skillPath: path.join(fixtureSkillDir, "SKILL.md"),
        },
      ],
      mcpServers: {},
    }

    await syncToCopilot(config, tempRoot)

    const mcpExists = await fs.access(path.join(tempRoot, "mcp-config.json")).then(() => true).catch(() => false)
    expect(mcpExists).toBe(false)
  })

  test("为旧版远程服务器保留显式 SSE 传输", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "sync-copilot-sse-"))

    const config: ClaudeHomeConfig = {
      skills: [],
      mcpServers: {
        legacy: {
          type: "sse",
          url: "https://example.com/sse",
        },
      },
    }

    await syncToCopilot(config, tempRoot)

    const mcpPath = path.join(tempRoot, "mcp-config.json")
    const mcpConfig = JSON.parse(await fs.readFile(mcpPath, "utf8")) as {
      mcpServers: Record<string, { type?: string; url?: string }>
    }

    expect(mcpConfig.mcpServers.legacy).toEqual({
      type: "sse",
      tools: ["*"],
      url: "https://example.com/sse",
    })
  })
})
