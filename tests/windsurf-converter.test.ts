import { describe, expect, test } from "bun:test"
import { convertClaudeToWindsurf, transformContentForWindsurf, normalizeName } from "../src/converters/claude-to-windsurf"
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

describe("convertClaudeToWindsurf", () => {
  test("将智能体转换为 skill，并在 SKILL.md 中包含正确的名称和描述", () => {
    const bundle = convertClaudeToWindsurf(fixturePlugin, defaultOptions)

    const skill = bundle.agentSkills.find((s) => s.name === "security-reviewer")
    expect(skill).toBeDefined()
    expect(skill!.content).toContain("name: security-reviewer")
    expect(skill!.content).toContain("description: Security-focused agent")
    expect(skill!.content).toContain("Focus on vulnerabilities.")
  })

  test("智能体能力包含在 skill 内容中", () => {
    const bundle = convertClaudeToWindsurf(fixturePlugin, defaultOptions)
    const skill = bundle.agentSkills.find((s) => s.name === "security-reviewer")
    expect(skill!.content).toContain("## 能力")
    expect(skill!.content).toContain("- Threat modeling")
    expect(skill!.content).toContain("- OWASP")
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

    const bundle = convertClaudeToWindsurf(plugin, defaultOptions)
    expect(bundle.agentSkills[0].content).toContain("description: Converted from Claude agent my-agent")
  })

  test("智能体 model 字段被静默丢弃", () => {
    const bundle = convertClaudeToWindsurf(fixturePlugin, defaultOptions)
    const skill = bundle.agentSkills.find((s) => s.name === "security-reviewer")
    expect(skill!.content).not.toContain("model:")
  })

  test("正文为空的智能体获得默认正文文本", () => {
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

    const bundle = convertClaudeToWindsurf(plugin, defaultOptions)
    expect(bundle.agentSkills[0].content).toContain("从 Empty Agent 智能体转换而来的指令。")
  })

  test("将命令转换为带有描述的工作流", () => {
    const bundle = convertClaudeToWindsurf(fixturePlugin, defaultOptions)

    expect(bundle.commandWorkflows).toHaveLength(1)
    const workflow = bundle.commandWorkflows[0]
    expect(workflow.name).toBe("workflows-plan")
    expect(workflow.description).toBe("Planning command")
    expect(workflow.body).toContain("Plan the work.")
  })

  test("命令 argumentHint 在正文中保留为注释", () => {
    const bundle = convertClaudeToWindsurf(fixturePlugin, defaultOptions)
    const workflow = bundle.commandWorkflows[0]
    expect(workflow.body).toContain("> 参数: [FOCUS]")
  })

  test("没有描述的命令获得回退描述", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      commands: [
        {
          name: "my-command",
          body: "Do things.",
          sourcePath: "/tmp/plugin/commands/my-command.md",
        },
      ],
      agents: [],
      skills: [],
    }

    const bundle = convertClaudeToWindsurf(plugin, defaultOptions)
    expect(bundle.commandWorkflows[0].description).toBe("Converted from Claude command my-command")
  })

  test("带有 disableModelInvocation 的命令仍然被包含", () => {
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

    const bundle = convertClaudeToWindsurf(plugin, defaultOptions)
    expect(bundle.commandWorkflows).toHaveLength(1)
    expect(bundle.commandWorkflows[0].name).toBe("disabled-command")
  })

  test("命令 allowedTools 被静默丢弃", () => {
    const bundle = convertClaudeToWindsurf(fixturePlugin, defaultOptions)
    const workflow = bundle.commandWorkflows[0]
    expect(workflow.body).not.toContain("allowedTools")
  })

  test("skill 作为目录引用直接透传", () => {
    const bundle = convertClaudeToWindsurf(fixturePlugin, defaultOptions)

    expect(bundle.skillDirs).toHaveLength(1)
    expect(bundle.skillDirs[0].name).toBe("existing-skill")
    expect(bundle.skillDirs[0].sourceDir).toBe("/tmp/plugin/skills/existing-skill")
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

    const bundle = convertClaudeToWindsurf(plugin, defaultOptions)
    expect(bundle.agentSkills[0].name).toBe("my-cool-agent")
    expect(bundle.agentSkills[1].name).toBe("uppercase-agent")
    expect(bundle.agentSkills[2].name).toBe("agent-with-double-hyphens")
  })

  test("智能体 skill 内部去重", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      agents: [
        { name: "reviewer", description: "First", body: "Body.", sourcePath: "/tmp/a.md" },
        { name: "Reviewer", description: "Second", body: "Body.", sourcePath: "/tmp/b.md" },
      ],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToWindsurf(plugin, defaultOptions)
    expect(bundle.agentSkills[0].name).toBe("reviewer")
    expect(bundle.agentSkills[1].name).toBe("reviewer-2")
  })

  test("智能体 skill 名称与透传 skill 名称冲突时去重", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      agents: [
        { name: "existing-skill", description: "Agent with same name as skill", body: "Body.", sourcePath: "/tmp/a.md" },
      ],
      commands: [],
      skills: [
        {
          name: "existing-skill",
          description: "Pass-through skill",
          sourceDir: "/tmp/plugin/skills/existing-skill",
          skillPath: "/tmp/plugin/skills/existing-skill/SKILL.md",
        },
      ],
    }

    const bundle = convertClaudeToWindsurf(plugin, defaultOptions)
    expect(bundle.agentSkills[0].name).toBe("existing-skill-2")
  })

  test("智能体 skill 和命令具有相同规范化名称时不去重（属于不同集合）", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      agents: [
        { name: "review", description: "Agent", body: "Body.", sourcePath: "/tmp/a.md" },
      ],
      commands: [
        { name: "review", description: "Command", body: "Body.", sourcePath: "/tmp/b.md" },
      ],
      skills: [],
    }

    const bundle = convertClaudeToWindsurf(plugin, defaultOptions)
    expect(bundle.agentSkills[0].name).toBe("review")
    expect(bundle.commandWorkflows[0].name).toBe("review")
  })

  test("大型智能体 skill 不发出 12K 字符限制警告（skill 没有限制）", () => {
    const warnings: string[] = []
    const originalWarn = console.warn
    console.warn = (msg: string) => warnings.push(msg)

    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      agents: [
        {
          name: "large-agent",
          description: "Large agent",
          body: "x".repeat(12_000),
          sourcePath: "/tmp/a.md",
        },
      ],
      commands: [],
      skills: [],
    }

    convertClaudeToWindsurf(plugin, defaultOptions)
    console.warn = originalWarn

    expect(warnings.some((w) => w.includes("12000") || w.includes("limit"))).toBe(false)
  })

  test("存在 hooks 时发出 console.warn", () => {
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

    convertClaudeToWindsurf(plugin, defaultOptions)
    console.warn = originalWarn

    expect(warnings.some((w) => w.includes("Windsurf"))).toBe(true)
  })

  test("空插件产生空 bundle 且 mcpConfig 为 null", () => {
    const plugin: ClaudePlugin = {
      root: "/tmp/empty",
      manifest: { name: "empty", version: "1.0.0" },
      agents: [],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToWindsurf(plugin, defaultOptions)
    expect(bundle.agentSkills).toHaveLength(0)
    expect(bundle.commandWorkflows).toHaveLength(0)
    expect(bundle.skillDirs).toHaveLength(0)
    expect(bundle.mcpConfig).toBeNull()
  })

  // MCP 配置测试

  test("stdio 服务器生成正确的 mcpConfig JSON 结构", () => {
    const bundle = convertClaudeToWindsurf(fixturePlugin, defaultOptions)
    expect(bundle.mcpConfig).not.toBeNull()
    expect(bundle.mcpConfig!.mcpServers.local).toEqual({
      command: "echo",
      args: ["hello"],
    })
  })

  test("stdio 服务器的环境变量包含实际值（未脱敏）", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      mcpServers: {
        myserver: {
          command: "serve",
          env: {
            API_KEY: "secret123",
            PORT: "3000",
          },
        },
      },
      agents: [],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToWindsurf(plugin, defaultOptions)
    expect(bundle.mcpConfig!.mcpServers.myserver.env).toEqual({
      API_KEY: "secret123",
      PORT: "3000",
    })
  })

  test("HTTP/SSE 服务器生成带 serverUrl 的正确 mcpConfig", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      mcpServers: {
        remote: { url: "https://example.com/mcp", headers: { Authorization: "Bearer abc" } },
      },
      agents: [],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToWindsurf(plugin, defaultOptions)
    expect(bundle.mcpConfig!.mcpServers.remote).toEqual({
      serverUrl: "https://example.com/mcp",
      headers: { Authorization: "Bearer abc" },
    })
  })

  test("混合 stdio 和 HTTP 服务器都被包含", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      mcpServers: {
        local: { command: "echo", args: ["hello"] },
        remote: { url: "https://example.com/mcp" },
      },
      agents: [],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToWindsurf(plugin, defaultOptions)
    expect(Object.keys(bundle.mcpConfig!.mcpServers)).toHaveLength(2)
    expect(bundle.mcpConfig!.mcpServers.local.command).toBe("echo")
    expect(bundle.mcpConfig!.mcpServers.remote.serverUrl).toBe("https://example.com/mcp")
  })

  test("hasPotentialSecrets 对敏感环境键发出 console.warn", () => {
    const warnings: string[] = []
    const originalWarn = console.warn
    console.warn = (...msgs: unknown[]) => warnings.push(msgs.map(String).join(" "))

    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      mcpServers: {
        myserver: {
          command: "serve",
          env: { API_KEY: "secret123", PORT: "3000" },
        },
      },
      agents: [],
      commands: [],
      skills: [],
    }

    convertClaudeToWindsurf(plugin, defaultOptions)
    console.warn = originalWarn

    expect(warnings.some((w) => w.includes("secrets") && w.includes("myserver"))).toBe(true)
  })

  test("环境变量安全时不发出 secrets 警告", () => {
    const warnings: string[] = []
    const originalWarn = console.warn
    console.warn = (...msgs: unknown[]) => warnings.push(msgs.map(String).join(" "))

    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      mcpServers: {
        myserver: {
          command: "serve",
          env: { PORT: "3000", HOST: "localhost" },
        },
      },
      agents: [],
      commands: [],
      skills: [],
    }

    convertClaudeToWindsurf(plugin, defaultOptions)
    console.warn = originalWarn

    expect(warnings.some((w) => w.includes("secrets"))).toBe(false)
  })

  test("没有 MCP 服务器时 mcpConfig 为 null", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      mcpServers: undefined,
      agents: [],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToWindsurf(plugin, defaultOptions)
    expect(bundle.mcpConfig).toBeNull()
  })

  test("既没有 command 也没有 URL 的服务器被跳过并发出警告", () => {
    const warnings: string[] = []
    const originalWarn = console.warn
    console.warn = (...msgs: unknown[]) => warnings.push(msgs.map(String).join(" "))

    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      mcpServers: {
        broken: {} as { command: string },
      },
      agents: [],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToWindsurf(plugin, defaultOptions)
    console.warn = originalWarn

    expect(bundle.mcpConfig).toBeNull()
    expect(warnings.some((w) => w.includes("broken") && w.includes("no command or URL"))).toBe(true)
  })

  test("没有 args 的服务器命令省略 args 字段", () => {
    const plugin: ClaudePlugin = {
      ...fixturePlugin,
      mcpServers: {
        simple: { command: "myserver" },
      },
      agents: [],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToWindsurf(plugin, defaultOptions)
    expect(bundle.mcpConfig!.mcpServers.simple).toEqual({ command: "myserver" })
    expect(bundle.mcpConfig!.mcpServers.simple.args).toBeUndefined()
  })
})

describe("transformContentForWindsurf", () => {
  test("将 .claude/ 路径转换为 .windsurf/", () => {
    const result = transformContentForWindsurf("Read .claude/settings.json for config.")
    expect(result).toContain(".windsurf/settings.json")
    expect(result).not.toContain(".claude/")
  })

  test("将 ~/.claude/ 路径转换为 ~/.codeium/windsurf/", () => {
    const result = transformContentForWindsurf("Check ~/.claude/config for settings.")
    expect(result).toContain("~/.codeium/windsurf/config")
    expect(result).not.toContain("~/.claude/")
  })

  test("将 Task agent(args) 转换为 skill 引用", () => {
    const input = `Run these:

- Task repo-research-analyst(feature_description)
- Task learnings-researcher(feature_description)

Task best-practices-researcher(topic)`

    const result = transformContentForWindsurf(input)
    expect(result).toContain("Use the @repo-research-analyst skill: feature_description")
    expect(result).toContain("Use the @learnings-researcher skill: feature_description")
    expect(result).toContain("Use the @best-practices-researcher skill: topic")
    expect(result).not.toContain("Task repo-research-analyst")
  })

  test("使用最后一段转换带命名空间的 Task 智能体调用", () => {
    const input = `Run agents:

- Task compound-engineering:research:repo-research-analyst(feature_description)
- Task compound-engineering:review:security-reviewer(code_diff)`

    const result = transformContentForWindsurf(input)
    expect(result).toContain("Use the @repo-research-analyst skill: feature_description")
    expect(result).toContain("Use the @security-reviewer skill: code_diff")
    expect(result).not.toContain("compound-engineering:")
  })

  test("转换无参数 Task 调用", () => {
    const input = `- Task compound-engineering:review:code-simplicity-reviewer()`

    const result = transformContentForWindsurf(input)
    expect(result).toContain("Use the @code-simplicity-reviewer skill")
    expect(result).not.toContain("compound-engineering:")
    expect(result).not.toContain("code-simplicity-reviewer skill:")
  })

  test("对已知智能体保留 @agent 引用不变（Windsurf skill 调用语法）", () => {
    const result = transformContentForWindsurf("Ask @security-sentinel for a review.", ["security-sentinel"])
    expect(result).toContain("@security-sentinel")
    expect(result).not.toContain("/agents/")
  })

  test("不在已知智能体列表中的 @unknown-name 不转换", () => {
    const result = transformContentForWindsurf("Contact @someone-else for help.", ["security-sentinel"])
    expect(result).toContain("@someone-else")
  })

  test("将斜杠命令引用转换为 /{workflow-name}（按规范）", () => {
    const result = transformContentForWindsurf("Run /workflows:plan to start planning.")
    expect(result).toContain("/workflows-plan")
    expect(result).not.toContain("/commands/")
  })

  test("不转换单词中间的部分 .claude 路径", () => {
    const result = transformContentForWindsurf("Check some-package/.claude-config/settings")
    expect(result).toContain("some-package/")
  })

  test("@agent-name 匹配区分大小写", () => {
    const result = transformContentForWindsurf("Delegate to @My-Agent for help.", ["my-agent"])
    // @My-Agent 不会匹配 my-agent，因为正则对已知名称是区分大小写的
    expect(result).toContain("@My-Agent")
  })

  test("处理同一转换的多次出现", () => {
    const result = transformContentForWindsurf(
      "Use .claude/foo and .claude/bar for config.",
    )
    expect(result).toContain(".windsurf/foo")
    expect(result).toContain(".windsurf/bar")
    expect(result).not.toContain(".claude/")
  })
})

describe("normalizeName", () => {
  test("小写并用连字符替换空格", () => {
    expect(normalizeName("Security Reviewer")).toBe("security-reviewer")
  })

  test("将冒号替换为连字符", () => {
    expect(normalizeName("workflows:plan")).toBe("workflows-plan")
  })

  test("折叠连续连字符", () => {
    expect(normalizeName("agent--with--double-hyphens")).toBe("agent-with-double-hyphens")
  })

  test("去除首尾连字符", () => {
    expect(normalizeName("-leading-and-trailing-")).toBe("leading-and-trailing")
  })

  test("空字符串返回 item", () => {
    expect(normalizeName("")).toBe("item")
  })

  test("非字母开头返回 item", () => {
    expect(normalizeName("123-agent")).toBe("item")
  })
})

describe("convertClaudeToWindsurf dedupe", () => {
  test("智能体 skill 与已清理的透传 skill 名称去重", () => {
    const { convertClaudeToWindsurf } = require("../src/converters/claude-to-windsurf")
    const plugin: import("../src/types/claude").ClaudePlugin = {
      root: "/tmp/plugin",
      manifest: { name: "fixture", version: "1.0.0" },
      agents: [
        {
          name: "ce:plan",
          description: "Planning agent",
          body: "Plan things.",
          sourcePath: "/tmp/plugin/agents/ce-plan.md",
        },
      ],
      commands: [],
      skills: [
        {
          name: "ce:plan",
          description: "Planning skill",
          sourceDir: "/tmp/plugin/skills/ce-plan",
          skillPath: "/tmp/plugin/skills/ce-plan/SKILL.md",
        },
      ],
      hooks: undefined,
      mcpServers: undefined,
    }

    const bundle = convertClaudeToWindsurf(plugin, {
      agentMode: "subagent" as const,
      inferTemperature: false,
      permissions: "none" as const,
    })

    // 智能体 skill 应该获得去重后的名称，因为 "ce:plan" 规范化为 "ce-plan"，
    // 与磁盘上的透传 skill 发生冲突
    expect(bundle.agentSkills[0].name).not.toBe("ce-plan")
  })
})
