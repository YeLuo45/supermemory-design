import { defineConfig } from "vitepress";

export default defineConfig({
  title: "supermemory Design",
  description:
    "supermemory — 跨平台 AI 记忆基础设施。Next.js + MCP + 13 packages，建在 Bun + Turbo monorepo 之上，部署在 Cloudflare Workers。",
  base: "/supermemory-design/",
  head: [
    ["link", { rel: "icon", href: "/favicon.svg" }],
    ["meta", { name: "theme-color", content: "#0a0a0a" }],
  ],
  themeConfig: {
    nav: [
      { text: "Home", link: "/" },
      { text: "Architecture", link: "/architecture" },
      { text: "Tech Stack", link: "/tech-stack" },
      { text: "API", link: "/api" },
      { text: "MCP", link: "/mcp" },
      { text: "Memory Graph", link: "/memory-graph" },
      { text: "Apps", link: "/apps" },
      { text: "Deployment", link: "/deployment" },
    ],
    sidebar: [
      {
        text: "Getting Started",
        items: [
          { text: "Home", link: "/" },
          { text: "Architecture", link: "/architecture" },
          { text: "Tech Stack", link: "/tech-stack" },
        ],
      },
      {
        text: "Backend",
        items: [
          { text: "v3 API", link: "/api" },
          { text: "Ingest Pipeline", link: "/ingest" },
          { text: "Connections", link: "/connections" },
        ],
      },
      {
        text: "Knowledge Graph",
        items: [
          { text: "Memory Graph Package", link: "/memory-graph" },
          { text: "Canvas Renderer", link: "/canvas" },
        ],
      },
      {
        text: "MCP",
        items: [
          { text: "MCP Server", link: "/mcp" },
        ],
      },
      {
        text: "Applications",
        items: [
          { text: "All Apps", link: "/apps" },
          { text: "Web (Next.js)", link: "/web" },
          { text: "Browser Extension", link: "/browser-extension" },
        ],
      },
      {
        text: "Packages",
        items: [
          { text: "All Packages", link: "/packages" },
          { text: "AI SDK", link: "/ai-sdk" },
          { text: "Lib", link: "/lib" },
        ],
      },
      {
        text: "Build & Ship",
        items: [
          { text: "Deployment", link: "/deployment" },
          { text: "Auth (Better Auth)", link: "/auth" },
        ],
      },
    ],
    socialLinks: [
      { icon: "github", link: "https://github.com/supermemoryai/supermemory" },
    ],
  },
  markdown: {
    theme: { light: "github-light", dark: "github-dark" },
  },
  lastUpdated: true,
});
