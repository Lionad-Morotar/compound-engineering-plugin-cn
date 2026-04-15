# 前端设计 skill 改进

**日期：** 2026-03-22
**状态：** 设计已批准，待实施计划
**范围：** 重写 `frontend-design` skill + 对 `ce:work-beta` 进行微创手术式增补

## 背景

当前的 `frontend-design` skill（43 行）是一份简短的美学宣言，从 Anthropic 官方 skill 分叉而来。它强调大胆设计和避免 AI 粗制滥造，但缺乏实用结构、具体约束、上下文相关的指导以及任何验证机制。

本次重新设计参考了两个外部来源：
- **Anthropic 官方 frontend-design skill** — 与我们的几乎相同，存在同样的空白
- **OpenAI 的前端 skill**（来自其 2026 年 3 月文章《Designing Delightful Frontends with GPT-5.4》）—  dramatically 更全面，包含构图规则、上下文模块、卡片哲学、文案指南、动效细节和石蕊测试

此外，beta 工作流（`ce:plan-beta` -> `deepen-plan-beta` -> `ce:work-beta`）没有调用 frontend-design skill 的机制。旧的 `deepen-plan` 会动态发现并应用它；`deepen-plan-beta` 使用确定性的智能体映射，完全跳过了 skill 发现。该 skill 在 beta 工作流中实际上已被孤立。

## 设计决策

### 权限层级

skill 中的每条规则都是默认值，而非强制命令：
1. **现有设计系统 / 代码库模式** — 最高优先级，始终尊重
2. **用户的明确指令** — 覆盖 skill 默认值
3. **Skill 默认值** — 仅在全新项目或用户主动寻求设计指导时完全适用

这解决了 OpenAI 方法的一个关键弱点：他们的规则读起来像绝对命令（“默认不用卡片”、“全出血 hero 唯一”），没有逃生舱。想要在 hero 中使用卡片的用户不应与自己的工具对抗。

### 分层架构

该 skill 按层结构化：

- **Layer 0: 上下文检测** — 在采取任何行动之前检查代码库中已有的设计信号。当存在既定模式时，跳过带有主观色彩的指导。
- **Layer 1: 构建前规划** — 视觉论点 + 内容计划 + 交互计划（3 条简短陈述）。适应全新项目与现有代码库。
- **Layer 2: 设计指导核心** — 始终适用的原则（排版、颜色、构图、动效、无障碍、图像）。全部服从现有系统。
- **上下文模块** — 智能体根据正在构建的内容选择一个：
  - 模块 A：落地页与营销（全新项目）
  - 模块 B：应用与仪表盘（全新项目）
  - 模块 C：组件与功能（在现有应用中工作时的默认选项，无论正在构建什么）

### Layer 0：检测信号（具体检查清单）

智能体在对代码库进行分类时寻找以下具体信号：

- **设计 token / CSS 变量**：`--color-*`、`--spacing-*`、`--font-*` 自定义属性、主题文件
- **组件库**：shadcn/ui、Material UI、Chakra、Ant Design、Radix 或项目特定的组件目录
- **CSS 框架**：`tailwind.config.*`、`styled-components` 主题、Bootstrap 导入、具有统一命名规范的 CSS modules
- **排版**：HTML/CSS 中的字体导入、`@font-face` 声明、Google Fonts 链接
- **调色板**：已定义的颜色阶梯、品牌色文件、设计 token 导出
- **动画库**：Framer Motion、GSAP、anime.js、Motion One、Vue Transition 导入
- **间距 / 布局模式**：一致的间距阶梯使用、网格系统、布局组件

**模式分类：**
- **现有系统**：在多个类别中检测到 4 个以上信号。服从它。
- **部分系统**：检测到 1-3 个信号。在未检测到约定的地方应用 skill 默认值；在已检测到约定的地方服从它。
- **全新项目**：未检测到信号。完整应用 skill 指导。
- **模糊**：信号相互矛盾或不清晰。询问用户。

### 用户提问的交互方式

当 Layer 0 需要询问用户（检测模糊）时，使用平台的阻塞式提问工具：
- Claude Code: `AskUserQuestion`
- Codex: `request_user_input`
- Gemini CLI: `ask_user`
- 回退：如果没有可用的提问工具，假设为“部分”模式并保守地继续。

### 相对于 OpenAI 的改进之处

1. **将无障碍作为一等公民** — OpenAI 的 skill 纯粹是美学导向。我们将语义化 HTML、对比度比例、焦点状态与排版和颜色并列。

2. **现有代码库集成** — OpenAI 只在规则中埋了一条例外说明。我们将上下文检测作为第一步，并专门添加了模块 C 用于“为现有应用添加功能” — 这是 OpenAI 和 Anthropic 都完全忽略的最常见真实场景。

3. **带逃生舱的默认值** — 两层反模式系统：“默认反对”（可覆盖的偏好）vs “始终避免”（真正的质量失败）。OpenAI 将它们混在一个扁平列表中。

4. **框架感知的动画默认值** — OpenAI 假设使用 Framer Motion。我们先检测现有动画库。当未找到现有库时，默认值是框架条件式的：CSS 动画作为通用基线，React 用 Framer Motion，Vue 用 Vue Transition / Motion One，Svelte 用 Svelte transitions。

5. **视觉自我验证** — OpenAI 和 Anthropic 都没有任何验证。我们增加了一个基于浏览器截图 + 评估的步骤，工具偏好级联如下：
   1. 项目现有的浏览器工具（Playwright、Puppeteer 等）
   2. 浏览器 MCP 工具（claude-in-chrome 等）
   3. agent-browser CLI（当其他都不存在时的默认选项 — 加载 `agent-browser` skill 进行设置）
   4. 针对石蕊测试的心智审查（最后手段）

6. **响应式指导** — 保持轻量（信任聪明的模型），但有所涉及，不像 OpenAI 只提到一次。

7. **性能意识** — 谨慎平衡，指出繁重动画和多种字体导入有成本，但不对具体阈值做规定。

8. **没有任意阈值的文案指导** — OpenAI 说“如果删除 30% 的文案能改进页面，就继续删。”我们使用：“每一句话都应该有其存在的价值。默认少写，不要多写。”

### 验证的范围控制

视觉验证是合理性检查，而非像素级审查。只过一遍。如果有明显问题，修复它。如果看起来不错，继续前进。目标是在用户看到之前抓住“这显然不行”的情况。

### ce:work-beta 集成

在 Phase 2（执行）的现有 Figma 设计同步部分之后，进行少量增补：

**UI 任务检测启发式：** 如果以下任一条件为真，则该任务是“UI 任务”：
- 任务的实现文件包含 view、template、component、layout 或 page 文件
- 任务创建新的用户可见路由或页面
- 计划文本中明确包含 “UI”、“frontend”、“design”、“layout” 或 “styling” 等词汇
- 任务涉及构建或修改用户将在浏览器中看到的内容

智能体使用判断力 — 这些是启发式，不是僵硬的分类器。

**ce:work-beta 增补内容：**

> 对于没有 Figma 设计的 UI 任务，在实现前加载 `frontend-design` skill。遵循其检测、指导和验证流程。

这是有意保持最小化的：
- 不将 skill 内容复制到 ce:work-beta 中
- 不为非 UI 任务加载该 skill
- 当存在 Figma 设计时不加载该 skill（Figma 同步已覆盖）
- 不改变其他任何阶段

**验证截图复用：** frontend-design skill 的视觉验证截图满足 ce:work-beta Phase 4 的截图要求。智能体无需截图两次 — skill 的验证输出被复用于 PR。

**与 design-iterator 智能体的关系：** frontend-design skill 的验证是单遍合理性检查。如需进一步迭代优化（多轮截图-评估-修复），请参见 `design-iterator` 智能体。该 skill 不会自动调用 design-iterator。

## 变更文件

| 文件 | 变更 |
|------|--------|
| `plugins/compound-engineering/skills/frontend-design/SKILL.md` | 完全重写 |
| `plugins/compound-engineering/skills/ce-work-beta/SKILL.md` | 在 Phase 2 中增加约 5 行 |

## Skill 描述（优化后）

```yaml
name: frontend-design
description: 以真正的设计质量构建 Web 界面，而非 AI 粗制滥造。适用于
  任何前端工作：落地页、Web 应用、仪表盘、管理后台、组件、
  交互体验。在全新项目和现有应用修改中均可激活。检测现有设计系统并尊重它们。涵盖
  构图、排版、颜色、动效和文案。在声明完成前通过截图验证结果。
```

## Skill 结构（frontend-design/SKILL.md）

```
Frontmatter (name, description)
Preamble (what, authority hierarchy, workflow preview)
Layer 0: Context Detection
  - Detect existing design signals
  - Choose mode: existing / partial / greenfield
  - Ask user if ambiguous
Layer 1: Pre-Build Planning
  - Visual thesis (one sentence)
  - Content plan (what goes where)
  - Interaction plan (2-3 motion ideas)
Layer 2: Design Guidance Core
  - Typography (2 typefaces max, distinctive choices, yields to existing)
  - Color & Theme (CSS variables, one accent, no purple bias, yields to existing)
  - Composition (poster mindset, cardless default, whitespace before chrome)
  - Motion (2-3 intentional motions, use existing library, framework-conditional defaults)
  - Accessibility (semantic HTML, WCAG AA contrast, focus states)
  - Imagery (real photos, stable tonal areas, image generation when available)
Context Modules (select one)
  - A: Landing Pages & Marketing (greenfield -- hero rules, section sequence, copy as product language)
  - B: Apps & Dashboards (greenfield -- calm surfaces, utility copy, minimal chrome)
  - C: Components & Features (default in existing apps -- match existing, inherit tokens, focus on states)
Hard Rules & Anti-Patterns
  - Default against (overridable): generic card grids, purple bias, overused fonts, etc.
  - Always avoid (quality floor): prompt language in UI, broken contrast, missing focus states
Litmus Checks
  - Context-sensitive self-review questions
Visual Verification
  - Tool cascade: existing > MCP > agent-browser > mental review
  - One iteration, sanity check scope
  - Include screenshot in deliverable
```

## 从当前 skill 保留的内容

- 强烈的反 AI 粗制滥造的身份认同和信息传递
- 在全新项目工作中大胆创新的创意能量 / 鼓励
- 色调选择练习（极简 brutalism、极繁 chaos、复古未来主义……）
- “差异化”提示：是什么让这令人难忘？
- 框架无关的方法（HTML/CSS/JS、React、Vue 等）

## 跨智能体兼容性

根据 AGENTS.md 规则：
- 按能力类别描述工具，并附带平台提示，而不是仅使用 Claude 特定的名称
- 使用平台无关的提问模式（列出已知等效项 + 回退）
- 不为常规探索提供 shell 配方
- 使用相对路径引用同目录脚本
- Skill 一次编写，原样复制到其他平台
