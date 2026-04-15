---
title: "feat: Sync Claude MCP servers to all supported providers"
type: feat
date: 2026-03-03
status: completed
deepened: 2026-03-03
---

# feat: 将 Claude MCP 服务器同步到所有受支持的提供商

## 概述

扩展 `sync` 命令，使用户的本地 Claude Code MCP 配置可以传播到该 CLI 能够合理支持的每个提供商，而不仅仅是当前的子集。

目前，`sync` 已经为一部分目标创建了符号链接并同步了 MCP 服务器。缺口在于 install/convert 的支持增长速度远快于 sync 支持，因此 `README.md` 中的产品承诺与 `src/commands/sync.ts` 实际能做的事情之间已经产生了偏差。

此功能应在不改变核心同步契约的前提下缩小这一差距：

- Claude 仍然是个人 skill 和 MCP 服务器的真实来源。
- Skill 保持符号链接，不复制。
- 尽可能保留目标工具中的现有用户配置。
- 目标特定的 MCP 格式保持目标特定。

## 问题陈述

当前实现存在三个具体问题：

1. `sync` 仅知道 `opencode`、`codex`、`pi`、`droid`、`copilot` 和 `gemini`，而 install/convert 现在还支持 `kiro`、`windsurf`、`openclaw` 和 `qwen`。
2. `sync --target all` 依赖于仍然包含 `cursor` 的过时检测元数据，但缺少较新的受支持工具。
3. 即使对于某些已支持的目标，现有的 MCP 同步支持也不完整：
   - `codex` 仅发出 stdio 服务器，并静默丢弃远程 MCP 服务器。
   - `droid` 仍然是仅支持 skill 的，尽管 Factory 现在已在文档中说明了 `mcp.json`。

用户影响：

- 用户可以将插件安装到比同步个人 Claude 设置更多的提供商。
- `sync --target all` 不再意味着"所有支持的工具"。
- 在 Claude 中拥有远程 MCP 服务器的用户会根据目标获得部分结果。

## 研究摘要

### 无相关头脑风暴

我检查了 `docs/brainstorms/` 中最近的头脑风暴，在过去 14 天内没有找到与此功能相关的文档。

### 内部发现

- `src/commands/sync.ts:15-125` 硬编码了同步目标列表、输出根目录和每个目标的调度。它省略了 `windsurf`、`kiro`、`openclaw` 和 `qwen`。
- `src/utils/detect-tools.ts:15-22` 仍然检测 `cursor`，但不检测 `windsurf`、`kiro`、`openclaw` 或 `qwen`。
- `src/parsers/claude-home.ts:11-19` 已经为 sync 提供了完全正确的输入：个人 skill 加上 `settings.json` 中的 `mcpServers`。
- `src/sync/codex.ts:25-91` 仅序列化 stdio MCP 服务器，尽管 Codex 支持远程 MCP 配置。
- `src/sync/droid.ts:6-21` 创建 skill 符号链接但完全忽略 MCP。
- 目标写入器已经编码了几个缺失的 MCP 格式和合并行为：
  - `src/targets/windsurf.ts:65-92`
  - `src/targets/kiro.ts:68-91`
  - `src/targets/openclaw.ts:34-42`
  - `src/targets/qwen.ts:9-15`
- `README.md:89-123` 承诺"同步个人配置"，但仅记录了旧的目标子集。

### 机构学习

`docs/solutions/adding-converter-target-providers.md:20-32` 和 `docs/solutions/adding-converter-target-providers.md:208-214` 强化了此功能的正确模式：

- 保持目标映射明确，
- 将 MCP 转换视为目标特定的，
- 对不支持的功能发出警告而不是强制虚假对等，
- 并为每个映射添加测试。

注意：`docs/solutions/patterns/critical-patterns.md` 不存在于此仓库中，因此没有可应用的关键模式文件。

### 外部发现

官方文档证实，缺失的目标并非全部等价，因此无法通过通用的 JSON 透传来解决。

| 目标 | 官方 MCP / skill 位置 | 关键说明 |
| --- | --- | --- |
| Factory Droid | `~/.factory/mcp.json`、`.factory/mcp.json`、`~/.factory/skills/` | 支持 `stdio` 和 `http`；用户配置覆盖项目配置。 |
| Windsurf | `~/.codeium/windsurf/mcp_config.json`、`~/.codeium/windsurf/skills/` | 支持 `stdio`、Streamable HTTP 和 SSE；远程配置使用 `serverUrl` 或 `url`。 |
| Kiro | `~/.kiro/settings/mcp.json`、`.kiro/settings/mcp.json`、`~/.kiro/skills/` | 支持用户和工作区配置；在此仓库本地 Kiro 规范编写之后添加了远程 MCP 支持。 |
| Qwen Code | `~/.qwen/settings.json`、`.qwen/settings.json`、`~/.qwen/skills/`、`.qwen/skills/` | 支持 `stdio`、`http` 和 `sse`；官方文档说优先使用 `http`，将 `sse` 视为旧版/已弃用。 |
| OpenClaw | `~/.openclaw/skills`、`<workspace>/skills`、`~/.openclaw/openclaw.json` | Skill 文档完善；官方文档中没有清楚记录通用 MCP 服务器配置界面，因此 MCP 同步需要在实现承诺之前进行验证。 |

其他重要发现：

- Kiro 的当前官方行为取代了本地仓库规范中"仅工作区"和"仅 stdio"的说法。
- Qwen 的当前文档明确区分了 `httpUrl` 与旧版 SSE `url`；盲目复制 Claude 的 `url` 会过于失真。
- Factory 和 Windsurf 都支持远程 MCP，因此 `droid` 不应再被视为仅支持 skill。

## 建议方案

### 产品决策

将其视为**支持 MCP 的提供商的同步对等性**，而不是一次性补丁。

这意味着此功能应该：

- 在提供商具有已记录的 skill/MCP 界面时添加缺失的同步目标，
- 在现有同步支持丢弃有效 Claude MCP 数据的地方升级部分实现，
- 替换过时的检测元数据，使 `sync --target all` 再次真实可靠。

### 范围

#### 范围内

- 为以下目标添加 MCP 同步覆盖：
  - `droid`
  - `windsurf`
  - `kiro`
  - `qwen`
- 扩展 `codex` 同步以支持远程 MCP 服务器。
- 为新支持的同步目标添加提供商检测。
- 为所有同步目标保持 skill 同步。
- 更新 CLI 帮助文本、README 同步文档和测试。

#### 条件 / 验证门槛

- 如果 `openclaw` 被添加到 `sync` 中，其 skill 同步是直接的，应被包含。
- 只有在其配置界面针对当前上游文档或当前上游源进行验证后，才应实现 `openclaw` MCP 同步。如果验证失败，该功能应明确跳过 OpenClaw MCP 同步并发出警告，而不是发明一种格式。

#### 范围外

- 将所有现有同步目标标准化为仅用户级路径。
- 重构 install/convert 输出根目录。
- Hook 同步。
- 全面重写目标写入器。

### 设计决策

#### 0. 除非此功能明确添加新目标，否则保持现有同步根目录稳定

请勿使用此功能来迁移现有的 `copilot` 和 `gemini` 同步行为。

向后兼容规则：

- 现有目标保持其当前同步根目录，除非正确性错误强制更改，
- 新添加的同步目标使用提供商文档中记录的个人/全局配置界面，
- 任何未来的根目录迁移都属于单独的计划。

此功能后的计划同步根目录：

| 目标 | 同步根目录 | 说明 |
| --- | --- | --- |
| `opencode` | `~/.config/opencode` | 不变 |
| `codex` | `~/.codex` | 不变 |
| `pi` | `~/.pi/agent` | 不变 |
| `droid` | `~/.factory` | 根目录不变，新增 MCP 文件 |
| `copilot` | `.github` | 为向后兼容保持不变 |
| `gemini` | `.gemini` | 为向后兼容保持不变 |
| `windsurf` | `~/.codeium/windsurf` | 新增 |
| `kiro` | `~/.kiro` | 新增 |
| `qwen` | `~/.qwen` | 新增 |
| `openclaw` | `~/.openclaw` | 新增，MCP 仍受验证限制 |

#### 1. 添加专用的同步目标注册表

不要让 `sync.ts` 作为一个手工维护的 switch 语句不断增长。

创建一个专用的同步注册表，例如：

### `src/sync/registry.ts`

```ts
import os from "os"
import path from "path"
import type { ClaudeHomeConfig } from "../parsers/claude-home"

export type SyncTargetDefinition = {
  name: string
  detectPaths: (home: string, cwd: string) => string[]
  resolveOutputRoot: (home: string, cwd: string) => string
  sync: (config: ClaudeHomeConfig, outputRoot: string) => Promise<void>
}
```

此注册表成为以下内容的单一真实来源：

- 有效的 `sync` 目标，
- `sync --target all` 检测，
- 输出根目录解析，
- 以及调度。

这避免了当前以下之间的偏差：

- `src/commands/sync.ts`
- `src/utils/detect-tools.ts`
- `README.md`

#### 2. 保留同步语义，而非写入器语义

不要直接重用 install 目标写入器进行同步。

原因：

- 写入器主要复制 skill 目录，
- 同步有意创建 skill 符号链接，
- 写入器通常发出完整的插件/安装包，
- 同步仅需要个人 skill 加上 MCP 配置。

然而，提供商特定的 MCP 转换帮助程序应在可行的地方提取或重用，以便同步和写入器逻辑不会再次分化。

#### 3. 保持合并行为为增量式，同名冲突时 Claude 优先

对于基于 JSON 的目标：

- 保留不相关的用户键，
- 保留不相关的用户 MCP 服务器，
- 但如果 Claude 和目标配置中存在相同的服务器名称，Claude 的值应在同步期间覆盖该服务器条目。

Codex 仍然是特殊情况：

- 继续使用托管标记块，
- 移除之前的托管块，
- 从 Claude 重写托管块，
- 保持 `config.toml` 的其余部分不变。

#### 4. 在可能存在密钥的地方保护配置写入

任何可能包含 MCP 标头或环境变量的配置文件在平台已支持该模式的情况下，都应以限制性权限写入。

至少：

- `config.toml`
- `mcp.json`
- `mcp_config.json`
- `settings.json`

应尽可能遵循仓库现有的"安全写入"约定。

#### 5. 不要静默强制转换模糊的远程传输

Qwen 以及可能的未来目标会区分 Streamable HTTP 和旧版 SSE。

使用此映射规则：

- 如果 Claude 明确提供 `type: "sse"` 或等效的已知信号，则映射到目标的 SSE 字段，
- 否则优先使用目标的 HTTP 形式处理远程 URL，
- 并在目标需要比 Claude 提供的更具体的说明时记录警告。

## 提供商映射计划

### 要升级的现有目标

#### Codex

当前问题：

- 仅同步 stdio 服务器。

实现：

- 扩展 `syncToCodex()`，使远程 MCP 服务器序列化为 Codex TOML 格式，而不是被丢弃。
- 保留现有的基于标记的幂等段处理。

说明：

- 这是一个正确性修复，而非新目标。

#### Droid / Factory

当前问题：

- 尽管当前官方支持 MCP，但仍然是仅同步 skill。

实现：

- 添加 `src/sync/droid.ts` MCP 配置写入到 `~/.factory/mcp.json`。
- 与现有的 `mcpServers` 合并。
- 支持 `stdio` 和 `http`。

### 新同步目标

#### Windsurf

添加 `src/sync/windsurf.ts`：

- 将 Claude skill 符号链接到 `~/.codeium/windsurf/skills/`
- 将 MCP 服务器合并到 `~/.codeium/windsurf/mcp_config.json`
- 支持 `stdio`、Streamable HTTP 和 SSE
- 优先使用 `serverUrl` 进行远程 HTTP 配置
- 保留现有的无关服务器
- 以安全权限写入

参考实现：

- `src/targets/windsurf.ts:65-92`

#### Kiro

添加 `src/sync/kiro.ts`：

- 将 Claude skill 符号链接到 `~/.kiro/skills/`
- 将 MCP 服务器合并到 `~/.kiro/settings/mcp.json`
- 支持本地和远程 MCP 服务器
- 保留 `mcp.json` 中已有的用户配置

重要：

- 此功能必须将仓库的本地 Kiro 规范视为过时的，在它与官方 2025-2026 Kiro 文档/博客文章冲突的地方。

参考实现：

- `src/targets/kiro.ts:68-91`

#### Qwen

添加 `src/sync/qwen.ts`：

- 将 Claude skill 符号链接到 `~/.qwen/skills/`
- 将 MCP 服务器合并到 `~/.qwen/settings.json`
- 直接映射 stdio
- 将远程 URL 映射到 `httpUrl` 作为默认
- 仅在 Claude 传输明确指示 SSE 时才发出旧版 SSE `url`

重要：

- 在文档/注释中捕获弃用说明：SSE 是旧版，因此 HTTP 是默认的远程映射。

#### OpenClaw

仅在实施期间经过验证时才添加 `src/sync/openclaw.ts`：

- 将 skill 符号链接到 `~/.openclaw/skills`
- 如果官方/当前上游契约得到确认，可选择将 MCP 配置合并到 `~/.openclaw/openclaw.json`

如果 MCP 配置无法验证，则回退行为：

- 仅同步 skill，
- 发出警告，说明 OpenClaw MCP 同步被跳过，因为官方配置界面记录不够清晰。

## 实施阶段

### 阶段 1：注册表和共享帮助程序

文件：

- `src/commands/sync.ts`
- `src/utils/detect-tools.ts`
- `src/sync/registry.ts`（新增）
- `src/sync/skills.ts` 或 `src/utils/symlink.ts` 扩展
- 可选 `src/sync/mcp-merge.ts`

任务：

- 将同步目标元数据移入单一注册表
- 使 `validTargets` 从注册表派生
- 使 `sync --target all` 使用注册表
- 更新检测以包含受支持的同步目标，而不是过时的 `cursor`
- 提取经过验证的 skill 符号链接共享帮助程序

### 阶段 2：升级现有的部分目标

文件：

- `src/sync/codex.ts`
- `src/sync/droid.ts`
- `tests/sync-droid.test.ts`
- 新增或扩展的 `tests/sync-codex.test.ts`

任务：

- 为 Codex 同步添加远程 MCP 支持
- 为 Droid 同步添加 MCP 配置写入
- 保留当前的 skill 符号链接行为

### 阶段 3：添加缺失的同步目标

文件：

- `src/sync/windsurf.ts`
- `src/sync/kiro.ts`
- `src/sync/qwen.ts`
- 可选 `src/sync/openclaw.ts`
- `tests/sync-windsurf.test.ts`
- `tests/sync-kiro.test.ts`
- `tests/sync-qwen.test.ts`
- 可选 `tests/sync-openclaw.test.ts`

任务：

- 为每个目标实现 skill 符号链接 + MCP 合并
- 将输出路径与提供商文档中记录的个人配置界面对齐
- 安全写入和损坏配置回退

### 阶段 4：CLI、文档和检测对等性

文件：

- `src/commands/sync.ts`
- `src/utils/detect-tools.ts`
- `tests/detect-tools.test.ts`
- `tests/cli.test.ts`
- `README.md`
- 可选 `docs/specs/kiro.md`

任务：

- 更新 `sync` 帮助文本和摘要输出
- 确保 `sync --target all` 仅报告真正支持同步的工具
- 记录新支持的同步目标
- 如果在同一更改中更新了仓库文档，则修复过时的 Kiro 假设

## 规格流分析

### 主要用户流程

#### 流程 1：显式同步到一个目标

1. 用户运行 `bunx @every-env/compound-plugin sync --target <provider>`
2. CLI 加载 `~/.claude/skills` 和 `~/.claude/settings.json`
3. CLI 解析该提供商的同步根目录
4. 创建 skill 符号链接
5. 合并 MCP 配置
6. CLI 打印目标路径和完成摘要

#### 流程 2：同步到所有检测到的工具

1. 用户运行 `bunx @every-env/compound-plugin sync`
2. CLI 检测已安装/受支持的工具
3. CLI 打印找到哪些工具以及跳过了哪些
4. CLI 按顺序同步每个检测到的目标
5. CLI 打印每个目标的成功行

#### 流程 3：已存在现有配置

1. 用户已经拥有目标配置文件
2. Sync 读取并解析现有文件
3. 保留现有的无关键
4. 将 Claude MCP 条目合并进来
5. 损坏的配置产生警告和替换行为

### 需要考虑的边缘情况

- Claude 没有 MCP 服务器：仍然同步 skill，不写入配置文件。
- Claude 有远程 MCP 服务器：支持远程配置的目标接收它们；不支持的传输方式发出警告，不会崩溃。
- 现有目标配置是无效的 JSON/TOML：警告并替换托管部分。
- Skill 名称包含路径遍历字符：跳过并发出警告，与当前行为相同。
- 符号链接位置已存在真实目录：安全跳过，不删除用户数据。
- `sync --target all` 检测到一个支持 skill 但 MCP 支持不明确的工具：仅同步已记录的子集并明确警告。

### 已假设的关键产品决策

- `sync` 保持增量式和非破坏性。
- 当提供商具有已记录的个人配置位置时，同步根目录可能与安装根目录不同。
- OpenClaw MCP 支持受验证限制，而非假设。

## 验收标准

### 功能需求

- [x] `sync --target` 除现有目标外，还接受 `windsurf`、`kiro` 和 `qwen`。
- [x] `sync --target droid` 将 MCP 服务器写入 Factory 文档记录的 `mcp.json` 格式，而不是保持仅 skill。
- [x] `sync --target codex` 同步 stdio 和远程 MCP 服务器。
- [x] `sync --target all` 仅检测支持同步的工具，并包含新目标。
- [x] Claude 个人 skill 继续作为符号链接，不复制。
- [x] 在合并期间保留现有目标配置中不相关的键。
- [x] 对于同步管理的目标，从 Claude 刷新现有的同名 MCP 条目。
- [x] 不安全的 skill 名称在不删除用户内容的情况下跳过。
- [x] 如果 OpenClaw MCP 同步未经验证，CLI 会发出警告并跳过 OpenClaw 的 MCP 同步，而不是写入发明的格式。

### 非功能需求

- [x] 可能包含密钥的 MCP 配置文件在受支持的地方以限制性权限写入。
- [x] 损坏的目标配置文件会警告并干净恢复。
- [x] 新的同步代码不会在多个地方重复目标检测元数据。
- [x] 远程传输映射是明确的并经过测试，特别是 Qwen 和 Codex。

### 质量门槛

- [x] 为每个新的或升级的提供商添加目标级同步测试。
- [x] 更新 `tests/detect-tools.test.ts` 以应对新的检测规则并移除过时的 cursor 预期。
- [x] 为 `sync --target all` 添加或扩展 CLI 覆盖。
- [x] `bun test` 通过。

## 测试计划

### 单元 / 集成测试

添加或扩展：

- `tests/sync-codex.test.ts`
  - 远程 URL 服务器被发出
  - 保留现有的非托管 TOML 内容
- `tests/sync-droid.test.ts`
  - 写入 `mcp.json`
  - 与现有文件合并
- `tests/sync-windsurf.test.ts`
  - 写入 `mcp_config.json`
  - 合并现有服务器
  - 保留 HTTP/SSE 字段
- `tests/sync-kiro.test.ts`
  - 写入 `settings/mcp.json`
  - 支持用户范围根目录
  - 保留远程服务器
- `tests/sync-qwen.test.ts`
  - 写入 `settings.json`
  - 将远程服务器映射到 `httpUrl`
  - 仅在明确指示时发出旧版 SSE
- `tests/sync-openclaw.test.ts`（如果实现）
  - skill 路径
  - MCP 行为或显式跳过警告

### CLI 测试

扩展 `tests/cli.test.ts` 或添加专注的同步 CLI 覆盖：

- `sync --target windsurf`
- `sync --target kiro`
- `sync --target qwen`
- `sync --target all` 检测新工具主目录
- `sync --target all` 不再显示不支持的 `cursor`

## 风险与缓解

### 风险：本地规范相对于当前提供商文档已过时

影响：

- 仅根据本地文档实现将产生不正确的路径和传输支持。

缓解：

- 在官方 2025-2026 文档/博客文章取代本地规范的地方，将其视为真实来源
- 更新此功能触及的任何明显过时的仓库文档

### 风险：远程 MCP 服务器的传输模糊性

影响：

- Claude 的 `url` 可能在区分 HTTP 与 SSE 的目标上映射不正确。

缓解：

- 在目标推荐 HTTP 的地方优先使用 HTTP
- 仅在 Claude 传输明确时才发出旧版 SSE
- 在映射有损失时发出警告

### 风险：OpenClaw MCP 界面记录不足

影响：

- 写入猜测的 MCP 配置可能会创建损坏或误导性的功能。

缓解：

- 实施期间设置验证门槛
- 如果验证失败，仅发布 OpenClaw skill 同步并将 MCP 记录为后续跟进

### 风险：`sync --target all` 很容易再次偏离同步

影响：

- 未来的提供商被添加到 install/convert 但 sync 遗漏。

缓解：

- 从共享注册表派生同步有效目标和检测
- 添加断言检测和同步目标列表与预期支持名称匹配的测试

## 替代方案

### 1. 仅向 `sync.ts` 添加更多 case

已拒绝：

- 这正是当前偏差发生的原因。

### 2. 直接重用目标写入器

已拒绝：

- 写入器复制目录并发出安装包；
- 同步必须创建 skill 符号链接并仅管理个人配置子集。

### 3. 现在将每个同步目标标准化为用户级输出

为此功能已拒绝：

- 这将改变现有的 `gemini` 和 `copilot` 行为，并将范围扩大到一个迁移项目。

## 文档计划

- 更新 `README.md` 同步部分以列出所有支持的同步目标并指出任何例外。
- 更新 `windsurf`、`kiro` 和 `qwen` 的同步示例。
- 如果 OpenClaw MCP 被跳过，明确记录这一点。
- 如果在实施期间更正了仓库规范，更新 `docs/specs/kiro.md` 以匹配官方当前行为。

## 成功指标

- `sync --target all` 覆盖用户从当前 CLI 合理预期的提供商范围，仅排除缺乏经过验证的 MCP 配置契约的目标。
- 包含一个 stdio 服务器和一个远程服务器的 Claude 配置正确同步到每个记录在案的 MCP 能力提供商。
- 同步期间不删除用户数据。
- 文档和 CLI 帮助不再过度承诺相对于实际行为。

## AI 配对说明

- 将官方提供商文档视为权威来源，优先于较旧的本地笔记，特别是 Kiro 和 Qwen 的传输处理。
- 在合并前让人类审查任何 AI 生成的 MCP 映射代码，因为这些配置文件可能包含密钥，而且容易遗漏有损传输假设。
- 使用实施智能体时，按目标拆分工作，以便可以独立测试每个提供商的配置契约。

## 参考与研究

### 内部参考

- `src/commands/sync.ts:15-125`
- `src/utils/detect-tools.ts:11-46`
- `src/parsers/claude-home.ts:11-64`
- `src/sync/codex.ts:7-92`
- `src/sync/droid.ts:6-21`
- `src/targets/windsurf.ts:13-93`
- `src/targets/kiro.ts:5-93`
- `src/targets/openclaw.ts:6-95`
- `src/targets/qwen.ts:5-64`
- `docs/solutions/adding-converter-target-providers.md:20-32`
- `docs/solutions/adding-converter-target-providers.md:208-214`
- `README.md:89-123`

### 外部参考

- Factory MCP 文档：https://docs.factory.ai/factory-cli/configuration/mcp
- Factory skill 文档：https://docs.factory.ai/cli/configuration/skills
- Windsurf MCP 文档：https://docs.windsurf.com/windsurf/cascade/mcp
- Kiro MCP 概述：https://kiro.dev/blog/unlock-your-development-productivity-with-kiro-and-mcp/
- Kiro 远程 MCP 支持：https://kiro.dev/blog/introducing-remote-mcp/
- Kiro skill 公告：https://kiro.dev/blog/custom-subagents-skills-and-enterprise-controls/
- Qwen 设置文档：https://qwenlm.github.io/qwen-code-docs/en/users/configuration/settings/
- Qwen MCP 文档：https://qwenlm.github.io/qwen-code-docs/en/users/features/mcp/
- Qwen skill 文档：https://qwenlm.github.io/qwen-code-docs/zh/users/features/skills/
- OpenClaw 设置/配置文档：https://docs.openclaw.ai/start/setup
- OpenClaw skill 文档：https://docs.openclaw.ai/skills

## 后续 `/workflows-work` 步骤的实施说明

建议实施顺序：

1. 注册表 + 检测清理
2. codex 远程 MCP + droid MCP
3. windsurf + kiro + qwen 同步模块
4. openclaw 验证和实施或显式警告路径
5. 文档 + 测试
