---
name: dspy-ruby
description: 使用 DSPy.rb 构建类型安全的大语言模型应用 —— Ruby 的编程式提示词框架，支持签名、模块、智能体和优化。在实现可预测的 AI 功能、创建大语言模型签名和模块、配置语言模型提供者、构建带工具的智能体系统、优化提示词或在 Ruby 应用中测试大语言模型驱动功能时使用。
---

# DSPy.rb

> 像构建软件一样构建大语言模型应用。类型安全、模块化、可测试。

DSPy.rb 将软件工程最佳实践引入大语言模型开发。无需反复调整提示词，用 Ruby 类型定义所需内容，其余交给 DSPy 处理。

## 概述

DSPy.rb 是一个用于构建语言模型应用的 Ruby 框架，采用编程式提示词。它提供：

- **类型安全签名** —— 用 Sorbet 类型定义输入/输出
- **模块化组件** —— 组合和复用大语言模型逻辑
- **自动优化** —— 用数据改进提示词，而非猜测
- **生产就绪** —— 内置可观测性、测试和错误处理

## 核心概念

### 1. 签名

使用 Ruby 类型定义应用与大语言模型之间的接口：

```ruby
class EmailClassifier < DSPy::Signature
  description "Classify customer support emails by category and priority"

  class Priority < T::Enum
    enums do
      Low = new('low')
      Medium = new('medium')
      High = new('high')
      Urgent = new('urgent')
    end
  end

  input do
    const :email_content, String
    const :sender, String
  end

  output do
    const :category, String
    const :priority, Priority  # 类型安全的枚举，值已定义
    const :confidence, Float
  end
end
```

### 2. 模块

用简单的构建块搭建复杂工作流：

- **Predict** —— 带签名的基础大语言模型调用
- **ChainOfThought** —— 逐步推理
- **ReAct** —— 使用工具的智能体
- **CodeAct** —— 动态代码生成智能体（安装 `dspy-code_act` gem）

### 3. 工具与 Toolsets

用全面的 Sorbet 支持创建类型安全工具供智能体使用：

```ruby
# 基于枚举的工具，自动类型转换
class CalculatorTool < DSPy::Tools::Base
  tool_name 'calculator'
  tool_description 'Performs arithmetic operations with type-safe enum inputs'

  class Operation < T::Enum
    enums do
      Add = new('add')
      Subtract = new('subtract')
      Multiply = new('multiply')
      Divide = new('divide')
    end
  end

  sig { params(operation: Operation, num1: Float, num2: Float).returns(T.any(Float, String)) }
  def call(operation:, num1:, num2:)
    case operation
    when Operation::Add then num1 + num2
    when Operation::Subtract then num1 - num2
    when Operation::Multiply then num1 * num2
    when Operation::Divide
      return "Error: Division by zero" if num2 == 0
      num1 / num2
    end
  end
end

# 多工具 toolset，支持丰富类型
class DataToolset < DSPy::Tools::Toolset
  toolset_name "data_processing"

  class Format < T::Enum
    enums do
      JSON = new('json')
      CSV = new('csv')
      XML = new('xml')
    end
  end

  tool :convert, description: "Convert data between formats"
  tool :validate, description: "Validate data structure"

  sig { params(data: String, from: Format, to: Format).returns(String) }
  def convert(data:, from:, to:)
    "Converted from #{from.serialize} to #{to.serialize}"
  end

  sig { params(data: String, format: Format).returns(T::Hash[String, T.any(String, Integer, T::Boolean)]) }
  def validate(data:, format:)
    { valid: true, format: format.serialize, row_count: 42, message: "Data validation passed" }
  end
end
```

### 4. 类型系统与判别器

DSPy.rb 对复杂数据结构使用复杂的类型判别：

- **自动注入 `_type` 字段** —— DSPy 为 struct 添加判别字段以保证类型安全
- **联合类型支持** —— `T.any()` 类型通过 `_type` 自动消歧
- **保留字段名** —— 避免在 struct 中自定义 `_type` 字段
- **递归过滤** —— 在反序列化时所有嵌套层级都会过滤 `_type` 字段

### 5. 优化

用真实数据提升准确率：

- **MIPROv2** —— 高级多提示词优化，支持引导采样和贝叶斯优化
- **GEPA** —— 遗传-帕累托反思式提示词进化，带反馈图、实验追踪和遥测
- **Evaluation** —— 综合评估框架，内置和自定义指标、错误处理和批处理

## 快速开始

```ruby
# 安装
gem 'dspy'

# 配置
DSPy.configure do |c|
  c.lm = DSPy::LM.new('openai/gpt-4o-mini', api_key: ENV['OPENAI_API_KEY'])
end

# 定义任务
class SentimentAnalysis < DSPy::Signature
  description "Analyze sentiment of text"

  input do
    const :text, String
  end

  output do
    const :sentiment, String  # positive, negative, neutral
    const :score, Float       # 0.0 to 1.0
  end
end

# 使用
analyzer = DSPy::Predict.new(SentimentAnalysis)
result = analyzer.call(text: "This product is amazing!")
puts result.sentiment  # => "positive"
puts result.score      # => 0.92
```

## 提供者适配器 Gem

两种连接大语言模型提供者的策略：

### 按提供者适配器（直接 SDK 访问）

```ruby
# Gemfile
gem 'dspy'
gem 'dspy-openai'    # OpenAI, OpenRouter, Ollama
gem 'dspy-anthropic' # Claude
gem 'dspy-gemini'    # Gemini
```

每个适配器 gem 都会引入官方 SDK（`openai`、`anthropic`、`gemini-ai`）。

### 通过 RubyLLM 的统一适配器（多提供者推荐）

```ruby
# Gemfile
gem 'dspy'
gem 'dspy-ruby_llm'  # 通过 ruby_llm 路由到任意提供者
gem 'ruby_llm'
```

RubyLLM 根据模型名称处理提供者路由。使用 `ruby_llm/` 前缀：

```ruby
DSPy.configure do |c|
  c.lm = DSPy::LM.new('ruby_llm/gemini-2.5-flash', structured_outputs: true)
  # c.lm = DSPy::LM.new('ruby_llm/claude-sonnet-4-20250514', structured_outputs: true)
  # c.lm = DSPy::LM.new('ruby_llm/gpt-4o-mini', structured_outputs: true)
end
```

## 事件系统

DSPy.rb 附带结构化事件总线，用于观测运行时行为。

### 模块级订阅（智能体首选）

```ruby
class MyAgent < DSPy::Module
  subscribe 'lm.tokens', :track_tokens, scope: :descendants

  def track_tokens(_event, attrs)
    @total_tokens += attrs.fetch(:total_tokens, 0)
  end
end
```

### 全局订阅（用于可观测性/集成）

```ruby
subscription_id = DSPy.events.subscribe('score.create') do |event, attrs|
  Langfuse.export_score(attrs)
end

# 支持通配符
DSPy.events.subscribe('llm.*') { |name, attrs| puts "[#{name}] tokens=#{attrs[:total_tokens]}" }
```

事件名使用点分隔命名空间（`llm.generate`、`react.iteration_complete`）。每个事件都包含模块元数据（`module_path`、`module_leaf`、`module_scope.ancestry_token`）用于过滤。

## 生命周期回调

每个 `DSPy::Module` 都带有 Rails 风格的生命周期钩子：

- **`before`** —— 在 `forward` 之前运行，用于设置（指标、上下文加载）
- **`around`** —— 包裹 `forward`，调用 `yield`，可配对设置/清理逻辑
- **`after`** —— 在 `forward` 返回后触发，用于清理或持久化

```ruby
class InstrumentedModule < DSPy::Module
  before :setup_metrics
  around :manage_context
  after :log_metrics

  def forward(question:)
    @predictor.call(question: question)
  end

  private

  def setup_metrics
    @start_time = Time.now
  end

  def manage_context
    load_context
    result = yield
    save_context
    result
  end

  def log_metrics
    duration = Time.now - @start_time
    Rails.logger.info "Prediction completed in #{duration}s"
  end
end
```

执行顺序：before → around（yield 前）→ forward → around（yield 后）→ after。回调从父类继承并按注册顺序执行。

## Fiber-Local LM 上下文

使用 fiber-local 存储临时覆盖语言模型：

```ruby
fast_model = DSPy::LM.new("openai/gpt-4o-mini", api_key: ENV['OPENAI_API_KEY'])

DSPy.with_lm(fast_model) do
  result = classifier.call(text: "test")  # 在块内使用 fast_model
end
# 块外恢复全局 LM
```

**LM 解析层级**：实例级 LM → Fiber-local LM（`DSPy.with_lm`）→ 全局 LM（`DSPy.configure`）。

对智能体内部进行细粒度控制时使用 `configure_predictor`：

```ruby
agent = DSPy::ReAct.new(MySignature, tools: tools)
agent.configure { |c| c.lm = default_model }
agent.configure_predictor('thought_generator') { |c| c.lm = powerful_model }
```

## 评估框架

用 `DSPy::Evals` 系统性地测试大语言模型应用性能：

```ruby
metric = DSPy::Metrics.exact_match(field: :answer, case_sensitive: false)
evaluator = DSPy::Evals.new(predictor, metric: metric)
result = evaluator.evaluate(test_examples, display_table: true)
puts "Pass Rate: #{(result.pass_rate * 100).round(1)}%"
```

内置指标：`exact_match`、`contains`、`numeric_difference`、`composite_and`。自定义指标返回 `true`/`false` 或带有 `score:` 和 `feedback:` 字段的 `DSPy::Prediction`。

使用 `DSPy::Example` 作为类型化测试数据，设置 `export_scores: true` 可将结果推送到 Langfuse。

## GEPA 优化

GEPA（Genetic-Pareto Reflective Prompt Evolution）使用反思驱动的指令重写：

```ruby
gem 'dspy-gepa'

teleprompter = DSPy::Teleprompt::GEPA.new(
  metric: metric,
  reflection_lm: DSPy::ReflectionLM.new('openai/gpt-4o-mini', api_key: ENV['OPENAI_API_KEY']),
  feedback_map: feedback_map,
  config: { max_metric_calls: 600, minibatch_size: 6 }
)

result = teleprompter.compile(program, trainset: train, valset: val)
optimized_program = result.optimized_program
```

指标必须返回 `DSPy::Prediction.new(score:, feedback:)`，以便反思模型能对失败进行推理。使用 `feedback_map` 定位复合模块中的单个 predictor。

## 类型化上下文模式

用 `T::Struct` 输入替代不透明的字符串上下文块。每个字段都会在 JSON schema 中获得自己的 `description:` 注解，大语言模型可见：

```ruby
class NavigationContext < T::Struct
  const :workflow_hint, T.nilable(String),
        description: "Current workflow phase guidance for the agent"
  const :action_log, T::Array[String], default: [],
        description: "Compact one-line-per-action history of research steps taken"
  const :iterations_remaining, Integer,
        description: "Budget remaining. Each tool call costs 1 iteration."
end

class ToolSelectionSignature < DSPy::Signature
  input do
    const :query, String
    const :context, NavigationContext  # 结构化，而非不透明字符串
  end

  output do
    const :tool_name, String
    const :tool_args, String, description: "JSON-encoded arguments"
  end
end
```

优势：编译时类型安全、在大语言模型 schema 中每个字段都有描述、易于作为值对象测试、通过添加 `const` 声明即可扩展。

## Schema 格式（BAML / TOON）

控制 DSPy 如何向大语言模型描述签名结构：

- **JSON Schema**（默认）—— 标准格式，适用于 `structured_outputs: true`
- **BAML**（`schema_format: :baml`）—— 在 Enhanced Prompting 模式下减少 84% token。需要 `sorbet-baml` gem。
- **TOON**（`schema_format: :toon, data_format: :toon`）—— 用于 schema 和数据的表导向格式。仅 Enhanced Prompting 模式。

BAML 和 TOON 仅在 `structured_outputs: false` 时生效。当 `structured_outputs: true` 时，提供者直接接收 JSON Schema。

## 存储系统

用 `DSPy::Storage::ProgramStorage` 持久化和重新加载优化后的程序：

```ruby
storage = DSPy::Storage::ProgramStorage.new(storage_path: "./dspy_storage")
storage.save_program(result.optimized_program, result, metadata: { optimizer: 'MIPROv2' })
```

支持检查点管理、优化历史追踪以及跨环境导入/导出。

## Rails 集成

### 目录结构

按 Rails 约定组织 DSPy 组件：

```
app/
  entities/          # 跨签名共享的 T::Struct 类型
  signatures/        # DSPy::Signature 定义
  tools/             # DSPy::Tools::Base 实现
    concerns/        # 共享工具行为（错误处理等）
  modules/           # DSPy::Module 编排器
  services/          # 组合 DSPy 模块的普通 Ruby 服务
config/
  initializers/
    dspy.rb          # DSPy + 提供者配置
    feature_flags.rb # 按角色选择模型
spec/
  signatures/        # Schema 验证测试
  tools/             # 工具单元测试
  modules/           # 带 VCR 的集成测试
  vcr_cassettes/     # 录制的 HTTP 交互
```

### Initializer

```ruby
# config/initializers/dspy.rb
Rails.application.config.after_initialize do
  next if Rails.env.test? && ENV["DSPY_ENABLE_IN_TEST"].blank?

  RubyLLM.configure do |config|
    config.gemini_api_key = ENV["GEMINI_API_KEY"] if ENV["GEMINI_API_KEY"].present?
    config.anthropic_api_key = ENV["ANTHROPIC_API_KEY"] if ENV["ANTHROPIC_API_KEY"].present?
    config.openai_api_key = ENV["OPENAI_API_KEY"] if ENV["OPENAI_API_KEY"].present?
  end

  model = ENV.fetch("DSPY_MODEL", "ruby_llm/gemini-2.5-flash")
  DSPy.configure do |config|
    config.lm = DSPy::LM.new(model, structured_outputs: true)
    config.logger = Rails.logger
  end

  # Langfuse 可观测性（可选）
  if ENV["LANGFUSE_PUBLIC_KEY"].present? && ENV["LANGFUSE_SECRET_KEY"].present?
    DSPy::Observability.configure!
  end
end
```

### 功能标志模型选择

为不同角色使用不同模型（分类用快速/便宜模型，综合用强力模型）：

```ruby
# config/initializers/feature_flags.rb
module FeatureFlags
  SELECTOR_MODEL = ENV.fetch("DSPY_SELECTOR_MODEL", "ruby_llm/gemini-2.5-flash-lite")
  SYNTHESIZER_MODEL = ENV.fetch("DSPY_SYNTHESIZER_MODEL", "ruby_llm/gemini-2.5-flash")
end
```

然后按工具或按 predictor 覆盖：

```ruby
class ClassifyTool < DSPy::Tools::Base
  def call(query:)
    predictor = DSPy::Predict.new(ClassifyQuery)
    predictor.configure { |c| c.lm = DSPy::LM.new(FeatureFlags::SELECTOR_MODEL, structured_outputs: true) }
    predictor.call(query: query)
  end
end
```

## Schema-Driven 签名

**优先使用类型化 schema 而非字符串描述。** 让类型系统向大语言模型传达结构，而不是在签名描述中用散文。

### Entities 作为共享类型

在 `app/entities/` 中定义可复用的 `T::Struct` 和 `T::Enum` 类型，并在签名中引用：

```ruby
# app/entities/search_strategy.rb
class SearchStrategy < T::Enum
  enums do
    SingleSearch = new("single_search")
    DateDecomposition = new("date_decomposition")
  end
end

# app/entities/scored_item.rb
class ScoredItem < T::Struct
  const :id, String
  const :score, Float, description: "Relevance score 0.0-1.0"
  const :verdict, String, description: "relevant, maybe, or irrelevant"
  const :reason, String, default: ""
end
```

### Schema vs 描述：何时使用哪个

**使用 schema（T::Struct/T::Enum）** 适用于：
- 具有特定类型的多字段输出
- 大语言模型必须从中选择的定义值枚举
- 嵌套结构、类型化对象数组
- 被代码消费（而非展示给用户）的输出

**使用字符串描述** 适用于：
- 类型为 `String` 的简单单字段输出
- 自然语言生成（摘要、答案）
- 约束性指导有帮助的字段（例如 `description: "YYYY-MM-DD format"`）

**经验法则**：如果你会在输出上写 `case` 语句，那它应该是 `T::Enum`。如果你会对它调用 `.each`，那它应该是 `T::Array[SomeStruct]`。

## 工具模式

### 包装 Predictions 的工具

常见模式：工具封装一个 DSPy prediction，添加错误处理、模型选择和序列化：

```ruby
class RerankTool < DSPy::Tools::Base
  tool_name "rerank"
  tool_description "Score and rank search results by relevance"

  MAX_ITEMS = 200
  MIN_ITEMS_FOR_LLM = 5

  sig { params(query: String, items: T::Array[T::Hash[Symbol, T.untyped]]).returns(T::Hash[Symbol, T.untyped]) }
  def call(query:, items: [])
    return { scored_items: items, reranked: false } if items.size < MIN_ITEMS_FOR_LLM

    capped_items = items.first(MAX_ITEMS)
    predictor = DSPy::Predict.new(RerankSignature)
    predictor.configure { |c| c.lm = DSPy::LM.new(FeatureFlags::SYNTHESIZER_MODEL, structured_outputs: true) }

    result = predictor.call(query: query, items: capped_items)
    { scored_items: result.scored_items, reranked: true }
  rescue => e
    Rails.logger.warn "[RerankTool] LLM rerank failed: #{e.message}"
    { error: "Rerank failed: #{e.message}", scored_items: items, reranked: false }
  end
end
```

**关键模式：**
- 在不需要时短路大语言模型调用（数据量小、情况简单）
- 限制输入大小以防止 token 溢出
- 通过 `configure` 按工具选择模型
- 优雅的错误处理，附带回退数据

### 错误处理 Concern

```ruby
module ErrorHandling
  extend ActiveSupport::Concern

  private

  def safe_predict(signature_class, **inputs)
    predictor = DSPy::Predict.new(signature_class)
    yield predictor if block_given?
    predictor.call(**inputs)
  rescue Faraday::Error, Net::HTTPError => e
    Rails.logger.error "[#{self.class.name}] API error: #{e.message}"
    nil
  rescue JSON::ParserError => e
    Rails.logger.error "[#{self.class.name}] Invalid LLM output: #{e.message}"
    nil
  end
end
```

## 可观测性

### 使用 DSPy::Context 进行追踪

将操作包装在 span 中，以便在 Langfuse/OpenTelemetry 中可见：

```ruby
result = DSPy::Context.with_span(
  operation: "tool_selector.select",
  "dspy.module" => "ToolSelector",
  "tool_selector.tools" => tool_names.join(",")
) do
  @predictor.call(query: query, context: context, available_tools: schemas)
end
```

### Langfuse 设置

```ruby
# Gemfile
gem 'dspy-o11y'
gem 'dspy-o11y-langfuse'

# .env
LANGFUSE_PUBLIC_KEY=pk-...
LANGFUSE_SECRET_KEY=sk-...
DSPY_TELEMETRY_BATCH_SIZE=5
```

配置可观测性后，每个 `DSPy::Predict`、`DSPy::ReAct` 和工具调用都会自动被追踪。

### 评分报告

向 Langfuse 报告评估分数：

```ruby
DSPy.score(name: "relevance", value: 0.85, trace_id: current_trace_id)
```

## 测试

### Rails 的 VCR 设置

```ruby
VCR.configure do |config|
  config.cassette_library_dir = "spec/vcr_cassettes"
  config.hook_into :webmock
  config.configure_rspec_metadata!
  config.filter_sensitive_data('<GEMINI_API_KEY>') { ENV['GEMINI_API_KEY'] }
  config.filter_sensitive_data('<OPENAI_API_KEY>') { ENV['OPENAI_API_KEY'] }
end
```

### 签名 Schema 测试

测试签名生成有效 schema，而无需调用任何大语言模型：

```ruby
RSpec.describe ClassifyResearchQuery do
  it "has required input fields" do
    schema = described_class.input_json_schema
    expect(schema[:required]).to include("query")
  end

  it "has typed output fields" do
    schema = described_class.output_json_schema
    expect(schema[:properties]).to have_key(:search_strategy)
  end
end
```

### 带 Mocked Predictions 的工具测试

```ruby
RSpec.describe RerankTool do
  let(:tool) { described_class.new }

  it "skips LLM for small result sets" do
    expect(DSPy::Predict).not_to receive(:new)
    result = tool.call(query: "test", items: [{ id: "1" }])
    expect(result[:reranked]).to be false
  end

  it "calls LLM for large result sets", :vcr do
    items = 10.times.map { |i| { id: i.to_s, title: "Item #{i}" } }
    result = tool.call(query: "relevant items", items: items)
    expect(result[:reranked]).to be true
  end
end
```

## 资源

- `references/core-concepts.md` —— 签名、模块、predictor、类型系统深入解析
- `references/toolsets.md` —— Tools::Base、Tools::Toolset DSL、类型安全、测试
- `references/providers.md` —— 提供者适配器、RubyLLM、fiber-local LM 上下文、兼容性矩阵
- `references/optimization.md` —— MIPROv2、GEPA、评估框架、存储系统
- `references/observability.md` —— 事件系统、dspy-o11y gem、Langfuse、评分报告
- `assets/signature-template.rb` —— 带 T::Enum、Date/Time、默认值、联合类型的签名脚手架
- `assets/module-template.rb` —— 带 .call()、生命周期回调、fiber-local LM 的模块脚手架
- `assets/config-template.rb` —— 带 RubyLLM、可观测性、功能标志的 Rails initializer

## 关键 URL

- 主页：https://oss.vicente.services/dspy.rb/
- GitHub：https://github.com/vicentereig/dspy.rb
- 文档：https://oss.vicente.services/dspy.rb/getting-started/

## Claude 使用指南

在帮助用户处理 DSPy.rb 时：

1. **Schema 优先于散文** —— 用 `T::Struct` 和 `T::Enum` 类型定义输出结构，而非字符串描述
2. **Entities 放在 `app/entities/`** —— 提取共享类型，使签名保持精简
3. **按工具选择模型** —— 使用 `predictor.configure { |c| c.lm = ... }` 为每个任务选择合适的模型
4. **短路大语言模型调用** —— 对简单情况跳过 LLM（小数据、缓存结果）
5. **限制输入大小** —— 在发送给大语言模型前限制数组大小，防止 token 溢出
6. **无需 LLM 测试 schema** —— 在单元测试中验证 `input_json_schema` 和 `output_json_schema`
7. **集成测试使用 VCR** —— 录制真实 HTTP 交互，永远不要手动 mock 大语言模型响应
8. **用 span 追踪** —— 将工具调用包装在 `DSPy::Context.with_span` 中以便观测
9. **优雅降级** —— 始终捕获大语言模型错误并返回回退数据

### 签名最佳实践

**保持描述简洁** —— 签名 `description` 应陈述目标，而非字段细节：

```ruby
# 好 —— 简洁的目标
class ParseOutline < DSPy::Signature
  description 'Extract block-level structure from HTML as a flat list of skeleton sections.'

  input do
    const :html, String, description: 'Raw HTML to parse'
  end

  output do
    const :sections, T::Array[Section], description: 'Block elements: headings, paragraphs, code blocks, lists'
  end
end
```

**对可空数组使用默认值而非 nilable** —— 为了与 OpenAI 结构化输出兼容：

```ruby
# 好 —— 与 OpenAI 结构化输出兼容
class ASTNode < T::Struct
  const :children, T::Array[ASTNode], default: []
end
```

### 使用 $defs 的递归类型

DSPy.rb 支持在结构化输出中使用 JSON Schema `$defs` 的递归类型：

```ruby
class TreeNode < T::Struct
  const :value, String
  const :children, T::Array[TreeNode], default: []  # 自引用
end
```

Schema 生成器会自动为递归类型创建 `#/$defs/TreeNode` 引用，与 OpenAI 和 Gemini 结构化输出兼容。

### T::Struct 的字段描述

DSPy.rb 扩展了 T::Struct，支持字段级 `description:` kwargs，该描述会流入 JSON Schema：

```ruby
class ASTNode < T::Struct
  const :node_type, NodeType, description: 'The type of node (heading, paragraph, etc.)'
  const :text, String, default: "", description: 'Text content of the node'
  const :level, Integer, default: 0  # 无描述 —— 字段不言自明
  const :children, T::Array[ASTNode], default: []
end
```

**何时使用字段描述**：复杂字段语义、类枚举字符串、受限值、名称有歧义的嵌套 struct。**何时跳过**：不言自明的字段如 `name`、`id`、`url` 或布尔标志。

## 版本

当前版本：0.34.3
