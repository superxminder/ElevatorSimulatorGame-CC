/**
 * Performance Panel Component
 * 性能监控面板，显示实时FPS、内存使用、模拟速度等指标
 */

import React, { useEffect, useState, useCallback } from 'react';
import {
  performanceMonitor,
  formatBytes,
  formatTime,
  type PerformanceMetrics,
  type PerformanceWarning,
} from '../../utils/performance-monitor';

export interface PerformancePanelProps {
  /** 是否显示详细指标 */
  detailed?: boolean;
  /** 是否紧凑模式 */
  compact?: boolean;
  /** 自定义样式 */
  className?: string;
}

interface PanelState {
  metrics: PerformanceMetrics;
  warnings: PerformanceWarning[];
  isExpanded: boolean;
  showHistory: boolean;
}

export const PerformancePanel: React.FC<PerformancePanelProps> = ({
  detailed = false,
  compact = false,
  className = '',
}) => {
  const [state, setState] = useState<PanelState>({
    metrics: {
      fps: 0,
      averageFPS: 0,
      minFPS: 0,
      maxFPS: 0,
      frameTime: 0,
      renderTime: 0,
      memoryUsage: 0,
      simulationSpeed: 0,
      droppedFrames: 0,
    },
    warnings: [],
    isExpanded: detailed,
    showHistory: false,
  });

  // 订阅性能指标
  useEffect(() => {
    const handleMetrics = (metrics: PerformanceMetrics) => {
      setState((prev) => ({ ...prev, metrics }));
    };

    const handleWarning = (warning: PerformanceWarning) => {
      setState((prev) => ({
        ...prev,
        warnings: [...prev.warnings.slice(-9), warning],
      }));
    };

    performanceMonitor.onMetrics(handleMetrics);
    performanceMonitor.onWarning(handleWarning);
    performanceMonitor.start();

    return () => {
      performanceMonitor.stop();
    };
  }, []);

  // 清除警告
  const clearWarnings = useCallback(() => {
    performanceMonitor.clearWarnings();
    setState((prev) => ({ ...prev, warnings: [] }));
  }, []);

  // 切换展开状态
  const toggleExpanded = useCallback(() => {
    setState((prev) => ({ ...prev, isExpanded: !prev.isExpanded }));
  }, []);

  // 切换历史记录显示
  const toggleHistory = useCallback(() => {
    setState((prev) => ({ ...prev, showHistory: !prev.showHistory }));
  }, []);

  // 获取FPS颜色
  const getFPSColor = (fps: number): string => {
    if (fps >= 55) return '#4caf50'; // 绿色 - 良好
    if (fps >= 30) return '#ff9800'; // 橙色 - 一般
    return '#f44336'; // 红色 - 差
  };

  // 获取性能评分颜色
  const getScoreColor = (score: number): string => {
    if (score >= 80) return '#4caf50';
    if (score >= 60) return '#ff9800';
    return '#f44336';
  };

  const { metrics, warnings, isExpanded, showHistory } = state;
  const fpsColor = getFPSColor(metrics.fps);
  const performanceScore = performanceMonitor.getPerformanceScore();
  const scoreColor = getScoreColor(performanceScore);

  // 紧凑模式
  if (compact) {
    return (
      <div
        className={`performance-panel-compact ${className}`}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '8px 12px',
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          borderRadius: '4px',
          color: '#fff',
          fontFamily: 'monospace',
          fontSize: '12px',
        }}
      >
        <span style={{ color: fpsColor, fontWeight: 'bold' }}>
          {Math.round(metrics.fps)} FPS
        </span>
        <span style={{ color: '#aaa' }}>|</span>
        <span>{formatBytes(metrics.memoryUsage)}</span>
        {warnings.length > 0 && (
          <span style={{ color: '#f44336' }}>⚠ {warnings.length}</span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`performance-panel ${className}`}
      style={{
        backgroundColor: 'rgba(0, 0, 0, 0.85)',
        borderRadius: '8px',
        color: '#fff',
        fontFamily: 'monospace',
        fontSize: '13px',
        overflow: 'hidden',
        minWidth: '280px',
      }}
    >
      {/* 头部 */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 16px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
          cursor: 'pointer',
        }}
        onClick={toggleExpanded}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontWeight: 'bold', fontSize: '14px' }}>Performance</span>
          <span
            style={{
              backgroundColor: scoreColor,
              color: '#fff',
              padding: '2px 8px',
              borderRadius: '12px',
              fontSize: '11px',
              fontWeight: 'bold',
            }}
          >
            {performanceScore}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {warnings.length > 0 && (
            <span
              style={{
                backgroundColor: '#f44336',
                color: '#fff',
                padding: '2px 6px',
                borderRadius: '10px',
                fontSize: '11px',
              }}
            >
              {warnings.length}
            </span>
          )}
          <span style={{ transform: isExpanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
            ▼
          </span>
        </div>
      </div>

      {/* 主要内容 */}
      {isExpanded && (
        <div style={{ padding: '16px' }}>
          {/* FPS 指标 */}
          <div style={{ marginBottom: '16px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '4px',
              }}
            >
              <span style={{ color: '#aaa' }}>FPS</span>
              <span style={{ color: fpsColor, fontWeight: 'bold' }}>
                {Math.round(metrics.fps)}
              </span>
            </div>
            <div
              style={{
                height: '4px',
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                borderRadius: '2px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.min(100, (metrics.fps / 60) * 100)}%`,
                  height: '100%',
                  backgroundColor: fpsColor,
                  transition: 'width 0.3s ease',
                }}
              />
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginTop: '4px',
                fontSize: '11px',
                color: '#888',
              }}
            >
              <span>Avg: {Math.round(metrics.averageFPS)}</span>
              <span>
                Min: {Math.round(metrics.minFPS)} / Max: {Math.round(metrics.maxFPS)}
              </span>
            </div>
          </div>

          {/* 内存使用 */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginBottom: '12px',
              padding: '8px',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              borderRadius: '4px',
            }}
          >
            <span style={{ color: '#aaa' }}>Memory</span>
            <span style={{ fontWeight: 'bold' }}>{formatBytes(metrics.memoryUsage)}</span>
          </div>

          {/* 渲染时间 */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginBottom: '12px',
              padding: '8px',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              borderRadius: '4px',
            }}
          >
            <span style={{ color: '#aaa' }}>Render Time</span>
            <span style={{ fontWeight: 'bold' }}>{formatTime(metrics.renderTime)}</span>
          </div>

          {/* 模拟速度 */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginBottom: '12px',
              padding: '8px',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              borderRadius: '4px',
            }}
          >
            <span style={{ color: '#aaa' }}>Sim Speed</span>
            <span style={{ fontWeight: 'bold' }}>
              {metrics.simulationSpeed > 0
                ? `${Math.round(metrics.simulationSpeed)} steps/s`
                : 'N/A'}
            </span>
          </div>

          {/* 掉帧统计 */}
          {metrics.droppedFrames > 0 && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '12px',
                padding: '8px',
                backgroundColor: 'rgba(244, 67, 54, 0.2)',
                borderRadius: '4px',
              }}
            >
              <span style={{ color: '#f44336' }}>Dropped Frames</span>
              <span style={{ color: '#f44336', fontWeight: 'bold' }}>
                {metrics.droppedFrames}
              </span>
            </div>
          )}

          {/* 警告列表 */}
          {warnings.length > 0 && (
            <div style={{ marginTop: '16px' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '8px',
                }}
              >
                <span style={{ color: '#f44336', fontWeight: 'bold' }}>Warnings</span>
                <button
                  onClick={clearWarnings}
                  style={{
                    padding: '2px 8px',
                    fontSize: '11px',
                    backgroundColor: 'transparent',
                    border: '1px solid rgba(255, 255, 255, 0.3)',
                    color: '#aaa',
                    borderRadius: '4px',
                    cursor: 'pointer',
                  }}
                >
                  Clear
                </button>
              </div>
              <div
                style={{
                  maxHeight: '120px',
                  overflowY: 'auto',
                  fontSize: '11px',
                }}
              >
                {warnings.map((warning, index) => (
                  <div
                    key={index}
                    style={{
                      padding: '6px 8px',
                      marginBottom: '4px',
                      backgroundColor: 'rgba(244, 67, 54, 0.15)',
                      borderRadius: '4px',
                      borderLeft: '3px solid #f44336',
                    }}
                  >
                    <div style={{ color: '#f44336', fontWeight: 'bold' }}>
                      {warning.type.replace('_', ' ').toUpperCase()}
                    </div>
                    <div style={{ color: '#ccc' }}>{warning.message}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 历史图表按钮 */}
          <button
            onClick={toggleHistory}
            style={{
              width: '100%',
              marginTop: '12px',
              padding: '8px',
              backgroundColor: 'rgba(255, 255, 255, 0.1)',
              border: 'none',
              color: '#fff',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '12px',
            }}
          >
            {showHistory ? 'Hide History' : 'Show History'}
          </button>

          {/* 历史图表 */}
          {showHistory && <FPSHistoryGraph />}
        </div>
      )}
    </div>
  );
};

/**
 * FPS历史图表组件
 */
const FPSHistoryGraph: React.FC = () => {
  const [fpsHistory, setFpsHistory] = useState<number[]>([]);

  useEffect(() => {
    const interval = setInterval(() => {
      setFpsHistory(performanceMonitor.getFPSHistory());
    }, 500);

    return () => clearInterval(interval);
  }, []);

  if (fpsHistory.length === 0) {
    return (
      <div
        style={{
          marginTop: '12px',
          padding: '20px',
          textAlign: 'center',
          color: '#888',
          fontSize: '12px',
        }}
      >
        Collecting data...
      </div>
    );
  }

  const maxFPS = Math.max(60, ...fpsHistory);
  const minFPS = Math.min(...fpsHistory);
  const avgFPS = fpsHistory.reduce((a, b) => a + b, 0) / fpsHistory.length;

  return (
    <div style={{ marginTop: '12px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '10px',
          color: '#888',
          marginBottom: '4px',
        }}
      >
        <span>FPS History (last {fpsHistory.length}s)</span>
        <span>Avg: {Math.round(avgFPS)}</span>
      </div>
      <div
        style={{
          height: '60px',
          display: 'flex',
          alignItems: 'flex-end',
          gap: '1px',
          backgroundColor: 'rgba(255, 255, 255, 0.05)',
          borderRadius: '4px',
          padding: '4px',
        }}
      >
        {fpsHistory.map((fps, index) => {
          const height = (fps / maxFPS) * 100;
          const color = fps >= 55 ? '#4caf50' : fps >= 30 ? '#ff9800' : '#f44336';

          return (
            <div
              key={index}
              style={{
                flex: 1,
                height: `${height}%`,
                backgroundColor: color,
                borderRadius: '1px',
                minWidth: '2px',
              }}
              title={`${Math.round(fps)} FPS`}
            />
          );
        })}
      </div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '10px',
          color: '#666',
          marginTop: '4px',
        }}
      >
        <span>{minFPS} FPS</span>
        <span>{maxFPS} FPS</span>
      </div>
    </div>
  );
};

export default PerformancePanel;
