---
layout: home

hero:
  name: "supermemory"
  text: "Memory Infrastructure for AI"
  tagline: "为 AI 代理构建的可扩展记忆层 — Web / MCP / Browser Extension / Raycast / Python SDK，全部基于 Bun + Turbo monorepo + Cloudflare Workers。"
  actions:
    - theme: brand
      text: Architecture
      link: /architecture
    - theme: alt
      text: GitHub
      link: https://github.com/supermemoryai/supermemory

features:
  - icon: 🧠
    title: v3 Memory API
    details: documents / search / connections / settings / analytics — 完整的 CRUD + semantic search + 外部服务集成
  - icon: 🔌
    title: MCP Server
    details: Model Context Protocol server with custom UI (mcp-app.tsx 59 symbols) — Claude Code / Cursor / 任何 MCP 客户端
  - icon: 🕸️
    title: Memory Graph Package
    details: 独立可嵌入的知识图谱可视化 — canvas 渲染 + spatial index + simulation + 13 个组件
  - icon: 🌐
    title: 6 Apps
    details: web (Next.js) / mcp / browser-extension / raycast-extension / docs / memory-graph-playground
  - icon: 📦
    title: 13 Packages
    details: agent-framework-python / ai-sdk / cartesia-sdk-python / hooks / lib / memory-graph / openai-sdk-python / pipecat-sdk-python / tools / ui / validation
  - icon: ☁️
    title: Cloudflare Workers
    details: 全栈 serverless 部署 — Hyperdrive (DB) + AI (embedding) + KV + Workflows
  - icon: 🔍
    title: Semantic Search
    details: AI 摘要 + 向量 embedding + chunking + IngestContentWorkflow 全自动
  - icon: 🪝
    title: Connections
    details: Google Drive / Notion / OneDrive 自动导入 — 4 小时 cron 同步
  - icon: 🛡️
    title: Better Auth
    details: 完整认证系统 — organization + API key + RBAC + Cloudflare Workers 部署
---

## 项目定位

> **"Memory Infrastructure for AI"**

supermemory 是 **跨平台 AI 记忆基础设施**，让任何 AI 代理（Claude Code / Cursor / Raycast / Python agent）拥有持久化、可搜索、可跨设备同步的记忆。

## 核心创新

- **Bun + Turbo monorepo** — 6 apps + 13 packages，跨 JS/Python 生态
- **Cloudflare Workers 全栈部署** — Hyperdrive + AI + KV + Workflows 4 个 binding
- **MCP 原生支持** — 不仅是工具，还有自定义 UI（mcp-app.tsx）
- **IngestContentWorkflow** — 自动化内容处理 pipeline（type detect + AI 摘要 + embedding + chunking）
- **跨 SDK 覆盖** — TypeScript / Python / 多平台
- **Memory Graph** — 独立可嵌入的知识图谱可视化包

## 与 supermemory-design 站

本站基于 codegraph indexed **5613 nodes / 12485 edges** 的真实代码探索，逐文件记录 supermemory 的架构、API、模块。所有 claim 都能回到 source code 验证。
