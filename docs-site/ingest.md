# Ingest Pipeline

> IngestContentWorkflow — 自动化内容处理

## 概述

所有写入 `/v3/documents` 的内容自动经过 IngestContentWorkflow：

```
content (text / url / pdf / image)
   ↓
[1. Hash & Dedup] sha256(content)
   ↓
[2. Type Detection] text | url | pdf | image | code
   ↓
[3. Text Extraction] (URL → scrape, PDF → parse, image → OCR)
   ↓
[4. AI Summarize] (Cloudflare AI / Anthropic / OpenAI)
   ↓
[5. AI Tag] (extract topics)
   ↓
[6. Embedding] (Cloudflare AI @cf/baai/bge-base-en-v1.5)
   ↓
[7. Chunking] (if text > 1000 chars)
   ↓
[8. Persist] (Drizzle → PostgreSQL via Hyperdrive)
```

## 详细实现（推测）

```typescript
// packages/ingest/workflow.ts
export async function ingestContent(input: IngestInput) {
  // 1. Hash
  const contentHash = sha256(normalize(input.content));
  
  // 2. Dedup
  const existing = await db.documents.findByHash(contentHash);
  if (existing) return { id: existing.id, status: "duplicate" };
  
  // 3. Type detect
  const type = detectType(input.content);
  
  // 4. Extract
  const text = await extractText(input.content, type, env);
  
  // 5. Summarize
  const summary = await ai.summarize(text, {
    model: "claude-3-5-sonnet",
    maxTokens: 200,
  });
  
  // 6. Tag
  const tags = await ai.extractTags(text, { max: 5 });
  
  // 7. Embed
  const embedding = await env.AI.run(
    "@cf/baai/bge-base-en-v1.5",
    { text: text.slice(0, 512) }  // BGE max 512 tokens
  );
  
  // 8. Chunk
  const chunks = text.length > 1000
    ? await chunkText(text, { maxChunkSize: 500, overlap: 50 })
    : null;
  
  // 9. Embed each chunk
  const chunkEmbeddings = chunks
    ? await Promise.all(chunks.map(c => env.AI.run("@cf/baai/bge-base-en-v1.5", { text: c })))
    : null;
  
  // 10. Persist
  const id = generateId();
  await db.insert(documents).values({
    id,
    contentHash,
    content: text,
    summary,
    tags,
    embedding,
    chunks: chunks?.map((text, i) => ({ text, embedding: chunkEmbeddings[i] })),
    userId: input.userId,
    type,
    metadata: input.metadata,
    createdAt: new Date().toISOString(),
    status: "ready",
  });
  
  return { id, status: "ingested" };
}
```

## Cloudflare Workflows

IngestContentWorkflow 跑在 Cloudflare Workflows 上：

```typescript
// wrangler.jsonc
{
  "workflows": [
    {
      "name": "ingest-content",
      "binding": "INGEST_WORKFLOW",
      "class_name": "IngestContentWorkflow"
    }
  ]
}
```

优势：
- 自动 retry
- 持久化 state（崩溃可恢复）
- 长时间运行（不阻塞 API 响应）

## 内容类型检测

| Type | 检测方式 | 处理 |
|------|----------|------|
| `text` | 字面量文本 | 直接 ingest |
| `url` | `https?://` 前缀 | HTTP fetch + HTML parse (cheerio) |
| `pdf` | URL 末 `.pdf` 或 content-type | PDF parse (pdf-parse) |
| `image` | URL 末 `.png/jpg` 或 content-type | Vision model describe + OCR |
| `code` | 含 ``` fence 或文件扩展名 | 不做总结，原文存 |

## Hash 算法

```typescript
function normalize(content: string): string {
  return content
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

const hash = sha256(normalize(content));
```

为什么 normalize：
- 去掉前后空白
- 统一大小写
- 合并空白
- 防止"相同内容不同格式"产生不同 hash

## 性能特征

| 阶段 | 100 docs | 1k docs | 10k docs |
|------|----------|---------|----------|
| Hash + Dedup | ~5ms | ~5ms | ~5ms |
| Type detect | ~1ms | ~1ms | ~1ms |
| Text extract (URL) | ~500ms | ~500ms | ~500ms |
| AI summarize | ~1-2s | same | same |
| AI tag | ~500ms | same | same |
| Embed (BGE) | ~50ms | same | same |
| Chunk + embed chunks | ~200ms | same | same |
| Persist | ~10ms | ~50ms | ~500ms |
| **Total** | **~2-3s** | **~3s** | **~3s** |

LLM 是主要瓶颈。优化：
- 并行化 AI summarize + tag + embed
- 批量 embed（多文档一次 API call）
- 用 cheaper model（gpt-4o-mini 而非 gpt-4）

## 失败处理

| 阶段 | 失败行为 |
|------|----------|
| Hash | 永远不失败 |
| Dedup | 直接新增（race condition 可接受） |
| Type detect | fallback 到 "text" |
| Extract | 重试 2 次；最终失败 → 标记 status="extract_failed" |
| Summarize | 重试 3 次；fallback 到 text 前 500 chars |
| Tag | 重试 2 次；fallback 到空 tags |
| Embed | 重试 3 次；最终失败 → status="no_embedding" |
| Chunk | 跟 embed 一起 |
| Persist | 重试 3 次；最终失败 → status="persist_failed" |

## 进度追踪

```json
{
  "id": "doc_xyz",
  "status": "ingesting",
  "stages": {
    "hash": "completed",
    "extract": "completed",
    "summarize": "in_progress",
    "tag": "pending",
    "embed": "pending",
    "chunk": "pending",
    "persist": "pending"
  },
  "progress": 0.4
}
```

## 已知限制

- 单次 ingest max content = 100MB（Hyperdrive 限制）
- Embedding 模型 max input = 512 tokens (BGE)
- 长文档需 chunking
- 多语言支持：BGE 主要是英文；其他语言可能不准确
