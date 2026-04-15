import path from "path"
import { backupFile, copySkillDir, ensureDir, pathExists, readJson, sanitizePathName, writeJsonSecure, writeText } from "../utils/files"
import { formatFrontmatter } from "../utils/frontmatter"
import { transformContentForWindsurf } from "../converters/claude-to-windsurf"
import type { WindsurfBundle } from "../types/windsurf"
import type { TargetScope } from "./index"

/**
 * 将 WindsurfBundle 直接写入 outputRoot。
 *
 * 与其他目标写入器不同，此写入器期望 outputRoot 为最终解析目录 — CLI 负责基于作用域的嵌套（全局 vs 工作空间）。
 */
export async function writeWindsurfBundle(outputRoot: string, bundle: WindsurfBundle, scope?: TargetScope): Promise<void> {
  await ensureDir(outputRoot)

  // 写入智能体 skill（在透传复制之前，以便碰撞时透传优先）
  if (bundle.agentSkills.length > 0) {
    const skillsDir = path.join(outputRoot, "skills")
    await ensureDir(skillsDir)
    for (const skill of bundle.agentSkills) {
      validatePathSafe(skill.name, "agent skill")
      const destDir = path.join(skillsDir, sanitizePathName(skill.name))

      const resolvedDest = path.resolve(destDir)
      if (!resolvedDest.startsWith(path.resolve(skillsDir))) {
        console.warn(`Warning: Agent skill name "${skill.name}" escapes skills/. Skipping.`)
        continue
      }

      await ensureDir(destDir)
      await writeText(path.join(destDir, "SKILL.md"), skill.content)
    }
  }

  // 写入命令工作流（全局作用域下平铺在 global_workflows/，工作空间作用域下在 workflows/）
  if (bundle.commandWorkflows.length > 0) {
    const workflowsDirName = scope === "global" ? "global_workflows" : "workflows"
    const workflowsDir = path.join(outputRoot, workflowsDirName)
    await ensureDir(workflowsDir)
    for (const workflow of bundle.commandWorkflows) {
      validatePathSafe(workflow.name, "command workflow")
      const content = formatWorkflowContent(workflow.name, workflow.description, workflow.body)
      await writeText(path.join(workflowsDir, `${workflow.name}.md`), content)
    }
  }

  // 复制透传 skill 目录（在生成 skill 之后，以便复制覆盖碰撞项）
  if (bundle.skillDirs.length > 0) {
    const skillsDir = path.join(outputRoot, "skills")
    await ensureDir(skillsDir)
    for (const skill of bundle.skillDirs) {
      validatePathSafe(skill.name, "skill directory")
      const destDir = path.join(skillsDir, sanitizePathName(skill.name))

      const resolvedDest = path.resolve(destDir)
      if (!resolvedDest.startsWith(path.resolve(skillsDir))) {
        console.warn(`Warning: Skill name "${skill.name}" escapes skills/. Skipping.`)
        continue
      }

      const knownAgentNames = bundle.agentSkills.map((s) => s.name)
      await copySkillDir(skill.sourceDir, destDir, (content) =>
        transformContentForWindsurf(content, knownAgentNames),
      )
    }
  }

  // 合并 MCP 配置
  if (bundle.mcpConfig) {
    const mcpPath = path.join(outputRoot, "mcp_config.json")
    const backupPath = await backupFile(mcpPath)
    if (backupPath) {
      console.log(`Backed up existing mcp_config.json to ${backupPath}`)
    }

    let existingConfig: Record<string, unknown> = {}
    if (await pathExists(mcpPath)) {
      try {
        const parsed = await readJson<unknown>(mcpPath)
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          existingConfig = parsed as Record<string, unknown>
        }
      } catch {
        console.warn("Warning: existing mcp_config.json could not be parsed and will be replaced.")
      }
    }

    const existingServers =
      existingConfig.mcpServers &&
      typeof existingConfig.mcpServers === "object" &&
      !Array.isArray(existingConfig.mcpServers)
        ? (existingConfig.mcpServers as Record<string, unknown>)
        : {}
    const merged = { ...existingConfig, mcpServers: { ...existingServers, ...bundle.mcpConfig.mcpServers } }
    await writeJsonSecure(mcpPath, merged)
  }
}

function validatePathSafe(name: string, label: string): void {
  if (name.includes("..") || name.includes("/") || name.includes("\\")) {
    throw new Error(`${label} name contains unsafe path characters: ${name}`)
  }
}

function formatWorkflowContent(name: string, description: string, body: string): string {
  return formatFrontmatter({ description }, `# ${name}\n\n${body}`) + "\n"
}
