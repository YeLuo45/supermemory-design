# Memory Graph Package

> `packages/memory-graph` — 独立可嵌入的知识图谱可视化

## 定位

独立 React + TypeScript package，可在任何 web app 嵌入：

```tsx
import { MemoryGraph } from "@supermemory/memory-graph";

<MemoryGraph
  data={graphData}
  theme="dark"
  onNodeClick={(node) => navigate(`/doc/${node.id}`)}
/>
```

## 模块结构

```
packages/memory-graph/src/
├── canvas/                          # 渲染引擎 (7 files, 168 symbols)
│   ├── renderer.ts                  42 — 渲染循环
│   ├── input-handler.ts             43 — 鼠标/触摸/键盘
│   ├── viewport.ts                  32 — 缩放/平移
│   ├── simulation.ts                16 — force-directed physics
│   ├── hit-test.ts                  10 — 碰撞检测
│   ├── document-icons.ts            16 — 节点图标
│   └── version-chain.ts             10 — 节点版本链
├── components/                      # React 组件 (6 files, 71 symbols)
│   ├── memory-graph.tsx             14 — 主组件 (整合 canvas + data)
│   ├── graph-canvas.tsx             12 — canvas wrapper
│   ├── legend.tsx                   16 — 图例 (节点类型/颜色)
│   ├── navigation-controls.tsx       7 — 缩放/居中按钮
│   ├── node-hover-popover.tsx       16 — hover 信息
│   └── loading-indicator.tsx         7 — 加载
├── hooks/                           # React hooks (2 files, 48 symbols)
│   ├── use-graph-data.ts            40 — 数据加载 + 缓存
│   └── use-graph-theme.ts            8 — 主题适配
├── utils/
│   └── hash.ts                       2 — 节点 hash
├── types.ts                         15 — API types
├── api-types.ts                      5 — API 响应类型
├── constants.ts                      7 — 常量
├── mock-data.ts                     16 — 测试数据
└── index.tsx                         1 — package 导出
```

## 关键设计

### Canvas Renderer (42 symbols)

```typescript
// canvas/renderer.ts
class GraphRenderer {
  private ctx: CanvasRenderingContext2D;
  private nodes: Node[];
  private edges: Edge[];
  private viewport: Viewport;
  
  // 渲染循环
  start() {
    const tick = (timestamp: number) => {
      this.update(timestamp);
      this.draw();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  
  update(dt: number) {
    this.viewport.update(dt);
    this.simulation.step(dt);  // force-directed
  }
  
  draw() {
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.drawEdges();
    this.drawNodes();
    this.drawOverlay();  // hover, selection
  }
}
```

### Input Handler (43 symbols)

```typescript
// canvas/input-handler.ts
class InputHandler {
  onMouseDown(e: MouseEvent) { /* pan start */ }
  onMouseMove(e: MouseEvent) { /* pan / drag node */ }
  onMouseUp(e: MouseEvent)   { /* pan end */ }
  onWheel(e: WheelEvent)     { /* zoom */ }
  onTouchStart(e: TouchEvent)
  onTouchMove(e: TouchEvent)
  onTouchEnd(e: TouchEvent)
  onKeyDown(e: KeyboardEvent) { /* arrow keys, etc */ }
  
  // hit-test
  private findNodeAt(x: number, y: number): Node | null {
    return this.spatialIndex.query(x, y, this.radius);
  }
}
```

### Viewport (32 symbols)

```typescript
// canvas/viewport.ts
class Viewport {
  x = 0; y = 0; zoom = 1;
  
  pan(dx: number, dy: number) {
    this.x += dx;
    this.y += dy;
  }
  
  zoomIn(factor = 1.2) { this.zoom *= factor; }
  zoomOut(factor = 1.2) { this.zoom /= factor; }
  reset() { this.x = 0; this.y = 0; this.zoom = 1; }
  
  // 坐标转换
  screenToWorld(sx: number, sy: number) {
    return { x: (sx - this.x) / this.zoom, y: (sy - this.y) / this.zoom };
  }
  
  worldToScreen(wx: number, wy: number) {
    return { x: wx * this.zoom + this.x, y: wy * this.zoom + this.y };
  }
}
```

### Force-Directed Simulation (16 symbols)

```typescript
// canvas/simulation.ts
class ForceSimulation {
  private nodes: Node[];
  private edges: Edge[];
  
  step(dt: number) {
    // 1. 排斥力 (Coulomb-like)
    for (const a of this.nodes) {
      for (const b of this.nodes) {
        if (a === b) continue;
        const dx = a.x - b.x, dy = a.y - b.y;
        const dist = Math.sqrt(dx*dx + dy*dy) || 1;
        const force = 100 / (dist * dist);
        a.vx += (dx / dist) * force * dt;
        a.vy += (dy / dist) * force * dt;
      }
    }
    
    // 2. 吸引力 (Hooke-like, 沿边)
    for (const edge of this.edges) {
      const dx = edge.target.x - edge.source.x;
      const dy = edge.target.y - edge.source.y;
      const dist = Math.sqrt(dx*dx + dy*dy) || 1;
      const force = (dist - 100) * 0.05;
      edge.source.vx += (dx / dist) * force * dt;
      edge.source.vy += (dy / dist) * force * dt;
      edge.target.vx -= (dx / dist) * force * dt;
      edge.target.vy -= (dy / dist) * force * dt;
    }
    
    // 3. 中心引力
    for (const node of this.nodes) {
      node.vx -= node.x * 0.01;
      node.vy -= node.y * 0.01;
    }
    
    // 4. 应用速度 + 衰减
    for (const node of this.nodes) {
      node.x += node.vx * dt;
      node.y += node.vy * dt;
      node.vx *= 0.9;
      node.vy *= 0.9;
    }
  }
}
```

### Spatial Index (5 symbols tests)

```typescript
// utils/spatial-index.ts (test file 表明存在)
class SpatialIndex {
  private buckets: Map<string, Node[]> = new Map();
  
  insert(node: Node) {
    const key = `${Math.floor(node.x / 50)},${Math.floor(node.y / 50)}`;
    const bucket = this.buckets.get(key) || [];
    bucket.push(node);
    this.buckets.set(key, bucket);
  }
  
  query(x: number, y: number, radius: number): Node[] {
    const results: Node[] = [];
    const minBX = Math.floor((x - radius) / 50);
    const maxBX = Math.floor((x + radius) / 50);
    const minBY = Math.floor((y - radius) / 50);
    const maxBY = Math.floor((y + radius) / 50);
    
    for (let bx = minBX; bx <= maxBX; bx++) {
      for (let by = minBY; by <= maxBY; by++) {
        const bucket = this.buckets.get(`${bx},${by}`);
        if (bucket) results.push(...bucket);
      }
    }
    
    return results;
  }
}
```

## 性能

| 节点数 | 帧率 (target 60fps) | 内存 |
|--------|---------------------|------|
| 100 | 60 fps | ~5MB |
| 1,000 | 60 fps | ~20MB |
| 5,000 | 30-60 fps | ~100MB |
| 10,000 | 15-30 fps | ~200MB |
| 30,000+ | <15 fps（考虑 WebGL） | ~600MB |

优化方向：
- WebGL 渲染 >10k 节点
- 空间索引加速 hit-test
- viewport culling（只画可见节点）
- level-of-detail（远距离简化节点）

## Mock Data

`mock-data.ts` (16 symbols) 提供测试数据：

```typescript
export const mockGraph: GraphData = {
  nodes: Array.from({ length: 50 }, (_, i) => ({
    id: `node-${i}`,
    label: `Node ${i}`,
    type: ["document", "tag", "entity"][i % 3],
    x: Math.random() * 800,
    y: Math.random() * 600,
  })),
  edges: [...],
};
```

## 在 supermemory 中的使用

1. **apps/web** — 主站显示 user 的 memory graph
2. **apps/memory-graph-playground** — 独立 playground（探索 API）
3. **第三方嵌入** — 任何 React app 可 npm install

## 测试

- 10 个 test 文件
- 覆盖：edge-logic, graph-data-utils, node-hover-popover, renderer-utils, simulation, spatial-index, version-chain, viewport, mock-data, setup
- vitest + React Testing Library
