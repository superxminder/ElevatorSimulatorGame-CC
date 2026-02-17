/**
 * Performance Monitor
 * 性能监控工具，用于跟踪FPS、内存使用和渲染性能
 *
 * 功能：
 * 1. 实时FPS监控
 * 2. 内存使用估计
 * 3. 渲染时间统计
 * 4. 性能警告
 */

// ============================================================================
// Types
// ============================================================================

export interface PerformanceMetrics {
  fps: number;
  averageFPS: number;
  minFPS: number;
  maxFPS: number;
  frameTime: number;
  renderTime: number;
  memoryUsage: number;
  simulationSpeed: number;
  droppedFrames: number;
}

export interface PerformanceWarning {
  type: 'low_fps' | 'high_memory' | 'slow_render' | 'frame_drop';
  message: string;
  value: number;
  threshold: number;
  timestamp: number;
}

export interface MonitorOptions {
  targetFPS: number;
  warningThreshold: number;
  historySize: number;
  enableWarnings: boolean;
}

export const DEFAULT_MONITOR_OPTIONS: MonitorOptions = {
  targetFPS: 60,
  warningThreshold: 0.8, // 低于目标FPS的80%时警告
  historySize: 60, // 保存最近60帧的数据
  enableWarnings: true,
};

// ============================================================================
// Performance Monitor
// ============================================================================

export class PerformanceMonitor {
  private options: MonitorOptions;

  // FPS tracking
  private fpsHistory: number[] = [];
  private frameTimeHistory: number[] = [];
  private lastFrameTime = performance.now();
  private frameCount = 0;
  private lastFpsUpdate = performance.now();

  // Render time tracking
  private renderTimeHistory: number[] = [];
  private currentRenderStart = 0;

  // Memory tracking
  private memoryHistory: number[] = [];
  private lastMemoryCheck = 0;

  // Simulation speed tracking
  private simulationSpeedHistory: number[] = [];
  private lastSimulationStep = 0;
  private lastSimulationTime = performance.now();

  // Warnings
  private warnings: PerformanceWarning[] = [];
  private lastWarningTime: Map<string, number> = new Map();

  // Running state
  private isRunning = false;
  private rafId: number | null = null;

  // Callbacks
  private onMetricsCallback: ((metrics: PerformanceMetrics) => void) | null = null;
  private onWarningCallback: ((warning: PerformanceWarning) => void) | null = null;

  constructor(options: Partial<MonitorOptions> = {}) {
    this.options = { ...DEFAULT_MONITOR_OPTIONS, ...options };
  }

  /**
   * 启动监控
   */
  start(): void {
    if (this.isRunning) return;

    this.isRunning = true;
    this.lastFrameTime = performance.now();
    this.lastFpsUpdate = performance.now();
    this.tick();
  }

  /**
   * 停止监控
   */
  stop(): void {
    this.isRunning = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  /**
   * 重置监控数据
   */
  reset(): void {
    this.fpsHistory = [];
    this.frameTimeHistory = [];
    this.renderTimeHistory = [];
    this.memoryHistory = [];
    this.simulationSpeedHistory = [];
    this.warnings = [];
    this.frameCount = 0;
    this.lastFrameTime = performance.now();
    this.lastFpsUpdate = performance.now();
  }

  /**
   * 主循环tick
   */
  private tick(): void {
    if (!this.isRunning) return;

    const now = performance.now();

    // 计算帧时间
    const frameTime = now - this.lastFrameTime;
    this.lastFrameTime = now;
    this.frameCount++;

    // 记录帧时间
    this.frameTimeHistory.push(frameTime);
    if (this.frameTimeHistory.length > this.options.historySize) {
      this.frameTimeHistory.shift();
    }

    // 每秒更新FPS
    if (now - this.lastFpsUpdate >= 1000) {
      const fps = this.frameCount;
      this.fpsHistory.push(fps);
      if (this.fpsHistory.length > this.options.historySize) {
        this.fpsHistory.shift();
      }

      // 检查性能警告
      if (this.options.enableWarnings) {
        this.checkPerformanceWarnings(fps);
      }

      this.frameCount = 0;
      this.lastFpsUpdate = now;
    }

    // 定期检查内存
    if (now - this.lastMemoryCheck >= 5000) {
      this.checkMemory();
      this.lastMemoryCheck = now;
    }

    // 通知回调
    if (this.onMetricsCallback) {
      this.onMetricsCallback(this.getMetrics());
    }

    this.rafId = requestAnimationFrame(() => this.tick());
  }

  /**
   * 开始渲染计时
   */
  beginRender(): void {
    this.currentRenderStart = performance.now();
  }

  /**
   * 结束渲染计时
   */
  endRender(): void {
    const renderTime = performance.now() - this.currentRenderStart;
    this.renderTimeHistory.push(renderTime);
    if (this.renderTimeHistory.length > this.options.historySize) {
      this.renderTimeHistory.shift();
    }

    // 检查渲染时间警告
    if (this.options.enableWarnings && renderTime > 16.67) {
      // 超过16.67ms (60fps)
      this.addWarning('slow_render', 'Render time exceeds frame budget', renderTime, 16.67);
    }
  }

  /**
   * 记录模拟步数
   */
  recordSimulationStep(step: number): void {
    const now = performance.now();
    const timeDelta = now - this.lastSimulationTime;

    if (timeDelta > 0 && this.lastSimulationStep > 0) {
      const stepsPerSecond = ((step - this.lastSimulationStep) / timeDelta) * 1000;
      this.simulationSpeedHistory.push(stepsPerSecond);
      if (this.simulationSpeedHistory.length > this.options.historySize) {
        this.simulationSpeedHistory.shift();
      }
    }

    this.lastSimulationStep = step;
    this.lastSimulationTime = now;
  }

  /**
   * 检查性能警告
   */
  private checkPerformanceWarnings(fps: number): void {
    const threshold = this.options.targetFPS * this.options.warningThreshold;

    if (fps < threshold) {
      this.addWarning('low_fps', `FPS dropped to ${fps}`, fps, threshold);
    }

    // 检查掉帧
    const expectedFrames = this.options.targetFPS;
    const droppedFrames = expectedFrames - fps;
    if (droppedFrames > expectedFrames * 0.3) {
      // 掉帧超过30%
      this.addWarning('frame_drop', `Dropped ${droppedFrames} frames`, droppedFrames, expectedFrames * 0.3);
    }
  }

  /**
   * 检查内存使用
   */
  private checkMemory(): void {
    const memory = this.getMemoryUsage();
    this.memoryHistory.push(memory);
    if (this.memoryHistory.length > this.options.historySize) {
      this.memoryHistory.shift();
    }

    // 检查内存警告 (200MB)
    if (memory > 200 * 1024 * 1024) {
      this.addWarning('high_memory', `Memory usage high: ${(memory / 1024 / 1024).toFixed(1)}MB`, memory, 200 * 1024 * 1024);
    }
  }

  /**
   * 添加警告
   */
  private addWarning(
    type: PerformanceWarning['type'],
    message: string,
    value: number,
    threshold: number
  ): void {
    // 防止警告过于频繁
    const lastWarning = this.lastWarningTime.get(type);
    const now = Date.now();
    if (lastWarning && now - lastWarning < 5000) {
      return; // 5秒内不重复警告
    }

    const warning: PerformanceWarning = {
      type,
      message,
      value,
      threshold,
      timestamp: now,
    };

    this.warnings.push(warning);
    if (this.warnings.length > 50) {
      this.warnings.shift();
    }

    this.lastWarningTime.set(type, now);

    if (this.onWarningCallback) {
      this.onWarningCallback(warning);
    }
  }

  /**
   * 获取当前性能指标
   */
  getMetrics(): PerformanceMetrics {
    const fps = this.fpsHistory.length > 0 ? this.fpsHistory[this.fpsHistory.length - 1] : 0;
    const averageFPS = this.getAverageFPS();
    const minFPS = this.fpsHistory.length > 0 ? Math.min(...this.fpsHistory) : 0;
    const maxFPS = this.fpsHistory.length > 0 ? Math.max(...this.fpsHistory) : 0;

    const frameTime =
      this.frameTimeHistory.length > 0
        ? this.frameTimeHistory.reduce((a, b) => a + b, 0) / this.frameTimeHistory.length
        : 0;

    const renderTime =
      this.renderTimeHistory.length > 0
        ? this.renderTimeHistory.reduce((a, b) => a + b, 0) / this.renderTimeHistory.length
        : 0;

    const memoryUsage = this.getMemoryUsage();

    const simulationSpeed =
      this.simulationSpeedHistory.length > 0
        ? this.simulationSpeedHistory[this.simulationSpeedHistory.length - 1]
        : 0;

    const droppedFrames = Math.max(0, this.options.targetFPS - fps);

    return {
      fps,
      averageFPS,
      minFPS,
      maxFPS,
      frameTime,
      renderTime,
      memoryUsage,
      simulationSpeed,
      droppedFrames,
    };
  }

  /**
   * 获取平均FPS
   */
  getAverageFPS(): number {
    if (this.fpsHistory.length === 0) return 0;
    return this.fpsHistory.reduce((a, b) => a + b, 0) / this.fpsHistory.length;
  }

  /**
   * 获取内存使用（字节）
   */
  getMemoryUsage(): number {
    // 尝试获取Chrome的内存信息
    const memory = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    if (memory && memory.usedJSHeapSize) {
      return memory.usedJSHeapSize;
    }

    // 估算内存使用
    return this.estimateMemoryUsage();
  }

  /**
   * 估算内存使用
   */
  private estimateMemoryUsage(): number {
    // 基于历史数据估算
    const baseMemory = 50 * 1024 * 1024; // 50MB基础
    const fpsMemory = this.fpsHistory.length * 100;
    const frameTimeMemory = this.frameTimeHistory.length * 100;
    const renderTimeMemory = this.renderTimeHistory.length * 100;

    return baseMemory + fpsMemory + frameTimeMemory + renderTimeMemory;
  }

  /**
   * 获取所有警告
   */
  getWarnings(): PerformanceWarning[] {
    return [...this.warnings];
  }

  /**
   * 获取最近的警告
   */
  getRecentWarnings(count: number = 5): PerformanceWarning[] {
    return this.warnings.slice(-count);
  }

  /**
   * 清除警告
   */
  clearWarnings(): void {
    this.warnings = [];
    this.lastWarningTime.clear();
  }

  /**
   * 设置指标回调
   */
  onMetrics(callback: (metrics: PerformanceMetrics) => void): void {
    this.onMetricsCallback = callback;
  }

  /**
   * 设置警告回调
   */
  onWarning(callback: (warning: PerformanceWarning) => void): void {
    this.onWarningCallback = callback;
  }

  /**
   * 获取FPS历史
   */
  getFPSHistory(): number[] {
    return [...this.fpsHistory];
  }

  /**
   * 获取渲染时间历史
   */
  getRenderTimeHistory(): number[] {
    return [...this.renderTimeHistory];
  }

  /**
   * 获取内存历史
   */
  getMemoryHistory(): number[] {
    return [...this.memoryHistory];
  }

  /**
   * 检查性能是否良好
   */
  isPerformanceGood(): boolean {
    const metrics = this.getMetrics();
    return (
      metrics.fps >= this.options.targetFPS * this.options.warningThreshold &&
      metrics.memoryUsage < 200 * 1024 * 1024
    );
  }

  /**
   * 获取性能评分 (0-100)
   */
  getPerformanceScore(): number {
    const metrics = this.getMetrics();

    // FPS评分 (占50%)
    const fpsScore = Math.min(100, (metrics.fps / this.options.targetFPS) * 100);

    // 渲染时间评分 (占30%)
    const targetRenderTime = 16.67; // 60fps
    const renderTimeScore = Math.max(0, 100 - (metrics.renderTime / targetRenderTime) * 50);

    // 内存评分 (占20%)
    const targetMemory = 200 * 1024 * 1024; // 200MB
    const memoryScore = Math.max(0, 100 - (metrics.memoryUsage / targetMemory) * 50);

    return Math.round(fpsScore * 0.5 + renderTimeScore * 0.3 + memoryScore * 0.2);
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

export const performanceMonitor = new PerformanceMonitor();

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * 格式化字节为可读字符串
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * 格式化时间为可读字符串
 */
export function formatTime(ms: number): string {
  if (ms < 1) return (ms * 1000).toFixed(2) + ' μs';
  if (ms < 1000) return ms.toFixed(2) + ' ms';
  return (ms / 1000).toFixed(2) + ' s';
}

/**
 * 测量函数执行时间
 */
export function measureTime<T>(fn: () => T, label: string): T {
  const start = performance.now();
  const result = fn();
  const duration = performance.now() - start;
  console.log(`[Performance] ${label}: ${formatTime(duration)}`);
  return result;
}

/**
 * 创建性能标记（用于Chrome DevTools）
 */
export function markPerformance(name: string): void {
  if (typeof performance !== 'undefined' && performance.mark) {
    performance.mark(name);
  }
}

/**
 * 测量性能标记之间的时间
 */
export function measurePerformance(name: string, startMark: string, endMark: string): void {
  if (typeof performance !== 'undefined' && performance.measure) {
    try {
      performance.measure(name, startMark, endMark);
    } catch (e) {
      // 标记可能不存在
    }
  }
}

// ============================================================================
// React Hooks
// ============================================================================

import { useEffect, useState, useCallback, useRef } from 'react';

/**
 * React Hook: 使用性能监控
 */
export function usePerformanceMonitor(options: Partial<MonitorOptions> = {}) {
  const monitorRef = useRef(new PerformanceMonitor(options));
  const [metrics, setMetrics] = useState<PerformanceMetrics>({
    fps: 0,
    averageFPS: 0,
    minFPS: 0,
    maxFPS: 0,
    frameTime: 0,
    renderTime: 0,
    memoryUsage: 0,
    simulationSpeed: 0,
    droppedFrames: 0,
  });
  const [warnings, setWarnings] = useState<PerformanceWarning[]>([]);

  useEffect(() => {
    const monitor = monitorRef.current;

    monitor.onMetrics(setMetrics);
    monitor.onWarning((warning) => {
      setWarnings((prev) => [...prev.slice(-49), warning]);
    });

    monitor.start();

    return () => {
      monitor.stop();
    };
  }, []);

  const beginRender = useCallback(() => {
    monitorRef.current.beginRender();
  }, []);

  const endRender = useCallback(() => {
    monitorRef.current.endRender();
  }, []);

  const recordSimulationStep = useCallback((step: number) => {
    monitorRef.current.recordSimulationStep(step);
  }, []);

  return {
    metrics,
    warnings,
    beginRender,
    endRender,
    recordSimulationStep,
    monitor: monitorRef.current,
  };
}
