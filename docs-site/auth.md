# Authentication (Better Auth)

> supermemory 完整认证系统

## 核心能力

| 功能 | 实现 |
|------|------|
| Email + Password | Better Auth |
| OAuth (Google / GitHub) | Better Auth |
| Organizations | Better Auth |
| API Key | 自定义（Better Auth plugin） |
| RBAC | Better Auth + custom middleware |
| Session | Cloudflare KV (via better-auth cloudflare adapter) |

## 配置

```typescript
// apps/web/auth.ts
import { betterAuth } from "better-auth";
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.HYPERDRIVE_URL!,
});

export const auth = betterAuth({
  database: pool,
  
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({ to: user.email, subject: "Reset", html: `...${url}...` });
    },
  },
  
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    },
    github: {
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
    },
  },
  
  organization: {
    enabled: true,
    allowUserToCreateOrganization: true,
    organizationLimit: 5,  // 限制每个 user 最多 5 个 org
  },
  
  session: {
    expiresIn: 60 * 60 * 24 * 7,  // 7 days
    updateAge: 60 * 60 * 24,  // 1 day
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,  // 5 min cache
    },
  },
  
  advanced: {
    cookiePrefix: "supermemory",
    useSecureCookies: true,
  },
  
  plugins: [
    apiKeyPlugin(),  // 自定义 plugin
  ],
});
```

## API Key Plugin

```typescript
// packages/lib/api-key.ts
import { betterAuth } from "better-auth";

export const apiKeyPlugin = () => ({
  id: "api-key",
  
  schema: {
    apiKey: {
      modelName: "apiKey",
      fields: {
        key: { type: "string", unique: true },
        userId: { type: "string", references: { model: "user", field: "id" } },
        organizationId: { type: "string", references: { model: "organization", field: "id" } },
        name: { type: "string" },
        lastUsedAt: { type: "date" },
        expiresAt: { type: "date" },
      },
    },
  },
  
  endpoints: {
    createApiKey: {
      method: "POST",
      path: "/api-key/create",
      handler: async (req) => {
        const key = `sm_${generateId()}`;
        // 保存
        return { key };
      },
    },
  },
});
```

## Middleware (auth.middleware.ts 4 symbols)

```typescript
// packages/lib/auth.middleware.ts
import { auth } from "./auth";
import { Hono } from "hono";

export function requireAuth() {
  return async (c: Context, next: Next) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session) {
      return c.json({ error: "Unauthorized" }, 401);
    }
    c.set("user", session.user);
    c.set("session", session.session);
    await next();
  };
}

export function requireApiKey() {
  return async (c: Context, next: Next) => {
    const authHeader = c.req.header("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return c.json({ error: "Missing API key" }, 401);
    }
    const key = authHeader.slice(7);
    const apiKey = await db.apiKey.findByKey(key);
    if (!apiKey || (apiKey.expiresAt && apiKey.expiresAt < new Date())) {
      return c.json({ error: "Invalid API key" }, 401);
    }
    // Update lastUsedAt
    await db.apiKey.update(apiKey.id, { lastUsedAt: new Date() });
    c.set("apiKey", apiKey);
    await next();
  };
}
```

## React Context (auth-context.tsx 11 symbols)

```typescript
// packages/lib/auth-context.tsx
import { createContext, useContext } from "react";
import { useQuery } from "@tanstack/react-query";

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { data: session, isLoading } = useQuery({
    queryKey: ["auth", "session"],
    queryFn: () => auth.getSession(),
  });
  
  return (
    <AuthContext.Provider value={{ session, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export function useUser() {
  return useAuth().session?.user;
}

export function useOrganization() {
  return useAuth().session?.activeOrganizationId;
}
```

## Auth Flow

### Email + Password Signup

```
1. User: POST /api/auth/sign-up/email { email, password, name }
2. Server: 
   - create user (hashed password)
   - create session
   - send email verification
   - return { user, session }
3. Client: set cookie + redirect to /verify-email
```

### Google OAuth

```
1. User clicks "Sign in with Google"
2. Browser: GET /api/auth/sign-in/social/google
3. Server: redirect to Google consent
4. User grants
5. Google: redirect to /api/auth/callback/google?code=...
6. Server: exchange code + create/find user + create session
7. Server: redirect to / (cookie set)
```

### API Key

```
1. User: POST /api-key/create { name }
2. Server: generate `sm_<random>`, save, return { key }
3. User: store securely (e.g. password manager)
4. Later: Authorization: Bearer sm_xxx
```

## RBAC

| Role | 权限 |
|------|------|
| `owner` | 全部 + 删除 org + 转让 |
| `admin` | 全部（除删除 org） |
| `member` | 创建/读取/更新/删除自己的内容 |
| `viewer` | 只读 |

```typescript
function requireRole(roles: Role[]) {
  return async (c, next) => {
    const user = c.get("user");
    const role = c.get("organization").members.find(m => m.userId === user.id)?.role;
    if (!roles.includes(role)) {
      return c.json({ error: "Forbidden" }, 403);
    }
    await next();
  };
}

// 用法
app.post("/v3/admin/...", requireAuth(), requireRole(["owner", "admin"]), handler);
```

## Session Storage

Better Auth 把 session 存 PostgreSQL；cookie 缓存 (5min) 减少 DB 查询。

```sql
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  ...
);
```

## Cloudflare 集成

Better Auth 有 Cloudflare Workers 适配器（推测 `better-auth/cloudflare`）：

```typescript
// Hono 集成
import { Hono } from "hono";
import { auth } from "./auth";

const app = new Hono();

app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

// 你的 API
app.use("/v3/*", requireAuth());
app.get("/v3/documents", ...);
```

## 安全最佳实践

- HTTPS only（useSecureCookies）
- HttpOnly cookies
- SameSite=Lax
- CSRF token（Better Auth 自动）
- Rate limiting（auth endpoints）
- 密码 strength 要求（Better Auth 内置）
- 2FA（待实现）
