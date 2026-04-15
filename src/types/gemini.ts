export type GeminiSkill = {
  name: string
  content: string // 完整的 SKILL.md，包含 YAML frontmatter
}

export type GeminiSkillDir = {
  name: string
  sourceDir: string
}

export type GeminiCommand = {
  name: string // 例如 "plan" 或 "workflows/plan"
  content: string // 完整的 TOML 内容
}

export type GeminiMcpServer = {
  command?: string
  args?: string[]
  env?: Record<string, string>
  url?: string
  headers?: Record<string, string>
}

export type GeminiBundle = {
  generatedSkills: GeminiSkill[] // 来自 agents
  skillDirs: GeminiSkillDir[] // 来自 skills（透传）
  commands: GeminiCommand[]
  mcpServers?: Record<string, GeminiMcpServer>
}
