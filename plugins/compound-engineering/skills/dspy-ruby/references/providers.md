# DSPy.rb 大语言模型提供者

## 适配器架构

DSPy.rb 将提供者 SDK 作为独立的适配器 gem 分发。仅安装项目需要的适配器。每个适配器 gem 依赖其提供者的官方 SDK，并在存在时自动加载 —— 无需显式 `require`。

```ruby
# Gemfile
gem 'dspy'              # 核心框架（不含提供者 SDK）
gem 'dspy-openai'       # OpenAI、OpenRouter、Ollama
gem 'dspy-anthropic'    # Claude
gem 'dspy-gemini'       # Gemini
gem 'dspy-ruby_llm'     # RubyLLM 统一适配器（12+ 提供者）
```

---

## 各提供者适配器

### dspy-openai

覆盖任何使用 OpenAI chat-completions 协议的端点：OpenAI 本身、OpenRouter 和 Ollama。

**SDK 依赖：** `openai ~> 0.17`

```ruby
# OpenAI
lm = DSPy::LM.new('openai/gpt-4o-mini', api_key: ENV['OPENAI_API_KEY'])

# OpenRouter -- 用单个 key 访问 200+ 模型
lm = DSPy::LM.new('openrouter/x-ai/grok-4-fast:free',
  api_key: ENV['OPENROUTER_API_KEY']
)

# Ollama -- 本地模型，无需 API key
lm = DSPy::LM.new('ollama/llama3.2')

# 远程 Ollama 实例
lm = DSPy::LM.new('ollama/llama3.2',
  base_url: 'https://my-ollama.example.com/v1',
  api_key: 'optional-auth-token'
)
```

三个子适配器共享相同的请求处理、结构化输出支持和错误报告。切换提供者时无需更改高层 DSPy 代码。

对于缺少原生结构化输出支持的 OpenRouter 模型，显式禁用它：

```ruby
lm = DSPy::LM.new('openrouter/deepseek/deepseek-chat-v3.1:free',
  api_key: ENV['OPENROUTER_API_KEY'],
  structured_outputs: false
)
```

### dspy-anthropic

提供 Claude 适配器。安装它以使用任何 `anthropic/*` 模型 ID。

**SDK 依赖：** `anthropic ~> 1.12`

```ruby
lm = DSPy::LM.new('anthropic/claude-sonnet-4-20250514',
  api_key: ENV['ANTHROPIC_API_KEY']
)
```

结构化输出默认使用基于工具的 JSON 提取（`structured_outputs: true`）。设置为 `structured_outputs: false` 以改用增强提示词提取。

```ruby
# 基于工具的提取（默认，最可靠）
lm = DSPy::LM.new('anthropic/claude-sonnet-4-20250514',
  api_key: ENV['ANTHROPIC_API_KEY'],
  structured_outputs: true
)

# 增强提示词提取
lm = DSPy::LM.new('anthropic/claude-sonnet-4-20250514',
  api_key: ENV['ANTHROPIC_API_KEY'],
  structured_outputs: false
)
```

### dspy-gemini

提供 Gemini 适配器。安装它以使用任何 `gemini/*` 模型 ID。

**SDK 依赖：** `gemini-ai ~> 4.3`

```ruby
lm = DSPy::LM.new('gemini/gemini-2.5-flash',
  api_key: ENV['GEMINI_API_KEY']
)
```

**环境变量：** `GEMINI_API_KEY`（也接受 `GOOGLE_API_KEY`）。

---

## RubyLLM 统一适配器

`dspy-ruby_llm` gem 提供一个单一适配器，通过 [RubyLLM](https://rubyllm.com) 路由到 12+ 提供者。当项目需要与多个提供者通信，或需要访问 Bedrock、VertexAI、DeepSeek 或 Mistral 而无需专用适配器 gem 时使用它。

**SDK 依赖：** `ruby_llm ~> 1.3`

### 模型 ID 格式

每个模型 ID 都要加上 `ruby_llm/` 前缀：

```ruby
lm = DSPy::LM.new('ruby_llm/gpt-4o-mini')
lm = DSPy::LM.new('ruby_llm/claude-sonnet-4-20250514')
lm = DSPy::LM.new('ruby_llm/gemini-2.5-flash')
```

适配器会自动从 RubyLLM 的模型注册表中检测提供者。对于注册表中没有的模型，显式传入 `provider:`：

```ruby
lm = DSPy::LM.new('ruby_llm/llama3.2', provider: 'ollama')
lm = DSPy::LM.new('ruby_llm/anthropic/claude-3-opus',
  api_key: ENV['OPENROUTER_API_KEY'],
  provider: 'openrouter'
)
```

### 使用已有的 RubyLLM 配置

当 RubyLLM 已全局配置时，省略 `api_key:` 参数。DSPy 会自动复用全局配置：

```ruby
RubyLLM.configure do |config|
  config.openai_api_key = ENV['OPENAI_API_KEY']
  config.anthropic_api_key = ENV['ANTHROPIC_API_KEY']
end

# 无需 api_key -- 自动采用全局配置
DSPy.configure do |c|
  c.lm = DSPy::LM.new('ruby_llm/gpt-4o-mini')
end
```

当传入 `api_key:`（或任何 `base_url:`、`timeout:`、`max_retries:`）时，DSPy 会创建一个**作用域上下文**，而不是复用全局配置。

### 云端托管提供者（Bedrock、VertexAI）

先全局配置 RubyLLM，然后引用模型：

```ruby
# AWS Bedrock
RubyLLM.configure do |c|
  c.bedrock_api_key = ENV['AWS_ACCESS_KEY_ID']
  c.bedrock_secret_key = ENV['AWS_SECRET_ACCESS_KEY']
  c.bedrock_region = 'us-east-1'
end
lm = DSPy::LM.new('ruby_llm/anthropic.claude-3-5-sonnet', provider: 'bedrock')

# Google VertexAI
RubyLLM.configure do |c|
  c.vertexai_project_id = 'your-project-id'
  c.vertexai_location = 'us-central1'
end
lm = DSPy::LM.new('ruby_llm/gemini-pro', provider: 'vertexai')
```

### 支持的提供者表格

| 提供者      | 示例模型 ID                                 | 说明                           |
|-------------|--------------------------------------------|--------------------------------|
| OpenAI      | `ruby_llm/gpt-4o-mini`                    | 从注册表自动检测               |
| Anthropic   | `ruby_llm/claude-sonnet-4-20250514`       | 从注册表自动检测               |
| Gemini      | `ruby_llm/gemini-2.5-flash`               | 从注册表自动检测               |
| DeepSeek    | `ruby_llm/deepseek-chat`                  | 从注册表自动检测               |
| Mistral     | `ruby_llm/mistral-large`                  | 从注册表自动检测               |
| Ollama      | `ruby_llm/llama3.2`                       | 使用 `provider: 'ollama'`      |
| AWS Bedrock | `ruby_llm/anthropic.claude-3-5-sonnet`    | 全局配置 RubyLLM               |
| VertexAI    | `ruby_llm/gemini-pro`                     | 全局配置 RubyLLM               |
| OpenRouter  | `ruby_llm/anthropic/claude-3-opus`        | 使用 `provider: 'openrouter'`  |
| Perplexity  | `ruby_llm/llama-3.1-sonar-large`          | 使用 `provider: 'perplexity'`  |
| GPUStack    | `ruby_llm/model-name`                     | 使用 `provider: 'gpustack'`    |

---

## Rails Initializer 模式

在 `after_initialize` 块中配置 DSPy，以便 Rails credentials 和环境完全加载：

```ruby
# config/initializers/dspy.rb
Rails.application.config.after_initialize do
  return if Rails.env.test? # 在测试中跳过 -- 改用 VCR cassettes

  DSPy.configure do |config|
    config.lm = DSPy::LM.new(
      'openai/gpt-4o-mini',
      api_key: Rails.application.credentials.openai_api_key,
      structured_outputs: true
    )

    config.logger = if Rails.env.production?
      Dry.Logger(:dspy, formatter: :json) do |logger|
        logger.add_backend(stream: Rails.root.join("log/dspy.log"))
      end
    else
      Dry.Logger(:dspy) do |logger|
        logger.add_backend(level: :debug, stream: $stdout)
      end
    end
  end
end
```

要点：

- 用 `after_initialize` 包裹，以便 `Rails.application.credentials` 可用。
- 在测试环境中提前返回。依赖 VCR cassettes 获得确定性的大语言模型响应。
- 设置 `structured_outputs: true`（默认值）以使用提供者原生的 JSON 提取。
- 在生产环境中使用 `Dry.Logger` 配合 `:json` 格式化器，以便进行结构化日志解析。

---

## Fiber-Local LM 上下文

`DSPy.with_lm` 设置一个临时的大语言模型覆盖，作用域限定在当前 Fiber。块内的每个 predictor 调用都使用这个覆盖；块外恢复之前的 LM。

```ruby
fast = DSPy::LM.new('openai/gpt-4o-mini', api_key: ENV['OPENAI_API_KEY'])
powerful = DSPy::LM.new('anthropic/claude-sonnet-4-20250514', api_key: ENV['ANTHROPIC_API_KEY'])

classifier = Classifier.new

# 使用全局 LM
result = classifier.call(text: "Hello")

# 临时切换到快速模型
DSPy.with_lm(fast) do
  result = classifier.call(text: "Hello")   # 使用 gpt-4o-mini
end

# 临时切换到强力模型
DSPy.with_lm(powerful) do
  result = classifier.call(text: "Hello")   # 使用 claude-sonnet-4
end
```

### LM 解析层级

DSPy 按以下顺序解析当前活跃的大语言模型：

1. **实例级 LM** -- 通过 `configure` 直接设置在模块实例上
2. **Fiber-local LM** -- 通过 `DSPy.with_lm` 设置
3. **全局 LM** -- 通过 `DSPy.configure` 设置

实例级配置始终优先，即使在 `DSPy.with_lm` 块内也是如此：

```ruby
classifier = Classifier.new
classifier.configure { |c| c.lm = DSPy::LM.new('anthropic/claude-sonnet-4-20250514', api_key: ENV['ANTHROPIC_API_KEY']) }

fast = DSPy::LM.new('openai/gpt-4o-mini', api_key: ENV['OPENAI_API_KEY'])

DSPy.with_lm(fast) do
  classifier.call(text: "Test")  # 仍然使用 claude-sonnet-4（实例级优先）
end
```

### configure_predictor 用于细粒度智能体控制

复杂智能体（`ReAct`、`CodeAct`、`DeepResearch`、`DeepSearch`）包含内部 predictor。使用 `configure` 进行全局覆盖，使用 `configure_predictor` 定位特定的子 predictor：

```ruby
agent = DSPy::ReAct.new(MySignature, tools: tools)

# 为智能体及其所有子节点设置默认 LM
agent.configure { |c| c.lm = DSPy::LM.new('openai/gpt-4o-mini', api_key: ENV['OPENAI_API_KEY']) }

# 仅将推理 predictor 覆盖为更强的模型
agent.configure_predictor('thought_generator') do |c|
  c.lm = DSPy::LM.new('anthropic/claude-sonnet-4-20250514', api_key: ENV['ANTHROPIC_API_KEY'])
end

result = agent.call(question: "Summarize the report")
```

两种方法都支持链式调用：

```ruby
agent
  .configure { |c| c.lm = cheap_model }
  .configure_predictor('thought_generator') { |c| c.lm = expensive_model }
```

#### 按智能体类型划分的可用 Predictors

| 智能体                | 内部 Predictors                                              |
|----------------------|------------------------------------------------------------------|
| `DSPy::ReAct`        | `thought_generator`, `observation_processor`                    |
| `DSPy::CodeAct`      | `code_generator`, `observation_processor`                       |
| `DSPy::DeepResearch`  | `planner`, `synthesizer`, `qa_reviewer`, `reporter`            |
| `DSPy::DeepSearch`    | `seed_predictor`, `search_predictor`, `reader_predictor`, `reason_predictor` |

#### 传播规则

- 配置会递归传播到子节点和孙节点。
- 已经配置过 LM 的子节点不会被后续的父级 `configure` 调用覆盖。
- 先配置父级，再覆盖特定子节点。

---

## 功能标志模型选择

使用由环境变量支持的 `FeatureFlags` 模块来集中管理模型选择。每个工具或智能体从标志中读取其模型，回退到全局默认值。

```ruby
module FeatureFlags
  module_function

  def default_model
    ENV.fetch('DSPY_DEFAULT_MODEL', 'openai/gpt-4o-mini')
  end

  def default_api_key
    ENV.fetch('DSPY_DEFAULT_API_KEY') { ENV.fetch('OPENAI_API_KEY', nil) }
  end

  def model_for(tool_name)
    env_key = "DSPY_MODEL_#{tool_name.upcase}"
    ENV.fetch(env_key, default_model)
  end

  def api_key_for(tool_name)
    env_key = "DSPY_API_KEY_#{tool_name.upcase}"
    ENV.fetch(env_key, default_api_key)
  end
end
```

### 按工具覆盖模型

无需触碰应用代码即可覆盖单个工具的模型：

```bash
# .env
DSPY_DEFAULT_MODEL=openai/gpt-4o-mini
DSPY_DEFAULT_API_KEY=sk-...

# 覆盖分类器使用 Claude
DSPY_MODEL_CLASSIFIER=anthropic/claude-sonnet-4-20250514
DSPY_API_KEY_CLASSIFIER=sk-ant-...

# 覆盖摘要器使用 Gemini
DSPY_MODEL_SUMMARIZER=gemini/gemini-2.5-flash
DSPY_API_KEY_SUMMARIZER=...
```

在初始化时将每个智能体连接到其标志：

```ruby
class ClassifierAgent < DSPy::Module
  def initialize
    super
    model = FeatureFlags.model_for('classifier')
    api_key = FeatureFlags.api_key_for('classifier')

    @predictor = DSPy::Predict.new(ClassifySignature)
    configure { |c| c.lm = DSPy::LM.new(model, api_key: api_key) }
  end

  def forward(text:)
    @predictor.call(text: text)
  end
end
```

这种模式使模型路由保持声明式，并避免在代码库中散落 `DSPy::LM.new` 调用。

---

## 兼容性矩阵

跨直接适配器 gem 的功能支持。列出的所有功能均假设 `structured_outputs: true`（默认值）。

| 功能              | OpenAI | Anthropic | Gemini | Ollama   | OpenRouter | RubyLLM     |
|----------------------|--------|-----------|--------|----------|------------|-------------|
| 结构化输出    | 原生 JSON 模式 | 基于工具的提取 | 原生 JSON schema | OpenAI 兼容 JSON | 因模型而异 | 通过 `with_schema` |
| 视觉（图像）      | 文件 + URL | 文件 + Base64 | 文件 + Base64 | 有限  | 因模型而异     | 委托给底层提供者 |
| 图像 URL           | 支持    | 不支持        | 不支持     | 不支持       | 因模型而异     | 取决于提供者 |
| 工具调用         | 支持    | 支持       | 支持    | 因模型而异   | 因模型而异     | 支持         |
| 流式传输            | 支持    | 支持       | 支持    | 支持      | 支持        | 支持         |

**说明：**

- **结构化输出**在每个适配器上默认启用。设置为 `structured_outputs: false` 以回退到增强提示词提取。
- **视觉 / 图像 URL：** 只有 OpenAI 支持直接传入 URL。对于 Anthropic 和 Gemini，从文件或 Base64 加载图像：
  ```ruby
  DSPy::Image.from_url("https://example.com/img.jpg")    # 仅 OpenAI
  DSPy::Image.from_file("path/to/image.jpg")             # 所有提供者
  DSPy::Image.from_base64(data, mime_type: "image/jpeg")  # 所有提供者
  ```
- **RubyLLM** 委托给底层提供者，因此功能支持与表格中的提供者列一致。

### 选择适配器策略

| 场景                                  | 推荐适配器            |
|-------------------------------------------|--------------------------------|
| 单一提供者（OpenAI、Claude 或 Gemini） | 专用 gem（`dspy-openai`、`dspy-anthropic`、`dspy-gemini`） |
| 多提供者按智能体路由模型 | `dspy-ruby_llm`               |
| AWS Bedrock 或 Google VertexAI             | `dspy-ruby_llm`               |
| 使用 Ollama 进行本地开发              | `dspy-openai`（Ollama 子适配器）或 `dspy-ruby_llm` |
| 使用 OpenRouter 优化成本           | `dspy-openai`（OpenRouter 子适配器） |

### 当前推荐模型

| 提供者  | 模型 ID                              | 用途              |
|-----------|---------------------------------------|-----------------------|
| OpenAI    | `openai/gpt-4o-mini`                 | 快速、高性价比  |
| Anthropic | `anthropic/claude-sonnet-4-20250514` | 均衡推理    |
| Gemini    | `gemini/gemini-2.5-flash`            | 快速、高性价比  |
| Ollama    | `ollama/llama3.2`                    | 本地、零 API 成本  |
