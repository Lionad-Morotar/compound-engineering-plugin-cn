import path from "path"
import { promises as fs } from "fs"
import { backupFile, copyDir, ensureDir, pathExists, readJson, sanitizePathName, walkFiles, writeJson, writeText } from "../utils/files"
import type { OpenClawBundle } from "../types/openclaw"

export async function writeOpenClawBundle(outputRoot: string, bundle: OpenClawBundle): Promise<void> {
  const paths = resolveOpenClawPaths(outputRoot)
  await ensureDir(paths.root)

  // 写入 openclaw.plugin.json
  await writeJson(paths.manifestPath, bundle.manifest)

  // 写入 package.json
  await writeJson(paths.packageJsonPath, bundle.packageJson)

  // 写入 index.ts 入口文件
  await writeText(paths.entryPointPath, bundle.entryPoint)

  // 写入生成的 skills（智能体 + 命令转换为 SKILL.md）
  for (const skill of bundle.skills) {
    const skillDir = path.join(paths.skillsDir, sanitizePathName(skill.dir))
    await ensureDir(skillDir)
    await writeText(path.join(skillDir, "SKILL.md"), skill.content + "\n")
  }

  // 复制原始 skill 目录（保留 references/、assets/、scripts/）
  // 并在 markdown 文件中将 .claude/ 路径重写为 .openclaw/
  for (const skill of bundle.skillDirCopies) {
    const destDir = path.join(paths.skillsDir, sanitizePathName(skill.name))
    await copyDir(skill.sourceDir, destDir)
    await rewritePathsInDir(destDir)
  }

  // 如果存在 MCP 服务器，写入 openclaw.json 配置片段
  if (bundle.openclawConfig) {
    const configPath = path.join(paths.root, "openclaw.json")
    const backupPath = await backupFile(configPath)
    if (backupPath) {
      console.log(`Backed up existing config to ${backupPath}`)
    }
    const merged = await mergeOpenClawConfig(configPath, bundle.openclawConfig)
    await writeJson(configPath, merged)
  }
}

function resolveOpenClawPaths(outputRoot: string) {
  return {
    root: outputRoot,
    manifestPath: path.join(outputRoot, "openclaw.plugin.json"),
    packageJsonPath: path.join(outputRoot, "package.json"),
    entryPointPath: path.join(outputRoot, "index.ts"),
    skillsDir: path.join(outputRoot, "skills"),
  }
}

async function rewritePathsInDir(dir: string): Promise<void> {
  const files = await walkFiles(dir)
  for (const file of files) {
    if (!file.endsWith(".md")) continue
    const content = await fs.readFile(file, "utf8")
    const rewritten = content
      .replace(/~\/\.claude\//g, "~/.openclaw/")
      .replace(/\.claude\//g, ".openclaw/")
      .replace(/\.claude-plugin\//g, "openclaw-plugin/")
    if (rewritten !== content) {
      await fs.writeFile(file, rewritten, "utf8")
    }
  }
}

async function mergeOpenClawConfig(
  configPath: string,
  incoming: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  if (!(await pathExists(configPath))) return incoming

  let existing: Record<string, unknown>
  try {
    existing = await readJson<Record<string, unknown>>(configPath)
  } catch {
    console.warn(
      `Warning: existing ${configPath} is not valid JSON. Writing plugin config without merging.`,
    )
    return incoming
  }

  // 合并 MCP 服务器：发生冲突时，现有配置优先
  const incomingMcp = (incoming.mcpServers ?? {}) as Record<string, unknown>
  const existingMcp = (existing.mcpServers ?? {}) as Record<string, unknown>
  const mergedMcp = { ...incomingMcp, ...existingMcp }

  return {
    ...existing,
    mcpServers: Object.keys(mergedMcp).length > 0 ? mergedMcp : undefined,
  }
}
