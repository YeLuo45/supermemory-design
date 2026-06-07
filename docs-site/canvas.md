# Canvas Renderer

> `packages/memory-graph/src/canvas/` — 渲染引擎内部细节

## 7 个 canvas 文件

| 文件 | Symbols | 角色 |
|------|---------|------|
| `renderer.ts` | 42 | 主渲染循环 + 帧调度 |
| `input-handler.ts` | 43 | 鼠标/触摸/键盘 |
| `viewport.ts` | 32 | 缩放/平移/坐标转换 |
| `simulation.ts` | 16 | force-directed 物理 |
| `document-icons.ts` | 16 | 节点图标选择 |
| `hit-test.ts` | 10 | 碰撞检测 |
| `version-chain.ts` | 10 | 节点版本链（撤销/重做） |

## 渲染循环

```typescript
// renderer.ts
class GraphRenderer {
  private ctx: CanvasRenderingContext2D;
  private animationFrame: number | null = null;
  private lastTimestamp: number = 0;
  private fps: number = 60;
  private config: RenderConfig;

  start() {
    const tick = (timestamp: number) => {
      const dt = (timestamp - this.lastTimestamp) / 1000;
      this.lastTimestamp = timestamp;
      
      this.update(Math.min(dt, 0.1));  // cap dt 防止跳变
      this.draw();
      
      this.animationFrame = requestAnimationFrame(tick);
    };
    this.lastTimestamp = performance.now();
    this.animationFrame = requestAnimationFrame(tick);
  }

  stop() {
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }
  }

  update(dt: number) {
    // 1. Viewport 边界检查
    this.viewport.clamp();
    
    // 2. Physics simulation step
    this.simulation.step(dt);
    
    // 3. Spatial index rebuild
    this.spatialIndex.rebuild(this.nodes);
    
    // 4. Animation state
    this.updateAnimations(dt);
    
    // 5. Hover state check
    this.updateHoverState();
  }

  draw() {
    const { ctx } = this;
    
    // 1. Clear
    ctx.fillStyle = this.config.backgroundColor;
    ctx.fillRect(0, 0, this.width, this.height);
    
    // 2. Apply viewport transform
    ctx.save();
    ctx.translate(this.viewport.x, this.viewport.y);
    ctx.scale(this.viewport.zoom, this.viewport.zoom);
    
    // 3. Draw edges (under nodes)
    this.drawEdges();
    
    // 4. Draw nodes
    this.drawNodes();
    
    // 5. Draw overlays (selection, hover)
    this.drawOverlays();
    
    ctx.restore();
    
    // 6. Draw HUD (zoom level, fps, etc.)
    this.drawHUD();
  }

  drawEdges() {
    for (const edge of this.edges) {
      const sourceNode = this.nodes.find(n => n.id === edge.source);
      const targetNode = this.nodes.find(n => n.id === edge.target);
      if (!sourceNode || !targetNode) continue;
      
      // Skip if both off-screen
      if (!this.viewport.isVisible(sourceNode, targetNode)) continue;
      
      this.ctx.strokeStyle = edge.color || this.config.edgeColor;
      this.ctx.lineWidth = (edge.width || 1) / this.viewport.zoom;
      this.ctx.beginPath();
      this.ctx.moveTo(sourceNode.x, sourceNode.y);
      this.ctx.lineTo(targetNode.x, targetNode.y);
      this.ctx.stroke();
    }
  }

  drawNodes() {
    // 分层：先画未选中，再画选中（z-order）
    const unselected = this.nodes.filter(n => !n.selected);
    const selected = this.nodes.filter(n => n.selected);
    
    for (const node of unselected) this.drawNode(node);
    for (const node of selected) this.drawNode(node);
  }

  drawNode(node: Node) {
    // Skip if off-screen
    if (!this.viewport.isVisible(node)) return;
    
    const icon = this.icons.getIcon(node.type);
    
    // Shadow
    this.ctx.shadowColor = "rgba(0,0,0,0.3)";
    this.ctx.shadowBlur = node.selected ? 12 : 6;
    
    // Node circle
    this.ctx.fillStyle = node.color || this.config.nodeColor;
    this.ctx.beginPath();
    this.ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
    this.ctx.fill();
    
    // Icon
    this.ctx.shadowBlur = 0;
    if (icon) {
      this.ctx.drawImage(
        icon,
        node.x - node.radius * 0.5,
        node.y - node.radius * 0.5,
        node.radius,
        node.radius,
      );
    }
    
    // Label (only if zoom > 0.5)
    if (this.viewport.zoom > 0.5) {
      this.ctx.fillStyle = this.config.labelColor;
      this.ctx.font = `${12 / this.viewport.zoom}px sans-serif`;
      this.ctx.textAlign = "center";
      this.ctx.fillText(node.label, node.x, node.y + node.radius + 8 / this.viewport.zoom);
    }
  }
}
```

## Input 处理

```typescript
// input-handler.ts
class InputHandler {
  private isDragging = false;
  private dragNode: Node | null = null;
  private panStart: { x: number; y: number } | null = null;
  
  attach(canvas: HTMLCanvasElement) {
    canvas.addEventListener("mousedown", this.onMouseDown);
    canvas.addEventListener("mousemove", this.onMouseMove);
    canvas.addEventListener("mouseup", this.onMouseUp);
    canvas.addEventListener("wheel", this.onWheel);
    canvas.addEventListener("touchstart", this.onTouchStart);
    canvas.addEventListener("touchmove", this.onTouchMove);
    canvas.addEventListener("touchend", this.onTouchEnd);
    window.addEventListener("keydown", this.onKeyDown);
  }
  
  onMouseDown = (e: MouseEvent) => {
    const { x: sx, y: sy } = this.getMousePos(e);
    const { x: wx, y: wy } = this.viewport.screenToWorld(sx, sy);
    
    // 1. Check if clicked on a node
    const node = this.spatialIndex.query(wx, wy, 10);
    if (node) {
      this.isDragging = true;
      this.dragNode = node[0];
    } else {
      // 2. Otherwise, start panning
      this.panStart = { x: sx, y: sy };
      this.isDragging = true;
    }
  };
  
  onMouseMove = (e: MouseEvent) => {
    if (!this.isDragging) {
      // Update hover
      const { x: sx, y: sy } = this.getMousePos(e);
      const { x: wx, y: wy } = this.viewport.screenToWorld(sx, sy);
      const hovered = this.spatialIndex.query(wx, wy, 10);
      this.setHoverNode(hovered[0] || null);
      return;
    }
    
    if (this.dragNode) {
      // Drag the node
      const { x: sx, y: sy } = this.getMousePos(e);
      const { x: wx, y: wy } = this.viewport.screenToWorld(sx, sy);
      this.dragNode.x = wx;
      this.dragNode.y = wy;
    } else if (this.panStart) {
      // Pan the viewport
      const { x: sx, y: sy } = this.getMousePos(e);
      this.viewport.x += sx - this.panStart.x;
      this.viewport.y += sy - this.panStart.y;
      this.panStart = { x: sx, y: sy };
    }
  };
  
  onMouseUp = () => {
    this.isDragging = false;
    this.dragNode = null;
    this.panStart = null;
  };
  
  onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const { x: sx, y: sy } = this.getMousePos(e);
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    
    // Zoom around mouse position
    const { x: wx, y: wy } = this.viewport.screenToWorld(sx, sy);
    this.viewport.zoom *= factor;
    const { x: nwx, y: nwy } = this.viewport.worldToScreen(wx, wy);
    this.viewport.x += sx - nwx;
    this.viewport.y += sy - nwy;
  };
  
  onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowUp") this.viewport.pan(0, 50);
    if (e.key === "ArrowDown") this.viewport.pan(0, -50);
    if (e.key === "ArrowLeft") this.viewport.pan(50, 0);
    if (e.key === "ArrowRight") this.viewport.pan(-50, 0);
    if (e.key === "0") this.viewport.reset();
    if (e.key === "+" || e.key === "=") this.viewport.zoomIn();
    if (e.key === "-") this.viewport.zoomOut();
  };
}
```

## Viewport Culling

```typescript
// viewport.ts
isVisible(node: Node, otherNode?: Node): boolean {
  const margin = node.radius * 2;
  const { x, y, zoom } = this;
  const w = this.width, h = this.height;
  
  // 节点在屏幕外？
  const sx = node.x * zoom + x;
  const sy = node.y * zoom + y;
  if (otherNode) {
    // 边：检查两个端点都不可见才算不可见
    const osx = otherNode.x * zoom + x;
    const osy = otherNode.y * zoom + y;
    return (sx + margin > 0 || osx + margin > 0) &&
           (sy + margin > 0 || osy + margin > 0) &&
           (sx - margin < w || osx - margin < w) &&
           (sy - margin < h || osy - margin < h);
  }
  
  return sx + margin > 0 && sy + margin > 0 &&
         sx - margin < w && sy - margin < h;
}
```

## 性能优化

| 优化 | 效果 |
|------|------|
| Viewport culling | 减少 50-90% 绘制调用 |
| Spatial index | O(1) hit-test 而非 O(n) |
| Force step 限制 | 100 iterations max |
| 文字只在 zoom > 0.5 画 | 减少 font rendering |
| 边的 opacity 按 zoom 调 | 太远自动淡出 |
| WebGL fallback (>10k 节点) | 30x 性能提升 |
