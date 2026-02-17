/**
 * 评分详情组件
 * ScoreBreakdown Component
 *
 * 显示四个维度的详细分数和改进建议
 */

import React, { useState } from 'react';
import type { ScoreResult } from '../../types/scoring';
import { DIMENSION_NAMES, DIMENSION_ICONS } from '../../types/scoring';

interface ScoreBreakdownProps {
  score: ScoreResult;
  className?: string;
}

type DimensionKey = keyof ScoreResult['breakdown'];
type TabType = DimensionKey | 'feedback';

/**
 * 维度详情配置
 */
const DIMENSION_DETAILS: Record<
  DimensionKey,
  {
    title: string;
    description: string;
    metrics: { label: string; getValue: (score: ScoreResult) => string }[];
    tips: string[];
    color: string;
  }
> = {
  waitTime: {
    title: '等待时间',
    description: '乘客从按下按钮到进入电梯的平均等待时间',
    metrics: [
      { label: '平均等待', getValue: (s) => `${s.stats.avgWaitTime.toFixed(1)}s` },
      { label: '最大等待', getValue: (s) => `${s.stats.maxWaitTime.toFixed(1)}s` },
    ],
    tips: [
      '减少电梯响应时间，优化调度算法',
      '合理分配电梯资源，避免集中停靠',
      '考虑增加电梯数量或提高运行速度',
      '使用预测性调度，提前到达繁忙楼层',
    ],
    color: '#FF6B6B',
  },
  throughput: {
    title: '吞吐量',
    description: '系统每分钟能够处理的乘客数量',
    metrics: [
      { label: '每分钟处理', getValue: (s) => `${s.stats.throughputPerMinute.toFixed(1)}人` },
      { label: '送达率', getValue: (s) => `${(s.stats.deliveryRate * 100).toFixed(1)}%` },
      { label: '总乘客数', getValue: (s) => `${s.stats.totalPassengers}人` },
    ],
    tips: [
      '优化电梯停靠顺序，减少往返次数',
      '提高电梯容量利用率',
      '在高负载时启用快速模式',
      '合理设置电梯分区策略',
    ],
    color: '#4ECDC4',
  },
  energy: {
    title: '能源效率',
    description: '每运送一位乘客所消耗的能源（以楼层移动计算）',
    metrics: [
      { label: '每乘客能耗', getValue: (s) => `${s.stats.energyPerPassenger.toFixed(1)}层` },
    ],
    tips: [
      '减少电梯空驶行程',
      '合并同方向请求',
      '优化电梯待机策略',
      '使用能量回收技术（如适用）',
    ],
    color: '#95E1D3',
  },
  fairness: {
    title: '公平性',
    description: '所有乘客等待时间的分布均匀程度',
    metrics: [
      { label: '等待时间标准差', getValue: (s) => `${(s.stats.maxWaitTime - s.stats.avgWaitTime).toFixed(1)}s` },
    ],
    tips: [
      '避免某些楼层长期得不到服务',
      '设置最大等待时间限制',
      '平衡远近楼层的服务优先级',
      '防止个别乘客等待时间过长',
    ],
    color: '#F38181',
  },
};

/**
 * 分数等级标签
 */
const ScoreLevelBadge: React.FC<{ score: number }> = ({ score }) => {
  let level: string;
  let color: string;

  if (score >= 90) {
    level = '优秀';
    color = '#00FF88';
  } else if (score >= 70) {
    level = '良好';
    color = '#00CCFF';
  } else if (score >= 50) {
    level = '一般';
    color = '#FFAA44';
  } else {
    level = '需改进';
    color = '#FF6644';
  }

  return (
    <span
      className="score-level-badge"
      style={{
        background: `${color}20`,
        color,
        border: `1px solid ${color}40`,
      }}
    >
      {level}
    </span>
  );
};

/**
 * 维度详情面板
 */
const DimensionPanel: React.FC<{
  dimension: DimensionKey;
  score: ScoreResult;
}> = ({ dimension, score }) => {
  const details = DIMENSION_DETAILS[dimension];
  const dimensionScore = score.breakdown[dimension];

  return (
    <div className="dimension-panel">
      <div className="dimension-header">
        <div className="dimension-title-section">
          <span
            className="dimension-icon"
            style={{ color: details.color }}
          >
            {DIMENSION_ICONS[dimension]}
          </span>
          <div>
            <h4 className="dimension-title">{details.title}</h4>
            <p className="dimension-description">{details.description}</p>
          </div>
        </div>
        <div className="dimension-score-section">
          <span
            className="dimension-score"
            style={{ color: details.color }}
          >
            {Math.round(dimensionScore)}
          </span>
          <ScoreLevelBadge score={dimensionScore} />
        </div>
      </div>

      <div className="dimension-metrics">
        {details.metrics.map((metric, index) => (
          <div key={index} className="metric-card">
            <span className="metric-label">{metric.label}</span>
            <span className="metric-value">{metric.getValue(score)}</span>
          </div>
        ))}
      </div>

      <div className="dimension-tips">
        <h5 className="tips-title">改进建议</h5>
        <ul className="tips-list">
          {details.tips.map((tip, index) => (
            <li
              key={index}
              className="tip-item"
              style={{ '--tip-color': details.color } as React.CSSProperties}
            >
              {tip}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

/**
 * 反馈面板
 */
const FeedbackPanel: React.FC<{ feedback: string[] }> = ({ feedback }) => {
  return (
    <div className="feedback-panel">
      <h4 className="feedback-title">系统评价</h4>
      <div className="feedback-list">
        {feedback.map((item, index) => (
          <div key={index} className="feedback-item">
            <span className="feedback-bullet">▸</span>
            <span className="feedback-text">{item}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * 评分详情主组件
 */
export const ScoreBreakdown: React.FC<ScoreBreakdownProps> = ({
  score,
  className = '',
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('waitTime');

  const tabs: { key: TabType; label: string; icon: string }[] = [
    { key: 'waitTime', label: DIMENSION_NAMES.waitTime, icon: DIMENSION_ICONS.waitTime },
    { key: 'throughput', label: DIMENSION_NAMES.throughput, icon: DIMENSION_ICONS.throughput },
    { key: 'energy', label: DIMENSION_NAMES.energy, icon: DIMENSION_ICONS.energy },
    { key: 'fairness', label: DIMENSION_NAMES.fairness, icon: DIMENSION_ICONS.fairness },
    { key: 'feedback', label: '综合评价', icon: '📝' },
  ];

  return (
    <div className={`score-breakdown ${className}`}>
      {/* 标签栏 */}
      <div className="breakdown-tabs">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            className={`tab-button ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            <span className="tab-icon">{tab.icon}</span>
            <span className="tab-label">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* 内容区域 */}
      <div className="breakdown-content">
        {activeTab === 'feedback' ? (
          <FeedbackPanel feedback={score.feedback} />
        ) : (
          <DimensionPanel dimension={activeTab} score={score} />
        )}
      </div>

      {/* 样式 */}
      <style>{`
        .score-breakdown {
          background: linear-gradient(135deg, #1a1f2e 0%, #0d1117 100%);
          border-radius: 16px;
          border: 1px solid #30363d;
          overflow: hidden;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
        }

        .breakdown-tabs {
          display: flex;
          border-bottom: 1px solid #30363d;
          overflow-x: auto;
          scrollbar-width: none;
        }

        .breakdown-tabs::-webkit-scrollbar {
          display: none;
        }

        .tab-button {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 14px 16px;
          background: transparent;
          border: none;
          color: #8b949e;
          font-size: 14px;
          cursor: pointer;
          transition: all 0.2s;
          white-space: nowrap;
          border-bottom: 2px solid transparent;
          margin-bottom: -1px;
        }

        .tab-button:hover {
          color: #c9d1d9;
          background: rgba(255, 255, 255, 0.05);
        }

        .tab-button.active {
          color: #00CCFF;
          border-bottom-color: #00CCFF;
          background: rgba(0, 204, 255, 0.05);
        }

        .tab-icon {
          font-size: 16px;
        }

        .breakdown-content {
          padding: 20px;
        }

        .dimension-panel {
          animation: fadeIn 0.3s ease-out;
        }

        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .dimension-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 20px;
          padding-bottom: 16px;
          border-bottom: 1px solid #21262d;
        }

        .dimension-title-section {
          display: flex;
          gap: 12px;
        }

        .dimension-icon {
          font-size: 32px;
          line-height: 1;
        }

        .dimension-title {
          font-size: 18px;
          font-weight: 600;
          color: #f0f6fc;
          margin: 0 0 4px 0;
        }

        .dimension-description {
          font-size: 13px;
          color: #8b949e;
          margin: 0;
        }

        .dimension-score-section {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 6px;
        }

        .dimension-score {
          font-size: 36px;
          font-weight: 800;
          font-family: 'SF Mono', Monaco, monospace;
          line-height: 1;
        }

        .score-level-badge {
          font-size: 11px;
          padding: 2px 8px;
          border-radius: 10px;
          font-weight: 600;
          text-transform: uppercase;
        }

        .dimension-metrics {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
          gap: 12px;
          margin-bottom: 20px;
        }

        .metric-card {
          background: #161b22;
          border-radius: 8px;
          padding: 12px;
          border: 1px solid #30363d;
        }

        .metric-label {
          display: block;
          font-size: 12px;
          color: #8b949e;
          margin-bottom: 4px;
        }

        .metric-value {
          display: block;
          font-size: 20px;
          font-weight: 700;
          color: #f0f6fc;
          font-family: 'SF Mono', Monaco, monospace;
        }

        .dimension-tips {
          background: #161b22;
          border-radius: 8px;
          padding: 16px;
          border: 1px solid #30363d;
        }

        .tips-title {
          font-size: 14px;
          font-weight: 600;
          color: #f0f6fc;
          margin: 0 0 12px 0;
        }

        .tips-list {
          list-style: none;
          padding: 0;
          margin: 0;
        }

        .tip-item {
          position: relative;
          padding-left: 16px;
          margin-bottom: 8px;
          font-size: 13px;
          color: #c9d1d9;
          line-height: 1.5;
        }

        .tip-item:last-child {
          margin-bottom: 0;
        }

        .tip-item::before {
          content: '';
          position: absolute;
          left: 0;
          top: 8px;
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: var(--tip-color, #00CCFF);
        }

        .feedback-panel {
          animation: fadeIn 0.3s ease-out;
        }

        .feedback-title {
          font-size: 16px;
          font-weight: 600;
          color: #f0f6fc;
          margin: 0 0 16px 0;
        }

        .feedback-list {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .feedback-item {
          display: flex;
          gap: 10px;
          padding: 12px 16px;
          background: #161b22;
          border-radius: 8px;
          border: 1px solid #30363d;
        }

        .feedback-bullet {
          color: #00CCFF;
          font-size: 14px;
          line-height: 1.5;
        }

        .feedback-text {
          font-size: 14px;
          color: #c9d1d9;
          line-height: 1.5;
        }
      `}</style>
    </div>
  );
};

export default ScoreBreakdown;
