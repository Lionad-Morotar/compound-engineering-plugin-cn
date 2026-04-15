import { describe, expect, test } from "bun:test"
import path from "path"
import { loadClaudePlugin } from "../src/parsers/claude"
import { sanitizePathName } from "../src/utils/files"

const pluginRoot = path.join(process.cwd(), "plugins", "compound-engineering")

describe("sanitizePathName", () => {
  test("将冒号替换为连字符", () => {
    expect(sanitizePathName("ce:brainstorm")).toBe("ce-brainstorm")
    expect(sanitizePathName("ce:plan")).toBe("ce-plan")
  })

  test("无冒号的名称直接通过", () => {
    expect(sanitizePathName("frontend-design")).toBe("frontend-design")
  })

  test("处理多个冒号", () => {
    expect(sanitizePathName("a:b:c")).toBe("a-b-c")
  })
})

describe("路径清理冲突检测", () => {
  test("清理后没有两个 skill 名称发生冲突", async () => {
    const plugin = await loadClaudePlugin(pluginRoot)
    const sanitized = plugin.skills.map((skill) => sanitizePathName(skill.name))
    const unique = new Set(sanitized)

    expect(unique.size).toBe(sanitized.length)
  })

  test("清理后没有两个智能体名称发生冲突", async () => {
    const plugin = await loadClaudePlugin(pluginRoot)
    const sanitized = plugin.agents.map((agent) => sanitizePathName(agent.name))
    const unique = new Set(sanitized)

    expect(unique.size).toBe(sanitized.length)
  })
})
