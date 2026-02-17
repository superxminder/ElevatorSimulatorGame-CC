/**
 * 渲染模块统一导出
 */

// 基础渲染器
export {
  render,
  resizeCanvas,
  calculateLayout,
  type RenderContext,
  type RenderOptions,
} from './canvasRenderer';

// 优化渲染器
export {
  OptimizedRenderer,
  ObjectPool,
  optimizedRenderer,
  passengerPool,
  rectPool,
  type Rect,
} from './optimized-renderer';

// 电梯动画系统
export {
  // 缓动函数
  Easing,
  type EasingFunction,
  // 动画配置
  type AnimationConfig,
  defaultAnimationConfig,
  // 门动画
  type DoorAnimation,
  getDoorAnimationState,
  interpolateDoorState,
  // 位置插值
  interpolateElevatorPosition,
  // 脉冲效果
  triggerArrivalPulse,
  renderArrivalPulse,
  renderArrivalPulses,
  clearAllPulses,
  getActivePulseCount,
  // 视觉效果
  renderMovementTrail,
  renderElevatorGlow,
  renderFloorHighlight,
} from './elevator-animation';

// 乘客渲染增强
export {
  // 颜色配置
  type PassengerColorConfig,
  defaultPassengerColors,
  getPassengerColorByWaitTime,
  getPassengerColor,
  // 渲染配置
  type PassengerRenderConfig,
  defaultPassengerRenderConfig,
  // 渲染函数
  renderWaitingPassengersStacked,
  renderPassengerCountBubble,
  renderElevatorPassengersEnhanced,
  renderWaitTimeIndicator,
  renderPassengerLegend,
  // 渐隐效果
  addFadingPassenger,
  renderFadingPassengers,
  clearFadingPassengers,
  // 统计
  getPassengerStats,
} from './passenger-renderer';
