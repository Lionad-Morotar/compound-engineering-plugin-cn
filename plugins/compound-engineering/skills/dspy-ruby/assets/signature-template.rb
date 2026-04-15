# frozen_string_literal: true

# =============================================================================
# DSPy.rb Signature 模板 — v0.34.3 API
#
# Signature 定义你的应用与大语言模型之间的接口。
# 它们使用 Sorbet 类型指定输入、输出和任务描述。
#
# 关键模式：
#   - 使用 T::Enum 类控制输出（不要用内联 T.enum([...])）
#   - 在字段上使用 description: 关键字参数来引导大语言模型
#   - 为可选字段使用默认值
#   - 时间数据使用 Date/DateTime/Time（自动转换）
#   - 使用 result.field 访问结果（而非 result[:field]）
#   - 使用 predictor.call() 调用（而非 predictor.forward()）
# =============================================================================

# --- 基础 Signature ---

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
    const :score, Float, description: "Confidence score from 0.0 to 1.0"
  end
end

# 用法：
#   predictor = DSPy::Predict.new(SentimentAnalysis)
#   result = predictor.call(text: "This product is amazing!")
#   result.sentiment  # => Sentiment::Positive
#   result.score      # => 0.92

# --- 带 Date/Time 类型的 Signature ---

class EventScheduler < DSPy::Signature
  description "Schedule events based on requirements"

  input do
    const :event_name, String
    const :start_date, Date                     # ISO 8601: YYYY-MM-DD
    const :end_date, T.nilable(Date)            # 可选日期
    const :preferred_time, DateTime             # 带时区的 ISO 8601
    const :deadline, Time                       # 存储为 UTC
  end

  output do
    const :scheduled_date, Date                 # 大语言模型返回 ISO 字符串，自动转换
    const :event_datetime, DateTime             # 保留时区
    const :created_at, Time                     # 转换为 UTC
  end
end

# Date/Time 格式处理：
#   Date     → ISO 8601 (YYYY-MM-DD)
#   DateTime → 带时区的 ISO 8601 (YYYY-MM-DDTHH:MM:SS+00:00)
#   Time     → ISO 8601，自动转换为 UTC

# --- 带默认值的 Signature ---

class SmartSearch < DSPy::Signature
  description "Search with intelligent defaults"

  input do
    const :query, String
    const :max_results, Integer, default: 10
    const :language, String, default: "English"
    const :include_metadata, T::Boolean, default: false
  end

  output do
    const :results, T::Array[String]
    const :total_found, Integer
    const :search_time_ms, Float, default: 0.0       # 若大语言模型遗漏则回退
    const :cached, T::Boolean, default: false
  end
end

# 输入默认值减少样板代码：
#   search = DSPy::Predict.new(SmartSearch)
#   result = search.call(query: "Ruby programming")
#   # 自动应用 max_results=10, language="English", include_metadata=false

# --- 带嵌套 Struct 和字段描述的 Signature ---

class EntityExtraction < DSPy::Signature
  description "Extract named entities from text"

  class EntityType < T::Enum
    enums do
      Person = new('person')
      Organization = new('organization')
      Location = new('location')
      DateEntity = new('date')
    end
  end

  class Entity < T::Struct
    const :name, String, description: "The entity text as it appears in the source"
    const :type, EntityType
    const :confidence, Float, description: "Extraction confidence from 0.0 to 1.0"
    const :start_offset, Integer, default: 0
  end

  input do
    const :text, String
    const :entity_types, T::Array[EntityType], default: [],
          description: "Filter to these entity types; empty means all types"
  end

  output do
    const :entities, T::Array[Entity]
    const :total_found, Integer
  end
end

# --- 带联合类型的 Signature ---

class FlexibleClassification < DSPy::Signature
  description "Classify input with flexible result type"

  class Category < T::Enum
    enums do
      Technical = new('technical')
      Business = new('business')
      Personal = new('personal')
    end
  end

  input do
    const :text, String
  end

  output do
    const :category, Category
    const :result, T.any(Float, String),
          description: "Numeric score or text explanation depending on classification"
    const :confidence, Float
  end
end

# --- 带递归类型的 Signature ---

class DocumentParser < DSPy::Signature
  description "Parse document into tree structure"

  class NodeType < T::Enum
    enums do
      Heading = new('heading')
      Paragraph = new('paragraph')
      List = new('list')
      CodeBlock = new('code_block')
    end
  end

  class TreeNode < T::Struct
    const :node_type, NodeType, description: "The type of document element"
    const :text, String, default: "", description: "Text content of the node"
    const :level, Integer, default: 0
    const :children, T::Array[TreeNode], default: []  # 自引用 → JSON Schema 中的 $defs
  end

  input do
    const :html, String, description: "Raw HTML to parse"
  end

  output do
    const :root, TreeNode
    const :word_count, Integer
  end
end

# schema 生成器为递归类型创建 #/$defs/TreeNode 引用，
# 兼容 OpenAI 和 Gemini 的 structured outputs。
# 为 OpenAI 兼容性，使用 `default: []` 而非 `T.nilable(T::Array[...])`。

# --- Vision Signature ---

class ImageAnalysis < DSPy::Signature
  description "Analyze an image and answer questions about its content"

  input do
    const :image, DSPy::Image, description: "The image to analyze"
    const :question, String, description: "Question about the image content"
  end

  output do
    const :answer, String
    const :confidence, Float, description: "Confidence in the answer (0.0-1.0)"
  end
end

# Vision 用法：
#   predictor = DSPy::Predict.new(ImageAnalysis)
#   result = predictor.call(
#     image: DSPy::Image.from_file("path/to/image.jpg"),
#     question: "What objects are visible?"
#   )
#   result.answer  # => "The image shows..."

# --- 程序化访问 Schema ---
#
#   SentimentAnalysis.input_json_schema   # => { type: "object", properties: { ... } }
#   SentimentAnalysis.output_json_schema  # => { type: "object", properties: { ... } }
#
#   # 字段描述会传播到 JSON Schema
#   Entity.field_descriptions[:name]       # => "The entity text as it appears in the source"
#   Entity.field_descriptions[:confidence] # => "Extraction confidence from 0.0 to 1.0"
#
