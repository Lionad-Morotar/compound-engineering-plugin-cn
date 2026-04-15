import path from "path"
import type { ClaudeHomeConfig } from "../parsers/claude-home"
import { warnUnsupportedOpenClawCommands } from "./commands"
import { syncSkills } from "./skills"

export async function syncToOpenClaw(
  config: ClaudeHomeConfig,
  outputRoot: string,
): Promise<void> {
  await syncSkills(config.skills, path.join(outputRoot, "skills"))
  warnUnsupportedOpenClawCommands(config)

  if (Object.keys(config.mcpServers).length > 0) {
    console.warn(
      "警告：OpenClaw 的 MCP 同步已跳过，因为当前官方 OpenClaw 文档未明确记录 MCP 服务器配置约定。",
    )
  }
}
