import os from "os"
import path from "path"
import type { TargetScope } from "../targets"

/**
 * 解析目标输出根目录
 *
 * 根据目标提供者名称和作用域，返回插件内容应写入的目录路径。
 */
export function resolveTargetOutputRoot(options: {
  targetName: string
  outputRoot: string
  codexHome: string
  piHome: string
  openclawHome?: string
  qwenHome?: string
  pluginName?: string
  hasExplicitOutput: boolean
  scope?: TargetScope
}): string {
  const { targetName, outputRoot, codexHome, piHome, openclawHome, qwenHome, pluginName, hasExplicitOutput, scope } = options
  if (targetName === "codex") return codexHome
  if (targetName === "pi") return piHome
  if (targetName === "droid") return path.join(os.homedir(), ".factory")
  if (targetName === "cursor") {
    const base = hasExplicitOutput ? outputRoot : process.cwd()
    return path.join(base, ".cursor")
  }
  if (targetName === "gemini") {
    const base = hasExplicitOutput ? outputRoot : process.cwd()
    return path.join(base, ".gemini")
  }
  if (targetName === "copilot") {
    const base = hasExplicitOutput ? outputRoot : process.cwd()
    return path.join(base, ".github")
  }
  if (targetName === "kiro") {
    const base = hasExplicitOutput ? outputRoot : process.cwd()
    return path.join(base, ".kiro")
  }
  if (targetName === "windsurf") {
    if (hasExplicitOutput) return outputRoot
    if (scope === "global") return path.join(os.homedir(), ".codeium", "windsurf")
    return path.join(process.cwd(), ".windsurf")
  }
  if (targetName === "openclaw") {
    const home = openclawHome ?? path.join(os.homedir(), ".openclaw", "extensions")
    return path.join(home, pluginName ?? "plugin")
  }
  if (targetName === "qwen") {
    const home = qwenHome ?? path.join(os.homedir(), ".qwen", "extensions")
    return path.join(home, pluginName ?? "plugin")
  }
  return outputRoot
}
