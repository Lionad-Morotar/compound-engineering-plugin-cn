/**
 * 跨平台转换的共享模型归一化工具。
 *
 * Claude Code 使用裸家族别名（`model: sonnet`），这些别名需要
 * 根据目标平台进行不同的解析。
 */

/**
 * Claude Code 中使用的裸家族别名（例如 `model: haiku`）。
 * 将别名映射到规范模型名称（不带提供者前缀）。
 * 发布新模型世代时更新这些映射。
 */
export const CLAUDE_FAMILY_ALIASES: Record<string, string> = {
  haiku: "claude-haiku-4-5",
  sonnet: "claude-sonnet-4-6",
  opus: "claude-opus-4-6",
}

/**
 * 将裸 Claude 家族别名解析为其规范模型名称。
 * 如果无法识别，则原样返回输入。
 *
 * "sonnet" -> "claude-sonnet-4-6"
 * "claude-sonnet-4-20250514" -> "claude-sonnet-4-20250514" (不变)
 */
export function resolveClaudeFamilyAlias(model: string): string {
  return CLAUDE_FAMILY_ALIASES[model] ?? model
}

/**
 * 根据模型命名约定添加提供者前缀。
 * 如果已经带有前缀（包含 "/"），则原样返回输入。
 *
 * "claude-sonnet-4-6" -> "anthropic/claude-sonnet-4-6"
 * "gpt-5.4"           -> "openai/gpt-5.4"
 * "gemini-2.0"        -> "google/gemini-2.0"
 * "minimax-m2.7"      -> "minimax/minimax-m2.7"
 * "anthropic/foo"     -> "anthropic/foo" (不变)
 */
export function addProviderPrefix(model: string): string {
  if (model.includes("/")) return model
  if (/^claude-/.test(model)) return `anthropic/${model}`
  if (/^(gpt-|o1-|o3-)/.test(model)) return `openai/${model}`
  if (/^gemini-/.test(model)) return `google/${model}`
  if (/^qwen-/.test(model)) return `qwen/${model}`
  if (/^minimax-/i.test(model)) return `minimax/${model}`
  return `anthropic/${model}`
}

/**
 * 为使用带提供者前缀 ID 的目标（OpenCode、OpenClaw）归一化模型。
 * 解析裸别名并添加提供者前缀。
 *
 * "sonnet"                  -> "anthropic/claude-sonnet-4-6"
 * "claude-sonnet-4-20250514" -> "anthropic/claude-sonnet-4-20250514"
 * "anthropic/claude-opus"    -> "anthropic/claude-opus" (不变)
 */
export function normalizeModelWithProvider(model: string): string {
  if (model.includes("/")) return model
  const resolved = resolveClaudeFamilyAlias(model)
  if (resolved !== model) {
    console.warn(
      `警告：裸模型别名 "${model}" 已映射到 "anthropic/${resolved}"。` +
        `如果有更新的版本可用，请更新 CLAUDE_FAMILY_ALIASES。`,
    )
  }
  return addProviderPrefix(resolved)
}
