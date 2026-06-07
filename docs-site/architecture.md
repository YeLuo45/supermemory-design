# Architecture

> supermemory 系统架构（5,613 nodes / 12,485 edges indexed）

## 1. 概览

supermemory 是 **Bun + Turbo monorepo**，跨 JS/Python 生态，6 apps + 13 packages 共享基础设施。

```
┌────────────────────────────────────────────────────────────────────┐
│                          AI Agent Layer                            │
│  Claude Code / Cursor / Raycast / Python Agent / 任何 MCP 客户端   │
└─────────────────┬──────────────────────────────────────────────────┘
                  │ MCP stdio / HTTP
                  ▼
┌────────────────────────────────────────────────────────────────────┐
│              apps/mcp — MCP Server (server.ts 33 symbols)           │
│              + mcp-app.tsx (59 symbols) 自定义 UI                   │
└─────────────────┬──────────────────────────────────────────────────┘
                  │ HTTP/REST
                  ▼
┌────────────────────────────────────────────────────────────────────┐
│              Cloudflare Workers (Backend)                          │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  v3 API (Hono framework)                                    │  │
│  │  /v3/documents /v3/search /v3/connections /v3/analytics    │  │
│  └──────────────────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  IngestContentWorkflow                                      │  │
│  │  type detect → AI summarize → tag → embed → chunk          │  │
│  └──────────────────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  Bindings: Hyperdrive (DB) + AI (embedding) + KV + Workflows│  │
│  └──────────────────────────────────────────────────────────────┘  │
└─────────────────┬──────────────────────────────────────────────────┘
                  │ Drizzle ORM
                  ▼
┌────────────────────────────────────────────────────────────────────┐
│              PostgreSQL (via Hyperdrive)                           │
│              + Vector Index (Cloudflare AI)                        │
└────────────────────────────────────────────────────────────────────┘
```

## 2. Monorepo 结构

```
supermemory/  (Bun + Turbo)
├── apps/                     # 6 applications
│   ├── web/                  # Next.js 主站
│   ├── mcp/                  # MCP server + custom UI
│   ├── browser-extension/    # Chrome/Firefox extension
│   ├── raycast-extension/    # Raycast plugin
│   ├── docs/                 # 用户文档站
│   └── memory-graph-playground/  # 知识图谱 playground
├── packages/                 # 13 shared packages
│   ├── lib/                  # 共享 utilities (auth, queries, glass-effect)
│   ├── memory-graph/         # 独立知识图谱可视化 (canvas + components)
│   ├── ui/                   # 共享 React UI
│   ├── hooks/                # 共享 React hooks
│   ├── validation/           # Zod schemas
│   ├── ai-sdk/               # AI SDK 集成
│   ├── agent-framework-python/  # Python agent framework
│   ├── openai-sdk-python/    # Python OpenAI wrapper
│   ├── cartesia-sdk-python/  # Python Cartesia (voice) wrapper
│   ├── pipecat-sdk-python/   # Python Pipecat wrapper
│   ├── docs-test/            # 文档测试
│   └── tools/                # 内部工具
├── biome.json                # Lint/format 配置
├── turbo.json                # Monorepo 构建配置
├── portless.json             # Portless 端口管理
├── bun.lock                  # 依赖锁
└── skills/                   # Claude Code skill 集合
```

## 3. apps/mcp 详细

```
apps/mcp/src/
├── index.ts              25 — MCP server 入口
├── server.ts             33 — MCP 协议 + tool 注册
├── client.ts             28 — 上游 API client (调用 v3)
├── auth.ts                5 — MCP auth 集成
├── posthog.ts            12 — PostHog analytics
├── html.d.ts              2 — HTML types
└── ui/
    └── mcp-app.tsx       59 — 自定义 MCP UI (React)
```

## 4. packages/memory-graph 详细

```
packages/memory-graph/src/
├── canvas/                          # 渲染引擎
│   ├── renderer.ts                  42 — 渲染循环
│   ├── input-handler.ts             43 — 鼠标/触摸/键盘
│   ├── viewport.ts                  32 — 缩放/平移
│   ├── simulation.ts                16 — 物理模拟 (force-directed)
│   ├── hit-test.ts                  10 — 碰撞检测
│   ├── document-icons.ts            16 — 节点图标
│   └── version-chain.ts             10 — 节点版本链
├── components/                      # React 组件
│   ├── memory-graph.tsx             14 — 主组件
│   ├── graph-canvas.tsx             12 — 画布
│   ├── legend.tsx                   16 — 图例
│   ├── navigation-controls.tsx       7 — 缩放/居中按钮
│   ├── node-hover-popover.tsx       16 — hover 信息
│   └── loading-indicator.tsx         7 — 加载
├── hooks/
│   ├── use-graph-data.ts            40 — 数据加载 + 缓存
│   └── use-graph-theme.ts            8 — 主题
├── utils/
│   └── hash.ts                       2 — 节点 hash
├── types.ts                         15 — API types
├── api-types.ts                      5 — API 类型
├── constants.ts                      7 — 常量
├── mock-data.ts                     16 — 测试数据
└── index.tsx                         1 — package 导出
```

## 5. packages/lib 详细

```
packages/lib/
├── api.ts                  9 — API helper
├── auth.ts                 9 — auth utilities
├── auth.middleware.ts      4 — auth middleware
├── auth-context.tsx       11 — React auth context
├── queries.ts             21 — TanStack Query hooks
├── query-client.tsx        5 — Query client setup
├── posthog.tsx            10 — PostHog analytics
├── error-tracking.tsx      8 — Sentry integration
├── glass-effect-manager.ts 22 — 玻璃 UI 效果
├── similarity.ts           6 — 相似度算法
├── generate-id.ts          3 — ID 生成
├── constants.ts            7 — 常量
├── types.ts                3 — Type definitions
└── utils.ts                5 — Utilities
```

## 6. 数据流：一次 document 写入

```
1. Client → POST /v3/documents { content, type, tags }
2. Hono router → validate (zod)
3. IngestContentWorkflow.trigger()
4. Workflow steps:
   a. content_hash = sha256(content)  // dedup
   b. type detect (text/url/pdf/image)
   c. extract text
   d. AI summarize (Cloudflare AI)
   e. AI tag
   f. AI embed → vector
   g. chunk (for long content)
   h. db.insert(document + chunks + vectors)
5. Return { id, status: "ingested" }
```

## 7. 关键技术决策

| 决策 | 理由 |
|------|------|
| **Bun 1.3.6** | 比 npm/yarn/pnpm 快 25x；native TS 支持 |
| **Turbo monorepo** | 并行构建；缓存；增量 |
| **Cloudflare Workers** | 边缘部署；Hyperdrive 给 Postgres；原生 AI binding |
| **Drizzle ORM** | TypeScript first；轻量；支持 edge runtime |
| **Hono** | 轻量 web 框架（比 Express/Next.js API routes 灵活） |
| **Better Auth** | 完整 organization + API key 体系 |
| **Biome** | 替代 ESLint+Prettier，10-100x 快 |
| **Zod** | schema 验证；类型推导 |
| **MCP 完整实现** | 不仅有 tool，还有自定义 UI（mcp-app.tsx） |

## 8. 当前规模

- **5,613 nodes / 12,485 edges** (codegraph indexed)
- **915 文件** (不含 node_modules)
- **6 apps + 13 packages** (跨 JS/Python)
- **v3 API**: documents / search / connections / settings / analytics
- **4 Cloudflare bindings**: Hyperdrive + AI + KV + Workflows
- **2 SDK 语言**: TypeScript + Python
- **4 客户端平台**: Web / MCP / Browser / Raycast

## 9. 不在 monorepo 内的依赖

- Cloudflare (Workers + AI + Hyperdrive + KV + Workflows)
- Better Auth (认证服务)
- Sentry (监控)
- PostHog (analytics)
- Stripe (支付 — 推测)
