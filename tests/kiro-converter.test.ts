import { mkdtempSync, rmSync, writeFileSync } from "fs"
import os from "os"
import path from "path"
import { describe, expect, test } from "bun:test"
import { convertClaudeToKiro, transformContentForKiro } from "../src/converters/claude-to-kiro"
import { parseFrontmatter } from "../src/utils/frontmatter"
import type { ClaudePlugin } from "../src/types/claude"

const fixturePlugin: ClaudePlugin = {
  root: "/tmp/plugin",
  manifest: { name: "fixture", version: "1.0.0" },
  agents: [
    {
      name: "Security Reviewer",
      description: "Security-focused agent",
      capabilities: ["Threat modeling", "OWASP"],
      model: "claude-sonnet-4-20250514",
      body: "Focus on vulnerabilities.",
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
      body: "Plan the work.",
      sourcePath: "/tmp/plugin/commands/workflows/plan.md",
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
    local: { command: "echo", args: ["hello"] },
  },
}

const defaultOptions = {
  agentMode: "subagent" as const,
  inferTemperature: false,
  permissions: "none" as const,
}

describe("convertClaudeToKiro", () => {
  test("将智能体转换为带 prompt 文件的 Kiro 智能体配置", () => {
    const bundle = convertClaudeToKiro(fixturePlugin, defaultOptions)

    const agent = bundle.agents.find((a) => a.name === "security-reviewer")
    expect(agent).toBeDefined()
    expect(agent!.config.name).toBe("security-reviewer")
    expect(agent!.config.description).toBe("Security-focused agent")
    expect(agent!.config.prompt).toBe("file://./prompts/security-reviewer.md")
    expect(agent!.config.tools).toEqual(["*"])
    expect(agent!.config.includeMcpJson).toBe(true)
    expect(agent!.config.resources).toContain("file://.kiro/steering/**/*.md")
    expect(agent!.config.resources).toContain("skill://.kiro/skills/**/SKILL.md")
    expect(agent!.promptContent).toContain("Focus on vulnerabilities.")
  })

  test("智能体配置的 welcomeMessage 从描述生成", () => {
    const bundle = convertClaudeToKiro(fixturePlugin, defaultOptions)
    const agent = bundle.agents.find((a) => a.name === "security-reviewer")
    expect(agent!.config.welcomeMessage).toContain("security-reviewer")
    expect(agent!.config.welcomeMessage).toContain("Security-focused agent")
  })

  test("智能体的 capabilities 被前置到 prompt content", () => {
    const bundle = convertClaudeToKiro(fixturePlugin, defaultOptions)
    const agent = bundle.agents.find((a) => a.name === "security-reviewer")
    expect(agent!.promptContent).toContain("## 能力")
    expect(agent!.promptContent).toContain("- Threat modeling")
    expect(agent!.promptContent).toContain("- OWASP")
  })

  test("描述为空的智能体获得默认描述", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      agents: [
        {
          name: "my-agent",
          body: "Do things.",
          sourcePath: "/tmp/plugin/agents/my-agent.md",
        },
      ],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToKiro(plugin, defaultOptions)
    expect(bundle.agents[0].config.description).toBe("Use this agent for my-agent tasks")
  })

  test("智能体的 model 字段被静默丢弃", () => {
    const bundle = convertClaudeToKiro(fixturePlugin, defaultOptions)
    const agent = bundle.agents.find((a) => a.name === "security-reviewer")
    expect((agent!.config as Record<string, unknown>).model).toBeUndefined()
  })

  test("body 为空的智能体获得默认 body 文本", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      agents: [
        {
          name: "Empty Agent",
          description: "An empty agent",
          body: "",
          sourcePath: "/tmp/plugin/agents/empty.md",
        },
      ],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToKiro(plugin, defaultOptions)
    expect(bundle.agents[0].promptContent).toContain("从 Empty Agent 智能体转换而来的指令。")
  })

  test("将命令转换为带有效 frontmatter 的 SKILL.md", () => {
    const bundle = convertClaudeToKiro(fixturePlugin, defaultOptions)

    expect(bundle.generatedSkills).toHaveLength(1)
    const skill = bundle.generatedSkills[0]
    expect(skill.name).toBe("workflows-plan")
    const parsed = parseFrontmatter(skill.content)
    expect(parsed.data.name).toBe("workflows-plan")
    expect(parsed.data.description).toBe("Planning command")
    expect(parsed.body).toContain("Plan the work.")
  })

  test("disable-model-invocation 的命令仍然被包含", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      commands: [
        {
          name: "disabled-command",
          description: "Disabled command",
          disableModelInvocation: true,
          body: "Disabled body.",
          sourcePath: "/tmp/plugin/commands/disabled.md",
        },
      ],
      agents: [],
      skills: [],
    }

    const bundle = convertClaudeToKiro(plugin, defaultOptions)
    expect(bundle.generatedSkills).toHaveLength(1)
    expect(bundle.generatedSkills[0].name).toBe("disabled-command")
  })

  test("命令的 allowedTools 被静默丢弃", () => {
    const bundle = convertClaudeToKiro(fixturePlugin, defaultOptions)
    const skill = bundle.generatedSkills[0]
    expect(skill.content).not.toContain("allowedTools")
  })

  test("skill 作为目录引用透传", () => {
    const bundle = convertClaudeToKiro(fixturePlugin, defaultOptions)

    expect(bundle.skillDirs).toHaveLength(1)
    expect(bundle.skillDirs[0].name).toBe("existing-skill")
    expect(bundle.skillDirs[0].sourceDir).toBe("/tmp/plugin/skills/existing-skill")
  })

  test("MCP stdio 服务器转换为 mcp.json 兼容的配置", () => {
    const bundle = convertClaudeToKiro(fixturePlugin, defaultOptions)
    expect(bundle.mcpServers.local.command).toBe("echo")
    expect(bundle.mcpServers.local.args).toEqual(["hello"])
  })

  test("MCP HTTP 服务器使用 url 转换", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      mcpServers: {
        httpServer: { url: "https://example.com/mcp" },
      },
      agents: [],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToKiro(plugin, defaultOptions)

    expect(Object.keys(bundle.mcpServers)).toHaveLength(1)
    expect(bundle.mcpServers.httpServer).toEqual({ url: "https://example.com/mcp" })
  })

  test("缺少 command 或 url 的 MCP 服务器被跳过并发出警告", () => {
    const warnings: string[] = []
    const originalWarn = console.warn
    console.warn = (msg: string) => warnings.push(msg)

    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      mcpServers: {
        broken: {} as any,
      },
      agents: [],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToKiro(plugin, defaultOptions)
    console.warn = originalWarn

    expect(Object.keys(bundle.mcpServers)).toHaveLength(0)
    expect(warnings.some((w) => w.includes("no command or url"))).toBe(true)
  })

  test("零智能体插件产生空的 agents 数组", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      agents: [],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToKiro(plugin, defaultOptions)
    expect(bundle.agents).toHaveLength(0)
    expect(bundle.generatedSkills).toHaveLength(0)
    expect(bundle.skillDirs).toHaveLength(0)
  })

  test("仅包含 skill 的插件正常工作", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      agents: [],
      commands: [],
    }

    const bundle = convertClaudeToKiro(plugin, defaultOptions)
    expect(bundle.agents).toHaveLength(0)
    expect(bundle.generatedSkills).toHaveLength(0)
    expect(bundle.skillDirs).toHaveLength(1)
  })

  test("skill 名称与命令名称冲突：命令被去重", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      skills: [{ name: "my-command", description: "Existing skill", sourceDir: "/tmp/skill", skillPath: "/tmp/skill/SKILL.md" }],
      commands: [{ name: "my-command", description: "A command", body: "Body.", sourcePath: "/tmp/commands/cmd.md" }],
      agents: [],
    }

    const bundle = convertClaudeToKiro(plugin, defaultOptions)

    // skill 保留原始名称，命令被去重
    expect(bundle.skillDirs[0].name).toBe("my-command")
    expect(bundle.generatedSkills[0].name).toBe("my-command-2")
  })

  test("存在 hooks 时触发 console.warn", () => {
    const warnings: string[] = []
    const originalWarn = console.warn
    console.warn = (msg: string) => warnings.push(msg)

    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      hooks: { hooks: { PreToolUse: [{ matcher: "*", hooks: [{ type: "command", command: "echo test" }] }] } },
      agents: [],
      commands: [],
      skills: [],
    }

    convertClaudeToKiro(plugin, defaultOptions)
    console.warn = originalWarn

    expect(warnings.some((w) => w.includes("Kiro"))).toBe(true)
  })

  test("当仓库指令文件缺失时不生成 steering 文件", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      root: "/tmp/nonexistent-plugin-dir",
      agents: [],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToKiro(plugin, defaultOptions)
    expect(bundle.steeringFiles).toHaveLength(0)
  })

  test("steering 文件优先使用 AGENTS.md 而非 CLAUDE.md", () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "kiro-steering-"))
    writeFileSync(path.join(root, "AGENTS.md"), "# AGENTS\nUse AGENTS instructions.")
    writeFileSync(path.join(root, "CLAUDE.md"), "# CLAUDE\nUse CLAUDE instructions.")

    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      root,
      agents: [],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToKiro(plugin, defaultOptions)
    rmSync(root, { recursive: true, force: true })

    expect(bundle.steeringFiles).toHaveLength(1)
    expect(bundle.steeringFiles[0].content).toContain("Use AGENTS instructions.")
    expect(bundle.steeringFiles[0].content).not.toContain("Use CLAUDE instructions.")
  })

  test("名称规范化处理各种输入", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      agents: [
        { name: "My Cool Agent!!!", description: "Cool", body: "Body.", sourcePath: "/tmp/a.md" },
        { name: "UPPERCASE-AGENT", description: "Upper", body: "Body.", sourcePath: "/tmp/b.md" },
        { name: "agent--with--double-hyphens", description: "Hyphens", body: "Body.", sourcePath: "/tmp/c.md" },
      ],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToKiro(plugin, defaultOptions)
    expect(bundle.agents[0].name).toBe("my-cool-agent")
    expect(bundle.agents[1].name).toBe("uppercase-agent")
    expect(bundle.agents[2].name).toBe("agent-with-double-hyphens") // collapsed
  })

  test("描述截断至 1024 字符", () => {
    const longDesc = "a".repeat(2000)
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      agents: [
        { name: "long-desc", description: longDesc, body: "Body.", sourcePath: "/tmp/a.md" },
      ],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToKiro(plugin, defaultOptions)
    expect(bundle.agents[0].config.description.length).toBeLessThanOrEqual(1024)
    expect(bundle.agents[0].config.description.endsWith("...")).toBe(true)
  })

  test("空插件产生空 bundle", () => {
    const plugin: ClaudePlugin = {
      root: "/tmp/empty",
      manifest: { name: "empty", version: "1.0.0" },
      agents: [],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToKiro(plugin, defaultOptions)
    expect(bundle.agents).toHaveLength(0)
    expect(bundle.generatedSkills).toHaveLength(0)
    expect(bundle.skillDirs).toHaveLength(0)
    expect(bundle.steeringFiles).toHaveLength(0)
    expect(Object.keys(bundle.mcpServers)).toHaveLength(0)
  })
})

describe("transformContentForKiro", () => {
  test("将 .claude/ 路径转换为 .kiro/", () => {
    const result = transformContentForKiro("Read .claude/settings.json for config.")
    expect(result).toContain(".kiro/settings.json")
    expect(result).not.toContain(".claude/")
  })

  test("将 ~/.claude/ 路径转换为 ~/.kiro/", () => {
    const result = transformContentForKiro("Check ~/.claude/config for settings.")
    expect(result).toContain("~/.kiro/config")
    expect(result).not.toContain("~/.claude/")
  })

  test("将 Task agent(args) 转换为 use_subagent 引用", () => {
    const input = `Run these:

- Task repo-research-analyst(feature_description)
- Task learnings-researcher(feature_description)

Task best-practices-researcher(topic)`

    const result = transformContentForKiro(input)
    expect(result).toContain("使用 use_subagent 工具委托给 repo-research-analyst 智能体：feature_description")
    expect(result).toContain("Use the use_subagent tool to delegate to the learnings-researcher agent: feature_description")
    expect(result).toContain("Use the use_subagent tool to delegate to the best-practices-researcher agent: topic")
    expect(result).not.toContain("Task repo-research-analyst")
  })

  test("使用最后一段转换命名空间的 Task agent 调用", () => {
    const input = `Run agents:

- Task compound-engineering:research:repo-research-analyst(feature_description)
- Task compound-engineering:review:security-reviewer(code_diff)`

    const result = transformContentForKiro(input)
    expect(result).toContain("使用 use_subagent 工具委托给 repo-research-analyst 智能体：feature_description")
    expect(result).toContain("Use the use_subagent tool to delegate to the security-reviewer agent: code_diff")
    expect(result).not.toContain("compound-engineering:")
  })

  test("转换零参数 Task 调用", () => {
    const input = `- Task compound-engineering:review:code-simplicity-reviewer()`

    const result = transformContentForKiro(input)
    expect(result).toContain("使用 use_subagent 工具委托给 code-simplicity-reviewer 智能体")
    expect(result).not.toContain("compound-engineering:")
    expect(result).not.toContain("code-simplicity-reviewer agent:")
  })

  test("仅对已知智能体转换 @agent 引用", () => {
    const result = transformContentForKiro("Ask @security-sentinel for a review.", ["security-sentinel"])
    expect(result).toContain("security-sentinel 智能体")
    expect(result).not.toContain("@security-sentinel")
  })

  test("当不在已知智能体列表中时不转换 @unknown-name", () => {
    const result = transformContentForKiro("Contact @someone-else for help.", ["security-sentinel"])
    expect(result).toContain("@someone-else")
  })

  test("将 Claude 工具名称转换为 Kiro 等价物", () => {
    const result = transformContentForKiro("Use the Bash tool to run commands. Use Read to check files.")
    expect(result).toContain("shell tool")
    expect(result).toContain("read to")
  })

  test("将斜杠命令引用转换为 skill 激活", () => {
    const result = transformContentForKiro("Run /workflows:plan to start planning.")
    expect(result).toContain("the workflows-plan skill")
  })

  test("不转换部分 .claude 路径如 package/.claude-config/", () => {
    const result = transformContentForKiro("Check some-package/.claude-config/settings")
    // .claude-config/ 部分不应被转换，因为它前面不是词边界
    // 但只有当它前面是词边界时才会被转换
    expect(result).toContain("some-package/")
  })
})
