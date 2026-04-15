# frozen_string_literal: true

# =============================================================================
# DSPy.rb Module 模板 — v0.34.3 API
#
# Module 编排 predictors、tools 和业务逻辑。
#
# 关键模式：
#   - 调用时使用 .call()（而非 .forward()）
#   - 使用 result.field 访问结果（而非 result[:field]）
#   - 工具使用 DSPy::Tools::Base（而非 DSPy::Tool）
#   - 使用生命周期回调（before/around/after）处理横切关注点
#   - 使用 DSPy.with_lm 临时覆盖模型
#   - 使用 configure_predictor 实现细粒度的智能体控制
# =============================================================================

# --- 基础 Module ---

class BasicClassifier < DSPy::Module
  def initialize
    super
    @predictor = DSPy::Predict.new(ClassificationSignature)
  end

  def forward(text:)
    @predictor.call(text: text)
  end
end

# 用法：
#   classifier = BasicClassifier.new
#   result = classifier.call(text: "This is a test")
#   result.category   # => "technical"
#   result.confidence  # => 0.95

# --- 带思维链的 Module ---

class ReasoningClassifier < DSPy::Module
  def initialize
    super
    @predictor = DSPy::ChainOfThought.new(ClassificationSignature)
  end

  def forward(text:)
    result = @predictor.call(text: text)
    # ChainOfThought 自动添加 result.reasoning
    result
  end
end

# --- 带生命周期回调的 Module ---

class InstrumentedModule < DSPy::Module
  before :setup_metrics
  around :manage_context
  after :log_completion

  def initialize
    super
    @predictor = DSPy::Predict.new(AnalysisSignature)
    @start_time = nil
  end

  def forward(query:)
    @predictor.call(query: query)
  end

  private

  # 在 forward 之前运行
  def setup_metrics
    @start_time = Time.now
    Rails.logger.info "Starting prediction"
  end

  # 包裹 forward — 必须调用 yield
  def manage_context
    load_user_context
    result = yield
    save_updated_context(result)
    result
  end

  # 在 forward 完成后运行
  def log_completion
    duration = Time.now - @start_time
    Rails.logger.info "Prediction completed in #{duration}s"
  end

  def load_user_context = nil
  def save_updated_context(_result) = nil
end

# 执行顺序：before → around（yield 前）→ forward → around（yield 后）→ after
# 回调从父类继承，并按注册顺序执行。

# --- 带工具的 Module ---

class SearchTool < DSPy::Tools::Base
  tool_name "search"
  tool_description "Search for information by query"

  sig { params(query: String, max_results: Integer).returns(T::Array[T::Hash[Symbol, String]]) }
  def call(query:, max_results: 5)
    # 在此实现
    [{ title: "Result 1", url: "https://example.com" }]
  end
end

class FinishTool < DSPy::Tools::Base
  tool_name "finish"
  tool_description "Submit the final answer"

  sig { params(answer: String).returns(String) }
  def call(answer:)
    answer
  end
end

class ResearchAgent < DSPy::Module
  def initialize
    super
    tools = [SearchTool.new, FinishTool.new]
    @agent = DSPy::ReAct.new(
      ResearchSignature,
      tools: tools,
      max_iterations: 5
    )
  end

  def forward(question:)
    @agent.call(question: question)
  end
end

# --- 按任务选择模型的 Module ---

class SmartRouter < DSPy::Module
  def initialize
    super
    @classifier = DSPy::Predict.new(RouteSignature)
    @analyzer = DSPy::ChainOfThought.new(AnalysisSignature)
  end

  def forward(text:)
    # 分类使用快速模型
    DSPy.with_lm(fast_model) do
      route = @classifier.call(text: text)

      if route.requires_deep_analysis
        # 分析切换到强力模型
        DSPy.with_lm(powerful_model) do
          @analyzer.call(text: text)
        end
      else
        route
      end
    end
  end

  private

  def fast_model
    @fast_model ||= DSPy::LM.new(
      ENV.fetch("DSPY_SELECTOR_MODEL", "ruby_llm/gemini-2.5-flash-lite"),
      structured_outputs: true
    )
  end

  def powerful_model
    @powerful_model ||= DSPy::LM.new(
      ENV.fetch("DSPY_SYNTHESIZER_MODEL", "ruby_llm/gemini-2.5-flash"),
      structured_outputs: true
    )
  end
end

# --- 使用 configure_predictor 的 Module ---

class ConfiguredAgent < DSPy::Module
  def initialize
    super
    tools = [SearchTool.new, FinishTool.new]
    @agent = DSPy::ReAct.new(ResearchSignature, tools: tools)

    # 为所有内部 predictors 设置默认模型
    @agent.configure { |c| c.lm = DSPy::LM.new('ruby_llm/gemini-2.5-flash', structured_outputs: true) }

    # 用更强的模型覆盖特定 predictor
    @agent.configure_predictor('thought_generator') do |c|
      c.lm = DSPy::LM.new('ruby_llm/claude-sonnet-4-20250514', structured_outputs: true)
    end
  end

  def forward(question:)
    @agent.call(question: question)
  end
end

# 按智能体类型的可用内部 predictors：
#   DSPy::ReAct      → thought_generator, observation_processor
#   DSPy::CodeAct    → code_generator, observation_processor
#   DSPy::DeepSearch → seed_predictor, search_predictor, reader_predictor, reason_predictor

# --- 带事件订阅的 Module ---

class TokenTrackingModule < DSPy::Module
  subscribe 'lm.tokens', :track_tokens, scope: :descendants

  def initialize
    super
    @predictor = DSPy::Predict.new(AnalysisSignature)
    @total_tokens = 0
  end

  def forward(query:)
    @predictor.call(query: query)
  end

  def track_tokens(_event, attrs)
    @total_tokens += attrs.fetch(:total_tokens, 0)
  end

  def token_usage
    @total_tokens
  end
end

# Module 级别的订阅自动限定到 module 实例及其后代。
# 使用 scope: :self_only 将投递限制到 module 本身（忽略子级）。

# --- 包装预测的 Tool ---

class RerankTool < DSPy::Tools::Base
  tool_name "rerank"
  tool_description "Score and rank search results by relevance"

  MAX_ITEMS = 200
  MIN_ITEMS_FOR_LLM = 5

  sig { params(query: String, items: T::Array[T::Hash[Symbol, T.untyped]]).returns(T::Hash[Symbol, T.untyped]) }
  def call(query:, items: [])
    # 短路：小集合跳过 LLM
    return { scored_items: items, reranked: false } if items.size < MIN_ITEMS_FOR_LLM

    # 限制上限以防止 token 溢出
    capped_items = items.first(MAX_ITEMS)

    predictor = DSPy::Predict.new(RerankSignature)
    predictor.configure { |c| c.lm = DSPy::LM.new("ruby_llm/gemini-2.5-flash", structured_outputs: true) }

    result = predictor.call(query: query, items: capped_items)
    { scored_items: result.scored_items, reranked: true }
  rescue => e
    Rails.logger.warn "[RerankTool] LLM rerank failed: #{e.message}"
    { error: "Rerank failed: #{e.message}", scored_items: items, reranked: false }
  end
end

# 包装预测的 tools 关键模式：
#   - 在不需要时短路 LLM 调用（小数据、平凡情况）
#   - 限制输入大小以防止 token 溢出
#   - 通过 configure 实现按工具模型选择
#   - 优雅的错误处理并回退数据

# --- 多步 Pipeline ---

class AnalysisPipeline < DSPy::Module
  def initialize
    super
    @classifier = DSPy::Predict.new(ClassifySignature)
    @analyzer = DSPy::ChainOfThought.new(AnalyzeSignature)
    @summarizer = DSPy::Predict.new(SummarizeSignature)
  end

  def forward(text:)
    classification = @classifier.call(text: text)
    analysis = @analyzer.call(text: text, category: classification.category)
    @summarizer.call(analysis: analysis.reasoning, category: classification.category)
  end
end

# --- 使用 Span 的可观测性 ---

class TracedModule < DSPy::Module
  def initialize
    super
    @predictor = DSPy::Predict.new(AnalysisSignature)
  end

  def forward(query:)
    DSPy::Context.with_span(
      operation: "traced_module.analyze",
      "dspy.module" => self.class.name,
      "query.length" => query.length.to_s
    ) do
      @predictor.call(query: query)
    end
  end
end
