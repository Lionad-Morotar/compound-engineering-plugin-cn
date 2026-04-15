import { describe, expect, test } from "bun:test"
import { promises as fs } from "fs"
import os from "os"
import path from "path"
import { writeQwenBundle } from "../src/targets/qwen"
import type { QwenBundle } from "../src/types/qwen"

function makeBundle(mcpServers?: Record<string, { command: string }>): QwenBundle {
  return {
    config: {
      name: "test-plugin",
      version: "1.0.0",
      commands: "commands",
      skills: "skills",
      agents: "agents",
      mcpServers,
    },
    agents: [],
    commandFiles: [],
    skillDirs: [],
  }
}

describe("writeQwenBundle", () => {
  test("重新安装时移除过期的插件 MCP 服务器", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "qwen-converge-"))

    await writeQwenBundle(tempRoot, makeBundle({ old: { command: "old-server" } }))
    await writeQwenBundle(tempRoot, makeBundle({ fresh: { command: "new-server" } }))

    const result = JSON.parse(await fs.readFile(path.join(tempRoot, "qwen-extension.json"), "utf8"))
    expect(result.mcpServers.fresh).toBeDefined()
    expect(result.mcpServers.old).toBeUndefined()
  })

  test("在重新安装期间保留用户添加的 MCP 服务器", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "qwen-user-mcp-"))

    // 用户将自己的 MCP 服务器与插件管理的放在一起（存在追踪键）
    await fs.writeFile(
      path.join(tempRoot, "qwen-extension.json"),
      JSON.stringify({
        name: "user-project",
        mcpServers: { "user-tool": { command: "my-tool" } },
        _compound_managed_mcp: [],
      }),
    )

    await writeQwenBundle(tempRoot, makeBundle({ plugin: { command: "plugin-server" } }))

    const result = JSON.parse(await fs.readFile(path.join(tempRoot, "qwen-extension.json"), "utf8"))
    expect(result.mcpServers["user-tool"]).toBeDefined()
    expect(result.mcpServers.plugin).toBeDefined()
  })

  test("保留现有配置中未知的顶层键", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "qwen-preserve-"))

    await fs.writeFile(
      path.join(tempRoot, "qwen-extension.json"),
      JSON.stringify({ name: "user-project", customField: "should-survive" }),
    )

    await writeQwenBundle(tempRoot, makeBundle({ plugin: { command: "p" } }))

    const result = JSON.parse(await fs.readFile(path.join(tempRoot, "qwen-extension.json"), "utf8"))
    expect(result.customField).toBe("should-survive")
    // 应写入追踪键，以便未来安装可以清理过期的插件键
    expect(result._compound_managed_keys).toBeInstanceOf(Array)
    expect(result._compound_managed_keys).not.toContain("customField")
  })

  test("从没有追踪键的遗留配置中清理过期服务器", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "qwen-legacy-"))

    // 模拟旧写入器输出：有 mcpServers 但没有 _compound_managed_mcp
    await fs.writeFile(
      path.join(tempRoot, "qwen-extension.json"),
      JSON.stringify({
        name: "old-project",
        mcpServers: { old: { command: "old-server" }, renamed: { command: "renamed-server" } },
      }),
    )

    await writeQwenBundle(tempRoot, makeBundle({ fresh: { command: "new-server" } }))

    const result = JSON.parse(await fs.readFile(path.join(tempRoot, "qwen-extension.json"), "utf8"))
    expect(result.mcpServers.fresh).toBeDefined()
    expect(result.mcpServers.old).toBeUndefined()
    expect(result.mcpServers.renamed).toBeUndefined()
    expect(result._compound_managed_mcp).toEqual(["fresh"])
  })

  test("当插件有零个 MCP 服务器时，不会清理未追踪的用户配置", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "qwen-untracked-"))

    // 预先存在的用户配置，没有追踪键（之前从未安装过该插件）
    await fs.writeFile(
      path.join(tempRoot, "qwen-extension.json"),
      JSON.stringify({
        name: "user-project",
        mcpServers: { "user-tool": { command: "my-tool" } },
      }),
    )

    // 插件安装时带有零个 MCP 服务器
    await writeQwenBundle(tempRoot, makeBundle())

    const result = JSON.parse(await fs.readFile(path.join(tempRoot, "qwen-extension.json"), "utf8"))
    expect(result.mcpServers["user-tool"]).toBeDefined()
    expect(result._compound_managed_mcp).toEqual([])
  })

  test("当 bundle 没有 MCP 服务器时清理所有插件 MCP 服务器", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "qwen-zero-"))

    await writeQwenBundle(tempRoot, makeBundle({ old: { command: "old-server" } }))
    await writeQwenBundle(tempRoot, makeBundle())

    const result = JSON.parse(await fs.readFile(path.join(tempRoot, "qwen-extension.json"), "utf8"))
    expect(result.mcpServers).toBeUndefined()
    expect(result._compound_managed_mcp).toEqual([])
  })

  test("在零 MCP -> 有 MCP 的往返过程中保留用户服务器", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "qwen-roundtrip-"))

    // 1. 安装带有插件 MCP
    await writeQwenBundle(tempRoot, makeBundle({ plugin: { command: "plugin-server" } }))

    // 2. 用户添加自己的服务器（存在追踪键）
    const configPath = path.join(tempRoot, "qwen-extension.json")
    const afterInstall = JSON.parse(await fs.readFile(configPath, "utf8"))
    afterInstall.mcpServers["user-tool"] = { command: "my-tool" }
    await fs.writeFile(configPath, JSON.stringify(afterInstall))

    // 3. 安装带有零个插件 MCP
    await writeQwenBundle(tempRoot, makeBundle())

    // 4. 再次安装带有插件 MCP
    await writeQwenBundle(tempRoot, makeBundle({ new_plugin: { command: "new-plugin" } }))

    const result = JSON.parse(await fs.readFile(configPath, "utf8"))
    expect(result.mcpServers["user-tool"]).toBeDefined()
    expect(result.mcpServers.new_plugin).toBeDefined()
    expect(result.mcpServers.plugin).toBeUndefined()
  })

  test("当传入配置移除它们时，清理过期的顶层插件键", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "qwen-stale-keys-"))

    // 第一次安装带有 settings
    const bundleWithSettings: QwenBundle = {
      config: {
        name: "test-plugin",
        version: "1.0.0",
        commands: "commands",
        skills: "skills",
        agents: "agents",
        settings: [{ name: "api-key", description: "API key", envVar: "API_KEY", sensitive: true }],
      },
      agents: [],
      commandFiles: [],
      skillDirs: [],
    }
    await writeQwenBundle(tempRoot, bundleWithSettings)

    // 用户添加自己的顶层键
    const configPath = path.join(tempRoot, "qwen-extension.json")
    const afterInstall = JSON.parse(await fs.readFile(configPath, "utf8"))
    afterInstall.userCustom = "should-survive"
    await fs.writeFile(configPath, JSON.stringify(afterInstall))

    // 第二次安装不带 settings
    await writeQwenBundle(tempRoot, makeBundle())

    const result = JSON.parse(await fs.readFile(configPath, "utf8"))
    expect(result.settings).toBeUndefined()
    expect(result.userCustom).toBe("should-survive")
    expect(result.name).toBe("test-plugin")
  })
})
