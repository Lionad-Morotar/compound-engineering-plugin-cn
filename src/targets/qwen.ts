import path from "path"
import { backupFile, copyDir, ensureDir, readJson, resolveCommandPath, sanitizePathName, pathExists, writeJsonSecure, writeText } from "../utils/files"
import type { QwenBundle, QwenExtensionConfig } from "../types/qwen"

export async function writeQwenBundle(outputRoot: string, bundle: QwenBundle): Promise<void> {
  const qwenPaths = resolveQwenPaths(outputRoot)
  await ensureDir(qwenPaths.root)

  // 合并 qwen-extension.json 配置，保留用户已有的 MCP server
  const configPath = qwenPaths.configPath
  const backupPath = await backupFile(configPath)
  if (backupPath) {
    console.log(`已备份现有配置到 ${backupPath}`)
  }
  const merged = await mergeQwenConfig(configPath, bundle.config)
  await writeJsonSecure(configPath, merged)

  // 写入上下文文件 (QWEN.md)
  if (bundle.contextFile) {
    await writeText(qwenPaths.contextPath, bundle.contextFile + "\n")
  }

  // 写入智能体
  const agentsDir = qwenPaths.agentsDir
  await ensureDir(agentsDir)
  for (const agent of bundle.agents) {
    const ext = agent.format === "yaml" ? "yaml" : "md"
    await writeText(path.join(agentsDir, `${sanitizePathName(agent.name)}.${ext}`), agent.content + "\n")
  }

  // 写入命令
  const commandsDir = qwenPaths.commandsDir
  await ensureDir(commandsDir)
  for (const commandFile of bundle.commandFiles) {
    const dest = await resolveCommandPath(commandsDir, commandFile.name, ".md")
    await writeText(dest, commandFile.content + "\n")
  }

  // 复制 skill
  if (bundle.skillDirs.length > 0) {
    const skillsRoot = qwenPaths.skillsDir
    await ensureDir(skillsRoot)
    for (const skill of bundle.skillDirs) {
      await copyDir(skill.sourceDir, path.join(skillsRoot, sanitizePathName(skill.name)))
    }
  }
}

const MANAGED_KEY = "_compound_managed_mcp"
const MANAGED_KEYS_KEY = "_compound_managed_keys"
const TRACKING_KEYS = new Set([MANAGED_KEY, MANAGED_KEYS_KEY])

async function mergeQwenConfig(
  configPath: string,
  incoming: QwenExtensionConfig,
): Promise<QwenExtensionConfig> {
  let existing: Record<string, unknown> = {}
  if (await pathExists(configPath)) {
    try {
      const parsed = await readJson<unknown>(configPath)
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        existing = parsed as Record<string, unknown>
      }
    } catch {
      // 文件无法解析 — 仅使用传入的配置
    }
  }

  const existingMcp = (typeof existing.mcpServers === "object" && existing.mcpServers !== null && !Array.isArray(existing.mcpServers))
    ? { ...(existing.mcpServers as Record<string, unknown>) }
    : {}

  // 移除之前由插件管理、但当前 bundle 中不再存在的 server。
  // 旧版迁移：如果不存在追踪键且传入有 server，则假定所有现有 server 都是插件管理的
  // （旧 writer 会覆盖整个文件）。
  // 当传入为空时跳过清理 — 无需迁移，否则会从已有的无追踪配置中误删用户 server。
  const incomingMcp = incoming.mcpServers ?? {}
  const hasTrackingKey = Array.isArray(existing[MANAGED_KEY])
  const prevManaged = hasTrackingKey
    ? existing[MANAGED_KEY] as string[]
    : Object.keys(incomingMcp).length > 0 ? Object.keys(existingMcp) : []
  for (const name of prevManaged) {
    if (!(name in incomingMcp)) {
      delete existingMcp[name]
    }
  }

  const mergedMcp = { ...existingMcp, ...incomingMcp }
  const { mcpServers: _, ...incomingRest } = incoming
  const incomingTopKeys = Object.keys(incomingRest).filter((k) => !TRACKING_KEYS.has(k))

  // 清理之前安装时写入、但当前 bundle 中不再存在的顶层键。
  // 仅清理我们之前追踪过的键；首次安装时（尚无追踪键）跳过。
  const prevManagedKeys = Array.isArray(existing[MANAGED_KEYS_KEY])
    ? existing[MANAGED_KEYS_KEY] as string[]
    : []
  for (const key of prevManagedKeys) {
    if (!incomingTopKeys.includes(key) && key in existing) {
      delete existing[key]
    }
  }

  const merged = { ...existing, ...incomingRest } as QwenExtensionConfig & Record<string, unknown>

  if (Object.keys(mergedMcp).length > 0) {
    merged.mcpServers = mergedMcp as QwenExtensionConfig["mcpServers"]
  } else {
    delete merged.mcpServers
  }

  // 始终写入追踪键（即使是空数组），以便后续安装知道该清理什么。
  merged[MANAGED_KEY] = Object.keys(incomingMcp)
  merged[MANAGED_KEYS_KEY] = incomingTopKeys

  return merged as QwenExtensionConfig
}

function resolveQwenPaths(outputRoot: string) {
  return {
    root: outputRoot,
    configPath: path.join(outputRoot, "qwen-extension.json"),
    contextPath: path.join(outputRoot, "QWEN.md"),
    agentsDir: path.join(outputRoot, "agents"),
    commandsDir: path.join(outputRoot, "commands"),
    skillsDir: path.join(outputRoot, "skills"),
  }
}
