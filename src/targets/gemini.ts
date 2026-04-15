import path from "path"
import { backupFile, copySkillDir, ensureDir, pathExists, readJson, resolveCommandPath, sanitizePathName, writeJson, writeText } from "../utils/files"
import { transformContentForGemini } from "../converters/claude-to-gemini"
import type { GeminiBundle } from "../types/gemini"

export async function writeGeminiBundle(outputRoot: string, bundle: GeminiBundle): Promise<void> {
  const paths = resolveGeminiPaths(outputRoot)
  await ensureDir(paths.geminiDir)

  if (bundle.generatedSkills.length > 0) {
    for (const skill of bundle.generatedSkills) {
      await writeText(path.join(paths.skillsDir, sanitizePathName(skill.name), "SKILL.md"), skill.content + "\n")
    }
  }

  if (bundle.skillDirs.length > 0) {
    for (const skill of bundle.skillDirs) {
      await copySkillDir(skill.sourceDir, path.join(paths.skillsDir, sanitizePathName(skill.name)), transformContentForGemini)
    }
  }

  if (bundle.commands.length > 0) {
    for (const command of bundle.commands) {
      const dest = await resolveCommandPath(paths.commandsDir, command.name, ".toml")
      await writeText(dest, command.content + "\n")
    }
  }

  if (bundle.mcpServers && Object.keys(bundle.mcpServers).length > 0) {
    const settingsPath = path.join(paths.geminiDir, "settings.json")
    const backupPath = await backupFile(settingsPath)
    if (backupPath) {
      console.log(`已将现有的 settings.json 备份到 ${backupPath}`)
    }

    // 如果存在现有设置，则将 mcpServers 合并到其中
    let existingSettings: Record<string, unknown> = {}
    if (await pathExists(settingsPath)) {
      try {
        existingSettings = await readJson<Record<string, unknown>>(settingsPath)
      } catch {
        console.warn("警告：现有的 settings.json 无法解析，将被替换。")
      }
    }

    const existingMcp = (existingSettings.mcpServers && typeof existingSettings.mcpServers === "object")
      ? existingSettings.mcpServers as Record<string, unknown>
      : {}
    const merged = { ...existingSettings, mcpServers: { ...existingMcp, ...bundle.mcpServers } }
    await writeJson(settingsPath, merged)
  }
}

function resolveGeminiPaths(outputRoot: string) {
  const base = path.basename(outputRoot)
  // 如果已经指向 .gemini，则直接写入其中
  if (base === ".gemini") {
    return {
      geminiDir: outputRoot,
      skillsDir: path.join(outputRoot, "skills"),
      commandsDir: path.join(outputRoot, "commands"),
    }
  }
  // 否则嵌套在 .gemini 下
  return {
    geminiDir: path.join(outputRoot, ".gemini"),
    skillsDir: path.join(outputRoot, ".gemini", "skills"),
    commandsDir: path.join(outputRoot, ".gemini", "commands"),
  }
}
