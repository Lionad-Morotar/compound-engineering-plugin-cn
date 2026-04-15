# OpenCode 规范（Config、Agents、Plugins）

最后验证时间：2026-01-21

## 主要来源

```
https://opencode.ai/docs/config
https://opencode.ai/docs/tools
https://opencode.ai/docs/permissions
https://opencode.ai/docs/plugins/
https://opencode.ai/docs/agents/
https://opencode.ai/config.json
```

## 配置文件与优先级

- OpenCode 支持 JSON 和 JSONC 配置。citeturn10view0
- 配置源是合并（而非替换）的，优先级顺序为 remote → global → custom → project → `.opencode` 目录 → inline 覆盖。citeturn10view0
- 全局配置存储在 `~/.config/opencode/opencode.json`，项目配置在项目根目录的 `opencode.json`。citeturn10view0
- 可通过 `OPENCODE_CONFIG` 和 `OPENCODE_CONFIG_DIR` 提供自定义配置文件和目录。citeturn10view0
- `.opencode` 和 `~/.config/opencode` 目录使用复数子目录名（`agents/`、`commands/`、`modes/`、`plugins/`、`skills/`、`tools/`、`themes/`），但单数名称也向后兼容。citeturn10view0

## 核心配置键

- `model` 和 `small_model` 设置主模型和轻量模型；`provider` 配置提供商选项。citeturn10view0
- `tools` 仍受支持但已弃用；permissions 现在是规范的控制面。citeturn1search0
- `permission` 控制工具审批，可全局或按工具配置，包括基于模式的规则。citeturn1search0
- `mcp`、`instructions` 和 `disabled_providers` 是受支持的配置节。citeturn1search5
- `plugin` 可以列出启动时加载的 npm 包。citeturn1search2

## 工具

- OpenCode 内置了多种工具，permissions 决定每个工具是自动运行、需要审批还是被拒绝。citeturn1search3turn1search0
- 工具默认启用；permissions 提供门控机制。citeturn1search3

## 权限

- 权限解析为 `allow`、`ask` 或 `deny`，可全局或按工具配置，支持基于模式的规则。citeturn1search0
- 默认是宽松的，特殊案例如读取 `.env` 文件。citeturn1search0
- 智能体级别的权限覆盖全局 permission 块。citeturn1search1turn1search0

## 智能体

- 智能体可以在 `opencode.json` 中配置，或以 markdown 文件形式放在 `~/.config/opencode/agents/` 或 `.opencode/agents/` 中。citeturn1search1turn10view0
- 智能体配置支持 `mode`、`model`、`temperature`、`tools` 和 `permission`，且智能体配置覆盖全局设置。citeturn1search1
- 模型 ID 使用 `provider/model-id` 格式。citeturn1search1

## 插件与事件

- 本地插件从 `.opencode/plugin/`（项目级）和 `~/.config/opencode/plugin/`（全局级）加载。npm 插件可以在 `opencode.json` 的 `plugin` 中列出。citeturn1search2
- 插件按定义的顺序跨配置和插件目录加载。citeturn1search2
- 插件导出一个返回事件处理器映射的函数；插件文档列出了支持的事件类别。citeturn1search2

## 本仓库的注意事项

- 配置文档描述的是复数子目录名，而插件文档使用的是 `.opencode/plugin/`。这意味着单数路径仍被接受以向后兼容，但复数路径是规范结构。citeturn10view0turn1search2
