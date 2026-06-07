# Connections

> 外部服务集成（Google Drive / Notion / OneDrive）

## 概览

| 服务 | 状态 | 同步频率 | 范围 |
|------|------|----------|------|
| Google Drive | ✓ | 4h cron | 整个 Drive / 指定 folder |
| Notion | ✓ | 4h cron | 整个 workspace / 指定 database |
| OneDrive | ✓ | 4h cron | 整个 OneDrive / 指定 folder |
| 其他 | TBD | TBD | TBD |

## OAuth 流程

```
1. User clicks "Connect Google Drive"
2. Browser → /v3/connections/google-drive/initiate
3. Server: redirect to Google OAuth consent screen
4. User grants permissions
5. Google → /v3/connections/google-drive/callback?code=...
6. Server: exchange code for access_token + refresh_token
7. Server: store encrypted in DB
8. Server: trigger initial sync
9. Browser: redirect to /settings?connection=success
```

## 同步策略

```typescript
// 每 4h cron trigger
async function syncAllConnections() {
  const connections = await db.connections.findActive();
  for (const conn of connections) {
    await syncConnection(conn);
  }
}

async function syncConnection(conn: Connection) {
  // 1. Get OAuth token (refresh if needed)
  const token = await refreshToken(conn);
  
  // 2. List files (incremental — use pageToken or delta link)
  const files = await listFiles(conn, since=conn.lastSync);
  
  // 3. For each new/changed file:
  for (const file of files) {
    const content = await downloadContent(file, token);
    await ingestContent({ content, type: file.mimeType, userId: conn.userId });
  }
  
  // 4. Update lastSync
  await db.connections.update(conn.id, { lastSync: new Date() });
}
```

## Google Drive

```typescript
// 推测 API 调用
async function listGDriveFiles(token: string, since: Date) {
  const resp = await fetch(
    "https://www.googleapis.com/drive/v3/files?" + new URLSearchParams({
      pageSize: "100",
      fields: "files(id,name,mimeType,modifiedTime,webViewLink)",
      q: `modifiedTime > '${since.toISOString()}'`,
      spaces: "drive",
    }),
    { headers: { Authorization: `Bearer ${token}` } }
  );
  return resp.json();
}
```

## Notion

```typescript
async function listNotionPages(token: string, since: Date) {
  // Notion 用 search API
  const resp = await fetch("https://api.notion.com/v1/search", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Notion-Version": "2022-06-28",
    },
    body: JSON.stringify({
      filter: { property: "object", value: "page" },
      sort: { direction: "descending", timestamp: "last_edited_time" },
    }),
  });
  return resp.json();
}
```

## OneDrive

```typescript
async function listOneDriveFiles(token: string, since: Date) {
  // Microsoft Graph delta query
  const resp = await fetch(
    `https://graph.microsoft.com/v1.0/me/drive/root/delta?token=${conn.deltaLink}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  return resp.json();
}
```

## 错误处理

| 错误 | 行为 |
|------|------|
| Token expired | 自动 refresh |
| Token revoked | 标记 connection.status="error"，用户需重连 |
| Rate limit | 重试 with backoff |
| Network error | 重试 3 次；最终失败记 error log |
| File too big | 跳过该文件，记录 skipped list |
| Unsupported type | 跳过（zip, exe, ...） |

## 冲突解决

- supermemory 是 **append-only**：外部文件不改 supermemory 内容
- 同 content_hash 多个来源 → dedup
- 来源信息存在 `metadata.source`：
  ```json
  {
    "metadata": {
      "source": "google-drive",
      "sourceId": "drive_file_xyz",
      "sourceUrl": "https://drive.google.com/file/d/xyz",
      "syncedAt": "2026-06-07T..."
    }
  }
  ```

## 性能

- 单个 connection 同步：~30s (10-100 files)
- 100 connections：~5min（并行 10 个）
- 全 Cloudflare Workers 免费额度内

## 用户控制

```bash
# 列出
GET /v3/connections

# 暂停（不删除）
PATCH /v3/connections/conn_1 { status: "paused" }

# 删除（断开）
DELETE /v3/connections/conn_1

# 立即同步
POST /v3/connections/conn_1/sync
```

## 安全

- OAuth token 用 Cloudflare KMS 加密存储
- 最小 scope（仅读取 metadata + content）
- 不写权限（不能改用户文件）
- Audit log 记录每次同步
