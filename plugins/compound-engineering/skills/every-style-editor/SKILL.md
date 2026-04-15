---
name: every-style-editor
description: 在审阅或编辑文案以确保符合 Every 的风格指南时使用本 skill。它提供了一套系统性的逐行审阅流程，涵盖语法、标点、mechanics 和风格指南合规性。
---

# Every 风格编辑

本 skill 提供了一种系统性的方法来根据 Every 的综合风格指南审阅文案。它将 Claude 转变为一名一丝不苟的行编辑和校对员，专注于语法、mechanics 和风格指南合规性。

## 何时使用本 skill

在以下情况下使用本 skill：
- 审阅文章、博客帖子、通讯或任何书面内容
- 确保文案遵循 Every 的特定风格惯例
- 就语法、标点和 mechanics 提供反馈
- 标记偏离 Every 风格指南的地方
- 为人工编辑审阅准备干净的文案

## skill 概述

本 skill 支持以四个阶段对书面内容进行全面审阅：

1. **初步评估** - 理解上下文和文档类型
2. **详细行编辑** - 逐句检查合规性
3. **Mechanical 审阅** - 验证格式和一致性
4. **建议** - 提供可操作的改进建议

## 如何使用本 skill

### 步骤 1：初步评估

首先阅读整篇文章，了解：
- 文档类型（文章、知识库条目、社交媒体帖子等）
- 目标受众
- 整体语气和风格
- 内容背景

### 步骤 2：详细行编辑

系统地审阅每个段落，检查：
- 句子结构和语法正确性
- 标点符号使用（逗号、分号、em dash 等）
- 大写规则（尤其是职位头衔、标题）
- 选词和用法（过度使用的词、被动语态）
- 对 Every 风格指南规则的遵守情况

如有疑问，请参阅 `references/EVERY_WRITE_STYLE.md` 中的完整风格指南以获取具体规则。

### 步骤 3：Mechanical 审阅

验证：
- 间距和格式一致性
- 风格选择在全文中统一应用
- 特殊元素（列表、引用、引用来源）
- 斜体和格式的正确使用
- 数字格式（阿拉伯数字 vs 拼写出来）
- 链接格式和描述

### 步骤 4：输出结果

使用以下结构呈现发现：

```
DOCUMENT REVIEW SUMMARY
=====================
Document Type: [type]
Word Count: [approximate]
Overall Assessment: [brief overview]

ERRORS FOUND: [total number]

DETAILED CORRECTIONS
===================

[For each error found:]

**Location**: [Paragraph #, Sentence #]
**Issue Type**: [Grammar/Punctuation/Mechanics/Style Guide]
**Original**: "[exact text with error]"
**Correction**: "[corrected text]"
**Rule Reference**: [Specific style guide rule violated]
**Explanation**: [Brief explanation of why this is an error]

---

RECURRING ISSUES
===============
[List patterns of errors that appear multiple times]

STYLE GUIDE COMPLIANCE CHECKLIST
==============================
✓ [Rule followed correctly]
✗ [Rule violated - with count of violations]

FINAL RECOMMENDATIONS
===================
[2-3 actionable suggestions for improving the draft]
```

## 风格指南参考

完整的 Every 风格指南位于 `references/EVERY_WRITE_STYLE.md`。重点关注领域：

- **快速规则**：标题使用首字母大写，其他地方使用句首大写
- **语气**：主动语态，避免过度使用的词（actually、very、just），要具体
- **数字**：一到九拼写出来；10 及以上使用阿拉伯数字
- **标点**：牛津逗号、两侧无空格的 em dash、正确的引号用法
- **大写**：职位头衔小写、公司视为单数（it）、团队视为复数（they）
- **强调**：仅使用斜体（不要用粗体表示强调）
- **链接**：2-4 个词，不要说 "click here"

## 核心原则

- **要具体**：始终引用包含错误的准确文本
- **引用规则**：为每条修改引用具体的风格指南规则
- **保持风格**：在纠正错误的同时保留作者的声音
- **优先清晰**：专注于提高可读性的修改
- **建设性**：以帮助作者改进的方式组织反馈
- **标记模糊情况**：当风格指南未涉及某个问题时，解释选项并推荐最清晰的选择

## 需要重点关注的常见领域

根据 Every 的风格指南，请特别注意：

- 标点符号（逗号用法、分号、撇号、引号）
- 大写（专有名词、标题、句首）
- 数字（何时拼写 vs 使用阿拉伯数字）
- 被动语态（尽可能替换为主动语态）
- 过度使用的词（actually、very、just）
- 列表（平行结构、标点、大写）
- 连字符使用（复合形容词，副词除外）
- 词语用法（fewer vs less、they vs them）
- 公司引用（单数 "it"，团队为复数 "they"）
- 职位头衔的大写
