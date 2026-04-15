#!/usr/bin/env bun
import { buildReleasePreview } from "../../src/release/components"
import type { BumpOverride, ReleaseComponent } from "../../src/release/types"

function parseArgs(argv: string[]): {
  title: string
  files: string[]
  overrides: Partial<Record<ReleaseComponent, BumpOverride>>
  json: boolean
} {
  let title = ""
  const files: string[] = []
  const overrides: Partial<Record<ReleaseComponent, BumpOverride>> = {}
  let json = false

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === "--title") {
      title = argv[index + 1] ?? ""
      index += 1
      continue
    }
    if (arg === "--file") {
      const file = argv[index + 1]
      if (file) files.push(file)
      index += 1
      continue
    }
    if (arg === "--override") {
      const raw = argv[index + 1] ?? ""
      const [component, value] = raw.split("=")
      if (component && value) {
        overrides[component as ReleaseComponent] = value as BumpOverride
      }
      index += 1
      continue
    }
    if (arg === "--json") {
      json = true
    }
  }

  return { title, files, overrides, json }
}

function formatPreview(preview: Awaited<ReturnType<typeof buildReleasePreview>>): string {
  const lines: string[] = []
  lines.push(`发布意图: ${preview.intent.raw || "(缺少标题)"}`)
  if (preview.intent.type) {
    lines.push(
      `解析为: type=${preview.intent.type}${preview.intent.scope ? `, scope=${preview.intent.scope}` : ""}${preview.intent.breaking ? ", breaking=true" : ""}`,
    )
  }

  if (preview.warnings.length > 0) {
    lines.push("", "警告:")
    for (const warning of preview.warnings) {
      lines.push(`- ${warning}`)
    }
  }

  if (preview.components.length === 0) {
    lines.push("", "未检测到可发布的组件。")
    return lines.join("\n")
  }

  lines.push("", "组件:")
  for (const component of preview.components) {
    lines.push(`- ${component.component}`)
    lines.push(`  当前版本: ${component.currentVersion}`)
    lines.push(`  推断升级: ${component.inferredBump ?? "无"}`)
    lines.push(`  覆盖: ${component.override}`)
    lines.push(`  有效升级: ${component.effectiveBump ?? "无"}`)
    lines.push(`  下一个版本: ${component.nextVersion ?? "不变"}`)
    lines.push(`  文件: ${component.files.join(", ")}`)
  }

  return lines.join("\n")
}

const args = parseArgs(process.argv.slice(2))
const preview = await buildReleasePreview({
  title: args.title,
  files: args.files,
  overrides: args.overrides,
})

if (args.json) {
  console.log(JSON.stringify(preview, null, 2))
} else {
  console.log(formatPreview(preview))
}
