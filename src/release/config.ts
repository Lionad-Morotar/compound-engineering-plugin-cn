import path from "path"

type ReleasePleasePackageConfig = {
  "changelog-path"?: string
  "skip-changelog"?: boolean
}

type ReleasePleaseConfig = {
  packages: Record<string, ReleasePleasePackageConfig>
}

export function validateReleasePleaseConfig(config: ReleasePleaseConfig): string[] {
  const errors: string[] = []

  for (const [packagePath, packageConfig] of Object.entries(config.packages)) {
    const changelogPath = packageConfig["changelog-path"]
    if (!changelogPath) continue

    const normalized = path.posix.normalize(changelogPath)
    const segments = normalized.split("/")
    if (segments.includes("..")) {
      errors.push(
        `包 "${packagePath}" 使用了不支持的 changelog-path "${changelogPath}"。release-please 不允许使用向上相对路径，如 "../"。`,
      )
    }
  }

  return errors
}
