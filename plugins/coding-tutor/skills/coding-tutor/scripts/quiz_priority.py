#!/usr/bin/env python3
"""
基于间隔重复算法为测验优先排序教程。

用法: python3 quiz_priority.py
       python3 quiz_priority.py --tutorials-dir /path/to/tutorials

返回按测验紧急程度排序的教程（最紧急的排在最前面）。
"""

import argparse
import re
import subprocess
from datetime import datetime
from pathlib import Path


def get_tutorials_directory():
    """获取教程目录（~/coding-tutor-tutorials/）。"""
    return Path.home() / "coding-tutor-tutorials"

# 基于理解分数的理想测验间隔天数
# 分数越低 = 需要越频繁地复习
INTERVALS = {
    0: 1,    # 从未评估 - 紧急
    1: 2,
    2: 3,
    3: 5,
    4: 8,
    5: 13,
    6: 21,
    7: 34,
    8: 55,
    9: 89,
    10: 144  # 类似斐波那契的递增
}


def parse_frontmatter(filepath):
    """从教程中提取 YAML frontmatter。"""
    content = filepath.read_text()

    # 匹配 --- 分隔符之间的 YAML frontmatter
    match = re.match(r'^---\s*\n(.*?)\n---\s*\n', content, re.DOTALL)
    if not match:
        return None

    frontmatter_text = match.group(1)
    metadata = {'filepath': str(filepath)}

    # 解析简单的 YAML key: value 键值对
    for line in frontmatter_text.split('\n'):
        line = line.strip()
        if ':' in line:
            key, value = line.split(':', 1)
            key = key.strip()
            value = value.strip()

            # 处理 null 值
            if value == 'null':
                value = None
            # 将 understanding_score 转换为整数
            elif key == 'understanding_score' and value:
                try:
                    value = int(value)
                except ValueError:
                    pass
            # 处理 concepts 的列表值
            elif key == 'concepts' and value.startswith('['):
                value = value.strip('[]').strip()
                if value:
                    value = [item.strip() for item in value.split(',')]
                else:
                    value = []

            metadata[key] = value

    return metadata


def parse_date(date_value):
    """从 DD-MM-YYYY 格式的字符串中解析日期。"""
    if isinstance(date_value, str):
        return datetime.strptime(date_value, '%d-%m-%Y').date()
    return date_value


def calculate_priority(tutorial, today):
    """
    计算测验优先级分数。分数越高 = 越紧急。

    优先级逻辑：
    1. 没有 last_quizzed = 从未评估，使用 created 日期 + 紧急奖励
    2. 有 last_quizzed = 基于分数间隔计算逾期天数
    3. 缺少 created 日期 = 假设最大紧急度 (100)
    """
    score = tutorial.get('understanding_score') or 0  # 如果为 null 则默认为 0
    ideal_interval = INTERVALS.get(score, INTERVALS[5])

    last_quizzed = tutorial.get('last_quizzed')

    if not last_quizzed:
        # 从未测验 - 需要基线评估
        created = tutorial.get('created')
        if created:
            created = parse_date(created)
            days_since_created = (today - created).days
            # 奖励确保从未测验的项目优先出现
            return days_since_created / ideal_interval + 10
        # 完全没有日期信息 - 最大紧急度
        return 100

    # 正常情况：之前已经测验过
    last_quizzed = parse_date(last_quizzed)
    days_since_quiz = (today - last_quizzed).days
    days_overdue = days_since_quiz - ideal_interval

    return days_overdue / ideal_interval


def main():
    parser = argparse.ArgumentParser(
        description="基于间隔重复算法为测验优先排序教程"
    )
    parser.add_argument(
        "--tutorials-dir",
        help="教程目录的路径（默认为 ~/coding-tutor-tutorials/）",
        default=None
    )

    args = parser.parse_args()

    today = datetime.now().date()
    tutorials = []

    if args.tutorials_dir:
        tutorials_path = Path(args.tutorials_dir)
    else:
        tutorials_path = get_tutorials_directory()

    if not tutorials_path.exists():
        print("No tutorials found in ~/coding-tutor-tutorials/")
        return

    for filepath in tutorials_path.glob("*.md"):
        if filepath.name == "learner_profile.md":
            continue
        metadata = parse_frontmatter(filepath)
        if metadata:
            metadata['priority'] = calculate_priority(metadata, today)
            tutorials.append(metadata)

    if not tutorials:
        print("No tutorials found")
        return

    # 按优先级排序（最高的排在前面 = 最紧急）
    tutorials.sort(key=lambda t: t['priority'], reverse=True)

    print("=" * 60)
    print("QUIZ PRIORITY (most urgent first)")
    print("=" * 60)
    print()

    for i, t in enumerate(tutorials, 1):
        score = t.get('understanding_score') or 0
        last_q = t.get('last_quizzed')
        concepts = t.get('concepts', [])
        if isinstance(concepts, list):
            concepts_str = ', '.join(concepts[:2])  # 前 2 个概念
        else:
            concepts_str = str(concepts)

        # 计算距今多少天
        if last_q:
            last_q = parse_date(last_q)
            days_ago = (today - last_q).days
            last_quizzed_str = f"{days_ago} days ago"
        else:
            last_quizzed_str = "never"

        print(f"{i}. {concepts_str}")
        print(f"   understanding_score: {score}/10")
        print(f"   last_quizzed: {last_quizzed_str}")
        print(f"   file: {t['filepath']}")
        print()


if __name__ == "__main__":
    main()
