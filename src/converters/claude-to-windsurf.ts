import { formatFrontmatter } from "../utils/frontmatter"
import { sanitizePathName } from "../utils/files"
import { findServersWithPotentialSecrets } from "../utils/secrets"
import { type ClaudeAgent, type ClaudeCommand, type ClaudeMcpServer, type ClaudePlugin, filterSkillsByPlatform } from "../types/claude"
import type { WindsurfBundle, WindsurfGeneratedSkill, WindsurfMcpConfig, WindsurfMcpServerEntry, WindsurfWorkflow } from "../types/windsurf"
import type { ClaudeToOpenCodeOptions } from "./claude-to-opencode"

export type ClaudeToWindsurfOptions = ClaudeToOpenCodeOptions

const WINDSURF_WORKFLOW_CHAR_LIMIT = 12_000

export function convertClaudeToWindsurf(
  plugin: ClaudePlugin,
  _options: ClaudeToWindsurfOptions,
): WindsurfBundle {
  const knownAgentNames = plugin.agents.map((a) => normalizeName(a.name))

  // 透传 skill（先收集，以便 agent skill 名称可以与其去重）
  const skillDirs = filterSkillsByPlatform(plugin.skills, "windsurf").map((skill) => ({
    name: skill.name,
    sourceDir: skill.sourceDir,
  }))

  // 将 agent 转换为 skill（用已清理的透传 skill 名称初始化 usedNames，
  // 这样生成的 agent skill 能检测到在磁盘上可能发生的命名冲突）
  const usedSkillNames = new Set<string>(skillDirs.map((s) => sanitizePathName(s.name)))
  const agentSkills = plugin.agents.map((agent) =>
    convertAgentToSkill(agent, knownAgentNames, usedSkillNames),
  )

  // 将 command 转换为 workflow
  const usedCommandNames = new Set<string>()
  const commandWorkflows = plugin.commands.map((command) =>
    convertCommandToWorkflow(command, knownAgentNames, usedCommandNames),
  )

  // 构建 MCP 配置
  const mcpConfig = buildMcpConfig(plugin.mcpServers)

  // 关于 hooks 的警告
  if (plugin.hooks && Object.keys(plugin.hooks.hooks).length > 0) {
    console.warn(
      "Warning: Windsurf has no hooks equivalent. Hooks were skipped during conversion.",
    )
  }

  return { agentSkills, commandWorkflows, skillDirs, mcpConfig }
}

function convertAgentToSkill(
  agent: ClaudeAgent,
  knownAgentNames: string[],
  usedNames: Set<string>,
): WindsurfGeneratedSkill {
  const name = uniqueName(normalizeName(agent.name), usedNames)
  const description = sanitizeDescription(
    agent.description ?? `Converted from Claude agent ${agent.name}`,
  )

  let body = transformContentForWindsurf(agent.body.trim(), knownAgentNames)
  if (agent.capabilities && agent.capabilities.length > 0) {
    const capabilities = agent.capabilities.map((c) => `- ${c}`).join("\n")
    body = `## Capabilities\n${capabilities}\n\n${body}`.trim()
  }
  if (body.length === 0) {
    body = `Instructions converted from the ${agent.name} agent.`
  }

  const content = formatFrontmatter({ name, description }, `# ${name}\n\n${body}`) + "\n"
  return { name, content }
}

function convertCommandToWorkflow(
  command: ClaudeCommand,
  knownAgentNames: string[],
  usedNames: Set<string>,
): WindsurfWorkflow {
  const name = uniqueName(normalizeName(command.name), usedNames)
  const description = sanitizeDescription(
    command.description ?? `Converted from Claude command ${command.name}`,
  )

  let body = transformContentForWindsurf(command.body.trim(), knownAgentNames)
  if (command.argumentHint) {
    body = `> Arguments: ${command.argumentHint}\n\n${body}`
  }
  if (body.length === 0) {
    body = `Instructions converted from the ${command.name} command.`
  }

  const frontmatter: Record<string, unknown> = { description }
  const fullContent = formatFrontmatter(frontmatter, `# ${name}\n\n${body}`)
  if (fullContent.length > WINDSURF_WORKFLOW_CHAR_LIMIT) {
    console.warn(
      `Warning: Workflow "${name}" is ${fullContent.length} characters (limit: ${WINDSURF_WORKFLOW_CHAR_LIMIT}). It may be truncated by Windsurf.`,
    )
  }

  return { name, description, body }
}

/**
 * 将 Claude Code 内容转换为 Windsurf 兼容内容。
 *
 * 1. 路径重写：.claude/ -> .windsurf/，~/.claude/ -> ~/.codeium/windsurf/
 * 2. Slash command 引用：/workflows:plan -> /workflows-plan（Windsurf 以 /{name} 调用 workflow）
 * 3. @agent-name 引用：保持为 @agent-name（已经是 Windsurf 的 skill 调用语法）
 * 4. Task agent 调用：Task agent-name(args) -> Use the @agent-name skill: args
 */
export function transformContentForWindsurf(body: string, knownAgentNames: string[] = []): string {
  let result = body

  // 1. 重写路径
  result = result.replace(/(?<=^|\s|["'`])~\/\.claude\//gm, "~/.codeium/windsurf/")
  result = result.replace(/(?<=^|\s|["'`])\.claude\//gm, ".windsurf/")

  // 2. Slash command 引用：/workflows:plan -> /workflows-plan（Windsurf 以 /{name} 调用）
  result = result.replace(/(?<=^|\s)`?\/([a-zA-Z][a-zA-Z0-9_:-]*)`?/gm, (_match, cmdName: string) => {
    const workflowName = normalizeName(cmdName)
    return `/${workflowName}`
  })

  // 3. @agent-name 引用：无需转换。
  // 在 Windsurf 中，@skill-name 是 skill 的原生调用语法。
  // 由于 agent 已被映射为 skill，@agent-name 已经能正确工作。

  // 4. 将 Task agent 调用转换为 skill 引用（支持带命名空间的名称）
  const taskPattern = /^(\s*-?\s*)Task\s+([a-z][a-z0-9:-]*)\(([^)]*)\)/gm
  result = result.replace(taskPattern, (_match, prefix: string, agentName: string, args: string) => {
    const finalSegment = agentName.includes(":") ? agentName.split(":").pop()! : agentName
    const skillRef = normalizeName(finalSegment)
    const trimmedArgs = args.trim()
    return trimmedArgs
      ? `${prefix}Use the @${skillRef} skill: ${trimmedArgs}`
      : `${prefix}Use the @${skillRef} skill`
  })

  return result
}

function buildMcpConfig(servers?: Record<string, ClaudeMcpServer>): WindsurfMcpConfig | null {
  if (!servers || Object.keys(servers).length === 0) return null

  const result: Record<string, WindsurfMcpServerEntry> = {}
  for (const [name, server] of Object.entries(servers)) {
    if (server.command) {
      // stdio 传输
      const entry: WindsurfMcpServerEntry = { command: server.command }
      if (server.args?.length) entry.args = server.args
      if (server.env && Object.keys(server.env).length > 0) entry.env = server.env
      result[name] = entry
    } else if (server.url) {
      // HTTP/SSE 传输
      const entry: WindsurfMcpServerEntry = { serverUrl: server.url }
      if (server.headers && Object.keys(server.headers).length > 0) entry.headers = server.headers
      if (server.env && Object.keys(server.env).length > 0) entry.env = server.env
      result[name] = entry
    } else {
      console.warn(`Warning: MCP server "${name}" has no command or URL. Skipping.`)
      continue
    }
  }

  if (Object.keys(result).length === 0) return null

  // 警告可能存在 secret 的环境变量（不做脱敏——配置需要它们才能工作）
  const flagged = findServersWithPotentialSecrets(result)
  if (flagged.length > 0) {
    console.warn(
      `Warning: MCP servers contain env vars that may include secrets: ${flagged.join(", ")}.\n` +
      "   These will be written to mcp_config.json. Review before sharing the config file.",
    )
  }

  return { mcpServers: result }
}

export function normalizeName(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return "item"
  let normalized = trimmed
    .toLowerCase()
    .replace(/[\\/]+/g, "-")
    .replace(/[:\s]+/g, "-")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")

  if (normalized.length === 0 || !/^[a-z]/.test(normalized)) {
    return "item"
  }

  return normalized
}

function sanitizeDescription(value: string): string {
  return value.replace(/\s+/g, " ").trim()
}

function uniqueName(base: string, used: Set<string>): string {
  if (!used.has(base)) {
    used.add(base)
    return base
  }
  let index = 2
  while (used.has(`${base}-${index}`)) {
    index += 1
  }
  const name = `${base}-${index}`
  used.add(name)
  return name
}
