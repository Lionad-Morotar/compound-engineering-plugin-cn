# DSPy.rb 优化

## MIPROv2

MIPROv2（Multi-prompt Instruction Proposal with Retrieval Optimization）是 DSPy.rb 中主要的指令调优器。它为每个 predictor 提出新的指令和 few-shot 演示，在 mini-batches 上评估它们，并保留提升指标的候选。它作为单独的 gem 提供，以避免将高斯过程依赖树引入不需要它的应用。

### 安装

```ruby
# Gemfile
gem "dspy"
gem "dspy-miprov2"
```

Bundler 会自动 require `dspy/miprov2`。不需要额外的 `require` 语句。

### AutoMode 预设

使用 `DSPy::Teleprompt::MIPROv2::AutoMode` 获取预配置的优化器：

```ruby
light  = DSPy::Teleprompt::MIPROv2::AutoMode.light(metric: metric)   # 6 trials, greedy
medium = DSPy::Teleprompt::MIPROv2::AutoMode.medium(metric: metric)  # 12 trials, adaptive
heavy  = DSPy::Teleprompt::MIPROv2::AutoMode.heavy(metric: metric)   # 18 trials, Bayesian
```

| 预设   | 试验次数 | 策略   | 使用场景                                            |
|----------|--------|------------|-----------------------------------------------------|
| `light`  | 6      | `:greedy`  | 小数据集上的快速优化或原型设计阶段。 |
| `medium` | 12     | `:adaptive`| 大多数试点项目中平衡探索与运行时间。   |
| `heavy`  | 18     | `:bayesian`| 最高精度目标或多阶段程序。   |

### 使用 dry-configurable 手动配置

`DSPy::Teleprompt::MIPROv2` 包含 `Dry::Configurable`。可在类级别（所有实例的默认值）或实例级别（覆盖类默认值）进行配置。

**类级别默认值：**

```ruby
DSPy::Teleprompt::MIPROv2.configure do |config|
  config.optimization_strategy = :bayesian
  config.num_trials = 30
  config.bootstrap_sets = 10
end
```

**实例级别覆盖：**

```ruby
optimizer = DSPy::Teleprompt::MIPROv2.new(metric: metric)
optimizer.configure do |config|
  config.num_trials = 15
  config.num_instruction_candidates = 6
  config.bootstrap_sets = 5
  config.max_bootstrapped_examples = 4
  config.max_labeled_examples = 16
  config.optimization_strategy = :adaptive       # :greedy, :adaptive, :bayesian
  config.early_stopping_patience = 3
  config.init_temperature = 1.0
  config.final_temperature = 0.1
  config.minibatch_size = nil                     # nil = auto
  config.auto_seed = 42
end
```

`optimization_strategy` 设置接受符号（`:greedy`、`:adaptive`、`:bayesian`），并在内部强制转换为 `DSPy::Teleprompt::OptimizationStrategy` T::Enum 值。

旧的 `config:` 构造函数参数已被移除。传入 `config:` 会抛出 `ArgumentError`。

### 通过 configure 使用自动预设

除了 `AutoMode`，还可以通过 configure 块设置预设：

```ruby
optimizer = DSPy::Teleprompt::MIPROv2.new(metric: metric)
optimizer.configure do |config|
  config.auto_preset = DSPy::Teleprompt::AutoPreset.deserialize("medium")
end
```

### 编译和检查

```ruby
program = DSPy::Predict.new(MySignature)

result = optimizer.compile(
  program,
  trainset: train_examples,
  valset: val_examples
)

optimized_program = result.optimized_program
puts "Best score: #{result.best_score_value}"
```

`result` 对象暴露：
- `optimized_program` -- 可直接使用的 predictor，带有更新后的指令和 demos。
- `optimization_trace[:trial_logs]` -- 每次试验的指令、demos 和分数记录。
- `metadata[:optimizer]` -- `"MIPROv2"`，在持久化来自多个优化器的实验时很有用。

### 多阶段程序

MIPROv2 为每个 predictor 生成数据集摘要并提出每阶段的指令。对于包含 `thought_generator` 和 `observation_processor` predictors 的 ReAct 智能体，优化器在内部处理信用分配。指标只需评估最终输出。

### Bootstrap 采样

在 bootstrap 阶段，MIPROv2 会：
1. 从训练集生成数据集摘要。
2. 通过运行 baseline program 来 bootstrap few-shot 演示。
3. 基于摘要和 bootstrapped 示例提出候选指令。
4. 在从验证集抽取的 mini-batches 上评估每个候选。

使用 `bootstrap_sets`、`max_bootstrapped_examples` 和 `max_labeled_examples` 控制 bootstrap 阶段。

### 贝叶斯优化

当 `optimization_strategy` 为 `:bayesian`（或使用 `heavy` 预设）时，MIPROv2 会在过去试验分数上拟合一个高斯过程代理模型来选择下一个候选。这将随机搜索替换为有信息的探索，减少找到高分指令所需的试验次数。

---

## GEPA

GEPA（Genetic-Pareto Reflective Prompt Evolution）是一个反馈驱动的优化器。它在一个小批次上运行程序，收集分数和文本反馈，并要求一个 reflection 大语言模型重写指令。改进的候选被保留在 Pareto 前沿上。

### 安装

```ruby
# Gemfile
gem "dspy"
gem "dspy-gepa"
```

`dspy-gepa` gem 自动依赖 `gepa` 核心优化器 gem。

### 指标契约

GEPA 指标返回带有数值分数和反馈字符串的 `DSPy::Prediction`。不要返回纯布尔值。

```ruby
metric = lambda do |example, prediction|
  expected  = example.expected_values[:label]
  predicted = prediction.label

  score = predicted == expected ? 1.0 : 0.0
  feedback = if score == 1.0
    "Correct (#{expected}) for: \"#{example.input_values[:text][0..60]}\""
  else
    "Misclassified (expected #{expected}, got #{predicted}) for: \"#{example.input_values[:text][0..60]}\""
  end

  DSPy::Prediction.new(score: score, feedback: feedback)
end
```

保持分数在 `[0, 1]` 范围内。始终包含一个简短的反馈消息解释发生了什么 -- GEPA 会将这段文本交给 reflection 模型，使其能够对失败进行推理。

### Feedback maps

`feedback_map` 针对复合 module 内部的单个 predictor。每个条目接收 keyword 参数并返回一个 `DSPy::Prediction`：

```ruby
feedback_map = {
  'self' => lambda do |predictor_output:, predictor_inputs:, module_inputs:, module_outputs:, captured_trace:|
    expected  = module_inputs.expected_values[:label]
    predicted = predictor_output.label

    DSPy::Prediction.new(
      score: predicted == expected ? 1.0 : 0.0,
      feedback: "Classifier saw \"#{predictor_inputs[:text][0..80]}\" -> #{predicted} (expected #{expected})"
    )
  end
}
```

对于单 predictor 程序，使用 `'self'` 作为键。对于多 predictor 链，为每个组件添加条目，使 reflection 大语言模型在每一步都能看到局部上下文。如果顶层指标已经覆盖了基础，可以完全省略 `feedback_map`。

### 配置 teleprompter

```ruby
teleprompter = DSPy::Teleprompt::GEPA.new(
  metric: metric,
  reflection_lm: DSPy::ReflectionLM.new('openai/gpt-4o-mini', api_key: ENV['OPENAI_API_KEY']),
  feedback_map: feedback_map,
  config: {
    max_metric_calls: 600,
    minibatch_size: 6,
    skip_perfect_score: false
  }
)
```

关键配置旋钮：

| 旋钮                 | 用途                                                                                   |
|----------------------|-------------------------------------------------------------------------------------------|
| `max_metric_calls`   | 评估调用的硬预算。至少设置为验证集大小加上几个 mini-batches。 |
| `minibatch_size`     | 每次 reflective replay 批次的示例数。更小 = 更便宜的迭代，更嘈杂的分数。       |
| `skip_perfect_score` | 设为 `true` 可在候选达到分数 `1.0` 时提前停止。                            |

### Minibatch 大小

| 目标                                            | 建议大小 | 原因                                                  |
|-------------------------------------------------|----------------|------------------------------------------------------------|
| 在紧张预算内探索大量候选   | 3--6           | 便宜的迭代，更多的 prompt 变体，更嘈杂的指标。   |
| 每次 rollout 代价高昂时获得稳定指标      | 8--12          | 更平滑的分数，除非提高预算否则候选更少。 |
| 调查特定的失败模式              | 3--4 then 8+   | 先用广度开始，一旦模式出现就增加。         |

### 编译和评估

```ruby
program = DSPy::Predict.new(MySignature)

result = teleprompter.compile(program, trainset: train, valset: val)
optimized_program = result.optimized_program

test_metrics = evaluate(optimized_program, test)
```

`result` 对象暴露：
- `optimized_program` -- 带有更新后指令和 few-shot 示例的 predictor。
- `best_score_value` -- 最佳候选的验证分数。
- `metadata` -- 候选数量、trace hashes 和遥测 ID。

### Reflection LM

将 `DSPy::ReflectionLM` 替换为任何可调用对象，该对象接受 reflection prompt hash 并返回字符串。默认的 reflection signature 从响应中的三重反引号内提取新指令。

### 实验追踪

将 `GEPA::Logging::ExperimentTracker` 插入持久层：

```ruby
tracker = GEPA::Logging::ExperimentTracker.new
tracker.with_subscriber { |event| MyModel.create!(payload: event) }

teleprompter = DSPy::Teleprompt::GEPA.new(
  metric: metric,
  reflection_lm: reflection_lm,
  experiment_tracker: tracker,
  config: { max_metric_calls: 900 }
)
```

tracker 以 JSONL 形式发射 Pareto 更新事件、合并决策和候选进化记录。

### Pareto 前沿

GEPA 维护一个多样化的候选池，并从 Pareto 前沿采样，而不是只变异得分最高的程序。这平衡了探索并防止搜索坍缩到单一谱系。

在多个强谱系出现后启用 merge proposer：

```ruby
config: {
  max_metric_calls: 900,
  enable_merge_proposer: true
}
```

过早的合并会消耗预算而没有实质性收益。在启用 merge 之前，先确保拥有几个经过验证的候选。

### 高级选项

- `acceptance_strategy:` -- 插入自定义 Pareto 过滤器或提前停止启发式。
- 遥测 spans 通过 `GEPA::Telemetry` 发射。启用全局可观测性 `DSPy.configure { |c| c.observability = true }` 以将 spans 流式传输到 OpenTelemetry 导出器。

---

## 评估框架

`DSPy::Evals` 提供使用内置和自定义指标对 predictor 进行批量评估的功能。

### 基本用法

```ruby
metric = proc do |example, prediction|
  prediction.answer == example.expected_values[:answer]
end

evaluator = DSPy::Evals.new(predictor, metric: metric)

result = evaluator.evaluate(
  test_examples,
  display_table: true,
  display_progress: true
)

puts "Pass rate: #{(result.pass_rate * 100).round(1)}%"
puts "Passed: #{result.passed_examples}/#{result.total_examples}"
```

### DSPy::Example

在传递给优化器或评估器之前，将原始数据转换为 `DSPy::Example` 实例。每个示例携带 `input_values` 和 `expected_values`：

```ruby
examples = rows.map do |row|
  DSPy::Example.new(
    input_values: { text: row[:text] },
    expected_values: { label: row[:label] }
  )
end

train, val, test = split_examples(examples, train_ratio: 0.6, val_ratio: 0.2, seed: 42)
```

从优化循环中保留一个测试集。优化器在 train/val 上工作；只有测试集才能证明泛化能力。

### 内置指标

```ruby
# 精确匹配 -- prediction 必须完全等于 expected value
metric = DSPy::Metrics.exact_match(field: :answer, case_sensitive: true)

# 包含 -- prediction 必须包含 expected 子串
metric = DSPy::Metrics.contains(field: :answer, case_sensitive: false)

# 数值差异 -- 数值输出在容差范围内
metric = DSPy::Metrics.numeric_difference(field: :answer, tolerance: 0.01)

# 复合 AND -- 所有子指标必须通过
metric = DSPy::Metrics.composite_and(
  DSPy::Metrics.exact_match(field: :answer),
  DSPy::Metrics.contains(field: :reasoning)
)
```

### 自定义指标

```ruby
quality_metric = lambda do |example, prediction|
  return false unless prediction

  score = 0.0
  score += 0.5 if prediction.answer == example.expected_values[:answer]
  score += 0.3 if prediction.explanation && prediction.explanation.length > 50
  score += 0.2 if prediction.confidence && prediction.confidence > 0.8
  score >= 0.7
end

evaluator = DSPy::Evals.new(predictor, metric: quality_metric)
```

使用点符号访问 prediction 字段（`prediction.answer`），而不是 hash 符号。

### 可观测性钩子

无需编辑评估器即可注册回调：

```ruby
DSPy::Evals.before_example do |payload|
  example = payload[:example]
  DSPy.logger.info("Evaluating example #{example.id}") if example.respond_to?(:id)
end

DSPy::Evals.after_batch do |payload|
  result = payload[:result]
  Langfuse.event(
    name: 'eval.batch',
    metadata: {
      total: result.total_examples,
      passed: result.passed_examples,
      score: result.score
    }
  )
end
```

可用钩子：`before_example`、`after_example`、`before_batch`、`after_batch`。

### Langfuse 分数导出

启用 `export_scores: true` 为每个评估的示例和最后的批次分数发射 `score.create` 事件：

```ruby
evaluator = DSPy::Evals.new(
  predictor,
  metric: metric,
  export_scores: true,
  score_name: 'qa_accuracy'   # 默认: 'evaluation'
)

result = evaluator.evaluate(test_examples)
# 通过 DSPy::Scores::Exporter 发射每个示例的分数 + 整体批次分数
```

分数自动附加到当前 trace 上下文并异步流向 Langfuse。

### 评估结果

```ruby
result = evaluator.evaluate(test_examples)

result.score            # 总分 (0.0 到 1.0)
result.passed_count     # 通过的示例数
result.failed_count     # 失败的示例数
result.error_count      # 出错的示例数

result.results.each do |r|
  r.passed              # 布尔值
  r.score               # 数值分数
  r.error               # 如果示例出错则为错误消息
end
```

### 与优化器集成

```ruby
metric = proc do |example, prediction|
  expected  = example.expected_values[:answer].to_s.strip.downcase
  predicted = prediction.answer.to_s.strip.downcase
  !expected.empty? && predicted.include?(expected)
end

optimizer = DSPy::Teleprompt::MIPROv2::AutoMode.medium(metric: metric)

result = optimizer.compile(
  DSPy::Predict.new(QASignature),
  trainset: train_examples,
  valset: val_examples
)

evaluator = DSPy::Evals.new(result.optimized_program, metric: metric)
test_result = evaluator.evaluate(test_examples, display_table: true)
puts "Test accuracy: #{(test_result.pass_rate * 100).round(2)}%"
```

---

## 存储系统

`DSPy::Storage` 持久化优化结果、追踪历史并管理优化程序的多版本。

### ProgramStorage（底层）

```ruby
storage = DSPy::Storage::ProgramStorage.new(storage_path: "./dspy_storage")

# 保存
saved = storage.save_program(
  result.optimized_program,
  result,
  metadata: {
    signature_class: 'ClassifyText',
    optimizer: 'MIPROv2',
    examples_count: examples.size
  }
)
puts "Stored with ID: #{saved.program_id}"

# 加载
saved = storage.load_program(program_id)
predictor = saved.program
score = saved.optimization_result[:best_score_value]

# 列出
storage.list_programs.each do |p|
  puts "#{p[:program_id]} -- score: #{p[:best_score]} -- saved: #{p[:saved_at]}"
end
```

### StorageManager（推荐）

```ruby
manager = DSPy::Storage::StorageManager.new

# 带标签保存
saved = manager.save_optimization_result(
  result,
  tags: ['production', 'sentiment-analysis'],
  description: 'Optimized sentiment classifier v2'
)

# 查找程序
programs = manager.find_programs(
  optimizer: 'MIPROv2',
  min_score: 0.85,
  tags: ['production']
)

recent = manager.find_programs(
  max_age_days: 7,
  signature_class: 'ClassifyText'
)

# 获取某个 signature 的最佳程序
best = manager.get_best_program('ClassifyText')
predictor = best.program
```

全局简写：

```ruby
DSPy::Storage::StorageManager.save(result, metadata: { version: '2.0' })
DSPy::Storage::StorageManager.load(program_id)
DSPy::Storage::StorageManager.best('ClassifyText')
```

### Checkpoints

在长时间运行的优化期间创建和恢复 checkpoints：

```ruby
# 保存 checkpoint
manager.create_checkpoint(
  current_result,
  'iteration_50',
  metadata: { iteration: 50, current_score: 0.87 }
)

# 恢复
restored = manager.restore_checkpoint('iteration_50')
program = restored.program

# 每 N 次迭代自动 checkpoint
if iteration % 10 == 0
  manager.create_checkpoint(current_result, "auto_checkpoint_#{iteration}")
end
```

### 导入和导出

在环境之间共享程序：

```ruby
storage = DSPy::Storage::ProgramStorage.new

# 导出
storage.export_programs(['abc123', 'def456'], './export_backup.json')

# 导入
imported = storage.import_programs('./export_backup.json')
puts "Imported #{imported.size} programs"
```

### 优化历史

```ruby
history = manager.get_optimization_history

history[:summary][:total_programs]
history[:summary][:avg_score]

history[:optimizer_stats].each do |optimizer, stats|
  puts "#{optimizer}: #{stats[:count]} programs, best: #{stats[:best_score]}"
end

history[:trends][:improvement_percentage]
```

### 程序比较

```ruby
comparison = manager.compare_programs(id_a, id_b)
comparison[:comparison][:score_difference]
comparison[:comparison][:better_program]
comparison[:comparison][:age_difference_hours]
```

### 存储配置

```ruby
config = DSPy::Storage::StorageManager::StorageConfig.new
config.storage_path = Rails.root.join('dspy_storage')
config.auto_save = true
config.save_intermediate_results = false
config.max_stored_programs = 100

manager = DSPy::Storage::StorageManager.new(config: config)
```

### 清理

移除旧程序。清理使用加权分数（70% 性能，30% 新近度）保留表现最佳和最近的程序：

```ruby
deleted_count = manager.cleanup_old_programs
```

### 存储事件

存储系统为监控发射结构化日志事件：
- `dspy.storage.save_start`、`dspy.storage.save_complete`、`dspy.storage.save_error`
- `dspy.storage.load_start`、`dspy.storage.load_complete`、`dspy.storage.load_error`
- `dspy.storage.delete`、`dspy.storage.export`、`dspy.storage.import`、`dspy.storage.cleanup`

### 文件布局

```
dspy_storage/
  programs/
    abc123def456.json
    789xyz012345.json
  history.json
```

---

## API 规则

- 使用 `.call()` 调用 predictors，而不是 `.forward()`。
- 使用点符号访问 prediction 字段（`result.answer`），而不是 hash 符号（`result[:answer]`）。
- GEPA 指标返回 `DSPy::Prediction.new(score:, feedback:)`，而不是布尔值。
- MIPROv2 指标可以返回 `true`/`false`、数值分数或 `DSPy::Prediction`。
