import path from "path"
import { backupFile, copySkillDir, ensureDir, pathExists, readJson, sanitizePathName, writeJsonSecure, writeText } from "../utils/files"
import { transformContentForCopilot } from "../converters/claude-to-copilot"
import type { CopilotBundle } from "../types/copilot"

export async function writeCopilotBundle(outputRoot: string, bundle: CopilotBundle): Promise<void> {
  const paths = resolveCopilotPaths(outputRoot)
  await ensureDir(paths.githubDir)

  if (bundle.agents.length > 0) {
    const agentsDir = path.join(paths.githubDir, "agents")
    for (const agent of bundle.agents) {
      await writeText(path.join(agentsDir, `${sanitizePathName(agent.name)}.agent.md`), agent.content + "\n")
    }
  }

  if (bundle.generatedSkills.length > 0) {
    const skillsDir = path.join(paths.githubDir, "skills")
    for (const skill of bundle.generatedSkills) {
      await writeText(path.join(skillsDir, sanitizePathName(skill.name), "SKILL.md"), skill.content + "\n")
    }
  }

  if (bundle.skillDirs.length > 0) {
    const skillsDir = path.join(paths.githubDir, "skills")
    for (const skill of bundle.skillDirs) {
      await copySkillDir(skill.sourceDir, path.join(skillsDir, sanitizePathName(skill.name)), transformContentForCopilot)
    }
  }

  const mcpPath = path.join(paths.githubDir, "copilot-mcp-config.json")
  const merged = await mergeCopilotMcpConfig(mcpPath, bundle.mcpConfig ?? {})
  if (merged !== null) {
    const backupPath = await backupFile(mcpPath)
    if (backupPath) {
      console.log(`已将现有的 copilot-mcp-config.json 备份到 ${backupPath}`)
    }
    await writeJsonSecure(mcpPath, merged)
  }
}

const MANAGED_KEY = "_compound_managed_mcp"

async function mergeCopilotMcpConfig(
  configPath: string,
  incoming: Record<string, unknown>,
): Promise<Record<string, unknown> | null> {
  let existing: Record<string, unknown> = {}
  if (await pathExists(configPath)) {
    try {
      const parsed = await readJson<unknown>(configPath)
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        existing = parsed as Record<string, unknown>
      }
    } catch {
      // 文件无法解析 — 仅使用传入的配置继续
    }
  }

  const existingMcp = (typeof existing.mcpServers === "object" && existing.mcpServers !== null && !Array.isArray(existing.mcpServers))
    ? { ...(existing.mcpServers as Record<string, unknown>) }
    : {}

  // 移除之前由插件管理但当前 bundle 中已不再存在的服务器。
  // 旧版迁移：如果不存在追踪键且插件包含服务器，则假设所有
  // 现有服务器均由插件管理（旧 writer 会覆盖整个文件）。
  // 当传入配置为空时，跳过修剪 — 无需迁移，否则我们会
  // 错误地从预先存在的未追踪配置中删除用户服务器。
  const incomingKeys = Object.keys(incoming)
  const hasTrackingKey = Array.isArray(existing[MANAGED_KEY])
  const prevManaged = hasTrackingKey
    ? existing[MANAGED_KEY] as string[]
    : incomingKeys.length > 0 ? Object.keys(existingMcp) : []
  for (const name of prevManaged) {
    if (!(name in incoming)) {
      delete existingMcp[name]
    }
  }

  const mergedMcp = { ...existingMcp, ...incoming }

  // 无需写入 — 没有用户服务器、没有插件服务器、也没有现有文件
  if (Object.keys(mergedMcp).length === 0 && Object.keys(existing).length === 0) {
    return null
  }

  // 始终写入追踪键（即使是空数组），以防止未来安装时回退到旧版逻辑
  return {
    ...existing,
    mcpServers: mergedMcp,
    [MANAGED_KEY]: incomingKeys,
  }
}

function resolveCopilotPaths(outputRoot: string) {
  const base = path.basename(outputRoot)
  // 如果已经指向 .github，则直接写入其中
  if (base === ".github") {
    return { githubDir: outputRoot }
  }
  // 否则嵌套在 .github 下
  return { githubDir: path.join(outputRoot, ".github") }
}
