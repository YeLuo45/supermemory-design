# MCP Server

> `apps/mcp` — Model Context Protocol server

## 模块结构

```
apps/mcp/
├── src/
│   ├── index.ts          25 — 入口
│   ├── server.ts         33 — MCP 协议 + tool 注册
│   ├── client.ts         28 — 上游 supermemory API client
│   ├── auth.ts            5 — auth 集成
│   ├── posthog.ts        12 — analytics
│   ├── html.d.ts          2 — types
│   └── ui/
│       └── mcp-app.tsx   59 — 自定义 MCP UI (React)
└── vite.config.ts         3 — 构建配置
```

## 关键功能

```typescript
// server.ts (推测 — 33 symbols)
import { McpServer } from "@modelcontextprotocol/sdk";
import { Client } from "./client";
import { McpApp } from "./ui/mcp-app";

const server = new McpServer({
  name: "supermemory",
  version: "0.1.0",
});

// 注册 tools
server.tool(
  "memory_add",
  "Add a memory to supermemory",
  {
    content: { type: "string", description: "Memory content" },
    type: { type: "string", enum: ["text", "url", "pdf"] },
    tags: { type: "array", items: { type: "string" } },
  },
  async (args) => {
    const result = await client.addMemory(args);
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  }
);

server.tool(
  "memory_search",
  "Search memories",
  {
    query: { type: "string" },
    limit: { type: "number", default: 10 },
    filters: { type: "object" },
  },
  async (args) => {
    const results = await client.search(args);
    return {
      content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
    };
  }
);

server.tool(
  "memory_list",
  "List memories",
  { limit: { type: "number", default: 20 } },
  async (args) => {
    const list = await client.list(args);
    return { content: [{ type: "text", text: JSON.stringify(list) }] };
  }
);

server.tool(
  "memory_delete",
  "Delete a memory",
  { id: { type: "string" } },
  async (args) => {
    await client.delete(args.id);
    return { content: [{ type: "text", text: "Deleted" }] };
  }
);

// 自定义 UI (MCP Apps spec)
server.registerApp({
  name: "memory-graph",
  component: McpApp,
  description: "Interactive memory graph",
});

server.start();
```

## Tools (推测 ~10)

| Tool | 描述 |
|------|------|
| `memory_add` | 添加 memory |
| `memory_search` | 搜索 |
| `memory_list` | 列表 |
| `memory_get` | 按 ID 取 |
| `memory_update` | 更新 |
| `memory_delete` | 删除 |
| `memory_graph` | 取 graph 数据（用于 MCP UI） |
| `connection_list` | 列出外部连接 |
| `connection_sync` | 触发同步 |
| `settings_get` / `settings_update` | 设置 |

## Client (28 symbols)

```typescript
// client.ts — 封装 supermemory v3 API
class SuperMemoryClient {
  constructor(private baseUrl: string, private apiKey: string) {}

  async addMemory(input: AddMemoryInput) {
    return this.fetch("/v3/documents", {
      method: "POST",
      body: input,
    });
  }

  async search(input: SearchInput) {
    return this.fetch("/v3/search", {
      method: "POST",
      body: input,
    });
  }

  async list(input: ListInput) {
    return this.fetch("/v3/documents?" + new URLSearchParams(input));
  }

  private async fetch(path: string, init: RequestInit) {
    const resp = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        ...init.headers,
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
    });
    if (!resp.ok) {
      throw new McpError(`API ${resp.status}: ${await resp.text()}`);
    }
    return resp.json();
  }
}
```

## mcp-app.tsx (59 symbols — 重要的自定义 UI)

```tsx
// apps/mcp/src/ui/mcp-app.tsx
// 59 symbols 表明这是一个完整的 React 组件
// 实现 MCP Apps 规范（Claude Code 1.5+ 支持）

import { useState } from "react";
import { useSupermemoryData } from "./hooks";

export function McpApp({ initialData, onUpdate }: McpAppProps) {
  const [view, setView] = useState<"list" | "graph" | "search">("list");
  const { memories, search, addMemory, deleteMemory } = useSupermemoryData();
  
  return (
    <div className="mcp-app">
      <header>
        <h1>Supermemory</h1>
        <nav>
          <button onClick={() => setView("list")}>List</button>
          <button onClick={() => setView("graph")}>Graph</button>
          <button onClick={() => setView("search")}>Search</button>
        </nav>
      </header>
      
      <main>
        {view === "list" && <MemoryList memories={memories} onDelete={deleteMemory} />}
        {view === "graph" && <MemoryGraphView data={memories} />}
        {view === "search" && <SearchView onSearch={search} />}
      </main>
      
      <footer>
        <AddMemoryForm onAdd={addMemory} />
      </footer>
    </div>
  );
}
```

## Auth (5 symbols)

```typescript
// auth.ts — 简单 API key 注入
export function getApiKey(): string {
  return process.env.SUPERMEMORY_API_KEY || "";
}
```

## PostHog (12 symbols)

```typescript
// posthog.ts — analytics
import posthog from "posthog-js";

export function trackToolUsage(toolName: string, args: unknown) {
  posthog.capture("mcp_tool_used", {
    tool: toolName,
    // 不传 args 内容（隐私）
  });
}
```

## 部署

```bash
# stdio (本地)
mcp install supermemory  # 调 npx supermemory-mcp

# HTTP (远程)
npx supermemory-mcp --transport http --port 8000
```

## 跨平台

mcp server 装在所有支持 MCP 的 agent：
- Claude Code
- Cursor
- Codex
- Gemini CLI
- GitHub Copilot CLI
- 任何 MCP 客户端

## 与 agentmemory / codegraph 比较

| 维度 | supermemory | agentmemory | codegraph |
|------|-------------|-------------|-----------|
| 定位 | SaaS memory | Self-host memory | Code intelligence |
| Backend | Cloudflare Workers | iii-engine | local SQLite |
| MCP | ✓ custom UI | ✓ 53 tools | ✓ 8 tools |
| SDK | TS + Python | TS | TS only |
| Hosting | Hosted | Self-host | local |
