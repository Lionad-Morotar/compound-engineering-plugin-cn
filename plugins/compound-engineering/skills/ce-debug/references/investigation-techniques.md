# 调查技术

当标准代码追踪不够用时，使用这些技术进行更深入的调查。在 bug 无法可靠复现、涉及时序或并发、或需要框架特定追踪时加载本文。

---

## 根因追踪

当 bug 在调用栈深处表现时，本能是在报错的地方修复。这只是在治疗症状。相反，沿着调用链向后追踪，找到坏状态的起源。

**向后追踪：**

- 从错误开始
- 在每一层问：这个值从哪里来？谁调用了这个函数？传入了什么状态？
- 持续向上游推进，直到找到有效状态首次变为无效的点——那就是根本原因

**示例：**

```
症状：API 返回 500，错误信息 "Cannot read property 'email' of undefined"
崩溃位置：NotificationService 中的 sendWelcomeEmail(user.email)
谁调用了它？UserController.create() 在保存用户记录之后
传入了什么？user = await UserRepo.create(params) —— 但 create() 在重复键时返回 undefined
原始原因：UserRepo.create() 静默吞掉重复键错误并返回 undefined，而不是抛出异常
```

修复应该在起源处（UserRepo.create 应该在重复键时抛出），而不是在错误出现的地方（NotificationService）。

**当手动追踪停滞时**，添加插桩：

```
// 在有问题的操作之前
const stack = new Error().stack;
console.error('DEBUG [operation]:', { value, cwd: process.cwd(), stack });
```

在测试中使用 `console.error()`——日志输出可能被抑制。在危险操作之前记录，而不是在它失败之后。

---

## 用 Git Bisect 排查回归

当 bug 是回归问题（"以前是好的"）时，使用二分搜索找到引入错误的提交：

```bash
git bisect start
git bisect bad                    # 当前提交是坏的
git bisect good <known-good-ref> # 一个已知正常的提交
# git bisect 会检出一个中间提交——测试它
# 标记为 good 或 bad，重复直到找到引入错误的提交
git bisect reset                  # 完成后返回原始分支
```

使用测试脚本进行自动化二分：

```bash
git bisect start HEAD <known-good-ref>
git bisect run <test-command>
```

测试命令应以退出码 0 表示正常，非 0 表示异常。

---

## 间歇性 bug 技术

当 bug 在尝试 2-3 次后仍无法可靠复现时：

**日志陷阱。** 在疑似失败点添加有针对性的日志，并反复运行场景。捕获通过和失败运行之间不同的状态。

**统计复现。** 循环运行失败场景以建立复现率：

```bash
for i in $(seq 1 20); do echo "Run $i:"; <test-command> && echo "PASS" || echo "FAIL"; done
```

5% 的复现率确认 bug 存在，但暗示了时序或数据敏感性。

**环境隔离。** 系统地消除变量：
- 同样的测试，不同的机器？
- 同样的测试，不同的数据种子？
- 同样的测试，串行 vs 并行执行？
- 同样的测试，有网 vs 无网？

**数据依赖触发器。** 如果 bug 只在特定数据下出现，识别触发条件：
- 失败输入有什么独特之处？
- 输入大小、编码或边界值是否重要？
- 数据顺序是否重要（排序 vs 随机）？

---

## 框架特定调试

### Rails
- 检查回调：`before_save`、`after_commit`、`around_action` —— 这些隐式执行并可能改变状态
- 检查中间件链：`rake middleware` 列出完整栈
- 检查 Active Record 查询生成：在任何关系上调用 `.to_sql`
- 使用 `Rails.logger.debug` 和 tagged logging 进行请求追踪

### Node.js
- 异步堆栈追踪：使用 `--async-stack-traces` 标志运行以获得完整的异步调用链
- 未处理的 rejection：检查是否缺少 `.catch()` 或对 promise 缺少 `await`
- 事件循环延迟：在可疑操作前后使用 `process.hrtime()`
- 内存泄漏：`--inspect` 标志 + Chrome DevTools 堆快照

### Python
- 堆栈追踪增强：在 except 块中使用 `traceback.print_exc()`
- `pdb.set_trace()` 或 `breakpoint()` 进行交互式调试
- `sys.settrace()` 进行执行追踪
- `logging.basicConfig(level=logging.DEBUG)` 获取详细输出

---

## 竞态条件调查

当怀疑涉及时序或并发时：

**时序隔离。** 在可疑点添加故意延迟以扩大竞争窗口，使其可复现：

```
// 模拟慢操作以暴露竞态
await new Promise(r => setTimeout(r, 100));
```

**共享可变状态。** 搜索被多个线程或进程在没有同步的情况下访问的变量、缓存或数据库行。常见模式：
- 全局或模块级别的可变状态
- 无锁的缓存读取
- 没有乐观锁的数据库行先读后写

**异步顺序。** 检查操作是否假设了未保证的特定执行顺序：
- Promise.all 与依赖操作
- 假设发射顺序的事件处理器
- 假设读取一致性的数据库写入

---

## 浏览器调试

当使用 `agent-browser` 或等效工具调查 UI bug 时：

```bash
# 打开受影响的页面
agent-browser open http://localhost:${PORT:-3000}/affected/route

# 捕获当前状态
agent-browser snapshot -i

# 与页面交互
agent-browser click @ref          # 点击元素
agent-browser fill @ref "text"    # 填写表单字段
agent-browser snapshot -i         # 交互后捕获状态

# 保存视觉证据
agent-browser screenshot bug-evidence.png
```

**端口检测：** 检查项目指令文件（`AGENTS.md`、`CLAUDE.md`）中的端口引用，然后检查 `package.json` 的 dev 脚本，然后检查 `.env` 文件，最后回退到 `3000`。

**控制台错误：** 检查浏览器控制台输出中的 JavaScript 错误、失败的网络请求和 CORS 问题。这些通常在需要任何代码追踪之前就能揭示 UI bug 的根本原因。

**网络标签页：** 检查失败的 API 请求、意外的响应码或缺失的 CORS 头。后端的 422 或 500 响应能立即缩小调查范围。
