import { readFileSync, existsSync } from "fs"
import path from "path"
import { formatFrontmatter } from "../utils/frontmatter"
import { type ClaudeAgent, type ClaudeCommand, type ClaudeMcpServer, type ClaudePlugin, filterSkillsByPlatform } from "../types/claude"
import type {
  KiroAgent,
  KiroAgentConfig,
  KiroBundle,
  KiroMcpServer,
  KiroSkill,
  KiroSteeringFile,
} from "../types/kiro"
import type { ClaudeToOpenCodeOptions } from "./claude-to-opencode"

export type ClaudeToKiroOptions = ClaudeToOpenCodeOptions

const KIRO_SKILL_NAME_MAX_LENGTH = 64
const KIRO_SKILL_NAME_PATTERN = /^[a-z][a-z0-9-]*$/
const KIRO_DESCRIPTION_MAX_LENGTH = 1024

const CLAUDE_TO_KIRO_TOOLS: Record<string, string> = {
  Bash: "shell",
  Write: "write",
  Read: "read",
  Edit: "write", // 注意：Kiro 的 write 是整文件写入，不是精确编辑。有损映射。
  Glob: "glob",
  Grep: "grep",
  WebFetch: "web_fetch",
  Task: "use_subagent",
}

export function convertClaudeToKiro(
  plugin: ClaudePlugin,
  _options: ClaudeToKiroOptions,
): KiroBundle {
  const usedSkillNames = new Set<string>()

  // 透传 skill 优先处理 —— 它们是事实来源
  const skillDirs = filterSkillsByPlatform(plugin.skills, "kiro").map((skill) => ({
    name: skill.name,
    sourceDir: skill.sourceDir,
  }))
  for (const skill of skillDirs) {
    usedSkillNames.add(normalizeName(skill.name))
  }

  // 将智能体转换为 Kiro 自定义智能体
  const agentNames = plugin.agents.map((a) => normalizeName(a.name))
  const agents = plugin.agents.map((agent) => convertAgentToKiroAgent(agent, agentNames))

  // 将命令转换为 skill（生成的）
  const generatedSkills = plugin.commands.map((command) =>
    convertCommandToSkill(command, usedSkillNames, agentNames),
  )

  // 转换 MCP 服务器（stdio 和远程）
  const mcpServers = convertMcpServers(plugin.mcpServers)

  // 从仓库指令文件构建 steering 文件，优先使用 AGENTS.md
  const steeringFiles = buildSteeringFiles(plugin, agentNames)

  // 对 hook 发出警告
  if (plugin.hooks && Object.keys(plugin.hooks.hooks).length > 0) {
    console.warn(
      "警告：Kiro CLI 的 hook 使用不同格式（在智能体配置中的 preToolUse/postToolUse）。转换时跳过了 hook。",
    )
  }

  return { agents, generatedSkills, skillDirs, steeringFiles, mcpServers }
}

function convertAgentToKiroAgent(agent: ClaudeAgent, knownAgentNames: string[]): KiroAgent {
  const name = normalizeName(agent.name)
  const description = sanitizeDescription(
    agent.description ?? `将此智能体用于 ${agent.name} 任务`,
  )

  const config: KiroAgentConfig = {
    name,
    description,
    prompt: `file://./prompts/${name}.md`,
    tools: ["*"],
    resources: [
      "file://.kiro/steering/**/*.md",
      "skill://.kiro/skills/**/SKILL.md",
    ],
    includeMcpJson: true,
    welcomeMessage: `正在切换到 ${name} 智能体。${description}`,
  }

  let body = transformContentForKiro(agent.body.trim(), knownAgentNames)
  if (agent.capabilities && agent.capabilities.length > 0) {
    const capabilities = agent.capabilities.map((c) => `- ${c}`).join("\n")
    body = `## 能力\n${capabilities}\n\n${body}`.trim()
  }
  if (body.length === 0) {
    body = `从 ${agent.name} 智能体转换而来的指令。`
  }

  return { name, config, promptContent: body }
}

function convertCommandToSkill(
  command: ClaudeCommand,
  usedNames: Set<string>,
  knownAgentNames: string[],
): KiroSkill {
  const rawName = normalizeName(command.name)
  const name = uniqueName(rawName, usedNames)

  const description = sanitizeDescription(
    command.description ?? `从 Claude 命令 ${command.name} 转换而来`,
  )

  const frontmatter: Record<string, unknown> = { name, description }

  let body = transformContentForKiro(command.body.trim(), knownAgentNames)
  if (body.length === 0) {
    body = `从 ${command.name} 命令转换而来的指令。`
  }

  const content = formatFrontmatter(frontmatter, body)
  return { name, content }
}

/**
 * 将 Claude Code 内容转换为 Kiro 兼容内容。
 *
 * 1. Task 智能体调用：Task agent-name(args) -> 使用 use_subagent 工具……
 * 2. 路径重写：.claude/ -> .kiro/，~/.claude/ -> ~/.kiro/
 * 3. 斜杠命令引用：/workflows:plan -> 使用 workflows-plan skill
 * 4. Claude 工具名称：Bash -> shell，Read -> read，等等
 * 5. 智能体引用：@agent-name -> the agent-name agent（仅针对已知的智能体名称）
 */
export function transformContentForKiro(body: string, knownAgentNames: string[] = []): string {
  let result = body

  // 1. 转换 Task 智能体调用（支持带命名空间的名称，如 compound-engineering:research:agent-name）
  const taskPattern = /^(\s*-?\s*)Task\s+([a-z][a-z0-9:-]*)\(([^)]*)\)/gm
  result = result.replace(taskPattern, (_match, prefix: string, agentName: string, args: string) => {
    const finalSegment = agentName.includes(":") ? agentName.split(":").pop()! : agentName
    const agentRef = normalizeName(finalSegment)
    const trimmedArgs = args.trim()
    return trimmedArgs
      ? `${prefix}使用 use_subagent 工具委托给 ${agentRef} 智能体：${trimmedArgs}`
      : `${prefix}使用 use_subagent 工具委托给 ${agentRef} 智能体`
  })

  // 2. 将 .claude/ 路径重写为 .kiro/（使用类词边界后向查找）
  result = result.replace(/(?<=^|\s|["'`])~\/\.claude\//gm, "~/.kiro/")
  result = result.replace(/(?<=^|\s|["'`])\.claude\//gm, ".kiro/")

  // 3. 斜杠命令引用：/command-name -> skill 激活语言
  result = result.replace(/(?<=^|\s)`?\/([a-zA-Z][a-zA-Z0-9_:-]*)`?/gm, (_match, cmdName: string) => {
    const skillName = normalizeName(cmdName)
    return `the ${skillName} skill`
  })

  // 4. Claude 工具名称 -> Kiro 工具名称
  for (const [claudeTool, kiroTool] of Object.entries(CLAUDE_TO_KIRO_TOOLS)) {
    // 匹配工具名称引用："the X tool"、"using X"、"use X to"
    const toolPattern = new RegExp(`\\b${claudeTool}\\b(?=\\s+tool|\\s+to\\s)`, "g")
    result = result.replace(toolPattern, kiroTool)
  }

  // 5. 转换 @agent-name 引用（仅针对已知的智能体名称）
  if (knownAgentNames.length > 0) {
    const escapedNames = knownAgentNames.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    const agentRefPattern = new RegExp(`@(${escapedNames.join("|")})\\b`, "g")
    result = result.replace(agentRefPattern, (_match, agentName: string) => {
      return `the ${normalizeName(agentName)} agent`
    })
  }

  return result
}

function convertMcpServers(
  servers?: Record<string, ClaudeMcpServer>,
): Record<string, KiroMcpServer> {
  if (!servers || Object.keys(servers).length === 0) return {}

  const result: Record<string, KiroMcpServer> = {}
  for (const [name, server] of Object.entries(servers)) {
    if (server.command) {
      const entry: KiroMcpServer = { command: server.command }
      if (server.args && server.args.length > 0) entry.args = server.args
      if (server.env && Object.keys(server.env).length > 0) entry.env = server.env
      result[name] = entry
    } else if (server.url) {
      const entry: KiroMcpServer = { url: server.url }
      if (server.headers && Object.keys(server.headers).length > 0) entry.headers = server.headers
      result[name] = entry
    } else {
      console.warn(
        `警告：MCP 服务器 "${name}" 没有 command 或 url。已跳过。`,
      )
    }
  }
  return result
}

function buildSteeringFiles(plugin: ClaudePlugin, knownAgentNames: string[]): KiroSteeringFile[] {
  const instructionPath = resolveInstructionPath(plugin.root)
  if (!instructionPath) return []

  let content: string
  try {
    content = readFileSync(instructionPath, "utf8")
  } catch {
    return []
  }

  if (!content || content.trim().length === 0) return []

  const transformed = transformContentForKiro(content, knownAgentNames)
  return [{ name: "compound-engineering", content: transformed }]
}

function resolveInstructionPath(root: string): string | null {
  const agentsPath = path.join(root, "AGENTS.md")
  if (existsSync(agentsPath)) return agentsPath

  const claudePath = path.join(root, "CLAUDE.md")
  if (existsSync(claudePath)) return claudePath

  return null
}

function normalizeName(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return "item"
  let normalized = trimmed
    .toLowerCase()
    .replace(/[\\/]+/g, "-")
    .replace(/[:\s]+/g, "-")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-+/g, "-") // 合并连续连字符（Agent Skills 标准）
    .replace(/^-+|-+$/g, "")

  // 强制最大长度（在最后一个连字符边界处截断）
  if (normalized.length > KIRO_SKILL_NAME_MAX_LENGTH) {
    normalized = normalized.slice(0, KIRO_SKILL_NAME_MAX_LENGTH)
    const lastHyphen = normalized.lastIndexOf("-")
    if (lastHyphen > 0) {
      normalized = normalized.slice(0, lastHyphen)
    }
    normalized = normalized.replace(/-+$/g, "")
  }

  // 确保名称以字母开头
  if (normalized.length === 0 || !/^[a-z]/.test(normalized)) {
    return "item"
  }

  return normalized
}

function sanitizeDescription(value: string, maxLength = KIRO_DESCRIPTION_MAX_LENGTH): string {
  const normalized = value.replace(/\s+/g, " ").trim()
  if (normalized.length <= maxLength) return normalized
  const ellipsis = "..."
  return normalized.slice(0, Math.max(0, maxLength - ellipsis.length)).trimEnd() + ellipsis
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
