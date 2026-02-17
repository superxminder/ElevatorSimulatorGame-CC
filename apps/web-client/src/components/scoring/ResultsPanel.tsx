/**
 * 结果面板组件
 * ResultsPanel Component
 *
 * 模拟结束后显示的完整结果面板
 */

import React, { useState } from 'react';
import type { ScoreResult } from '../../types/scoring';
import { ScoreDisplay } from './ScoreDisplay';
import { ScoreBreakdown } from './ScoreBreakdown';
import { GRADE_COLORS } from '../../types/scoring';

interface ResultsPanelProps {
  score: ScoreResult;
  onRetry?: () => void;
  onSubmitLeaderboard?: (playerName: string) => void;
  onViewHistory?: () => void;
  onCompare?: () => void;
  className?: string;
}

/**
 * 统计卡片组件
 */
const StatCard: React.FC<{
  label: string;
  value: string;
  subValue?: string;
  icon: string;
  color: string;
}> = ({ label, value, subValue, icon, color }) => {
  return (
    <div className="stat-card" style={{ '--card-color': color } as React.CSSProperties}>
      <div className="stat-icon" style={{ color }}>{icon}</div>
      <div className="stat-content">
        <div className="stat-value" style={{ color }}>{value}</div>
        <div className="stat-label">{label}</div>
        {subValue && <div className="stat-sub">{subValue}</div>}
      </div>
    </div>
  );
};

/**
 * 策略评价组件
 */
const StrategyEvaluation: React.FC<{ score: ScoreResult }> = ({ score }) => {
  const evaluations = [
    {
      condition: score.totalScore >= 90,
      title: '🏆 完美调度',
      description: '你的调度策略达到了世界级水平！所有指标都表现优异。',
      color: '#FFD700',
    },
    {
      condition: score.totalScore >= 80,
      title: '🌟 出色表现',
      description: '非常优秀的调度策略，系统运行高效稳定。',
      color: '#00FF88',
    },
    {
      condition: score.totalScore >= 70,
      title: '👍 良好运行',
      description: '调度策略表现良好，基本满足乘客需求。',
      color: '#00CCFF',
    },
    {
      condition: score.totalScore >= 60,
      title: '✓ 及格水平',
      description: '系统运行基本正常，但仍有改进空间。',
      color: '#66AAFF',
    },
    {
      condition: score.totalScore >= 50,
      title: '⚠ 需要优化',
      description: '调度策略存在一些问题，建议调整参数或更换策略。',
      color: '#FFAA44',
    },
    {
      condition: score.totalScore < 50,
      title: '❌ 运行不佳',
      description: '系统运行效率较低，需要大幅改进调度策略。',
      color: '#FF6644',
    },
  ];

  const evaluation = evaluations.find((e) => e.condition) || evaluations[evaluations.length - 1];

  return (
    <div
      className="strategy-evaluation"
      style={{ borderLeftColor: evaluation.color }}
    >
      <h4 style={{ color: evaluation.color }}>{evaluation.title}</h4>
      <p>{evaluation.description}</p>
      <div className="evaluation-strategy">
        使用策略：<span>{score.strategy}</span>
      </div>
    </div>
  );
};

/**
 * 提交排行榜弹窗
 */
const SubmitModal: React.FC<{
  score: ScoreResult;
  onSubmit: (name: string) => void;
  onClose: () => void;
}> = ({ score, onSubmit, onClose }) => {
  const [playerName, setPlayerName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!playerName.trim()) return;
    setIsSubmitting(true);
    await onSubmit(playerName.trim());
    setIsSubmitting(false);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <h3>🏆 提交到排行榜</h3>

        <div className="modal-score-preview">
          <div
            className="preview-grade"
            style={{
              background: GRADE_COLORS[score.grade].bg,
              color: GRADE_COLORS[score.grade].text,
            }}
          >
            {score.grade}
          </div>
          <div className="preview-info">
            <div className="preview-score">{score.totalScore} 分</div>
            <div className="preview-strategy">{score.strategy}</div>
          </div>
        </div>

        <div className="modal-input-group">
          <label>玩家名称</label>
          <input
            type="text"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="输入你的名字"
            maxLength={20}
            autoFocus
          />
        </div>

        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>取消</button>
          <button
            className="btn-primary"
            onClick={handleSubmit}
            disabled={!playerName.trim() || isSubmitting}
          >
            {isSubmitting ? '提交中...' : '提交'}
          </button>
        </div>
      </div>
    </div>
  );
};

/**
 * 结果面板主组件
 */
export const ResultsPanel: React.FC<ResultsPanelProps> = ({
  score,
  onRetry,
  onSubmitLeaderboard,
  onViewHistory,
  onCompare,
  className = '',
}) => {
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'score' | 'breakdown'>('score');

  const gradeColors = GRADE_COLORS[score.grade];

  return (
    <div className={`results-panel ${className}`}>
      {/* 头部 */}
      <div className="results-header">
        <div className="header-title">
          <span className="header-icon">🎯</span>
          <h2>模拟完成</h2>
        </div>
        <div
          className="header-grade"
          style={{
            background: gradeColors.bg,
            color: gradeColors.text,
            boxShadow: gradeColors.glow,
          }}
        >
          {score.grade}
        </div>
      </div>

      {/* 标签切换 */}
      <div className="results-tabs">
        <button
          className={activeTab === 'score' ? 'active' : ''}
          onClick={() => setActiveTab('score')}
        >
          总览
        </button>
        <button
          className={activeTab === 'breakdown' ? 'active' : ''}
          onClick={() => setActiveTab('breakdown')}
        >
          详细分析
        </button>
      </div>

      {/* 内容区域 */}
      <div className="results-content">
        {activeTab === 'score' ? (
          <>
            {/* 评分展示 */}
            <ScoreDisplay score={score} enableAnimation={true} />

            {/* 统计摘要 */}
            <div className="stats-grid">
              <StatCard
                label="平均等待"
                value={`${score.stats.avgWaitTime.toFixed(1)}s`}
                subValue={`最高 ${score.stats.maxWaitTime.toFixed(1)}s`}
                icon="⏱️"
                color="#FF6B6B"
              />
              <StatCard
                label="送达乘客"
                value={`${score.stats.deliveredPassengers}`}
                subValue={`共 ${score.stats.totalPassengers} 人`}
                icon="👥"
                color="#4ECDC4"
              />
              <StatCard
                label="送达率"
                value={`${(score.stats.deliveryRate * 100).toFixed(1)}%`}
                icon="📈"
                color="#00CCFF"
              />
              <StatCard
                label="吞吐量"
                value={`${score.stats.throughputPerMinute.toFixed(1)}`}
                subValue="人/分钟"
                icon="🚀"
                color="#95E1D3"
              />
            </div>

            {/* 策略评价 */}
            <StrategyEvaluation score={score} />
          </>
        ) : (
          <ScoreBreakdown score={score} />
        )}
      </div>

      {/* 操作按钮 */}
      <div className="results-actions">
        <button className="action-btn secondary" onClick={onViewHistory}>
          📊 查看历史
        </button>
        <button className="action-btn secondary" onClick={onCompare}>
          📈 对比
        </button>
        <button
          className="action-btn primary submit"
          onClick={() => setShowSubmitModal(true)}
        >
          🏆 提交排行
        </button>
        <button className="action-btn primary retry" onClick={onRetry}>
          ↻ 再试一次
        </button>
      </div>

      {/* 提交弹窗 */}
      {showSubmitModal && (
        <SubmitModal
          score={score}
          onSubmit={onSubmitLeaderboard || (() => {})}
          onClose={() => setShowSubmitModal(false)}
        />
      )}

      {/* 样式 */}
      <style>{`
        .results-panel {
          background: linear-gradient(135deg, #1a1f2e 0%, #0d1117 100%);
          border-radius: 20px;
          border: 1px solid #30363d;
          overflow: hidden;
          box-shadow: 0 16px 64px rgba(0, 0, 0, 0.5);
          max-width: 800px;
          margin: 0 auto;
        }

        .results-header {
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
          font-size: 28px;
        }

        .header-title h2 {
          margin: 0;
          font-size: 24px;
          font-weight: 700;
          color: #f0f6fc;
        }

        .header-grade {
          width: 48px;
          height: 48px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 24px;
          font-weight: 800;
        }

        .results-tabs {
          display: flex;
          border-bottom: 1px solid #30363d;
          background: #161b22;
        }

        .results-tabs button {
          flex: 1;
          padding: 14px;
          border: none;
          background: transparent;
          color: #8b949e;
          font-size: 14px;
          cursor: pointer;
          transition: all 0.2s;
          border-bottom: 2px solid transparent;
          margin-bottom: -1px;
        }

        .results-tabs button:hover {
          color: #c9d1d9;
          background: rgba(255, 255, 255, 0.05);
        }

        .results-tabs button.active {
          color: #00CCFF;
          border-bottom-color: #00CCFF;
        }

        .results-content {
          padding: 24px;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
          gap: 16px;
          margin-top: 24px;
        }

        .stat-card {
          background: #161b22;
          border-radius: 12px;
          padding: 16px;
          border: 1px solid #30363d;
          display: flex;
          align-items: flex-start;
          gap: 12px;
          transition: transform 0.2s, border-color 0.2s;
        }

        .stat-card:hover {
          transform: translateY(-2px);
          border-color: var(--card-color);
        }

        .stat-icon {
          font-size: 24px;
          line-height: 1;
        }

        .stat-content {
          flex: 1;
        }

        .stat-value {
          font-size: 24px;
          font-weight: 700;
          font-family: 'SF Mono', Monaco, monospace;
          line-height: 1;
        }

        .stat-label {
          font-size: 12px;
          color: #8b949e;
          margin-top: 4px;
        }

        .stat-sub {
          font-size: 11px;
          color: #6e7681;
          margin-top: 2px;
        }

        .strategy-evaluation {
          margin-top: 24px;
          padding: 16px 20px;
          background: #161b22;
          border-radius: 12px;
          border-left: 4px solid;
        }

        .strategy-evaluation h4 {
          margin: 0 0 8px 0;
          font-size: 16px;
        }

        .strategy-evaluation p {
          margin: 0;
          font-size: 14px;
          color: #c9d1d9;
          line-height: 1.5;
        }

        .evaluation-strategy {
          margin-top: 12px;
          padding-top: 12px;
          border-top: 1px solid #30363d;
          font-size: 13px;
          color: #8b949e;
        }

        .evaluation-strategy span {
          color: #00CCFF;
          font-weight: 600;
          margin-left: 4px;
        }

        .results-actions {
          display: flex;
          gap: 12px;
          padding: 20px 24px;
          background: #161b22;
          border-top: 1px solid #30363d;
          flex-wrap: wrap;
        }

        .action-btn {
          flex: 1;
          min-width: 120px;
          padding: 12px 20px;
          border-radius: 10px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
          border: none;
        }

        .action-btn.secondary {
          background: #21262d;
          color: #c9d1d9;
          border: 1px solid #30363d;
        }

        .action-btn.secondary:hover {
          background: #30363d;
          color: #f0f6fc;
        }

        .action-btn.primary {
          color: white;
        }

        .action-btn.submit {
          background: linear-gradient(135deg, #FFD700 0%, #FFA500 100%);
          color: #000;
        }

        .action-btn.submit:hover {
          box-shadow: 0 0 20px rgba(255, 215, 0, 0.4);
        }

        .action-btn.retry {
          background: linear-gradient(135deg, #00CCFF 0%, #0088FF 100%);
        }

        .action-btn.retry:hover {
          box-shadow: 0 0 20px rgba(0, 204, 255, 0.4);
        }

        /* Modal Styles */
        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.8);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          padding: 20px;
        }

        .modal-content {
          background: linear-gradient(135deg, #1a1f2e 0%, #0d1117 100%);
          border-radius: 16px;
          border: 1px solid #30363d;
          padding: 24px;
          max-width: 400px;
          width: 100%;
          box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5);
        }

        .modal-content h3 {
          margin: 0 0 20px 0;
          font-size: 20px;
          color: #f0f6fc;
          text-align: center;
        }

        .modal-score-preview {
          display: flex;
          align-items: center;
          gap: 16px;
          padding: 16px;
          background: #161b22;
          border-radius: 12px;
          margin-bottom: 20px;
        }

        .preview-grade {
          width: 56px;
          height: 56px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 28px;
          font-weight: 800;
        }

        .preview-info {
          flex: 1;
        }

        .preview-score {
          font-size: 24px;
          font-weight: 700;
          color: #f0f6fc;
          font-family: 'SF Mono', Monaco, monospace;
        }

        .preview-strategy {
          font-size: 13px;
          color: #8b949e;
          margin-top: 2px;
        }

        .modal-input-group {
          margin-bottom: 20px;
        }

        .modal-input-group label {
          display: block;
          font-size: 13px;
          color: #8b949e;
          margin-bottom: 8px;
        }

        .modal-input-group input {
          width: 100%;
          padding: 12px 16px;
          border-radius: 8px;
          border: 1px solid #30363d;
          background: #0d1117;
          color: #f0f6fc;
          font-size: 16px;
          box-sizing: border-box;
        }

        .modal-input-group input:focus {
          outline: none;
          border-color: #00CCFF;
        }

        .modal-actions {
          display: flex;
          gap: 12px;
        }

        .btn-secondary, .btn-primary {
          flex: 1;
          padding: 12px;
          border-radius: 8px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
          border: none;
        }

        .btn-secondary {
          background: #21262d;
          color: #c9d1d9;
          border: 1px solid #30363d;
        }

        .btn-secondary:hover {
          background: #30363d;
        }

        .btn-primary {
          background: linear-gradient(135deg, #00CCFF 0%, #0088FF 100%);
          color: white;
        }

        .btn-primary:hover:not(:disabled) {
          box-shadow: 0 0 20px rgba(0, 204, 255, 0.4);
        }

        .btn-primary:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  );
};

export default ResultsPanel;
