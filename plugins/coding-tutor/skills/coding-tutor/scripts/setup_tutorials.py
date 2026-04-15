#!/usr/bin/env python3
"""
为 coding-tutor 设置中央教程仓库。

用法：
    python setup_tutorials.py
    python setup_tutorials.py --create-github-repo

如果 ~/coding-tutor-tutorials/ 不存在则创建它，初始化 git，
并可选择创建一个私有的 GitHub 仓库。
"""

import argparse
import subprocess
import sys
from pathlib import Path


def get_tutorials_repo_path():
    """获取教程仓库的路径（~/coding-tutor-tutorials/）。"""
    return Path.home() / "coding-tutor-tutorials"


README_CONTENT = """# Coding Tutor - 我的学习之旅

本仓库包含我使用 [coding-tutor](https://github.com/nityeshaga/claude-code-essentials) Claude Code 插件创建的个性化编程教程。

## 内容说明

- **Tutorials**: 从不同代码库中学到的概念的 Markdown 文件
- **Learner Profile**: 我的背景、目标和学习偏好
- **Quiz History**: 通过间隔重复测验追踪我的进度

## 工作原理

每篇教程包含：
- `source_repo`: 示例来源的代码库
- `concepts`: 涵盖的概念
- `understanding_score`: 我对该内容的掌握程度（1-10，通过测验更新）
- 来自我实际学习项目的真实代码示例

这是我的个人学习轨迹——教程专门为我编写，使用我的词汇，并基于我现有的知识逐步构建。
"""


def setup_tutorials_repo(create_github=False):
    """
    设置中央教程仓库。

    返回：
        tuple: (success: bool, message: str)
    """
    repo_path = get_tutorials_repo_path()

    if repo_path.exists():
        return True, f"Tutorials repo already exists at {repo_path.resolve()}"

    try:
        # 创建目录
        repo_path.mkdir(parents=True)

        # 初始化 git
        subprocess.run(['git', 'init'], cwd=repo_path, check=True, capture_output=True)

        # 创建 README
        readme_path = repo_path / "README.md"
        readme_path.write_text(README_CONTENT)

        # 创建 .gitignore
        gitignore_path = repo_path / ".gitignore"
        gitignore_path.write_text(".DS_Store\n*.swp\n*.swo\n")

        # 初始提交
        subprocess.run(['git', 'add', '-A'], cwd=repo_path, check=True, capture_output=True)
        subprocess.run(
            ['git', 'commit', '-m', 'Initial commit: coding learning journey'],
            cwd=repo_path, check=True, capture_output=True
        )

        message = f"Created tutorials repo at {repo_path.resolve()}"

        # 可选：创建 GitHub 仓库
        if create_github:
            result = subprocess.run(
                ['gh', 'repo', 'create', 'coding-tutor-tutorials', '--private', '--source=.', '--push'],
                cwd=repo_path, capture_output=True, text=True
            )
            if result.returncode == 0:
                message += "\nCreated private GitHub repo and pushed"
            else:
                message += f"\nNote: Could not create GitHub repo: {result.stderr}"

        return True, message

    except Exception as e:
        return False, f"Error setting up tutorials repo: {e}"


def main():
    parser = argparse.ArgumentParser(
        description="为 coding-tutor 设置中央教程仓库"
    )
    parser.add_argument(
        "--create-github-repo",
        action="store_true",
        help="同时创建一个私有的 GitHub 仓库"
    )

    args = parser.parse_args()

    success, message = setup_tutorials_repo(create_github=args.create_github_repo)
    print(message)

    return 0 if success else 1


if __name__ == "__main__":
    sys.exit(main())
