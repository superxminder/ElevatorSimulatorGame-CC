/**
 * 评分历史组件
 * ScoreHistory Component
 *
 * 显示历史评分记录列表
 */

import React, { useState } from 'react';
import type { ScoreResult, ScoreHistoryFilter } from '../../types/scoring';
import { GRADE_COLORS, GRADE_NAMES } from '../../types/scoring';

interface ScoreHistoryProps {
  scores: ScoreResult[];
  selectedIds?: string[];
  onSelect?: (scoreId: string) => void;
  onRemove?: (scoreId: string) => void;
  onRerun?: (score: ScoreResult) => void;
  onLoad?: (score: ScoreResult) => void;
  maxDisplay?: number;
  className?: string;
}

/**
 * 策略标签颜色
 */
const STRATEGY_COLORS: Record<string, string> = {
  SCAN: '#00CCFF',
  SSTF: '#FF6B6B',
  ZONED: '#4ECDC4',
  FCFS: '#95E1D3',
  LOOK: '#F38181',
  default: '#8b949e',
};

/**
 * 格式化日期时间
 */
function formatDateTime(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes}分钟前`;
  if (hours < 24) return `${hours}小时前`;
  if (days < 7) return `${days}天前`;

  return date.toLocaleDateString('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * 历史记录项组件
 */
const HistoryItem: React.FC<{
  score: ScoreResult;
  isSelected: boolean;
  onSelect: () => void;
  onRemove: () => void;
  onRerun: () => void;
  onLoad: () => void;
}> = ({ score, isSelected, onSelect, onRemove, onRerun, onLoad }) => {
  const gradeColors = GRADE_COLORS[score.grade];
  const strategyColor = STRATEGY_COLORS[score.strategy] || STRATEGY_COLORS.default;

  return (
    <div
      className={`history-item ${isSelected ? 'selected' : ''}`}
      onClick={onSelect}
    >
      {/* 选择框 */}
      <div className="item-checkbox">
        <div className={`checkbox ${isSelected ? 'checked' : ''}`}>
          {isSelected && <span>✓</span>}
        </div>
      </div>

      {/* 等级徽章 */}
      <div
        className="item-grade"
        style={{
          background: gradeColors.bg,
          color: gradeColors.text,
        }}
      >
        {score.grade}
      </div>

      {/* 分数信息 */}
      <div className="item-info">
        <div className="item-header">
          <span className="item-score">{score.totalScore}分</span>
          <span
            className="item-strategy"
            style={{
              background: `${strategyColor}20`,
              color: strategyColor,
              border: `1px solid ${strategyColor}40`,
            }}
          >
            {score.strategy}
          </span>
        </div>
        <div className="item-meta">
          <span className="item-time">{formatDateTime(score.timestamp)}</span>
          <span className="item-stats">
            {score.stats.deliveredPassengers}/{score.stats.totalPassengers}人
          </span>
        </div>
      </div>

      {/* 操作按钮 */}
      <div className="item-actions">
        <button
          className="action-btn load"
          onClick={(e) => {
            e.stopPropagation();
            onLoad();
          }}
          title="查看详情"
        >
          👁
        </button>
        <button
          className="action-btn rerun"
          onClick={(e) => {
            e.stopPropagation();
            onRerun();
          }}
          title="重新运行"
        >
          ↻
        </button>
        <button
          className="action-btn remove"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          title="删除"
        >
          ×
        </button>
      </div>
    </div>
  );
};

/**
 * 评分历史主组件
 */
export const ScoreHistory: React.FC<ScoreHistoryProps> = ({
  scores,
  selectedIds = [],
  onSelect,
  onRemove,
  onRerun,
  onLoad,
  maxDisplay = 10,
  className = '',
}) => {
  const [filter, setFilter] = useState<ScoreHistoryFilter>({});
  const [showAll, setShowAll] = useState(false);

  // 过滤历史记录
  const filteredScores = scores.filter((score) => {
    if (filter.strategy && score.strategy !== filter.strategy) return false;
    if (filter.grade && score.grade !== filter.grade) return false;
    if (filter.minScore !== undefined && score.totalScore < filter.minScore)
      return false;
    if (filter.maxScore !== undefined && score.totalScore > filter.maxScore)
      return false;
    return true;
  });

  const displayScores = showAll
    ? filteredScores
    : filteredScores.slice(0, maxDisplay);

  const hasMore = filteredScores.length > maxDisplay;

  // 获取所有策略列表
  const strategies = Array.from(new Set(scores.map((s) => s.strategy)));

  return (
    <div className={`score-history ${className}`}>
      {/* 标题栏 */}
      <div className="history-header">
        <h3 className="history-title">📊 历史记录</h3>
        <span className="history-count">{filteredScores.length} 条记录</span>
      </div>

      {/* 过滤器 */}
      <div className="history-filters">
        <select
          className="filter-select"
          value={filter.strategy || ''}
          onChange={(e) =>
            setFilter({ ...filter, strategy: e.target.value || undefined })
          }
        >
          <option value="">所有策略</option>
          {strategies.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        <select
          className="filter-select"
          value={filter.grade || ''}
          onChange={(e) =>
            setFilter({ ...filter, grade: (e.target.value as ScoreResult['grade']) || undefined })
          }
        >
          <option value="">所有等级</option>
          {(['S', 'A', 'B', 'C', 'D', 'E', 'F'] as const).map((g) => (
            <option key={g} value={g}>
              {g} - {GRADE_NAMES[g]}
            </option>
          ))}
        </select>

        <button
          className="filter-clear"
          onClick={() => setFilter({})}
          disabled={Object.keys(filter).length === 0}
        >
          清除筛选
        </button>
      </div>

      {/* 选择提示 */}
      {selectedIds.length > 0 && (
        <div className="selection-info">
          已选择 {selectedIds.length} 项
          {selectedIds.length >= 2 && (
            <span className="selection-hint">（可点击"对比"按钮进行比较）</span>
          )}
        </div>
      )}

      {/* 历史列表 */}
      <div className="history-list">
        {displayScores.length === 0 ? (
          <div className="history-empty">
            <div className="empty-icon">📋</div>
            <p>暂无历史记录</p>
            <p className="empty-hint">运行模拟后将自动保存评分记录</p>
          </div>
        ) : (
          displayScores.map((score) => (
            <HistoryItem
              key={score.id}
              score={score}
              isSelected={selectedIds.includes(score.id)}
              onSelect={() => onSelect?.(score.id)}
              onRemove={() => onRemove?.(score.id)}
              onRerun={() => onRerun?.(score)}
              onLoad={() => onLoad?.(score)}
            />
          ))
        )}
      </div>

      {/* 展开更多 */}
      {hasMore && !showAll && (
        <button className="show-more-btn" onClick={() => setShowAll(true)}>
          显示更多 ({filteredScores.length - maxDisplay})
        </button>
      )}

      {/* 样式 */}
      <style>{`
        .score-history {
          background: linear-gradient(135deg, #1a1f2e 0%, #0d1117 100%);
          border-radius: 16px;
          border: 1px solid #30363d;
          overflow: hidden;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
        }

        .history-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px 20px;
          border-bottom: 1px solid #30363d;
        }

        .history-title {
          font-size: 16px;
          font-weight: 600;
          color: #f0f6fc;
          margin: 0;
        }

        .history-count {
          font-size: 13px;
          color: #8b949e;
        }

        .history-filters {
          display: flex;
          gap: 10px;
          padding: 12px 20px;
          border-bottom: 1px solid #30363d;
          background: #161b22;
          flex-wrap: wrap;
        }

        .filter-select {
          padding: 6px 10px;
          border-radius: 6px;
          border: 1px solid #30363d;
          background: #0d1117;
          color: #c9d1d9;
          font-size: 13px;
          cursor: pointer;
          min-width: 100px;
        }

        .filter-select:focus {
          outline: none;
          border-color: #00CCFF;
        }

        .filter-clear {
          padding: 6px 12px;
          border-radius: 6px;
          border: 1px solid #30363d;
          background: transparent;
          color: #8b949e;
          font-size: 13px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .filter-clear:hover:not(:disabled) {
          border-color: #FF6B6B;
          color: #FF6B6B;
        }

        .filter-clear:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .selection-info {
          padding: 10px 20px;
          background: rgba(0, 204, 255, 0.1);
          border-bottom: 1px solid rgba(0, 204, 255, 0.2);
          font-size: 13px;
          color: #00CCFF;
        }

        .selection-hint {
          margin-left: 8px;
          opacity: 0.8;
        }

        .history-list {
          max-height: 400px;
          overflow-y: auto;
        }

        .history-list::-webkit-scrollbar {
          width: 6px;
        }

        .history-list::-webkit-scrollbar-track {
          background: #0d1117;
        }

        .history-list::-webkit-scrollbar-thumb {
          background: #30363d;
          border-radius: 3px;
        }

        .history-list::-webkit-scrollbar-thumb:hover {
          background: #484f58;
        }

        .history-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 16px;
          border-bottom: 1px solid #21262d;
          cursor: pointer;
          transition: background 0.2s;
        }

        .history-item:hover {
          background: #161b22;
        }

        .history-item.selected {
          background: rgba(0, 204, 255, 0.1);
        }

        .item-checkbox {
          flex-shrink: 0;
        }

        .checkbox {
          width: 18px;
          height: 18px;
          border: 2px solid #484f58;
          border-radius: 4px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 11px;
          color: white;
          transition: all 0.2s;
        }

        .checkbox.checked {
          background: #00CCFF;
          border-color: #00CCFF;
        }

        .item-grade {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 14px;
          font-weight: 800;
          flex-shrink: 0;
        }

        .item-info {
          flex: 1;
          min-width: 0;
        }

        .item-header {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 4px;
        }

        .item-score {
          font-size: 16px;
          font-weight: 700;
          color: #f0f6fc;
          font-family: 'SF Mono', Monaco, monospace;
        }

        .item-strategy {
          font-size: 11px;
          padding: 2px 8px;
          border-radius: 4px;
          font-weight: 600;
          text-transform: uppercase;
        }

        .item-meta {
          display: flex;
          gap: 12px;
          font-size: 12px;
          color: #8b949e;
        }

        .item-actions {
          display: flex;
          gap: 4px;
          opacity: 0;
          transition: opacity 0.2s;
        }

        .history-item:hover .item-actions {
          opacity: 1;
        }

        .action-btn {
          width: 28px;
          height: 28px;
          border-radius: 6px;
          border: none;
          background: #21262d;
          color: #8b949e;
          font-size: 14px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s;
        }

        .action-btn:hover {
          background: #30363d;
          color: #f0f6fc;
        }

        .action-btn.remove:hover {
          background: #FF6B6B;
          color: white;
        }

        .history-empty {
          padding: 40px 20px;
          text-align: center;
        }

        .empty-icon {
          font-size: 48px;
          margin-bottom: 12px;
          opacity: 0.5;
        }

        .history-empty p {
          margin: 0;
          color: #8b949e;
          font-size: 14px;
        }

        .empty-hint {
          font-size: 12px;
          margin-top: 4px;
          opacity: 0.7;
        }

        .show-more-btn {
          width: 100%;
          padding: 12px;
          border: none;
          background: #161b22;
          color: #8b949e;
          font-size: 13px;
          cursor: pointer;
          transition: all 0.2s;
          border-top: 1px solid #30363d;
        }

        .show-more-btn:hover {
          background: #21262d;
          color: #c9d1d9;
        }
      `}</style>
    </div>
  );
};

export default ScoreHistory;
