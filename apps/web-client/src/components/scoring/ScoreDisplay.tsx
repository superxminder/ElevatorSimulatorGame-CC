/**
 * 评分展示组件
 * ScoreDisplay Component
 *
 * 显示总分数、等级徽章和四维度分数
 */

import React, { useEffect, useState, useRef } from 'react';
import type { ScoreResult } from '../../types/scoring';
import { GRADE_COLORS, GRADE_NAMES, DIMENSION_NAMES, DIMENSION_ICONS } from '../../types/scoring';

export interface ScoreDisplayProps {
  score: ScoreResult;
  enableAnimation?: boolean;
  animationDuration?: number;
  showRadar?: boolean;
  className?: string;
}

/**
 * 数字动画 Hook
 */
function useAnimatedNumber(
  target: number,
  duration: number = 1500,
  enable: boolean = true
): number {
  const [current, setCurrent] = useState(enable ? 0 : target);
  const startTimeRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enable) {
      setCurrent(target);
      return;
    }

    startTimeRef.current = null;

    const animate = (timestamp: number) => {
      if (!startTimeRef.current) {
        startTimeRef.current = timestamp;
      }

      const elapsed = timestamp - startTimeRef.current;
      const progress = Math.min(elapsed / duration, 1);

      // 使用 easeOutExpo 缓动函数
      const easeOutExpo = 1 - Math.pow(2, -10 * progress);
      setCurrent(Math.round(target * easeOutExpo));

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animate);
      }
    };

    rafRef.current = requestAnimationFrame(animate);

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [target, duration, enable]);

  return current;
}

/**
 * 等级徽章组件
 */
const GradeBadge: React.FC<{ grade: ScoreResult['grade']; animated?: boolean }> = ({
  grade,
  animated = true,
}) => {
  const colors = GRADE_COLORS[grade];
  const [scale, setScale] = useState(animated ? 0 : 1);

  useEffect(() => {
    if (animated) {
      const timer = setTimeout(() => setScale(1), 100);
      return () => clearTimeout(timer);
    }
  }, [animated]);

  return (
    <div
      className="grade-badge"
      style={{
        background: colors.bg,
        color: colors.text,
        boxShadow: colors.glow,
        transform: `scale(${scale})`,
        transition: 'transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)',
      }}
    >
      <span className="grade-text">{grade}</span>
      <span className="grade-name">{GRADE_NAMES[grade]}</span>
    </div>
  );
};

/**
 * 分数条形图组件
 */
const ScoreBar: React.FC<{
  label: string;
  icon: string;
  score: number;
  color: string;
  animated?: boolean;
  delay?: number;
}> = ({ label, icon, score, color, animated = true, delay = 0 }) => {
  const [width, setWidth] = useState(animated ? 0 : score);

  useEffect(() => {
    if (animated) {
      const timer = setTimeout(() => setWidth(score), delay);
      return () => clearTimeout(timer);
    }
  }, [animated, score, delay]);

  return (
    <div className="score-bar">
      <div className="score-bar-header">
        <span className="score-bar-label">
          {icon} {label}
        </span>
        <span className="score-bar-value" style={{ color }}>
          {Math.round(score)}
        </span>
      </div>
      <div className="score-bar-track">
        <div
          className="score-bar-fill"
          style={{
            width: `${width}%`,
            background: `linear-gradient(90deg, ${color}66, ${color})`,
            boxShadow: `0 0 10px ${color}40`,
            transition: animated ? 'width 1s ease-out' : undefined,
          }}
        />
      </div>
    </div>
  );
};

/**
 * 雷达图组件
 */
const RadarChart: React.FC<{
  breakdown: ScoreResult['breakdown'];
  animated?: boolean;
}> = ({ breakdown, animated = true }) => {
  const [opacity, setOpacity] = useState(animated ? 0 : 1);

  useEffect(() => {
    if (animated) {
      const timer = setTimeout(() => setOpacity(1), 500);
      return () => clearTimeout(timer);
    }
  }, [animated]);

  const size = 200;
  const center = size / 2;
  const radius = 80;
  const dimensions = [
    { key: 'waitTime', label: '等待', angle: -90 },
    { key: 'throughput', label: '吞吐', angle: -30 },
    { key: 'energy', label: '能源', angle: 30 },
    { key: 'fairness', label: '公平', angle: 90 },
  ] as const;

  // 计算多边形顶点
  const getPoint = (angle: number, value: number) => {
    const rad = (angle * Math.PI) / 180;
    const r = (value / 100) * radius;
    return {
      x: center + r * Math.cos(rad),
      y: center + r * Math.sin(rad),
    };
  };

  const points = dimensions.map((d) =>
    getPoint(d.angle, breakdown[d.key as keyof typeof breakdown])
  );

  const polygonPoints = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div className="radar-chart" style={{ opacity, transition: 'opacity 0.5s' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* 背景网格 */}
        {[25, 50, 75, 100].map((level) => (
          <polygon
            key={level}
            points={dimensions
              .map((d) => {
                const p = getPoint(d.angle, level);
                return `${p.x},${p.y}`;
              })
              .join(' ')}
            fill="none"
            stroke="#334466"
            strokeWidth="1"
            strokeDasharray="4 2"
          />
        ))}

        {/* 轴线 */}
        {dimensions.map((d) => {
          const end = getPoint(d.angle, 100);
          return (
            <line
              key={d.key}
              x1={center}
              y1={center}
              x2={end.x}
              y2={end.y}
              stroke="#334466"
              strokeWidth="1"
            />
          );
        })}

        {/* 数据区域 */}
        <polygon
          points={polygonPoints}
          fill="url(#radarGradient)"
          stroke="#00CCFF"
          strokeWidth="2"
          style={{
            filter: 'drop-shadow(0 0 8px #00CCFF)',
          }}
        />

        {/* 数据点 */}
        {points.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r="4"
            fill="#00CCFF"
            style={{
              filter: 'drop-shadow(0 0 4px #00CCFF)',
            }}
          />
        ))}

        {/* 标签 */}
        {dimensions.map((d) => {
          const p = getPoint(d.angle, 115);
          return (
            <text
              key={d.key}
              x={p.x}
              y={p.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#AACCFF"
              fontSize="11"
              fontFamily="system-ui"
            >
              {d.label}
            </text>
          );
        })}

        {/* 渐变定义 */}
        <defs>
          <linearGradient id="radarGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00CCFF" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#0088FF" stopOpacity="0.2" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
};

/**
 * 评分展示主组件
 */
export const ScoreDisplay: React.FC<ScoreDisplayProps> = ({
  score,
  enableAnimation = true,
  animationDuration = 1500,
  showRadar = true,
  className = '',
}) => {
  const animatedScore = useAnimatedNumber(
    score.totalScore,
    animationDuration,
    enableAnimation
  );

  const barColors = {
    waitTime: '#FF6B6B',
    throughput: '#4ECDC4',
    energy: '#95E1D3',
    fairness: '#F38181',
  };

  return (
    <div className={`score-display ${className}`}>
      {/* 总分数区域 */}
      <div className="score-header">
        <div className="score-total">
          <div className="score-number">{animatedScore}</div>
          <div className="score-label">总分</div>
        </div>
        <GradeBadge grade={score.grade} animated={enableAnimation} />
      </div>

      {/* 图表区域 */}
      <div className="score-charts">
        {showRadar && <RadarChart breakdown={score.breakdown} animated={enableAnimation} />}

        {/* 条形图 */}
        <div className="score-bars">
          <ScoreBar
            label={DIMENSION_NAMES.waitTime}
            icon={DIMENSION_ICONS.waitTime}
            score={score.breakdown.waitTime}
            color={barColors.waitTime}
            animated={enableAnimation}
            delay={200}
          />
          <ScoreBar
            label={DIMENSION_NAMES.throughput}
            icon={DIMENSION_ICONS.throughput}
            score={score.breakdown.throughput}
            color={barColors.throughput}
            animated={enableAnimation}
            delay={400}
          />
          <ScoreBar
            label={DIMENSION_NAMES.energy}
            icon={DIMENSION_ICONS.energy}
            score={score.breakdown.energy}
            color={barColors.energy}
            animated={enableAnimation}
            delay={600}
          />
          <ScoreBar
            label={DIMENSION_NAMES.fairness}
            icon={DIMENSION_ICONS.fairness}
            score={score.breakdown.fairness}
            color={barColors.fairness}
            animated={enableAnimation}
            delay={800}
          />
        </div>
      </div>

      {/* 样式 */}
      <style>{`
        .score-display {
          background: linear-gradient(135deg, #1a1f2e 0%, #0d1117 100%);
          border-radius: 16px;
          padding: 24px;
          border: 1px solid #30363d;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
        }

        .score-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 24px;
        }

        .score-total {
          text-align: center;
        }

        .score-number {
          font-size: 72px;
          font-weight: 800;
          background: linear-gradient(135deg, #00CCFF 0%, #0088FF 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          line-height: 1;
          text-shadow: 0 0 30px rgba(0, 204, 255, 0.3);
          font-family: 'SF Mono', Monaco, monospace;
        }

        .score-label {
          font-size: 14px;
          color: #8b949e;
          margin-top: 4px;
          text-transform: uppercase;
          letter-spacing: 2px;
        }

        .grade-badge {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          width: 100px;
          height: 100px;
          border-radius: 20px;
          font-weight: 800;
        }

        .grade-text {
          font-size: 48px;
          line-height: 1;
        }

        .grade-name {
          font-size: 12px;
          margin-top: 4px;
          font-weight: 600;
        }

        .score-charts {
          display: grid;
          grid-template-columns: 200px 1fr;
          gap: 24px;
          align-items: center;
        }

        @media (max-width: 600px) {
          .score-charts {
            grid-template-columns: 1fr;
          }

          .radar-chart {
            display: flex;
            justify-content: center;
          }
        }

        .score-bars {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .score-bar {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .score-bar-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .score-bar-label {
          font-size: 14px;
          color: #c9d1d9;
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .score-bar-value {
          font-size: 16px;
          font-weight: 700;
          font-family: 'SF Mono', Monaco, monospace;
        }

        .score-bar-track {
          height: 8px;
          background: #21262d;
          border-radius: 4px;
          overflow: hidden;
        }

        .score-bar-fill {
          height: 100%;
          border-radius: 4px;
          transition: width 1s ease-out;
        }

        .radar-chart {
          display: flex;
          justify-content: center;
        }
      `}</style>
    </div>
  );
};

export default ScoreDisplay;
