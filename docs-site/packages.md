# Packages

> `packages/` 13 shared packages 全景

## 概览

| Package | 描述 | 依赖 |
|---------|------|------|
| `lib/` | 共享 utilities (auth, queries) | React, TanStack Query |
| `memory-graph/` | 知识图谱可视化 | Canvas API, React |
| `ui/` | 共享 React UI components | Radix UI, Tailwind |
| `hooks/` | 共享 React hooks | React |
| `validation/` | Zod schemas | Zod |
| `ai-sdk/` | AI SDK 集成 | @ai-sdk/* |
| `agent-framework-python/` | Python agent framework | Python 3.10+ |
| `openai-sdk-python/` | Python OpenAI wrapper | openai |
| `cartesia-sdk-python/` | Python Cartesia (voice) | cartesia |
| `pipecat-sdk-python/` | Python Pipecat wrapper | pipecat |
| `docs-test/` | 文档测试 | (推测) vitest |
| `tools/` | 内部工具 | (推测) Bun |
| (root) | turborepo 配置 | turbo, bun |

## packages/lib (14 files, 132 symbols)

```
src/
├── api.ts                  9 — API helper
├── auth.ts                 9 — auth utilities
├── auth.middleware.ts      4 — auth middleware (Hono)
├── auth-context.tsx       11 — React auth context
├── queries.ts             21 — TanStack Query hooks
├── query-client.tsx        5 — Query client setup
├── posthog.tsx            10 — PostHog analytics
├── error-tracking.tsx      8 — Sentry integration
├── glass-effect-manager.ts 22 — 玻璃 UI 效果管理
├── similarity.ts           6 — 相似度算法（cosine 等）
├── generate-id.ts          3 — ID 生成
├── constants.ts            7 — 常量
├── types.ts                3 — Type definitions
└── utils.ts                5 — Utilities
```

**核心导出**：
```typescript
// auth
import { useAuth, useUser, useOrganization } from "@supermemory/lib/auth-context";

// queries
import { useDocuments, useSearch, useConnections, useAnalytics } from "@supermemory/lib/queries";

// utilities
import { glassEffect, cosineSimilarity, generateId } from "@supermemory/lib/utils";
```

## packages/memory-graph (33 files, ~250 symbols)

（详见 /memory-graph 和 /canvas 页）

- 完整的 React + Canvas 知识图谱可视化
- 独立可嵌入
- 13 个 test files

## packages/ui (推测)

共享 React UI 组件：

```typescript
// 可能包含
- Button, Input, Select, Dialog, Tooltip
- GlassCard, GlassPanel
- SearchBox, TagPicker
- DateRangePicker
- Toast, ToastContainer
- Skeleton, Spinner
```

**基于 Radix UI primitives + Tailwind**。

## packages/hooks (推测)

共享 React hooks：

```typescript
// 可能包含
- useDebounce
- useLocalStorage
- useMediaQuery
- useHotkeys
- useInfiniteScroll
- useCopyToClipboard
```

## packages/validation (推测)

Zod schemas 用于 API 验证 + 类型推导。

```typescript
import { DocumentSchema, SearchInputSchema, ConnectionSchema } from "@supermemory/validation";

type Document = z.infer<typeof DocumentSchema>;
```

## packages/ai-sdk

AI SDK 集成 — 封装多个 LLM provider。

```typescript
import { summarize, tag, embed } from "@supermemory/ai-sdk";

const summary = await summarize(text, {
  model: "claude-3-5-sonnet",
  maxTokens: 200,
});

const tags = await tag(text, { max: 5 });

const embedding = await embed(text, {
  model: "@cf/baai/bge-base-en-v1.5",
});
```

支持的 provider：
- @ai-sdk/anthropic
- @ai-sdk/google
- @ai-sdk/openai
- @ai-sdk/cerebras
- Cloudflare AI (直接)

## Python Packages

| Package | 用途 |
|---------|------|
| `agent-framework-python` | Python agent 框架，可直接接入 supermemory API |
| `openai-sdk-python` | OpenAI-compatible wrapper（任何 LLM 都能用） |
| `cartesia-sdk-python` | Cartesia voice 集成 |
| `pipecat-sdk-python` | Pipecat voice pipeline 集成 |

**安装**（推测）：
```bash
pip install supermemory
# 或
pip install supermemory-agent-framework
```

## packages/docs-test (推测)

文档自动测试 — 确保 docs 中的代码示例能跑。

```typescript
// 推测
import { runAllDocExamples } from "@supermemory/docs-test";

const results = await runAllDocExamples("./docs/**/*.md");
```

## packages/tools (推测)

内部 CLI 工具：

```bash
bun run tools migrate  # DB migration
bun run tools seed     # seed data
bun run tools test-connections
```

## 跨包 import 规则

```typescript
// ✓ OK: 同 package 不同文件
import { foo } from "./bar";

// ✓ OK: 跨 package
import { Client } from "@supermemory/lib/client";

// ✗ BAD: 跨 package 又深度
import { something } from "@supermemory/lib/utils/something";
// 应该是
import { something } from "@supermemory/lib";
```

## Turbo 构建图

```
build order:
  - validation      (no deps)
  - hooks           (deps: validation)
  - ui              (deps: validation, hooks)
  - lib             (deps: validation, hooks)
  - memory-graph    (deps: validation, hooks)
  - ai-sdk          (deps: validation)
  
  - web             (deps: lib, ui, memory-graph)
  - mcp             (deps: lib, ai-sdk)
  - browser-extension (deps: lib, ui)
  - raycast-extension  (deps: lib, ui)
  - docs            (deps: ui)
  - memory-graph-playground (deps: memory-graph, lib)
```
