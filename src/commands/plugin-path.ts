import { defineCommand } from "citty"
import { promises as fs } from "fs"
import os from "os"
import path from "path"

export default defineCommand({
  meta: {
    name: "plugin-path",
    description: "将插件分支检出到稳定的本地路径，以便与 claude --plugin-dir 一起使用",
  },
  args: {
    plugin: {
      type: "positional",
      required: true,
      description: "插件名称（例如 compound-engineering）",
    },
    branch: {
      type: "string",
      required: true,
      description: "分支名称（本地或远程，例如 feat/new-agents）",
    },
  },
  async run({ args }) {
    const pluginName = String(args.plugin)
    const branch = String(args.branch)

    // 可逆编码：/ -> ~（安全，因为 ~ 在 git 分支名中非法，
    // 依据 git-check-ref-format），然后对剩余的不安全字符进行百分号编码。
    // 这是单射的 —— 每个不同的分支名都映射到不同的缓存键。
    const sanitized = branch
      .replace(/\//g, "~")
      .replace(/[^a-zA-Z0-9._~-]/g, (ch) => `%${ch.charCodeAt(0).toString(16).padStart(2, "0")}`)
    const dirName = `${pluginName}-${sanitized}`
    const cacheRoot = path.join(os.homedir(), ".cache", "compound-engineering", "branches")
    await fs.mkdir(cacheRoot, { recursive: true })
    const targetDir = path.join(cacheRoot, dirName)
    const source = resolveGitHubSource()

    if (await dirExists(targetDir)) {
      console.error(`正在更新已存在的检出目录 ${targetDir}`)
      await fetchAndCheckout(targetDir, branch)
    } else {
      console.error(`正在将 ${branch} 克隆到 ${targetDir}`)
      await cloneBranch(source, targetDir, branch)
    }

    const pluginPath = path.join(targetDir, "plugins", pluginName)
    if (!(await dirExists(pluginPath))) {
      throw new Error(`未找到插件目录：${pluginPath}`)
    }

    // 插件路径输出到 stdout（便于脚本使用）；使用提示输出到 stderr
    console.error(`\n准备就绪。使用方法：\n  claude --plugin-dir ${pluginPath}\n`)
    console.log(pluginPath)
  },
})

async function dirExists(p: string): Promise<boolean> {
  try {
    const stat = await fs.stat(p)
    return stat.isDirectory()
  } catch {
    return false
  }
}

async function cloneBranch(source: string, destination: string, branch: string): Promise<void> {
  const proc = Bun.spawn(["git", "clone", "--depth", "1", "--branch", branch, source, destination], {
    stdout: "pipe",
    stderr: "pipe",
  })
  const exitCode = await proc.exited
  const stderr = await new Response(proc.stderr).text()
  if (exitCode !== 0) {
    throw new Error(`无法从 ${source} 克隆分支 '${branch}'。${stderr.trim()}`)
  }
}

async function fetchAndCheckout(repoDir: string, branch: string): Promise<void> {
  const fetch = Bun.spawn(["git", "fetch", "origin", branch], {
    cwd: repoDir,
    stdout: "pipe",
    stderr: "pipe",
  })
  const fetchExit = await fetch.exited
  const fetchErr = await new Response(fetch.stderr).text()
  if (fetchExit !== 0) {
    throw new Error(`无法获取分支 '${branch}'。${fetchErr.trim()}`)
  }

  const reset = Bun.spawn(["git", "reset", "--hard", `origin/${branch}`], {
    cwd: repoDir,
    stdout: "pipe",
    stderr: "pipe",
  })
  const resetExit = await reset.exited
  const resetErr = await new Response(reset.stderr).text()
  if (resetExit !== 0) {
    throw new Error(`无法重置到 origin/${branch}。${resetErr.trim()}`)
  }
}

function resolveGitHubSource(): string {
  const override = process.env.COMPOUND_PLUGIN_GITHUB_SOURCE
  if (override && override.trim()) return override.trim()
  return "https://github.com/EveryInc/compound-engineering-plugin"
}
