/**
 * Optimized Canvas Renderer
 * 高性能渲染器，使用离屏Canvas缓存、脏矩形渲染和对象池
 *
 * 优化特性：
 * 1. 离屏Canvas缓存静态元素
 * 2. 脏矩形渲染只重绘变化区域
 * 3. 对象池复用渲染对象
 * 4. 批量绘制操作
 */

import type { SimulationSnapshot } from '@elevator-simulator/simulation-engine';
import type { VisualConfig } from '../types/config';
import type { ElevatorSnapshot, PassengerSnapshot } from '../types/simulation';

// ============================================================================
// Types
// ============================================================================

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RenderContext {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  config: VisualConfig;
}

export interface RenderOptions {
  snapshot: SimulationSnapshot | null;
  interpolationFactor?: number;
  nextSnapshot?: SimulationSnapshot | null;
}

interface FloorRenderData {
  floorNumber: number;
  waitingPassengers: PassengerSnapshot[];
  hasUpRequest: boolean;
  hasDownRequest: boolean;
}

interface CachedLayout {
  buildingX: number;
  buildingY: number;
  buildingWidth: number;
  buildingHeight: number;
  floorWidth: number;
  shaftX: number[];
  floorCount: number;
  elevatorCount: number;
}

// ============================================================================
// Object Pool - 对象池实现
// ============================================================================

export class ObjectPool<T> {
  private available: T[] = [];
  private inUse: Set<T> = new Set();
  private createFn: () => T;
  private resetFn: (obj: T) => void;
  private maxSize: number;

  constructor(
    createFn: () => T,
    resetFn: (obj: T) => void = () => {},
    maxSize: number = 1000
  ) {
    this.createFn = createFn;
    this.resetFn = resetFn;
    this.maxSize = maxSize;
  }

  acquire(): T {
    let obj: T;
    if (this.available.length > 0) {
      obj = this.available.pop()!;
    } else {
      obj = this.createFn();
    }
    this.inUse.add(obj);
    return obj;
  }

  release(obj: T): void {
    if (this.inUse.delete(obj)) {
      this.resetFn(obj);
      if (this.available.length < this.maxSize) {
        this.available.push(obj);
      }
    }
  }

  releaseAll(): void {
    for (const obj of this.inUse) {
      this.resetFn(obj);
      if (this.available.length < this.maxSize) {
        this.available.push(obj);
      }
    }
    this.inUse.clear();
  }

  getSize(): number {
    return this.available.length + this.inUse.size;
  }

  getInUseCount(): number {
    return this.inUse.size;
  }
}

// 乘客视觉对象池
interface PassengerVisual {
  id: string;
  x: number;
  y: number;
  targetFloor: number;
  state: 'waiting' | 'boarding' | 'travelling' | 'arrived';
}

export const passengerPool = new ObjectPool<PassengerVisual>(
  () => ({
    id: '',
    x: 0,
    y: 0,
    targetFloor: 1,
    state: 'waiting',
  }),
  (obj) => {
    obj.id = '';
    obj.x = 0;
    obj.y = 0;
    obj.targetFloor = 1;
    obj.state = 'waiting';
  },
  500
);

// 矩形对象池
export const rectPool = new ObjectPool<Rect>(
  () => ({ x: 0, y: 0, w: 0, h: 0 }),
  (obj) => {
    obj.x = 0;
    obj.y = 0;
    obj.w = 0;
    obj.h = 0;
  },
  200
);

// ============================================================================
// Optimized Renderer
// ============================================================================

export class OptimizedRenderer {
  // 主画布
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;

  // 离屏Canvas - 缓存静态元素
  private staticCanvas: HTMLCanvasElement | null = null;
  private staticCtx: CanvasRenderingContext2D | null = null;

  // 离屏Canvas - 动态元素
  private dynamicCanvas: HTMLCanvasElement | null = null;
  private dynamicCtx: CanvasRenderingContext2D | null = null;

  // 脏矩形列表
  private dirtyRects: Rect[] = [];

  // 布局缓存
  private cachedLayout: CachedLayout | null = null;
  private lastSnapshot: SimulationSnapshot | null = null;

  // 配置
  private config: VisualConfig | null = null;
  private dpr: number = 1;

  // 统计
  private frameCount = 0;
  private lastStatsTime = 0;
  private renderTime = 0;

  constructor() {
    this.dpr = window.devicePixelRatio || 1;
  }

  /**
   * 初始化渲染器
   */
  initialize(canvas: HTMLCanvasElement, config: VisualConfig): void {
    this.canvas = canvas;
    this.config = config;
    this.dpr = window.devicePixelRatio || 1;

    // 获取主上下文
    const ctx = canvas.getContext('2d', {
      alpha: false, // 不透明背景，优化性能
      desynchronized: true, // 减少延迟
    });
    if (!ctx) {
      throw new Error('Failed to get canvas context');
    }
    this.ctx = ctx;

    // 创建离屏Canvas
    this.createOffscreenCanvases(config.canvasWidth, config.canvasHeight);

    // 设置画布大小
    this.resize(config.canvasWidth, config.canvasHeight);
  }

  /**
   * 创建离屏Canvas
   */
  private createOffscreenCanvases(width: number, height: number): void {
    // 静态元素缓存Canvas
    this.staticCanvas = document.createElement('canvas');
    this.staticCanvas.width = width * this.dpr;
    this.staticCanvas.height = height * this.dpr;
    this.staticCtx = this.staticCanvas.getContext('2d', {
      alpha: false,
    });

    // 动态元素Canvas
    this.dynamicCanvas = document.createElement('canvas');
    this.dynamicCanvas.width = width * this.dpr;
    this.dynamicCanvas.height = height * this.dpr;
    this.dynamicCtx = this.dynamicCanvas.getContext('2d', {
      alpha: true,
    });
  }

  /**
   * 调整画布大小
   */
  resize(width: number, height: number): void {
    if (!this.canvas || !this.ctx) return;

    this.canvas.width = width * this.dpr;
    this.canvas.height = height * this.dpr;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;

    this.ctx.scale(this.dpr, this.dpr);

    // 重建离屏Canvas
    if (this.staticCanvas && this.dynamicCanvas) {
      this.staticCanvas.width = width * this.dpr;
      this.staticCanvas.height = height * this.dpr;
      this.dynamicCanvas.width = width * this.dpr;
      this.dynamicCanvas.height = height * this.dpr;

      if (this.staticCtx) this.staticCtx.scale(this.dpr, this.dpr);
      if (this.dynamicCtx) this.dynamicCtx.scale(this.dpr, this.dpr);
    }

    // 清除布局缓存，强制重绘
    this.cachedLayout = null;
    this.markDirty({ x: 0, y: 0, w: width, h: height });
  }

  /**
   * 标记脏矩形区域
   */
  markDirty(rect: Rect): void {
    // 合并重叠的脏矩形
    const merged = this.mergeDirtyRect(rect);
    if (!merged) {
      const pooledRect = rectPool.acquire();
      pooledRect.x = rect.x;
      pooledRect.y = rect.y;
      pooledRect.w = rect.w;
      pooledRect.h = rect.h;
      this.dirtyRects.push(pooledRect);
    }
  }

  /**
   * 尝试合并脏矩形
   */
  private mergeDirtyRect(newRect: Rect): boolean {
    for (const rect of this.dirtyRects) {
      // 检查是否重叠
      if (
        rect.x < newRect.x + newRect.w &&
        rect.x + rect.w > newRect.x &&
        rect.y < newRect.y + newRect.h &&
        rect.y + rect.h > newRect.y
      ) {
        // 合并矩形
        const minX = Math.min(rect.x, newRect.x);
        const minY = Math.min(rect.y, newRect.y);
        const maxX = Math.max(rect.x + rect.w, newRect.x + newRect.w);
        const maxY = Math.max(rect.y + rect.h, newRect.y + newRect.h);

        rect.x = minX;
        rect.y = minY;
        rect.w = maxX - minX;
        rect.h = maxY - minY;
        return true;
      }
    }
    return false;
  }

  /**
   * 计算渲染布局
   */
  private calculateLayout(snapshot: SimulationSnapshot | null): CachedLayout {
    if (!this.config) {
      throw new Error('Renderer not initialized');
    }

    const floorCount = snapshot?.building?.config?.floorCount ?? 10;
    const elevatorCount = snapshot?.elevators?.length ?? 2;

    const buildingHeight = floorCount * this.config.floorHeight;
    const floorWidth =
      elevatorCount * this.config.shaftWidth + (elevatorCount + 1) * this.config.elevatorGap;
    const buildingWidth = floorWidth + 200;

    const buildingX = Math.max(50, (this.config.canvasWidth - buildingWidth) / 2);
    const buildingY = Math.max(50, (this.config.canvasHeight - buildingHeight) / 2);

    const shaftX: number[] = [];
    for (let i = 0; i < elevatorCount; i++) {
      shaftX.push(
        buildingX + 100 + this.config.elevatorGap + i * (this.config.shaftWidth + this.config.elevatorGap)
      );
    }

    return {
      buildingX,
      buildingY,
      buildingWidth,
      buildingHeight,
      floorWidth,
      shaftX,
      floorCount,
      elevatorCount,
    };
  }

  /**
   * 渲染静态背景（只执行一次或配置改变时）
   */
  private renderStaticBackground(layout: CachedLayout): void {
    if (!this.staticCtx || !this.config) return;

    const ctx = this.staticCtx;
    const { config } = this;

    // 清空背景
    ctx.fillStyle = config.backgroundColor;
    ctx.fillRect(0, 0, config.canvasWidth, config.canvasHeight);

    // 绘制建筑外框
    ctx.strokeStyle = config.floorBorderColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(layout.buildingX, layout.buildingY, layout.buildingWidth, layout.buildingHeight);

    // 绘制楼层背景（静态部分）
    for (let i = 0; i < layout.floorCount; i++) {
      const y = layout.buildingY + (layout.floorCount - 1 - i) * config.floorHeight;

      // 楼层背景
      ctx.fillStyle = config.floorColor;
      ctx.fillRect(layout.buildingX, y, layout.floorWidth, config.floorHeight);

      // 楼层分隔线
      ctx.strokeStyle = config.floorBorderColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(layout.buildingX, y + config.floorHeight);
      ctx.lineTo(layout.buildingX + layout.floorWidth, y + config.floorHeight);
      ctx.stroke();

      // 楼层号（静态）
      ctx.fillStyle = '#333';
      ctx.font = 'bold 14px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`F${i + 1}`, layout.buildingX + 30, y + config.floorHeight / 2);
    }

    // 绘制电梯井道背景
    ctx.fillStyle = '#f0f0f0';
    for (const x of layout.shaftX) {
      ctx.fillRect(x, layout.buildingY, config.shaftWidth, layout.floorCount * config.floorHeight);
    }
  }

  /**
   * 构建楼层数据
   */
  private buildFloorsFromSnapshot(snapshot: SimulationSnapshot | null): FloorRenderData[] {
    if (!snapshot) return [];

    const floorCount = snapshot.building.config.floorCount;
    const floors: FloorRenderData[] = [];

    for (let i = 1; i <= floorCount; i++) {
      const waitingPassengers = snapshot.passengers.filter(
        (p) => p.status === 'waiting' && Math.round(p.position) === i
      );

      const hasUpRequest = snapshot.building.pendingRequests.some(
        (r) => r.floor === i && r.direction === 'up' && !r.assigned
      );
      const hasDownRequest = snapshot.building.pendingRequests.some(
        (r) => r.floor === i && r.direction === 'down' && !r.assigned
      );

      floors.push({
        floorNumber: i,
        waitingPassengers,
        hasUpRequest,
        hasDownRequest,
      });
    }

    return floors;
  }

  /**
   * 渲染动态元素到离屏Canvas
   */
  private renderDynamicElements(
    snapshot: SimulationSnapshot | null,
    layout: CachedLayout,
    interpolationFactor: number = 0,
    nextSnapshot?: SimulationSnapshot | null
  ): void {
    if (!this.dynamicCtx || !this.config) return;

    const ctx = this.dynamicCtx;

    // 清空动态Canvas
    ctx.clearRect(0, 0, this.config.canvasWidth, this.config.canvasHeight);

    if (!snapshot) return;

    // 渲染楼层动态元素（等待乘客、请求指示）
    const floors = this.buildFloorsFromSnapshot(snapshot);
    floors.forEach((floor, index) => {
      this.renderFloorDynamic(ctx, floor, index, floors.length, layout);
    });

    // 渲染电梯
    snapshot.elevators.forEach((elevator, index) => {
      const nextElevator = nextSnapshot?.elevators[index];
      this.renderElevator(ctx, elevator as ElevatorSnapshot, index, layout, interpolationFactor, nextElevator as ElevatorSnapshot);
    });

    // 渲染统计信息
    this.renderStats(ctx, snapshot, layout);
  }

  /**
   * 渲染楼层动态元素
   */
  private renderFloorDynamic(
    ctx: CanvasRenderingContext2D,
    floor: FloorRenderData,
    index: number,
    totalFloors: number,
    layout: CachedLayout
  ): void {
    if (!this.config) return;

    const { config } = this;
    const y = layout.buildingY + (totalFloors - 1 - index) * config.floorHeight;

    // 绘制上下行请求指示
    if (floor.hasUpRequest) {
      ctx.fillStyle = '#4caf50';
      ctx.beginPath();
      ctx.moveTo(layout.buildingX + 55, y + config.floorHeight / 2 - 5);
      ctx.lineTo(layout.buildingX + 60, y + config.floorHeight / 2 - 10);
      ctx.lineTo(layout.buildingX + 65, y + config.floorHeight / 2 - 5);
      ctx.fill();
    }

    if (floor.hasDownRequest) {
      ctx.fillStyle = '#f44336';
      ctx.beginPath();
      ctx.moveTo(layout.buildingX + 55, y + config.floorHeight / 2 + 5);
      ctx.lineTo(layout.buildingX + 60, y + config.floorHeight / 2 + 10);
      ctx.lineTo(layout.buildingX + 65, y + config.floorHeight / 2 + 5);
      ctx.fill();
    }

    // 绘制等待乘客
    this.renderWaitingPassengers(ctx, floor, y, config);
  }

  /**
   * 渲染等待的乘客
   */
  private renderWaitingPassengers(
    ctx: CanvasRenderingContext2D,
    floor: FloorRenderData,
    floorY: number,
    config: VisualConfig
  ): void {
    const passengerRadius = 6;
    const maxVisiblePassengers = 8;

    floor.waitingPassengers.slice(0, maxVisiblePassengers).forEach((passenger, index) => {
      const x = 80 + index * 15;
      const y = floorY + config.floorHeight / 2;

      ctx.fillStyle = config.passengerColor;
      ctx.beginPath();
      ctx.arc(x, y, passengerRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 8px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(passenger.targetFloor), x, y);
    });

    if (floor.waitingPassengers.length > maxVisiblePassengers) {
      const x = 80 + maxVisiblePassengers * 15;
      const y = floorY + config.floorHeight / 2;
      ctx.fillStyle = '#666';
      ctx.font = 'bold 10px Arial';
      ctx.fillText(`+${floor.waitingPassengers.length - maxVisiblePassengers}`, x, y);
    }
  }

  /**
   * 渲染电梯
   */
  private renderElevator(
    ctx: CanvasRenderingContext2D,
    elevator: ElevatorSnapshot,
    index: number,
    layout: CachedLayout,
    interpolationFactor: number = 0,
    nextElevator?: ElevatorSnapshot
  ): void {
    if (!this.config) return;

    const { config } = this;
    const shaftX = layout.shaftX[index];

    // 计算插值位置
    let currentPosition = elevator.position;
    let nextPosition = nextElevator?.position ?? currentPosition;
    let displayPosition = currentPosition;

    if (nextElevator && nextElevator.position !== currentPosition) {
      displayPosition = currentPosition + (nextPosition - currentPosition) * interpolationFactor;
    }

    // 门状态插值
    let doorState = elevator.doorState;
    if (nextElevator && nextElevator.doorState !== elevator.doorState) {
      doorState = elevator.doorState + (nextElevator.doorState - elevator.doorState) * interpolationFactor;
    }

    const y =
      layout.buildingY +
      (layout.floorCount - displayPosition) * config.floorHeight +
      (config.floorHeight - config.floorHeight * 0.8) / 2;

    const elevatorHeight = config.floorHeight * 0.8;

    // 绘制电梯主体
    ctx.fillStyle = config.elevatorColor;
    ctx.fillRect(shaftX + 5, y, config.elevatorWidth, elevatorHeight);

    // 绘制电梯边框
    ctx.strokeStyle = config.elevatorBorderColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(shaftX + 5, y, config.elevatorWidth, elevatorHeight);

    // 绘制电梯门
    const doorWidth = config.elevatorWidth - 10;
    const openWidth = doorWidth * doorState * 0.5;

    ctx.fillStyle = config.doorColor;
    // 左门
    ctx.fillRect(shaftX + 10, y + 5, doorWidth / 2 - openWidth, elevatorHeight - 10);
    // 右门
    ctx.fillRect(
      shaftX + 10 + doorWidth / 2 + openWidth,
      y + 5,
      doorWidth / 2 - openWidth,
      elevatorHeight - 10
    );

    // 绘制电梯内乘客
    this.renderElevatorPassengers(ctx, elevator, shaftX + 5, y, config, doorState);

    // 绘制电梯状态指示
    this.renderElevatorStatus(ctx, elevator, shaftX + 5, y, config);
  }

  /**
   * 渲染电梯内的乘客
   */
  private renderElevatorPassengers(
    ctx: CanvasRenderingContext2D,
    elevator: ElevatorSnapshot,
    elevatorX: number,
    elevatorY: number,
    config: VisualConfig,
    doorState: number
  ): void {
    const passengerRadius = 5;
    const maxVisiblePassengers = 6;

    const visibility = 0.3 + doorState * 0.7;
    ctx.globalAlpha = visibility;

    for (let i = 0; i < Math.min(elevator.passengerCount, maxVisiblePassengers); i++) {
      const x = elevatorX + 10 + (i % 3) * 12;
      const y = elevatorY + 15 + Math.floor(i / 3) * 12;

      ctx.fillStyle = config.passengerColor;
      ctx.beginPath();
      ctx.arc(x, y, passengerRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;

    if (elevator.passengerCount > maxVisiblePassengers) {
      ctx.fillStyle = '#333';
      ctx.font = 'bold 8px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(
        `+${elevator.passengerCount - maxVisiblePassengers}`,
        elevatorX + config.elevatorWidth / 2,
        elevatorY + config.floorHeight * 0.4
      );
    }
  }

  /**
   * 渲染电梯状态指示
   */
  private renderElevatorStatus(
    ctx: CanvasRenderingContext2D,
    elevator: ElevatorSnapshot,
    elevatorX: number,
    elevatorY: number,
    config: VisualConfig
  ): void {
    const statusColors: Record<string, string> = {
      idle: '#888',
      moving: '#4caf50',
      loading: '#ff9800',
      unloading: '#2196f3',
    };

    const statusColor = statusColors[elevator.status] || '#888';

    // 状态指示灯
    ctx.fillStyle = statusColor;
    ctx.beginPath();
    ctx.arc(
      elevatorX + config.elevatorWidth / 2,
      elevatorY - 8,
      4,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // 方向指示
    if (elevator.direction !== 'idle') {
      ctx.fillStyle = '#333';
      ctx.font = 'bold 12px Arial';
      ctx.textAlign = 'center';
      const directionSymbol = elevator.direction === 'up' ? '▲' : '▼';
      ctx.fillText(
        directionSymbol,
        elevatorX + config.elevatorWidth / 2,
        elevatorY + config.floorHeight * 0.5
      );
    }

    // 目标楼层
    if (elevator.targetFloors.length > 0) {
      ctx.fillStyle = '#333';
      ctx.font = 'bold 10px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(
        `→${elevator.targetFloors[0]}`,
        elevatorX + config.elevatorWidth / 2,
        elevatorY + config.floorHeight * 0.65
      );
    }
  }

  /**
   * 渲染统计信息
   */
  private renderStats(
    ctx: CanvasRenderingContext2D,
    snapshot: SimulationSnapshot | null,
    _layout: CachedLayout
  ): void {
    if (!snapshot || !this.config) return;

    const statsX = this.config.canvasWidth - 200;
    const statsY = 20;

    // 绘制统计面板背景
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.fillRect(statsX - 10, statsY - 10, 190, 130);
    ctx.strokeStyle = '#ddd';
    ctx.lineWidth = 1;
    ctx.strokeRect(statsX - 10, statsY - 10, 190, 130);

    // 绘制统计信息
    ctx.fillStyle = '#333';
    ctx.font = '12px Arial';
    ctx.textAlign = 'left';

    ctx.fillText(`Step: ${snapshot.timestamp}`, statsX, statsY + 15);
    ctx.fillText(
      `Passengers: ${snapshot.stats.completedPassengers}/${snapshot.stats.totalPassengers}`,
      statsX,
      statsY + 35
    );

    const waitingCount = snapshot.passengers.filter(
      (p) => p.status === 'waiting' || p.status === 'boarding'
    ).length;
    ctx.fillText(`Waiting: ${waitingCount}`, statsX, statsY + 55);

    const inElevatorCount = snapshot.elevators.reduce(
      (sum, elevator) => sum + elevator.passengerCount,
      0
    );
    ctx.fillText(`In Elevator: ${inElevatorCount}`, statsX, statsY + 75);
    ctx.fillText(`Avg Wait: ${snapshot.stats.averageWaitTime.toFixed(1)}s`, statsX, statsY + 95);
    ctx.fillText(`Energy: ${Math.round(snapshot.stats.totalEnergy)}`, statsX, statsY + 115);
  }

  /**
   * 检测哪些区域需要重绘
   */
  private detectDirtyRegions(
    prevSnapshot: SimulationSnapshot | null,
    currSnapshot: SimulationSnapshot | null,
    layout: CachedLayout
  ): void {
    if (!this.config) return;

    if (!prevSnapshot || !currSnapshot) {
      // 首次渲染，标记整个画布
      this.markDirty({ x: 0, y: 0, w: this.config.canvasWidth, h: this.config.canvasHeight });
      return;
    }

    const { config } = this;

    // 检查每个电梯的位置变化
    currSnapshot.elevators.forEach((elevator, index) => {
      const prevElevator = prevSnapshot.elevators[index];
      if (!prevElevator) return;

      const shaftX = layout.shaftX[index];
      const elevatorHeight = config.floorHeight * 0.8;

      // 如果位置或门状态变化，标记电梯区域为脏
      if (
        elevator.position !== prevElevator.position ||
        elevator.doorState !== prevElevator.doorState ||
        elevator.passengerCount !== prevElevator.passengerCount
      ) {
        const prevY =
          layout.buildingY +
          (layout.floorCount - prevElevator.position) * config.floorHeight +
          (config.floorHeight - elevatorHeight) / 2;
        const currY =
          layout.buildingY +
          (layout.floorCount - elevator.position) * config.floorHeight +
          (config.floorHeight - elevatorHeight) / 2;

        // 标记前后位置都需要重绘
        this.markDirty({
          x: shaftX,
          y: Math.min(prevY, currY) - 20,
          w: config.shaftWidth,
          h: Math.abs(currY - prevY) + elevatorHeight + 40,
        });
      }
    });

    // 检查楼层乘客变化
    const floors = this.buildFloorsFromSnapshot(currSnapshot);
    const prevFloors = this.buildFloorsFromSnapshot(prevSnapshot);

    floors.forEach((floor, index) => {
      const prevFloor = prevFloors[index];
      if (!prevFloor) return;

      if (
        floor.waitingPassengers.length !== prevFloor.waitingPassengers.length ||
        floor.hasUpRequest !== prevFloor.hasUpRequest ||
        floor.hasDownRequest !== prevFloor.hasDownRequest
      ) {
        const y = layout.buildingY + (layout.floorCount - 1 - index) * config.floorHeight;
        this.markDirty({
          x: layout.buildingX,
          y,
          w: 150,
          h: config.floorHeight,
        });
      }
    });

    // 统计信息区域总是需要更新
    this.markDirty({
      x: config.canvasWidth - 210,
      y: 10,
      w: 200,
      h: 150,
    });
  }

  /**
   * 主渲染函数
   */
  render(options: RenderOptions): void {
    const startTime = performance.now();

    if (!this.ctx || !this.canvas || !this.config) {
      console.error('Renderer not initialized');
      return;
    }

    const { snapshot, interpolationFactor = 0, nextSnapshot } = options;

    // 计算布局
    const layout = this.calculateLayout(snapshot);

    // 检查是否需要重新渲染静态背景
    const needsStaticRedraw =
      !this.cachedLayout ||
      this.cachedLayout.floorCount !== layout.floorCount ||
      this.cachedLayout.elevatorCount !== layout.elevatorCount;

    if (needsStaticRedraw) {
      this.renderStaticBackground(layout);
      this.cachedLayout = layout;
      // 标记整个画布为脏
      this.markDirty({ x: 0, y: 0, w: this.config.canvasWidth, h: this.config.canvasHeight });
    }

    // 检测脏区域
    this.detectDirtyRegions(this.lastSnapshot, snapshot, layout);

    // 如果没有脏矩形，跳过渲染
    if (this.dirtyRects.length === 0) {
      return;
    }

    // 渲染动态元素到离屏Canvas
    this.renderDynamicElements(snapshot, layout, interpolationFactor, nextSnapshot);

    // 合成到主画布（只更新脏矩形区域）
    this.compositeToMain();

    // 保存当前快照
    this.lastSnapshot = snapshot;

    // 更新统计
    this.renderTime = performance.now() - startTime;
    this.frameCount++;

    // 每秒输出一次统计
    const now = performance.now();
    if (now - this.lastStatsTime >= 1000) {
      this.lastStatsTime = now;
      this.frameCount = 0;
    }
  }

  /**
   * 合成到主画布
   */
  private compositeToMain(): void {
    if (!this.ctx || !this.staticCanvas || !this.dynamicCanvas) return;

    // 如果没有脏矩形，全量合成
    if (this.dirtyRects.length === 0) {
      this.ctx.drawImage(this.staticCanvas, 0, 0);
      this.ctx.drawImage(this.dynamicCanvas, 0, 0);
      return;
    }

    // 只合成脏矩形区域
    for (const rect of this.dirtyRects) {
      // 清除区域
      this.ctx.clearRect(rect.x * this.dpr, rect.y * this.dpr, rect.w * this.dpr, rect.h * this.dpr);

      // 绘制静态背景
      this.ctx.drawImage(
        this.staticCanvas,
        rect.x * this.dpr,
        rect.y * this.dpr,
        rect.w * this.dpr,
        rect.h * this.dpr,
        rect.x,
        rect.y,
        rect.w,
        rect.h
      );

      // 绘制动态元素
      this.ctx.drawImage(
        this.dynamicCanvas,
        rect.x * this.dpr,
        rect.y * this.dpr,
        rect.w * this.dpr,
        rect.h * this.dpr,
        rect.x,
        rect.y,
        rect.w,
        rect.h
      );
    }

    // 释放脏矩形对象
    for (const rect of this.dirtyRects) {
      rectPool.release(rect);
    }
    this.dirtyRects = [];
  }

  /**
   * 获取渲染统计
   */
  getStats(): {
    frameCount: number;
    renderTime: number;
    poolSize: number;
    poolInUse: number;
    dirtyRects: number;
  } {
    return {
      frameCount: this.frameCount,
      renderTime: this.renderTime,
      poolSize: passengerPool.getSize() + rectPool.getSize(),
      poolInUse: passengerPool.getInUseCount() + rectPool.getInUseCount(),
      dirtyRects: this.dirtyRects.length,
    };
  }

  /**
   * 销毁渲染器
   */
  destroy(): void {
    // 释放所有池化对象
    passengerPool.releaseAll();
    rectPool.releaseAll();

    // 清理Canvas引用
    this.canvas = null;
    this.ctx = null;
    this.staticCanvas = null;
    this.staticCtx = null;
    this.dynamicCanvas = null;
    this.dynamicCtx = null;
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

export const optimizedRenderer = new OptimizedRenderer();

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * 调整画布大小（兼容旧接口）
 */
export function resizeCanvas(
  canvas: HTMLCanvasElement,
  container: HTMLElement,
  config: VisualConfig
): void {
  const rect = container.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;

  canvas.width = config.canvasWidth * dpr;
  canvas.height = config.canvasHeight * dpr;
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;

  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(dpr, dpr);
  }
}

/**
 * 渲染函数（兼容旧接口）
 */
export function render(
  canvas: HTMLCanvasElement,
  options: RenderOptions,
  config: VisualConfig
): void {
  // 如果渲染器未初始化或画布不同，重新初始化
  if (!optimizedRenderer['canvas'] || optimizedRenderer['canvas'] !== canvas) {
    optimizedRenderer.initialize(canvas, config);
  }

  optimizedRenderer.render(options);
}
