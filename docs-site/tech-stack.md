# Tech Stack

> supermemory 技术栈详解

## 核心

| 类别 | 技术 | 版本 |
|------|------|------|
| Runtime (server) | Cloudflare Workers | (latest) |
| Runtime (local) | Bun | 1.3.6 |
| Monorepo | Turbo | (latest) |
| Package Manager | Bun | 1.3.6 |
| 语言 | TypeScript | 5.x strict |
| Framework (backend) | Hono | (latest) |
| Framework (web) | Next.js | (latest) |
| Framework (MCP UI) | React | 19+ |
| ORM | Drizzle | (latest) |
| 数据库 | PostgreSQL | (via Hyperdrive) |
| Auth | Better Auth | (latest) |
| Schema | Zod | (latest) |
| Lint/Format | Biome | (latest) |
| Monitoring | Sentry | (latest) |
| Analytics | PostHog | (latest) |
| Test | Vitest | (推测) |
| AI SDKs | @ai-sdk/* (Anthropic / Google / OpenAI / Cerebras) | (latest) |
| Python | agent-framework / openai-sdk / cartesia-sdk / pipecat-sdk | (latest) |

## Bun 选型理由

CLAUDE.md 明确：Bun 1.3.6 是 packageManager。理由：
- 比 npm/pnpm/yarn 快 25x
- Native TypeScript（无 transpile step）
- 兼容 Node.js API
- Bun.lock 锁定

## Cloudflare Workers 4 Binding

| Binding | 用途 |
|---------|------|
| **Hyperdrive** | 连接远程 PostgreSQL（边缘加速） |
| **AI** | embedding 生成（@cf/baai/bge-base-en-v1.5 等） |
| **KV** | 分布式键值缓存 |
| **Workflows** | 长时间运行的 task（IngestContentWorkflow） |

## v3 API Routes

```
POST   /v3/documents          # 创建文档
GET    /v3/documents/:id      # 取文档
PUT    /v3/documents/:id      # 更新
DELETE /v3/documents/:id      # 删除
GET    /v3/documents          # 列表
POST   /v3/search             # semantic search
GET    /v3/connections        # 外部连接 (Drive/Notion/OneDrive)
POST   /v3/connections/:id/sync
GET    /v3/settings
PUT    /v3/settings
GET    /v3/analytics
POST   /api/auth/*            # Better Auth endpoints
```

## Connections（外部集成）

| 服务 | 状态 |
|------|------|
| Google Drive | ✓ 自动导入（4h cron） |
| Notion | ✓ 自动导入 |
| OneDrive | ✓ 自动导入 |
| 更多 | TBD |

## IngestContentWorkflow

```typescript
// 推测流程（基于 CLAUDE.md）
async function ingestContent(input: { content, type, userId }) {
  // 1. content_hash = sha256(normalize(content))
  // 2. dedup check
  if (await db.findByHash(content_hash)) return existing;
  
  // 3. type detect
  const type = detectType(input.content);
  
  // 4. extract text (URL → scrape, PDF → extract, ...)
  const text = await extractText(input.content, type);
  
  // 5. AI summarize
  const summary = await ai.summarize(text, { model: "claude-3-5-sonnet" });
  
  // 6. AI tag
  const tags = await ai.tag(text);
  
  // 7. AI embed
  const embedding = await env.AI.run("@cf/baai/bge-base-en-v1.5", { text });
  
  // 8. chunk (if long)
  const chunks = text.length > 1000 ? chunkText(text) : null;
  
  // 9. persist
  await db.insert({
    id: generateId(),
    content_hash,
    content: text,
    summary,
    tags,
    embedding,
    chunks,
    userId,
    createdAt: new Date().toISOString(),
  });
}
```

## Frontend (Web App)

| 类别 | 技术 |
|------|------|
| Framework | Next.js (App Router) |
| UI | Radix UI primitives |
| Data fetching | TanStack Query (react-query) |
| Charts | Recharts (analytics) |
| Auth integration | Better Auth client |
| Styling | (推测) Tailwind CSS + glass-effect |
| 状态 | Zustand / React Context |

## Lint/Format: Biome

```bash
bun run format-lint  # 整个 monorepo 一键
```

替代 ESLint + Prettier，10-100x 速度快。

## TypeScript 严格度

- `@total-typescript/tsconfig` 共享 base config
- `bun run check-types` 跨所有 apps 跑类型检查
- Cloudflare Workers 类型自动生成 `cf-typegen`

## MCP Server

```typescript
// apps/mcp/src/server.ts (33 symbols)
import { McpServer } from "@modelcontextprotocol/sdk";
// 注册 supermemory tools
server.tool("memory_add", "Add a memory", schema, handler);
server.tool("memory_search", "Search memories", schema, handler);
server.tool("memory_list", "List memories", schema, handler);
// ... ~10+ tools
```

## 跨 SDK 策略

| SDK | 包 | 平台 |
|-----|-----|------|
| TypeScript | `packages/ai-sdk` + `apps/mcp` | Node.js / Cloudflare Workers |
| Python | `packages/agent-framework-python` | Python agents |
| Python OpenAI | `packages/openai-sdk-python` | OpenAI-compatible |
| Python Cartesia | `packages/cartesia-sdk-python` | Voice agents |
| Python Pipecat | `packages/pipecat-sdk-python` | Voice pipeline |

## Memory Graph 渲染

| 模块 | 行数估算 | 角色 |
|------|----------|------|
| canvas/renderer.ts | 42 symbols | 主渲染循环 |
| canvas/input-handler.ts | 43 symbols | 鼠标/触摸/键盘事件 |
| canvas/viewport.ts | 32 symbols | 缩放/平移 |
| canvas/simulation.ts | 16 symbols | force-directed physics |
| hooks/use-graph-data.ts | 40 symbols | 数据加载 + 缓存 |
| components/* | 7-16 symbols each | UI 组件 |

## Deployment

- 主 API: Cloudflare Workers
- Web: Next.js（可能也部署到 Cloudflare Pages 或独立）
- MCP: 独立 server（stdio / HTTP）
- Browser/Raycast: 各平台商店
- Docs: docs.supermemory.com (独立站)
