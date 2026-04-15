# 构建智能体友好的 CLI：实用原则

CLI 天然适合智能体——文本输入、文本输出、可组合。对于大多数面向开发者的智能体工作，它们也比 MCP 更实用：大语言模型已经从训练数据中了解了常见 CLI 工具，因此没有 schema 开销。一个 MCP 服务器在回答问题之前，可能仅加载其工具定义就要消耗数万个 token，而一次 CLI 调用只花费命令本身及其输出的成本。当智能体需要按用户授权和结构化治理时，MCP 的复杂性才物有所值；但对于开发者日常构建和使用的工具，一个设计良好的 CLI 更快、更便宜、更可靠。

但细节仍然会让智能体绊倒：它们无法回答的交互式提示、没有示例的帮助页面、只说"无效输入"再无其他的错误信息、把有用数据埋在格式中的输出。随着智能体真正成为开发者工具的使用者，CLI 设计需要明确考虑它们。

本指南将 Anthropic 的工具设计指导、Command Line Interface Guidelines 项目、CLI-Anything 以及实践经验中的观点综合为**7 条实用原则**，用于评估一个 CLI 是仅仅能被智能体使用，还是真正为它们优化过。

这不是一份通用的 CLI 风格指南。它是为打算与 AI 智能体良好协作的 CLI 而设计的评分标准。

---

## 如何使用本评分标准

本指南有意带有观点，但**不是非黑即白的通过/失败**。

使用每条发现将 CLI 分为三个等级：

| 等级 | 含义 | 对智能体的典型影响 |
|---|---|---|
| 阻塞项 (Blocker) | 阻止可靠的智能体使用 | 挂起、需要人工干预，或使输出难以恢复 |
| 摩擦项 (Friction) | 智能体可以使用，但效率低或不可靠 | 更多重试、浪费 token、脆弱的解析、额外的工具调用 |
| 优化项 (Optimization) | 提高速度、成本和鲁棒性 | 更好的智能体吞吐量、更低的 token 成本、更少的纠正循环 |

在实践中，你应该按**命令类型**而非仅在 CLI 层面进行评估：

| 命令类型 | 最重要的原则 |
|---|---|
| 读取/查询命令 | 结构化输出、有界输出、可组合性 |
| 变更命令 | 非交互式执行、可操作的错误、安全性、尽可能幂等 |
| 流式/日志命令 | 过滤、截断控制、干净的 stderr/stdout 行为 |
| 交互式/引导命令 | 自动化逃生舱、`--no-input`、可脚本化的替代方案 |
| 批量/导出命令 | 分页、范围选择、机器可读的输出 |

这让评分标准保持实用性。例如，幂等性对许多变更命令至关重要，但不是每个 `tail -f` 风格的命令都需要满足它。

---

## 7 条原则

| # | 原则 | 重要性 |
|---|-----------|---------------|
| 1 | 自动化路径默认非交互式 | 智能体无法可靠地回答提示或导航 TUI 流程 |
| 2 | 结构化、可解析的输出 | 智能体需要稳定的数据契约，而不是展示性格式 |
| 3 | 渐进式帮助发现 | 智能体增量探索工具，并从具体示例中受益 |
| 4 | 快速失败并提供可操作的错误 | 当错误准确告诉智能体如何纠正时，它们能很好地恢复 |
| 5 | 安全的重试和显式的变更边界 | 智能体会重试、恢复和继续；命令不能让它变得危险 |
| 6 | 可组合且可预测的命令结构 | 智能体链接命令，并依赖一致的功能 |
| 7 | 有界、高信号量的响应 | 额外输出消耗上下文、时间和工具预算 |

---

## 1. 自动化路径默认非交互式

**原则：** 任何智能体可能合理自动化的命令都应该可以在没有提示的情况下调用。交互模式仍然可以存在，但它应该是一个便利层，而不是唯一路径。

这一原则得到了 CLI Guidelines 项目的强有力支持：如果 stdin 不是 TTY，命令就不应该提示，而 `--no-input` 应该完全禁用提示。从智能体工具指导中得出的更广泛推论也很简单：需要暂停等待人工干预的工具不适合自主执行。

**良好实践示例：**

```bash
# 人类在终端（检测到 TTY）—— 提示填充缺失的输入
$ blog-cli publish
? Status? (use arrow keys)
    draft
  > published
    scheduled
? Status? published
? Path to content: my-post.md
Published "My Post" to personal

# 智能体或脚本（无 TTY，或 --no-input）—— 仅使用 flag，无提示
$ blog-cli publish --content my-post.md --yes
Published "My Post" to personal (post_id: post_8k3m)
```

- `Blocker`：常见的自动化命令无法在没有提示的情况下运行
- `Friction`：某些提示可以绕过，但行为在不同子命令之间不一致
- `Optimization`：每个自动化路径都支持显式 flag 和全局非交互模式

推荐特性：

- 支持 `--no-input` 或 `--non-interactive`
- 检测 TTY 与非 TTY，当 stdin 不是交互式时绝不提示
- 在适当时支持 `--yes` / `--force` 以绕过确认
- 通过 flag、文件或 stdin 接受结构化输入

**评估目标：** 验证命令在非交互式执行中永远不会挂起等待输入。

**一个实用检查（POSIX shell + Python 3 示例）：**

```bash
python3 - <<'PY'
import subprocess, sys

cmd = ["blog-cli", "publish", "--content", "my-post.md"]
try:
    result = subprocess.run(
        cmd,
        stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        timeout=10,
    )
    print("exit:", result.returncode)
    print("PASS: command exited without hanging")
except subprocess.TimeoutExpired:
    print("FAIL: command hung waiting for input")
    sys.exit(1)
PY
```

根据你的环境调整机制。重要的是测试目的：**分离 stdin 并强制执行超时**。

---

## 2. 结构化、可解析的输出

**原则：** 返回数据的命令应该暴露稳定的机器可读表示和可预测的过程语义。

Anthropic 明确建议从工具返回有意义的上下文，并优化工具响应以提高 token 效率。CLIG 明确建议 `--json`、干净的 stdout/stderr 分离，以及在非 TTY 上下文中抑制展示性格式化。本文档将这些指导扩展为针对智能体使用的 CLI 评估规则。

**良好实践示例：**

```bash
# 人类可读
$ blog-cli publish --content my-post.md
Published "My Post" to personal
URL: https://personal.blog.dev/my-post
Post ID: post_8k3m

# 机器可读
$ blog-cli publish --content my-post.md --json
{"title":"My Post","url":"https://personal.blog.dev/my-post","post_id":"post_8k3m","status":"published"}
```

- `Blocker`：输出只有散文、表格或 ANSI 重度格式化，没有稳定的解析路径
- `Friction`：某些命令支持结构化输出，但覆盖不一致或 stderr/stdout 混合
- `Optimization`：所有承载数据的命令都暴露稳定的机器可读模式，并包含有用的标识符

推荐特性：

- 在承载数据的命令上支持 `--json` 或其他明确记录的机器可读格式
- 使用退出码 `0` 表示成功，非零表示失败
- 将结果数据写入 stdout，将诊断/日志/错误写入 stderr
- 返回有意义的字段，如名称、URL、状态和 ID
- 当未连接到 TTY 时，抑制颜色、旋转器和装饰性输出

**评估目标：** 验证结构化输出是有效的、足够稳定以解析的，并且与诊断信息 cleanly 分离。

**一个实用检查（POSIX shell + Python 3 示例）：**

```bash
blog-cli publish --content my-post.md --json 2>stderr.txt | python3 -c '
import json, sys
data = json.load(sys.stdin)
required = ["title", "url", "post_id", "status"]
missing = [field for field in required if field not in data]
sys.exit(1 if missing else 0)
'
echo "json-valid: $?"
test ! -s stderr.txt
echo "stderr-empty-on-success: $?"
rm -f stderr.txt
```

---

## 3. 渐进式帮助发现

**原则：** 智能体很少从一份庞大的文档中学习 CLI。它们会先探测顶层帮助，然后是子命令帮助，再是示例。帮助应该支持这种工作流。

CLIG 直接建议简洁的帮助、示例、子命令帮助以及链接到更深入的文档。Anthropic 另外表明，精确的工具描述和示例能实质性地改善工具使用行为。这里的推论是，CLI 帮助应该被设计成分层的运行时文档。

**良好实践示例：**

```bash
$ blog-cli --help
Usage: blog-cli <command>

Commands:
  publish     Publish content
  posts       List and manage posts

$ blog-cli publish --help
Publish a markdown file to your blog.

Options:
  --content   Path to markdown file
  --status    Post status (draft, published, scheduled; default: published)
  --yes       Skip confirmation prompt
  --json      Output as JSON
  --dry-run   Preview without publishing

Examples:
  blog-cli publish --content my-post.md
  blog-cli publish --content my-post.md --status draft
  blog-cli publish --content my-post.md --dry-run
```

- `Blocker`：子命令难以发现，或 `--help` 缺失/不完整
- `Friction`：帮助存在但缺少具体的调用模式或必需参数指导
- `Optimization`：帮助是分层的、简洁的、示例驱动的，并在需要时指向更深入的文档

推荐特性：

- 顶层帮助清晰列出命令
- 子命令帮助包含概要、必需输入、关键 flag 和至少一个非平凡命令的具体示例
- 常用 flag 显示在顶部附近
- 在有帮助时从帮助链接到更深入的文档

**评估目标：** 验证智能体可以在不离开 CLI 或阅读源代码的情况下发现如何调用命令。

**一个比 `grep example` 更好的检查：**

对于每个重要的子命令，检查帮助是否包含以下全部四项：

1. 一行目的说明
2. 一个具体的调用模式
3. 必需参数或必需 flag
4. 最重要的修饰符或安全 flag

如果缺少其中一项，视为 `Friction`。如果缺少多项，视为可发现性的 `Blocker`。

---

## 4. 快速失败并提供可操作的错误

**原则：** 当命令失败时，错误应该帮助智能体修复下一次尝试。

这直接得到了 Anthropic 指导的支持：错误响应应该传达具体的、可操作的改进，而不是不透明的代码或 traceback。CLIG 也建议清晰的错误处理和简洁的输出。

**良好实践示例：**

```bash
# 糟糕
$ blog-cli publish
Error: missing required arguments

# 更好
$ blog-cli publish
Error: --content is required.
Usage: blog-cli publish --content <file> [--status <status>]
Available statuses: draft, published, scheduled
Example: blog-cli publish --content my-post.md
```

- `Blocker`：失败含糊、静默或埋在 stack trace 中
- `Friction`：错误提到了什么失败，但没有说明如何纠正
- `Optimization`：错误包含纠正路径、有效值和附近的示例

推荐特性：

- 包含正确的语法或使用模式
- 当验证失败时建议有效值
- 尽早验证，在副作用发生之前
- 默认情况下优先选择可操作的文本而不是原始 traceback

**评估目标：** 验证一次失败的调用能告诉下一个调用者如何成功。

**一个实用检查：**

```bash
error_output=$(blog-cli publish 2>&1 >/dev/null)
exit_code=$?
printf '%s\n' "$error_output"
echo "exit=$exit_code"
```

根据以下问题评估错误：

- 它说明了什么错误吗？
- 它展示了正确的调用形式吗？
- 它建议了有效值或下一步吗？

如果只有第一个问题的答案是肯定的，那通常是 `Friction`，而不是 `Optimization`。

---

## 5. 安全的重试和显式的变更边界

**原则：** 智能体会重试、恢复，有时会重放命令。变更命令应尽可能让这变得安全，而危险的变更应该是显式的。

本节有意稍微超越了来源。Anthropic 强调清晰的边界、谨慎的工具选择和对破坏性工具的注释；CLIG 强调确认、`--force` 和 `--dry-run`。从智能体就绪的角度来看，实际的综合是：重试必须足够安全，以至于自动化不是鲁莽的。

**良好实践示例：**

```bash
# 重复相同的命令不会产生重复的工作
$ blog-cli publish --content my-post.md
Published "My Post" to personal (post_id: post_8k3m)

$ blog-cli publish --content my-post.md
Already published "My Post" to personal, no changes (post_id: post_8k3m)

# 危险的变更是显式的
$ blog-cli posts delete --slug my-post --confirm
```

- `Blocker`：重试变更命令很容易在没有任何警告的情况下重复或损坏状态
- `Friction`：破坏性命令可脚本化，但提供的预览或状态反馈很少
- `Optimization`：在可行的情况下重试是安全的，破坏意图是显式和可检查的

推荐特性：

- 在可行的重大变更上提供 `--dry-run`
- 对危险操作使用显式的破坏性 flag
- 在成功输出中返回足够的状态以验证发生了什么
- 当领域允许时，使重复应用成为无操作或明确可检测的

重要的范围说明：

- 对于 **create/update/deploy/apply** 命令，幂等性或重复检测通常具有高价值
- 对于 **append/send/trigger/run-now** 命令，精确的幂等性可能是不可能的；在这些情况下，CLI 至少应该使变更边界显式化并返回审计友好的标识符

**评估目标：** 验证重试或重新运行命令不会出人意料地危险。

**实用检查：**

- 运行两次相同低风险的变更命令并比较结果
- 检查破坏性命令是否暴露预览、确认绕过或显式危险的功能
- 检查成功输出是否包含让智能体确定是否重复工作的标识符

---

## 6. 可组合且可预测的命令结构

**原则：** 智能体通过链接命令来解决任务。它们受益于接受 stdin、产生干净 stdout 并使用可预测命名和子命令结构的 CLI。

CLIG 强烈支持组合：支持 stdin/stdout、`-` 用于管道、干净的 stderr 分离，以及尽可能与顺序无关的参数处理。Anthropic 另外建议选择经过深思熟虑的可组合工具，而不是强迫智能体经历许多低级步骤。用于 CLI 评估的实际综合是一致性加可管道化。

**良好实践示例：**

```bash
cat posts.json | blog-cli posts import --stdin
blog-cli posts list --json | blog-cli posts validate --stdin
blog-cli posts list --status draft --limit 5 --json | jq -r '.[].title'
```

- `Blocker`：命令无法参与管道，或调用结构不一致
- `Friction`：某些命令可管道化，但命名和结构变化不可预测
- `Optimization`：CLI 易于链接，因为输入、输出和子命令模式是规则的

推荐特性：

- 当这实质上有助于自动化时，通过 flag、文件或 stdin 接受输入
- 当涉及文件路径时，支持 `-` 作为 stdin/stdout 别名
- 在相关资源之间保持命令结构一致
- 对于模糊的多字段操作优先使用 flag；将位置参数保留给熟悉的常规情况
- 避免要求用户记住 flag 和子命令的任意排序规则

**评估目标：** 验证命令可以在没有脆弱适配器或特殊情况知识的情况下链接。

**实用检查：**

- 当输入逻辑上来自另一个命令时，命令能否消费 stdin 或 `-`？
- 数据命令的输出能否在不剥离日志或 ANSI 代码的情况下管道传输到另一个工具？
- 相关命令是否使用相似的动词/资源模式？

这是一个比要求每个 CLI 都使用特定语法（如 `resource verb`）更好的评估维度。

---

## 7. 有界、高信号量的响应

**原则：** 智能体为每一行额外输出支付真实成本。大输出有时是合理的，但 CLI 应该让狭窄、相关的响应成为默认路径。

这直接符合 Anthropic 的 token 效率指导：对大响应使用分页、过滤、截断和合理的默认值，并引导智能体使用缩窄策略。本文档为 CLI 增加了一个实用的优化立场：一个命令可能可用，但仍然浪费。

**良好实践示例：**

```bash
# 宽泛但有界
$ blog-cli posts list --limit 25
Showing 25 of 312 posts
To narrow results: blog-cli posts list --status published --since 7d --limit 10

# 更精确
$ blog-cli posts list --tag javascript --status published --since 30d --limit 10 --json
```

- `Blocker`：常规查询命令默认转储大量输出，没有缩窄控制
- `Friction`：缩窄存在，但默认值太宽泛或截断没有提供指导
- `Optimization`：默认值是有界的，过滤器是明显的，截断教会了下一个更好的查询

推荐特性：

- 对潜在大的结果集支持过滤、分页、范围选择和限制
- 在有帮助的地方提供简洁与详细响应模式
- 截断时，解释如何缩窄或分页查询
- 在原始细节之前返回语义标识符和摘要

关于阈值：

- 默认响应在几百行以内通常是对智能体的强优化
- 如果命令本质上是面向导出的或数据量是固有的，更大的默认值不一定是错误的
- 对于评估，优先问默认值是否**与常见任务成比例**，而不是将任何固定行数视为硬性失败

**评估目标：** 验证智能体可以在不首先为不必要的数据转储付费的情况下获得相关答案。

**实用检查：**

- 比较默认输出与过滤输出，检查缩窄是否实质性地减少了体积
- 检查命令是否暴露 `--limit`、过滤器、时间边界、选择器或分页
- 如果默认输出很大，检查命令是否明确是导出/批量命令，而不是常规查询界面

作为启发式方法，将默认输出超过大约 500 行视为可能的 `Friction` 信号，除非命令明确是面向批量的并且有文档说明。

---

## 快速评估检查清单

使用它来快速评估 CLI，而不假装每个问题都是二元的：

| # | 检查 | 你在测试什么 | 缺失时的典型严重程度 |
|---|-------|----------------------|-----------------------------|
| 1 | 非交互式路径 | 命令能否在 stdin 分离且无提示的情况下运行？ | `Blocker` |
| 2 | 结构化输出 | 智能体能否在不抓取散文的情况下获得机器可读输出？ | `Blocker` 或 `Friction` |
| 3 | 可发现的帮助 | 智能体能否仅从 `--help` 找到调用形式？ | `Friction` |
| 4 | 可操作的错误 | 失败是否教会了下一次正确的调用？ | `Friction` |
| 5 | 安全的变更边界 | 重试、破坏性操作和预览是否被显式处理？ | `Blocker` 或 `Friction` |
| 6 | 组合性 | 命令能否干净地参与管道？ | `Friction` |
| 7 | 有界输出 | 默认值是否合理适用于常见的智能体任务？ | `Friction` 或 `Optimization` |

---

## 推荐的评估流程

在评估真实 CLI 时，按以下顺序进行：

1. 按类型选择代表性命令：一个读取命令、一个变更命令、一个批量/日志命令，以及任何有意交互式的工作流。
2. 首先检查自动化阻塞项：提示、无法使用的帮助、纯散文输出、混合的 stdout/stderr。
3. 接下来检查恢复质量：错误消息、验证、稳定的标识符、可重复性。
4. 最后检查优化：缩窄默认值、简洁模式、一致的结构、可管道化。

这避免了在确认智能体能否使用 CLI 之前，因缺失优化而过度惩罚它。

---

## 来源

### 主要来源

- [Writing effective tools for agents — Anthropic Engineering](https://www.anthropic.com/engineering/writing-tools-for-agents) — 关于有意义的上下文、token 效率、可操作的错误和评估驱动优化的工具设计指导的主要来源。
- [Command Line Interface Guidelines](https://clig.dev/) — 关于帮助、stdout/stderr 分离、交互性、参数/flag 和可组合性的 CLI 行为的主要来源。
- [CLI-Anything](https://clianything.org/) — 强调自描述、可组合性、JSON 输出和确定性行为的有用的智能体-CLI 参考点。最好被视为实践者框架，而非标准来源。

### 额外参考

- [Why CLI is the New MCP — OneUptime](https://oneuptime.com/blog/post/2026-02-03-cli-is-the-new-mcp/view) — 关于为什么 CLI 仍然是一个强大的智能体集成界面的观点性生态系统评论。
- [How to Write a Good Spec for AI Agents — Addy Osmani](https://addyosmani.com/blog/good-spec/) — 与分层文档和上下文预算相关，但不是 CLI 特定指导的主要来源。
