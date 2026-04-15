import { defineCommand } from "citty"
import path from "path"
import { loadClaudeHome } from "../parsers/claude-home"
import {
  getDefaultSyncRegistryContext,
  getSyncTarget,
  isSyncTargetName,
  syncTargetNames,
  type SyncTargetName,
} from "../sync/registry"
import { expandHome } from "../utils/resolve-home"
import { hasPotentialSecrets } from "../utils/secrets"
import { detectInstalledTools } from "../utils/detect-tools"

const validTargets = [...syncTargetNames, "all"] as const
type SyncTarget = SyncTargetName | "all"

function isValidTarget(value: string): value is SyncTarget {
  return value === "all" || isSyncTargetName(value)
}

export default defineCommand({
  meta: {
    name: "sync",
    description: "将 Claude Code 配置（~/.claude/）同步到支持的提供者配置和 skill",
  },
  args: {
    target: {
      type: "string",
      default: "all",
      description: `目标：${syncTargetNames.join(" | ")} | all（默认：all）`,
    },
    claudeHome: {
      type: "string",
      alias: "claude-home",
      description: "Claude home 的路径（默认：~/.claude）",
    },
  },
  async run({ args }) {
    if (!isValidTarget(args.target)) {
      throw new Error(`未知目标：${args.target}。请使用以下之一：${validTargets.join(", ")}`)
    }

    const { home, cwd } = getDefaultSyncRegistryContext()
    const claudeHome = expandHome(args.claudeHome ?? path.join(home, ".claude"))
    const config = await loadClaudeHome(claudeHome)

    // 警告 MCP 环境变量中可能包含的密钥
    if (hasPotentialSecrets(config.mcpServers)) {
      console.warn(
        "⚠️  警告：MCP 服务器包含可能含有密钥（API key、token）的环境变量。\n" +
        "   这些内容将被复制到目标配置中。在共享配置文件前请先检查。",
      )
    }

    if (args.target === "all") {
      const detected = await detectInstalledTools()
      const activeTargets = detected.filter((t) => t.detected).map((t) => t.name)

      if (activeTargets.length === 0) {
        console.log("未检测到 AI 编程工具。")
        return
      }

      console.log(`正在同步到 ${activeTargets.length} 个检测到的工具...`)
      for (const tool of detected) {
        console.log(`  ${tool.detected ? "✓" : "✗"} ${tool.name} — ${tool.reason}`)
      }

      for (const name of activeTargets) {
        const target = getSyncTarget(name as SyncTargetName)
        const outputRoot = target.resolveOutputRoot(home, cwd)
        await target.sync(config, outputRoot)
        console.log(`✓ 已同步到 ${name}：${outputRoot}`)
      }
      return
    }

    console.log(
      `正在同步 ${config.skills.length} 个 skills、${config.commands?.length ?? 0} 个 commands、${Object.keys(config.mcpServers).length} 个 MCP 服务器...`,
    )

    const target = getSyncTarget(args.target as SyncTargetName)
    const outputRoot = target.resolveOutputRoot(home, cwd)
    await target.sync(config, outputRoot)
    console.log(`✓ 已同步到 ${args.target}：${outputRoot}`)
  },
})
