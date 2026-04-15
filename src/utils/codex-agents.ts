import path from "path"
import { ensureDir, pathExists, readText, writeText } from "./files"

export const CODEX_AGENTS_BLOCK_START = "<!-- BEGIN COMPOUND CODEX TOOL MAP -->"
export const CODEX_AGENTS_BLOCK_END = "<!-- END COMPOUND CODEX TOOL MAP -->"

const CODEX_AGENTS_BLOCK_BODY = `## Compound Codex 工具映射（Claude 兼容）

本节将 Claude Code 插件工具引用映射为 Codex 行为。
只有此块会被自动管理。

工具映射：
- Read：使用 shell 读取（cat/sed）或 rg
- Write：通过 shell 重定向或 apply_patch 创建文件
- Edit/MultiEdit：使用 apply_patch
- Bash：使用 shell_command
- Grep：使用 rg（回退：grep）
- Glob：使用 rg --files 或 find
- LS：通过 shell_command 使用 ls
- WebFetch/WebSearch：使用 curl 或 Context7 获取库文档
- AskUserQuestion/Question：在聊天中以编号列表形式呈现选项并等待回复编号。对于多选（multiSelect: true），接受逗号分隔的数字。切勿跳过或自动配置——在继续前始终等待用户响应。
- Task/Subagent/Parallel：在主线程中顺序运行；对工具调用使用 multi_tool_use.parallel
- TodoWrite/TodoRead：在 todos/ 目录中使用基于文件的待办事项，配合 todo-create skill
- Skill：打开引用的 SKILL.md 并遵循其内容
- ExitPlanMode：忽略
`

export async function ensureCodexAgentsFile(codexHome: string): Promise<void> {
  await ensureDir(codexHome)
  const filePath = path.join(codexHome, "AGENTS.md")
  const block = buildCodexAgentsBlock()

  if (!(await pathExists(filePath))) {
    await writeText(filePath, block + "\n")
    return
  }

  const existing = await readText(filePath)
  const updated = upsertBlock(existing, block)
  if (updated !== existing) {
    await writeText(filePath, updated)
  }
}

function buildCodexAgentsBlock(): string {
  return [CODEX_AGENTS_BLOCK_START, CODEX_AGENTS_BLOCK_BODY.trim(), CODEX_AGENTS_BLOCK_END].join("\n")
}

function upsertBlock(existing: string, block: string): string {
  const startIndex = existing.indexOf(CODEX_AGENTS_BLOCK_START)
  const endIndex = existing.indexOf(CODEX_AGENTS_BLOCK_END)

  if (startIndex !== -1 && endIndex !== -1 && endIndex > startIndex) {
    const before = existing.slice(0, startIndex).trimEnd()
    const after = existing.slice(endIndex + CODEX_AGENTS_BLOCK_END.length).trimStart()
    return [before, block, after].filter(Boolean).join("\n\n") + "\n"
  }

  if (existing.trim().length === 0) {
    return block + "\n"
  }

  return existing.trimEnd() + "\n\n" + block + "\n"
}
