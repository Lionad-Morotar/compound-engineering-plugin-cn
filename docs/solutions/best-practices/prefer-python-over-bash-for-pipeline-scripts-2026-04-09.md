---
title: "多步管道脚本优先使用 Python 而非 bash"
date: 2026-04-09
category: best-practices
module: "skill 脚本 / ce-demo-reel"
problem_type: best_practice
component: tooling
severity: medium
applies_when:
  - 脚本编排 2+ 个外部 CLI 工具（ffmpeg、curl、silicon、vhs）
  - 脚本需要在工具失败时具备重试逻辑或优雅降级
  - 脚本将在默认使用 bash 3.2 的 macOS 上运行
  - 脚本需要从非 shell 测试运行器（Bun、Jest、pytest）进行测试
  - 脚本具有条件性失败路径，其中一些错误应被捕获，另一些应中止
tags:
  - bash-vs-python
  - pipeline-scripts
  - skill-scripting
  - set-e-footguns
  - error-handling
  - ce-demo-reel
---

# 多步管道脚本优先使用 Python 而非 bash

## 背景

在构建 `ce-demo-reel` skill 时，初始实现使用 bash 脚本（`capture-evidence.sh`）来编排 ffmpeg 拼接、帧归一化和 catbox.moe 上传。在 4 轮审查中，该脚本遇到了 4 个不同的 bug 类别，这些 bug 是 bash 执行模型固有的，而不仅仅是简单的编码错误。

## 指导

对于编排多个 CLI 工具并需要错误处理的智能体管道脚本，请使用 Python。Bash 的 `set -euo pipefail` 适用于简单的顺序脚本，但当你需要受控失败路径时，它会变成陷阱。

**Python subprocess 模型（显式错误处理）：**
```python
result = subprocess.run(
    ["curl", "-s", "-F", f"fileToUpload=@{file_path}", url],
    capture_output=True, text=True, timeout=30, check=False
)
if result.returncode != 0:
    # 重试逻辑正常运行
    attempts += 1
    continue
```

**Python 超时处理（显式捕获）：**
```python
try:
    result = subprocess.run(cmd, timeout=60)
except subprocess.TimeoutExpired:
    # 受控失败，不是崩溃
    return subprocess.CompletedProcess(cmd, returncode=1, stdout="", stderr="Timed out")
```

**Bash 等效写法（陷阱）：**
```bash
set -euo pipefail

# 在重试逻辑运行之前退出整个脚本
url=$(curl -s -F "fileToUpload=@${file}" "$endpoint")
# 在 curl 失败时永远不会执行到这里

# 变通方案：在每一行可能失败的代码后加 || true
url=$(curl -s -F "fileToUpload=@${file}" "$endpoint") || true
# 可行但脆弱且容易忘记
```

## 为什么这很重要

智能体管道脚本运行在 skill 作者无法控制的环境中：不同的 macOS 版本（bash 3.2 vs 5.x）、CI 容器、worktree。每个 bash 可移植性问题都需要一个非显而易见的变通方案，审查者必须能发现。Python 的 subprocess 模型使错误处理显式化且可测试，而不是隐式且版本依赖的。

发现的 4 个 bug 并不罕见。它们是使用 bash 编写超出其最佳适用范围脚本的必然后果。

## 何时应用

在以下情况使用 Python：
- 脚本编排 2+ 个外部 CLI 工具
- 脚本需要在工具失败时具备重试逻辑或优雅降级
- 脚本将在默认使用 bash 3.2 的 macOS 上运行
- 脚本需要从非 shell 测试运行器进行测试
- 脚本包含超过 ~3 个子命令

在以下情况 bash 仍然是正确选择：
- 简单的顺序脚本，无需错误恢复（set -e 足够）
- 单个工具的一行包装器
- 仅使用 POSIX 特性且无需数组操作的脚本
- Git hooks 和 CI 步骤，其中唯一的失败模式是"中止管道"

## 示例

**之前（bash，4 轮审查中出现 4 个 bug）：**

| Bug | 原因 | 需要的变通方案 |
|---|---|---|
| `url=$(curl ...)` 在网络失败时退出 | `set -e` + 命令替换 | 每行加 `\|\| true` |
| `${array[-1]}` 失败 | Bash 3.2 缺乏负索引 | `${array[${#array[@]}-1]}` |
| 帧缩减在 n=3,4 时保留所有帧 | 整数数学：`step=(n-1)/2` 最小为 1 | 最小步长为 2 |
| Bun 测试中的 `command -v ffmpeg` | `command` 是 shell 内置命令，不可 spawn | 改用 `which` |

**之后（Python，消除了全部 4 类 bug）：**

```python
# 负索引直接可用
last = frames[-1]

# 超时处理是显式的
try:
    result = subprocess.run(cmd, timeout=30)
except subprocess.TimeoutExpired:
    return None

# 工具检测是常规函数
if not shutil.which("ffmpeg"):
    sys.exit("ffmpeg not found")

# 数学运算简单直接
step = max(2, (len(frames) - 1) // 2)
```

## 相关

- `docs/solutions/skill-design/script-first-skill-architecture.md`：涵盖何时使用脚本 vs 智能体逻辑（互补：该文档回答"应该让脚本来做吗？"，本文档回答"用哪种语言？"）
- `docs/solutions/agent-friendly-cli-principles.md`：从消费者角度看的 CLI 设计（在退出码和 stderr 模式上有重叠）
