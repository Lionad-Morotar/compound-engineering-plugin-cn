---
title: "feat: 添加 onboarding skill，通过仓库爬取生成 ONBOARDING.md"
type: feat
status: complete
date: 2026-03-25
origin: docs/brainstorms/2026-03-25-vonboarding-skill-requirements.md
---

# feat: 添加 onboarding skill，通过仓库爬取生成 ONBOARDING.md

## 概述

为 compound-engineering 插件添加一个 `/onboarding` skill，用于爬取仓库并在仓库根目录生成 `ONBOARDING.md`。该 skill 使用捆绑的清单脚本进行确定性数据收集，并利用大语言模型的判断能力进行叙事合成，生成一份帮助新贡献者理解代码库的文档，无需创建者亲自解释。

## 问题框架

当代码库通过 AI 辅助的 "vibe coding" 构建时，创建者可能并不完全理解自己的架构。新团队成员缺乏贡献所需的心智模型。onboarding 文档从代码本身重建这一心智模型。

主要受众是人类开发者。一份对人类理解有效的文档，同样可以作为智能体上下文有效使用，但反之则不成立。（参见来源：`docs/brainstorms/2026-03-25-vonboarding-skill-requirements.md`）

## 需求追溯

- R1. 一个名为 `onboarding` 的 skill，爬取仓库并在仓库根目录生成 `ONBOARDING.md`
- R2. 该 skill 始终从头开始重新生成完整文档 — 不进行手术式更新或 diff
- R3. 固定文件名（`ONBOARDING.md`）是唯一状态 — 存在即刷新，不存在即创建
- R4. 恰好五个部分：这是什么？/ 它是如何组织的？/ 关键概念 / 主流程 / 从哪里开始？
- R5. 当与某部分直接相关时，内联链接现有文档；没有单独的参考文献部分
- R6. 优先为人类理解而写 — 清晰的散文，而非结构化数据
- R7. 使用视觉辅助 — ASCII 图表、markdown 表格 — 在它们比纯文本更具可读性的地方
- R8. 全程使用正确的 markdown 格式 — 文件名、路径、命令、代码引用和技术术语使用反引号

## 范围边界

- 不推断或虚构设计原理
- 不评估脆弱性或风险区域
- 不生成 README.md、CLAUDE.md、AGENTS.md 或任何其他文档
- 不保留上一版本的手动编辑内容
- 没有 `ce:` 前缀 — 独立的 utility skill
- 没有新的智能体 — 该 skill 使用捆绑脚本加上模型自身的文件读写能力

## 背景与研究

### 相关代码和模式

- Skill 位于 `plugins/compound-engineering/skills/<name>/SKILL.md`，可选 `scripts/`、`references/`、`assets/` 目录
- Skill 从目录结构自动发现 — 无需在 `plugin.json` 中注册
- SKILL.md 需要带有 `name` 和 `description` 字段的 YAML frontmatter
- 参数通过 XML 标签中的 `#$ARGUMENTS` 插值接收
- 平台无关的交互：使用能力级工具描述并附带平台提示
- 引用文件必须是正确的 markdown 链接，不能是裸反引号路径

### 机构经验

- **脚本优先的 skill 架构**（`docs/solutions/skill-design/script-first-skill-architecture.md`）：将确定性处理移入捆绑脚本；模型仅做判断工作。可减少 60-75% 的 token 消耗。此处作为混合应用 — 脚本收集结构清单，模型读取关键文件并撰写散文。
- **Compound-refresh skill 改进**（`docs/solutions/skill-design/compound-refresh-skill-improvements.md`）：先分类再提问（不要问用户要记录什么）；平台无关的工具引用；子智能体应使用文件工具而非 shell；各阶段规则不自相矛盾。
- `plugins/compound-engineering/AGENTS.md` 中的 skill 合规清单：祈使语气、不用第二人称、跨平台问题工具模式、markdown 链接引用。

## 关键技术决策

- **混合脚本优先架构**：清单脚本处理确定性工作（文件树、清单解析、框架检测、入口点识别、文档发现）。模型处理判断工作（读取关键文件、理解架构、追踪流程、撰写散文）。这遵循机构模式，避免将 token 浪费在机械式目录遍历上。

- **不派发子智能体**：五个部分相互依赖 — 理解架构会影响主流程，领域术语会跨部分出现。单轮模型输出比独立子智能体隔离写各节更连贯。清单脚本提供了模型所需的结构基础。

- **不依赖 `repo-research-analyst`**：该智能体为规划 skill 生成研究格式的输出。使用它会增加一层间接（研究输出 -> 重新合成为人类散文）。更简单的清单脚本给模型原始事实，让它直接为人类受众写作。

- **通用清单脚本**：脚本必须通过检测清单文件和常规目录位置，适用于任何语言/框架。它不解析代码 AST 或读取文件内容 — 这些是模型的任务。

- **没有显式的 create/refresh 模式**：skill 始终重新生成。SKILL.md 无需根据 `ONBOARDING.md` 是否存在而分支 — 行为完全相同。

## 待解决问题

### 规划中已解决

- **编排策略**：单轮 + 捆绑清单脚本。每节一个子智能体会造成重复爬取并丧失跨节连贯性。文档足够短，一轮模型即可完成。
- **主流程策略**：由清单引导的入口点追踪。脚本识别入口点；模型读取主入口点并跟随主要的用户-facing 路径，通过 import 和调用关系。
- **章节深度/长度**：没有规定的行数。指导原则：每节都简洁地回答其问题，让新人能读完整篇文档。总时长应在 10 分钟以内。
- **文档相关性启发式**：写作时由模型判断。清单列出已有文档；当模型写到某个主题且发现的相关文档存在时，进行内联链接。没有程序化相关性评分。

### 推迟到实施阶段

- 清单脚本输出的精确 JSON schema — 形状将在针对真实仓库编写脚本时细化
- 每个生态系统的常规入口点位置检查哪些 — 将在脚本实现时枚举
- SKILL.md 中章节写作指导的精确措辞 — 将在实施过程中迭代

## 实施单元

- [ ] **单元 1：创建清单脚本**

  **目标：** 构建一个 Node.js 脚本，为任何仓库生成结构化 JSON 清单，让模型无需消耗 token 进行目录遍历即可获得工作地图。

  **需求：** R1（爬取机制）、R5（文档发现）

  **依赖：** 无

  **文件：**
  - 创建：`plugins/compound-engineering/skills/onboarding/scripts/inventory.mjs`
  - 测试：`tests/onboarding-inventory.test.ts`

  **方法：**

  脚本接受可选的 `--root <path>` 参数（默认为 cwd）并将 JSON 输出到 stdout。它收集：

  - **项目身份**：从最近的清单文件中获取名称（package.json `name`、Cargo.toml `[package].name`、go.mod 模块路径等），回退到目录名
  - **语言和框架**：从清单文件中使用与 `repo-research-analyst` Phase 0.1 相同的生态系统映射表检测。提取每种发现清单的语言、主要框架依赖和版本。在可检测时包含包管理器和测试框架。
  - **目录结构**：顶层目录加上 `src/`、`lib/`、`app/`、`pkg/`、`internal/`（或等效目录）的下一层。最多 2 层深度。排除 `node_modules/`、`.git/`、`vendor/`、`target/`、`dist/`、`build/`、`__pycache__/`、`.next/`、`.cache/` 和其他常见的构建/依赖目录。
  - **入口点**：按检测到的生态系统检查常规位置：
    - Node/TS: `src/index.*`、`src/main.*`、`src/app.*`、`index.*`、`server.*`、`app.*`、`pages/`、`app/` (Next.js)
    - Python: `main.py`、`app.py`、`manage.py`、`src/<project>/`、`__main__.py`
    - Ruby: `config/routes.rb`、`app/controllers/`、`bin/rails`、`config.ru`
    - Go: `main.go`、`cmd/*/main.go`
    - Rust: `src/main.rs`、`src/lib.rs`
    - 通用: `Makefile`、`Procfile` 目标
  - **脚本/命令**：从 `package.json` scripts、Makefile 目标或等效文件中提取。关注 dev、build、test、start 和 lint 命令。
  - **现有文档**：在仓库根目录和常见文档目录（`docs/`、`doc/`、`documentation/`、`docs/solutions/`、`wiki/`）中查找 markdown 文件。仅列出路径，不读取内容。
  - **测试基础设施**：检测测试目录和配置文件（`tests/`、`test/`、`spec/`、`__tests__/`、`jest.config.*`、`vitest.config.*`、`.rspec`、`pytest.ini`、`conftest.py`）

  输出形状（方向性 — 精确字段将在实施过程中细化）：
  ```
  {
    "name": "...",
    "languages": [...],
    "frameworks": [...],
    "packageManager": "...",
    "testFramework": "...",
    "structure": { "topLevel": [...], "srcLayout": [...] },
    "entryPoints": [...],
    "scripts": { ... },
    "docs": [...],
    "testInfra": { "dirs": [...], "config": [...] }
  }
  ```

  脚本必须：
  - 仅使用 Node.js 内置模块（`fs`、`path`、`child_process` 用于 git 跟踪文件列表（如有用））
  - 即使清单缺失或无法解析，也以退出码 0 输出有效 JSON
  - 快速 — 无网络调用，无 AST 解析，有界目录遍历
  - 优雅处理 monorepo（列出工作区结构而不递归每个包）

  **参考模式：**
  - `skills/claude-permissions-optimizer/scripts/extract-commands.mjs` -- 脚本优先模式、JSON 输出、CLI 标志、仅 Node.js 内置模块

  **测试场景：**
  - 脚本为最小仓库（仅 README）生成有效 JSON
  - 脚本从 `package.json` 检测 Node.js 生态系统
  - 脚本在多语言仓库中检测多种语言
  - 脚本遵守目录深度限制
  - 脚本排除常见构建/依赖目录
  - 当清单格式错误时，脚本以空/部分 JSON 退出码 0
  - 脚本至少为 Node、Python 和 Ruby 生态系统找到入口点
  - 脚本在标准位置发现文档

  **验证：**
  - 针对 compound-engineering 仓库运行脚本产生合理的输出
  - JSON 输出可解析且无错误
  - 脚本在典型仓库上 5 秒内完成

- [ ] **单元 2：创建 SKILL.md**

  **目标：** 编写 skill 定义，编排清单脚本、引导式文件读取和叙事合成为 `ONBOARDING.md`。

  **需求：** R1、R2、R3、R4、R5、R6、R7、R8

  **依赖：** 单元 1

  **文件：**
  - 创建：`plugins/compound-engineering/skills/onboarding/SKILL.md`

  **方法：**

  SKILL.md 包含：

  1. **Frontmatter**：`name: onboarding`，涵盖功能和用途的 description，`argument-hint` 用于可选的范围/焦点提示。

  2. **执行流程** 分为三个阶段：

     **第一阶段：收集清单。** 运行捆绑脚本。解析 JSON 输出。这让模型无需阅读每个文件即可获得仓库的结构地图。

     **第二阶段：读取关键文件。** 在清单引导下，读取理解代码库所必需的文件：
     - README.md（如存在）— 用于项目目的和设置
     - 脚本识别的主要入口点
     - 路由/控制器文件（用于理解主流程）
     - 揭示架构的配置文件（如 docker-compose、数据库配置）
     - 发现文档文件的样本（用于第三阶段的内联链接）

     将读取文件数量限制在合理范围内（约 10-15 个关键文件），以避免上下文膨胀。优先读取入口点和路由，而非配置文件。使用原生文件读取工具，而非 shell 命令。

     **第三阶段：撰写 ONBOARDING.md。** 将所有内容合成为五个部分。每个部分的指导：

     - **这是什么？** — 从 README、清单描述和入口点检查中汲取。说明目的、目标用户和解决的问题。如果无法确定，请明确说明，不要虚构。
     - **它是如何组织的？** — 使用清单结构加上从关键文件中学到的知识。描述架构、关键模块及其连接方式。使用 ASCII 目录树展示高层结构。在列出模块及其职责时使用 markdown 表格。
     - **关键概念 / 领域术语** — 从代码中提取领域词汇（类名、模块名、数据库表、API 端点）并用一句话解释每个。以 markdown 表格呈现（`| 术语 | 定义 |`）以提高可扫描性。这些是某人谈论此代码库所需的词汇。
     - **主流程** — 从用户视角追踪一条具体路径。从应用做的主要事情开始（例如，"当用户提交订单时..."），然后走过代码路径：哪个文件处理请求，调用哪些服务，数据存储在哪里。使用 ASCII 流程图可视化路径（例如 `Request -> Router -> Controller -> Service -> DB`）。在每一步引用具体文件路径。
     - **从哪里开始？** — 来自 README 或脚本的开发设置。如何运行应用，如何运行测试。在哪里进行常见类型的更改（例如，"要添加新 API 端点，查看 `src/routes/`"）。列出 2-3 种最常见的更改模式。

     对于每个部分：如果发现的相关文档与该部分解释的内容直接相关，请内联链接（例如，"认证使用基于 token 的中间件 — 详情见 `docs/solutions/auth-pattern.md`"）。不要创建单独的参考文献部分。如果没有相关文档，该部分独立存在。

  3. **质量标准**：在写入文件前，验证：
     - 每个部分都回答了其问题，没有填充
     - 没有虚构的设计原理或脆弱性评估
     - 文档中引用的文件路径确实存在于清单中
     - 散文是为人类开发者撰写的，不是格式化为智能体可消费的结构化数据
     - 现有文档仅在直接相关时内联链接，不在附录中收集
     - 所有文件名、路径、命令、代码引用和技术术语都使用反引号格式
     - Markdown 样式全程一致（标题、加粗、代码块、表格）

  4. **生成后选项**：写入后，使用平台的阻塞式问题工具呈现选项：
     - 打开文件以供审阅
     - 提交文件
     - 完成

  **参考模式：**
  - `skills/ce-plan/SKILL.md` -- 先研究后撰写的编排、平台无关的工具引用
  - `skills/claude-permissions-optimizer/SKILL.md` -- 脚本优先执行模式
  - `plugins/compound-engineering/AGENTS.md` 中的 skill 合规清单

  **测试场景：**
  - skill description 在 "generate onboarding"、"onboard new contributor"、"create ONBOARDING.md"、"document this codebase for new developers" 时触发
  - skill 将运行清单脚本作为第一个动作
  - skill 读取清单识别的关键文件，而非任意文件
  - 生成的 ONBOARDING.md 恰好包含五个部分
  - skill 不会问用户要记录什么 — 它自主分类
  - ONBOARDING.md 中引用的文件路径与仓库中的真实文件对应

  **验证：**
  - SKILL.md 通过合规清单（无硬编码工具名、祈使语气、markdown 链接脚本、平台无关问题模式）
  - 针对真实仓库运行 skill 产生可读的 ONBOARDING.md，包含全部五个部分
  - 重新运行 skill 会从头重新生成文件（无 diff 或更新行为）

- [ ] **单元 3：更新 README 并验证插件**

  **目标：** 在插件 README 中注册新 skill 并验证插件一致性。

  **需求：** R1

  **依赖：** 单元 2

  **文件：**
  - 修改：`plugins/compound-engineering/README.md`

  **方法：**

  在 README.md 的 **Workflow Utilities** 表格中添加 `onboarding`：

  ```
  | `/onboarding` | 生成 ONBOARDING.md，帮助新贡献者理解代码库 |
  ```

  如果组件表中的 skill 数量现在不准确（当前为 "40+"），则更新它。

  **参考模式：**
  - 现有 README skill 表格格式和描述

  **测试场景：**
  - Skill 出现在正确的分类表格中
  - 描述简洁且与 SKILL.md 描述意图一致
  - 组件数量准确

  **验证：**
  - `bun run release:validate` 通过
  - README skill 数量与实际 skill 数量匹配

## 系统级影响

- **交互图：** 该 skill 是独立的 — 无回调、中间件或跨 skill 依赖。其他 skill 不会调用它。
- **错误传播：** 如果清单脚本失败（JSON 格式错误、权限错误），skill 应报告错误并停止，而不是尝试从不完整的数据写入 ONBOARDING.md。
- **API 表面对等性：** 该 skill 输出文件，不是 API。无对等性顾虑。
- **集成覆盖：** 针对真实仓库的手动测试是主要集成检查。清单脚本获得单元测试。

## 风险与依赖

- **清单脚本通用性**：脚本需要处理任何语言/框架的仓库。风险：对较少见技术栈的生态系统检测存在边缘情况。缓解：从最常见的生态系统（Node、Python、Ruby、Go、Rust）开始，对其他系统优雅降级（仍然生成结构和文档，只是跳过框架特定的入口点检测）。
- **输出质量方差**：ONBOARDING.md 的质量严重依赖模型的合成能力，而能力因代码库复杂度而异。缓解：SKILL.md 中的质量栏设定了明确期望，五节结构限制了范围。
- **Token 预算**：大型代码库可能产生大型清单或需要读取许多文件。缓解：清单脚本限制目录深度，SKILL.md 将文件读取限制在约 10-15 个关键文件。

## 来源与参考

- **来源文档：** [docs/brainstorms/2026-03-25-vonboarding-skill-requirements.md](../brainstorms/2026-03-25-vonboarding-skill-requirements.md)
- 脚本优先架构：[docs/solutions/skill-design/script-first-skill-architecture.md](../solutions/skill-design/script-first-skill-architecture.md)
- Compound-refresh 经验：[docs/solutions/skill-design/compound-refresh-skill-improvements.md](../solutions/skill-design/compound-refresh-skill-improvements.md)
- Repo-research-analyst 智能体：`plugins/compound-engineering/agents/research/repo-research-analyst.md`
- Skill 合规清单：`plugins/compound-engineering/AGENTS.md`
