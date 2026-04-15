# 架构 - DHH Rails 风格

<routing>
## 路由

所有内容都映射到 CRUD。相关操作使用嵌套资源：

```ruby
Rails.application.routes.draw do
  resources :boards do
    resources :cards do
      resource :closure
      resource :goldness
      resource :not_now
      resources :assignments
      resources :comments
    end
  end
end
```

**动词到名词的转换：**
| 动作 | 资源 |
|--------|----------|
| 关闭卡片 | `card.closure` |
| 关注看板 | `board.watching` |
| 标记为重要 | `card.goldness` |
| 归档卡片 | `card.archival` |

**浅层嵌套** - 避免深层 URL：
```ruby
resources :boards do
  resources :cards, shallow: true  # /boards/:id/cards, 但 /cards/:id
end
```

**单数资源** 用于每个父资源只有一个的情况：
```ruby
resource :closure   # 不是 resources
resource :goldness
```

**Resolve 用于 URL 生成：**
```ruby
# config/routes.rb
resolve("Comment") { |comment| [comment.card, anchor: dom_id(comment)] }

# 现在 url_for(@comment) 可以正常工作
```
</routing>

<multi_tenancy>
## 多租户（基于路径）

**中间件从 URL 前缀中提取租户：**

```ruby
# lib/tenant_extractor.rb
class TenantExtractor
  def initialize(app)
    @app = app
  end

  def call(env)
    path = env["PATH_INFO"]
    if match = path.match(%r{^(\d+)(/.*)?$})
      env["SCRIPT_NAME"] = "/#{match[1]}"
      env["PATH_INFO"] = match[2] || "/"
    end
    @app.call(env)
  end
end
```

**按租户隔离 Cookie：**
```ruby
# Cookie 按租户路径隔离
cookies.signed[:session_id] = {
  value: session.id,
  path: "/#{Current.account.id}"
}
```

**后台任务上下文** - 序列化租户：
```ruby
class ApplicationJob < ActiveJob::Base
  around_perform do |job, block|
    Current.set(account: job.arguments.first.account) { block.call }
  end
end
```

**定时任务** 必须遍历所有租户：
```ruby
class DailyDigestJob < ApplicationJob
  def perform
    Account.find_each do |account|
      Current.set(account: account) do
        send_digest_for(account)
      end
    end
  end
end
```

**控制器安全** - 始终通过租户进行作用域限定：
```ruby
# 好的做法 - 通过用户可访问的记录进行作用域限定
@card = Current.user.accessible_cards.find(params[:id])

# 避免 - 直接查询
@card = Card.find(params[:id])
```
</multi_tenancy>

<authentication>
## 认证

自定义无密码魔法链接认证（总计约 150 行）：

```ruby
# app/models/session.rb
class Session < ApplicationRecord
  belongs_to :user

  before_create { self.token = SecureRandom.urlsafe_base64(32) }
end

# app/models/magic_link.rb
class MagicLink < ApplicationRecord
  belongs_to :user

  before_create do
    self.code = SecureRandom.random_number(100_000..999_999).to_s
    self.expires_at = 15.minutes.from_now
  end

  def expired?
    expires_at < Time.current
  end
end
```

**为什么不用 Devise：**
- 约 150 行 vs 庞大的依赖
- 没有密码存储责任
- 对用户来说更简单的体验
- 完全掌控流程

**API 使用 Bearer token：**
```ruby
module Authentication
  extend ActiveSupport::Concern

  included do
    before_action :authenticate
  end

  private
    def authenticate
      if bearer_token = request.headers["Authorization"]&.split(" ")&.last
        Current.session = Session.find_by(token: bearer_token)
      else
        Current.session = Session.find_by(id: cookies.signed[:session_id])
      end

      redirect_to login_path unless Current.session
    end
end
```
</authentication>

<background_jobs>
## 后台任务

任务是对模型方法的浅层包装：

```ruby
class NotifyWatchersJob < ApplicationJob
  def perform(card)
    card.notify_watchers
  end
end
```

**命名约定：**
- `_later` 后缀表示异步：`card.notify_watchers_later`
- `_now` 后缀表示立即执行：`card.notify_watchers_now`

```ruby
module Watchable
  def notify_watchers_later
    NotifyWatchersJob.perform_later(self)
  end

  def notify_watchers_now
    NotifyWatchersJob.perform_now(self)
  end

  def notify_watchers
    watchers.each do |watcher|
      WatcherMailer.notification(watcher, self).deliver_later
    end
  end
end
```

**基于数据库** 的 Solid Queue：
- 不需要 Redis
- 与数据具有相同的事务保证
- 更简单的基础设施

**事务安全：**
```ruby
# config/application.rb
config.active_job.enqueue_after_transaction_commit = true
```

**按类型处理错误：**
```ruby
class DeliveryJob < ApplicationJob
  # 临时错误 - 带退避重试
  retry_on Net::OpenTimeout, Net::ReadTimeout,
           Resolv::ResolvError,
           wait: :polynomially_longer

  # 永久错误 - 记录并丢弃
  discard_on Net::SMTPSyntaxError do |job, error|
    Sentry.capture_exception(error, level: :info)
  end
end
```

**使用 continuable 进行批处理：**
```ruby
class ProcessCardsJob < ApplicationJob
  include ActiveJob::Continuable

  def perform
    Card.in_batches.each_record do |card|
      checkpoint!  # 如果中断，从这里恢复
      process(card)
    end
  end
end
```
</background_jobs>

<database_patterns>
## 数据库模式

**使用 UUID 作为主键**（可按时间排序的 UUIDv7）：
```ruby
# migration
create_table :cards, id: :uuid do |t|
  t.references :board, type: :uuid, foreign_key: true
end
```

优点：无法枚举 ID、分布式友好、支持客户端生成。

**状态作为记录**（而不是布尔值）：
```ruby
# 替代 closed: boolean
class Card::Closure < ApplicationRecord
  belongs_to :card
  belongs_to :creator, class_name: "User"
end

# 查询变为 join
Card.joins(:closure)          # 已关闭
Card.where.missing(:closure)  # 开放中
```

**硬删除** - 没有软删除：
```ruby
# 直接销毁
card.destroy!

# 使用事件记录历史
card.record_event(:deleted, by: Current.user)
```

简化查询，使用事件日志进行审计。

**计数器缓存** 用于性能优化：
```ruby
class Comment < ApplicationRecord
  belongs_to :card, counter_cache: true
end

# card.comments_count 无需查询即可使用
```

**每个表都有账户作用域：**
```ruby
class Card < ApplicationRecord
  belongs_to :account
  default_scope { where(account: Current.account) }
end
```
</database_patterns>

<current_attributes>
## Current Attributes

使用 `Current` 存储请求级状态：

```ruby
# app/models/current.rb
class Current < ActiveSupport::CurrentAttributes
  attribute :session, :user, :account, :request_id

  delegate :user, to: :session, allow_nil: true

  def account=(account)
    super
    Time.zone = account&.time_zone || "UTC"
  end
end
```

在控制器中设置：
```ruby
class ApplicationController < ActionController::Base
  before_action :set_current_request

  private
    def set_current_request
      Current.session = authenticated_session
      Current.account = Account.find(params[:account_id])
      Current.request_id = request.request_id
    end
end
```

在整个应用中使用：
```ruby
class Card < ApplicationRecord
  belongs_to :creator, default: -> { Current.user }
end
```
</current_attributes>

<caching>
## 缓存

**HTTP 缓存** 使用 ETag：
```ruby
fresh_when etag: [@card, Current.user.timezone]
```

**片段缓存：**
```erb
<% cache card do %>
  <%= render card %>
<% end %>
```

**俄罗斯套娃缓存：**
```erb
<% cache @board do %>
  <% @board.cards.each do |card| %>
    <% cache card do %>
      <%= render card %>
    <% end %>
  <% end %>
<% end %>
```

**通过 `touch: true` 进行缓存失效：**
```ruby
class Card < ApplicationRecord
  belongs_to :board, touch: true
end
```

**Solid Cache** - 基于数据库：
- 不需要 Redis
- 与应用数据保持一致
- 更简单的基础设施
</caching>

<configuration>
## 配置

**ENV.fetch 带默认值：**
```ruby
# config/application.rb
config.active_job.queue_adapter = ENV.fetch("QUEUE_ADAPTER", "solid_queue").to_sym
config.cache_store = ENV.fetch("CACHE_STORE", "solid_cache").to_sym
```

**多数据库：**
```yaml
# config/database.yml
production:
  primary:
    <<: *default
  cable:
    <<: *default
    migrations_paths: db/cable_migrate
  queue:
    <<: *default
    migrations_paths: db/queue_migrate
  cache:
    <<: *default
    migrations_paths: db/cache_migrate
```

**通过 ENV 在 SQLite 和 MySQL 之间切换：**
```ruby
adapter = ENV.fetch("DATABASE_ADAPTER", "sqlite3")
```

**CSP 可通过 ENV 扩展：**
```ruby
config.content_security_policy do |policy|
  policy.default_src :self
  policy.script_src :self, *ENV.fetch("CSP_SCRIPT_SRC", "").split(",")
end
```
</configuration>

<testing>
## 测试

**Minitest**，不是 RSpec：
```ruby
class CardTest < ActiveSupport::TestCase
  test "closing a card creates a closure" do
    card = cards(:one)

    card.close

    assert card.closed?
    assert_not_nil card.closure
  end
end
```

**Fixtures** 替代 factories：
```yaml
# test/fixtures/cards.yml
one:
  title: First Card
  board: main
  creator: alice

two:
  title: Second Card
  board: main
  creator: bob
```

**集成测试** 用于控制器：
```ruby
class CardsControllerTest < ActionDispatch::IntegrationTest
  test "closing a card" do
    card = cards(:one)
    sign_in users(:alice)

    post card_closure_path(card)

    assert_response :success
    assert card.reload.closed?
  end
end
```

**测试与功能一起提交** - 同一个提交，不是先 TDD，而是一起提交。

**安全修复必须包含回归测试** - 始终如此。
</testing>

<events>
## 事件追踪

事件是唯一的事实来源：

```ruby
class Event < ApplicationRecord
  belongs_to :creator, class_name: "User"
  belongs_to :eventable, polymorphic: true

  serialize :particulars, coder: JSON
end
```

**Eventable concern：**
```ruby
module Eventable
  extend ActiveSupport::Concern

  included do
    has_many :events, as: :eventable, dependent: :destroy
  end

  def record_event(action, particulars = {})
    events.create!(
      creator: Current.user,
      action: action,
      particulars: particulars
    )
  end
end
```

**Webhook 由事件驱动** - 事件是规范来源。
</events>

<email_patterns>
## 邮件模式

**多租户 URL 辅助方法：**
```ruby
class ApplicationMailer < ActionMailer::Base
  def default_url_options
    options = super
    if Current.account
      options[:script_name] = "/#{Current.account.id}"
    end
    options
  end
end
```

**时区感知的投递：**
```ruby
class NotificationMailer < ApplicationMailer
  def daily_digest(user)
    Time.use_zone(user.timezone) do
      @user = user
      @digest = user.digest_for_today
      mail(to: user.email, subject: "Daily Digest")
    end
  end
end
```

**批量投递：**
```ruby
emails = users.map { |user| NotificationMailer.digest(user) }
ActiveJob.perform_all_later(emails.map(&:deliver_later))
```

**一键退订（RFC 8058）：**
```ruby
class ApplicationMailer < ActionMailer::Base
  after_action :set_unsubscribe_headers

  private
    def set_unsubscribe_headers
      headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click"
      headers["List-Unsubscribe"] = "<#{unsubscribe_url}>"
    end
end
```
</email_patterns>

<security_patterns>
## 安全模式

**XSS 防护** - 在辅助方法中先转义：
```ruby
def formatted_content(text)
  # 先转义，再标记为安全
  simple_format(h(text)).html_safe
end
```

**SSRF 防护：**
```ruby
# 只解析一次 DNS，固定 IP
def fetch_safely(url)
  uri = URI.parse(url)
  ip = Resolv.getaddress(uri.host)

  # 阻止私有网络
  raise "Private IP" if private_ip?(ip)

  # 使用固定 IP 发送请求
  Net::HTTP.start(uri.host, uri.port, ipaddr: ip) { |http| ... }
end

def private_ip?(ip)
  ip.start_with?("127.", "10.", "192.168.") ||
    ip.match?(/^172\.(1[6-9]|2[0-9]|3[0-1])\./)
end
```

**内容安全策略：**
```ruby
# config/initializers/content_security_policy.rb
Rails.application.configure do
  config.content_security_policy do |policy|
    policy.default_src :self
    policy.script_src :self
    policy.style_src :self, :unsafe_inline
    policy.base_uri :none
    policy.form_action :self
    policy.frame_ancestors :self
  end
end
```

**ActionText 清理：**
```ruby
# config/initializers/action_text.rb
Rails.application.config.after_initialize do
  ActionText::ContentHelper.allowed_tags = %w[
    strong em a ul ol li p br h1 h2 h3 h4 blockquote
  ]
end
```
</security_patterns>

<active_storage>
## Active Storage 模式

**变体预处理：**
```ruby
class User < ApplicationRecord
  has_one_attached :avatar do |attachable|
    attachable.variant :thumb, resize_to_limit: [100, 100], preprocessed: true
    attachable.variant :medium, resize_to_limit: [300, 300], preprocessed: true
  end
end
```

**直接上传过期时间** - 为慢速连接延长：
```ruby
# config/initializers/active_storage.rb
Rails.application.config.active_storage.service_urls_expire_in = 48.hours
```

**头像优化** - 重定向到 blob：
```ruby
def show
  expires_in 1.year, public: true
  redirect_to @user.avatar.variant(:thumb).processed.url, allow_other_host: true
end
```

**镜像服务** 用于迁移：
```yaml
# config/storage.yml
production:
  service: Mirror
  primary: amazon
  mirrors: [google]
```
</active_storage>
