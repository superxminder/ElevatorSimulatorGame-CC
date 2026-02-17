/**
 * 乘客可视化增强
 * 提供不同状态的颜色、堆叠效果和数字气泡显示
 */

import type { RenderContext } from './canvasRenderer';
import type { PassengerSnapshot } from '../types/simulation';

// 乘客状态颜色配置
export interface PassengerColorConfig {
  // 等待中 - 白色
  waiting: string;
  // 等待时间长 - 橙色到红色渐变
  waitingLong: string[];
  // 乘坐中 - 青色
  riding: string;
  // 已到达 - 绿色（渐隐）
  arrived: string;
}

// 默认颜色配置
export const defaultPassengerColors: PassengerColorConfig = {
  waiting: '#ffffff',
  waitingLong: ['#ff9800', '#ff5722', '#f44336', '#d32f2f', '#b71c1c'],
  riding: '#00e5ff',
  arrived: '#4caf50',
};

// 乘客方向颜色：上楼红色，下楼绿色
export const passengerDirectionColors = {
  up: '#f44336',    // 红色 - 上楼
  down: '#4caf50',  // 绿色 - 下楼
};

// 乘客渲染配置
export interface PassengerRenderConfig {
  // 最大可见乘客数（堆叠效果）
  maxVisiblePassengers: number;
  // 乘客圆圈半径
  passengerRadius: number;
  // 堆叠偏移量
  stackOffset: number;
  // 长等待阈值（秒）
  longWaitThreshold: number;
  // 显示数字气泡的最小乘客数
  minCountForBubble: number;
}

// 默认渲染配置
export const defaultPassengerRenderConfig: PassengerRenderConfig = {
  maxVisiblePassengers: 5,
  passengerRadius: 7,
  stackOffset: 3,
  longWaitThreshold: 60, // 60 seconds
  minCountForBubble: 6,
};

// 已到达乘客的渐隐效果
interface FadingPassenger {
  id: string;
  floor: number;
  startTime: number;
  x: number;
  y: number;
}

const fadingPassengers: FadingPassenger[] = [];

/**
 * 根据等待时间计算颜色
 * @param waitTime - 等待时间（秒）
 * @param threshold - 长等待阈值（秒）
 * @returns 颜色字符串
 */
export function getPassengerColorByWaitTime(
  waitTime: number,
  threshold: number = defaultPassengerRenderConfig.longWaitThreshold
): string {
  if (waitTime < threshold * 0.5) {
    return defaultPassengerColors.waiting;
  }

  // 计算渐变比例
  const ratio = Math.min((waitTime - threshold * 0.5) / (threshold * 0.5), 1);
  const colorIndex = Math.floor(ratio * (defaultPassengerColors.waitingLong.length - 1));

  return defaultPassengerColors.waitingLong[Math.min(colorIndex, defaultPassengerColors.waitingLong.length - 1)];
}

/**
 * 获取乘客方向（上楼/下楼）
 * @param passenger - 乘客快照
 * @returns 方向 'up' | 'down' | null
 */
export function getPassengerDirection(passenger: PassengerSnapshot): 'up' | 'down' | null {
  if (passenger.targetFloor > passenger.position) {
    return 'up';
  } else if (passenger.targetFloor < passenger.position) {
    return 'down';
  }
  return null;
}

/**
 * 根据乘客状态获取颜色
 * 等待中的乘客根据方向显示不同颜色：上楼红色，下楼绿色
 * @param passenger - 乘客快照
 * @returns 颜色字符串
 */
export function getPassengerColor(passenger: PassengerSnapshot): string {
  switch (passenger.status) {
    case 'waiting':
      // 根据方向显示颜色：上楼红色，下楼绿色
      const direction = getPassengerDirection(passenger);
      if (direction === 'up') {
        return passengerDirectionColors.up;
      } else if (direction === 'down') {
        return passengerDirectionColors.down;
      }
      return defaultPassengerColors.waiting;
    case 'boarding':
    case 'in-elevator':
      return defaultPassengerColors.riding;
    case 'alighting':
    case 'completed':
      return defaultPassengerColors.arrived;
    default:
      return defaultPassengerColors.waiting;
  }
}

/**
 * 获取乘客状态描述
 * @param passenger - 乘客快照
 * @returns 状态描述
 */
export function getPassengerStatusText(passenger: PassengerSnapshot): string {
  switch (passenger.status) {
    case 'waiting':
      if (passenger.waitTime > defaultPassengerRenderConfig.longWaitThreshold) {
        return `等待 ${Math.floor(passenger.waitTime)}s`;
      }
      return '等待中';
    case 'boarding':
      return '进入电梯';
    case 'in-elevator':
      return '乘坐中';
    case 'alighting':
      return '离开电梯';
    case 'completed':
      return '已到达';
    default:
      return '';
  }
}

/**
 * 渲染等待乘客（带堆叠效果）
 * @param ctx - 渲染上下文
 * @param passengers - 乘客列表
 * @param startX - 起始 X 坐标
 * @param centerY - 中心 Y 坐标
 * @param config - 渲染配置
 */
export function renderWaitingPassengersStacked(
  ctx: RenderContext,
  passengers: PassengerSnapshot[],
  startX: number,
  centerY: number,
  config: PassengerRenderConfig = defaultPassengerRenderConfig
): void {
  const { ctx: context } = ctx;
  const visibleCount = Math.min(passengers.length, config.maxVisiblePassengers);

  // 渲染堆叠的乘客圆圈
  for (let i = 0; i < visibleCount; i++) {
    const passenger = passengers[i];
    const x = startX + i * (config.passengerRadius * 2 + 4);
    const y = centerY;

    // 堆叠效果 - 后面的乘客稍微偏移
    const stackOffset = (visibleCount - 1 - i) * config.stackOffset;

    // 获取颜色
    const color = getPassengerColor(passenger);

    // 绘制阴影
    context.beginPath();
    context.arc(x + 2, y + 2 + stackOffset, config.passengerRadius, 0, Math.PI * 2);
    context.fillStyle = 'rgba(0, 0, 0, 0.3)';
    context.fill();

    // 绘制乘客圆圈
    context.beginPath();
    context.arc(x, y + stackOffset, config.passengerRadius, 0, Math.PI * 2);
    context.fillStyle = color;
    context.fill();

    // 绘制边框
    context.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    context.lineWidth = 1;
    context.stroke();

    // 绘制目标楼层
    context.fillStyle = '#000';
    context.font = `bold ${config.passengerRadius + 2}px Arial`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(String(passenger.targetFloor), x, y + stackOffset);

    // 如果是长等待，添加警告效果
    if (passenger.status === 'waiting' && passenger.waitTime > config.longWaitThreshold) {
      // 脉冲效果
      const pulse = Math.sin(performance.now() / 200) * 0.3 + 0.7;
      context.beginPath();
      context.arc(x, y + stackOffset, config.passengerRadius + 3, 0, Math.PI * 2);
      context.strokeStyle = `rgba(255, 0, 0, ${pulse})`;
      context.lineWidth = 2;
      context.stroke();
    }
  }

  // 如果乘客超过最大可见数，显示数字气泡
  if (passengers.length > config.minCountForBubble) {
    const bubbleX = startX + visibleCount * (config.passengerRadius * 2 + 4);
    const bubbleY = centerY;

    renderPassengerCountBubble(context, passengers.length - visibleCount, bubbleX, bubbleY);
  }
}

/**
 * 渲染乘客数量气泡
 * @param ctx - Canvas 上下文
 * @param count - 乘客数量
 * @param x - X 坐标
 * @param y - Y 坐标
 */
export function renderPassengerCountBubble(
  ctx: CanvasRenderingContext2D,
  count: number,
  x: number,
  y: number
): void {
  const radius = 12;

  // 气泡背景
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#ff5722';
  ctx.fill();

  // 气泡边框
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 数字
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`+${count}`, x, y);
}

/**
 * 渲染电梯内的乘客
 * @param ctx - 渲染上下文
 * @param passengerCount - 乘客数量
 * @param elevatorX - 电梯 X 坐标
 * @param elevatorY - 电梯 Y 坐标
 * @param elevatorWidth - 电梯宽度
 * @param elevatorHeight - 电梯高度
 * @param doorState - 门状态 (0-1)
 * @param config - 渲染配置
 */
export function renderElevatorPassengersEnhanced(
  ctx: RenderContext,
  passengerCount: number,
  elevatorX: number,
  elevatorY: number,
  elevatorWidth: number,
  elevatorHeight: number,
  doorState: number,
  _config?: PassengerRenderConfig
): void {
  const { ctx: context } = ctx;

  if (passengerCount === 0) return;

  // 根据门的开启程度调整可见性
  const visibility = 0.2 + doorState * 0.8;
  context.save();
  context.globalAlpha = visibility;

  const maxVisible = 6;
  const visibleCount = Math.min(passengerCount, maxVisible);

  // 计算乘客排列
  const cols = 3;
  const rows = 2;
  const spacingX = (elevatorWidth - 20) / cols;
  const spacingY = (elevatorHeight - 20) / rows;

  for (let i = 0; i < visibleCount; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);

    const x = elevatorX + 10 + col * spacingX + spacingX / 2;
    const y = elevatorY + 10 + row * spacingY + spacingY / 2;

    // 绘制乘客（青色表示乘坐中）
    context.beginPath();
    context.arc(x, y, 5, 0, Math.PI * 2);
    context.fillStyle = defaultPassengerColors.riding;
    context.fill();

    // 发光效果
    context.shadowColor = defaultPassengerColors.riding;
    context.shadowBlur = 5;
    context.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    context.lineWidth = 1;
    context.stroke();
    context.shadowBlur = 0;
  }

  // 显示更多乘客指示
  if (passengerCount > maxVisible) {
    renderPassengerCountBubble(
      context,
      passengerCount - maxVisible,
      elevatorX + elevatorWidth / 2,
      elevatorY + elevatorHeight / 2
    );
  }

  context.restore();
}

/**
 * 添加渐隐的已到达乘客
 * @param passengerId - 乘客 ID
 * @param floor - 楼层
 * @param x - X 坐标
 * @param y - Y 坐标
 */
export function addFadingPassenger(
  passengerId: string,
  floor: number,
  x: number,
  y: number
): void {
  fadingPassengers.push({
    id: passengerId,
    floor,
    startTime: performance.now(),
    x,
    y,
  });
}

/**
 * 渲染渐隐的已到达乘客
 * @param ctx - 渲染上下文
 * @param duration - 渐隐持续时间（毫秒）
 */
export function renderFadingPassengers(
  ctx: RenderContext,
  duration: number = 2000
): void {
  const { ctx: context } = ctx;
  const now = performance.now();

  for (let i = fadingPassengers.length - 1; i >= 0; i--) {
    const fp = fadingPassengers[i];
    const elapsed = now - fp.startTime;

    if (elapsed > duration) {
      fadingPassengers.splice(i, 1);
      continue;
    }

    const progress = elapsed / duration;
    const alpha = 1 - progress;
    const yOffset = -progress * 30; // 向上飘动

    context.save();
    context.globalAlpha = alpha;

    // 绘制绿色圆圈
    context.beginPath();
    context.arc(fp.x, fp.y + yOffset, 7, 0, Math.PI * 2);
    context.fillStyle = defaultPassengerColors.arrived;
    context.fill();

    // 对勾标记
    context.strokeStyle = '#fff';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(fp.x - 3, fp.y + yOffset);
    context.lineTo(fp.x, fp.y + yOffset + 3);
    context.lineTo(fp.x + 4, fp.y + yOffset - 4);
    context.stroke();

    context.restore();
  }
}

/**
 * 渲染等待时间指示器
 * @param ctx - 渲染上下文
 * @param waitTime - 等待时间（秒）
 * @param x - X 坐标
 * @param y - Y 坐标
 */
export function renderWaitTimeIndicator(
  ctx: RenderContext,
  waitTime: number,
  x: number,
  y: number
): void {
  const { ctx: context } = ctx;

  // 只有等待时间较长时才显示
  if (waitTime < 30) return;

  const alpha = Math.min(waitTime / 120, 1); // 最大透明度在 120 秒
  const color = getPassengerColorByWaitTime(waitTime);

  context.save();

  // 绘制时间指示器背景
  context.fillStyle = color + Math.round(alpha * 200).toString(16).padStart(2, '0');
  context.beginPath();
  context.roundRect(x - 15, y - 25, 30, 16, 4);
  context.fill();

  // 时间文字
  context.fillStyle = '#fff';
  context.font = 'bold 9px Arial';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(`${Math.floor(waitTime)}s`, x, y - 17);

  context.restore();
}

/**
 * 渲染乘客图例
 * @param ctx - 渲染上下文
 * @param x - X 坐标
 * @param y - Y 坐标
 */
export function renderPassengerLegend(
  ctx: RenderContext,
  x: number,
  y: number
): void {
  const { ctx: context } = ctx;
  const items = [
    { color: passengerDirectionColors.up, label: '等待中(上楼)' },
    { color: passengerDirectionColors.down, label: '等待中(下楼)' },
    { color: defaultPassengerColors.riding, label: '乘坐中' },
    { color: defaultPassengerColors.arrived, label: '已到达' },
  ];

  context.save();

  items.forEach((item, index) => {
    const itemY = y + index * 20;

    // 颜色圆点
    context.beginPath();
    context.arc(x, itemY, 6, 0, Math.PI * 2);
    context.fillStyle = item.color;
    context.fill();

    // 标签
    context.fillStyle = '#333';
    context.font = '12px Arial';
    context.textAlign = 'left';
    context.textBaseline = 'middle';
    context.fillText(item.label, x + 12, itemY);
  });

  context.restore();
}

/**
 * 清除所有渐隐乘客
 */
export function clearFadingPassengers(): void {
  fadingPassengers.length = 0;
}

/**
 * 获取等待乘客统计
 * @param passengers - 乘客列表
 * @returns 统计信息
 */
export function getPassengerStats(passengers: PassengerSnapshot[]): {
  total: number;
  waiting: number;
  waitingLong: number;
  riding: number;
  arrived: number;
} {
  return {
    total: passengers.length,
    waiting: passengers.filter((p) => p.status === 'waiting').length,
    waitingLong: passengers.filter(
      (p) => p.status === 'waiting' && p.waitTime > defaultPassengerRenderConfig.longWaitThreshold
    ).length,
    riding: passengers.filter((p) => p.status === 'boarding' || p.status === 'in-elevator').length,
    arrived: passengers.filter((p) => p.status === 'alighting' || p.status === 'completed').length,
  };
}
