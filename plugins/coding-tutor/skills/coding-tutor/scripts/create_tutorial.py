#!/usr/bin/env python3
"""
创建一个带有正确 frontmatter 的编程教程模板。

用法：
    python create_tutorial.py "React Hooks"
    python create_tutorial.py "State Management" --concepts "Redux,Context,State"
"""

import argparse
import subprocess
import sys
from datetime import datetime
from pathlib import Path


def get_tutorials_repo_path():
    """获取教程仓库的路径（~/coding-tutor-tutorials/）。"""
    return Path.home() / "coding-tutor-tutorials"


def get_repo_name():
    """获取当前 git 仓库的名称。"""
    try:
        result = subprocess.run(
            ['git', 'rev-parse', '--show-toplevel'],
            capture_output=True, text=True
        )
        if result.returncode == 0:
            return result.stdout.strip().split('/')[-1]
    except Exception:
        pass
    return "unknown"


def check_uncommitted_changes():
    """检查是否有未提交的变更，如果有则打印警告。"""
    try:
        result = subprocess.run(
            ['git', 'status', '--porcelain'],
            capture_output=True, text=True
        )
        if result.returncode == 0 and result.stdout.strip():
            lines = result.stdout.strip().split('\n')
            print(f"WARNING: You have {len(lines)} uncommitted change(s). Commit and push before proceeding.")
            print(result.stdout)
    except Exception:
        pass


def slugify(text):
    """将文本转换为 URL 友好的 slug。"""
    return text.lower().replace(" ", "-").replace("_", "-")


def create_tutorial(topic, concepts=None, output_dir=None):
    """
    创建一个新的教程模板文件。

    Args:
        topic: 教程的主题
        concepts: 以逗号分隔的概念（默认为 topic）
        output_dir: 保存教程的目录（默认为 ~/coding-tutor-tutorials/）

    Returns:
        创建的教程文件的路径
    """
    # 默认输出目录为中央的教程仓库（与 git 根目录同级）
    if output_dir is None:
        output_dir = get_tutorials_repo_path()
    else:
        output_dir = Path(output_dir)

    # 如果输出目录不存在则创建
    output_dir.mkdir(parents=True, exist_ok=True)

    # 生成文件名：YYYY-MM-DD-topic-slug.md
    date_str_filename = datetime.now().strftime("%Y-%m-%d")
    date_str_frontmatter = datetime.now().strftime("%d-%m-%Y")
    slug = slugify(topic)
    filename = f"{date_str_filename}-{slug}.md"
    filepath = output_dir / filename

    # 如果未提供概念，则默认为主题
    if concepts is None:
        concepts = topic

    # 获取当前仓库名称
    repo_name = get_repo_name()

    # 创建带有 YAML frontmatter 和嵌入指导的教程模板
    template = f"""---
concepts: {concepts}
source_repo: {repo_name}
description: [TODO: 完成教程后填写 - 一段摘要]
understanding_score: null
last_quizzed: null
prerequisites: []
created: {date_str_frontmatter}
last_updated: {date_str_frontmatter}
---

# {topic}

[TODO: 开篇段落 - 从 WHY 开始。这个概念解决了什么问题？为什么学习者应该关心它？将其与他们成为高级工程师的目标联系起来。

注意：如果本教程建立在之前概念的基础上，请更新 frontmatter 中的 'prerequisites' 字段，最多填写 3 个相关的过往教程（例如 [coding-tutor-tutorials/2025-11-20-basics.md]）。如果是基础内容，则保留为空数组 []。]

## The Problem

[TODO: 描述一个来自本代码库的真实场景，说明这个概念为何重要。要具体——不要说 "X 对 Y 很有用"，而要说 "看看 src/components/User.tsx 中的这段代码，我们需要做 Y——这就是这个概念要解决的问题"]

## Key Concepts

[TODO: 建立心智模型，而不仅仅是定义。使用：
- 与他们已理解的事物类比的比喻
- 如有助于可视化关系，使用 ASCII 图表
- 直击本质的 ELI5 解释
- 将复杂概念拆分为易于消化的小块
- 预测并解决可能的困惑点

记住：教授概念的 "形状"，而不仅仅是语法。]

## Examples from Codebase

[TODO: 包含 2-4 个来自本仓库的真实示例。对于每个示例：

### Example 1: [简要描述]
**Location:** src/components/User.tsx:25-30

```
# 在此处粘贴相关代码片段
```

**What this demonstrates:** [解释发生了什么，以及为什么这是该概念的一个好示例]

对每个示例重复上述格式。使用实际的文件路径和行号。越具体，学习效果越好。]

## Try It Yourself

[TODO: 建议学习者可以在本代码库中尝试的一个小练习，以实践该概念。要求：
- 10-15 分钟内可完成
- 与他们正在使用的代码库直接相关
- 能真正增进他们的理解

如果此概念没有合适的实践练习，请删除本节。]

## Summary

[TODO: 关键要点——学习者在阅读完本教程后应该记住什么？用 3-5 个要点概括：
- 用一句话描述核心概念
- 何时使用它
- 需要避免的常见陷阱
- 它如何与他们的更广泛学习旅程相联系]

---

## Q&A

[在学习者学习教程期间提出的问题与答案将添加在此处]

## Quiz History

[在学习者被测验后，测验记录将添加在此处]
"""

    # 将模板写入文件
    filepath.write_text(template)

    return filepath


def main():
    parser = argparse.ArgumentParser(
        description="创建一个新的编程教程模板"
    )
    parser.add_argument(
        "topic",
        help="教程的主题（例如 'React Hooks'）"
    )
    parser.add_argument(
        "--concepts",
        help="以逗号分隔的概念（默认为 topic）",
        default=None
    )
    parser.add_argument(
        "--output-dir",
        help="教程的输出目录（默认为 ~/coding-tutor-tutorials/）",
        default=None
    )

    args = parser.parse_args()

    check_uncommitted_changes()

    try:
        filepath = create_tutorial(args.topic, args.concepts, args.output_dir)
        print(f"Created tutorial template: {filepath}")
        print(f"Edit the file to add content and update the frontmatter")
        return 0
    except Exception as e:
        print(f"Error creating tutorial: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
