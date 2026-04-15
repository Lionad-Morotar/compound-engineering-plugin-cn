import path from "path"
import { pathExists, readJson, writeJsonSecure } from "../utils/files"

type JsonObject = Record<string, unknown>

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export async function mergeJsonConfigAtKey(options: {
  configPath: string
  key: string
  incoming: Record<string, unknown>
}): Promise<void> {
  const { configPath, key, incoming } = options
  const existing = await readJsonObjectSafe(configPath)
  const existingEntries = isJsonObject(existing[key]) ? existing[key] : {}
  const merged = {
    ...existing,
    [key]: {
      ...existingEntries,
      ...incoming, // 传入的插件条目会覆盖同名服务器
    },
  }

  await writeJsonSecure(configPath, merged)
}

async function readJsonObjectSafe(configPath: string): Promise<JsonObject> {
  if (!(await pathExists(configPath))) {
    return {}
  }

  try {
    const parsed = await readJson<unknown>(configPath)
    if (isJsonObject(parsed)) {
      return parsed
    }
  } catch {
    // 落入警告并替换的分支。
  }

  console.warn(
    `警告：现有的 ${path.basename(configPath)} 无法解析，将被替换。`,
  )
  return {}
}
