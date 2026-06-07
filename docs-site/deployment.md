# Deployment

> supermemory 部署架构

## 核心部署：Cloudflare Workers

主 API 部署在 Cloudflare Workers 全栈：

```yaml
# wrangler.jsonc (推测)
name: supermemory-api
main: src/index.ts
compatibility_date: 2024-12-01

# 4 bindings
[[hyperdrive]]
binding = "HYPERDRIVE"
id = "..."

[[ai]]
binding = "AI"

[[kv_namespaces]]
binding = "KV"
id = "..."

[[workflows]]
binding = "INGEST_WORKFLOW"
name = "ingest-content"
class_name = "IngestContentWorkflow"

# Cron
[triggers]
crons = ["0 */4 * * *"]  # 每 4h 一次

# Vars
[vars]
ENVIRONMENT = "production"
```

## 各 app 部署

| App | 部署目标 | 备注 |
|-----|----------|------|
| web | Cloudflare Pages 或 Vercel | Next.js + ISR |
| mcp | npm package + standalone binary | stdio + HTTP 两种模式 |
| browser-extension | Chrome/Firefox Web Store | Manifest V3 |
| raycast-extension | Raycast Store | npm + raycast CLI |
| docs | Cloudflare Pages | VitePress/Docusaurus |
| memory-graph-playground | Cloudflare Pages | 静态站 |

## Cloudflare 4 Binding 详解

### 1. Hyperdrive (DB)

```typescript
// 连接远程 PostgreSQL
import { Pool } from "pg";

const pool = new Pool({
  connectionString: env.HYPERDRIVE.connectionString,
  // Hyperdrive 自动加 caching
});

// Drizzle
import { drizzle } from "drizzle-orm/node-postgres";
export const db = drizzle(pool);
```

### 2. AI (embedding)

```typescript
// 直接调 Cloudflare Workers AI
const embedding = await env.AI.run(
  "@cf/baai/bge-base-en-v1.5",
  { text: "..." }
);
```

### 3. KV (cache)

```typescript
// 读写
await env.KV.put("key", "value", { expirationTtl: 3600 });
const value = await env.KV.get("key");
```

### 4. Workflows (IngestContentWorkflow)

```typescript
import { WorkflowEntrypoint } from "cloudflare:workers";

export class IngestContentWorkflow extends WorkflowEntrypoint {
  async run(event: WorkflowEvent, step: WorkflowStep) {
    const input = event.payload;
    
    await step.do("hash", async () => {
      return sha256(input.content);
    });
    
    await step.do("dedup", async () => {
      // check if exists
    });
    
    await step.do("summarize", async () => {
      // AI summarize
    });
    
    await step.do("embed", async () => {
      // AI embed
    });
    
    await step.do("persist", async () => {
      // DB insert
    });
  }
}
```

## Cron 触发

```yaml
# wrangler.jsonc
[triggers]
crons = ["0 */4 * * *"]  # 每 4 小时

# 入口
export default {
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(syncAllConnections(env));
  },
};
```

## Sentry 集成

```typescript
// packages/lib/error-tracking.tsx
import * as Sentry from "@sentry/cloudflare";

Sentry.init({
  dsn: env.SENTRY_DSN,
  environment: env.ENVIRONMENT,
  tracesSampleRate: 0.1,
  // 过滤
  beforeSend(event) {
    if (event.user) {
      // 脱敏
      delete event.user.email;
    }
    return event;
  },
});
```

## PostHog 集成

```typescript
// packages/lib/posthog.tsx
import posthog from "posthog-js";

posthog.init(env.POSTHOG_KEY, {
  api_host: "https://app.posthog.com",
  // 过滤 noisy events
  sanitize_properties: (props) => ({
    ...props,
    // 删 PII
  }),
});
```

## Better Auth 部署

```typescript
// auth.ts
import { betterAuth } from "better-auth";

export const auth = betterAuth({
  database: pool,  // Hyperdrive
  emailAndPassword: { enabled: true },
  socialProviders: {
    google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET },
    github: { clientId: env.GITHUB_CLIENT_ID, clientSecret: env.GITHUB_CLIENT_SECRET },
  },
  organization: {
    enabled: true,
  },
});
```

## 部署命令

```bash
# 开发
bun run dev

# 类型检查
bun run check-types

# 构建
bun run build

# 部署到 Cloudflare
bunx wrangler deploy

# Tail logs
bunx wrangler tail

# Secrets
bunx wrangler secret put SENTRY_DSN
bunx wrangler secret put POSTHOG_KEY
bunx wrangler secret put BETTER_AUTH_SECRET
```

## 监控 / Alert

| 工具 | 监控什么 |
|------|----------|
| Sentry | 错误 + 性能 |
| PostHog | 用户行为 + feature flags |
| Cloudflare Analytics | Workers 性能 + 流量 |
| 自定义 metrics | ingest 成功率 / embedding 失败率 |

## 回滚

Cloudflare Workers 支持 instant rollback：
```bash
# 查看历史
bunx wrangler deployments list

# 回滚
bunx wrangler rollback <deployment-id>
```

## 性能预算

| 指标 | 目标 |
|------|------|
| API latency p50 | < 100ms |
| API latency p95 | < 500ms |
| API latency p99 | < 1s |
| Ingest end-to-end | < 3s |
| Search p95 | < 200ms |
| MCP tool p95 | < 500ms |
| Workflow 成功率 | > 99% |
| Cron 成功率 | > 99.5% |
