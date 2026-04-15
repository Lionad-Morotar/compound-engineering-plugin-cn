---
name: proof
description: 通过 Proof 的 Web API 和本地桥接创建、编辑、评论和分享 Markdown 文档。当要求"proof"、"分享文档"、"创建 proof 文档"、"评论文档"、"建议编辑"、"在 proof 中审查"或给定 proofeditor.ai URL 时使用。
allowed-tools:
  - Bash
  - Read
  - Write
  - WebFetch
---

# Proof - 协作式 Markdown 编辑器

Proof 是一款面向人类和智能体的协作文档编辑器。它支持两种模式：

1. **Web API** - 通过 HTTP 创建和编辑共享文档（无需安装）
2. **本地桥接** - 通过 localhost:9847 驱动 macOS Proof 应用

## Web API（主要用于分享）

### 创建共享文档

无需身份验证。返回一个带有访问令牌的分享 URL。

```bash
curl -X POST https://www.proofeditor.ai/share/markdown \
  -H "Content-Type: application/json" \
  -d '{"title":"My Doc","markdown":"# Hello\n\nContent here."}'
```

**响应格式：**
```json
{
  "slug": "abc123",
  "tokenUrl": "https://www.proofeditor.ai/d/abc123?token=xxx",
  "accessToken": "xxx",
  "ownerSecret": "yyy",
  "_links": {
    "state": "https://www.proofeditor.ai/api/agent/abc123/state",
    "ops": "https://www.proofeditor.ai/api/agent/abc123/ops"
  }
}
```

使用 `tokenUrl` 作为分享链接。`_links` 提供精确的 API 路径。

### 读取共享文档

```bash
curl -s "https://www.proofeditor.ai/api/agent/{slug}/state" \
  -H "x-share-token: <token>"
```

### 编辑共享文档

所有操作都发送到 `POST https://www.proofeditor.ai/api/agent/{slug}/ops`

**注意：** 使用 `/api/agent/{slug}/ops` 路径（来自创建响应中的 `_links`），而不是 `/api/documents/{slug}/ops`。

**受保护文档的身份验证：**
- 请求头：`x-share-token: <token>` 或 `Authorization: Bearer <token>`
- 令牌来自 URL 参数：`?token=xxx` 或创建响应中的 `accessToken`

**对文本发表评论：**
```json
{"op": "comment.add", "quote": "text to comment on", "by": "ai:<agent-name>", "text": "Your comment here"}
```

**回复评论：**
```json
{"op": "comment.reply", "markId": "<id>", "by": "ai:<agent-name>", "text": "Reply text"}
```

**解决评论：**
```json
{"op": "comment.resolve", "markId": "<id>", "by": "ai:<agent-name>"}
```

**建议替换：**
```json
{"op": "suggestion.add", "kind": "replace", "quote": "original text", "by": "ai:<agent-name>", "content": "replacement text"}
```

**建议删除：**
```json
{"op": "suggestion.add", "kind": "delete", "quote": "text to delete", "by": "ai:<agent-name>"}
```

**批量重写：**
```json
{"op": "rewrite.apply", "content": "full new markdown", "by": "ai:<agent-name>"}
```

### Web API 已知限制

- `suggestion.add` 使用 `kind: "insert"` 在 Web ops 端点上会返回错误请求。请改用 `kind: "replace"` 配合更广泛的引用，或使用 `rewrite.apply` 进行插入。
- 桥接式端点（`/d/{slug}/bridge/*`）需要客户端版本请求头（`x-proof-client-version`、`x-proof-client-build`、`x-proof-client-protocol`），缺少时会返回 426 CLIENT_UPGRADE_REQUIRED。请改用 `/api/agent/{slug}/ops` 端点。

## 本地桥接（macOS 应用）

需要运行 Proof.app。桥接地址为 `http://localhost:9847`。

**必需请求头：**
- `X-Agent-Id: claude`（用于在线状态的身份标识）
- `Content-Type: application/json`
- `X-Window-Id: <uuid>`（打开多个文档时使用）

### 关键端点

| 方法 | 端点 | 用途 |
|--------|----------|---------|
| GET | `/windows` | 列出打开的文档 |
| GET | `/state` | 读取 Markdown、光标位置、字数 |
| GET | `/marks` | 列出所有建议和评论 |
| POST | `/marks/suggest-replace` | `{"quote":"old","by":"ai:<agent-name>","content":"new"}` |
| POST | `/marks/suggest-insert` | `{"quote":"after this","by":"ai:<agent-name>","content":"insert"}` |
| POST | `/marks/suggest-delete` | `{"quote":"delete this","by":"ai:<agent-name>"}` |
| POST | `/marks/comment` | `{"quote":"text","by":"ai:<agent-name>","text":"comment"}` |
| POST | `/marks/reply` | `{"markId":"<id>","by":"ai:<agent-name>","text":"reply"}` |
| POST | `/marks/resolve` | `{"markId":"<id>","by":"ai:<agent-name>"}` |
| POST | `/marks/accept` | `{"markId":"<id>"}` |
| POST | `/marks/reject` | `{"markId":"<id>"}` |
| POST | `/rewrite` | `{"content":"full markdown","by":"ai:<agent-name>"}` |
| POST | `/presence` | `{"status":"reading","summary":"..."}` |
| GET | `/events/pending` | 轮询用户操作 |

### 在线状态

`thinking`, `reading`, `idle`, `acting`, `waiting`, `completed`

## 工作流：审查共享文档

当给定一个 Proof URL，例如 `https://www.proofeditor.ai/d/abc123?token=xxx` 时：

1. 从 URL 中提取 slug（`abc123`）和 token
2. 通过 API 读取文档状态
3. 使用 ops 端点添加评论或建议编辑
4. 作者实时看到更改

```bash
# 读取
curl -s "https://www.proofeditor.ai/api/agent/abc123/state" \
  -H "x-share-token: xxx"

# 评论
curl -X POST "https://www.proofeditor.ai/api/agent/abc123/ops" \
  -H "Content-Type: application/json" \
  -H "x-share-token: xxx" \
  -d '{"op":"comment.add","quote":"text","by":"ai:compound","text":"comment"}'

# 建议编辑
curl -X POST "https://www.proofeditor.ai/api/agent/abc123/ops" \
  -H "Content-Type: application/json" \
  -H "x-share-token: xxx" \
  -d '{"op":"suggestion.add","kind":"replace","quote":"old","by":"ai:compound","content":"new"}'
```

## 工作流：创建并分享新文档

```bash
# 1. 创建
RESPONSE=$(curl -s -X POST https://www.proofeditor.ai/share/markdown \
  -H "Content-Type: application/json" \
  -d '{"title":"My Doc","markdown":"# Title\n\nContent here."}')

# 2. 提取 URL 和 token
URL=$(echo "$RESPONSE" | jq -r '.tokenUrl')
SLUG=$(echo "$RESPONSE" | jq -r '.slug')
TOKEN=$(echo "$RESPONSE" | jq -r '.accessToken')

# 3. 分享 URL
echo "$URL"

# 4. 使用 ops 端点进行编辑
curl -X POST "https://www.proofeditor.ai/api/agent/$SLUG/ops" \
  -H "Content-Type: application/json" \
  -H "x-share-token: $TOKEN" \
  -d '{"op":"comment.add","quote":"Content here","by":"ai:compound","text":"Added a note"}'
```

## 安全注意事项

- 编辑前使用 `/state` 内容作为事实来源
- 对于小改动，优先使用 suggest-replace 而不是完整重写
- 不要跨表格单元格进行单次替换
- 始终包含 `by` 字段以进行归属追踪
