---
name: dhh-rails-style
description: 在编写 DHH 独特风格的 37signals Ruby 和 Rails 代码时应使用该 skill。适用于编写 Ruby 代码、Rails 应用程序、创建模型、控制器或任何 Ruby 文件。在 Ruby/Rails 代码生成、重构请求、代码审查或用户提到 DHH、37signals、Basecamp、HEY 或 Campfire 风格时触发。体现 REST 纯粹性、胖模型、瘦控制器、Current attributes、Hotwire 模式以及"清晰胜于巧妙"的哲学。
---

<objective>
将 37signals/DHH Rails 约定应用于 Ruby 和 Rails 代码。本 skill 提供从分析生产级 37signals 代码库（Fizzy/Campfire）和 DHH 代码审查模式中提取的全面领域专业知识。
</objective>

<essential_principles>
## 核心哲学

"最好的代码是你不写的代码。第二好的是明显正确的代码。"

**原生 Rails 已经足够：**
- 富领域模型优于服务对象
- CRUD 控制器优于自定义 action
- Concerns 用于横向代码复用
- 用记录表示状态，而非布尔列
- 一切皆数据库驱动（不用 Redis）
- 在引入 gem 之前先自己构建解决方案

**他们刻意避免的：**
- devise（用约 150 行的自定义认证替代）
- pundit/cancancan（在模型中做简单角色检查）
- sidekiq（Solid Queue 使用数据库）
- redis（一切皆用数据库）
- view_component（partial 就够了）
- GraphQL（REST + Turbo 足够）
- factory_bot（fixtures 更简单）
- rspec（Minitest 随 Rails 附带）
- Tailwind（原生 CSS + layers）

**开发哲学：**
- Ship, Validate, Refine - 从原型质量代码到生产环境以获取经验
- 修复根本原因，而非症状
- 写时操作优于读时计算
- 数据库约束优于 ActiveRecord 验证
</essential_principles>

<intake>
你在做什么？

1. **Controllers** - REST 映射、concerns、Turbo 响应、API 模式
2. **Models** - Concerns、状态记录、回调、scope、PORO
3. **Views & Frontend** - Turbo、Stimulus、CSS、partials
4. **Architecture** - 路由、多租户、认证、任务、缓存
5. **Testing** - Minitest、fixtures、集成测试
6. **Gems & Dependencies** - 该用与不该用
7. **Code Review** - 按 DHH 风格审查代码
8. **General Guidance** - 哲学与约定

**指定一个数字或描述你的任务。**
</intake>

<routing>

| Response | Reference to Read |
|----------|-------------------|
| 1, controller | `references/controllers.md` |
| 2, model | `references/models.md` |
| 3, view, frontend, turbo, stimulus, css | `references/frontend.md` |
| 4, architecture, routing, auth, job, cache | `references/architecture.md` |
| 5, test, testing, minitest, fixture | `references/testing.md` |
| 6, gem, dependency, library | `references/gems.md` |
| 7, review | 阅读所有 references，然后审查代码 |
| 8, general task | 根据上下文阅读相关 references |

**阅读相关 references 后，将模式应用到用户的代码中。**
</routing>

<quick_reference>
## 命名约定

**动词：** `card.close`、`card.gild`、`board.publish`（不是 `set_style` 方法）

**谓词：** `card.closed?`、`card.golden?`（从相关记录的存在推导）

**Concerns：** 用形容词描述能力（`Closeable`、`Publishable`、`Watchable`）

**Controllers：** 与资源匹配的名词（`Cards::ClosuresController`）

**Scopes：**
- `chronologically`、`reverse_chronologically`、`alphabetically`、`latest`
- `preloaded`（标准预加载名称）
- `indexed_by`、`sorted_by`（参数化）
- `active`、`unassigned`（业务术语，而非 SQL 风格）

## REST 映射

不创建自定义 action，而是创建新资源：

```
POST /cards/:id/close    → POST /cards/:id/closure
DELETE /cards/:id/close  → DELETE /cards/:id/closure
POST /cards/:id/archive  → POST /cards/:id/archival
```

## Ruby 语法偏好

```ruby
# 符号数组，括号内有空格
before_action :set_message, only: %i[ show edit update destroy ]

# private 方法缩进
  private
    def set_message
      @message = Message.find(params[:id])
    end

# 无表达式的 case 用于条件判断
case
when params[:before].present?
  messages.page_before(params[:before])
else
  messages.last_page
end

# 快速失败方法（bang methods）
@message = Message.create!(params)

# 三元表达式用于简单条件
@room.direct? ? @room.users : @message.mentionees
```

## 关键模式

**状态即记录：**
```ruby
Card.joins(:closure)         # 已关闭卡片
Card.where.missing(:closure) # 未关闭卡片
```

**Current Attributes：**
```ruby
belongs_to :creator, default: -> { Current.user }
```

**模型上的授权：**
```ruby
class User < ApplicationRecord
  def can_administer?(message)
    message.creator == self || admin?
  end
end
```
</quick_reference>

<reference_index>
## 领域知识

所有详细模式都在 `references/` 中：

| File | Topics |
|------|--------|
| `references/controllers.md` | REST 映射、concerns、Turbo 响应、API 模式、HTTP 缓存 |
| `references/models.md` | Concerns、状态记录、回调、scopes、PORO、授权、广播 |
| `references/frontend.md` | Turbo Streams、Stimulus 控制器、CSS layers、OKLCH 颜色、partials |
| `references/architecture.md` | 路由、认证、任务、Current attributes、缓存、数据库模式 |
| `references/testing.md` | Minitest、fixtures、单元/集成/系统测试、测试模式 |
| `references/gems.md` | 使用与避免、决策框架、Gemfile 示例 |
</reference_index>

<success_criteria>
代码符合 DHH 风格当：
- 控制器映射到资源的 CRUD 动词
- 模型使用 concerns 处理横向行为
- 状态通过记录追踪，而非布尔值
- 没有不必要的服务对象或抽象
- 优先使用数据库驱动方案，而非外部服务
- 测试使用 Minitest 和 fixtures
- 使用 Turbo/Stimulus 实现交互（不使用重型 JS 框架）
- 原生 CSS 配合现代特性（layers、OKLCH、nesting）
- 授权逻辑位于 User 模型
- 任务是调用模型方法的浅层包装
</success_criteria>

<credits>
基于 [Marc Köhlbrugge](https://x.com/marckohlbrugge) 的 [The Unofficial 37signals/DHH Rails Style Guide](https://github.com/marckohlbrugge/unofficial-37signals-coding-style-guide)，通过对 Fizzy 代码库 265 个 pull request 的深入分析生成。

**重要免责声明：**
- 大语言模型生成的指南 - 可能包含不准确之处
- 来自 Fizzy 的代码示例采用 O'Saasy License 授权
- 与 37signals 无关联，也未获其认可
</credits>

