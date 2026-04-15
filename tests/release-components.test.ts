import { describe, expect, test } from "bun:test"
import {
  applyOverride,
  bumpVersion,
  detectComponentsFromFiles,
  inferBumpFromIntent,
  parseReleaseIntent,
  resolveComponentWarnings,
} from "../src/release/components"

describe("发布组件检测", () => {
  test("将仅插件的变更映射到匹配的插件组件", () => {
    const components = detectComponentsFromFiles([
      "plugins/compound-engineering/skills/ce-plan/SKILL.md",
    ])

    expect(components.get("compound-engineering")).toEqual([
      "plugins/compound-engineering/skills/ce-plan/SKILL.md",
    ])
    expect(components.get("cli")).toEqual([])
    expect(components.get("coding-tutor")).toEqual([])
    expect(components.get("marketplace")).toEqual([])
  })

  test("将 CLI 和插件变更独立映射", () => {
    const components = detectComponentsFromFiles([
      "src/commands/install.ts",
      "plugins/coding-tutor/.claude-plugin/plugin.json",
    ])

    expect(components.get("cli")).toEqual(["src/commands/install.ts"])
    expect(components.get("coding-tutor")).toEqual([
      "plugins/coding-tutor/.claude-plugin/plugin.json",
    ])
  })

  test("映射 Claude 市场元数据，但不提升插件组件版本", () => {
    const components = detectComponentsFromFiles([".claude-plugin/marketplace.json"])
    expect(components.get("marketplace")).toEqual([".claude-plugin/marketplace.json"])
    expect(components.get("cursor-marketplace")).toEqual([])
    expect(components.get("compound-engineering")).toEqual([])
    expect(components.get("coding-tutor")).toEqual([])
  })

  test("将 Cursor 市场元数据映射到 cursor-marketplace 组件", () => {
    const components = detectComponentsFromFiles([".cursor-plugin/marketplace.json"])
    expect(components.get("cursor-marketplace")).toEqual([".cursor-plugin/marketplace.json"])
    expect(components.get("marketplace")).toEqual([])
    expect(components.get("compound-engineering")).toEqual([])
    expect(components.get("coding-tutor")).toEqual([])
  })
})

describe("发布意图解析", () => {
  test("解析包含可选范围和破坏性标记的常规标题", () => {
    const parsed = parseReleaseIntent("feat(coding-tutor)!: add tutor reset flow")
    expect(parsed.type).toBe("feat")
    expect(parsed.scope).toBe("coding-tutor")
    expect(parsed.breaking).toBe(true)
    expect(parsed.description).toBe("add tutor reset flow")
  })

  test("支持不带范围的常规标题", () => {
    const parsed = parseReleaseIntent("fix: adjust ce:plan-beta wording")
    expect(parsed.type).toBe("fix")
    expect(parsed.scope).toBeNull()
    expect(parsed.breaking).toBe(false)
  })

  test("从解析后的意图推断版本提升级别", () => {
    expect(inferBumpFromIntent(parseReleaseIntent("feat: add release preview"))).toBe("minor")
    expect(inferBumpFromIntent(parseReleaseIntent("fix: correct preview output"))).toBe("patch")
    expect(inferBumpFromIntent(parseReleaseIntent("docs: update requirements"))).toBeNull()
    expect(inferBumpFromIntent(parseReleaseIntent("refactor!: break compatibility"))).toBe("major")
  })
})

describe("覆盖处理", () => {
  test("当覆盖值为 auto 时保留推断的提升级别", () => {
    expect(applyOverride("patch", "auto")).toBe("patch")
  })

  test("当覆盖值显式指定时提升推断的级别", () => {
    expect(applyOverride("patch", "minor")).toBe("minor")
    expect(applyOverride(null, "major")).toBe("major")
  })

  test("递增语义化版本号", () => {
    expect(bumpVersion("2.42.0", "patch")).toBe("2.42.1")
    expect(bumpVersion("2.42.0", "minor")).toBe("2.43.0")
    expect(bumpVersion("2.42.0", "major")).toBe("3.0.0")
  })
})

describe("范围不匹配警告", () => {
  test("未提供范围时不做要求", () => {
    const warnings = resolveComponentWarnings(
      parseReleaseIntent("fix: update ce plan copy"),
      ["compound-engineering"],
    )
    expect(warnings).toEqual([])
  })

  test("当显式范围与检测到的文件矛盾时发出警告", () => {
    const warnings = resolveComponentWarnings(
      parseReleaseIntent("fix(cli): update coding tutor text"),
      ["coding-tutor"],
    )
    expect(warnings[0]).toContain('可选范围 "cli" 不匹配')
  })
})
