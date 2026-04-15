import path from "path"
import { promises as fs } from "fs"
import { defineCommand } from "citty"
import { pathExists } from "../utils/files"

export default defineCommand({
  meta: {
    name: "list",
    description: "列出 plugins/ 下可用的 Claude 插件",
  },
  async run() {
    const root = process.cwd()
    const pluginsDir = path.join(root, "plugins")
    if (!(await pathExists(pluginsDir))) {
      console.log("未找到 plugins 目录。")
      return
    }

    const entries = await fs.readdir(pluginsDir, { withFileTypes: true })
    const plugins: string[] = []

    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      const manifestPath = path.join(pluginsDir, entry.name, ".claude-plugin", "plugin.json")
      if (await pathExists(manifestPath)) {
        plugins.push(entry.name)
      }
    }

    if (plugins.length === 0) {
      console.log("在 plugins/ 下未找到 Claude 插件。")
      return
    }

    console.log(plugins.sort().join("\n"))
  },
})
