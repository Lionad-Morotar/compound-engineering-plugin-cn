# DSPy.rb 核心概念

## Signatures

Signatures 定义了应用代码与大语言模型之间的接口。它们使用 Sorbet 类型指定输入、输出和任务描述，以在编译时和运行时保证类型安全。

### 结构

```ruby
class ClassifyEmail < DSPy::Signature
  description "Classify customer support emails by urgency and category"

  input do
    const :subject, String
    const :body, String
  end

  output do
    const :category, String
    const :urgency, String
  end
end
```

### 支持的类型

| 类型 | JSON Schema | 说明 |
|------|-------------|------|
| `String` | `string` | 必填字符串 |
| `Integer` | `integer` | 整数 |
| `Float` | `number` | 小数 |
| `T::Boolean` | `boolean` | true/false |
| `T::Array[X]` | `array` | 类型化数组 |
| `T::Hash[K, V]` | `object` | 类型化键值映射 |
| `T.nilable(X)` | nullable | 可选字段 |
| `Date` | `string` (ISO 8601) | 自动转换 |
| `DateTime` | `string` (ISO 8601) | 保留时区 |
| `Time` | `string` (ISO 8601) | 转换为 UTC |

### 日期和时间类型

Date、DateTime 和 Time 字段会序列化为 ISO 8601 字符串，并在输出时自动转换回 Ruby 对象。

```ruby
class EventScheduler < DSPy::Signature
  description "Schedule events based on requirements"

  input do
    const :start_date, Date                  # ISO 8601: YYYY-MM-DD
    const :preferred_time, DateTime          # ISO 8601 with timezone
    const :deadline, Time                    # Converted to UTC
    const :end_date, T.nilable(Date)         # Optional date
  end

  output do
    const :scheduled_date, Date              # String from LLM, auto-converted to Date
    const :event_datetime, DateTime          # Preserves timezone info
    const :created_at, Time                  # Converted to UTC
  end
end

predictor = DSPy::Predict.new(EventScheduler)
result = predictor.call(
  start_date: "2024-01-15",
  preferred_time: "2024-01-15T10:30:45Z",
  deadline: Time.now,
  end_date: nil
)

result.scheduled_date.class  # => Date
result.event_datetime.class  # => DateTime
```

时区约定遵循 ActiveRecord：Time 对象转换为 UTC，DateTime 对象保留时区，Date 对象不受时区影响。

### 使用 T::Enum 的枚举

使用 `T::Enum` 类定义受限的输出值。不要使用内联 `T.enum([...])` 语法。

```ruby
class SentimentAnalysis < DSPy::Signature
  description "Analyze sentiment of text"

  class Sentiment < T::Enum
    enums do
      Positive = new('positive')
      Negative = new('negative')
      Neutral = new('neutral')
    end
  end

  input do
    const :text, String
  end

  output do
    const :sentiment, Sentiment
    const :confidence, Float
  end
end

predictor = DSPy::Predict.new(SentimentAnalysis)
result = predictor.call(text: "This product is amazing!")

result.sentiment              # => #<Sentiment::Positive>
result.sentiment.serialize    # => "positive"
result.confidence             # => 0.92
```

枚举匹配不区分大小写。大语言模型返回 `"POSITIVE"` 会匹配 `new('positive')`。

### 默认值

输入和输出都支持默认值。输入默认值减少调用方样板代码。输出默认值在大语言模型省略可选字段时提供回退。

```ruby
class SmartSearch < DSPy::Signature
  description "Search with intelligent defaults"

  input do
    const :query, String
    const :max_results, Integer, default: 10
    const :language, String, default: "English"
  end

  output do
    const :results, T::Array[String]
    const :total_found, Integer
    const :cached, T::Boolean, default: false
  end
end

search = DSPy::Predict.new(SmartSearch)
result = search.call(query: "Ruby programming")
# max_results defaults to 10, language defaults to "English"
# If LLM omits `cached`, it defaults to false
```

### 字段描述

为任何字段添加 `description:` 以引导大语言模型了解预期内容。这些描述会出现在发送给模型的生成 JSON schema 中。

```ruby
class ASTNode < T::Struct
  const :node_type, String, description: "The type of AST node (heading, paragraph, code_block)"
  const :text, String, default: "", description: "Text content of the node"
  const :level, Integer, default: 0, description: "Heading level 1-6, only for heading nodes"
  const :children, T::Array[ASTNode], default: []
end

ASTNode.field_descriptions[:node_type]  # => "The type of AST node ..."
ASTNode.field_descriptions[:children]   # => nil (no description set)
```

字段描述在 signature 的 `input` 和 `output` 块中同样有效：

```ruby
class ExtractEntities < DSPy::Signature
  description "Extract named entities from text"

  input do
    const :text, String, description: "Raw text to analyze"
    const :language, String, default: "en", description: "ISO 639-1 language code"
  end

  output do
    const :entities, T::Array[String], description: "List of extracted entity names"
    const :count, Integer, description: "Total number of unique entities found"
  end
end
```

### Schema 格式

DSPy.rb 支持三种用于向大语言模型传递类型结构的 schema 格式。

#### JSON Schema（默认）

详细但通用支持。通过 `YourSignature.output_json_schema` 访问。

#### BAML Schema

紧凑格式，可减少 schema token 80-85%。需要 `sorbet-baml` gem。

```ruby
DSPy.configure do |c|
  c.lm = DSPy::LM.new('openai/gpt-4o-mini',
    api_key: ENV['OPENAI_API_KEY'],
    schema_format: :baml
  )
end
```

BAML 仅在增强提示模式（`structured_outputs: false`）下生效。当 `structured_outputs: true` 时，提供者直接接收 JSON Schema。

#### TOON Schema + 数据格式

面向表格的文本格式，可缩减 schema 定义和提示词值。

```ruby
DSPy.configure do |c|
  c.lm = DSPy::LM.new('openai/gpt-4o-mini',
    api_key: ENV['OPENAI_API_KEY'],
    schema_format: :toon,
    data_format:   :toon
  )
end
```

`schema_format: :toon` 替换 system prompt 中的 schema 块。`data_format: :toon` 在 `toon` 围栏内渲染输入值和输出模板。仅在增强提示模式下生效。`sorbet-toon` gem 作为依赖自动包含。

### 递归类型

引用自身的 Struct 会在生成的 JSON schema 中产生 `$defs` 条目，使用 `$ref` 指针避免无限递归。

```ruby
class ASTNode < T::Struct
  const :node_type, String
  const :text, String, default: ""
  const :children, T::Array[ASTNode], default: []
end
```

schema 生成器会检测 `T::Array[ASTNode]` 中的自引用并输出：

```json
{
  "$defs": {
    "ASTNode": { "type": "object", "properties": { ... } }
  },
  "properties": {
    "children": {
      "type": "array",
      "items": { "$ref": "#/$defs/ASTNode" }
    }
  }
}
```

通过 `YourSignature.output_json_schema_with_defs` 访问带累积定义的 schema。

### 使用 T.any() 的联合类型

指定接受多种类型的字段：

```ruby
output do
  const :result, T.any(Float, String)
end
```

对于 struct 联合类型，DSPy.rb 会自动为每个 struct 的 JSON schema 添加 `_type` 判别字段。大语言模型会在响应中返回 `_type`，DSPy 将 hash 转换为正确的 struct 实例。

```ruby
class CreateTask < T::Struct
  const :title, String
  const :priority, String
end

class DeleteTask < T::Struct
  const :task_id, String
  const :reason, T.nilable(String)
end

class TaskRouter < DSPy::Signature
  description "Route user request to the appropriate task action"

  input do
    const :request, String
  end

  output do
    const :action, T.any(CreateTask, DeleteTask)
  end
end

result = DSPy::Predict.new(TaskRouter).call(request: "Create a task for Q4 review")
result.action.class  # => CreateTask
result.action.title  # => "Q4 Review"
```

可对结果进行模式匹配：

```ruby
case result.action
when CreateTask then puts "Creating: #{result.action.title}"
when DeleteTask then puts "Deleting: #{result.action.task_id}"
end
```

联合类型也支持在数组中用于异构集合：

```ruby
output do
  const :events, T::Array[T.any(LoginEvent, PurchaseEvent)]
end
```

为获得可靠的大语言模型理解，请将联合类型限制在 2-4 种类型。使用清晰的 struct 名称，因为它们会成为 `_type` 判别值。

---

## Modules

Modules 是可组合的基本单元，用于包装 predictors。定义 `forward` 方法；使用 `.call()` 调用 module。

### 基本结构

```ruby
class SentimentAnalyzer < DSPy::Module
  def initialize
    super
    @predictor = DSPy::Predict.new(SentimentSignature)
  end

  def forward(text:)
    @predictor.call(text: text)
  end
end

analyzer = SentimentAnalyzer.new
result = analyzer.call(text: "I love this product!")

result.sentiment    # => "positive"
result.confidence   # => 0.9
```

**API 规则：**
- 使用 `.call()` 调用 modules 和 predictors，而不是 `.forward()`。
- 使用 `result.field` 访问结果字段，而不是 `result[:field]`。

### Module 组合

通过在 `forward` 中显式方法调用组合多个 modules：

```ruby
class DocumentProcessor < DSPy::Module
  def initialize
    super
    @classifier = DocumentClassifier.new
    @summarizer = DocumentSummarizer.new
  end

  def forward(document:)
    classification = @classifier.call(content: document)
    summary = @summarizer.call(content: document)

    {
      document_type: classification.document_type,
      summary: summary.summary
    }
  end
end
```

### 生命周期回调

Modules 支持在 `forward` 上设置 `before`、`after` 和 `around` 回调。将它们声明为引用私有方法的类级宏。

#### 执行顺序

1. `before` 回调（按注册顺序）
2. `around` 回调（在 `yield` 之前）
3. `forward` 方法
4. `around` 回调（在 `yield` 之后）
5. `after` 回调（按注册顺序）

```ruby
class InstrumentedModule < DSPy::Module
  before :setup_metrics
  after :log_metrics
  around :manage_context

  def initialize
    super
    @predictor = DSPy::Predict.new(MySignature)
    @metrics = {}
  end

  def forward(question:)
    @predictor.call(question: question)
  end

  private

  def setup_metrics
    @metrics[:start_time] = Time.now
  end

  def manage_context
    load_context
    result = yield
    save_context
    result
  end

  def log_metrics
    @metrics[:duration] = Time.now - @metrics[:start_time]
  end
end
```

同类型的多个回调按注册顺序执行。回调从父类继承；父类回调先运行。

#### Around 回调

Around 回调必须调用 `yield` 来执行被包装的方法并返回结果：

```ruby
def with_retry
  retries = 0
  begin
    yield
  rescue StandardError => e
    retries += 1
    retry if retries < 3
    raise e
  end
end
```

### 指令更新契约

Teleprompters（GEPA、MIPROv2）要求 modules 暴露不可变的更新钩子。包含 `DSPy::Mixins::InstructionUpdatable` 并实现 `with_instruction` 和 `with_examples`，每个都返回一个新实例：

```ruby
class SentimentPredictor < DSPy::Module
  include DSPy::Mixins::InstructionUpdatable

  def initialize
    super
    @predictor = DSPy::Predict.new(SentimentSignature)
  end

  def with_instruction(instruction)
    clone = self.class.new
    clone.instance_variable_set(:@predictor, @predictor.with_instruction(instruction))
    clone
  end

  def with_examples(examples)
    clone = self.class.new
    clone.instance_variable_set(:@predictor, @predictor.with_examples(examples))
    clone
  end
end
```

如果 module 省略这些钩子，teleprompters 会抛出 `DSPy::InstructionUpdateError`，而不是静默修改状态。

---

## Predictors

Predictors 是执行引擎，接收一个 signature 并从大语言模型生成结构化结果。DSPy.rb 提供四种 predictor 类型。

### Predict

直接调用大语言模型，支持类型化输入/输出。速度最快，token 使用量最低。

```ruby
classifier = DSPy::Predict.new(ClassifyText)
result = classifier.call(text: "Technical document about APIs")

result.sentiment    # => #<Sentiment::Positive>
result.topics       # => ["APIs", "technical"]
result.confidence   # => 0.92
```

### ChainOfThought

自动在输出中添加 `reasoning` 字段。模型在给出最终答案之前生成逐步推理。使用 ChainOfThought 时，不要在 signature 输出中定义 `:reasoning` 字段。

```ruby
class SolveMathProblem < DSPy::Signature
  description "Solve mathematical word problems step by step"

  input do
    const :problem, String
  end

  output do
    const :answer, String
    # :reasoning is added automatically by ChainOfThought
  end
end

solver = DSPy::ChainOfThought.new(SolveMathProblem)
result = solver.call(problem: "Sarah has 15 apples. She gives 7 away and buys 12 more.")

result.reasoning  # => "Step by step: 15 - 7 = 8, then 8 + 12 = 20"
result.answer     # => "20 apples"
```

在复杂分析、多步推理或可解释性重要时使用 ChainOfThought。

### ReAct

在迭代循环中使用工具的推理+行动智能体。通过继承 `DSPy::Tools::Base` 定义工具。使用 `DSPy::Tools::Toolset` 对相关工具进行分组。

```ruby
class WeatherTool < DSPy::Tools::Base
  extend T::Sig

  tool_name "weather"
  tool_description "Get weather information for a location"

  sig { params(location: String).returns(String) }
  def call(location:)
    { location: location, temperature: 72, condition: "sunny" }.to_json
  end
end

class TravelSignature < DSPy::Signature
  description "Help users plan travel"

  input do
    const :destination, String
  end

  output do
    const :recommendations, String
  end
end

agent = DSPy::ReAct.new(
  TravelSignature,
  tools: [WeatherTool.new],
  max_iterations: 5
)

result = agent.call(destination: "Tokyo, Japan")
result.recommendations  # => "Visit Senso-ji Temple early morning..."
result.history          # => Array of reasoning steps, actions, observations
result.iterations       # => 3
result.tools_used       # => ["weather"]
```

使用 toolsets 从单个类暴露多个工具方法：

```ruby
text_tools = DSPy::Tools::TextProcessingToolset.to_tools
agent = DSPy::ReAct.new(MySignature, tools: text_tools)
```

### CodeAct

思考-编码-观察智能体，可合成并执行 Ruby 代码。作为单独的 gem 提供。

```ruby
# Gemfile
gem 'dspy-code_act', '~> 0.29'
```

```ruby
programmer = DSPy::CodeAct.new(ProgrammingSignature, max_iterations: 10)
result = programmer.call(task: "Calculate the factorial of 20")
```

### Predictor 对比

| Predictor | 速度 | Token 使用 | 最适合 |
|-----------|-------|-------------|----------|
| Predict | 最快 | 低 | 分类、提取 |
| ChainOfThought | 中等 | 中高 | 复杂推理、分析 |
| ReAct | 较慢 | 高 | 使用工具的多步任务 |
| CodeAct | 最慢 | 非常高 | 动态编程、计算 |

### 并发预测

使用 `Async::Barrier` 同时处理多个独立的预测：

```ruby
require 'async'
require 'async/barrier'

analyzer = DSPy::Predict.new(ContentAnalyzer)
documents = ["Text one", "Text two", "Text three"]

Async do
  barrier = Async::Barrier.new

  tasks = documents.map do |doc|
    barrier.async { analyzer.call(content: doc) }
  end

  barrier.wait
  predictions = tasks.map(&:wait)

  predictions.each { |p| puts p.sentiment }
end
```

在 Gemfile 中添加 `gem 'async', '~> 2.29'`。在每个 `barrier.async` 块中处理错误，以防止一个失败取消其他任务：

```ruby
barrier.async do
  begin
    analyzer.call(content: doc)
  rescue StandardError => e
    nil
  end
end
```

### Few-Shot 示例和指令调优

```ruby
classifier = DSPy::Predict.new(SentimentAnalysis)

examples = [
  DSPy::FewShotExample.new(
    input: { text: "Love it!" },
    output: { sentiment: "positive", confidence: 0.95 }
  )
]

optimized = classifier.with_examples(examples)
tuned = classifier.with_instruction("Be precise and confident.")
```

---

## 类型系统

### 自动类型转换

DSPy.rb v0.9.0+ 自动将大语言模型的 JSON 响应转换为类型化的 Ruby 对象：

- **Enums**：字符串值变为 `T::Enum` 实例（不区分大小写）
- **Structs**：嵌套 hash 变为 `T::Struct` 对象
- **Arrays**：元素递归转换
- **Defaults**：缺失字段使用声明的默认值

### 联合类型的判别器

当字段使用 `T.any()` 与 struct 类型时，DSPy 会向每个 struct 的 schema 添加 `_type` 字段。反序列化时，`_type` 选择正确的 struct 类：

```json
{
  "action": {
    "_type": "CreateTask",
    "title": "Review Q4 Report"
  }
}
```

DSPy 将 `"CreateTask"` 与联合成员匹配并实例化正确的 struct。不需要手动判别字段。

### 递归类型

支持引用自身的 Structs。schema 生成器跟踪已访问的类型并在 `$defs` 下生成 `$ref` 指针：

```ruby
class TreeNode < T::Struct
  const :label, String
  const :children, T::Array[TreeNode], default: []
end
```

生成的 schema 对 children 数组项使用 `"$ref": "#/$defs/TreeNode"`，防止无限 schema 展开。

### 嵌套深度

- 1-2 层：在所有提供者上都可靠。
- 3-4 层：可用但会增加 schema 复杂度。
- 5+ 层：可能触发 OpenAI 深度验证警告并降低大语言模型准确性。展平过深的嵌套结构或拆分为多个 signatures。

### 提示

- 优先使用 `T::Array[X], default: []` 而非 `T.nilable(T::Array[X])` —— nilable 形式会导致 OpenAI 结构化输出的 schema 问题。
- 为联合类型使用清晰的 struct 名称，因为它们会成为 `_type` 判别值。
- 为获得可靠的模型理解，将联合类型限制在 2-4 个成员。
- 使用 `DSPy::OpenAI::LM::SchemaConverter.validate_compatibility(schema)` 检查 schema 兼容性。
