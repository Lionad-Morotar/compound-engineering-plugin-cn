import path from "path"
import type { ClaudeSkill } from "../types/claude"
import { ensureDir, sanitizePathName } from "../utils/files"
import { forceSymlink, isValidSkillName } from "../utils/symlink"

export async function syncSkills(
  skills: ClaudeSkill[],
  skillsDir: string,
): Promise<void> {
  await ensureDir(skillsDir)

  const seen = new Set<string>()
  for (const skill of skills) {
    if (!isValidSkillName(skill.name)) {
      console.warn(`跳过名称无效的 skill: ${skill.name}`)
      continue
    }

    const safeName = sanitizePathName(skill.name)
    if (seen.has(safeName)) {
      console.warn(`跳过 skill "${skill.name}": 安全化后的名称 "${safeName}" 与其他 skill 冲突`)
      continue
    }
    seen.add(safeName)

    const target = path.join(skillsDir, safeName)
    await forceSymlink(skill.sourceDir, target)
  }
}
