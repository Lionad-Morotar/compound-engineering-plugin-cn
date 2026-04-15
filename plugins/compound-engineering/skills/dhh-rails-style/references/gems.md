# Gems - DHH Rails 风格

<what_they_use>
## 37signals 使用什么

**核心 Rails 技术栈：**
- turbo-rails, stimulus-rails, importmap-rails
- propshaft (asset pipeline)

**数据库支撑的服务 (Solid suite)：**
- solid_queue - 后台任务
- solid_cache - 缓存
- solid_cable - WebSockets/Action Cable

**认证与安全：**
- bcrypt (用于任何需要的密码哈希)

**他们自己的 gems：**
- geared_pagination (基于游标的分页)
- lexxy (富文本编辑器)
- mittens (邮件工具)

**工具类：**
- rqrcode (二维码生成)
- redcarpet + rouge (Markdown 渲染)
- web-push (推送通知)

**部署与运维：**
- kamal (Docker 部署)
- thruster (HTTP/2 代理)
- mission_control-jobs (任务监控)
- autotuner (GC 调优)
</what_they_use>

<what_they_avoid>
## 他们刻意避免什么

**认证：**
```
devise → 约 150 行的自定义认证
```
原因：完全可控，magic links 无需密码责任，更简单。

**授权：**
```
pundit/cancancan → 模型中的简单角色检查
```
原因：大多数应用不需要 policy 对象。模型上的一个方法就够了：
```ruby
class Board < ApplicationRecord
  def editable_by?(user)
    user.admin? || user == creator
  end
end
```

**后台任务：**
```
sidekiq → Solid Queue
```
原因：基于数据库意味着无需 Redis，具有相同的事务保证。

**缓存：**
```
redis → Solid Cache
```
原因：数据库已经存在，基础设施更简单。

**搜索：**
```
elasticsearch → 自定义分片搜索
```
原因：精确构建所需功能，不依赖外部服务。

**视图层：**
```
view_component → 标准 partials
```
原因：partials 已经够用了。ViewComponents 对他们的使用场景来说增加了复杂性却没有明显收益。

**API：**
```
GraphQL → REST with Turbo
```
原因：当两端都由你控制时，REST 已经足够。GraphQL 的复杂性不值得。

**Factories：**
```
factory_bot → Fixtures
```
原因：fixtures 更简单、更快，并且鼓励提前思考数据关系。

**Service Objects：**
```
Interactor, Trailblazer → Fat models
```
原因：业务逻辑保留在模型中。使用 `card.close` 而不是 `CardCloser.call(card)`。

**Form Objects：**
```
Reform, dry-validation → params.expect + model validations
```
原因：Rails 7.1 的 `params.expect` 已经足够简洁。在模型上使用上下文验证。

**Decorators：**
```
Draper → View helpers + partials
```
原因：helpers 和 partials 更简单。没有 decorator 的间接层。

**CSS：**
```
Tailwind, Sass → 原生 CSS
```
原因：现代 CSS 已经支持嵌套、变量、layers。不需要构建步骤。

**前端：**
```
React, Vue, SPAs → Turbo + Stimulus
```
原因：服务端渲染 HTML 加少量 JS。SPA 的复杂性不值得。

**测试：**
```
RSpec → Minitest
```
原因：更简单、启动更快、更少 DSL 魔法、Rails 自带。
</what_they_avoid>

<testing_philosophy>
## 测试理念

**Minitest** - 更简单、更快：
```ruby
class CardTest < ActiveSupport::TestCase
  test "closing creates closure" do
    card = cards(:one)
    assert_difference -> { Card::Closure.count } do
      card.close
    end
    assert card.closed?
  end
end
```

**Fixtures** - 只加载一次，确定性：
```yaml
# test/fixtures/cards.yml
open_card:
  title: Open Card
  board: main
  creator: alice

closed_card:
  title: Closed Card
  board: main
  creator: bob
```

**使用 ERB 的动态时间戳：**
```yaml
recent:
  title: Recent
  created_at: <%= 1.hour.ago %>

old:
  title: Old
  created_at: <%= 1.month.ago %>
```

**Time travel** 用于依赖时间的测试：
```ruby
test "expires after 15 minutes" do
  magic_link = MagicLink.create!(user: users(:alice))

  travel 16.minutes

  assert magic_link.expired?
end
```

**VCR** 用于外部 API：
```ruby
VCR.use_cassette("stripe/charge") do
  charge = Stripe::Charge.create(amount: 1000)
  assert charge.paid
end
```

**测试与功能同一次提交** - 不前也不后。
</testing_philosophy>

<decision_framework>
## 决策框架

在添加 gem 之前，先问：

1. **原生 Rails 能做这个吗？**
   - ActiveRecord 能做大多数 Sequel 能做的事
   - ActionMailer 处理邮件没问题
   - ActiveJob 对大多数任务需求都够用

2. **复杂度值得吗？**
   - 150 行自定义代码 vs. 10,000 行的 gem
   - 你会更理解自己的代码
   - 更少的升级麻烦

3. **它会增加基础设施吗？**
   - Redis？考虑基于数据库的替代方案
   - 外部服务？考虑内部构建
   - 更简单的基础设施 = 更少的故障模式

4. **它来自你信任的人吗？**
   - 37signals gems：经过大规模实战检验
   - 维护良好、目标专注的 gems：通常没问题
   - 大而全的 gems：可能过度设计

**理念：**
> "在伸手拿 gems 之前，先构建解决方案。"

不是反 gem，而是 pro-understanding。只在它们真正解决你现有的问题时使用 gems，而不是解决你可能有的问题。
</decision_framework>

<gem_patterns>
## Gem 使用模式

**分页：**
```ruby
# geared_pagination - 基于游标
class CardsController < ApplicationController
  def index
    @cards = @board.cards.geared(page: params[:page])
  end
end
```

**Markdown：**
```ruby
# redcarpet + rouge
class MarkdownRenderer
  def self.render(text)
    Redcarpet::Markdown.new(
      Redcarpet::Render::HTML.new(filter_html: true),
      autolink: true,
      fenced_code_blocks: true
    ).render(text)
  end
end
```

**后台任务：**
```ruby
# solid_queue - 无需 Redis
class ApplicationJob < ActiveJob::Base
  queue_as :default
  # 直接可用，由数据库支撑
end
```

**缓存：**
```ruby
# solid_cache - 无需 Redis
# config/environments/production.rb
config.cache_store = :solid_cache_store
```
</gem_patterns>
