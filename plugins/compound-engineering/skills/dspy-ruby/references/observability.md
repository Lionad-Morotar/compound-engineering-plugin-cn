# DSPy.rb 可观测性

DSPy.rb 提供了一个基于 OpenTelemetry 的事件驱动可观测性系统。该系统用结构化事件发射替代了猴子补丁，支持可插拔的监听器、自动 span 创建以及非阻塞的 Langfuse 导出。

## 事件系统

### 发射事件

使用 `DSPy.event` 发射结构化事件：

```ruby
DSPy.event('lm.tokens', {
  'gen_ai.system' => 'openai',
  'gen_ai.request.model' => 'gpt-4',
  input_tokens: 150,
  output_tokens: 50,
  total_tokens: 200
})
```

事件名称是**字符串**，使用点分隔的命名空间（例如 `'llm.generate'`、`'react.iteration_complete'`、`'chain_of_thought.reasoning_complete'`）。不要使用符号作为事件名称。

属性必须是 JSON 可序列化的。DSPy 自动合并上下文（trace ID、module 栈）并创建 OpenTelemetry spans。

### 全局订阅

使用 `DSPy.events.subscribe` 在整个应用中订阅事件：

```ruby
# 精确事件名
subscription_id = DSPy.events.subscribe('lm.tokens') do |event_name, attrs|
  puts "Tokens used: #{attrs[:total_tokens]}"
end

# 通配符模式 -- 匹配 llm.generate、llm.stream 等
DSPy.events.subscribe('llm.*') do |event_name, attrs|
  track_llm_usage(attrs)
end

# 全匹配通配符
DSPy.events.subscribe('*') do |event_name, attrs|
  log_everything(event_name, attrs)
end
```

将全局订阅用于横切关注点：可观测性导出器（Langfuse、Datadog）、集中式日志、指标收集。

### Module 作用域订阅

在 `DSPy::Module` 子类中声明监听器。订阅会自动限定到 module 实例及其后代：

```ruby
class ResearchReport < DSPy::Module
  subscribe 'lm.tokens', :track_tokens, scope: :descendants

  def initialize
    super
    @outliner = DSPy::Predict.new(OutlineSignature)
    @writer   = DSPy::Predict.new(SectionWriterSignature)
    @token_count = 0
  end

  def forward(question:)
    outline = @outliner.call(question: question)
    outline.sections.map do |title|
      draft = @writer.call(question: question, section_title: title)
      { title: title, body: draft.paragraph }
    end
  end

  def track_tokens(_event, attrs)
    @token_count += attrs.fetch(:total_tokens, 0)
  end
end
```

`scope:` 参数接受：
- `:descendants`（默认）-- 接收来自该 module **以及**其中调用的每个嵌套 module 的事件。
- `DSPy::Module::SubcriptionScope::SelfOnly` -- 仅限制投递到 module 实例自身发出的事件；忽略后代。

使用 `registered_module_subscriptions` 检查活跃的订阅。使用 `unsubscribe_module_events` 进行拆除。

### 取消订阅和清理

通过订阅 ID 移除全局监听器：

```ruby
id = DSPy.events.subscribe('llm.*') { |name, attrs| }
DSPy.events.unsubscribe(id)
```

构建管理自身订阅生命周期的 tracker 类：

```ruby
class TokenBudgetTracker
  def initialize(budget:)
    @budget = budget
    @usage  = 0
    @subscriptions = []
    @subscriptions << DSPy.events.subscribe('lm.tokens') do |_event, attrs|
      @usage += attrs.fetch(:total_tokens, 0)
      warn("Budget hit") if @usage >= @budget
    end
  end

  def unsubscribe
    @subscriptions.each { |id| DSPy.events.unsubscribe(id) }
    @subscriptions.clear
  end
end
```

### 测试中清理监听器

在 `before`/`after` 块中调用 `DSPy.events.clear_listeners`，以防止测试用例之间的交叉污染：

```ruby
RSpec.configure do |config|
  config.after(:each) { DSPy.events.clear_listeners }
end
```

## dspy-o11y Gems

三个 gem 组成了可观测性栈：

| Gem | 用途 |
|---|---|
| `dspy` | 核心事件总线（`DSPy.event`、`DSPy.events`）-- 始终可用 |
| `dspy-o11y` | OpenTelemetry spans、`AsyncSpanProcessor`、`DSPy::Context.with_span` 辅助方法 |
| `dspy-o11y-langfuse` | Langfuse 适配器 -- 配置面向 Langfuse 端点的 OTLP 导出器 |

### 安装

```ruby
# Gemfile
gem 'dspy'
gem 'dspy-o11y'           # core spans + helpers
gem 'dspy-o11y-langfuse'  # Langfuse/OpenTelemetry adapter (optional)
```

如果可选 gem 不存在，DSPy 会回退到仅日志模式，不会报错。

## Langfuse 集成

### 环境变量

```bash
# 必需
export LANGFUSE_PUBLIC_KEY=pk-lf-your-public-key
export LANGFUSE_SECRET_KEY=sk-lf-your-secret-key

# 可选（默认 https://cloud.langfuse.com）
export LANGFUSE_HOST=https://us.cloud.langfuse.com

# 调优（可选）
export DSPY_TELEMETRY_BATCH_SIZE=100        # 每批导出的 span 数量（默认 100）
export DSPY_TELEMETRY_QUEUE_SIZE=1000       # 最大排队 span 数量（默认 1000）
export DSPY_TELEMETRY_EXPORT_INTERVAL=60    # 定时导出间隔秒数（默认 60）
export DSPY_TELEMETRY_SHUTDOWN_TIMEOUT=10   # 关闭时排空秒数（默认 10）
```

### 自动配置

在启动时调用一次 `DSPy::Observability.configure!`（当 `require 'dspy'` 运行且 Langfuse 环境变量存在时，它会自动调用）：

```ruby
require 'dspy'
# 如果 LANGFUSE_PUBLIC_KEY 和 LANGFUSE_SECRET_KEY 已设置，
# DSPy::Observability.configure! 会自动运行并：
#   1. 使用 OTLP 导出器配置 OpenTelemetry SDK
#   2. 创建双重输出：结构化日志 AND OpenTelemetry spans
#   3. 使用正确的认证将 spans 导出到 Langfuse
#   4. 如果 gem 缺失则优雅回退
```

使用 `DSPy::Observability.enabled?` 验证状态。

### 自动追踪

启用可观测性后，每次 `DSPy::Module#forward` 调用、LM 请求和工具调用都会创建正确嵌套的 spans。Langfuse 接收层级 traces：

```
Trace: abc-123-def
+-- ChainOfThought.forward [2000ms]  (observation type: chain)
    +-- llm.generate [1000ms]        (observation type: generation)
        Model: gpt-4-0613
        Tokens: 100 in / 50 out / 150 total
```

DSPy 通过 `DSPy::ObservationType.for_module_class` 自动将 module 类映射到 Langfuse observation 类型：

| Module | Observation Type |
|---|---|
| `DSPy::LM`（原始聊天） | `generation` |
| `DSPy::ChainOfThought` | `chain` |
| `DSPy::ReAct` | `agent` |
| 工具调用 | `tool` |
| Memory/retrieval | `retriever` |
| Embedding 引擎 | `embedding` |
| 评估 modules | `evaluator` |
| 通用操作 | `span` |

## 评分报告

### DSPy.score API

使用 `DSPy.score` 报告评估分数：

```ruby
# 数值（默认）
DSPy.score('accuracy', 0.95)

# 带注释
DSPy.score('relevance', 0.87, comment: 'High semantic similarity')

# 布尔值
DSPy.score('is_valid', 1, data_type: DSPy::Scores::DataType::Boolean)

# 分类
DSPy.score('sentiment', 'positive', data_type: DSPy::Scores::DataType::Categorical)

# 显式 trace 绑定
DSPy.score('accuracy', 0.95, trace_id: 'custom-trace-id')
```

可用数据类型：`DSPy::Scores::DataType::Numeric`、`::Boolean`、`::Categorical`。

### score.create 事件

每次 `DSPy.score` 调用都会发射一个 `'score.create'` 事件。订阅以做出响应：

```ruby
DSPy.events.subscribe('score.create') do |event_name, attrs|
  puts "#{attrs[:score_name]} = #{attrs[:score_value]}"
  # 同时可用：attrs[:score_id]、attrs[:score_data_type]、
  # attrs[:score_comment]、attrs[:trace_id]、attrs[:observation_id]、
  # attrs[:timestamp]
end
```

### 使用 DSPy::Scores::Exporter 异步导出到 Langfuse

配置导出器以在后台将分数发送到 Langfuse：

```ruby
exporter = DSPy::Scores::Exporter.configure(
  public_key: ENV['LANGFUSE_PUBLIC_KEY'],
  secret_key: ENV['LANGFUSE_SECRET_KEY'],
  host: 'https://cloud.langfuse.com'
)

# 分数现在通过后台 Thread::Queue 自动导出
DSPy.score('accuracy', 0.95)

# 优雅关闭（默认最多等待 5 秒）
exporter.shutdown
```

导出器在内部订阅 `'score.create'` 事件，将它们排队进行异步处理，并在失败时以指数退避重试。

### 使用 DSPy::Evals 自动导出

将 `export_scores: true` 传递给 `DSPy::Evals`，以自动导出每个示例的分数和聚合批次分数：

```ruby
evaluator = DSPy::Evals.new(
  program,
  metric: my_metric,
  export_scores: true,
  score_name: 'qa_accuracy'
)

result = evaluator.evaluate(test_examples)
```

## DSPy::Context.with_span

为自定义操作创建手动 spans。需要 `dspy-o11y`。

```ruby
DSPy::Context.with_span(operation: 'custom.retrieval', 'retrieval.source' => 'pinecone') do |span|
  results = pinecone_client.query(embedding)
  span&.set_attribute('retrieval.count', results.size) if span
  results
end
```

将语义属性作为 keyword 参数与 `operation:` 一起传递。块接收一个 OpenTelemetry span 对象（当可观测性禁用时为 `nil`）。span 自动嵌套在当前父 span 下，并记录 `duration.ms`、`langfuse.observation.startTime` 和 `langfuse.observation.endTime`。

为自定义 span 分配 Langfuse observation 类型：

```ruby
DSPy::Context.with_span(
  operation: 'evaluate.batch',
  **DSPy::ObservationType::Evaluator.langfuse_attributes,
  'batch.size' => examples.length
) do |span|
  run_evaluation(examples)
end
```

在 `with_span` 块内报告的分数会自动继承当前的 trace 上下文。

## Module 栈元数据

当 `DSPy::Module#forward` 运行时，上下文层会维护一个 module 栈。每个事件都包含：

```ruby
{
  module_path: [
    { id: "root_uuid",    class: "DeepSearch",    label: nil },
    { id: "planner_uuid", class: "DSPy::Predict", label: "planner" }
  ],
  module_root: { id: "root_uuid", class: "DeepSearch", label: nil },
  module_leaf: { id: "planner_uuid", class: "DSPy::Predict", label: "planner" },
  module_scope: {
    ancestry_token: "root_uuid>planner_uuid",
    depth: 2
  }
}
```

| 键 | 含义 |
|---|---|
| `module_path` | 从根到叶的有序 `{id, class, label}` 条目数组 |
| `module_root` | 当前调用链中最外层的 module |
| `module_leaf` | 最内层（当前正在执行）的 module |
| `module_scope.ancestry_token` | 由 UUID 连接而成的稳定字符串，表示嵌套路径 |
| `module_scope.depth` | 当前 module 在栈中的整数深度 |

Labels 通过 `module_scope_label=` 在 module 实例上设置，或自动从命名的 predictor 派生。使用这些元数据为 Langfuse 过滤器、作用域指标或自定义事件路由提供支持。

## 专用导出工作线程

`DSPy::Observability::AsyncSpanProcessor`（来自 `dspy-o11y`）将遥测导出从热路径移开：

- 在 `Concurrent::SingleThreadExecutor` 上运行 -- 大语言模型工作流永远不会与 OTLP 网络竞争。
- 在 `Thread::Queue` 中缓冲已完成的 spans（最大大小可通过 `DSPY_TELEMETRY_QUEUE_SIZE` 配置）。
- 以 `DSPY_TELEMETRY_BATCH_SIZE`（默认 100）为批次排空 spans。当队列达到批次大小时，会立即触发异步导出。
- 后台定时器线程每 `DSPY_TELEMETRY_EXPORT_INTERVAL` 秒（默认 60）触发定期导出。
- 在导出失败时应用指数退避（`0.1 * 2^attempt` 秒），最多 `DEFAULT_MAX_RETRIES`（3）次。
- 关闭时，在 `DSPY_TELEMETRY_SHUTDOWN_TIMEOUT` 秒内刷新所有剩余 spans，然后终止执行器。
- 队列满时丢弃最旧的 span，并记录 `'observability.span_dropped'`。

应用代码不会直接与 processor 交互。完全通过环境变量进行配置。

## 内置事件参考

| 事件名 | 发射者 | 关键属性 |
|---|---|---|
| `lm.tokens` | `DSPy::LM` | `gen_ai.system`、`gen_ai.request.model`、`input_tokens`、`output_tokens`、`total_tokens` |
| `chain_of_thought.reasoning_complete` | `DSPy::ChainOfThought` | `dspy.signature`、`cot.reasoning_steps`、`cot.reasoning_length`、`cot.has_reasoning` |
| `react.iteration_complete` | `DSPy::ReAct` | `iteration`、`thought`、`action`、`observation` |
| `codeact.iteration_complete` | `dspy-code_act` gem | `iteration`、`code_executed`、`execution_result` |
| `optimization.trial_complete` | Teleprompters (MIPROv2) | `trial_number`、`score` |
| `score.create` | `DSPy.score` | `score_name`、`score_value`、`score_data_type`、`trace_id` |
| `span.start` | `DSPy::Context.with_span` | `trace_id`、`span_id`、`parent_span_id`、`operation` |

## 最佳实践

- 对事件使用点分隔的字符串名称。对大语言模型属性遵循 OpenTelemetry `gen_ai.*` 约定。
- 当 tracker 不再需要时，始终调用 `unsubscribe`（或针对作用域订阅的 `unsubscribe_module_events`）以防止内存泄漏。
- 在测试拆卸中调用 `DSPy.events.clear_listeners` 以避免交叉污染。
- 将风险监听器逻辑包装在 rescue 块中。事件系统会隔离监听器失败，但显式 rescue 可防止领域错误被静默吞没。
- 对智能体内部优先使用 module 作用域的 `subscribe`。将全局 `DSPy.events.subscribe` 保留给基础设施级别的问题。
