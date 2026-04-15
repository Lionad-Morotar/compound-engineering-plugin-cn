---
title: claude-permissions-optimizer extract-commands 脚本中的分类错误
category: logic-errors
date: 2026-03-18
severity: high
tags: [security, classification, normalization, permissions, command-extraction, destructive-commands, dcg]
component: claude-permissions-optimizer
symptoms:
  - 危险命令（find -delete, git push -f）被错误推荐为可安全自动允许
  - 安全/常见命令（git blame, gh CLI）在输出中不可见或被错误分类
  - 632 条命令因在规范化之前过滤而被报告为低于阈值噪音
  - git restore -S（安全的取消暂存）被错误标记为红色（破坏性）
---

# claude-permissions-optimizer 中的分类错误

## 问题

claude-permissions-optimizer skill 中的 `extract-commands.mjs` 脚本存在三类错误，同时影响了权限推荐的安全性和用户体验。

**观察到的症状：** 在 200 个会话上运行该 skill 后，有 632 条命令被报告为“低于阈值噪音”——这个数字高得可疑。与 Destructive Command Guard (DCG) 项目交叉核对后，确认了双向的分类缺口。

## 根本原因

### 1. 阈值在规范化之前应用（架构顺序）

最小计数过滤器在**规范化与分组之前**就应用于每条原始命令。同一逻辑命令的数百种变体（例如 `git log --oneline src/foo.ts`、`git log --oneline src/bar.ts`）各自因低于 5 的阈值而被丢弃，尽管它们的规范化形式（`git log *`）总共有 200+ 次使用。

### 2. 规范化扩大了分类范围

安全性分类发生在**原始**命令上，但结果被带到了**规范化**后的模式。`node --version`（通过 `--version$` 正则表达式标记为绿色）会规范化为 dangerously broad 的 `node *`，并继承绿色分类，尽管 `node` 本身是一个黄色层级的基础命令。

### 3. 复合命令分类泄漏

Classify 在整个原始命令字符串上运行，但 normalize 只使用复合链中的第一个命令。因此 `cd /dir && git branch -D feature` 被分类为 RED（来自 `git branch -D` 部分），但规范化为 `cd *`。第二个命令的红色分类泄漏到了第一个命令的模式中，导致 `cd *` 出现在阻止列表中。

### 4. 全局风险标志导致错误碎片化

风险标志（`-f`、`-v`）在规范化期间被全局保留以保持危险变体独立。但 `-f` 在 `git push -f` 中表示“强制”，而在 `grep -f` 中表示“模式文件”；`-v` 在 `docker-compose down -v` 中表示“删除卷”，而在其他地方表示“详细/反转”。全局保留不必要地拆分了绿色模式（`grep -v *` 与 `grep *` 分离），并用错误的风险原因污染了良性模式。

### 5. 允许列表通配符比分类意图更宽泛

带有模式切换标志的命令（`sed -i`、`find -delete`、`ast-grep --rewrite`）在没有该标志时被分类为绿色，但规范化为宽泛模式如 `sed *`。结果产生的允许列表规则 `Bash(sed *)` 也会自动允许破坏性形式，因为 Claude Code 的通配符匹配将 `*` 视为匹配所有内容。对单个命令的分类是正确的，但推荐的模式不安全。

### 6. 分类缺口（通过 DCG 交叉引用发现）

**安全错误（危险命令被分类为绿色）：**
- `find` 无条件进入 `GREEN_BASES` —— `find -delete` 和 `find -exec rm` 被当作安全命令通过
- `git push -f` 正则表达式要求 `-f` 在其他参数之后，漏掉了紧跟在 `push` 后面的 `-f`
- `git restore -S` 被错误标记为红色（前瞻只检查了 `--staged`，没有检查 `-S` 别名）
- `git clean -fd` 正则表达式要求 `f` 在标志组末尾，漏掉了 `-fd`（f 然后 d）
- `git checkout HEAD -- file` 模式不允许 `checkout` 和 `--` 之间有 ref
- `git branch --force` 与 `-D` 一起没有被捕获
- 缺少 RED 模式：`npm unpublish`、`cargo yank`、`dd of=`、`mkfs`、`pip uninstall`、`apt remove/purge`、`brew uninstall`、`git reset --merge`

**用户体验错误（安全命令被错误分类）：**
- `git blame`、`git shortlog` -> unknown（缺少于 GREEN_COMPOUND）
- `git tag -l`、`git stash list/show` -> yellow 而非 green
- `git clone` -> unknown（不在任何 YELLOW 模式中）
- 所有 `gh` CLI 命令 -> unknown（完全没有模式）
- `git restore --staged/-S` -> red 而非 yellow

## 解决方案

### 修复 1：重新排序流水线

先规范化并分组命令，然后将最小计数阈值应用于分组后的总数：

```javascript
// 先将所有非允许命令按规范化模式分组
for (const [command, data] of commands) {
  if (isAllowed(command)) { alreadyCovered++; continue; }
  const pattern = "Bash(" + normalize(command) + ")";
  // ... 按模式分组，合并会话，升级层级
}

// 然后对分组总数应用最小计数过滤
for (const [pattern, data] of patternGroups) {
  if (data.totalCount < minCount) {
    belowThreshold += data.rawCommands.length;
    patternGroups.delete(pattern);
  }
}
```

### 修复 2：分组后安全重新分类

分组后，重新分类规范化模式本身。如果更宽泛的形式映射到更严格的层级，则升级：

```javascript
for (const [pattern, data] of patternGroups) {
  if (data.tier !== "green") continue;
  if (!pattern.includes("*")) continue;
  const cmd = pattern.replace(/^Bash\(|\)$/g, "");
  const { tier, reason } = classify(cmd);
  if (tier === "red") { data.tier = "red"; data.reason = reason; }
  else if (tier === "yellow") { data.tier = "yellow"; }
  else if (tier === "unknown") { data.tier = "unknown"; }
}
```

### 修复 3：Classify 必须与 normalize 的作用域匹配

Classify 现在在检查模式之前，先从复合链（`&&`、`||`、`;`）和管道链中提取第一个命令，与 normalize 的行为一致。管道到 shell（`| bash`）被排除在剥离之外，因为管道本身就是危险所在。

```javascript
function classify(command) {
  const compoundMatch = command.match(/^(.+?)\s*(&&|\|\||;)\s*(.+)$/);
  if (compoundMatch) return classify(compoundMatch[1].trim());
  const pipeMatch = command.match(/^(.+?)\s*\|\s*(.+)$/);
  if (pipeMatch && !/\|\s*(sh|bash|zsh)\b/.test(command)) {
    return classify(pipeMatch[1].trim());
  }
  // ... 仅对第一个命令进行 RED/GREEN/YELLOW 检查
}
```

### 修复 4：上下文相关的风险标志

用上下文系统取代全局 `-f`/`-v` 风险标志。标志仅在它们对特定基础命令有风险时才在规范化期间保留：

```javascript
const CONTEXTUAL_RISK_FLAGS = {
  "-f": new Set(["git", "docker", "rm"]),
  "-v": new Set(["docker", "docker-compose"]),
};

function isRiskFlag(token, base) {
  if (GLOBAL_RISK_FLAGS.has(token)) return true;
  const contexts = CONTEXTUAL_RISK_FLAGS[token];
  if (contexts && base && contexts.has(base)) return true;
  // ...
}
```

风险标志是**展示改进**，而不是安全机制。分类 + 层级升级无论如何都能处理安全。上下文方法防止了绿色模式的碎片化（`grep -v *` 合并到 `grep *`），同时让危险变体在阻止列表中保持可见（`git push -f *` 与 `git push *` 保持分离）。

带有模式切换标志的命令（`sed -i`、`ast-grep --rewrite`）通过专门的规范化规则处理，因为它们的安全形式和危险形式需要完全不同的分类。

### 修复 5：模式保留规范化

带有模式切换标志的命令获得专门的规范化规则，保留安全/危险模式标志，产生足够窄的安全推荐模式：

```javascript
// sed: 保留模式标志
if (/^sed\s/.test(command)) {
  if (/\s-i\b/.test(command)) return "sed -i *";
  const sedFlag = command.match(/^sed\s+(-[a-zA-Z])\s/);
  return sedFlag ? "sed " + sedFlag[1] + " *" : "sed *";
}

// find: 保留谓词/动作标志
if (/^find\s/.test(command)) {
  if (/\s-delete\b/.test(command)) return "find -delete *";
  if (/\s-exec\s/.test(command)) return "find -exec *";
  const findFlag = command.match(/\s(-(?:name|type|path|iname))\s/);
  return findFlag ? "find " + findFlag[1] + " *" : "find *";
}
```

GREEN_COMPOUND 然后匹配窄的规范化形式：

```javascript
/^sed\s+-(?!i\b)[a-zA-Z]\s/   // sed -n *, sed -e *（不是 sed -i *）
/^find\s+-(?:name|type|path|iname)\s/  // find -name *, find -type *
/^(ast-grep|sg)\b(?!.*--rewrite)/      // ast-grep *（不是 ast-grep --rewrite *）
```

没有模式标志的裸形式（`sed *`、`find *`）落入 yellow/unknown，因为 `Bash(sed *)` 会匹配破坏性变体。

### 修复 6：修补分类缺口

关键正则修复：

```javascript
// find: 从 GREEN_BASES 中移除；破坏性形式由 RED 捕获
{ test: /\bfind\b.*\s-delete\b/, reason: "find -delete permanently removes files" },
{ test: /\bfind\b.*\s-exec\s+rm\b/, reason: "find -exec rm permanently removes files" },
// 安全的 find 通过 GREEN_COMPOUND:
/^find\b(?!.*(-delete|-exec))/

// git push -f: 在任何位置捕获 -f
{ test: /git\s+(?:\S+\s+)*push\s+.*-f\b/ },
{ test: /git\s+(?:\S+\s+)*push\s+-f\b/ },

// git restore: 将 --staged 和 -S 都从 red 中排除
{ test: /git\s+restore\s+(?!.*(-S\b|--staged\b))/ },
// 并为安全形式添加 yellow 模式：
/^git\s+restore\s+.*(-S\b|--staged\b)/

// git clean: 在组合标志中的任何位置匹配 f
{ test: /git\s+clean\s+.*(-[a-z]*f[a-z]*\b|--force\b)/ },

// git branch: 同时捕获 -D 和 --force
{ test: /git\s+branch\s+.*(-D\b|--force\b)/ },
```

安全命令的新 GREEN_COMPOUND 模式：

```javascript
/^git\s+(status|log|diff|show|blame|shortlog|...)\b/  // 添加了 blame, shortlog
/^git\s+tag\s+(-l\b|--list\b)/                         // 标签列表
/^git\s+stash\s+(list|show)\b/                          // stash 只读
/^gh\s+(pr|issue|run)\s+(view|list|status|diff|checks)\b/  // gh 只读
/^gh\s+repo\s+(view|list|clone)\b/
/^gh\s+api\b/
```

新的 YELLOW_COMPOUND 模式：

```javascript
/^git\s+(...|clone)\b/           // 添加了 clone
/^gh\s+(pr|issue)\s+(create|edit|comment|close|reopen|merge)\b/  // gh 写入操作
```

## 验证

- 构建了包含 70+ 条命令的测试套件，覆盖双向（危险和安全）
- 与 DCG 规则包交叉核对：core/git、core/filesystem、package_managers
- 最终结果：0 条危险命令被分类为绿色，0 条安全命令被错误分类
- 仓库测试套件：344 个测试通过

## 预防策略

### 流水线顺序是架构不变量

正确的流水线顺序是：

```
filter(allowlist) -> normalize -> group -> threshold -> re-classify(normalized) -> output
```

对包含通配符的规范化模式进行重新分类的分组后安全检查是承重结构。它绝不能被移除或移动到分组步骤之前。

### 允许列表模式是产品，而不是分类本身

该 skill 的输出是像 `Bash(sed *)` 这样的允许列表通配符，而不是安全层级。分类决定是否推荐某个模式，但模式本身必须安全到可以自动允许。这产生了一个关键约束：**改变安全性画像的模式切换标志命令需要保留安全模式标志的规范化**，这样产生的通配符就无法匹配破坏性形式。

示例：`sed -n 's/foo/bar/' file` 是只读且安全的。但将其规范化为 `sed *` 会产生 `Bash(sed *)`，而它也会匹配 `sed -i 's/foo/bar/' file`（破坏性的原地编辑）。修复方法是模式保留规范化：`sed -n *` 产生 `Bash(sed -n *)`，足够窄，是安全的。

这适用于任何标志改变安全性画像的命令：
- `sed -n *`（绿色）vs `sed -i *`（红色）—— `-n` 是只读的，`-i` 是原地编辑
- `find -name *`（绿色）vs `find -delete *`（红色）—— `-name` 是谓词，`-delete` 删除文件
- `ast-grep *`（绿色）vs `ast-grep --rewrite *`（红色）—— 默认是搜索，`--rewrite` 修改文件

这些命令不应该放入 `GREEN_BASES`（它会产生 blanket `X *` 模式）。它们需要保留模式标志的专门规范化规则，以及匹配更窄规范化形式的 `GREEN_COMPOUND` 模式。

### GREEN_BASES 需要无破坏性子命令的证明

在将任何命令添加到 `GREEN_BASES` 之前，验证它没有破坏性标志或模式。如有疑问，使用带有显式负向前瞻的 `GREEN_COMPOUND`。永远不应该出现在 `GREEN_BASES` 中的命令：`find`、`xargs`、`sed`、`awk`、`curl`、`wget`。

### 正则表达式负向前瞻必须枚举所有标志别名

每个标志排除必须同时覆盖长形式和短形式。对于 git，查阅每个子命令的 `git <subcmd> --help`。示例：`(?!.*(-S\b|--staged\b))` 而不仅仅是 `(?!.*--staged\b)`。

### Classify 和 normalize 必须在相同作用域上操作

如果 normalize 从复合链中提取第一个命令，classify 也必须这样做。否则，一个危险的第二个命令（`git branch -D`）会污染第一个命令的模式（`cd *`）。未来对 normalize 作用域逻辑的任何更改都必须在 classify 中镜像。

### 风险标志是上下文相关的，不是全局的

像 `-f` 和 `-v` 这样的短标志对不同命令意味着不同的事情。将短标志添加到 `GLOBAL_RISK_FLAGS` 会碎片化每个无辜使用它的绿色命令。使用带有显式基础命令集合的 `CONTEXTUAL_RISK_FLAGS`。对于标志完全改变安全性画像的命令（`sed -i`、`ast-grep --rewrite`），使用专门的规范化规则而不是风险标志。

### GREEN_BASES 必须排除在智能体上下文中无用的命令

像 `cd` 和 `cal` 这样的命令在技术上是安全的，但作为智能体上下文中的独立允许列表规则毫无用处（shell 状态不会持久，新奇命令从未被使用）。包含它们会在推荐中制造噪音。在添加到 GREEN_BASES 之前，先问：用户真的会从允许列表中的 `Bash(X *)` 受益吗？

### RISK_FLAGS 必须与 RED_PATTERNS 保持同步

`RED_PATTERNS` 正则表达式中的每个标志都必须在 `GLOBAL_RISK_FLAGS` 或 `CONTEXTUAL_RISK_FLAGS` 中有对应的条目，以便规范化保留它。

## 外部引用

### Destructive Command Guard (DCG)

**仓库：** https://github.com/Dicklesworthstone/destructive_command_guard

DCG 是一个基于 Rust 的安全钩子，拥有 49+ 个模块化安全包，用于分类破坏性命令。其基于包的架构很好地映射到分类器的规则部分：

| DCG Pack | 分类器部分 |
|---|---|
| `core/filesystem` | RED_PATTERNS（rm、find -delete、chmod、chown） |
| `core/git` | RED_PATTERNS（force push、reset --hard、clean -f、filter-branch） |
| `strict_git` | 额外的 git 模式（rebase、amend、worktree remove） |
| `package_managers` | RED_PATTERNS（publish、unpublish、uninstall） |
| `system` | RED_PATTERNS（sudo、reboot、kill -9、dd、mkfs） |
| `containers` | RED_PATTERNS（--privileged、system prune、volume rm） |

DCG 的规则包是验证分类器完整性的金矿。在添加新命令类别或修改规则时，交叉引用对应的 DCG 包。尚未完全交叉引用的关键包：`database`、`kubernetes`、`cloud`、`infrastructure`、`secrets`。

DCG 还展示了值得学习的智能检测模式：
- 扫描 heredoc 和内联脚本（`python -c`、`bash -c`）
- 上下文感知（不会阻止字符串字面量中的 `grep "rm -rf"`）
- 显式安全列出临时目录操作（`rm -rf /tmp/*`）

## 相关文档

- [script-first skill architecture](./script-first-skill-architecture.md) —— 记录了该 skill 使用的架构模式；分类错误凸显了 script-first 方法中的边缘情况
- [Compound refresh skill improvements](./compound-refresh-skill-improvements.md) —— 相关的 skill 维护模式

## 测试建议

未来的工作应添加一个专门的分类测试套件，覆盖：

1. **红色边界测试：** 每个 RED_PATTERNS 条目都包含正向匹配和安全变体
2. **绿色边界测试：** 每个 GREEN_BASES/COMPOUND 都包含破坏性标志变体
3. **规范化安全测试：** 验证 `classify(normalize(cmd))` 永远不会返回比 `classify(cmd)` 更低的层级
4. **DCG 交叉引用测试：** 每个 DCG 包规则一个数据驱动测试条目，断言 never-green
5. **宽泛审计：** 对于每个绿色规则，生成带有破坏性标志的变体并断言它们不是绿色
6. **复合命令测试：** 验证 `cd /dir && git branch -D feat` 被分类为绿色（cd），而不是红色
7. **上下文标志测试：** 验证 `grep -v pattern` 规范化为 `grep *`（而不是 `grep -v *`），而 `docker-compose down -v` 保留 `-v`
8. **允许列表安全测试：** 对于每个包含 `*` 的绿色模式，验证该通配符无法匹配已知的破坏性变体（例如 `Bash(sed -n *)` 必须不匹配 `sed -i`）
