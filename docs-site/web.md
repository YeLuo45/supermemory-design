# Web App

> `apps/web` — Next.js 主站

## 推测结构

```
apps/web/
├── src/
│   ├── app/                # Next.js App Router
│   │   ├── (auth)/         # 认证路由
│   │   │   ├── login/
│   │   │   └── signup/
│   │   ├── (dashboard)/    # 登录后
│   │   │   ├── dashboard/
│   │   │   ├── memories/
│   │   │   ├── graph/
│   │   │   ├── connections/
│   │   │   ├── settings/
│   │   │   └── analytics/
│   │   ├── api/            # BFF (可选)
│   │   ├── layout.tsx
│   │   └── page.tsx        # landing
│   ├── components/         # 共享组件
│   ├── hooks/
│   ├── lib/                # 工具
│   └── styles/
├── public/
├── next.config.mjs
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

## 路由

| Path | 类型 | 描述 |
|------|------|------|
| `/` | 公开 | Landing page |
| `/login` | 公开 | Email + OAuth |
| `/signup` | 公开 | 注册 |
| `/verify-email` | 公开 | 邮箱验证 |
| `/forgot-password` | 公开 | 重置密码 |
| `/dashboard` | 私有 | User home |
| `/memories` | 私有 | Memory 列表 |
| `/memories/[id]` | 私有 | Memory 详情 |
| `/memories/new` | 私有 | 创建 memory |
| `/graph` | 私有 | Memory Graph 视图 |
| `/connections` | 私有 | 外部连接管理 |
| `/settings` | 私有 | User 设置 |
| `/settings/organization` | 私有 | Org 设置 |
| `/analytics` | 私有 | 用量分析 |
| `/api-keys` | 私有 | API Key 管理 |

## 核心组件

```typescript
// MemoryList.tsx
"use client";
import { useDocuments } from "@supermemory/lib/queries";
import { MemoryGraph } from "@supermemory/memory-graph";

export function MemoryList() {
  const { data, isLoading } = useDocuments({ limit: 20 });
  
  if (isLoading) return <Skeleton />;
  
  return (
    <div>
      {data?.documents.map(m => (
        <MemoryCard key={m.id} memory={m} />
      ))}
    </div>
  );
}
```

## 状态管理

- **Server state**: TanStack Query（@supermemory/lib/queries）
- **Client state**: React useState + Context
- **Form state**: React Hook Form（推测）+ Zod
- **Auth state**: Better Auth + @supermemory/lib/auth-context

## 数据获取模式

```typescript
// queries.ts 21 symbols
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export function useDocuments(filters?: DocumentFilters) {
  return useQuery({
    queryKey: ["documents", filters],
    queryFn: () => api.get("/v3/documents", { params: filters }),
    staleTime: 30_000,
  });
}

export function useAddDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AddDocumentInput) => api.post("/v3/documents", input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["documents"] });
    },
  });
}

export function useSearch(query: string) {
  return useQuery({
    queryKey: ["search", query],
    queryFn: () => api.post("/v3/search", { query }),
    enabled: query.length > 0,
  });
}
```

## UI 库

| 类别 | 库 |
|------|-----|
| Primitive | Radix UI |
| 样式 | Tailwind CSS + glass-effect |
| Icon | lucide-react（推测）|
| Loading | React Suspense + Skeleton |
| Toast | sonner 或自建 |
| Dialog | Radix Dialog |
| Form | React Hook Form + Zod |
| Chart | Recharts |
| Markdown | react-markdown |

## Glass Effect

`@supermemory/lib/glass-effect-manager` 22 symbols — 自定义玻璃 UI 效果：

```typescript
import { glassEffect, glassCard, glassPanel } from "@supermemory/lib/glass-effect-manager";

<div className={glassCard({ blur: 12, opacity: 0.7 })}>
  Content
</div>
```

底层：backdrop-filter: blur() + 半透明背景 + 边框高光

## 性能优化

- Next.js App Router + RSC（React Server Components）
- Streaming SSR
- Image optimization（next/image）
- Code splitting
- 路由级 prefetch
- TanStack Query 缓存
- 后端 API 缓存（KV）

## 部署

```bash
# 构建
bun run build

# 部署到 Cloudflare Pages
bunx wrangler pages deploy .next

# 或部署到 Vercel
vercel deploy
```

## 国际化

推测支持多语言：
- en (default)
- zh-CN
- ja
- es
- 等

可能用 `next-intl` 或 `next-i18next`。

## 已知约束

- Next.js 15+ 才支持某些 RSC 模式
- Edge runtime 限制（某些 npm packages 不能用）
- Cloudflare Pages 跟 Vercel 在 ISR 上有差异
