export const SENSITIVE_PATTERN = /key|token|secret|password|credential|api_key/i

/** 检查是否有 MCP 服务器包含可能含有密钥的环境变量 */
export function hasPotentialSecrets(
  servers: Record<string, { env?: Record<string, string> }>,
): boolean {
  for (const server of Object.values(servers)) {
    if (server.env) {
      for (const key of Object.keys(server.env)) {
        if (SENSITIVE_PATTERN.test(key)) return true
      }
    }
  }
  return false
}

/** 返回环境变量可能含有密钥的 MCP 服务器名称 */
export function findServersWithPotentialSecrets(
  servers: Record<string, { env?: Record<string, string> }>,
): string[] {
  return Object.entries(servers)
    .filter(([, s]) => s.env && Object.keys(s.env).some((k) => SENSITIVE_PATTERN.test(k)))
    .map(([name]) => name)
}
