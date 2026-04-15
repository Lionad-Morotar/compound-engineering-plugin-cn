import { defineCommand } from "citty"
import { promises as fs } from "fs"
import os from "os"
import path from "path"
import { fileURLToPath } from "url"
import { loadClaudePlugin } from "../parsers/claude"
import { targets, validateScope } from "../targets"
import { pathExists } from "../utils/files"
import type { ClaudeToOpenCodeOptions, PermissionMode } from "../converters/claude-to-opencode"
import { ensureCodexAgentsFile } from "../utils/codex-agents"
import { expandHome, resolveTargetHome } from "../utils/resolve-home"
import { resolveTargetOutputRoot } from "../utils/resolve-output"
import { detectInstalledTools } from "../utils/detect-tools"

const permissionModes: PermissionMode[] = ["none", "broad", "from-commands"]

export default defineCommand({
  meta: {
    name: "install",
    description: "安装并转换 Claude 插件",
  },
  args: {
    plugin: {
      type: "positional",
      required: true,
      description: "插件名称或路径",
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
      default: "none", // 默认值为 "none"——将全局权限写入 opencode.json 会污染用户配置。参见 ADR-003。
      description: "写入 opencode.json 的权限映射：none（默认）| broad | from-command",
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
    branch: {
      type: "string",
      description: "用于克隆的 Git 分支（例如 feat/new-agents）",
    },
  },
  async run({ args }) {
    const targetName = String(args.to)

    const permissions = String(args.permissions)
    if (!permissionModes.includes(permissions as PermissionMode)) {
      throw new Error(`未知的权限模式：${permissions}`)
    }

    const branch = args.branch ? String(args.branch) : undefined
    const resolvedPlugin = await resolvePluginPath(String(args.plugin), branch)

    try {
      const plugin = await loadClaudePlugin(resolvedPlugin.path)
      const outputRoot = resolveOutputRoot(args.output)
      const codexHome = resolveTargetHome(args.codexHome, path.join(os.homedir(), ".codex"))
      const piHome = resolveTargetHome(args.piHome, path.join(os.homedir(), ".pi", "agent"))
      const hasExplicitOutput = Boolean(args.output && String(args.output).trim())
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
          console.log(`已将 ${plugin.manifest.name} 安装到 ${tool.name}，路径为 ${root}`)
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

      const bundle = target.convert(plugin, options)
      if (!bundle) {
        throw new Error(`目标 ${targetName} 未返回 bundle。`)
      }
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
      await target.write(primaryOutputRoot, bundle, resolvedScope)
      console.log(`已将 ${plugin.manifest.name} 安装到 ${primaryOutputRoot}`)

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
        console.log(`已将 ${plugin.manifest.name} 安装到 ${extraRoot}`)
      }

      if (allTargets.includes("codex")) {
        await ensureCodexAgentsFile(codexHome)
      }
    } finally {
      if (resolvedPlugin.cleanup) {
        await resolvedPlugin.cleanup()
      }
    }
  },
})

type ResolvedPluginPath = {
  path: string
  cleanup?: () => Promise<void>
}

async function resolvePluginPath(input: string, branch?: string): Promise<ResolvedPluginPath> {
  // 只有当输入明确看起来像本地路径时才按本地路径处理
  if (input.startsWith(".") || input.startsWith("/") || input.startsWith("~")) {
    const expanded = expandHome(input)
    const directPath = path.resolve(expanded)
    if (await pathExists(directPath)) return { path: directPath }
    throw new Error(`未找到本地插件路径：${directPath}`)
  }

  // 如果指定了分支，则跳过捆绑插件——用户想要特定的远程版本
  if (!branch) {
    const bundledPluginPath = await resolveBundledPluginPath(input)
    if (bundledPluginPath) {
      return { path: bundledPluginPath }
    }
  }

  // 否则，从 GitHub 获取（可选指定分支）
  return await resolveGitHubPluginPath(input, branch)
}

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
  // OpenCode 全局配置位于 ~/.config/opencode，遵循 XDG 规范
  // 参见：https://opencode.ai/docs/config/
  return path.join(os.homedir(), ".config", "opencode")
}

async function resolveBundledPluginPath(pluginName: string): Promise<string | null> {
  const bundledRoot = fileURLToPath(new URL("../../plugins/", import.meta.url))
  const pluginPath = path.join(bundledRoot, pluginName)
  const manifestPath = path.join(pluginPath, ".claude-plugin", "plugin.json")
  if (await pathExists(manifestPath)) {
    return pluginPath
  }
  return null
}

async function resolveGitHubPluginPath(pluginName: string, branch?: string): Promise<ResolvedPluginPath> {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "compound-plugin-"))
  const source = resolveGitHubSource()
  try {
    await cloneGitHubRepo(source, tempRoot, branch)
  } catch (error) {
    await fs.rm(tempRoot, { recursive: true, force: true })
    throw error
  }

  const pluginPath = path.join(tempRoot, "plugins", pluginName)
  if (!(await pathExists(pluginPath))) {
    await fs.rm(tempRoot, { recursive: true, force: true })
    throw new Error(`在 ${source} 中找不到插件 ${pluginName}。`)
  }

  return {
    path: pluginPath,
    cleanup: async () => {
      await fs.rm(tempRoot, { recursive: true, force: true })
    },
  }
}

function resolveGitHubSource(): string {
  const override = process.env.COMPOUND_PLUGIN_GITHUB_SOURCE
  if (override && override.trim()) return override.trim()
  return "https://github.com/EveryInc/compound-engineering-plugin"
}

async function cloneGitHubRepo(source: string, destination: string, branch?: string): Promise<void> {
  const args = ["git", "clone", "--depth", "1"]
  if (branch) args.push("--branch", branch)
  args.push(source, destination)
  const proc = Bun.spawn(args, {
    stdout: "pipe",
    stderr: "pipe",
  })
  const exitCode = await proc.exited
  const stderr = await new Response(proc.stderr).text()
  if (exitCode !== 0) {
    throw new Error(`克隆 ${source} 失败。${stderr.trim()}`)
  }
}
