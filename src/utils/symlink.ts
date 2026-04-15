import fs from "fs/promises"

/**
 * 创建符号链接，安全地替换目标位置已有的符号链接。
 * 仅移除已有的符号链接 — 如果是真实目录则跳过并发出警告。
 */
export async function forceSymlink(source: string, target: string): Promise<void> {
  try {
    const stat = await fs.lstat(target)
    if (stat.isSymbolicLink()) {
      // 安全地移除已有的符号链接
      await fs.unlink(target)
    } else if (stat.isDirectory()) {
      // 跳过真实目录，避免删除
      console.warn(`Skipping ${target}: a real directory exists there (remove it manually to replace with a symlink).`)
      return
    } else {
      // 普通文件 — 直接移除
      await fs.unlink(target)
    }
  } catch (err) {
    // ENOENT 表示目标不存在，这是正常情况
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
      throw err
    }
  }
  await fs.symlink(source, target)
}

/**
 * 验证 skill 名称，防止路径遍历攻击。
 * 如果安全则返回 true，如果可能恶意则返回 false。
 */
export function isValidSkillName(name: string): boolean {
  if (!name || name.length === 0) return false
  if (name.includes("/") || name.includes("\\")) return false
  if (name.includes("..")) return false
  if (name.includes("\0")) return false
  if (name === "." || name === "..") return false
  return true
}
