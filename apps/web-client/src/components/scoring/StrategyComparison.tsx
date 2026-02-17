/**
 * 策略对比组件
 * StrategyComparison Component
 *
 * 允许用户比较不同策略的表现
 */

import React, { useState } from 'react';
import type { ScoreResult, ScoreComparison } from '../../types/scoring';
import { GRADE_COLORS, DIMENSION_NAMES, DIMENSION_ICONS } from '../../types/scoring';

interface StrategyComparisonProps {
  comparison: ScoreComparison;
  onClose?: () => void;
  className?: string;
}

/**
 * 对比雷达图
 */
const ComparisonRadar: React.FC<{ scores: ScoreResult[] }> = ({ scores }) => {
  const size = 280;
  const center = size / 2;
  const radius = 100;

  const dimensions = [
    { key: 'waitTime', label: '等待', angle: -90 },
    { key: 'throughput', label: '吞吐', angle: -30 },
    { key: 'energy', label: '能源', angle: 30 },
    { key: 'fairness', label: '公平', angle: 90 },
  ] as const;

  const colors = ['#00CCFF', '#FF6B6B', '#4ECDC4', '#FFD700'];

  const getPoint = (angle: number, value: number) => {
    const rad = (angle * Math.PI) / 180;
    const r = (value / 100) * radius;
    return {
      x: center + r * Math.cos(rad),
      y: center + r * Math.sin(rad),
    };
  };

  return (
    <div className="comparison-radar">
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
        {scores.map((score, index) => {
          const color = colors[index % colors.length];
          const points = dimensions.map((d) =>
            getPoint(d.angle, score.breakdown[d.key as keyof typeof score.breakdown])
          );
          const polygonPoints = points.map((p) => `${p.x},${p.y}`).join(' ');

          return (
            <g key={score.id}>
              <polygon
                points={polygonPoints}
                fill={`${color}20`}
                stroke={color}
                strokeWidth="2"
              />
              {points.map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r="3" fill={color} />
              ))}
            </g>
          );
        })}

        {/* 标签 */}
        {dimensions.map((d) => {
          const p = getPoint(d.angle, 120);
          return (
            <text
              key={d.key}
              x={p.x}
              y={p.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#AACCFF"
              fontSize="12"
              fontFamily="system-ui"
            >
              {d.label}
            </text>
          );
        })}
      </svg>

      {/* 图例 */}
      <div className="radar-legend">
        {scores.map((score, index) => (
          <div key={score.id} className="legend-item">
            <span
              className="legend-color"
              style={{ background: colors[index % colors.length] }}
            />
            <span className="legend-label">
              {score.strategy} ({score.totalScore}分)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * 对比表格
 */
const ComparisonTable: React.FC<{ comparison: ScoreComparison }> = ({
  comparison,
}) => {
  const { scores, dimensionComparison } = comparison;
  const dimensions: (keyof ScoreResult['breakdown'])[] = [
    'waitTime',
    'throughput',
    'energy',
    'fairness',
  ];

  return (
    <div className="comparison-table-wrapper">
      <table className="comparison-table">
        <thead>
          <tr>
            <th>维度</th>
            {scores.map((s) => (
              <th key={s.id}>{s.strategy}</th>
            ))}
            <th>最佳</th>
          </tr>
        </thead>
        <tbody>
          <tr className="total-row">
            <td>总分数</td>
            {scores.map((s) => (
              <td key={s.id}>
                <span
                  className="score-badge"
                  style={{
                    background: GRADE_COLORS[s.grade].bg,
                    color: GRADE_COLORS[s.grade].text,
                  }}
                >
                  {s.totalScore}
                </span>
              </td>
            ))}
            <td>
              <span className="best-indicator">
                {comparison.bestScore.strategy} ({comparison.bestScore.totalScore})
              </span>
            </td>
          </tr>
          {dimensions.map((dim) => (
            <tr key={dim}>
              <td>
                {DIMENSION_ICONS[dim]} {DIMENSION_NAMES[dim]}
              </td>
              {scores.map((s) => {
                const isBest = s.breakdown[dim] >= dimensionComparison[dim].best.breakdown[dim] - 0.1;
                return (
                  <td key={s.id}>
                    <span className={isBest ? 'best-value' : ''}>
                      {Math.round(s.breakdown[dim])}
                      {isBest && ' ★'}
                    </span>
                  </td>
                );
              })}
              <td>
                <span className="diff-value">
                  +{Math.round(dimensionComparison[dim].diff)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/**
 * 推荐策略提示
 */
const StrategyRecommendation: React.FC<{ comparison: ScoreComparison }> = ({
  comparison,
}) => {
  const { bestScore, dimensionComparison, recommendedStrategy } = comparison;

  const strengths: string[] = [];
  const weaknesses: string[] = [];

  if (bestScore.breakdown.waitTime >= 80) {
    strengths.push('等待时间控制优秀');
  } else if (bestScore.breakdown.waitTime < 60) {
    weaknesses.push('等待时间需要改善');
  }

  if (bestScore.breakdown.throughput >= 80) {
    strengths.push('系统吞吐量高');
  } else if (bestScore.breakdown.throughput < 60) {
    weaknesses.push('吞吐量有待提升');
  }

  if (bestScore.breakdown.energy >= 80) {
    strengths.push('能源效率高');
  }

  if (bestScore.breakdown.fairness >= 80) {
    strengths.push('服务公平性好');
  }

  return (
    <div className="strategy-recommendation">
      <div className="recommendation-header">
        <span className="rec-icon">💡</span>
        <h4>策略推荐</h4>
      </div>

      <div className="recommendation-content">
        <p className="rec-main">
          基于对比分析，推荐在类似场景下使用
          <strong style={{ color: '#00CCFF' }}>{recommendedStrategy}</strong>
          策略
        </p>

        {strengths.length > 0 && (
          <div className="rec-section">
            <span className="rec-label success">优势：</span>
            <ul>
              {strengths.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        )}

        {weaknesses.length > 0 && (
          <div className="rec-section">
            <span className="rec-label warning">注意：</span>
            <ul>
              {weaknesses.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="rec-insight">
          <strong>洞察：</strong>
          {dimensionComparison.waitTime.diff > 15 && (
            <span>不同策略在等待时间上差异显著，选择策略时应优先考虑乘客体验。</span>
          )}
          {dimensionComparison.throughput.diff > 15 && (
            <span>吞吐量差异较大，高负载场景下策略选择尤为关键。</span>
          )}
          {dimensionComparison.waitTime.diff <= 15 &&
            dimensionComparison.throughput.diff <= 15 && (
            <span>各策略表现相近，可根据具体场景灵活选择。</span>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * 策略对比主组件
 */
export const StrategyComparison: React.FC<StrategyComparisonProps> = ({
  comparison,
  onClose,
  className = '',
}) => {
  const [viewMode, setViewMode] = useState<'radar' | 'table'>('radar');

  return (
    <div className={`strategy-comparison ${className}`}>
      {/* 头部 */}
      <div className="comparison-header">
        <div className="header-title">
          <span className="header-icon">📊</span>
          <h3>策略对比分析</h3>
        </div>
        <button className="close-btn" onClick={onClose}>
          ×
        </button>
      </div>

      {/* 视图切换 */}
      <div className="view-toggle">
        <button
          className={viewMode === 'radar' ? 'active' : ''}
          onClick={() => setViewMode('radar')}
        >
          雷达图
        </button>
        <button
          className={viewMode === 'table' ? 'active' : ''}
          onClick={() => setViewMode('table')}
        >
          数据表
        </button>
      </div>

      {/* 对比内容 */}
      <div className="comparison-body">
        {viewMode === 'radar' ? (
          <ComparisonRadar scores={comparison.scores} />
        ) : (
          <ComparisonTable comparison={comparison} />
        )}

        <StrategyRecommendation comparison={comparison} />
      </div>

      {/* 样式 */}
      <style>{`
        .strategy-comparison {
          background: linear-gradient(135deg, #1a1f2e 0%, #0d1117 100%);
          border-radius: 20px;
          border: 1px solid #30363d;
          overflow: hidden;
          box-shadow: 0 16px 64px rgba(0, 0, 0, 0.5);
          max-width: 700px;
          margin: 0 auto;
        }

        .comparison-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 20px 24px;
          background: linear-gradient(135deg, #161b22 0%, #0d1117 100%);
          border-bottom: 1px solid #30363d;
        }

        .header-title {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .header-icon {
          font-size: 24px;
        }

        .header-title h3 {
          margin: 0;
          font-size: 20px;
          font-weight: 700;
          color: #f0f6fc;
        }

        .close-btn {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          border: none;
          background: #21262d;
          color: #8b949e;
          font-size: 20px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s;
        }

        .close-btn:hover {
          background: #FF6B6B;
          color: white;
        }

        .view-toggle {
          display: flex;
          padding: 12px 24px;
          gap: 8px;
          border-bottom: 1px solid #30363d;
          background: #161b22;
        }

        .view-toggle button {
          padding: 8px 16px;
          border-radius: 6px;
          border: 1px solid #30363d;
          background: transparent;
          color: #8b949e;
          font-size: 13px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .view-toggle button:hover {
          border-color: #484f58;
          color: #c9d1d9;
        }

        .view-toggle button.active {
          background: #00CCFF;
          border-color: #00CCFF;
          color: #000;
        }

        .comparison-body {
          padding: 24px;
        }

        .comparison-radar {
          display: flex;
          flex-direction: column;
          align-items: center;
          margin-bottom: 24px;
        }

        .radar-legend {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          gap: 16px;
          margin-top: 16px;
        }

        .legend-item {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 13px;
          color: #c9d1d9;
        }

        .legend-color {
          width: 12px;
          height: 12px;
          border-radius: 3px;
        }

        .comparison-table-wrapper {
          overflow-x: auto;
          margin-bottom: 24px;
        }

        .comparison-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 14px;
        }

        .comparison-table th,
        .comparison-table td {
          padding: 12px 16px;
          text-align: center;
          border-bottom: 1px solid #30363d;
        }

        .comparison-table th {
          background: #161b22;
          color: #8b949e;
          font-weight: 600;
          font-size: 13px;
        }

        .comparison-table td {
          color: #c9d1d9;
        }

        .comparison-table tr:hover td {
          background: rgba(255, 255, 255, 0.02);
        }

        .total-row td {
          font-weight: 600;
          background: rgba(0, 204, 255, 0.05);
        }

        .score-badge {
          display: inline-block;
          padding: 4px 12px;
          border-radius: 6px;
          font-weight: 700;
          font-size: 16px;
        }

        .best-value {
          color: #00FF88;
          font-weight: 600;
        }

        .diff-value {
          color: #00CCFF;
          font-weight: 600;
        }

        .best-indicator {
          color: #00FF88;
          font-weight: 600;
        }

        .strategy-recommendation {
          background: #161b22;
          border-radius: 12px;
          padding: 16px 20px;
          border: 1px solid #30363d;
        }

        .recommendation-header {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 12px;
        }

        .rec-icon {
          font-size: 20px;
        }

        .recommendation-header h4 {
          margin: 0;
          font-size: 16px;
          color: #f0f6fc;
        }

        .recommendation-content {
          font-size: 14px;
          color: #c9d1d9;
        }

        .rec-main {
          margin: 0 0 12px 0;
          line-height: 1.6;
        }

        .rec-section {
          margin-bottom: 12px;
        }

        .rec-label {
          font-weight: 600;
          font-size: 13px;
        }

        .rec-label.success {
          color: #00FF88;
        }

        .rec-label.warning {
          color: #FFAA44;
        }

        .rec-section ul {
          margin: 6px 0 0 0;
          padding-left: 20px;
        }

        .rec-section li {
          margin-bottom: 4px;
          color: #8b949e;
        }

        .rec-insight {
          padding-top: 12px;
          border-top: 1px solid #30363d;
          font-size: 13px;
          color: #8b949e;
        }

        .rec-insight strong {
          color: #00CCFF;
        }
      `}</style>
    </div>
  );
};

export default StrategyComparison;
