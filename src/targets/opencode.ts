import path from "path"
import { backupFile, copySkillDir, ensureDir, pathExists, readJson, resolveCommandPath, sanitizePathName, writeJson, writeText } from "../utils/files"
import { transformSkillContentForOpenCode } from "../converters/claude-to-opencode"
import type { OpenCodeBundle, OpenCodeConfig } from "../types/opencode"

// 将插件配置合并到已有的 opencode.json 中。发生冲突时用户配置优先。参见 ADR-002。
async function mergeOpenCodeConfig(
  configPath: string,
  incoming: OpenCodeConfig,
): Promise<OpenCodeConfig> {
  // 如果没有现有配置，则直接写入插件配置
  if (!(await pathExists(configPath))) return incoming

  let existing: OpenCodeConfig
  try {
    existing = await readJson<OpenCodeConfig>(configPath)
  } catch {
    // 根据 AGENTS.md 的安全优先原则——即使用户的配置格式错误，也不要破坏其数据。
    // 发出警告并回退到仅写入插件配置，而不是崩溃。
    console.warn(
      `警告：现有的 ${configPath} 不是有效的 JSON。将直接写入插件配置而不进行合并。`
    )
    return incoming
  }

  // 用户配置在冲突时获胜——参见 ADR-002
  // MCP 服务器：添加插件条目，跳过用户配置中已存在的键。
  const mergedMcp = {
    ...(incoming.mcp ?? {}),
    ...(existing.mcp ?? {}), // 现有配置优先（覆盖同名的插件条目）
  }

  // 权限：添加插件条目，跳过用户配置中已存在的键。
  const mergedPermission = incoming.permission
    ? {
        ...(incoming.permission),
        ...(existing.permission ?? {}), // 现有配置优先
      }
    : existing.permission

  // 工具：同样的模式
  const mergedTools = incoming.tools
    ? {
        ...(incoming.tools),
        ...(existing.tools ?? {}),
      }
    : existing.tools

  return {
    ...existing,                    // 保留所有用户键
    $schema: incoming.$schema ?? existing.$schema,
    mcp: Object.keys(mergedMcp).length > 0 ? mergedMcp : undefined,
    permission: mergedPermission,
    tools: mergedTools,
  }
}

export async function writeOpenCodeBundle(outputRoot: string, bundle: OpenCodeBundle): Promise<void> {
  const openCodePaths = resolveOpenCodePaths(outputRoot)
  await ensureDir(openCodePaths.root)

  const hadExistingConfig = await pathExists(openCodePaths.configPath)
  const backupPath = await backupFile(openCodePaths.configPath)
  if (backupPath) {
    console.log(`已将现有配置备份到 ${backupPath}`)
  }
  const merged = await mergeOpenCodeConfig(openCodePaths.configPath, bundle.config)
  await writeJson(openCodePaths.configPath, merged)
  if (hadExistingConfig) {
    console.log("已将插件配置合并到现有的 opencode.json 中（用户设置已保留）")
  }

  const agentsDir = openCodePaths.agentsDir
  const seenAgents = new Set<string>()
  for (const agent of bundle.agents) {
    const safeName = sanitizePathName(agent.name)
    if (seenAgents.has(safeName)) {
      console.warn(`跳过智能体 "${agent.name}"：清理后的名称 "${safeName}" 与其他智能体冲突`)
      continue
    }
    seenAgents.add(safeName)
    await writeText(path.join(agentsDir, `${safeName}.md`), agent.content + "\n")
  }

  for (const commandFile of bundle.commandFiles) {
    const dest = await resolveCommandPath(openCodePaths.commandDir, commandFile.name, ".md")
    const cmdBackupPath = await backupFile(dest)
    if (cmdBackupPath) {
      console.log(`已将现有命令文件备份到 ${cmdBackupPath}`)
    }
    await writeText(dest, commandFile.content + "\n")
  }

  if (bundle.plugins.length > 0) {
    const pluginsDir = openCodePaths.pluginsDir
    for (const plugin of bundle.plugins) {
      await writeText(path.join(pluginsDir, plugin.name), plugin.content + "\n")
    }
  }

  if (bundle.skillDirs.length > 0) {
    const skillsRoot = openCodePaths.skillsDir
    for (const skill of bundle.skillDirs) {
      await copySkillDir(
        skill.sourceDir,
        path.join(skillsRoot, sanitizePathName(skill.name)),
        transformSkillContentForOpenCode,
        true, // 转换所有 .md 文件——完全限定智能体名称也会出现在引用中
      )
    }
  }
}

function resolveOpenCodePaths(outputRoot: string) {
  const base = path.basename(outputRoot)
  // 全局安装：~/.config/opencode（basename 为 "opencode"）
  // 项目安装：.opencode（basename 为 ".opencode"）
  if (base === "opencode" || base === ".opencode") {
    return {
      root: outputRoot,
      configPath: path.join(outputRoot, "opencode.json"),
      agentsDir: path.join(outputRoot, "agents"),
      pluginsDir: path.join(outputRoot, "plugins"),
      skillsDir: path.join(outputRoot, "skills"),
      // .md 命令文件；作为 opencode.json 中 command 键的替代方案
      commandDir: path.join(outputRoot, "commands"),
    }
  }

  // 自定义输出目录——嵌套在 .opencode 子目录下
  return {
    root: outputRoot,
    configPath: path.join(outputRoot, "opencode.json"),
    agentsDir: path.join(outputRoot, ".opencode", "agents"),
    pluginsDir: path.join(outputRoot, ".opencode", "plugins"),
    skillsDir: path.join(outputRoot, ".opencode", "skills"),
    // .md 命令文件；作为 opencode.json 中 command 键的替代方案
    commandDir: path.join(outputRoot, ".opencode", "commands"),
  }
}
