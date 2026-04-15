# DSPy.rb Toolsets

## Tools::Base

`DSPy::Tools::Base` 是单用途工具的基类。每个子类通过 `call` 方法向大语言模型智能体暴露一个操作。

### 定义工具

使用类级 DSL 方法 `tool_name` 和 `tool_description` 设置工具身份。用 Sorbet `sig` 声明定义 `call` 实例方法，以便 DSPy.rb 能生成大语言模型调用该工具所需的 JSON schema。

```ruby
class WeatherLookup < DSPy::Tools::Base
  extend T::Sig

  tool_name "weather_lookup"
  tool_description "Look up current weather for a given city"

  sig { params(city: String, units: T.nilable(String)).returns(String) }
  def call(city:, units: nil)
    # Fetch weather data and return a string summary
    "72F and sunny in #{city}"
  end
end
```

要点：

- 继承自 `DSPy::Tools::Base`，而不是 `DSPy::Tool`。
- 使用 `tool_name`（类方法）设置大语言模型看到的名称。未设置时，类名会转为小写作为回退。
- 使用 `tool_description`（类方法）设置在工具 schema 中展示的人类可读描述。
- `call` 方法必须使用**关键字参数**。位置参数也受支持，但关键字参数能产生更好的 schema。
- 始终给 `call` 附加 Sorbet `sig`。没有签名时，生成的 schema 属性为空，大语言模型无法确定参数类型。

### Schema 生成

`call_schema_object` 内省 `call` 上的 Sorbet 签名，并返回表示 JSON Schema `parameters` 对象的哈希：

```ruby
WeatherLookup.call_schema_object
# => {
#   type: "object",
#   properties: {
#     city:  { type: "string", description: "Parameter city" },
#     units: { type: "string", description: "Parameter units (optional)" }
#   },
#   required: ["city"]
# }
```

`call_schema` 将其包装为完整的大语言模型工具调用格式：

```ruby
WeatherLookup.call_schema
# => {
#   type: "function",
#   function: {
#     name: "call",
#     description: "Call the WeatherLookup tool",
#     parameters: { ... }
#   }
# }
```

### 与 ReAct 一起使用工具

将工具实例以数组形式传给 `DSPy::ReAct`：

```ruby
agent = DSPy::ReAct.new(
  MySignature,
  tools: [WeatherLookup.new, AnotherTool.new]
)

result = agent.call(question: "What is the weather in Berlin?")
puts result.answer
```

使用点符号访问输出字段（`result.answer`），而不是哈希访问（`result[:answer]`）。

---

## Tools::Toolset

`DSPy::Tools::Toolset` 将多个相关方法分组到一个类中。从大语言模型的视角看，每个暴露的方法都成为一个独立的工具。

### 定义 Toolset

```ruby
class DatabaseToolset < DSPy::Tools::Toolset
  extend T::Sig

  toolset_name "db"

  tool :query,  description: "Run a read-only SQL query"
  tool :insert, description: "Insert a record into a table"
  tool :delete, description: "Delete a record by ID"

  sig { params(sql: String).returns(String) }
  def query(sql:)
    # Execute read query
  end

  sig { params(table: String, data: T::Hash[String, String]).returns(String) }
  def insert(table:, data:)
    # Insert record
  end

  sig { params(table: String, id: Integer).returns(String) }
  def delete(table:, id:)
    # Delete record
  end
end
```

### DSL 方法

**`toolset_name(name)`** -- 设置所有生成工具名称的前缀。如果省略，类名去掉 `Toolset` 后缀后转为小写（例如，`DatabaseToolset` 变为 `database`）。

```ruby
toolset_name "db"
# tool :query 生成名为 "db_query" 的工具
```

**`tool(method_name, tool_name:, description:)`** -- 将方法暴露为工具。

- `method_name` (Symbol, 必需) -- 要暴露的实例方法。
- `tool_name:` (String, 可选) -- 覆盖默认的 `<toolset_name>_<method_name>` 命名。
- `description:` (String, 可选) -- 展示给大语言模型的描述。默认为方法名的人性化版本。

```ruby
tool :word_count, tool_name: "text_wc", description: "Count lines, words, and characters"
# 生成名为 "text_wc" 的工具，而不是 "text_word_count"
```

### 转换为工具数组

在类（而非实例）上调用 `to_tools` 以获取与 `DSPy::Tools::Base` 兼容的 `ToolProxy` 对象数组：

```ruby
agent = DSPy::ReAct.new(
  AnalyzeText,
  tools: DatabaseToolset.to_tools
)
```

每个 `ToolProxy` 包装一个方法，将 `call` 委托给底层的 toolset 实例，并从方法的 Sorbet 签名生成自己的 JSON schema。

### 共享状态

单次 `to_tools` 调用生成的所有工具代理共享同一个 toolset 实例。将共享状态（连接、缓存、配置）存储在 toolset 的 `initialize` 中：

```ruby
class ApiToolset < DSPy::Tools::Toolset
  extend T::Sig

  toolset_name "api"

  tool :get,  description: "Make a GET request"
  tool :post, description: "Make a POST request"

  sig { params(base_url: String).void }
  def initialize(base_url:)
    @base_url = base_url
    @client = HTTP.persistent(base_url)
  end

  sig { params(path: String).returns(String) }
  def get(path:)
    @client.get("#{@base_url}#{path}").body.to_s
  end

  sig { params(path: String, body: String).returns(String) }
  def post(path:, body:)
    @client.post("#{@base_url}#{path}", body: body).body.to_s
  end
end
```

---

## 类型安全

工具方法上的 Sorbet 签名同时驱动 JSON schema 生成和大语言模型响应的自动类型强制转换。

### 基本类型

```ruby
sig { params(
  text: String,
  count: Integer,
  score: Float,
  enabled: T::Boolean,
  threshold: Numeric
).returns(String) }
def analyze(text:, count:, score:, enabled:, threshold:)
  # ...
end
```

| Sorbet 类型      | JSON Schema                                        |
|------------------|----------------------------------------------------|
| `String`         | `{"type": "string"}`                               |
| `Integer`        | `{"type": "integer"}`                              |
| `Float`          | `{"type": "number"}`                               |
| `Numeric`        | `{"type": "number"}`                               |
| `T::Boolean`     | `{"type": "boolean"}`                              |
| `T::Enum`        | `{"type": "string", "enum": [...]}`                |
| `T::Struct`      | `{"type": "object", "properties": {...}}`          |
| `T::Array[Type]` | `{"type": "array", "items": {...}}`                |
| `T::Hash[K, V]`  | `{"type": "object", "additionalProperties": {...}}`|
| `T.nilable(Type)`| `{"type": [original, "null"]}`                     |
| `T.any(T1, T2)`  | `{"oneOf": [{...}, {...}]}`                        |
| `T.class_of(X)`  | `{"type": "string"}`                               |

### T::Enum 参数

定义一个 `T::Enum` 并在工具签名中引用它。DSPy.rb 会生成 JSON Schema `enum` 约束，并自动将大语言模型的字符串响应反序列化为正确的枚举实例。

```ruby
class Priority < T::Enum
  enums do
    Low = new('low')
    Medium = new('medium')
    High = new('high')
    Critical = new('critical')
  end
end

class Status < T::Enum
  enums do
    Pending = new('pending')
    InProgress = new('in-progress')
    Completed = new('completed')
  end
end

sig { params(priority: Priority, status: Status).returns(String) }
def update_task(priority:, status:)
  "Updated to #{priority.serialize} / #{status.serialize}"
end
```

生成的 schema 将参数限制为有效值：

```json
{
  "priority": {
    "type": "string",
    "enum": ["low", "medium", "high", "critical"]
  }
}
```

**不区分大小写匹配**：当大语言模型返回 `"HIGH"` 或 `"High"` 而不是 `"high"` 时，DSPy.rb 先尝试精确的 `try_deserialize`，然后回退到不区分大小写的查找。这可以防止因大语言模型大小写变化导致的失败。

### T::Struct 参数

对复杂的嵌套对象使用 `T::Struct`。DSPy.rb 会生成嵌套的 JSON Schema 属性，并递归地将大语言模型的哈希响应强制转换为 struct 实例。

```ruby
class TaskMetadata < T::Struct
  prop :id, String
  prop :priority, Priority
  prop :tags, T::Array[String]
  prop :estimated_hours, T.nilable(Float), default: nil
end

class TaskRequest < T::Struct
  prop :title, String
  prop :description, String
  prop :status, Status
  prop :metadata, TaskMetadata
  prop :assignees, T::Array[String]
end

sig { params(task: TaskRequest).returns(String) }
def create_task(task:)
  "Created: #{task.title} (#{task.status.serialize})"
end
```

大语言模型会看到完整的嵌套对象 schema，DSPy.rb 会从 JSON 响应中重建 struct 树，包括嵌套 struct 内部的枚举字段。

### 可空参数

用 `T.nilable(...)` 标记可选参数，并在方法签名中提供默认值为 `nil`。这些参数会被排除在 JSON Schema `required` 数组之外。

```ruby
sig { params(
  query: String,
  max_results: T.nilable(Integer),
  filter: T.nilable(String)
).returns(String) }
def search(query:, max_results: nil, filter: nil)
  # query 是必需的；max_results 和 filter 是可选的
end
```

### 集合

类型化数组和哈希会生成精确的项/值 schema：

```ruby
sig { params(
  tags: T::Array[String],
  priorities: T::Array[Priority],
  config: T::Hash[String, T.any(String, Integer, Float)]
).returns(String) }
def configure(tags:, priorities:, config:)
  # 数组元素和哈希值会被验证和强制转换
end
```

### 联合类型

`T.any(...)` 生成 `oneOf` JSON Schema。当联合成员之一是 `T::Struct` 时，DSPy.rb 使用 `_type` 判别字段在强制转换期间选择正确的 struct 类。

```ruby
sig { params(value: T.any(String, Integer, Float)).returns(String) }
def handle_flexible(value:)
  # 接受多种类型
end
```

---

## 内置 Toolsets

### TextProcessingToolset

`DSPy::Tools::TextProcessingToolset` 提供 Unix 风格的文本分析和操作操作。Toolset 名称前缀：`text`。

| 工具名称                         | 方法            | 描述                                |
|-----------------------------------|-------------------|--------------------------------------------|
| `text_grep`                       | `grep`            | 搜索模式，支持可选的不区分大小写和仅计数模式 |
| `text_wc`                         | `word_count`      | 统计行数、字数和字符数         |
| `text_rg`                         | `ripgrep`         | 快速模式搜索，带上下文行     |
| `text_extract_lines`              | `extract_lines`   | 按行号提取一段行         |
| `text_filter_lines`               | `filter_lines`    | 保留或排除匹配正则表达式的行      |
| `text_unique_lines`               | `unique_lines`    | 去重行，可选保留顺序 |
| `text_sort_lines`                 | `sort_lines`      | 按字母或数字排序行   |
| `text_summarize_text`             | `summarize_text`  | 生成统计摘要（计数、平均值、高频词） |

用法：

```ruby
agent = DSPy::ReAct.new(
  AnalyzeText,
  tools: DSPy::Tools::TextProcessingToolset.to_tools
)

result = agent.call(text: log_contents, question: "How many error lines are there?")
puts result.answer
```

### GitHubCLIToolset

`DSPy::Tools::GitHubCLIToolset` 包装 `gh` CLI 用于面向读取的 GitHub 操作。Toolset 名称前缀：`github`。

| 工具名称              | 方法            | 描述                                       |
|------------------------|-------------------|---------------------------------------------------|
| `github_list_issues`   | `list_issues`     | 按状态、标签、受理人筛选列出问题   |
| `github_list_prs`      | `list_prs`        | 按状态、作者、基础分支筛选列出拉取请求|
| `github_get_issue`     | `get_issue`       | 获取单个问题的详细信息                |
| `github_get_pr`        | `get_pr`          | 获取单个拉取请求的详细信息         |
| `github_api_request`   | `api_request`     | 向 GitHub API 发起任意 GET 请求    |
| `github_traffic_views` | `traffic_views`   | 获取仓库流量浏览计数              |
| `github_traffic_clones`| `traffic_clones`  | 获取仓库流量克隆计数             |

该 toolset 对状态过滤器使用 `T::Enum` 参数（`IssueState`、`PRState`、`ReviewState`），展示了基于枚举的工具签名实践。

```ruby
agent = DSPy::ReAct.new(
  RepoAnalysis,
  tools: DSPy::Tools::GitHubCLIToolset.to_tools
)
```

---

## 测试

### 单元测试单个工具

通过实例化并直接调用 `call` 来测试 `DSPy::Tools::Base` 子类：

```ruby
RSpec.describe WeatherLookup do
  subject(:tool) { described_class.new }

  it "returns weather for a city" do
    result = tool.call(city: "Berlin")
    expect(result).to include("Berlin")
  end

  it "exposes the correct tool name" do
    expect(tool.name).to eq("weather_lookup")
  end

  it "generates a valid schema" do
    schema = described_class.call_schema_object
    expect(schema[:required]).to include("city")
    expect(schema[:properties]).to have_key(:city)
  end
end
```

### 单元测试 Toolsets

直接在实例上测试 toolset 方法。用 `to_tools` 验证工具生成：

```ruby
RSpec.describe DatabaseToolset do
  subject(:toolset) { described_class.new }

  it "executes a query" do
    result = toolset.query(sql: "SELECT 1")
    expect(result).to be_a(String)
  end

  it "generates tools with correct names" do
    tools = described_class.to_tools
    names = tools.map(&:name)
    expect(names).to contain_exactly("db_query", "db_insert", "db_delete")
  end

  it "generates tool descriptions" do
    tools = described_class.to_tools
    query_tool = tools.find { |t| t.name == "db_query" }
    expect(query_tool.description).to eq("Run a read-only SQL query")
  end
end
```

### 在工具中 Mock Predictions

当工具内部调用 DSPy predictor 时，stub predictor 以将工具逻辑与大语言模型调用隔离：

```ruby
class SmartSearchTool < DSPy::Tools::Base
  extend T::Sig

  tool_name "smart_search"
  tool_description "Search with query expansion"

  sig { void }
  def initialize
    @expander = DSPy::Predict.new(QueryExpansionSignature)
  end

  sig { params(query: String).returns(String) }
  def call(query:)
    expanded = @expander.call(query: query)
    perform_search(expanded.expanded_query)
  end

  private

  def perform_search(query)
    # actual search logic
  end
end

RSpec.describe SmartSearchTool do
  subject(:tool) { described_class.new }

  before do
    expansion_result = double("result", expanded_query: "expanded test query")
    allow_any_instance_of(DSPy::Predict).to receive(:call).and_return(expansion_result)
  end

  it "expands the query before searching" do
    allow(tool).to receive(:perform_search).with("expanded test query").and_return("found 3 results")
    result = tool.call(query: "test")
    expect(result).to eq("found 3 results")
  end
end
```

### 测试枚举强制转换

验证大语言模型响应中的字符串值能否反序列化为正确的枚举实例：

```ruby
RSpec.describe "enum coercion" do
  it "handles case-insensitive enum values" do
    toolset = GitHubCLIToolset.new
    # 大语言模型可能返回 "OPEN" 而不是 "open"
    result = toolset.list_issues(state: IssueState::Open)
    expect(result).to be_a(String)
  end
end
```

---

## 约束

- 所有暴露的工具方法必须使用**关键字参数**。仅位置参数也能生成 schema，但关键字参数能产生更可靠的大语言模型交互。
- 每个暴露的方法都成为一个**独立的工具**。单个工具调用内不支持方法链式调用或多步序列。
- 跨工具代理的共享状态限定在单次 `to_tools` 调用内。单独的 `to_tools` 调用会创建独立的 toolset 实例。
- 没有 Sorbet `sig` 的方法会产生空的参数 schema。大语言模型将无法知道要传递什么参数。
