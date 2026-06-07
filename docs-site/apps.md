# Applications

> `apps/` 6 applications 全景

## 概览

| App | 描述 | 技术 | 部署 |
|-----|------|------|------|
| `web/` | Next.js 主站 | Next.js + React | Cloudflare Pages / Vercel |
| `mcp/` | MCP server + custom UI | Hono + React | npm + binary |
| `browser-extension/` | Chrome/Firefox 扩展 | Manifest V3 | Chrome/Firefox Web Store |
| `raycast-extension/` | Raycast 插件 | React + Raycast API | Raycast Store |
| `docs/` | 用户文档站 | (推测) VitePress / Docusaurus | docs.supermemory.com |
| `memory-graph-playground/` | 知识图谱 playground | 嵌入 memory-graph 包 | Cloudflare Pages |

## apps/web

Next.js 应用，提供 supermemory 主站 UI。

```typescript
// apps/web/ (推测)
- /                # landing
- /login           # Better Auth
- /dashboard       # user home
- /memories        # memory 列表
- /memories/:id    # 单个 memory 详情
- /graph           # Memory Graph 可视化
- /connections     # 外部连接管理
- /settings        # 用户/组织设置
- /analytics       # 用量分析
- /api/*           # BFF (可选)
```

**核心技术**：
- Next.js App Router
- TanStack Query
- Radix UI primitives
- Recharts (analytics)
- Better Auth client
- Memory Graph package 嵌入

## apps/mcp

（详见 /mcp 页）

- server.ts (33) + client.ts (28) + mcp-app.tsx (59) + index.ts (25)
- stdio + HTTP transport
- 10+ tools
- 自定义 UI (MCP Apps spec)

## apps/browser-extension

Chrome/Firefox 扩展（Manifest V3）。

**功能**（推测）：
- 右键菜单 "Save to supermemory"
- 工具栏 popup（搜索/添加 memory）
- 选项页（设置）
- Content script（捕获当前页面内容）

**文件**（推测）：
```
manifest.json
src/
├── background/
├── content/
├── popup/
└── options/
```

## apps/raycast-extension

Raycast 商店里的插件。

**Commands**（推测）：
- "Add to supermemory"
- "Search supermemory"
- "View recent memories"
- "Open memory graph"

**API**：
- `@raycast/api` (React-based UI)
- `SUPERMEMORY_API_KEY` env

## apps/docs

docs.supermemory.com 站。

**推测**用 VitePress 或 Docusaurus（与本 design 站类似）。

## apps/memory-graph-playground

独立的 playground — 让用户探索 supermemory 的 graph API。

**功能**（推测）：
- 输入 API key
- 选择时间范围
- 选择过滤条件
- 渲染 memory graph（用 packages/memory-graph）
- 节点点击查看详情

## Apps 间共享

通过 packages/*：
- `@supermemory/lib` (auth, queries, glass-effect)
- `@supermemory/memory-graph` (canvas renderer)
- `@supermemory/ui` (shared components)
- `@supermemory/hooks` (React hooks)
- `@supermemory/validation` (Zod schemas)
- `@supermemory/ai-sdk` (AI 集成)

## 版本管理

每个 app 独立 version（推测）：
- web: 1.x
- mcp: 0.x
- browser-extension: 1.x
- raycast-extension: 1.x
- docs: 1.x
- memory-graph-playground: 0.x
