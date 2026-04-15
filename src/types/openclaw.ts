export type OpenClawPluginManifest = {
  id: string
  name: string
  kind: "tool"
  configSchema: OpenClawConfigSchema
  uiHints?: Record<string, OpenClawUiHint>
  skills?: string[]
}

export type OpenClawConfigSchema = {
  type: "object"
  properties: Record<string, OpenClawConfigProperty>
  additionalProperties?: boolean
  required?: string[]
}

export type OpenClawConfigProperty = {
  type: string
  description?: string
  default?: unknown
}

export type OpenClawUiHint = {
  label: string
  sensitive?: boolean
  placeholder?: string
}

export type OpenClawSkillFile = {
  name: string
  content: string
  /** skills/ 内的子目录路径（例如 "agent-native-reviewer"） */
  dir: string
}

export type OpenClawCommandRegistration = {
  name: string
  description: string
  acceptsArgs: boolean
  /** 作为命令处理响应的提示词主体 */
  body: string
}

export type OpenClawBundle = {
  manifest: OpenClawPluginManifest
  packageJson: Record<string, unknown>
  entryPoint: string
  skills: OpenClawSkillFile[]
  /** 原样复制的 skill 目录（原始的 Claude skill，包含 references/） */
  skillDirCopies: { sourceDir: string; name: string }[]
  commands: OpenClawCommandRegistration[]
  /** 用于 MCP 服务器的 openclaw.json 片段 */
  openclawConfig?: Record<string, unknown>
}
