/**
 * Canvas 渲染逻辑
 * 渲染层只读取模拟快照，不修改模拟状态
 * 动画不影响模拟逻辑
 */

import type { SimulationSnapshot } from '@elevator-simulator/simulation-engine';
import type { VisualConfig } from '../types/config';
import type { ElevatorSnapshot, PassengerSnapshot } from '../types/simulation';
import {
  interpolateElevatorPosition,
  interpolateDoorState,
  renderArrivalPulses,
  renderElevatorGlow,
  Easing,
} from './elevator-animation';
import {
  renderWaitingPassengersStacked,
  renderElevatorPassengersEnhanced,
} from './passenger-renderer';

// 渲染上下文
export interface RenderContext {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  config: VisualConfig;
  canvasWidth: number;  // 实际 canvas 宽度
  canvasHeight: number; // 实际 canvas 高度
}

// 渲染选项
export interface RenderOptions {
  snapshot: SimulationSnapshot | null;
  interpolationFactor?: number; // 0-1，用于平滑动画
  nextSnapshot?: SimulationSnapshot | null; // 用于插值
  speed?: number; // 播放速度
  startTimeMinutes?: number; // 模拟开始时间
}

// 楼层数据结构（用于渲染）
interface FloorRenderData {
  floorNumber: number;
  waitingPassengers: PassengerSnapshot[];
  hasUpRequest: boolean;
  hasDownRequest: boolean;
  passengerCount: number; // 该楼层总人数（等待的乘客）
}

/**
 * 计算渲染布局
 * 自动缩放以适应画布，确保所有楼层可见
 * 电梯井和楼层并排在同一个方框内
 */
export function calculateLayout(
  snapshot: SimulationSnapshot | null,
  config: VisualConfig,
  canvasWidth: number,
  canvasHeight: number
): {
  buildingX: number;
  buildingY: number;
  buildingWidth: number;
  buildingHeight: number;
  floorWidth: number;
  floorInfoWidth: number; // 楼层信息区域宽度
  shaftX: number[];
  floorCount: number;
  elevatorCount: number;
  scale: number; // 缩放比例
  offsetY: number; // Y轴偏移
} {
  const floorCount = snapshot?.building?.config?.floorCount ?? 10;
  const elevatorCount = snapshot?.elevators?.length ?? 2;

  const buildingHeight = floorCount * config.floorHeight;
  const floorInfoWidth = 100; // 楼层号、等待乘客等信息区域宽度
  const shaftAreaWidth =
    elevatorCount * config.shaftWidth + (elevatorCount + 1) * config.elevatorGap;
  const floorWidth = floorInfoWidth + shaftAreaWidth; // 楼层信息 + 电梯井区域
  const buildingWidth = floorWidth + 40; // 额外边距

  // 可用画布空间（留出边距）- 使用实际 canvas 尺寸
  const availableWidth = canvasWidth - 100; // 左右各50边距
  const availableHeight = canvasHeight - 180; // 上下边距，留出空间给时钟和统计

  // 计算缩放比例，确保建筑能完整显示
  const scaleX = availableWidth / buildingWidth;
  const scaleY = availableHeight / buildingHeight;
  const scale = Math.min(scaleX, scaleY, 1); // 最大不放大，只缩小

  // 计算居中位置
  const scaledWidth = buildingWidth * scale;
  const scaledHeight = buildingHeight * scale;
  const buildingX = Math.max(50, (canvasWidth - scaledWidth) / 2);
  const buildingY = 80; // 顶部留出空间给时钟显示

  // 计算每个电梯井道的X位置（相对于楼层左侧的偏移）
  const shaftX: number[] = [];
  const shaftStartX = buildingX + floorInfoWidth * scale;
  for (let i = 0; i < elevatorCount; i++) {
    shaftX.push(
      shaftStartX + config.elevatorGap * scale + i * (config.shaftWidth * scale + config.elevatorGap * scale)
    );
  }

  return {
    buildingX,
    buildingY,
    buildingWidth: scaledWidth,
    buildingHeight: scaledHeight,
    floorWidth: floorWidth * scale,
    floorInfoWidth: floorInfoWidth * scale,
    shaftX,
    floorCount,
    elevatorCount,
    scale,
    offsetY: 0,
  };
}

/**
 * 将引擎快照转换为楼层渲染数据
 */
function buildFloorsFromSnapshot(snapshot: SimulationSnapshot | null): FloorRenderData[] {
  if (!snapshot) return [];

  const floorCount = snapshot.building.config.floorCount;
  const floors: FloorRenderData[] = [];

  for (let i = 1; i <= floorCount; i++) {
    // 收集在该楼层等待的乘客
    const waitingPassengers = snapshot.passengers.filter(
      (p) => p.status === 'waiting' && Math.round(p.position) === i
    );

    // 检查是否有上行/下行请求
    const hasUpRequest = snapshot.building.pendingRequests.some(
      (r) => r.floor === i && r.direction === 'up' && !r.assigned
    );
    const hasDownRequest = snapshot.building.pendingRequests.some(
      (r) => r.floor === i && r.direction === 'down' && !r.assigned
    );

    // 计算该楼层总人数（等待的乘客）
    const passengerCount = waitingPassengers.length;

    floors.push({
      floorNumber: i,
      waitingPassengers,
      hasUpRequest,
      hasDownRequest,
      passengerCount,
    });
  }

  return floors;
}

/**
 * 格式化模拟时间为 HH:MM 格式
 */
function formatSimulationTime(timestamp: number, startTimeMinutes: number = 390): string {
  // 假设每步 = 100ms = 0.1秒
  const elapsedSeconds = timestamp * 0.1;
  const elapsedMinutes = Math.floor(elapsedSeconds / 60);
  const currentMinutes = startTimeMinutes + elapsedMinutes;

  const hours = Math.floor(currentMinutes / 60);
  const minutes = currentMinutes % 60;

  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

/**
 * 渲染时钟显示
 */
function renderClock(
  ctx: RenderContext,
  snapshot: SimulationSnapshot | null,
  startTimeMinutes?: number
): void {
  const { ctx: context, width } = ctx;

  const timeStr = snapshot
    ? formatSimulationTime(snapshot.timestamp, startTimeMinutes)
    : '--:--';

  // 绘制时钟背景
  context.fillStyle = 'rgba(0, 0, 0, 0.8)';
  context.fillRect(width / 2 - 60, 10, 120, 40);

  // 绘制时钟边框
  context.strokeStyle = '#00ccff';
  context.lineWidth = 2;
  context.strokeRect(width / 2 - 60, 10, 120, 40);

  // 绘制时间文本
  context.fillStyle = '#00ccff';
  context.font = 'bold 24px monospace';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(timeStr, width / 2, 30);

  // 绘制标签
  context.fillStyle = '#888';
  context.font = '12px Arial';
  context.textAlign = 'center';
  context.fillText('模拟时间', width / 2, 65);
}

/**
 * 渲染速度指示器
 */
function renderSpeedIndicator(ctx: RenderContext, speed: number): void {
  const { ctx: context } = ctx;
  const x = 20;
  const y = 20;

  // 绘制背景
  context.fillStyle = 'rgba(0, 0, 0, 0.7)';
  context.fillRect(x, y, 80, 30);

  // 绘制边框
  context.strokeStyle = speed > 1 ? '#ff9800' : '#4caf50';
  context.lineWidth = 2;
  context.strokeRect(x, y, 80, 30);

  // 绘制速度文本
  context.fillStyle = speed > 1 ? '#ff9800' : '#4caf50';
  context.font = 'bold 16px Arial';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(`${speed.toFixed(1)}x`, x + 40, y + 15);
}

/**
 * 渲染建筑背景（电梯井和楼层在同一个方框内）
 */
function renderBuildingBackground(ctx: RenderContext, layout: ReturnType<typeof calculateLayout>): void {
  const { ctx: context, config } = ctx;
  const { buildingX, buildingY, buildingWidth, buildingHeight } = layout;

  // 清空画布
  context.fillStyle = config.backgroundColor;
  context.fillRect(0, 0, ctx.width, ctx.height);

  // 绘制建筑外框（包含楼层和电梯井的整体外框）
  context.strokeStyle = config.floorBorderColor;
  context.lineWidth = 3;
  context.strokeRect(buildingX, buildingY, buildingWidth, buildingHeight);

  // 绘制建筑内部背景
  context.fillStyle = '#fafafa';
  context.fillRect(buildingX + 1, buildingY + 1, buildingWidth - 2, buildingHeight - 2);
}

/**
 * 渲染楼层（电梯井和楼层并排在同一个方框内）
 */
function renderFloor(
  ctx: RenderContext,
  floor: FloorRenderData,
  index: number,
  totalFloors: number,
  layout: ReturnType<typeof calculateLayout>
): void {
  const { ctx: context, config } = ctx;
  const { floorWidth, floorInfoWidth } = layout;

  // 使用相对Y坐标（因为ctx.translate已经将原点移到了buildingY）
  const y = (totalFloors - 1 - index) * config.floorHeight;

  // 使用相对X坐标（因为ctx.translate已经将原点移到了buildingX）
  const x = 0;

  // 绘制楼层背景（整个楼层区域，包括电梯井）
  context.fillStyle = config.floorColor;
  context.fillRect(x, y, floorWidth, config.floorHeight);

  // 绘制楼层分隔线
  context.strokeStyle = config.floorBorderColor;
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(x, y + config.floorHeight);
  context.lineTo(x + floorWidth, y + config.floorHeight);
  context.stroke();

  // 绘制楼层信息区域背景（左侧区域）
  context.fillStyle = 'rgba(200, 200, 200, 0.3)';
  context.fillRect(x, y, floorInfoWidth, config.floorHeight);

  // 绘制楼层信息区域和电梯井区域的分隔线
  context.strokeStyle = config.floorBorderColor;
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(x + floorInfoWidth, y);
  context.lineTo(x + floorInfoWidth, y + config.floorHeight);
  context.stroke();

  // 绘制楼层号（字体增大3号：从14px到17px）
  context.fillStyle = '#333';
  context.font = 'bold 17px Arial';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(
    `F${floor.floorNumber}`,
    x + 25,
    y + config.floorHeight / 2
  );

  // 绘制上下行请求指示
  if (floor.hasUpRequest) {
    context.fillStyle = '#4caf50';
    context.beginPath();
    context.moveTo(x + 50, y + config.floorHeight / 2 - 5);
    context.lineTo(x + 55, y + config.floorHeight / 2 - 10);
    context.lineTo(x + 60, y + config.floorHeight / 2 - 5);
    context.fill();
  }

  if (floor.hasDownRequest) {
    context.fillStyle = '#f44336';
    context.beginPath();
    context.moveTo(x + 50, y + config.floorHeight / 2 + 5);
    context.lineTo(x + 55, y + config.floorHeight / 2 + 10);
    context.lineTo(x + 60, y + config.floorHeight / 2 + 5);
    context.fill();
  }

  // 绘制等待乘客（使用增强版渲染）
  renderWaitingPassengersStacked(
    ctx,
    floor.waitingPassengers,
    x + 75,
    y + config.floorHeight / 2
  );

  // 绘制该楼层人数统计（字体增大3号：从12px到15px）
  if (floor.passengerCount > 0) {
    context.fillStyle = '#ff5722';
    context.font = 'bold 15px Arial';
    context.textAlign = 'left';
    context.textBaseline = 'middle';
    context.fillText(
      `${floor.passengerCount}人`,
      x + floorInfoWidth - 5,
      y + config.floorHeight / 2
    );
  }
}

/**
 * 渲染电梯
 */
function renderElevator(
  ctx: RenderContext,
  elevator: ElevatorSnapshot,
  shaftX: number,
  floorCount: number,
  _layout: ReturnType<typeof calculateLayout>,
  interpolationFactor: number = 0,
  nextElevator?: ElevatorSnapshot
): void {
  const { ctx: context, config } = ctx;

  // 计算电梯Y位置（支持插值）
  let currentPosition = elevator.position;
  let nextPosition = nextElevator?.position ?? currentPosition;

  // 门动画插值 - 使用更大的系数让门动画更明显
  let doorState = elevator.doorState;
  if (nextElevator && nextElevator.doorState !== elevator.doorState) {
    doorState = interpolateDoorState(
      elevator.doorState,
      nextElevator.doorState,
      interpolationFactor * 0.5 // 增加门动画速度
    );
  }

  // 楼层位置插值（使用平滑插值函数）
  let displayPosition = currentPosition;
  if (nextElevator && nextElevator.position !== currentPosition) {
    displayPosition = interpolateElevatorPosition(
      currentPosition,
      nextPosition,
      interpolationFactor * 0.3, // 适当增加移动平滑度
      3, // 移动速度
      Easing.easeOutExpo
    );
  }

  // 使用相对Y坐标（因为ctx.translate已经将原点移到了buildingY）
  // 电梯Y位置：从底部开始计算，让F1在底部
  const elevatorHeight = config.floorHeight * 0.8;
  const y = (floorCount - displayPosition) * config.floorHeight + (config.floorHeight - elevatorHeight) / 2;

  // 电梯井道背景现在在 renderFloor 中统一绘制，这里不再需要

  // 电梯发光效果（如果正在移动）
  if (elevator.status === 'moving') {
    renderElevatorGlow(
      context,
      shaftX + 5,
      y,
      config.elevatorWidth,
      config.floorHeight * 0.8,
      '#00ffff',
      0.4 + interpolationFactor * 0.3
    );
  }

  // 绘制电梯主体
  context.fillStyle = config.elevatorColor;
  context.fillRect(shaftX + 5, y, config.elevatorWidth, elevatorHeight);

  // 绘制电梯边框
  context.strokeStyle = config.elevatorBorderColor;
  context.lineWidth = 2;
  context.strokeRect(shaftX + 5, y, config.elevatorWidth, elevatorHeight);

  // 绘制电梯门
  const doorWidth = config.elevatorWidth - 10;
  const openWidth = doorWidth * doorState * 0.5;

  // 左门
  context.fillStyle = config.doorColor;
  context.fillRect(shaftX + 10, y + 5, doorWidth / 2 - openWidth, elevatorHeight - 10);

  // 右门
  context.fillRect(
    shaftX + 10 + doorWidth / 2 + openWidth,
    y + 5,
    doorWidth / 2 - openWidth,
    elevatorHeight - 10
  );

  // 绘制电梯内乘客（使用增强版渲染）
  renderElevatorPassengersEnhanced(
    ctx,
    elevator.passengerCount,
    shaftX + 5,
    y,
    config.elevatorWidth,
    elevatorHeight,
    doorState
  );

  // 绘制电梯状态指示
  renderElevatorStatus(ctx, elevator, shaftX + 5, y, config);
}

/**
 * 渲染电梯状态指示
 */
function renderElevatorStatus(
  ctx: RenderContext,
  elevator: ElevatorSnapshot,
  elevatorX: number,
  elevatorY: number,
  config: VisualConfig
): void {
  const { ctx: context } = ctx;

  // 状态颜色映射
  const statusColors: Record<string, string> = {
    idle: '#888',
    moving: '#4caf50',
    loading: '#ff9800',
    unloading: '#2196f3',
  };

  const statusColor = statusColors[elevator.status] || '#888';

  // 绘制状态指示灯
  context.fillStyle = statusColor;
  context.beginPath();
  context.arc(
    elevatorX + config.elevatorWidth / 2,
    elevatorY - 8,
    4,
    0,
    Math.PI * 2
  );
  context.fill();

  // 绘制电梯内乘客数量（在电梯上方显示）
  if (elevator.passengerCount > 0) {
    context.fillStyle = '#ff5722';
    context.font = 'bold 12px Arial';
    context.textAlign = 'center';
    context.textBaseline = 'bottom';
    context.fillText(
      `${elevator.passengerCount}人`,
      elevatorX + config.elevatorWidth / 2,
      elevatorY - 15
    );
  }

  // 绘制方向指示
  if (elevator.direction !== 'idle') {
    context.fillStyle = '#333';
    context.font = 'bold 12px Arial';
    context.textAlign = 'center';
    const directionSymbol = elevator.direction === 'up' ? '▲' : '▼';
    context.fillText(
      directionSymbol,
      elevatorX + config.elevatorWidth / 2,
      elevatorY + config.floorHeight * 0.5
    );
  }

  // 绘制目标楼层
  if (elevator.targetFloors.length > 0) {
    context.fillStyle = '#333';
    context.font = 'bold 10px Arial';
    context.textAlign = 'center';
    context.fillText(
      `→${elevator.targetFloors[0]}`,
      elevatorX + config.elevatorWidth / 2,
      elevatorY + config.floorHeight * 0.65
    );
  }
}

/**
 * 渲染统计信息
 */
function renderStats(
  ctx: RenderContext,
  snapshot: SimulationSnapshot | null
): void {
  if (!snapshot) return;

  const { ctx: context, canvasWidth } = ctx;
  const statsX = canvasWidth - 200;
  const statsY = 20;

  // 绘制统计面板背景
  context.fillStyle = 'rgba(255, 255, 255, 0.95)';
  context.fillRect(statsX - 10, statsY - 10, 190, 130);
  context.strokeStyle = '#ddd';
  context.lineWidth = 1;
  context.strokeRect(statsX - 10, statsY - 10, 190, 130);

  // 绘制统计信息
  context.fillStyle = '#333';
  context.font = '12px Arial';
  context.textAlign = 'left';

  context.fillText(`步数: ${snapshot.timestamp}`, statsX, statsY + 15);
  context.fillText(
    `完成/总数: ${snapshot.stats.completedPassengers}/${snapshot.stats.totalPassengers}`,
    statsX,
    statsY + 35
  );

  // 计算等待中的乘客
  const waitingCount = snapshot.passengers.filter(
    (p) => p.status === 'waiting' || p.status === 'boarding'
  ).length;
  context.fillText(`等待中: ${waitingCount}人`, statsX, statsY + 55);

  // 计算电梯中的乘客
  const inElevatorCount = snapshot.elevators.reduce(
    (sum, elevator) => sum + elevator.passengerCount,
    0
  );
  context.fillText(`电梯内: ${inElevatorCount}人`, statsX, statsY + 75);

  // 平均等待时间
  context.fillText(`平均等待: ${snapshot.stats.averageWaitTime.toFixed(1)}秒`, statsX, statsY + 95);

  // 总能耗
  context.fillText(`能耗: ${Math.round(snapshot.stats.totalEnergy)}`, statsX, statsY + 115);
}

/**
 * 主渲染函数
 */
export function render(
  canvas: HTMLCanvasElement,
  options: RenderOptions,
  config: VisualConfig
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    console.error('Failed to get canvas context');
    return;
  }

  // 获取实际的 canvas 显示尺寸（考虑 DPR）
  const canvasDisplayWidth = canvas.width / (window.devicePixelRatio || 1);
  const canvasDisplayHeight = canvas.height / (window.devicePixelRatio || 1);

  const context: RenderContext = {
    ctx,
    width: canvas.width,
    height: canvas.height,
    config,
    canvasWidth: canvasDisplayWidth,
    canvasHeight: canvasDisplayHeight,
  };

  const { snapshot, interpolationFactor = 0, nextSnapshot, speed = 1, startTimeMinutes } = options;

  // 计算布局（使用实际 canvas 尺寸）
  const layout = calculateLayout(snapshot, config, canvasDisplayWidth, canvasDisplayHeight);

  // 清空并绘制背景
  renderBuildingBackground(context, layout);

  // 绘制时钟（在左上角）
  renderClock(context, snapshot, startTimeMinutes);

  // 绘制速度指示器
  renderSpeedIndicator(context, speed);

  if (!snapshot) {
    // 无数据提示
    ctx.fillStyle = '#666';
    ctx.font = '16px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('暂无模拟数据 - 请配置参数并点击"应用并开始"', context.width / 2, context.height / 2);
    return;
  }

  // 应用缩放
  ctx.save();
  ctx.translate(layout.buildingX, layout.buildingY);
  ctx.scale(layout.scale, layout.scale);

  // 构建楼层数据
  const floors = buildFloorsFromSnapshot(snapshot);

  // 绘制楼层
  floors.forEach((floor, index) => {
    renderFloor(context, floor, index, floors.length, layout);
  });

  // 绘制到达脉冲效果
  renderArrivalPulses(
    ctx,
    0, // 已经在缩放坐标系中
    config.floorHeight,
    layout.shaftX.map(x => (x - layout.buildingX) / layout.scale), // 转换回相对坐标
    config.shaftWidth
  );

  // 绘制电梯
  snapshot.elevators.forEach((elevator, index) => {
    const nextElevator = nextSnapshot?.elevators[index];
    renderElevator(
      context,
      elevator as unknown as ElevatorSnapshot,
      (layout.shaftX[index] - layout.buildingX) / layout.scale, // 转换回相对坐标
      layout.floorCount,
      layout,
      interpolationFactor,
      nextElevator as unknown as ElevatorSnapshot | undefined
    );
  });

  ctx.restore();

  // 绘制统计信息（在缩放外，保持固定大小）
  renderStats(context, snapshot);
}

/**
 * 调整画布大小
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
