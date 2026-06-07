# v3 API

> supermemory 主后端 API（Hono 框架 + Cloudflare Workers）

## Endpoint 概览

| Method | Path | 用途 |
|--------|------|------|
| POST | `/v3/documents` | 创建 memory/document |
| GET | `/v3/documents/:id` | 取单个 |
| PUT | `/v3/documents/:id` | 更新 |
| DELETE | `/v3/documents/:id` | 删除 |
| GET | `/v3/documents` | 列表（分页 + filter） |
| POST | `/v3/search` | semantic search |
| GET | `/v3/connections` | 列出已连接的外部服务 |
| POST | `/v3/connections/:id/sync` | 触发同步 |
| DELETE | `/v3/connections/:id` | 断开 |
| GET | `/v3/settings` | 取 user/org 设置 |
| PUT | `/v3/settings` | 更新设置 |
| GET | `/v3/analytics` | 用量分析 |
| POST | `/api/auth/*` | Better Auth endpoints |

## 认证

```yaml
方式 1: Bearer Token (API Key)
  Authorization: Bearer super_sk_xxx...
  
方式 2: Session Cookie (Web)
  Cookie: better-auth.session=...
  
方式 3: OAuth (Connections)
  通过 Google/Notion/Microsoft OAuth
```

## 错误处理

```json
// HTTPException 标准响应
{
  "error": {
    "code": "DOCUMENT_NOT_FOUND",
    "message": "Document with id=xxx not found",
    "details": { "id": "xxx" }
  },
  "traceId": "..."  // Sentry trace
}
```

| Code | 含义 |
|------|------|
| 200 | 成功 |
| 201 | 创建成功 |
| 400 | validation error (Zod) |
| 401 | 未认证 |
| 403 | 权限不足 |
| 404 | 资源不存在 |
| 409 | 冲突（dedup / 重复） |
| 429 | rate limit |
| 500 | 服务器错误 |
| 503 | workflow 未完成 |

## POST /v3/documents

```bash
curl -X POST https://api.supermemory.com/v3/documents \
  -H "Authorization: Bearer super_sk_xxx" \
  -H "Content-Type: application/json" \
  -d '{
    "content": "TypeScript is a strongly typed programming language...",
    "type": "text",
    "tags": ["typescript", "language"],
    "metadata": {
      "source": "user-input",
      "context": "learning notes"
    }
  }'
```

**Response (202)**:
```json
{
  "id": "doc_abc123",
  "status": "ingesting",
  "contentHash": "sha256:...",
  "createdAt": "2026-06-07T..."
}
```

**Async Workflow**:
- 返回 202（accepted）— 立即返回
- 实际处理在 IngestContentWorkflow 后台跑
- 客户端可轮询 GET /v3/documents/:id 看 status

## POST /v3/search

```bash
curl -X POST https://api.supermemory.com/v3/search \
  -H "Authorization: Bearer super_sk_xxx" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "TypeScript type system",
    "limit": 10,
    "threshold": 0.7,
    "filters": {
      "tags": ["typescript"],
      "dateRange": { "from": "2026-01-01", "to": "2026-06-07" }
    }
  }'
```

**Response (200)**:
```json
{
  "results": [
    {
      "id": "doc_xyz",
      "content": "TypeScript is...",
      "summary": "TS type system overview",
      "tags": ["typescript", "language"],
      "score": 0.92,
      "matchedChunk": "TypeScript provides structural typing..."
    }
  ],
  "total": 42,
  "queryEmbedding": [0.123, -0.456, ...]  // 用于 debug
}
```

## Connections

```bash
# 列出
GET /v3/connections
→ [
  { "id": "conn_1", "service": "google-drive", "status": "active", "lastSync": "..." },
  { "id": "conn_2", "service": "notion", "status": "error", "error": "..." }
]

# 触发同步
POST /v3/connections/conn_1/sync
→ { "status": "syncing", "queuedAt": "..." }

# 断开
DELETE /v3/connections/conn_1
→ 204
```

**4h Cron**:
Cloudflare Workers 的 Cron Trigger 每 4 小时自动跑一次连接同步（来自 `wrangler.jsonc`）。

## Settings

```bash
GET /v3/settings
→ {
  "userId": "...",
  "organizationId": "...",
  "preferences": {
    "defaultTags": ["work"],
    "autoSummary": true,
    "embeddingModel": "@cf/baai/bge-base-en-v1.5"
  },
  "limits": {
    "storageMB": 1024,
    "documentsPerMonth": 10000
  }
}

PUT /v3/settings
{ "preferences": { "autoSummary": false } }
```

## Analytics

```bash
GET /v3/analytics?range=30d
→ {
  "documentsAdded": 245,
  "searchesPerformed": 89,
  "connectionsActive": 2,
  "storageUsedMB": 156,
  "topTags": [
    { "tag": "typescript", "count": 87 },
    { "tag": "design", "count": 42 }
  ]
}
```

## Rate Limiting

| Plan | Docs/Month | Searches/Min | Connections |
|------|------------|--------------|-------------|
| Free | 100 | 10 | 1 |
| Pro | 10000 | 100 | 5 |
| Enterprise | unlimited | unlimited | unlimited |

超出返回 429 + `Retry-After` header。

## 版本

- **v3** 是当前主版本
- 推测 v1/v2 存在但 deprecated
- API URL 用 `/v3/` 便于未来 v4
