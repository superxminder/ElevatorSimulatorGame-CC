/**
 * 电梯动画系统
 * 提供平滑移动插值、门动画状态和到达脉冲效果
 */

// RenderContext type is used implicitly

// 缓动函数类型
export type EasingFunction = (t: number) => number;

// 缓动函数集合
export const Easing = {
  // 线性
  linear: (t: number): number => t,

  // 缓入
  easeIn: (t: number): number => t * t,

  // 缓出
  easeOut: (t: number): number => 1 - (1 - t) * (1 - t),

  // 缓入缓出
  easeInOut: (t: number): number =>
    t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,

  // 指数缓出（用于快速开始，缓慢结束）
  easeOutExpo: (t: number): number => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),

  // 弹性效果
  elastic: (t: number): number => {
    const c4 = (2 * Math.PI) / 3;
    if (t === 0) return 0;
    if (t === 1) return 1;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
  },

  // 弹跳效果
  bounce: (t: number): number => {
    const n1 = 7.5625;
    const d1 = 2.75;
    if (t < 1 / d1) {
      return n1 * t * t;
    } else if (t < 2 / d1) {
      return n1 * (t -= 1.5 / d1) * t + 0.75;
    } else if (t < 2.5 / d1) {
      return n1 * (t -= 2.25 / d1) * t + 0.9375;
    } else {
      return n1 * (t -= 2.625 / d1) * t + 0.984375;
    }
  },
};

// 动画配置
export interface AnimationConfig {
  // 移动速度（楼层/秒）
  moveSpeed: number;
  // 门操作速度（0-1/秒）
  doorSpeed: number;
  // 使用哪种缓动函数
  easing: EasingFunction;
  // 是否启用平滑插值
  enableSmoothing: boolean;
  // 脉冲效果持续时间（毫秒）
  pulseDuration: number;
  // 脉冲扩散速度
  pulseSpeed: number;
}

// 默认动画配置
export const defaultAnimationConfig: AnimationConfig = {
  moveSpeed: 3, // 3 floors per second
  doorSpeed: 2, // 0-1 in 0.5 seconds
  easing: Easing.easeOutExpo,
  enableSmoothing: true,
  pulseDuration: 1000,
  pulseSpeed: 100,
};

// 门动画状态
export interface DoorAnimation {
  state: 'closed' | 'opening' | 'open' | 'closing';
  progress: number; // 0-1
}

// 到达脉冲效果状态
export interface ArrivalPulse {
  floor: number;
  startTime: number;
  intensity: number;
  color: string;
}

// 活跃脉冲集合
const activePulses: ArrivalPulse[] = [];

/**
 * 平滑移动插值
 * @param current - 当前位置
 * @param target - 目标位置
 * @param deltaTime - 时间增量（秒）
 * @param speed - 移动速度（楼层/秒）
 * @param easing - 缓动函数
 * @returns 插值后的位置
 */
export function interpolateElevatorPosition(
  current: number,
  target: number,
  deltaTime: number,
  speed: number = defaultAnimationConfig.moveSpeed,
  easing: EasingFunction = defaultAnimationConfig.easing
): number {
  const diff = target - current;

  // 如果差距很小，直接到达目标
  if (Math.abs(diff) < 0.001) {
    return target;
  }

  // 计算最大移动距离
  const maxMove = speed * deltaTime;

  // 计算移动比例
  const moveRatio = Math.min(Math.abs(diff) / maxMove, 1);

  // 应用缓动函数
  const easedRatio = easing(moveRatio);

  // 计算实际移动距离
  const moveDistance = Math.sign(diff) * maxMove * easedRatio;

  return current + moveDistance;
}

/**
 * 门动画插值
 * @param current - 当前门状态 (0-1)
 * @param target - 目标门状态 (0-1)
 * @param deltaTime - 时间增量（秒）
 * @param speed - 门操作速度
 * @returns 插值后的门状态
 */
export function interpolateDoorState(
  current: number,
  target: number,
  deltaTime: number,
  speed: number = defaultAnimationConfig.doorSpeed
): number {
  const diff = target - current;

  if (Math.abs(diff) < 0.01) {
    return target;
  }

  const maxChange = speed * deltaTime;
  const change = Math.sign(diff) * Math.min(Math.abs(diff), maxChange);

  return Math.max(0, Math.min(1, current + change));
}

/**
 * 获取门动画状态
 * @param doorState - 门状态值 (0-1)
 * @returns DoorAnimation 对象
 */
export function getDoorAnimationState(doorState: number): DoorAnimation {
  if (doorState <= 0.01) {
    return { state: 'closed', progress: 0 };
  } else if (doorState >= 0.99) {
    return { state: 'open', progress: 1 };
  } else if (doorState < 0.5) {
    return { state: 'opening', progress: doorState * 2 };
  } else {
    return { state: 'closing', progress: (1 - doorState) * 2 };
  }
}

/**
 * 触发到达脉冲效果
 * @param floor - 到达的楼层
 * @param color - 脉冲颜色
 * @param intensity - 脉冲强度 (0-1)
 */
export function triggerArrivalPulse(
  floor: number,
  color: string = '#00ffff',
  intensity: number = 1
): void {
  activePulses.push({
    floor,
    startTime: performance.now(),
    intensity,
    color,
  });
}

/**
 * 更新并渲染到达脉冲效果
 * @param ctx - Canvas 渲染上下文
 * @param floorY - 楼层的 Y 坐标
 * @param floorHeight - 楼层高度
 * @param shaftX - 电梯井道 X 坐标数组
 * @param shaftWidth - 井道宽度
 */
export function renderArrivalPulses(
  ctx: CanvasRenderingContext2D,
  floorY: number,
  floorHeight: number,
  shaftX: number[],
  shaftWidth: number
): void {
  const now = performance.now();
  const config = defaultAnimationConfig;

  // 过滤掉过期的脉冲
  for (let i = activePulses.length - 1; i >= 0; i--) {
    const pulse = activePulses[i];
    const elapsed = now - pulse.startTime;

    if (elapsed > config.pulseDuration) {
      activePulses.splice(i, 1);
      continue;
    }

    // 计算脉冲进度 (0-1)
    const progress = elapsed / config.pulseDuration;

    // 计算脉冲半径
    const maxRadius = shaftWidth * 1.5;
    const radius = progress * maxRadius;

    // 计算透明度（淡入淡出）
    const alpha = pulse.intensity * (1 - progress) * Math.sin(progress * Math.PI);

    // 绘制脉冲效果
    ctx.save();
    ctx.globalAlpha = alpha;

    // 为每个电梯井道绘制脉冲
    shaftX.forEach((x) => {
      const centerX = x + shaftWidth / 2;
      const centerY = floorY + floorHeight / 2;

      // 外圈
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.strokeStyle = pulse.color;
      ctx.lineWidth = 3;
      ctx.stroke();

      // 内圈（更亮）
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius * 0.7, 0, Math.PI * 2);
      ctx.strokeStyle = pulse.color;
      ctx.lineWidth = 2;
      ctx.stroke();

      // 发光效果
      const gradient = ctx.createRadialGradient(
        centerX, centerY, 0,
        centerX, centerY, radius
      );
      gradient.addColorStop(0, pulse.color + '00'); // 透明
      gradient.addColorStop(0.5, pulse.color + '40'); // 半透明
      gradient.addColorStop(1, pulse.color + '00'); // 透明

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }
}

/**
 * 渲染单个到达脉冲效果
 * @param ctx - Canvas 渲染上下文
 * @param floor - 楼层号
 * @param buildingY - 建筑顶部 Y 坐标
 * @param floorCount - 总楼层数
 * @param floorHeight - 楼层高度
 * @param shaftX - 电梯井道 X 坐标
 * @param shaftWidth - 井道宽度
 */
export function renderArrivalPulse(
  ctx: CanvasRenderingContext2D,
  floor: number,
  buildingY: number,
  floorCount: number,
  floorHeight: number,
  shaftX: number[],
  shaftWidth: number
): void {
  const floorY = buildingY + (floorCount - floor) * floorHeight;
  renderArrivalPulses(ctx, floorY, floorHeight, shaftX, shaftWidth);
}

/**
 * 电梯移动轨迹效果
 * @param ctx - Canvas 渲染上下文
 * @param fromY - 起始 Y 坐标
 * @param toY - 目标 Y 坐标
 * @param shaftX - 井道 X 坐标
 * @param shaftWidth - 井道宽度
 * @param progress - 移动进度 (0-1)
 */
export function renderMovementTrail(
  ctx: CanvasRenderingContext2D,
  fromY: number,
  toY: number,
  shaftX: number,
  shaftWidth: number,
  progress: number
): void {
  if (progress <= 0 || progress >= 1) return;

  const trailLength = Math.abs(toY - fromY) * progress;
  const direction = toY > fromY ? 1 : -1;

  const gradient = ctx.createLinearGradient(
    0, fromY,
    0, fromY + trailLength * direction
  );

  gradient.addColorStop(0, 'rgba(0, 255, 255, 0.3)');
  gradient.addColorStop(0.5, 'rgba(0, 255, 255, 0.1)');
  gradient.addColorStop(1, 'rgba(0, 255, 255, 0)');

  ctx.save();
  ctx.fillStyle = gradient;
  ctx.fillRect(shaftX + 5, fromY, shaftWidth - 10, trailLength * direction);
  ctx.restore();
}

/**
 * 电梯发光效果
 * @param ctx - Canvas 渲染上下文
 * @param x - X 坐标
 * @param y - Y 坐标
 * @param width - 宽度
 * @param height - 高度
 * @param color - 发光颜色
 * @param intensity - 发光强度 (0-1)
 */
export function renderElevatorGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string = '#00ffff',
  intensity: number = 0.6
): void {
  ctx.save();

  // 外发光
  const glowSize = 15 * intensity;
  const gradient = ctx.createRadialGradient(
    x + width / 2, y + height / 2, 0,
    x + width / 2, y + height / 2, Math.max(width, height) / 2 + glowSize
  );

  gradient.addColorStop(0, color + Math.round(intensity * 80).toString(16).padStart(2, '0'));
  gradient.addColorStop(0.5, color + Math.round(intensity * 40).toString(16).padStart(2, '0'));
  gradient.addColorStop(1, color + '00');

  ctx.fillStyle = gradient;
  ctx.fillRect(x - glowSize, y - glowSize, width + glowSize * 2, height + glowSize * 2);

  // 边框发光
  ctx.shadowColor = color;
  ctx.shadowBlur = 20 * intensity;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, width, height);

  ctx.restore();
}

/**
 * 楼层到达高亮效果
 * @param ctx - Canvas 渲染上下文
 * @param x - X 坐标
 * @param y - Y 坐标
 * @param width - 宽度
 * @param height - 高度
 * @param highlightProgress - 高亮进度 (0-1)
 */
export function renderFloorHighlight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  highlightProgress: number
): void {
  if (highlightProgress <= 0) return;

  const alpha = Math.sin(highlightProgress * Math.PI) * 0.3;

  ctx.save();
  ctx.fillStyle = `rgba(255, 255, 100, ${alpha})`;
  ctx.fillRect(x, y, width, height);

  // 边框高亮
  ctx.strokeStyle = `rgba(255, 255, 100, ${alpha * 2})`;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, width, height);

  ctx.restore();
}

/**
 * 清除所有脉冲效果
 */
export function clearAllPulses(): void {
  activePulses.length = 0;
}

/**
 * 获取当前活跃脉冲数量
 */
export function getActivePulseCount(): number {
  return activePulses.length;
}
