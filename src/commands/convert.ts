import { defineCommand } from "citty"
import os from "os"
import path from "path"
import { loadClaudePlugin } from "../parsers/claude"
import { targets, validateScope } from "../targets"
import type { ClaudeToOpenCodeOptions, PermissionMode } from "../converters/claude-to-opencode"
import { ensureCodexAgentsFile } from "../utils/codex-agents"
import { expandHome, resolveTargetHome } from "../utils/resolve-home"
import { resolveTargetOutputRoot } from "../utils/resolve-output"
import { detectInstalledTools } from "../utils/detect-tools"

const permissionModes: PermissionMode[] = ["none", "broad", "from-commands"]

export default defineCommand({
  meta: {
    name: "convert",
    description: "将 Claude Code 插件转换为其他格式",
  },
  args: {
    source: {
      type: "positional",
      required: true,
      description: "Claude 插件目录的路径",
    },
    to: {
      type: "string",
      default: "opencode",
      description: "目标格式 (opencode | codex | droid | cursor | pi | copilot | gemini | kiro | windsurf | openclaw | qwen | all)",
    },
    output: {
      type: "string",
      alias: "o",
      description: "输出目录（项目根目录）",
    },
    codexHome: {
      type: "string",
      alias: "codex-home",
      description: "将 Codex 输出写入此 .codex 根目录（例如：~/.codex）",
    },
    piHome: {
      type: "string",
      alias: "pi-home",
      description: "将 Pi 输出写入此 Pi 根目录（例如：~/.pi/agent 或 ./.pi）",
    },
    openclawHome: {
      type: "string",
      alias: "openclaw-home",
      description: "将 OpenClaw 输出写入此扩展根目录（例如：~/.openclaw/extensions）",
    },
    qwenHome: {
      type: "string",
      alias: "qwen-home",
      description: "将 Qwen 输出写入此 Qwen 扩展根目录（例如：~/.qwen/extensions）",
    },
    scope: {
      type: "string",
      description: "作用域级别：global | workspace（默认值因目标而异）",
    },
    also: {
      type: "string",
      description: "额外生成的目标，以逗号分隔（例如：codex）",
    },
    permissions: {
      type: "string",
      default: "broad",
      description: "权限映射：none | broad | from-commands",
    },
    agentMode: {
      type: "string",
      default: "subagent",
      description: "默认智能体模式：primary | subagent",
    },
    inferTemperature: {
      type: "boolean",
      default: true,
      description: "根据名称/描述推断智能体 temperature",
    },
  },
  async run({ args }) {
    const targetName = String(args.to)

    const permissions = String(args.permissions)
    if (!permissionModes.includes(permissions as PermissionMode)) {
      throw new Error(`未知的权限模式：${permissions}`)
    }

    const plugin = await loadClaudePlugin(String(args.source))
    const outputRoot = resolveOutputRoot(args.output)
    const hasExplicitOutput = Boolean(args.output && String(args.output).trim())
    const codexHome = resolveTargetHome(args.codexHome, path.join(os.homedir(), ".codex"))
    const piHome = resolveTargetHome(args.piHome, path.join(os.homedir(), ".pi", "agent"))
    const openclawHome = resolveTargetHome(args.openclawHome, path.join(os.homedir(), ".openclaw", "extensions"))
    const qwenHome = resolveTargetHome(args.qwenHome, path.join(os.homedir(), ".qwen", "extensions"))

    const options: ClaudeToOpenCodeOptions = {
      agentMode: String(args.agentMode) === "primary" ? "primary" : "subagent",
      inferTemperature: Boolean(args.inferTemperature),
      permissions: permissions as PermissionMode,
    }

    if (targetName === "all") {
      const detected = await detectInstalledTools()
      const activeTargets = detected.filter((t) => t.detected)

      if (activeTargets.length === 0) {
        console.log("未检测到 AI 编程工具。请先安装至少一个工具。")
        return
      }

      console.log(`检测到 ${activeTargets.length} 个工具：`)
      for (const tool of detected) {
        console.log(`  ${tool.detected ? "✓" : "✗"} ${tool.name} — ${tool.reason}`)
      }

      for (const tool of activeTargets) {
        const handler = targets[tool.name]
        if (!handler || !handler.implemented) {
          console.warn(`跳过 ${tool.name}：尚未实现。`)
          continue
        }
        const bundle = handler.convert(plugin, options)
        if (!bundle) {
          console.warn(`跳过 ${tool.name}：未返回输出。`)
          continue
        }
        const root = resolveTargetOutputRoot({
          targetName: tool.name,
          outputRoot,
          codexHome,
          piHome,
          openclawHome,
          qwenHome,
          pluginName: plugin.manifest.name,
          hasExplicitOutput,
        })
        await handler.write(root, bundle)
        console.log(`已将 ${plugin.manifest.name} 转换为 ${tool.name}，输出至 ${root}`)
      }

      if (activeTargets.some((t) => t.name === "codex")) {
        await ensureCodexAgentsFile(codexHome)
      }
      return
    }

    const target = targets[targetName]
    if (!target) {
      throw new Error(`未知的目标：${targetName}`)
    }

    if (!target.implemented) {
      throw new Error(`目标 ${targetName} 已注册但尚未实现。`)
    }

    const resolvedScope = validateScope(targetName, target, args.scope ? String(args.scope) : undefined)

    const primaryOutputRoot = resolveTargetOutputRoot({
      targetName,
      outputRoot,
      codexHome,
      piHome,
      openclawHome,
      qwenHome,
      pluginName: plugin.manifest.name,
      hasExplicitOutput,
      scope: resolvedScope,
    })
    const bundle = target.convert(plugin, options)
    if (!bundle) {
      throw new Error(`目标 ${targetName} 未返回 bundle。`)
    }

    await target.write(primaryOutputRoot, bundle, resolvedScope)
    console.log(`已将 ${plugin.manifest.name} 转换为 ${targetName}，输出至 ${primaryOutputRoot}`)

    const extraTargets = parseExtraTargets(args.also)
    const allTargets = [targetName, ...extraTargets]
    for (const extra of extraTargets) {
      const handler = targets[extra]
      if (!handler) {
        console.warn(`跳过未知的目标：${extra}`)
        continue
      }
      if (!handler.implemented) {
        console.warn(`跳过 ${extra}：尚未实现。`)
        continue
      }
      const extraBundle = handler.convert(plugin, options)
      if (!extraBundle) {
        console.warn(`跳过 ${extra}：未返回输出。`)
        continue
      }
      const extraRoot = resolveTargetOutputRoot({
        targetName: extra,
        outputRoot: path.join(outputRoot, extra),
        codexHome,
        piHome,
        openclawHome,
        qwenHome,
        pluginName: plugin.manifest.name,
        hasExplicitOutput,
        scope: handler.defaultScope,
      })
      await handler.write(extraRoot, extraBundle, handler.defaultScope)
      console.log(`已将 ${plugin.manifest.name} 转换为 ${extra}，输出至 ${extraRoot}`)
    }

    if (allTargets.includes("codex")) {
      await ensureCodexAgentsFile(codexHome)
    }
  },
})

function parseExtraTargets(value: unknown): string[] {
  if (!value) return []
  return String(value)
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
}

function resolveOutputRoot(value: unknown): string {
  if (value && String(value).trim()) {
    const expanded = expandHome(String(value).trim())
    return path.resolve(expanded)
  }
  return process.cwd()
}
