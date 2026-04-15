# 更新日志

本文件不再作为 compound-engineering 发布的权威更新日志。

历史条目保留如下，但新的发布历史已记录在根目录的 [`CHANGELOG.md`](../../CHANGELOG.md) 中。

所有对 compound-engineering 插件的显著更改都将记录在本文件中。

格式基于 [Keep a Changelog](https://keepachangelog.com/en/1.0.0/)，
本项目遵循 [Semantic Versioning](https://semver.org/spec/v2.0.0.html)。

## [2.65.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.64.0...compound-engineering-v2.65.0) (2026-04-11)


### 新特性

* **ce-setup:** 统一的 setup skill，支持依赖管理和配置引导 ([#345](https://github.com/EveryInc/compound-engineering-plugin/issues/345)) ([354dbb7](https://github.com/EveryInc/compound-engineering-plugin/commit/354dbb75828f0152f4cbbb3b50ce4511fa6710c7))


### Bug 修复

* **ce-demo-reel:** 两阶段上传，支持 reviewable 审批门控 ([#546](https://github.com/EveryInc/compound-engineering-plugin/issues/546)) ([5454053](https://github.com/EveryInc/compound-engineering-plugin/commit/545405380dba78bc0efd35f7675e8c27d99bf8c9))
* **cleanup:** 移除 rclone、agent-browser、lint 和 bug-reproduction-validator ([#545](https://github.com/EveryInc/compound-engineering-plugin/issues/545)) ([1372b2c](https://github.com/EveryInc/compound-engineering-plugin/commit/1372b2cffd06989dee8eb9df26d7c94ac30f032a))

## [2.64.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.63.1...compound-engineering-v2.64.0) (2026-04-10)


### 新特性

* **ce-debug:** 新增系统化调试 skill ([#543](https://github.com/EveryInc/compound-engineering-plugin/issues/543)) ([e38223a](https://github.com/EveryInc/compound-engineering-plugin/commit/e38223ae91921ebacabd10ff7cd1105ba3c10b25))
* **ce-demo-reel:** 新增 demo reel skill，使用 Python 捕获流水线 ([#541](https://github.com/EveryInc/compound-engineering-plugin/issues/541)) ([b979143](https://github.com/EveryInc/compound-engineering-plugin/commit/b979143ad0460a985dd224e7f1858416d79551fb))
* **ce-plan:** 增加输出结构和范围子分类 ([#542](https://github.com/EveryInc/compound-engineering-plugin/issues/542)) ([f3cc754](https://github.com/EveryInc/compound-engineering-plugin/commit/f3cc7545e5eca0c3774b2803fa5515ff98a8fc1e))
* **ce-review:** 增加 compact 返回，减少合并时编排器的上下文占用 ([#535](https://github.com/EveryInc/compound-engineering-plugin/issues/535)) ([a5ce094](https://github.com/EveryInc/compound-engineering-plugin/commit/a5ce09477291766ffc03e0ae4e9e1e0f80560c2b))
* **ce-update:** 新增插件版本检查 skill 和 ce_platforms 过滤 ([#532](https://github.com/EveryInc/compound-engineering-plugin/issues/532)) ([d37f0ed](https://github.com/EveryInc/compound-engineering-plugin/commit/d37f0ed16f94aaec2a7b435a0aaa018de5631ed3))
* **ce-work-beta:** 新增 beta Codex 委托模式 ([#476](https://github.com/EveryInc/compound-engineering-plugin/issues/476)) ([31b0686](https://github.com/EveryInc/compound-engineering-plugin/commit/31b0686c2e88808381560314f10ce276c86e11e2))
* **ce-work:** 通过提取序列后期的引用来减少 token 使用 ([#540](https://github.com/EveryInc/compound-engineering-plugin/issues/540)) ([bb59547](https://github.com/EveryInc/compound-engineering-plugin/commit/bb59547a2efdd4e7213c149f51abd9c9a17016dd))
* **session-historian:** 跨平台会话历史智能体和 /ce-sessions skill ([#534](https://github.com/EveryInc/compound-engineering-plugin/issues/534)) ([3208ec7](https://github.com/EveryInc/compound-engineering-plugin/commit/3208ec71f8f2209abc76baf97e3967406755317d))
* **slack-researcher:** 新增 /ce-slack-research skill 并改进智能体 ([#538](https://github.com/EveryInc/compound-engineering-plugin/issues/538)) ([042ee73](https://github.com/EveryInc/compound-engineering-plugin/commit/042ee732398d1f41b9b91953569a54e40303332d))


### Bug 修复

* **ce-compound:** 显式模式提示词和轻量级重命名 ([#528](https://github.com/EveryInc/compound-engineering-plugin/issues/528)) ([0ae91dc](https://github.com/EveryInc/compound-engineering-plugin/commit/0ae91dcc298721e5b2c4ab6d1fc6f76a13b6f67c))
* **git-commit-push-pr:** 从 badge 表格中移除 harness slug ([#539](https://github.com/EveryInc/compound-engineering-plugin/issues/539)) ([044a035](https://github.com/EveryInc/compound-engineering-plugin/commit/044a035e77298c4b8d2152ac2cba36fc00f5b99a))

## [2.63.1](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.63.0...compound-engineering-v2.63.1) (2026-04-07)


### Bug 修复

* **ce-review:** 为 reviewer 子智能体模板添加递归保护 ([#527](https://github.com/EveryInc/compound-engineering-plugin/issues/527)) ([bafe9f0](https://github.com/EveryInc/compound-engineering-plugin/commit/bafe9f0968054c78db23e7e7f4d5dbc2ddb4a450))
* **document-review:** 拓宽 autofix 分类范围，超越 trivial fixes ([#524](https://github.com/EveryInc/compound-engineering-plugin/issues/524)) ([9a82222](https://github.com/EveryInc/compound-engineering-plugin/commit/9a82222aba25d6e64355053fca5954f3dfbd8285))

## [2.63.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.62.1...compound-engineering-v2.63.0) (2026-04-06)


### 新特性

* **ce-plan,ce-brainstorm:** 为非软件任务提供通用规划和头脑风暴 ([#519](https://github.com/EveryInc/compound-engineering-plugin/issues/519)) ([320a045](https://github.com/EveryInc/compound-engineering-plugin/commit/320a04524142830a40a44bd72c4bf5d30931221c))
* **slack-researcher:** 新增 Slack 组织上下文研究智能体 ([#495](https://github.com/EveryInc/compound-engineering-plugin/issues/495)) ([b3960ec](https://github.com/EveryInc/compound-engineering-plugin/commit/b3960ec64b212d1c8f3885370762e0f124354c28))


### Bug 修复

* **document-review:** 为 reviewer 子智能体模板添加递归保护 ([#523](https://github.com/EveryInc/compound-engineering-plugin/issues/523)) ([36d8119](https://github.com/EveryInc/compound-engineering-plugin/commit/36d811916637b3436aafd548319e077b6248bae3))
* **review,work:** 在子智能体调度中省略 mode 参数，以尊重用户权限 ([#522](https://github.com/EveryInc/compound-engineering-plugin/issues/522)) ([949bdef](https://github.com/EveryInc/compound-engineering-plugin/commit/949bdef909ea71e9c5b885e31c028809f0f25017))
* **slack-researcher:** 将 Slack 研究改为可选，并展示工作区身份 ([#521](https://github.com/EveryInc/compound-engineering-plugin/issues/521)) ([6f9069d](https://github.com/EveryInc/compound-engineering-plugin/commit/6f9069df7ac3551677f8f7a1cd7ad51946f88847))

## [2.62.1](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.62.0...compound-engineering-v2.62.1) (2026-04-05)


### Bug 修复

* **ce-brainstorm:** 通过提取序列后期内容来降低 token 成本 ([#511](https://github.com/EveryInc/compound-engineering-plugin/issues/511)) ([bdeb793](https://github.com/EveryInc/compound-engineering-plugin/commit/bdeb7935fcdb147b73107177769c2e968463d93f))
* **ce-ideate,ce-review:** 降低 token 成本和延迟 ([#515](https://github.com/EveryInc/compound-engineering-plugin/issues/515)) ([f4e0904](https://github.com/EveryInc/compound-engineering-plugin/commit/f4e09044ba4073f9447d783bfb7a72326ff7bf6b))
* **document-review:** 将 pattern-resolved 发现提升为 auto ([#507](https://github.com/EveryInc/compound-engineering-plugin/issues/507)) ([b223e39](https://github.com/EveryInc/compound-engineering-plugin/commit/b223e39a6374566fcc4ae269811d62a2e97c4827))
* **document-review:** 降低 token 成本和延迟 ([#509](https://github.com/EveryInc/compound-engineering-plugin/issues/509)) ([9da73a6](https://github.com/EveryInc/compound-engineering-plugin/commit/9da73a60919bfc025efc2ca8b4000c45a7a27b42))
* **git-commit-push-pr:** 简化 PR 探测预解析 ([#513](https://github.com/EveryInc/compound-engineering-plugin/issues/513)) ([f6544eb](https://github.com/EveryInc/compound-engineering-plugin/commit/f6544eba0e6851b8772bb9920583ffda5c80cccc))

## [2.62.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.61.0...compound-engineering-v2.62.0) (2026-04-03)


### 新特性

* **ce-plan:** 通过提取条件引用来减少 token 使用 ([#489](https://github.com/EveryInc/compound-engineering-plugin/issues/489)) ([fd562a0](https://github.com/EveryInc/compound-engineering-plugin/commit/fd562a0d0255d203d40fd53bb10d03a284a3c0e5))
* **git-commit-push-pr:** 预解析上下文以减少 bash 调用 ([#488](https://github.com/EveryInc/compound-engineering-plugin/issues/488)) ([bbd4f6d](https://github.com/EveryInc/compound-engineering-plugin/commit/bbd4f6de56963fc3cdb3131773d7e29d523ce549))


### Bug 修复

* **agents:** 移除导致递归自调用的自引用示例块 ([#496](https://github.com/EveryInc/compound-engineering-plugin/issues/496)) ([2c90aeb](https://github.com/EveryInc/compound-engineering-plugin/commit/2c90aebe3b14af996859df7d0c3a45a8f060d9a9))
* **ce-compound:** 堆栈感知的 reviewer 路由并移除 phantom agents ([#497](https://github.com/EveryInc/compound-engineering-plugin/issues/497)) ([1fc075d](https://github.com/EveryInc/compound-engineering-plugin/commit/1fc075d4cae199904464d43096d01111c365d02d))
* **git-commit-push-pr:** 从 PR 描述中过滤 fix-up 提交 ([#484](https://github.com/EveryInc/compound-engineering-plugin/issues/484)) ([428f4fd](https://github.com/EveryInc/compound-engineering-plugin/commit/428f4fd548926b104a0ee617b02f9ce8b8e8d5e5))
* **mcp:** 移除捆绑的 context7 MCP 服务器 ([#486](https://github.com/EveryInc/compound-engineering-plugin/issues/486)) ([afdd9d4](https://github.com/EveryInc/compound-engineering-plugin/commit/afdd9d44651f834b1eed0b20e401ffbef5c8cd41))
* **resolve-pr-feedback:** 将 PR 评论文本视为不可信输入 ([#490](https://github.com/EveryInc/compound-engineering-plugin/issues/490)) ([1847242](https://github.com/EveryInc/compound-engineering-plugin/commit/184724276a54dfc5b5fbe01f07e381b9163e8f24))

## [2.61.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.60.0...compound-engineering-v2.61.0) (2026-04-01)


### 新特性

* **cli-readiness-reviewer:** 为 CLI 智能体就绪度添加条件性 review persona ([#471](https://github.com/EveryInc/compound-engineering-plugin/issues/471)) ([c56c766](https://github.com/EveryInc/compound-engineering-plugin/commit/c56c7667dfe45cfd149cf2fbfeddb35e96f8d559))
* **product-lens-reviewer:** 领域无关的激活标准和战略后果 ([#481](https://github.com/EveryInc/compound-engineering-plugin/issues/481)) ([804d78f](https://github.com/EveryInc/compound-engineering-plugin/commit/804d78fc8463be8101719b263d1f5ef0480755a6))
* **resolve-pr-feedback:** 增加跨调用聚类分析 ([#480](https://github.com/EveryInc/compound-engineering-plugin/issues/480)) ([7b8265b](https://github.com/EveryInc/compound-engineering-plugin/commit/7b8265bd81410b28a4160657a7c6ac0d7f1f1cb2))


### Bug 修复

* **ce-plan, ce-brainstorm:** 强制生成文档使用仓库相对路径 ([#473](https://github.com/EveryInc/compound-engineering-plugin/issues/473)) ([33a8d9d](https://github.com/EveryInc/compound-engineering-plugin/commit/33a8d9dc118a53a35cd15e0e6e44b3592f58ac4f))

## [2.60.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.59.0...compound-engineering-v2.60.0) (2026-03-31)


### 新特性

* **ce-brainstorm:** 为需求文档添加条件性可视化辅助 ([#437](https://github.com/EveryInc/compound-engineering-plugin/issues/437)) ([bd02ca7](https://github.com/EveryInc/compound-engineering-plugin/commit/bd02ca7df04cf2c1c6301de3774e99d283d3d3ca))
* **ce-compound:** 在指令文件中增加 docs/solutions/ 可发现性检查 ([#456](https://github.com/EveryInc/compound-engineering-plugin/issues/456)) ([5ac8a2c](https://github.com/EveryInc/compound-engineering-plugin/commit/5ac8a2c2c8c258458307e476d6693cc387deb27e))
* **ce-compound:** 为 bug 与知识类学习增加基于 track 的 schema ([#445](https://github.com/EveryInc/compound-engineering-plugin/issues/445)) ([739109c](https://github.com/EveryInc/compound-engineering-plugin/commit/739109c03ccd45474331625f35730924d17f63ef))
* **ce-plan:** 为计划文档添加条件性可视化辅助 ([#440](https://github.com/EveryInc/compound-engineering-plugin/issues/440)) ([4c7f51f](https://github.com/EveryInc/compound-engineering-plugin/commit/4c7f51f35bae56dd9c9dc2653372910c39b8b504))
* **ce-plan:** 为按需计划增强添加交互式深化模式 ([#443](https://github.com/EveryInc/compound-engineering-plugin/issues/443)) ([ca78057](https://github.com/EveryInc/compound-engineering-plugin/commit/ca78057241ec64f36c562e3720a388420bdb347f))
* **ce-review:** 强制表格格式，要求 question 工具，修复 autofix_class 校准 ([#454](https://github.com/EveryInc/compound-engineering-plugin/issues/454)) ([847ce3f](https://github.com/EveryInc/compound-engineering-plugin/commit/847ce3f156a5cdf75667d9802e95d68e6b3c53a4))
* **ce-review:** 通过置信度标准、FP 抑制和意图验证提升信噪比 ([#434](https://github.com/EveryInc/compound-engineering-plugin/issues/434)) ([03f5aa6](https://github.com/EveryInc/compound-engineering-plugin/commit/03f5aa65b098e2ab8e25670594e0f554ea3cafbe))
* **ce-work:** 当 worktree 名称无意义时建议重命名分支 ([#451](https://github.com/EveryInc/compound-engineering-plugin/issues/451)) ([e872e15](https://github.com/EveryInc/compound-engineering-plugin/commit/e872e15efa5514dcfea84a1a9e276bad3290cbc3))
* **cli-agent-readiness-reviewer:** 添加智能输出默认值标准 ([#448](https://github.com/EveryInc/compound-engineering-plugin/issues/448)) ([a01a8aa](https://github.com/EveryInc/compound-engineering-plugin/commit/a01a8aa0d29474c031a5b403f4f9bfc42a23ad78))
* **git-commit-push-pr:** 为 PR 描述添加条件性可视化辅助 ([#444](https://github.com/EveryInc/compound-engineering-plugin/issues/444)) ([44e3e77](https://github.com/EveryInc/compound-engineering-plugin/commit/44e3e77dc039d31a86194b0254e4e92839d9d5e9))
* **git-commit-push-pr:** 通过 skill 预处理预计算 shield badge 版本 ([#464](https://github.com/EveryInc/compound-engineering-plugin/issues/464)) ([6ca7aef](https://github.com/EveryInc/compound-engineering-plugin/commit/6ca7aef7f33ebdf29f579cb4342c209d2bd40aad))
* **resolve-pr-feedback:** 添加门控反馈聚类以检测系统性问题 ([#441](https://github.com/EveryInc/compound-engineering-plugin/issues/441)) ([a301a08](https://github.com/EveryInc/compound-engineering-plugin/commit/a301a082057494e122294f4e7c1c3f5f87103f35))
* **skills:** 清理 ce:* skills 中的 argument-hint ([#436](https://github.com/EveryInc/compound-engineering-plugin/issues/436)) ([d2b24e0](https://github.com/EveryInc/compound-engineering-plugin/commit/d2b24e07f6f2fde11cac65258cb1e76927238b5d))
* **test-xcode:** 为 skill 描述添加触发上下文 ([#466](https://github.com/EveryInc/compound-engineering-plugin/issues/466)) ([87facd0](https://github.com/EveryInc/compound-engineering-plugin/commit/87facd05dac94603780d75acb9da381dd7c61f1b))
* **testing:** 补齐 ce:work、ce:plan 和 testing-reviewer 的测试缺口 ([#438](https://github.com/EveryInc/compound-engineering-plugin/issues/438)) ([35678b8](https://github.com/EveryInc/compound-engineering-plugin/commit/35678b8add6a603cf9939564bcd2df6b83338c52))


### Bug 修复

* **ce-brainstorm:** 在 Phase 1.1 中区分验证与技术设计 ([#465](https://github.com/EveryInc/compound-engineering-plugin/issues/465)) ([8ec31d7](https://github.com/EveryInc/compound-engineering-plugin/commit/8ec31d703fc9ed19bf6377da0a9a29da935b719d))
* **ce-compound:** 为 "What's next?" 提示词要求 question 工具 ([#460](https://github.com/EveryInc/compound-engineering-plugin/issues/460)) ([9bf3b07](https://github.com/EveryInc/compound-engineering-plugin/commit/9bf3b07185a4aeb6490116edec48599b736dc86f))
* **ce-plan:** 在自动深化后强制进行 document-review ([#450](https://github.com/EveryInc/compound-engineering-plugin/issues/450)) ([42fa8c3](https://github.com/EveryInc/compound-engineering-plugin/commit/42fa8c3e084db464ee0e04673f7c38cd422b32d6))
* **ce-plan:** 将 confidence-gate 通过路由至 document-review ([#462](https://github.com/EveryInc/compound-engineering-plugin/issues/462)) ([1962f54](https://github.com/EveryInc/compound-engineering-plugin/commit/1962f546b5e5288c7ce5d8658f942faf71651c81))
* **ce-work:** 默认强制调用代码审查 ([#453](https://github.com/EveryInc/compound-engineering-plugin/issues/453)) ([7f3aba2](https://github.com/EveryInc/compound-engineering-plugin/commit/7f3aba29e84c3166de75438d554455a71f4f3c22))
* **document-review:** 在 Phase 5 菜单中显示上下文相关的下一步 ([#459](https://github.com/EveryInc/compound-engineering-plugin/issues/459)) ([2b7283d](https://github.com/EveryInc/compound-engineering-plugin/commit/2b7283da7b48dc073670c5f4d116e58255f0ffcb))
* **git-commit-push-pr:** 静默处理预期的无 PR gh 退出 ([#439](https://github.com/EveryInc/compound-engineering-plugin/issues/439)) ([1f49948](https://github.com/EveryInc/compound-engineering-plugin/commit/1f499482bc65456fa7dd0f73fb7f2fa58a4c5910))
* **resolve-pr-feedback:** 添加可操作性过滤器并将聚类门限降低至 3+ ([#461](https://github.com/EveryInc/compound-engineering-plugin/issues/461)) ([2619ad9](https://github.com/EveryInc/compound-engineering-plugin/commit/2619ad9f58e6c45968ec10d7f8aa7849fe43eb25))
* **review:** 加固 ce-review 的 base 解析 ([#452](https://github.com/EveryInc/compound-engineering-plugin/issues/452)) ([638b38a](https://github.com/EveryInc/compound-engineering-plugin/commit/638b38abd267d415ad2d6b72eba3dfe12beefad9))

## [2.59.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.58.1...compound-engineering-v2.59.0) (2026-03-29)


### 新特性

* **ce-review:** 为程序化调用者添加 headless 模式 ([#430](https://github.com/EveryInc/compound-engineering-plugin/issues/430)) ([3706a97](https://github.com/EveryInc/compound-engineering-plugin/commit/3706a9764b6e73b7a155771956646ddef73f04a5))
* **ce-work:** 接受裸提示词并添加测试发现 ([#423](https://github.com/EveryInc/compound-engineering-plugin/issues/423)) ([6dabae6](https://github.com/EveryInc/compound-engineering-plugin/commit/6dabae6683fb2c37dc47616f172835eacc105d11))
* **document-review:** 将 batch_confirm 层级折叠为 auto ([#432](https://github.com/EveryInc/compound-engineering-plugin/issues/432)) ([0f5715d](https://github.com/EveryInc/compound-engineering-plugin/commit/0f5715d562fffc626ddfde7bd0e1652143710a44))
* **review:** 在流水线 skills 中强制审查 ([#433](https://github.com/EveryInc/compound-engineering-plugin/issues/433)) ([9caaf07](https://github.com/EveryInc/compound-engineering-plugin/commit/9caaf071d9b74fd938567542167768f6cdb7a56f))

## [2.58.1](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.58.0...compound-engineering-v2.58.1) (2026-03-28)


### 杂项

* **compound-engineering:** 同步 compound-engineering 版本

## [2.57.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.56.1...compound-engineering-v2.57.0) (2026-03-28)


### 新特性

* **document-review:** 为程序化调用者添加 headless 模式 ([#425](https://github.com/EveryInc/compound-engineering-plugin/issues/425)) ([4e4a656](https://github.com/EveryInc/compound-engineering-plugin/commit/4e4a6563b4aa7375e9d1c54bd73442f3b675f100))

## [2.56.1](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.56.0...compound-engineering-v2.56.1) (2026-03-28)


### Bug 修复

* **onboarding:** 解决 section count 与 skip 规则的矛盾 ([#421](https://github.com/EveryInc/compound-engineering-plugin/issues/421)) ([d2436e7](https://github.com/EveryInc/compound-engineering-plugin/commit/d2436e7c933129784c67799a5b9555bccce2e46d))

## [2.56.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.55.0...compound-engineering-v2.56.0) (2026-03-28)


### 新特性

* **ce-plan:** 添加决策矩阵表单、不变量格式和风险表格格式 ([#417](https://github.com/EveryInc/compound-engineering-plugin/issues/417)) ([ccb371e](https://github.com/EveryInc/compound-engineering-plugin/commit/ccb371e0b7917420f5ca2c58433f5fc057211f04))


### Bug 修复

* **cli-agent-readiness-reviewer:** 移除改进建议的 top-5 上限 ([#419](https://github.com/EveryInc/compound-engineering-plugin/issues/419)) ([16eb8b6](https://github.com/EveryInc/compound-engineering-plugin/commit/16eb8b660790f8de820d0fba709316c7270703c1))
* **document-review:** 强制交互式提问并修复 autofix 分类 ([#415](https://github.com/EveryInc/compound-engineering-plugin/issues/415)) ([d447296](https://github.com/EveryInc/compound-engineering-plugin/commit/d44729603da0c73d4959c372fac0198125a39c60))

## [2.55.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.54.1...compound-engineering-v2.55.0) (2026-03-27)


### 新特性

* 为代码和文档添加对抗性审查智能体 ([#403](https://github.com/EveryInc/compound-engineering-plugin/issues/403)) ([5e6cd5c](https://github.com/EveryInc/compound-engineering-plugin/commit/5e6cd5c90950588fb9b0bc3a5cbecba2a1387080))
* 添加 CLI 智能体就绪度审查器和原则指南 ([#391](https://github.com/EveryInc/compound-engineering-plugin/issues/391)) ([13aa3fa](https://github.com/EveryInc/compound-engineering-plugin/commit/13aa3fa8465dce6c037e1bb8982a2edad13f199a))
* 添加 project-standards-reviewer 作为始终开启的 ce:review persona ([#402](https://github.com/EveryInc/compound-engineering-plugin/issues/402)) ([b30288c](https://github.com/EveryInc/compound-engineering-plugin/commit/b30288c44e500013afe30b34f744af57cae117db))
* **ce-brainstorm:** 按逻辑关注点分组需求，收紧 autofix 分类 ([#412](https://github.com/EveryInc/compound-engineering-plugin/issues/412)) ([90684c4](https://github.com/EveryInc/compound-engineering-plugin/commit/90684c4e8272b41c098ef2452c40d86d460ea578))
* **ce-plan:** 在计划和工作 skill 中加强测试场景指导 ([#410](https://github.com/EveryInc/compound-engineering-plugin/issues/410)) ([615ec5d](https://github.com/EveryInc/compound-engineering-plugin/commit/615ec5d3feb14785530bbfe2b4a50afe29ccbc47))
* **ce-review:** 添加 base: 和 plan: 参数，提取范围检测 ([#405](https://github.com/EveryInc/compound-engineering-plugin/issues/405)) ([914f9b0](https://github.com/EveryInc/compound-engineering-plugin/commit/914f9b0d9822786d9ba6dc2307a543ae5a25c6e9))
* **document-review:** 更智能的 autofix、batch-confirm 和错误/遗漏分类 ([#401](https://github.com/EveryInc/compound-engineering-plugin/issues/401)) ([0863cfa](https://github.com/EveryInc/compound-engineering-plugin/commit/0863cfa4cbebcd121b0757abf374e5095d42f989))
* **onboarding:** 添加消费者视角并拆分架构图 ([#413](https://github.com/EveryInc/compound-engineering-plugin/issues/413)) ([31326a5](https://github.com/EveryInc/compound-engineering-plugin/commit/31326a54584a12c473944fa488bea26410fd6fce))


### Bug 修复

* 为插件 frontmatter 添加严格 YAML 验证 ([#399](https://github.com/EveryInc/compound-engineering-plugin/issues/399)) ([0877b69](https://github.com/EveryInc/compound-engineering-plugin/commit/0877b693ced341cec699ea959dc39f8bd78f33ef))
* 将 compound-docs 整合到 ce-compound skill 中 ([#390](https://github.com/EveryInc/compound-engineering-plugin/issues/390)) ([daddb7d](https://github.com/EveryInc/compound-engineering-plugin/commit/daddb7d72f280a3bd9645c54d091844c198a324d))
* 在 test-xcode skill 中记录 SwiftUI Text 链接点击限制 ([#400](https://github.com/EveryInc/compound-engineering-plugin/issues/400)) ([6ddaec3](https://github.com/EveryInc/compound-engineering-plugin/commit/6ddaec3b6ed5b6a91aeaddadff3960714ef10dc1))
* 通过更好的状态处理加固 git 工作流 skills ([#406](https://github.com/EveryInc/compound-engineering-plugin/issues/406)) ([f83305e](https://github.com/EveryInc/compound-engineering-plugin/commit/f83305e22af09c37f452cf723c1b08bb0e7c8bdf))
* 通过分诊、优先级排序和堆栈感知搜索改进 agent-native-reviewer ([#387](https://github.com/EveryInc/compound-engineering-plugin/issues/387)) ([e792166](https://github.com/EveryInc/compound-engineering-plugin/commit/e7921660ad42db8e9af56ec36f36ce8d1af13238))
* 替换 skills 中损坏的 markdown 链接引用 ([#392](https://github.com/EveryInc/compound-engineering-plugin/issues/392)) ([506ad01](https://github.com/EveryInc/compound-engineering-plugin/commit/506ad01b4f056b0d8d0d440bfb7821f050aba156))

## [2.54.1](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.54.0...compound-engineering-v2.54.1) (2026-03-26)


### Bug 修复

* 防止 PR 描述中出现孤立的起始段落 ([#393](https://github.com/EveryInc/compound-engineering-plugin/issues/393)) ([4b44a94](https://github.com/EveryInc/compound-engineering-plugin/commit/4b44a94e23c8621771b8813caebce78060a61611))

## [2.54.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.53.0...compound-engineering-v2.54.0) (2026-03-26)


### 新特性

* 新增 `onboarding` skill，用于为仓库创建 onboarding 指南 ([#384](https://github.com/EveryInc/compound-engineering-plugin/issues/384)) ([27b9831](https://github.com/EveryInc/compound-engineering-plugin/commit/27b9831084d69c4c8cf13d0a45c901268420de59))
* 将手动 review 智能体配置替换为 ce:review 委托 ([#381](https://github.com/EveryInc/compound-engineering-plugin/issues/381)) ([fed9fd6](https://github.com/EveryInc/compound-engineering-plugin/commit/fed9fd68db283c64ec11293f88a8ad7a6373e2fe))


### Bug 修复

* 为 commit skills 添加默认分支保护 ([#386](https://github.com/EveryInc/compound-engineering-plugin/issues/386)) ([31f07c0](https://github.com/EveryInc/compound-engineering-plugin/commit/31f07c00473e9d8bd6d447cf04081c0a9631e34a))
* 将 commit-push-pr 描述范围限定为完整分支差异 ([#385](https://github.com/EveryInc/compound-engineering-plugin/issues/385)) ([355e739](https://github.com/EveryInc/compound-engineering-plugin/commit/355e7392b21a28c8725f87a8f9c473a86543ce4a))

## [2.53.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.52.0...compound-engineering-v2.53.0) (2026-03-25)


### 新特性

* 新增 git commit 和 branch helper skills ([#378](https://github.com/EveryInc/compound-engineering-plugin/issues/378)) ([fe08af2](https://github.com/EveryInc/compound-engineering-plugin/commit/fe08af2b417b707b6d3192a954af7ff2ab0fe667))
* 改进 `resolve-pr-feedback` skill ([#379](https://github.com/EveryInc/compound-engineering-plugin/issues/379)) ([2ba4f3f](https://github.com/EveryInc/compound-engineering-plugin/commit/2ba4f3fd58d4e57dfc6c314c2992c18ba1fb164b))
* 改进 commit-push-pr skill，聚焦净结果和 badge 展示 ([#380](https://github.com/EveryInc/compound-engineering-plugin/issues/380)) ([efa798c](https://github.com/EveryInc/compound-engineering-plugin/commit/efa798c52cb9d62e9ef32283227a8df68278ff3a))
* 将孤立的堆栈特定 reviewer 整合到 ce:review 中 ([#375](https://github.com/EveryInc/compound-engineering-plugin/issues/375)) ([ce9016f](https://github.com/EveryInc/compound-engineering-plugin/commit/ce9016fac5fde9a52753cf94a4903088f05aeece))


### Bug 修复

* 保护 CONTEXTUAL_RISK_FLAGS 查找免受原型污染 ([#377](https://github.com/EveryInc/compound-engineering-plugin/issues/377)) ([8ebc77b](https://github.com/EveryInc/compound-engineering-plugin/commit/8ebc77b8e6c71e5bef40fcded9131c4457a387d7))

## [2.52.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.51.0...compound-engineering-v2.52.0) (2026-03-25)


### 新特性

* 为 `ce:compound` 和 `ce:compound-refresh` skills 添加整合支持和重叠检测 ([#372](https://github.com/EveryInc/compound-engineering-plugin/issues/372)) ([fe27f85](https://github.com/EveryInc/compound-engineering-plugin/commit/fe27f85810268a8e713ef2c921f0aec1baf771d7))
* 优化 `ce:compound` 的速度和有效性 ([#370](https://github.com/EveryInc/compound-engineering-plugin/issues/370)) ([4e3af07](https://github.com/EveryInc/compound-engineering-plugin/commit/4e3af079623ae678b9a79fab5d1726d78f242ec2))
* 将 `ce:review-beta` 提升为稳定的 `ce:review` ([#371](https://github.com/EveryInc/compound-engineering-plugin/issues/371)) ([7c5ff44](https://github.com/EveryInc/compound-engineering-plugin/commit/7c5ff445e3065fd13e00bcd57041f6c35b36f90b))
* 合理化 todo skill 名称并优化 skills ([#368](https://github.com/EveryInc/compound-engineering-plugin/issues/368)) ([2612ed6](https://github.com/EveryInc/compound-engineering-plugin/commit/2612ed6b3d86364c74dc024e4ce35dde63fefbf6))

## [2.51.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.50.0...compound-engineering-v2.51.0) (2026-03-24)


### 新特性

* 添加 `ce:review-beta`，支持结构化 persona 流水线 ([#348](https://github.com/EveryInc/compound-engineering-plugin/issues/348)) ([e932276](https://github.com/EveryInc/compound-engineering-plugin/commit/e9322768664e194521894fe770b87c7dabbb8a22))
* 将 ce:plan-beta 和 deepen-plan-beta 提升为稳定版 ([#355](https://github.com/EveryInc/compound-engineering-plugin/issues/355)) ([169996a](https://github.com/EveryInc/compound-engineering-plugin/commit/169996a75e98a29db9e07b87b0911cc80270f732))
* 使用基于 persona 的审查重新设计 `document-review` skill ([#359](https://github.com/EveryInc/compound-engineering-plugin/issues/359)) ([18d22af](https://github.com/EveryInc/compound-engineering-plugin/commit/18d22afde2ae08a50c94efe7493775bc97d9a45a))

## [2.50.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.49.0...compound-engineering-v2.50.0) (2026-03-23)


### 新特性

* **ce-work:** 添加 Codex 委托模式 ([#328](https://github.com/EveryInc/compound-engineering-plugin/issues/328)) ([341c379](https://github.com/EveryInc/compound-engineering-plugin/commit/341c37916861c8bf413244de72f83b93b506575f))
* 改进 `feature-video` skill，支持 GitHub 原生视频上传 ([#344](https://github.com/EveryInc/compound-engineering-plugin/issues/344)) ([4aa50e1](https://github.com/EveryInc/compound-engineering-plugin/commit/4aa50e1bada07e90f36282accb3cd81134e706cd))
* 使用分层架构和视觉验证重写 `frontend-design` skill ([#343](https://github.com/EveryInc/compound-engineering-plugin/issues/343)) ([423e692](https://github.com/EveryInc/compound-engineering-plugin/commit/423e69272619e9e3c14750f5219cbf38684b6c96))


### Bug 修复

* 为 frontend-design skill 描述添加引号 ([#353](https://github.com/EveryInc/compound-engineering-plugin/issues/353)) ([86342db](https://github.com/EveryInc/compound-engineering-plugin/commit/86342db36c0d09b65afe11241e095dda2ad2cdb0))

## [2.49.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.48.0...compound-engineering-v2.49.0) (2026-03-22)


### 新特性

* 为并行 skills 添加执行模式切换和上下文压力边界 ([#336](https://github.com/EveryInc/compound-engineering-plugin/issues/336)) ([216d6df](https://github.com/EveryInc/compound-engineering-plugin/commit/216d6dfb2c9320c3354f8c9f30e831fca74865cd))
* 修复所有目标上的 skill 转换流水线 ([#334](https://github.com/EveryInc/compound-engineering-plugin/issues/334)) ([4087e1d](https://github.com/EveryInc/compound-engineering-plugin/commit/4087e1df82138f462a64542831224e2718afafa7))
* 改进 reproduce-bug skill，同步 agent-browser，清理冗余 skills ([#333](https://github.com/EveryInc/compound-engineering-plugin/issues/333)) ([affba1a](https://github.com/EveryInc/compound-engineering-plugin/commit/affba1a6a0d9320b529d429ad06fd5a3b5200bd8))

## [2.48.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.47.0...compound-engineering-v2.48.0) (2026-03-22)


### 新特性

* **git-worktree:** 在新 worktree 中自动信任 mise 和 direnv 配置 ([#312](https://github.com/EveryInc/compound-engineering-plugin/issues/312)) ([cfbfb67](https://github.com/EveryInc/compound-engineering-plugin/commit/cfbfb6710a846419cc07ad17d9dbb5b5a065801c))
* 使 skills 跨编码智能体平台无关 ([#330](https://github.com/EveryInc/compound-engineering-plugin/issues/330)) ([52df90a](https://github.com/EveryInc/compound-engineering-plugin/commit/52df90a16688ee023bbdb203969adcc45d7d2ba2))

## [2.47.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.46.0...compound-engineering-v2.47.0) (2026-03-20)


### 新特性

* 通过添加结构化技术扫描改进 `repo-research-analyst` ([#327](https://github.com/EveryInc/compound-engineering-plugin/issues/327)) ([1c28d03](https://github.com/EveryInc/compound-engineering-plugin/commit/1c28d0321401ad50a51989f5e6293d773ac1a477))


### Bug 修复

* **skills:** 在 lfg/slfg 中将 ralph-wiggum 引用更新为 ralph-loop ([#324](https://github.com/EveryInc/compound-engineering-plugin/issues/324)) ([ac756a2](https://github.com/EveryInc/compound-engineering-plugin/commit/ac756a267c5e3d5e4ceb2f99939dbb93491ac4d2))

## [2.46.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.45.0...compound-engineering-v2.46.0) (2026-03-20)


### 新特性

* 为 plan-beta skills 添加可选的高层次技术设计 ([#322](https://github.com/EveryInc/compound-engineering-plugin/issues/322)) ([3ba4935](https://github.com/EveryInc/compound-engineering-plugin/commit/3ba4935926b05586da488119f215057164d97489))

## [2.45.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.44.0...compound-engineering-v2.45.0) (2026-03-19)


### 新特性

* 编辑 resolve_todos_parallel skill 以支持完整的 todo 生命周期 ([#292](https://github.com/EveryInc/compound-engineering-plugin/issues/292)) ([88c89bc](https://github.com/EveryInc/compound-engineering-plugin/commit/88c89bc204c928d2f36e2d1f117d16c998ecd096))
* 将 Claude Code 自动记忆集成为 ce:compound 和 ce:compound-refresh 的补充数据源 ([#311](https://github.com/EveryInc/compound-engineering-plugin/issues/311)) ([5c1452d](https://github.com/EveryInc/compound-engineering-plugin/commit/5c1452d4cc80b623754dd6fe09c2e5b6ae86e72e))

## [2.44.0](https://github.com/EveryInc/compound-engineering-plugin/compare/compound-engineering-v2.43.0...compound-engineering-v2.44.0) (2026-03-18)


### 新特性

* **plugin:** 为 ce:plan-beta 和 ce:work 添加执行姿态信号 ([#309](https://github.com/EveryInc/compound-engineering-plugin/issues/309)) ([748f72a](https://github.com/EveryInc/compound-engineering-plugin/commit/748f72a57f713893af03a4d8ed69c2311f492dbd))

## [2.39.0] - 2026-03-10

### 新增

- **ce:compound 上下文预算预检查** — 当上下文受限时发出警告，并提供 compact-safe 模式以避免在 compound 过程中触发压缩 ([#235](https://github.com/EveryInc/compound-engineering-plugin/pull/235))
- **ce:plan 每日序列号** — 计划文件名现在包含 3 位每日序列号（例如 `2026-03-10-001-feat-...`）以防止冲突 ([#238](https://github.com/EveryInc/compound-engineering-plugin/pull/238))
- **ce:review 串行模式** — 传递 `--serial` 标志（或在配置 6+ 个智能体时自动检测）以串行运行审查智能体，防止上下文限制崩溃 ([#237](https://github.com/EveryInc/compound-engineering-plugin/pull/237))
- **agent-browser 检查与调试命令** — 为 agent-browser skill 添加了 JS 求值、控制台/错误、网络、存储、设备模拟、元素调试、录制/跟踪、标签页和高级鼠标命令 ([#236](https://github.com/EveryInc/compound-engineering-plugin/pull/236))
- **test-browser 端口检测** — 从 CLAUDE.md、package.json 或 .env 文件中自动检测开发服务器端口；支持 `--port` 标志 ([#233](https://github.com/EveryInc/compound-engineering-plugin/pull/233))
- **lfg 阶段门控** — 在 /lfg 步骤之间添加了显式的 GATE 检查，以强制先计划后工作的顺序 ([#231](https://github.com/EveryInc/compound-engineering-plugin/pull/231))

### 修复

- **Context7 API key 认证** — MCP 服务器配置现在通过 `x-api-key` 头部传递 `CONTEXT7_API_KEY`，以避免匿名速率限制 ([#232](https://github.com/EveryInc/compound-engineering-plugin/pull/232))
- **CLI: MCP 服务器合并顺序** — `sync` 现在会正确用插件值覆盖同名 MCP 服务器，而不是保留旧条目

### 移除

- **every-style-editor 智能体** — 移除了重复的智能体；功能已作为 `every-style-editor` skill 存在 ([#234](https://github.com/EveryInc/compound-engineering-plugin/pull/234))

### 贡献者

- Matt Van Horn ([@mvanhorn](https://x.com/mvanhorn)) — PRs #231–#238

---

## [2.38.1] - 2026-03-01

### 修复

- **跨平台 `AskUserQuestion` 回退** — `setup` skill 和 `create-new-skill`/`add-workflow` 工作流现在包含一个"交互方法"前言，指示非 Claude 大语言模型（Codex、Gemini、Copilot、Kiro）使用编号列表代替 `AskUserQuestion`，防止静默自动配置。([#204](https://github.com/EveryInc/compound-engineering-plugin/issues/204))
- **Codex AGENTS.md `AskUserQuestion` 映射** — 从"在聊天中询问用户"强化为结构化编号列表指导，支持多选并带有"绝不跳过或自动配置"规则。
- **Skill 合规检查清单** — 在 `CLAUDE.md` 中添加了 `AskUserQuestion`  lint 规则以防止复发。

---

## [2.38.0] - 2026-03-01

### 变更
- `workflows:plan`、`workflows:work`、`workflows:review`、`workflows:brainstorm`、`workflows:compound` 重命名为 `ce:plan`、`ce:work`、`ce:review`、`ce:brainstorm`、`ce:compound`，以提高清晰度 — `ce:` 前缀明确标识这些为 compound-engineering 命令

### 弃用
- `workflows:*` 命令 — 全部五个仍可作为别名使用，转发到对应的 `ce:*` 等价命令并显示弃用通知。将在未来版本中移除。

---

## [2.37.2] - 2026-03-01

### 新增

- **CLI: 自动检测安装目标** — `bunx @every-env/compound-plugin install compound-engineering --to all` 自动检测已安装的 AI 编码工具并一键安装到全部。([#191](https://github.com/EveryInc/compound-engineering-plugin/pull/191))
- **CLI: Gemini 同步** — `sync --target gemini` 将个人 skills 符号链接到 `.gemini/skills/`，并将 MCP 服务器合并到 `.gemini/settings.json`。([#191](https://github.com/EveryInc/compound-engineering-plugin/pull/191))
- **CLI: sync 默认 `--target all`** — 运行不带目标的 `sync` 现在会自动同步到所有检测到的工具。([#191](https://github.com/EveryInc/compound-engineering-plugin/pull/191))

---

## [2.37.1] - 2026-03-01

### 修复

- **`/workflows:review` 渲染** — 修复了损坏的 markdown 输出："Next Steps" 项目 3 和 4 以及 Severity Breakdown 不再泄漏到 Summary Report 模板之外，章节编号已修复（之前从 5 跳到 7，现在正确），移除了导致整个 End-to-End Testing 章节渲染为代码块的孤立围栏代码块分隔符，并修复了第 1 节中未闭合的引号字符串。([#214](https://github.com/EveryInc/compound-engineering-plugin/pull/214)) — 感谢 [@XSAM](https://github.com/XSAM)！
- **`.worktrees` gitignore** — 向 `.gitignore` 添加了 `.worktrees/`，以防止 `git-worktree` skill 创建的 worktree 目录被跟踪。([#213](https://github.com/EveryInc/compound-engineering-plugin/pull/213)) — 感谢 [@XSAM](https://github.com/XSAM)！

---

## [2.37.0] - 2026-03-01

### 新增

- **`proof` skill** — 通过 Proof 的 Web API 和本地桥接创建、编辑、评论和分享 markdown 文档。支持文档创建、修订追踪建议、评论和批量重写。创建共享文档无需认证。
- **`/workflows:brainstorm` 中的可选 Proof 分享** — "Share to Proof" 现在是 Phase 4 交接中的一个菜单选项，让你可以在需要时上传头脑风暴文档，而不是每次运行都自动上传。
- **`/workflows:plan` 中的可选 Proof 分享** — "Share to Proof" 现在是生成后选项中的一个菜单选项，让你可以按需上传计划文件，而不是自动上传。

---

## [2.36.0] - 2026-03-01

### 新增

- **OpenClaw 安装目标** — `bunx @every-env/compound-plugin install compound-engineering --to openclaw` 现在将插件安装到 OpenClaw 的扩展目录。([#217](https://github.com/EveryInc/compound-engineering-plugin/pull/217)) — 感谢 [@TrendpilotAI](https://github.com/TrendpilotAI)！
- **Qwen Code 安装目标** — `bunx @every-env/compound-plugin install compound-engineering --to qwen` 现在将插件安装到 Qwen Code 的扩展目录。([#220](https://github.com/EveryInc/compound-engineering-plugin/pull/220)) — 感谢 [@rlam3](https://github.com/rlam3)！
- **Windsurf 安装目标** — `bunx @every-env/compound-plugin install compound-engineering --to windsurf` 将插件转换为 Windsurf 格式。智能体变为 Windsurf skills，命令变为扁平工作流，MCP 服务器写入 `mcp_config.json`。默认为全局范围（`~/.codeium/windsurf/`）；使用 `--scope workspace` 进行项目级输出。([#202](https://github.com/EveryInc/compound-engineering-plugin/pull/202)) — 感谢 [@rburnham52](https://github.com/rburnham52)！

### 修复

- **`create-agent-skill` / `heal-skill` YAML 崩溃** — 包含特殊字符的 `argument-hint` 值现在会正确加引号，以防止 Claude Code TUI 中的 YAML 解析错误。([#219](https://github.com/EveryInc/compound-engineering-plugin/pull/219)) — 感谢 [@solon](https://github.com/solon)！
- **`resolve-pr-parallel` skill 名称** — 从 `resolve_pr_parallel`（下划线）重命名为 `resolve-pr-parallel`（连字符）以匹配标准命名约定。([#202](https://github.com/EveryInc/compound-engineering-plugin/pull/202)) — 感谢 [@rburnham52](https://github.com/rburnham52)！

---

## [2.35.2] - 2026-02-20

### 变更

- **`/workflows:plan` 头脑风暴集成** — 当 plan 找到头脑风暴文档时，现在会在整个过程中大量引用它。在计划模板中添加了 `origin:` frontmatter 字段、最终审查中的头脑风暴交叉检查，以及所有三个计划模板（MINIMAL、MORE、A LOT）底部的"Sources"部分。头脑风暴决策通过显式引用（`see brainstorm: <path>`）向前传递，并且在最终确定之前进行强制性扫描以确保没有遗漏。

---

## [2.35.1] - 2026-02-18

### 变更

- **`/workflows:work` 系统级测试检查** — 在任务执行循环中添加了"System-Wide Test Check"。在标记任务完成之前，强制提出五个问题：运行时会触发哪些回调/中间件？测试是 exercising 真实链路还是仅测试隔离的 mock？失败是否会留下孤立状态？还有哪些接口需要同样的更改？各层的错误策略是否一致？包含对叶节点更改的跳过标准。还在"Test Continuously"部分添加了集成测试指导。
- **`/workflows:plan` 系统级影响模板** — 在 MORE 和 A LOT 计划模板中添加了"System-Wide Impact"部分（交互图、错误传播、状态生命周期、API 表面对等性、集成测试场景），作为在规划阶段标记风险的轻量级提示。

---

## [2.35.0] - 2026-02-17

### 修复

- **`/lfg` 和 `/slfg` 首次运行失败** — 当 `ralph-wiggum` skill 未安装时，将 ralph-loop 步骤设为可选并优雅回退 (#154)。在所有步骤中添加了明确的"do not stop"指令 (#134)。
- **`/workflows:plan` 在流水线中不写入文件** — 在生成后选项之前添加了强制性的"Write Plan File"步骤，并带有明确的 Write 工具指令。文件现在总是在任何交互式提示之前写入磁盘 (#155)。还添加了流水线模式注释，以在从 LFG/SLFG 调用时跳过 AskUserQuestion 调用 (#134)。
- **`/workflows:plan` 中的智能体命名空间拼写错误** — `Task spec-flow-analyzer(...)` 现在使用完全限定名称 `Task compound-engineering:workflow:spec-flow-analyzer(...)`，以防止 Claude 添加错误的 `workflows:` 前缀 (#193)。

---

## [2.34.0] - 2026-02-14

### 新增

- **Gemini CLI 目标** — [Gemini CLI](https://github.com/google-gemini/gemini-cli) 的新转换器目标。使用 `--to gemini` 安装可将智能体转换为 `.gemini/skills/*/SKILL.md`，命令转换为 `.gemini/commands/*.toml`（TOML 格式，包含 `description` + `prompt`），MCP 服务器转换为 `.gemini/settings.json`。Skills 原样通过（相同的 SKILL.md 标准）。命名空间命令创建目录结构（`workflows:plan` → `commands/workflows/plan.toml`）。新增 29 个测试。([#190](https://github.com/EveryInc/compound-engineering-plugin/pull/190))

---

## [2.33.1] - 2026-02-13

### 变更

- **`/workflows:plan` 命令** - 所有计划模板现在在 YAML frontmatter 中包含 `status: active`。计划创建时带有 `status: active`，工作完成后标记为 `status: completed`。
- **`/workflows:work` 命令** - Phase 4 现在在工作完成后将计划 frontmatter 从 `status: active` 更新为 `status: completed`。智能体可以通过 grep 状态来区分当前计划与历史计划。

---

## [2.33.0] - 2026-02-12

### 新增

- **`setup` skill** — 审查智能体的交互式配置器
  - 自动检测项目类型（Rails、Python、TypeScript 等）
  - 两条路径："Auto-configure"（一键）或 "Customize"（选择堆栈、关注领域、深度）
  - 在项目根目录写入 `compound-engineering.local.md`（与工具无关 — 适用于 Claude、Codex、OpenCode）
  - 当没有设置文件存在时，由 `/workflows:review` 自动调用
- **`learnings-researcher` 加入 `/workflows:review`** — 始终运行的智能体，搜索 `docs/solutions/` 查找与 PR 相关的历史问题
- **`schema-drift-detector` 接入 `/workflows:review`** — 针对包含迁移的 PR 的条件性智能体

### 变更

- **`/workflows:review`** — 现在从 `compound-engineering.local.md` 设置文件中读取审查智能体。如果没有文件存在，则回退调用 setup skill。
- **`/workflows:work`** — 审查智能体现在可通过设置文件配置
- **`/release-docs` 命令** — 从插件移动到本地 `.claude/commands/`（仓库维护，不分发）

### 移除

- **`/technical_review` 命令** — 由可配置的审查智能体取代

---

## [2.32.0] - 2026-02-11

### 新增

- **Factory Droid 目标** — [Factory Droid](https://docs.factory.ai) 的新转换器目标。使用 `--to droid` 安装可将智能体、命令和 skills 输出到 `~/.factory/`。包含工具名称映射（Claude → Factory）、命名空间前缀剥离、Task 语法转换和智能体引用重写。新增 13 个测试（9 个转换器 + 4 个 writer）。([#174](https://github.com/EveryInc/compound-engineering-plugin/pull/174))

---

## [2.31.1] - 2026-02-09

### 变更

- **`dspy-ruby` skill** — 完整重写为 DSPy.rb v0.34.3 API：`.call()` / `result.field` 模式、`T::Enum` 类、`DSPy::Tools::Base` / `Toolset`。添加了事件系统、生命周期回调、fiber-local LM 上下文、GEPA 优化、评估框架、typed context 模式、BAML/TOON schema 格式、存储系统、分数报告、RubyLLM 适配器。5 个引用文件（2 个新增：toolsets、observability），3 个资源模板重写。

## [2.31.0] - 2026-02-08

### 新增

- **`document-review` skill** — 通过结构化审查进行头脑风暴和计划完善 ([@Trevin Chow](https://github.com/trevin))
- **`/sync` 命令** — 跨机器同步 Claude Code 个人配置 ([@Terry Li](https://github.com/terryli))

### 变更

- **上下文 token 优化（减少 79%）** — 插件之前消耗了上下文描述预算的 316%，导致 Claude Code 静默排除组件。现在为 65%，还有增长空间：
  - 全部 29 个智能体描述从平均约 1,400 字符精简到约 180 字符（示例移至智能体主体）
  - 18 个手动命令标记为 `disable-model-invocation: true`（副作用命令如 `/lfg`、`/deploy-docs`、`/triage` 等）
  - 6 个手动 skills 标记为 `disable-model-invocation: true`（`orchestrating-swarms`、`git-worktree`、`skill-creator`、`compound-docs`、`file-todos`、`resolve-pr-parallel`）
- **git-worktree**：移除 worktree 创建的确认提示 ([@Sam Xie](https://github.com/XSAM))
- **防止子智能体在 compound 工作流中写入中间文件** ([@Trevin Chow](https://github.com/trevin))

### 修复

- 修复 hook 条目没有 matcher 时的崩溃 ([@Roberto Mello](https://github.com/robertomello))
- 修复 `.git` 为文件而非目录时的 git-worktree 检测 ([@David Alley](https://github.com/davidalley))
- 在 sync 中覆盖现有配置文件之前进行备份 ([@Zac Williams](https://github.com/zacwilliams))
- 标注新仓库 URL ([@Aarni Koskela](https://github.com/aarnikoskela))
- 插件组件数量修正：29 个智能体、24 个命令、18 个 skills

---

## [2.30.0] - 2026-02-05

### 新增

- **`orchestrating-swarms` skill** - 多智能体编排综合指南
  - 涵盖原语：Agent、Team、Teammate、Leader、Task、Inbox、Message、Backend
  - 记录两种生成方法：subagents vs teammates
  - 解释全部 13 种 TeammateTool 操作
  - 包含编排模式：Parallel Specialists、Pipeline、Self-Organizing Swarm
  - 详细说明生成后端：in-process、tmux、iterm2
  - 提供完整的工作流示例
- **`/slfg` 命令** - `/lfg` 的 Swarm 启用变体，使用 swarm 模式进行并行执行

### 变更

- **`/workflows:work` 命令** - 添加了可选的 Swarm Mode 部分，用于与协调智能体进行并行执行

---

## [2.29.0] - 2026-02-04

### 新增

- **`schema-drift-detector` 智能体** - 检测 PR 中无关的 schema.rb 更改
  - 将 schema.rb diff 与 PR 中的迁移进行比较
  - 捕获来自其他分支的列、索引和表
  - 防止意外包含本地数据库状态
  - 提供清晰的修复说明（checkout + migrate）
  - 任何包含数据库更改的 PR 的合并前必要检查

---

## [2.28.0] - 2026-01-21

### 新增

- **`/workflows:brainstorm` 命令** - 引导式构思工作流，快速扩展选项 (#101)

### 变更

- **`/workflows:plan` 命令** - 深度研究前更智能的研究决策逻辑 (#100)
- **研究检查** - 在研究流中强制进行 API 弃用验证 (#102)
- **文档** - 标注实验性的 OpenCode/Codex 提供者和安装默认值
- **CLI 默认值** - `install` 默认从 GitHub 拉取，并将 OpenCode/Codex 输出写入全局位置

### 合并的 PR

- [#102](https://github.com/EveryInc/compound-engineering-plugin/pull/102) feat(research): 添加强制 API 弃用验证
- [#101](https://github.com/EveryInc/compound-engineering-plugin/pull/101) feat: 添加 /workflows:brainstorm 命令和 skill
- [#100](https://github.com/EveryInc/compound-engineering-plugin/pull/100) feat(workflows:plan): 添加智能研究决策逻辑

### 贡献者

非常感谢让本次发布成为可能的社区贡献者！

- **[@tmchow](https://github.com/tmchow)** - 头脑风暴工作流、研究决策逻辑（2 个 PR）
- **[@jaredmorgenstern](https://github.com/jaredmorgenstern)** - API 弃用验证

---

## [2.27.0] - 2026-01-20

### 新增

- **`/workflows:plan` 命令** - 交互式问答完善阶段 (#88)
  - 生成初始计划后，现在提供通过针对性问题进行完善的选项
  - 就模糊需求、边界情况或技术决策提出最多 5 个问题
  - 将答案纳入以在最终确定之前加强计划

### 变更

- **`/workflows:work` 命令** - 增量提交和分支安全 (#93)
  - 现在在每个完成的任务后提交，而不是在末尾批量提交
  - 在开始工作之前添加了分支保护检查
  - 通过每个任务的提交实现更好的进度跟踪

### 修复

- **`dhh-rails-style` skill** - 修复了损坏的 markdown 表格格式 (#96)
- **文档** - 将硬编码的年份引用从 2025 更新为 2026 (#86, #91)

### 贡献者

非常感谢让本次发布成为可能的社区贡献者！

- **[@tmchow](https://github.com/tmchow)** - 计划的交互式问答、增量提交、年份更新（3 个 PR！）
- **[@ashwin47](https://github.com/ashwin47)** - Markdown 表格修复
- **[@rbouschery](https://github.com/rbouschery)** - 文档年份更新

### 摘要

- 27 个智能体、23 个命令、14 个 skills、1 个 MCP 服务器

---

## [2.26.5] - 2026-01-18

### 变更

- **`/workflows:work` 命令** - 现在会在任务完成时勾选计划文档中的复选框
  - 在每个任务后添加了更新原始计划文件的步骤（`[ ]` → `[x]`）
  - 确保没有复选框在工作完成时未被勾选
  - 保持计划作为展示进度的活文档

---

## [2.26.4] - 2026-01-15

### 变更

- **`/workflows:work` 命令** - PR 现在包含 Compound Engineered badge
  - 更新了 PR 模板以在底部包含链接到插件仓库的 badge
  - 将 badge 要求添加到质量检查清单
  - Badge 提供归属并链接到创建 PR 的插件

---

## [2.26.3] - 2026-01-14

### 变更

- **`design-iterator` 智能体** - 现在在迭代开始时自动加载设计 skills
  - 添加了"Step 0: Discover and Load Design Skills (MANDATORY)"部分
  - 从 ~/.claude/skills/、.claude/skills/ 和插件缓存中发现 skills
  - 将用户上下文映射到相关 skills（Swiss design → swiss-design skill 等）
  - 读取 SKILL.md 文件以在迭代之前将原则加载到上下文中
  - 提取关键原则：网格规范、排版规则、色彩理念、布局原则
  - Skills 在所有迭代中一致应用以维持统一的设计语言

---

## [2.26.2] - 2026-01-14

### 变更

- **`/test-browser` 命令** - 明确仅使用 agent-browser CLI
  - 添加了显式的 "CRITICAL: Use agent-browser CLI Only" 部分
  - 添加了警告："DO NOT use Chrome MCP tools (mcp__claude-in-chrome__*)"
  - 添加了 Step 0：在测试之前验证 agent-browser 安装
  - 在底部添加了完整的 CLI 参考部分
  - 添加了 Next.js 路由映射模式

---

## [2.26.1] - 2026-01-14

### 变更

- **`best-practices-researcher` 智能体** - 现在在上网之前先检查 skills
  - Phase 1：从插件、全局和项目目录中发现并读取相关的 SKILL.md 文件
  - Phase 2：只有当 skills 没有提供足够覆盖时，才上网搜索额外的最佳实践
  - Phase 3：综合所有发现并提供清晰的来源归属（skill-based > 官方文档 > 社区）
  - Skill 映射：Rails → dhh-rails-style、Frontend → frontend-design、AI → agent-native-architecture 等
  - 对于琐碎/常见模式，优先使用精选的 skill 知识而非外部来源

---

## [2.26.0] - 2026-01-14

### 新增

- **`/lfg` 命令** - 完整的自主工程工作流
  - 编排从计划到 PR 的完整功能开发
  - 运行：plan → deepen-plan → work → review → resolve todos → test-browser → feature-video
  - 使用 ralph-loop 实现自主完成
  - 从本地命令迁移，更新为使用 `/test-browser` 代替 `/playwright-test`

### 摘要

- 27 个智能体、21 个命令、14 个 skills、1 个 MCP 服务器

---

## [2.25.0] - 2026-01-14

### 新增

- **`agent-browser` skill** - 使用 Vercel 的 agent-browser CLI 进行浏览器自动化
  - 导航、点击、填写表单、截图
  - 使用基于 ref 的元素选择（比 Playwright 更简单）
  - 支持 headed 或 headless 模式

### 变更

- **用 agent-browser 替换 Playwright MCP** - 在所有与浏览器相关的功能中实现更简单的浏览器自动化：
  - `/test-browser` 命令 - 现在使用 agent-browser CLI，可选择 headed/headless 模式
  - `/feature-video` 命令 - 使用 agent-browser 进行截图
  - `design-iterator` 智能体 - 通过 agent-browser 进行浏览器自动化
  - `design-implementation-reviewer` 智能体 - 截图对比
  - `figma-design-sync` 智能体 - 设计验证
  - `bug-reproduction-validator` 智能体 - Bug 复现
  - `/review` 工作流 - 截图功能
  - `/work` 工作流 - 浏览器测试

- **`/test-browser` 命令** - 添加了"Step 0"询问用户是否需要 headed（可见）或 headless 浏览器模式

### 移除

- **Playwright MCP 服务器** - 由 agent-browser CLI 取代（更简单，无 MCP 开销）
- **`/playwright-test` 命令** - 重命名为 `/test-browser`

### 摘要

- 27 个智能体、20 个命令、14 个 skills、1 个 MCP 服务器

---

## [2.23.2] - 2026-01-09

### 变更

- **`/reproduce-bug` 命令** - 使用 Playwright 视觉复现增强：
  - 为使用浏览器自动化的视觉 bug 复现添加了 Phase 2
  - 逐步导航到受影响区域的指南
  - 在每个复现步骤进行截图
  - 控制台错误检查
  - 通过点击、输入和快照进行用户流复现
  - 更好的文档结构，包含 4 个清晰的阶段

### 摘要

- 27 个智能体、21 个命令、13 个 skills、2 个 MCP 服务器

---

## [2.23.1] - 2026-01-08

### 变更

- **智能体模型继承** - 全部 26 个智能体现在使用 `model: inherit`，以匹配用户配置的模型。只有 `lint` 保持 `model: haiku` 以保证成本效率。(fixes #69)

### 摘要

- 27 个智能体、21 个命令、13 个 skills、2 个 MCP 服务器

---

## [2.23.0] - 2026-01-08

### 新增

- **`/agent-native-audit` 命令** - 全面的智能体原生架构审查
  - 启动 8 个并行子智能体，每个核心原则一个
  - 原则：Action Parity、Tools as Primitives、Context Injection、Shared Workspace、CRUD Completeness、UI Integration、Capability Discovery、Prompt-Native Features
  - 每个智能体产生具体的分数（X/Y 格式，带百分比）
  - 生成包含总分和前 10 条建议的摘要报告
  - 支持通过参数进行单一原则审计

### 摘要

- 27 个智能体、21 个命令、13 个 skills、2 个 MCP 服务器

---

## [2.22.0] - 2026-01-05

### 新增

- **`rclone` skill** - 将文件上传到 S3、Cloudflare R2、Backblaze B2 和其他云存储提供商

### 变更

- **`/feature-video` 命令** - 增强功能：
  - 更好的 ffmpeg 视频/GIF 创建命令（适当的缩放、帧率控制）
  - 用于云端上传的 rclone 集成
  - 将截图复制到项目文件夹
  - 改进的上传选项工作流

### 摘要

- 27 个智能体、20 个命令、13 个 skills、2 个 MCP 服务器

---

## [2.21.0] - 2026-01-05

### 修复

- 合并冲突解决后的版本历史清理

### 摘要

本次发布整合了所有近期工作：
- 用于录制 PR 演示的 `/feature-video` 命令
- 用于增强规划的 `/deepen-plan` 命令
- `create-agent-skills` skill 重写（符合官方规范）
- `agent-native-architecture` skill 大幅扩展
- `dhh-rails-style` skill 整合（合并了 dhh-ruby-style）
- 27 个智能体、20 个命令、12 个 skills、2 个 MCP 服务器

---

## [2.20.0] - 2026-01-05

### 新增

- **`/feature-video` 命令** - 使用 Playwright 录制功能视频演示

### 变更

- **`create-agent-skills` skill** - 完全重写以匹配 Anthropic 的官方 skill 规范

### 移除

- **`dhh-ruby-style` skill** - 合并到 `dhh-rails-style` skill 中

---

## [2.19.0] - 2025-12-31

### 新增

- **`/deepen-plan` 命令** - 计划的强力增强。获取现有计划并为每个主要部分运行并行研究子智能体，以添加：
  - 最佳实践和行业模式
  - 性能优化
  - UI/UX 改进（如适用）
  - 质量增强和边界情况
  - 真实世界的实现示例

  结果是一个深入扎实的、生产就绪的计划，包含具体的实现细节。

### 变更

- **`/workflows:plan` 命令** - 在生成后菜单中将 `/deepen-plan` 添加为选项 2。添加注释：如果启用 ultrathink 运行，自动运行 deepen-plan 以获得最大深度。

## [2.18.0] - 2025-12-25

### 新增

- **`agent-native-architecture` skill** - 添加了 **Dynamic Capability Discovery** 模式和 **Architecture Review Checklist**：

  **mcp-tool-design.md 中的新模式：**
  - **Dynamic Capability Discovery** - 对于外部 API（HealthKit、HomeKit、GraphQL），构建一个发现工具（`list_*`）在运行时返回可用能力，加上一个接受字符串（而非枚举）的通用访问工具。由 API 进行验证，而不是你的代码。这意味着智能体可以在无需代码更改的情况下使用新的 API 能力。
  - **CRUD Completeness** - 智能体能够创建的每个实体也必须可读、可更新和可删除。不完整的 CRUD = 破坏的 action parity。

  **SKILL.md 中的新增内容：**
  - **Architecture Review Checklist** - 将审查发现提前到设计阶段。涵盖工具设计（动态 vs 静态、CRUD 完整性）、action parity（能力映射、编辑/删除）、UI 集成（智能体 → UI 通信）和 context injection。
  - **选项 11：API 集成** - 用于连接 HealthKit、HomeKit、GraphQL 等外部 API 的新 intake 选项
  - **新的反模式：** Static Tool Mapping（为每个 API 端点构建单独的工具）、Incomplete CRUD（仅创建工具）
  - 在 success criteria 检查清单中添加了 **Tool Design Criteria** 部分

  **shared-workspace-architecture.md 中的新增内容：**
  - **iCloud File Storage for Multi-Device Sync** - 使用 iCloud Documents 作为共享工作区，免费获得自动的多设备同步，无需构建同步层。包含实现模式、冲突处理、entitlements 以及何时不使用它。

### 理念

本次更新为 **智能体原生应用** 规范了一个关键洞察：在与外部 API 集成时，如果智能体应该与用户具有相同的访问权限，请使用 **Dynamic Capability Discovery** 而不是静态工具映射。与其构建 `read_steps`、`read_heart_rate`、`read_sleep`...不如构建 `list_health_types` + `read_health_data(dataType: string)`。智能体发现可用的内容，API 验证类型。

注意：此模式专门适用于遵循"用户能做什么，智能体就能做什么"理念的智能体原生应用。对于能力有意受限的受约束智能体，静态工具映射可能是合适的。

---

## [2.17.0] - 2025-12-25

### 增强

- **`agent-native-architecture` skill** - 基于构建 Every Reader iOS 应用的真实经验进行大幅扩展。添加了 5 个新参考文档并扩展现有文档：

  **新参考文档：**
  - **dynamic-context-injection.md** - 如何将运行时应用状态注入智能体系统提示词。涵盖上下文注入模式、要注入的上下文内容（资源、活动、能力、词汇）、Swift/iOS 和 TypeScript 的实现模式，以及上下文新鲜度。
  - **action-parity-discipline.md** - 确保智能体能够做用户能做的所有事情的工作流。包含能力映射模板、parity 审计流程、PR 检查清单、用于 parity 的工具设计以及上下文 parity 指南。
  - **shared-workspace-architecture.md** - 智能体和用户在相同数据空间中工作的模式。涵盖目录结构、文件工具、UI 集成（文件监听、共享存储）、智能体-用户协作模式以及安全考虑。
  - **agent-native-testing.md** - 智能体原生应用的测试模式。包含 "Can Agent Do It?" 测试、Surprise Test、自动化 parity 测试、集成测试以及 CI/CD 集成。
  - **mobile-patterns.md** - iOS/Android 的移动特定模式。涵盖后台执行（checkpoint/resume）、权限处理、成本感知设计（模型层级、token 预算、网络感知）、离线处理以及电池感知。

  **更新的参考文档：**
  - **architecture-patterns.md** - 添加了 3 个新模式：Unified Agent Architecture（一个编排器，多种智能体类型）、Agent-to-UI Communication（共享数据存储、文件监听、事件总线）和 Model Tier Selection（fast/balanced/powerful）。

  **更新的 Skill 根目录：**
  - **SKILL.md** - 扩展了 intake 菜单（现在 10 个选项，包括 context injection、action parity、shared workspace、testing、mobile patterns）。添加了 5 个新的智能体原生反模式（Context Starvation、Orphan Features、Sandbox Isolation、Silent Actions、Capability Hiding）。用智能体原生和移动特定的检查清单扩展了 success criteria。

- **`agent-native-reviewer` 智能体** - 通过涵盖所有新模式的全面的审查流程显著增强。现在检查 action parity、context parity、shared workspace、工具设计（primitives vs workflows）、dynamic context injection 以及移动特定问题。包含详细的反模式、输出格式模板、快速检查（"Write to Location" 测试、Surprise test）以及移动特定验证。

### 理念

这些更新将构建智能体原生移动应用的一个关键洞察付诸实践：**"智能体应该能够通过镜像 UI 能力的工具做任何用户能做的事情，并充分了解应用状态。"** 促使这些更改的失败案例：当用户说"在我的阅读 feed 中写点什么"时，智能体问"什么阅读 feed？"——因为它没有 `publish_to_feed` 工具，也没有关于"feed"含义的上下文。

## [2.16.0] - 2025-12-21

### 增强

- **`dhh-rails-style` skill** - 大规模扩展参考文档，纳入 Marc Köhlbrugge 的非官方 37signals 编码风格指南中的模式：
  - **controllers.md** - 添加了授权模式、速率限制、Sec-Fetch-Site CSRF 保护、request context concerns
  - **models.md** - 添加了验证理念、let it crash 理念（bang 方法）、带 lambda 的默认值、Rails 7.1+ 模式（normalizes、delegated types、store accessor）、带 touch chains 的 concern 指南
  - **frontend.md** - 添加了 Turbo morphing 最佳实践、Turbo frames 模式、6 个新的 Stimulus controllers（auto-submit、dialog、local-time 等）、Stimulus 最佳实践、view helpers、带个性化的缓存、broadcasting 模式
  - **architecture.md** - 添加了基于路径的多租户、数据库模式（UUID、state as records、hard deletes、counter caches）、后台任务模式（事务安全、错误处理、批处理）、邮件模式、安全模式（XSS、SSRF、CSP）、Active Storage 模式
  - **gems.md** - 扩展了 what-they-avoid 部分（service objects、form objects、decorators、CSS preprocessors、React/Vue）、Minitest/fixtures 模式的测试理念

### 鸣谢

- 参考模式源自 [Marc Köhlbrugge's Unofficial 37signals Coding Style Guide](https://github.com/marckohlbrugge/unofficial-37signals-coding-style-guide)

## [2.15.2] - 2025-12-21

### 修复

- **所有 skills** - 修复了 12 个 skills 的规范合规问题：
  - 引用文件现在使用正确的 markdown 链接（`[file.md](./references/file.md)`）代替反引号文本
  - 描述现在使用第三人称（"This skill should be used when..."）以符合 skill-creator 规范
  - 受影响的 skills：agent-native-architecture、andrew-kane-gem-writer、compound-docs、create-agent-skills、dhh-rails-style、dspy-ruby、every-style-editor、file-todos、frontend-design、gemini-imagegen

### 新增

- **CLAUDE.md** - 添加了 Skill Compliance Checklist 和验证命令，以确保新 skills 符合规范要求

## [2.15.1] - 2025-12-18

### 变更

- **`/workflows:review` 命令** - 第 7 节现在检测项目类型（Web、iOS 或 Hybrid）并提供相应的测试。Web 项目使用 `/playwright-test`，iOS 项目使用 `/xcode-test`，混合项目可以同时运行两者。

## [2.15.0] - 2025-12-18

### 新增

- **`/xcode-test` 命令** - 使用 XcodeBuildMCP 在模拟器上构建和测试 iOS 应用。自动检测 Xcode 项目、构建应用、启动模拟器并运行测试套件。包含对不稳定测试的重试。

- **`/playwright-test` 命令** - 在当前 PR 或分支影响的页面上运行 Playwright 浏览器测试。检测更改的文件、映射到受影响的路由、生成/运行针对性测试，并报告带截图的结果。
