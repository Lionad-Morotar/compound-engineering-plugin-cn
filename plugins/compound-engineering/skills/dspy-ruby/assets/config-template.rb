# frozen_string_literal: true

# =============================================================================
# DSPy.rb 配置模板 — v0.34.3 API
#
# 面向 DSPy.rb 与 RubyLLM 的 Rails 初始化模式，包含可观测性
# 和基于特性开关的模型选择。
#
# 关键模式：
#   - Rails 设置使用 after_initialize
#   - 多提供者路由使用 dspy-ruby_llm
#   - 使用 structured_outputs: true 以获得可靠的解析
#   - 使用 dspy-o11y + dspy-o11y-langfuse 实现可观测性
#   - 使用基于 ENV 的特性开关进行模型选择
# =============================================================================

# =============================================================================
# Gemfile 依赖
# =============================================================================
#
# # 核心
# gem 'dspy'
#
# # 提供者适配器（选择一种策略）：
#
# # 策略 A：通过 RubyLLM 的统一适配器（推荐）
# gem 'dspy-ruby_llm'
# gem 'ruby_llm'
#
# # 策略 B：按提供者的适配器（直接 SDK 访问）
# gem 'dspy-openai'     # OpenAI, OpenRouter, Ollama
# gem 'dspy-anthropic'  # Claude
# gem 'dspy-gemini'     # Gemini
#
# # 可观测性（可选）
# gem 'dspy-o11y'
# gem 'dspy-o11y-langfuse'
#
# # 优化（可选）
# gem 'dspy-miprov2'    # MIPROv2 优化器
# gem 'dspy-gepa'       # GEPA 优化器
#
# # Schema 格式（可选）
# gem 'sorbet-baml'     # BAML schema 格式（减少 84% token）

# =============================================================================
# Rails 初始化器 — config/initializers/dspy.rb
# =============================================================================

Rails.application.config.after_initialize do
  # 除非显式启用，否则在测试环境中跳过
  next if Rails.env.test? && ENV["DSPY_ENABLE_IN_TEST"].blank?

  # 配置 RubyLLM 提供者凭证
  RubyLLM.configure do |config|
    config.gemini_api_key = ENV["GEMINI_API_KEY"] if ENV["GEMINI_API_KEY"].present?
    config.anthropic_api_key = ENV["ANTHROPIC_API_KEY"] if ENV["ANTHROPIC_API_KEY"].present?
    config.openai_api_key = ENV["OPENAI_API_KEY"] if ENV["OPENAI_API_KEY"].present?
  end

  # 使用统一的 RubyLLM 适配器配置 DSPy
  model = ENV.fetch("DSPY_MODEL", "ruby_llm/gemini-2.5-flash")
  DSPy.configure do |config|
    config.lm = DSPy::LM.new(model, structured_outputs: true)
    config.logger = Rails.logger
  end

  # 启用 Langfuse 可观测性（可选）
  if ENV["LANGFUSE_PUBLIC_KEY"].present? && ENV["LANGFUSE_SECRET_KEY"].present?
    DSPy::Observability.configure!
  end
end

# =============================================================================
# 特性开关 — config/initializers/feature_flags.rb
# =============================================================================

# 为不同角色使用不同模型：
#   - 分类、路由、简单任务使用快速/廉价模型
#   - 合成、推理、复杂分析使用强力模型

module FeatureFlags
  SELECTOR_MODEL = ENV.fetch("DSPY_SELECTOR_MODEL", "ruby_llm/gemini-2.5-flash-lite")
  SYNTHESIZER_MODEL = ENV.fetch("DSPY_SYNTHESIZER_MODEL", "ruby_llm/gemini-2.5-flash")
  REASONING_MODEL = ENV.fetch("DSPY_REASONING_MODEL", "ruby_llm/claude-sonnet-4-20250514")
end

# 在 tools/modules 中的用法：
#
#   class ClassifyTool < DSPy::Tools::Base
#     def call(query:)
#       predictor = DSPy::Predict.new(ClassifySignature)
#       predictor.configure { |c| c.lm = DSPy::LM.new(FeatureFlags::SELECTOR_MODEL, structured_outputs: true) }
#       predictor.call(query: query)
#     end
#   end

# =============================================================================
# 环境变量 — .env
# =============================================================================
#
# # 提供者 API 密钥（按需设置）
# GEMINI_API_KEY=...
# ANTHROPIC_API_KEY=...
# OPENAI_API_KEY=...
#
# # DSPy 模型配置
# DSPY_MODEL=ruby_llm/gemini-2.5-flash
# DSPY_SELECTOR_MODEL=ruby_llm/gemini-2.5-flash-lite
# DSPY_SYNTHESIZER_MODEL=ruby_llm/gemini-2.5-flash
# DSPY_REASONING_MODEL=ruby_llm/claude-sonnet-4-20250514
#
# # Langfuse 可观测性（可选）
# LANGFUSE_PUBLIC_KEY=pk-...
# LANGFUSE_SECRET_KEY=sk-...
# DSPY_TELEMETRY_BATCH_SIZE=5
#
# # 测试环境
# DSPY_ENABLE_IN_TEST=1  # 设置为启用 DSPy 在测试环境中

# =============================================================================
# 按提供者配置（不使用 RubyLLM）
# =============================================================================

# OpenAI（dspy-openai gem）
# DSPy.configure do |c|
#   c.lm = DSPy::LM.new('openai/gpt-4o-mini', api_key: ENV['OPENAI_API_KEY'])
# end

# Anthropic（dspy-anthropic gem）
# DSPy.configure do |c|
#   c.lm = DSPy::LM.new('anthropic/claude-sonnet-4-20250514', api_key: ENV['ANTHROPIC_API_KEY'])
# end

# Gemini（dspy-gemini gem）
# DSPy.configure do |c|
#   c.lm = DSPy::LM.new('gemini/gemini-2.5-flash', api_key: ENV['GEMINI_API_KEY'])
# end

# Ollama（dspy-openai gem，本地模型）
# DSPy.configure do |c|
#   c.lm = DSPy::LM.new('ollama/llama3.2', base_url: 'http://localhost:11434')
# end

# OpenRouter（dspy-openai gem，200+ 模型）
# DSPy.configure do |c|
#   c.lm = DSPy::LM.new('openrouter/anthropic/claude-3.5-sonnet',
#     api_key: ENV['OPENROUTER_API_KEY'],
#     base_url: 'https://openrouter.ai/api/v1')
# end

# =============================================================================
# VCR 测试配置 — spec/support/dspy.rb
# =============================================================================

# VCR.configure do |config|
#   config.cassette_library_dir = "spec/vcr_cassettes"
#   config.hook_into :webmock
#   config.configure_rspec_metadata!
#   config.filter_sensitive_data('<GEMINI_API_KEY>') { ENV['GEMINI_API_KEY'] }
#   config.filter_sensitive_data('<OPENAI_API_KEY>') { ENV['OPENAI_API_KEY'] }
#   config.filter_sensitive_data('<ANTHROPIC_API_KEY>') { ENV['ANTHROPIC_API_KEY'] }
# end

# =============================================================================
# Schema 格式配置（可选）
# =============================================================================

# BAML schema 格式 — Enhanced Prompting 模式下减少 84% token
# DSPy.configure do |c|
#   c.lm = DSPy::LM.new('openai/gpt-4o-mini',
#     api_key: ENV['OPENAI_API_KEY'],
#     schema_format: :baml  # 需要 sorbet-baml gem
#   )
# end

# TOON schema + data 格式 — 面向表格的格式
# DSPy.configure do |c|
#   c.lm = DSPy::LM.new('openai/gpt-4o-mini',
#     api_key: ENV['OPENAI_API_KEY'],
#     schema_format: :toon,  # DSPy 如何描述 signature
#     data_format: :toon     # 提示词中的输入/输出如何渲染
#   )
# end
#
# 注意：BAML 和 TOON 仅在 structured_outputs: false 时生效。
# 当 structured_outputs: true 时，提供者直接接收 JSON Schema。
