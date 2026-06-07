# Browser Extension

> `apps/browser-extension` — Chrome/Firefox 扩展

## 推测功能

| 功能 | 触发 | 描述 |
|------|------|------|
| Save to supermemory | 右键菜单 / 工具栏点击 | 把当前页面/选中内容存入 supermemory |
| Search | 工具栏 popup | 快速搜索 memory |
| Recent | 工具栏 popup | 显示最近 N 条 memory |
| Quick add | 键盘快捷键 | 弹出 quick add dialog |

## 文件结构（推测）

```
apps/browser-extension/
├── manifest.json
├── src/
│   ├── background/
│   │   ├── service-worker.ts   # Service Worker
│   │   ├── context-menu.ts     # 右键菜单
│   │   └── commands.ts         # 快捷键
│   ├── content/
│   │   ├── content-script.ts   # 注入到页面
│   │   └── extract.ts          # 提取页面内容
│   ├── popup/
│   │   ├── popup.html
│   │   ├── popup.tsx
│   │   └── search.tsx
│   ├── options/
│   │   ├── options.html
│   │   └── options.tsx
│   └── api/
│       └── supermemory-client.ts
├── public/
│   ├── icon-16.png
│   ├── icon-48.png
│   └── icon-128.png
└── vite.config.ts
```

## manifest.json (Manifest V3)

```json
{
  "manifest_version": 3,
  "name": "supermemory",
  "version": "1.0.0",
  "description": "Save anything to supermemory",
  "permissions": [
    "activeTab",
    "contextMenus",
    "storage",
    "tabs"
  ],
  "host_permissions": [
    "https://api.supermemory.com/*"
  ],
  "background": {
    "service_worker": "background/service-worker.js"
  },
  "content_scripts": [
    {
      "matches": ["<all_urls>"],
      "js": ["content/content-script.js"]
    }
  ],
  "action": {
    "default_popup": "popup/popup.html",
    "default_icon": {
      "16": "public/icon-16.png",
      "48": "public/icon-48.png",
      "128": "public/icon-128.png"
    }
  },
  "options_page": "options/options.html",
  "commands": {
    "quick-add": {
      "suggested_key": {
        "default": "Ctrl+Shift+S"
      },
      "description": "Quick add to supermemory"
    }
  }
}
```

## 核心流程

### Save Page (右键菜单)

```
1. User right-clicks → "Save to supermemory"
2. context-menu.ts: send message to service worker
3. service-worker.ts:
   a. Get active tab URL + title
   b. Inject content script if needed
   c. Extract page content
   d. POST /v3/documents
   e. Show notification "Saved!"
```

### Quick Add (Ctrl+Shift+S)

```
1. User presses Ctrl+Shift+S
2. commands.ts: open popup with quick-add mode
3. popup.tsx: show input + tags
4. User types, hits Enter
5. POST /v3/documents
6. Show success
```

## Content Extraction

```typescript
// content/extract.ts
function extractPageContent(): ExtractedContent {
  // 1. 标题
  const title = document.title;
  
  // 2. URL
  const url = window.location.href;
  
  // 3. 主要内容 (article/main/role=main)
  const main = document.querySelector("article, main, [role=main]") || document.body;
  const text = main.innerText;  // visible text only
  
  // 4. Metadata
  const description = document.querySelector('meta[name="description"]')?.getAttribute("content");
  const image = document.querySelector('meta[property="og:image"]')?.getAttribute("content");
  const author = document.querySelector('meta[name="author"]')?.getAttribute("content");
  
  return {
    type: "url",
    title,
    url,
    content: text,
    description,
    image,
    author,
  };
}
```

## 兼容性

- Chrome 88+ (Manifest V3)
- Firefox 109+ (Manifest V3)
- Edge 88+ (Manifest V3)
- Safari: 不支持（Safari Web Extensions 走另一套 API）

## 数据流

```
User Action (右键/快捷键/popup)
    ↓
Service Worker (background)
    ↓
Content Script (extract page)
    ↓
POST /v3/documents
    ↓
Notification
```

## 安全

- 不读取所有 tab（activeTab only）
- 不写 host permissions 到所有 URL
- API key 存在 `chrome.storage.local`（用户可控）
- 不上传整个 history
- 明确 opt-in 收集

## 开发

```bash
# Chrome
1. chrome://extensions
2. 打开 "Developer mode"
3. "Load unpacked" → apps/browser-extension/dist

# 自动 reload
bun run dev  # 监听文件变化
```

## 发布

```bash
# Chrome Web Store
1. 注册开发者账号 ($5)
2. 打包: bun run build && zip -r supermemory.zip dist
3. 上传到 Chrome Web Store Developer Dashboard

# Firefox Add-ons
1. 注册 developer.mozilla.org
2. 同样打包 + 上传
```
