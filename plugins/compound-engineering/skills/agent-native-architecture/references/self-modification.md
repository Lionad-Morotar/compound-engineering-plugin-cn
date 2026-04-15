<overview>
自我修改是智能体原生工程的高级阶段：能够自主进化自身代码、提示词和行为的智能体。并非每个应用都需要，但它是未来的重要组成部分。

这是"开发者能做什么，智能体就能做什么"的逻辑延伸。
</overview>

<why_self_modification>
## 为什么需要自我修改？

传统软件是静态的——它只做你写好的事，不会更多。自我修改的智能体可以：

- **修复自己的 bug** - 发现错误，修补代码，重启
- **添加新能力** - 用户提出新需求，智能体实现它
- **进化行为** - 从反馈中学习并调整提示词
- **自主部署** - 推送代码、触发构建、重启服务

智能体成为一个随时间改进的活的系统，而不是冻结的代码。
</why_self_modification>

<capabilities>
## 自我修改能实现什么

**代码修改：**
- 读取并理解源文件
- 编写修复和新特性
- 提交并推送到版本控制
- 触发构建并验证通过

**提示词进化：**
- 根据反馈编辑系统提示词
- 将新特性添加为提示词段落
- 优化效果不佳的判断标准

**基础设施控制：**
- 从上游拉取最新代码
- 从其他分支/实例合并
- 变更后重启
- 出问题后回滚

**站点/输出生成：**
- 生成并维护网站
- 创建文档
- 从数据构建仪表盘
</capabilities>

<guardrails>
## 必需的护栏

自我修改很强大。它需要安全机制。

**代码变更的审批门：**
```typescript
tool("write_file", async ({ path, content }) => {
  if (isCodeFile(path)) {
    // Store for approval, don't apply immediately
    pendingChanges.set(path, content);
    const diff = generateDiff(path, content);
    return { text: `Requires approval:\n\n${diff}\n\nReply "yes" to apply.` };
  }
  // Non-code files apply immediately
  writeFileSync(path, content);
  return { text: `Wrote ${path}` };
});
```

**变更前自动提交：**
```typescript
tool("self_deploy", async () => {
  // 先保存当前状态
  runGit("stash");  // 或提交未提交的变更

  // 然后拉取/合并
  runGit("fetch origin");
  runGit("merge origin/main --no-edit");

  // 构建并验证
  runCommand("npm run build");

  // 通过后再重启
  scheduleRestart();
});
```

**构建验证：**
```typescript
// 构建不通过就不重启
try {
  runCommand("npm run build", { timeout: 120000 });
} catch (error) {
  // 回滚合并
  runGit("merge --abort");
  return { text: "Build failed, aborting deploy", isError: true };
}
```

**重启后的健康检查：**
```typescript
tool("health_check", async () => {
  const uptime = process.uptime();
  const buildValid = existsSync("dist/index.js");
  const gitClean = !runGit("status --porcelain");

  return {
    text: JSON.stringify({
      status: "healthy",
      uptime: `${Math.floor(uptime / 60)}m`,
      build: buildValid ? "valid" : "missing",
      git: gitClean ? "clean" : "uncommitted changes",
    }, null, 2),
  };
});
```
</guardrails>

<git_architecture>
## 基于 Git 的自我修改

使用 git 作为自我修改的基础。它提供了：
- 版本历史（回滚能力）
- 分支（安全实验）
- 合并（与其他实例同步）
- 推送/拉取（部署与协作）

**必备的 git 工具：**
```typescript
tool("status", "Show git status", {}, ...);
tool("diff", "Show file changes", { path: z.string().optional() }, ...);
tool("log", "Show commit history", { count: z.number() }, ...);
tool("commit_code", "Commit code changes", { message: z.string() }, ...);
tool("git_push", "Push to GitHub", { branch: z.string().optional() }, ...);
tool("pull", "Pull from GitHub", { source: z.enum(["main", "instance"]) }, ...);
tool("rollback", "Revert recent commits", { commits: z.number() }, ...);
```

**多实例架构：**
```
main                      # 共享代码
├── instance/bot-a       # 实例 A 的分支
├── instance/bot-b       # 实例 B 的分支
└── instance/bot-c       # 实例 C 的分支
```

每个实例可以：
- 从 main 拉取更新
- 通过 PR 将改进推回 main
- 从其他实例同步特性
- 维护实例特定的配置
</git_architecture>

<prompt_evolution>
## 自我修改的提示词

系统提示词是智能体可以读取和写入的文件。

```typescript
// 智能体可以读取自己的提示词
tool("read_file", ...);  // Can read src/prompts/system.md

// 智能体可以提议变更
tool("write_file", ...);  // Can write to src/prompts/system.md (with approval)
```

**作为活文档的系统提示词：**
```markdown
## Feedback Processing

When someone shares feedback:
1. Acknowledge warmly
2. Rate importance 1-5
3. Store using feedback tools

<!-- Note to self: Video walkthroughs should always be 4-5,
     learned this from Dan's feedback on 2024-12-07 -->
```

智能体可以：
- 给自己添加备注
- 优化判断标准
- 添加新特性段落
- 记录学到的边界情况
</prompt_evolution>

<when_to_use>
## 何时实现自我修改

**合适的场景：**
- 长期运行的自主智能体
- 需要根据反馈自适应的智能体
- 行为进化有价值的系统
- 快速迭代重要的内部工具

**不必要的场景：**
- 简单的单任务智能体
- 高度受监管的环境
- 行为必须可审计的系统
- 一次性或短生命周期的智能体

从非自我修改的提示词原生智能体开始。需要时再加入自我修改。
</when_to_use>

<example_tools>
## 完整的自我修改工具集

```typescript
const selfMcpServer = createSdkMcpServer({
  name: "self",
  version: "1.0.0",
  tools: [
    // FILE OPERATIONS
    tool("read_file", "Read any project file", { path: z.string() }, ...),
    tool("write_file", "Write a file (code requires approval)", { path, content }, ...),
    tool("list_files", "List directory contents", { path: z.string() }, ...),
    tool("search_code", "Search for patterns", { pattern: z.string() }, ...),

    // APPROVAL WORKFLOW
    tool("apply_pending", "Apply approved changes", {}, ...),
    tool("get_pending", "Show pending changes", {}, ...),
    tool("clear_pending", "Discard pending changes", {}, ...),

    // RESTART
    tool("restart", "Rebuild and restart", {}, ...),
    tool("health_check", "Check if bot is healthy", {}, ...),
  ],
});

const gitMcpServer = createSdkMcpServer({
  name: "git",
  version: "1.0.0",
  tools: [
    // STATUS
    tool("status", "Show git status", {}, ...),
    tool("diff", "Show changes", { path: z.string().optional() }, ...),
    tool("log", "Show history", { count: z.number() }, ...),

    // COMMIT & PUSH
    tool("commit_code", "Commit code changes", { message: z.string() }, ...),
    tool("git_push", "Push to GitHub", { branch: z.string().optional() }, ...),

    // SYNC
    tool("pull", "Pull from upstream", { source: z.enum(["main", "instance"]) }, ...),
    tool("self_deploy", "Pull, build, restart", { source: z.enum(["main", "instance"]) }, ...),

    // SAFETY
    tool("rollback", "Revert commits", { commits: z.number() }, ...),
    tool("health_check", "Detailed health report", {}, ...),
  ],
});
```
</example_tools>

<checklist>
## 自我修改检查清单

在启用自我修改之前：
- [ ] 已设置基于 Git 的版本控制
- [ ] 已设置代码变更的审批门
- [ ] 已设置重启前的构建验证
- [ ] 已有可用的回滚机制
- [ ] 已有健康检查端点
- [ ] 已配置实例身份

在实现时：
- [ ] 智能体可以读取所有项目文件
- [ ] 智能体可以写入文件（经过适当审批）
- [ ] 智能体可以提交并推送
- [ ] 智能体可以拉取更新
- [ ] 智能体可以自行重启
- [ ] 智能体可以在需要时回滚
</checklist>
