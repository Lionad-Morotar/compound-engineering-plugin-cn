# Andrew Kane 资源

## 主要文档

- **Gem Patterns 文章**: https://ankane.org/gem-patterns
  - Kane 对其 gem 中使用的模式的自述文档
  - 涵盖配置、Rails 集成、错误处理

## 按 Stars 排名的热门 Ruby Gems

### 搜索与数据

| Gem | Stars | 描述 | 源码 |
|-----|-------|------|------|
| **Searchkick** | 6.6k+ | Rails 智能搜索 | https://github.com/ankane/searchkick |
| **Chartkick** | 6.4k+ | Ruby 精美图表 | https://github.com/ankane/chartkick |
| **Groupdate** | 3.8k+ | 按天、周、月分组 | https://github.com/ankane/groupdate |
| **Blazer** | 4.6k+ | Rails SQL 仪表盘 | https://github.com/ankane/blazer |

### 数据库与迁移

| Gem | Stars | 描述 | 源码 |
|-----|-------|------|------|
| **PgHero** | 8.2k+ | PostgreSQL 洞察 | https://github.com/ankane/pghero |
| **Strong Migrations** | 4.1k+ | 安全迁移检查 | https://github.com/ankane/strong_migrations |
| **Dexter** | 1.8k+ | 自动索引建议 | https://github.com/ankane/dexter |
| **PgSync** | 1.5k+ | 同步 Postgres 数据 | https://github.com/ankane/pgsync |

### 安全与加密

| Gem | Stars | 描述 | 源码 |
|-----|-------|------|------|
| **Lockbox** | 1.5k+ | 应用层加密 | https://github.com/ankane/lockbox |
| **Blind Index** | 1.0k+ | 加密搜索 | https://github.com/ankane/blind_index |
| **Secure Headers** | — | 贡献的模式 | 在 gems 中引用 |

### 分析与机器学习

| Gem | Stars | 描述 | 源码 |
|-----|-------|------|------|
| **Ahoy** | 4.2k+ | Rails 分析 | https://github.com/ankane/ahoy |
| **Neighbor** | 1.1k+ | Rails 向量搜索 | https://github.com/ankane/neighbor |
| **Rover** | 700+ | Ruby DataFrames | https://github.com/ankane/rover |
| **Tomoto** | 200+ | 主题建模 | https://github.com/ankane/tomoto-ruby |

### 工具类

| Gem | Stars | 描述 | 源码 |
|-----|-------|------|------|
| **Pretender** | 2.0k+ | 以另一用户身份登录 | https://github.com/ankane/pretender |
| **Authtrail** | 900+ | 登录活动追踪 | https://github.com/ankane/authtrail |
| **Notable** | 200+ | 追踪显著请求 | https://github.com/ankane/notable |
| **Logstop** | 200+ | 过滤敏感日志 | https://github.com/ankane/logstop |

## 重点研究的源码文件

### 入口模式
- https://github.com/ankane/searchkick/blob/master/lib/searchkick.rb
- https://github.com/ankane/pghero/blob/master/lib/pghero.rb
- https://github.com/ankane/strong_migrations/blob/master/lib/strong_migrations.rb
- https://github.com/ankane/lockbox/blob/master/lib/lockbox.rb

### 类宏实现
- https://github.com/ankane/searchkick/blob/master/lib/searchkick/model.rb
- https://github.com/ankane/lockbox/blob/master/lib/lockbox/model.rb
- https://github.com/ankane/neighbor/blob/master/lib/neighbor/model.rb
- https://github.com/ankane/blind_index/blob/master/lib/blind_index/model.rb

### Rails 集成（Railtie/Engine）
- https://github.com/ankane/pghero/blob/master/lib/pghero/engine.rb
- https://github.com/ankane/searchkick/blob/master/lib/searchkick/railtie.rb
- https://github.com/ankane/ahoy/blob/master/lib/ahoy/engine.rb
- https://github.com/ankane/blazer/blob/master/lib/blazer/engine.rb

### 数据库适配器
- https://github.com/ankane/strong_migrations/tree/master/lib/strong_migrations/adapters
- https://github.com/ankane/groupdate/tree/master/lib/groupdate/adapters
- https://github.com/ankane/neighbor/tree/master/lib/neighbor

### 错误信息（模板模式）
- https://github.com/ankane/strong_migrations/blob/master/lib/strong_migrations/error_messages.rb

### Gemspec 示例
- https://github.com/ankane/searchkick/blob/master/searchkick.gemspec
- https://github.com/ankane/neighbor/blob/master/neighbor.gemspec
- https://github.com/ankane/ahoy/blob/master/ahoy_matey.gemspec

### 测试配置
- https://github.com/ankane/searchkick/tree/master/test
- https://github.com/ankane/lockbox/tree/master/test
- https://github.com/ankane/strong_migrations/tree/master/test

## GitHub 主页

- **主页**: https://github.com/ankane
- **所有 Ruby 仓库**: https://github.com/ankane?tab=repositories&q=&type=&language=ruby&sort=stargazers
- **RubyGems 主页**: https://rubygems.org/profiles/ankane

## 博客文章与文章

- **ankane.org**: https://ankane.org/
- **Gem Patterns**: https://ankane.org/gem-patterns（必读）
- **Postgres Performance**: https://ankane.org/introducing-pghero
- **Search Tips**: https://ankane.org/search-rails

## 设计理念总结

通过研究 100+ 个 gem，Kane 始终坚持以下原则：

1. **尽可能零依赖** - 每个依赖都是维护负担
2. **始终使用 ActiveSupport.on_load** - 永远不要直接 require Rails gems
3. **类宏 DSL** - 单个方法配置一切
4. **显式优于魔法** - 不使用 method_missing，直接定义方法
5. **只用 Minitest** - 简单、足够，不用 RSpec
6. **多版本测试** - 支持广泛的 Rails/Ruby 版本
7. **有用的错误信息** - 基于模板的消息并附带修复建议
8. **抽象适配器** - 干净的多数据库支持
9. **Engine 隔离** - 可挂载 gem 使用 isolate_namespace
10. **最小化文档** - 代码自解释，README 只放示例
