import React, { useEffect, useRef, useCallback } from 'react';
import { useSimulationStore } from '../store';
import { useConfigStore } from '../store';
import { render } from '../rendering';

/**
 * 建筑可视化 Canvas 组件
 * 负责渲染电梯模拟的建筑、楼层、电梯和乘客
 * 渲染层只读取模拟快照，不修改模拟状态
 *
 * 特性：
 * - 自动调整大小以适应容器
 * - 高 DPI 屏幕支持
 * - 平滑动画插值
 * - 60fps 渲染
 */

export interface BuildingCanvasProps {
  /** 容器类名 */
  className?: string;
}

export const BuildingCanvas: React.FC<BuildingCanvasProps> = ({ className }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const animationFrameRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  // 从 store 获取状态
  const {
    snapshots,
    currentStep,
    isRunning,
    playbackSpeed,
  } = useSimulationStore();

  const { visual: visualConfig, simulation: simConfig } = useConfigStore();

  // 获取当前和下一个快照（用于插值动画）
  const currentSnapshot = snapshots[currentStep] ?? null;
  const nextSnapshot = snapshots[currentStep + 1] ?? null;

  // 渲染函数
  const draw = useCallback((interpolationFactor: number = 0) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    render(canvas, {
      snapshot: currentSnapshot,
      nextSnapshot,
      interpolationFactor,
      speed: playbackSpeed,
      startTimeMinutes: simConfig.startTimeMinutes,
    }, visualConfig);
  }, [currentSnapshot, nextSnapshot, visualConfig, playbackSpeed, simConfig.startTimeMinutes]);

  // 处理画布大小调整
  const handleResize = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    // 设置画布实际尺寸（考虑 DPR）
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));

    // 设置画布显示尺寸
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;

    // 缩放上下文以适应 DPR
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.resetTransform();
      ctx.scale(dpr, dpr);
    }

    // 立即重绘
    draw(0);
  }, [draw]);

  // 动画循环
  useEffect(() => {
    const animate = (timestamp: number) => {
      if (!lastTimeRef.current) {
        lastTimeRef.current = timestamp;
      }

      const deltaTime = timestamp - lastTimeRef.current;
      lastTimeRef.current = timestamp;

      // 计算插值因子 (0-1)
      let interpolationFactor = 0;
      if (isRunning && nextSnapshot) {
        // 基于播放速度计算插值
        // 假设每步应该显示 1000ms / playbackSpeed
        const stepDuration = 1000 / playbackSpeed;
        interpolationFactor = Math.min(deltaTime / stepDuration, 1);
      }

      // 执行渲染
      draw(interpolationFactor);

      // 继续动画循环
      animationFrameRef.current = requestAnimationFrame(animate);
    };

    // 启动动画循环
    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [draw, isRunning, nextSnapshot, playbackSpeed]);

  // 初始化画布大小
  useEffect(() => {
    handleResize();
  }, [handleResize]);

  // 使用 ResizeObserver 监听容器大小变化
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // 创建 ResizeObserver
    resizeObserverRef.current = new ResizeObserver(() => {
      // 使用 requestAnimationFrame 避免过于频繁的更新
      requestAnimationFrame(() => {
        handleResize();
      });
    });

    resizeObserverRef.current.observe(container);

    return () => {
      if (resizeObserverRef.current) {
        resizeObserverRef.current.disconnect();
      }
    };
  }, [handleResize]);

  // 处理窗口大小变化（作为后备）
  useEffect(() => {
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [handleResize]);

  // 处理可见性变化（页面切换时暂停/恢复）
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        // 页面不可见时，可以在这里暂停一些昂贵的计算
        lastTimeRef.current = 0; // 重置时间，避免大的时间跳跃
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
        }}
      />
    </div>
  );
};

export default BuildingCanvas;
