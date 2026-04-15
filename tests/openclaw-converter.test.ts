import { describe, expect, test } from "bun:test"
import { convertClaudeToOpenClaw } from "../src/converters/claude-to-openclaw"
import { parseFrontmatter } from "../src/utils/frontmatter"
import type { ClaudePlugin } from "../src/types/claude"

const fixturePlugin: ClaudePlugin = {
  root: "/tmp/plugin",
  manifest: { name: "compound-engineering", version: "1.0.0", description: "A plugin" },
  agents: [
    {
      name: "security-reviewer",
      description: "Security-focused agent",
      capabilities: ["Threat modeling", "OWASP"],
      model: "claude-sonnet-4-20250514",
      body: "Focus on vulnerabilities in ~/.claude/settings.",
      sourcePath: "/tmp/plugin/agents/security-reviewer.md",
    },
  ],
  commands: [
    {
      name: "workflows:plan",
      description: "Planning command",
      argumentHint: "[FOCUS]",
      model: "inherit",
      allowedTools: ["Read"],
      body: "Plan the work. See ~/.claude/settings for config.",
      sourcePath: "/tmp/plugin/commands/workflows/plan.md",
    },
    {
      name: "disabled-cmd",
      description: "Disabled command",
      model: "inherit",
      allowedTools: [],
      body: "Should be excluded.",
      disableModelInvocation: true,
      sourcePath: "/tmp/plugin/commands/disabled-cmd.md",
    },
  ],
  skills: [
    {
      name: "existing-skill",
      description: "Existing skill",
      sourceDir: "/tmp/plugin/skills/existing-skill",
      skillPath: "/tmp/plugin/skills/existing-skill/SKILL.md",
    },
  ],
  hooks: undefined,
  mcpServers: {
    local: { command: "npx", args: ["-y", "some-mcp-server"] },
    remote: { url: "https://mcp.example.com/api", headers: { Authorization: "Bearer token" } },
  },
}

const defaultOptions = {
  agentMode: "subagent" as const,
  inferTemperature: false,
  permissions: "none" as const,
}

describe("convertClaudeToOpenClaw", () => {
  test("将智能体转换为包含 SKILL.md 内容的 skill 文件", () => {
    const bundle = convertClaudeToOpenClaw(fixturePlugin, defaultOptions)

    const skill = bundle.skills.find((s) => s.name === "security-reviewer")
    expect(skill).toBeDefined()
    expect(skill!.dir).toBe("agent-security-reviewer")
    const parsed = parseFrontmatter(skill!.content)
    expect(parsed.data.name).toBe("security-reviewer")
    expect(parsed.data.description).toBe("Security-focused agent")
    expect(parsed.data.model).toBe("anthropic/claude-sonnet-4-20250514")
    expect(parsed.body).toContain("Focus on vulnerabilities")
  })

  test("将裸模型别名解析为带提供者前缀的 ID", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      agents: [
        {
          name: "fast-agent",
          description: "Fast agent",
          model: "sonnet",
          body: "Do things quickly.",
          sourcePath: "/tmp/plugin/agents/fast.md",
        },
      ],
    }

    const bundle = convertClaudeToOpenClaw(plugin, defaultOptions)
    const skill = bundle.skills.find((s) => s.name === "fast-agent")
    const parsed = parseFrontmatter(skill!.content)
    expect(parsed.data.model).toBe("anthropic/claude-sonnet-4-6")
  })

  test("为 minimax 模型添加 minimax/ 提供者前缀", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      agents: [
        {
          name: "minimax-agent",
          description: "MiniMax agent",
          model: "minimax-m2.7",
          body: "Use MiniMax model.",
          sourcePath: "/tmp/plugin/agents/minimax.md",
        },
      ],
    }

    const bundle = convertClaudeToOpenClaw(plugin, defaultOptions)
    const skill = bundle.skills.find((s) => s.name === "minimax-agent")
    const parsed = parseFrontmatter(skill!.content)
    expect(parsed.data.model).toBe("minimax/minimax-m2.7")
  })

  test("将命令转换为 skill 文件（排除 disableModelInvocation）", () => {
    const bundle = convertClaudeToOpenClaw(fixturePlugin, defaultOptions)

    const cmdSkill = bundle.skills.find((s) => s.name === "workflows:plan")
    expect(cmdSkill).toBeDefined()
    expect(cmdSkill!.dir).toBe("cmd-workflows:plan")

    const disabledSkill = bundle.skills.find((s) => s.name === "disabled-cmd")
    expect(disabledSkill).toBeUndefined()
  })

  test("命令列表排除 disableModelInvocation 命令", () => {
    const bundle = convertClaudeToOpenClaw(fixturePlugin, defaultOptions)

    const cmd = bundle.commands.find((c) => c.name === "workflows-plan")
    expect(cmd).toBeDefined()
    expect(cmd!.description).toBe("Planning command")
    expect(cmd!.acceptsArgs).toBe(true)

    const disabled = bundle.commands.find((c) => c.name === "disabled-cmd")
    expect(disabled).toBeUndefined()
  })

  test("命令注册中的冒号被替换为短横线", () => {
    const bundle = convertClaudeToOpenClaw(fixturePlugin, defaultOptions)

    const cmd = bundle.commands.find((c) => c.name === "workflows-plan")
    expect(cmd).toBeDefined()
    expect(cmd!.name).not.toContain(":")
  })

  test("清单包含插件 id、显示名称和 skill 列表", () => {
    const bundle = convertClaudeToOpenClaw(fixturePlugin, defaultOptions)

    expect(bundle.manifest.id).toBe("compound-engineering")
    expect(bundle.manifest.name).toBe("Compound Engineering")
    expect(bundle.manifest.kind).toBe("tool")
    expect(bundle.manifest.configSchema).toEqual({
      type: "object",
      properties: {},
    })
    expect(bundle.manifest.skills).toContain("skills/agent-security-reviewer")
    expect(bundle.manifest.skills).toContain("skills/cmd-workflows-plan")
    expect(bundle.manifest.skills).toContain("skills/existing-skill")
  })

  test("package.json 使用插件名称和版本", () => {
    const bundle = convertClaudeToOpenClaw(fixturePlugin, defaultOptions)

    expect(bundle.packageJson.name).toBe("openclaw-compound-engineering")
    expect(bundle.packageJson.version).toBe("1.0.0")
    expect(bundle.packageJson.type).toBe("module")
  })

  test("skillDirCopies 包含原始 skill 目录", () => {
    const bundle = convertClaudeToOpenClaw(fixturePlugin, defaultOptions)

    const copy = bundle.skillDirCopies.find((s) => s.name === "existing-skill")
    expect(copy).toBeDefined()
    expect(copy!.sourceDir).toBe("/tmp/plugin/skills/existing-skill")
  })

  test("stdio MCP 服务器被包含在 openclaw 配置中", () => {
    const bundle = convertClaudeToOpenClaw(fixturePlugin, defaultOptions)

    expect(bundle.openclawConfig).toBeDefined()
    const mcp = (bundle.openclawConfig!.mcpServers as Record<string, unknown>)
    expect(mcp.local).toBeDefined()
    expect((mcp.local as any).type).toBe("stdio")
    expect((mcp.local as any).command).toBe("npx")
  })

  test("HTTP MCP 服务器在 openclaw 配置中被包含为 http 类型", () => {
    const bundle = convertClaudeToOpenClaw(fixturePlugin, defaultOptions)

    const mcp = (bundle.openclawConfig!.mcpServers as Record<string, unknown>)
    expect(mcp.remote).toBeDefined()
    expect((mcp.remote as any).type).toBe("http")
    expect((mcp.remote as any).url).toBe("https://mcp.example.com/api")
  })

  test("skill 内容中的路径从 .claude/ 重写为 .openclaw/", () => {
    const bundle = convertClaudeToOpenClaw(fixturePlugin, defaultOptions)

    const agentSkill = bundle.skills.find((s) => s.name === "security-reviewer")
    expect(agentSkill!.content).toContain("~/.openclaw/settings")
    expect(agentSkill!.content).not.toContain("~/.claude/settings")

    const cmdSkill = bundle.skills.find((s) => s.name === "workflows:plan")
    expect(cmdSkill!.content).toContain("~/.openclaw/settings")
    expect(cmdSkill!.content).not.toContain("~/.claude/settings")
  })

  test("generateEntryPoint 使用 JSON.stringify 进行安全的字符串转义", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      commands: [
        {
          name: "tricky-cmd",
          description: 'Has "quotes" and \\backslashes\\ and\nnewlines',
          model: "inherit",
          allowedTools: [],
          body: "body",
          sourcePath: "/tmp/cmd.md",
        },
      ],
    }
    const bundle = convertClaudeToOpenClaw(plugin, defaultOptions)

    // 入口点必须是有效的 JS/TS — JSON.stringify 处理所有特殊字符
    expect(bundle.entryPoint).toContain('"tricky-cmd"')
    expect(bundle.entryPoint).toContain('\\"quotes\\"')
    expect(bundle.entryPoint).toContain("\\\\backslashes\\\\")
    expect(bundle.entryPoint).toContain("\\n")
    // 字符串字面量内部不应有原始未转义的换行符
    const lines = bundle.entryPoint.split("\n")
    const nameLine = lines.find((l) => l.includes("tricky-cmd") && l.includes("name:"))
    expect(nameLine).toBeDefined()
  })

  test("generateEntryPoint 内联命令体以实现同步注册", () => {
    const bundle = convertClaudeToOpenClaw(fixturePlugin, defaultOptions)
    expect(bundle.entryPoint).not.toContain("const skills: Record<string, string> = {}")
    expect(bundle.entryPoint).toContain('text: "Plan the work. See ~/.openclaw/settings for config."')
    expect(bundle.entryPoint).toContain("export default function register(api)")
  })

  test("没有 MCP 服务器的插件不产生 openclawConfig", () => {
    const plugin: ClaudePlugin = { ...fixturePlugin, mcpServers: undefined }
    const bundle = convertClaudeToOpenClaw(plugin, defaultOptions)
    expect(bundle.openclawConfig).toBeUndefined()
  })

  test("清单中的 skill 路径使用与文件系统输出匹配的净化名称", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      skills: [
        {
          name: "ce:plan",
          description: "Planning skill",
          sourceDir: "/tmp/plugin/skills/ce-plan",
          skillPath: "/tmp/plugin/skills/ce-plan/SKILL.md",
        },
      ],
    }

    const bundle = convertClaudeToOpenClaw(plugin, defaultOptions)

    // 清单路径不能包含冒号
    for (const skillPath of bundle.manifest.skills) {
      expect(skillPath).not.toContain(":")
    }
    expect(bundle.manifest.skills).toContain("skills/ce-plan")
    expect(bundle.manifest.skills).toContain("skills/cmd-workflows-plan")
  })
})
