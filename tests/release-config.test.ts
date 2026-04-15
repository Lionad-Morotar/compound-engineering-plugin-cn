import { describe, expect, test } from "bun:test"
import { validateReleasePleaseConfig } from "../src/release/config"

describe("release-please 配置校验", () => {
  test("拒绝向上相对路径的变更日志", () => {
    const errors = validateReleasePleaseConfig({
      packages: {
        ".": {
          "changelog-path": "CHANGELOG.md",
        },
        "plugins/compound-engineering": {
          "changelog-path": "../../CHANGELOG.md",
        },
      },
    })

    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('包 "plugins/compound-engineering"')
    expect(errors[0]).toContain("../../CHANGELOG.md")
  })

  test("允许包本地变更日志路径和跳过变更日志", () => {
    const errors = validateReleasePleaseConfig({
      packages: {
        ".": {
          "changelog-path": "CHANGELOG.md",
        },
        "plugins/compound-engineering": {
          "skip-changelog": true,
        },
        ".claude-plugin": {
          "changelog-path": "CHANGELOG.md",
        },
      },
    })

    expect(errors).toEqual([])
  })
})
