import { describe, expect, test } from "bun:test"
import path from "path"
import { loadClaudePlugin } from "../src/parsers/claude"
import { convertClaudeToOpenCode, transformSkillContentForOpenCode } from "../src/converters/claude-to-opencode"
import { parseFrontmatter } from "../src/utils/frontmatter"
import type { ClaudePlugin } from "../src/types/claude"

const fixtureRoot = path.join(import.meta.dir, "fixtures", "sample-plugin")

describe("convertClaudeToOpenCode", () => {
  test("from-command 模式：将 allowedTools 映射为全局权限块", async () => {
    const plugin = await loadClaudePlugin(fixtureRoot)
    const bundle = convertClaudeToOpenCode(plugin, {
      agentMode: "subagent",
      inferTemperature: false,
      permissions: "from-commands",
    })

    expect(bundle.config.command).toBeUndefined()
    expect(bundle.commandFiles.find((f) => f.name === "workflows:review")).toBeDefined()
    expect(bundle.commandFiles.find((f) => f.name === "plan_review")).toBeDefined()

    const permission = bundle.config.permission as Record<string, string | Record<string, string>>
    expect(Object.keys(permission).sort()).toEqual([
      "bash",
      "edit",
      "glob",
      "grep",
      "list",
      "patch",
      "question",
      "read",
      "skill",
      "task",
      "todoread",
      "todowrite",
      "webfetch",
      "write",
    ])
    expect(permission.edit).toBe("allow")
    expect(permission.write).toBe("allow")
    const bashPermission = permission.bash as Record<string, string>
    expect(bashPermission["ls *"]).toBe("allow")
    expect(bashPermission["git *"]).toBe("allow")
    expect(permission.webfetch).toBe("allow")

    const readPermission = permission.read as Record<string, string>
    expect(readPermission["*"]).toBe("deny")
    expect(readPermission[".env"]).toBe("allow")

    expect(permission.question).toBe("allow")
    expect(permission.todowrite).toBe("allow")
    expect(permission.todoread).toBe("allow")

    const agentFile = bundle.agents.find((agent) => agent.name === "repo-research-analyst")
    expect(agentFile).toBeDefined()
    const parsed = parseFrontmatter(agentFile!.content)
    expect(parsed.data.mode).toBe("subagent")
  })

  test("规范化模型并推断 temperature", async () => {
    const plugin = await loadClaudePlugin(fixtureRoot)
    const bundle = convertClaudeToOpenCode(plugin, {
      agentMode: "primary",
      inferTemperature: true,
      permissions: "none",
    })

    const securityAgent = bundle.agents.find((agent) => agent.name === "security-sentinel")
    expect(securityAgent).toBeDefined()
    const parsed = parseFrontmatter(securityAgent!.content)
    expect(parsed.data.model).toBe("anthropic/claude-sonnet-4-20250514")
    expect(parsed.data.temperature).toBe(0.1)

    const modelCommand = bundle.commandFiles.find((f) => f.name === "workflows:work")
    expect(modelCommand).toBeDefined()
    const commandParsed = parseFrontmatter(modelCommand!.content)
    expect(commandParsed.data.model).toBe("openai/gpt-4o")
  })

  test("为 primary 智能体解析裸 Claude 模型别名", () => {
    const plugin: ClaudePlugin = {
      root: "/tmp/plugin",
      manifest: { name: "fixture", version: "1.0.0" },
      agents: [
        {
          name: "cheap-agent",
          description: "使用裸别名的智能体",
          body: "测试智能体。",
          sourcePath: "/tmp/plugin/agents/cheap-agent.md",
          model: "haiku",
        },
      ],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToOpenCode(plugin, {
      agentMode: "primary",
      inferTemperature: false,
      permissions: "none",
    })

    const agent = bundle.agents.find((a) => a.name === "cheap-agent")
    expect(agent).toBeDefined()
    const parsed = parseFrontmatter(agent!.content)
    expect(parsed.data.model).toBe("anthropic/claude-haiku-4-5")
  })

  test("为 subagent 省略模型以允许提供者继承 (#477)", () => {
    const plugin: ClaudePlugin = {
      root: "/tmp/plugin",
      manifest: { name: "fixture", version: "1.0.0" },
      agents: [
        {
          name: "cheap-agent",
          description: "使用裸别名的智能体",
          body: "测试智能体。",
          sourcePath: "/tmp/plugin/agents/cheap-agent.md",
          model: "haiku",
        },
      ],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToOpenCode(plugin, {
      agentMode: "subagent",
      inferTemperature: false,
      permissions: "none",
    })

    const agent = bundle.agents.find((a) => a.name === "cheap-agent")
    expect(agent).toBeDefined()
    const parsed = parseFrontmatter(agent!.content)
    expect(parsed.data.model).toBeUndefined()
  })

  test("无论模式如何，当智能体没有 model 字段时均省略模型", () => {
    const plugin: ClaudePlugin = {
      root: "/tmp/plugin",
      manifest: { name: "fixture", version: "1.0.0" },
      agents: [
        {
          name: "no-model-agent",
          description: "没有模型的智能体",
          body: "测试智能体。",
          sourcePath: "/tmp/plugin/agents/no-model-agent.md",
        },
      ],
      commands: [],
      skills: [],
    }

    for (const mode of ["primary", "subagent"] as const) {
      const bundle = convertClaudeToOpenCode(plugin, {
        agentMode: mode,
        inferTemperature: false,
        permissions: "none",
      })
      const agent = bundle.agents.find((a) => a.name === "no-model-agent")
      const parsed = parseFrontmatter(agent!.content)
      expect(parsed.data.model).toBeUndefined()
    }
  })

  test("即使在 primary 模式下也省略 model: inherit", () => {
    const plugin: ClaudePlugin = {
      root: "/tmp/plugin",
      manifest: { name: "fixture", version: "1.0.0" },
      agents: [
        {
          name: "inherit-agent",
          description: "使用 inherit 模型的智能体",
          body: "测试智能体。",
          sourcePath: "/tmp/plugin/agents/inherit-agent.md",
          model: "inherit",
        },
      ],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToOpenCode(plugin, {
      agentMode: "primary",
      inferTemperature: false,
      permissions: "none",
    })

    const agent = bundle.agents.find((a) => a.name === "inherit-agent")
    const parsed = parseFrontmatter(agent!.content)
    expect(parsed.data.model).toBeUndefined()
  })

  test("将 hooks 转换为插件文件", async () => {
    const plugin = await loadClaudePlugin(fixtureRoot)
    const bundle = convertClaudeToOpenCode(plugin, {
      agentMode: "subagent",
      inferTemperature: false,
      permissions: "none",
    })

    const hookFile = bundle.plugins.find((file) => file.name === "converted-hooks.ts")
    expect(hookFile).toBeDefined()
    expect(hookFile!.content).toContain("\"tool.execute.before\"")
    expect(hookFile!.content).toContain("\"tool.execute.after\"")
    expect(hookFile!.content).toContain("\"session.created\"")
    expect(hookFile!.content).toContain("\"session.deleted\"")
    expect(hookFile!.content).toContain("\"session.idle\"")
    expect(hookFile!.content).toContain("\"experimental.session.compacting\"")
    expect(hookFile!.content).toContain("\"permission.requested\"")
    expect(hookFile!.content).toContain("\"permission.replied\"")
    expect(hookFile!.content).toContain("\"message.created\"")
    expect(hookFile!.content).toContain("\"message.updated\"")
    expect(hookFile!.content).toContain("echo before")
    expect(hookFile!.content).toContain("echo before two")
    expect(hookFile!.content).toContain("// 超时时间: 30s")
    expect(hookFile!.content).toContain("// Prompt hook for Write|Edit")
    expect(hookFile!.content).toContain("// Agent hook for Write|Edit: security-sentinel")

    // PreToolUse (tool.execute.before) 处理器被包裹在 try-catch 中，
    // 以防止 hook 失败导致并行工具调用批次崩溃 (#85)
    const beforeIdx = hookFile!.content.indexOf('"tool.execute.before"')
    const afterIdx = hookFile!.content.indexOf('"tool.execute.after"')
    const beforeBlock = hookFile!.content.slice(beforeIdx, afterIdx)
    expect(beforeBlock).toContain("try {")
    expect(beforeBlock).toContain("} catch (err) {")

    // PostToolUse (tool.execute.after) 处理器不包裹 try-catch
    const afterBlock = hookFile!.content.slice(afterIdx, hookFile!.content.indexOf('"session.created"'))
    expect(afterBlock).not.toContain("try {")
  })

  test("转换 MCP 服务器", async () => {
    const plugin = await loadClaudePlugin(fixtureRoot)
    const bundle = convertClaudeToOpenCode(plugin, {
      agentMode: "subagent",
      inferTemperature: false,
      permissions: "none",
    })

    const mcp = bundle.config.mcp ?? {}
    expect(mcp["local-tooling"]).toEqual({
      type: "local",
      command: ["echo", "fixture"],
      environment: undefined,
      enabled: true,
    })
    expect(mcp.context7).toEqual({
      type: "remote",
      url: "https://mcp.context7.com/mcp",
      headers: undefined,
      enabled: true,
    })
  })

  test("权限模式设置预期的键", async () => {
    const plugin = await loadClaudePlugin(fixtureRoot)
    const noneBundle = convertClaudeToOpenCode(plugin, {
      agentMode: "subagent",
      inferTemperature: false,
      permissions: "none",
    })
    expect(noneBundle.config.permission).toBeUndefined()

    const broadBundle = convertClaudeToOpenCode(plugin, {
      agentMode: "subagent",
      inferTemperature: false,
      permissions: "broad",
    })
    expect(broadBundle.config.permission).toEqual({
      read: "allow",
      write: "allow",
      edit: "allow",
      bash: "allow",
      grep: "allow",
      glob: "allow",
      list: "allow",
      webfetch: "allow",
      skill: "allow",
      patch: "allow",
      task: "allow",
      question: "allow",
      todowrite: "allow",
      todoread: "allow",
    })
  })

  test("支持 primary 智能体模式", async () => {
    const plugin = await loadClaudePlugin(fixtureRoot)
    const bundle = convertClaudeToOpenCode(plugin, {
      agentMode: "primary",
      inferTemperature: false,
      permissions: "none",
    })

    const agentFile = bundle.agents.find((agent) => agent.name === "repo-research-analyst")
    const parsed = parseFrontmatter(agentFile!.content)
    expect(parsed.data.mode).toBe("primary")
  })

  test("将带有 disable-model-invocation 的命令从 commandFiles 中排除", async () => {
    const plugin = await loadClaudePlugin(fixtureRoot)
    const bundle = convertClaudeToOpenCode(plugin, {
      agentMode: "subagent",
      inferTemperature: false,
      permissions: "none",
    })

    // deploy-docs 设置了 disable-model-invocation: true，应被排除
    expect(bundle.commandFiles.find((f) => f.name === "deploy-docs")).toBeUndefined()

    // 普通命令应仍然保留
    expect(bundle.commandFiles.find((f) => f.name === "workflows:review")).toBeDefined()
  })

  test("在命令正文中将 .claude/ 路径重写为 .opencode/", () => {
    const plugin: ClaudePlugin = {
      root: "/tmp/plugin",
      manifest: { name: "fixture", version: "1.0.0" },
      agents: [],
      commands: [
        {
          name: "review",
          description: "Review command",
          body: `Read \`compound-engineering.local.md\` in the project root.

If no settings file exists, auto-detect project type.

Run \`/compound-engineering-setup\` to create a settings file.`,
          sourcePath: "/tmp/plugin/commands/review.md",
        },
      ],
      skills: [],
    }

    const bundle = convertClaudeToOpenCode(plugin, {
      agentMode: "subagent",
      inferTemperature: false,
      permissions: "none",
    })

    const commandFile = bundle.commandFiles.find((f) => f.name === "review")
    expect(commandFile).toBeDefined()

    // 项目根目录中与工具无关的路径 —— 无需重写
    expect(commandFile!.content).toContain("compound-engineering.local.md")
  })

  test("在智能体正文中重写 .claude/ 路径", () => {
    const plugin: ClaudePlugin = {
      root: "/tmp/plugin",
      manifest: { name: "fixture", version: "1.0.0" },
      agents: [
        {
          name: "test-agent",
          description: "测试智能体",
          body: "Read `compound-engineering.local.md` for config.",
          sourcePath: "/tmp/plugin/agents/test-agent.md",
        },
      ],
      commands: [],
      skills: [],
    }

    const bundle = convertClaudeToOpenCode(plugin, {
      agentMode: "subagent",
      inferTemperature: false,
      permissions: "none",
    })

    const agentFile = bundle.agents.find((a) => a.name === "test-agent")
    expect(agentFile).toBeDefined()
    // 项目根目录中与工具无关的路径 —— 无需重写
    expect(agentFile!.content).toContain("compound-engineering.local.md")
  })

  test("命令 .md 文件在 frontmatter 中包含 description", () => {
    const plugin: ClaudePlugin = {
      root: "/tmp/plugin",
      manifest: { name: "fixture", version: "1.0.0" },
      agents: [],
      commands: [
        {
          name: "test-cmd",
          description: "测试描述",
          body: "Do the thing",
          sourcePath: "/tmp/plugin/commands/test-cmd.md",
        },
      ],
      skills: [],
    }

    const bundle = convertClaudeToOpenCode(plugin, {
      agentMode: "subagent",
      inferTemperature: false,
      permissions: "none",
    })

    const commandFile = bundle.commandFiles.find((f) => f.name === "test-cmd")
    expect(commandFile).toBeDefined()
    const parsed = parseFrontmatter(commandFile!.content)
    expect(parsed.data.description).toBe("测试描述")
    expect(parsed.body).toContain("Do the thing")
  })
})

describe("transformSkillContentForOpenCode", () => {
  test("将三段式完全限定智能体名称重写为扁平名称", () => {
    const input = "- `compound-engineering:document-review:coherence-reviewer`"
    expect(transformSkillContentForOpenCode(input)).toBe("- `coherence-reviewer`")
  })

  test("在一个块中重写多个完全限定智能体引用", () => {
    const input = [
      "- `compound-engineering:document-review:coherence-reviewer`",
      "- `compound-engineering:document-review:feasibility-reviewer`",
      "- `compound-engineering:review:security-sentinel`",
    ].join("\n")
    const result = transformSkillContentForOpenCode(input)
    expect(result).toContain("- `coherence-reviewer`")
    expect(result).toContain("- `feasibility-reviewer`")
    expect(result).toContain("- `security-sentinel`")
    expect(result).not.toContain("compound-engineering:")
  })

  test("保留两段式 skill 引用", () => {
    const input = 'load the `compound-engineering:document-review` skill'
    // 两段式引用是 skill 名称，不是智能体名称 —— 保持不变
    expect(transformSkillContentForOpenCode(input)).toBe(input)
  })

  test("将 .claude/ 路径重写为 .opencode/", () => {
    const input = "Read `.claude/config.json`"
    expect(transformSkillContentForOpenCode(input)).toBe("Read `.opencode/config.json`")
  })

  test("将 ~/.claude/ 路径重写为 ~/.config/opencode/", () => {
    const input = "Look in `~/.claude/plugins/`"
    expect(transformSkillContentForOpenCode(input)).toBe("Look in `~/.config/opencode/plugins/`")
  })

  test("在类 JSON 上下文中处理完全限定名称", () => {
    const input = '  subagent_type: "compound-engineering:review:security-sentinel",'
    expect(transformSkillContentForOpenCode(input)).toBe(
      '  subagent_type: "security-sentinel",'
    )
  })

  test("不匹配 URL 或非智能体的冒号模式", () => {
    const cases = [
      "Visit https://example.com/path",
      "Use http://localhost:8080/api",
      "Set font-size: 12px; color: red;",
      "Time is 10:30:45 UTC",
      'key: "value"',
    ]
    for (const input of cases) {
      expect(transformSkillContentForOpenCode(input)).toBe(input)
    }
  })

  test("重写来自任意插件命名空间的完全限定名称", () => {
    const input = "- `other-plugin:category:my-agent`"
    expect(transformSkillContentForOpenCode(input)).toBe("- `my-agent`")
  })

  test("保留裸智能体名称（无命名空间）", () => {
    const input = "Use `coherence-reviewer` for review."
    expect(transformSkillContentForOpenCode(input)).toBe(input)
  })

  test("保留两段式 plugin:agent 名称（无类别）", () => {
    const input = "Spawn `compound-engineering:coherence-reviewer` as subagent."
    // 两段式名称可能是 skill 引用或扁平智能体引用 —— 不重写
    expect(transformSkillContentForOpenCode(input)).toBe(input)
  })

  test("不会部分重写四段式冒号模式", () => {
    const input = "`a:b:c:d`"
    // 如果没有前瞻断言，这会被错误地重写成 `c:d`
    expect(transformSkillContentForOpenCode(input)).toBe(input)
  })

  test("保留三段式斜杠命令", () => {
    const cases = [
      "Run `/team:ops:deploy` to deploy.",
      "Use /compound-engineering:review:check after changes.",
    ]
    for (const input of cases) {
      expect(transformSkillContentForOpenCode(input)).toBe(input)
    }
  })
})
