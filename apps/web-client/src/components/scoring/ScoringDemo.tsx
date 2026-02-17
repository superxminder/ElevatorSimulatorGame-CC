/**
 * 评分系统演示组件
 * Scoring Demo Component
 *
 * 展示如何使用评分系统的各个组件
 */

import React, { useState } from 'react';
import { useScoringStore } from '../../store/scoring-store';
import { ScoreDisplay } from './ScoreDisplay';
import { ScoreBreakdown } from './ScoreBreakdown';
import { ScoreHistory } from './ScoreHistory';
import { ResultsPanel } from './ResultsPanel';
import { StrategyComparison } from './StrategyComparison';
import type { ScoreResult } from '../../types/scoring';

/**
 * 生成示例评分数据
 */
function generateSampleScore(strategy: string = 'SCAN'): ScoreResult {
  const scores: Record<string, Partial<ScoreResult>> = {
    SCAN: {
      totalScore: 85,
      grade: 'A',
      breakdown: {
        waitTime: 88,
        throughput: 82,
        energy: 85,
        fairness: 86,
      },
    },
    SSTF: {
      totalScore: 78,
      grade: 'B',
      breakdown: {
        waitTime: 92,
        throughput: 75,
        energy: 70,
        fairness: 65,
      },
    },
    ZONED: {
      totalScore: 72,
      grade: 'B',
      breakdown: {
        waitTime: 70,
        throughput: 85,
        energy: 80,
        fairness: 75,
      },
    },
  };

  const score = scores[strategy] || scores.SCAN;

  return {
    id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    timestamp: new Date(),
    totalScore: score.totalScore!,
    grade: score.grade as ScoreResult['grade'],
    breakdown: score.breakdown as ScoreResult['breakdown'],
    feedback: [
      '等待时间表现良好，大多数乘客感到满意。',
      '系统吞吐量优秀，高效处理了所有乘客需求。',
      '能源效率较高，调度策略较为节能。',
      '服务公平性良好，乘客体验相对一致。',
    ],
    strategy,
    config: {
      elevatorCount: 4,
      floorCount: 20,
      simulationDuration: 300,
      passengerSpawnRate: 0.6,
      strategyType: strategy as 'SCAN' | 'SSTF' | 'ZONED',
      elevatorCapacity: 10,
      elevatorSpeed: 2,
    },
    stats: {
      avgWaitTime: 45.5,
      totalPassengers: 180,
      deliveredPassengers: 165,
      deliveryRate: 0.917,
      maxWaitTime: 120,
      energyPerPassenger: 6.5,
      throughputPerMinute: 33,
    },
  };
}

/**
 * 评分系统演示
 */
export const ScoringDemo: React.FC = () => {
  const {
    scoreHistory,
    selectedScoreIds,
    toggleScoreSelection,
    removeFromHistory,
    clearHistory,
    compareScores,
  } = useScoringStore();

  const [showResults, setShowResults] = useState(false);
  const [showComparison, setShowComparison] = useState(false);
  const [demoScore, setDemoScore] = useState<ScoreResult | null>(null);

  // 生成示例数据
  const handleGenerateSample = (strategy: string) => {
    const score = generateSampleScore(strategy);
    setDemoScore(score);
    useScoringStore.getState().addToHistory(score);
  };

  // 获取对比数据
  const comparison = selectedScoreIds.length >= 2
    ? compareScores(selectedScoreIds)
    : null;

  return (
    <div className="scoring-demo">
      <h1>评分系统演示</h1>

      {/* 控制按钮 */}
      <div className="demo-controls">
        <h3>生成示例数据</h3>
        <button onClick={() => handleGenerateSample('SCAN')}>
          SCAN策略 (优秀)
        </button>
        <button onClick={() => handleGenerateSample('SSTF')}>
          SSTF策略 (良好)
        </button>
        <button onClick={() => handleGenerateSample('ZONED')}>
          ZONED策略 (良好)
        </button>
        <button onClick={() => setShowResults(!showResults)}>
          {showResults ? '隐藏' : '显示'}结果面板
        </button>
        <button onClick={() => setShowComparison(!showComparison)}>
          {showComparison ? '隐藏' : '显示'}对比面板
        </button>
        <button onClick={clearHistory} className="danger">
          清空历史
        </button>
      </div>

      {/* 评分展示 */}
      {demoScore && (
        <div className="demo-section">
          <h2>ScoreDisplay 组件</h2>
          <ScoreDisplay score={demoScore} enableAnimation={true} />
        </div>
      )}

      {/* 评分详情 */}
      {demoScore && (
        <div className="demo-section">
          <h2>ScoreBreakdown 组件</h2>
          <ScoreBreakdown score={demoScore} />
        </div>
      )}

      {/* 历史记录 */}
      <div className="demo-section">
        <h2>ScoreHistory 组件</h2>
        <ScoreHistory
          scores={scoreHistory}
          selectedIds={selectedScoreIds}
          onSelect={toggleScoreSelection}
          onRemove={removeFromHistory}
          onRerun={(score) => handleGenerateSample(score.strategy)}
          onLoad={(score) => setDemoScore(score)}
        />
      </div>

      {/* 结果面板 */}
      {showResults && demoScore && (
        <div className="demo-modal" onClick={() => setShowResults(false)}>
          <div onClick={(e) => e.stopPropagation()}>
            <ResultsPanel
              score={demoScore}
              onRetry={() => handleGenerateSample(demoScore.strategy)}
              onSubmitLeaderboard={(name) => {
                alert(`提交成功！玩家: ${name}, 分数: ${demoScore.totalScore}`);
              }}
              onViewHistory={() => setShowResults(false)}
              onCompare={() => {
                setShowResults(false);
                setShowComparison(true);
              }}
            />
          </div>
        </div>
      )}

      {/* 对比面板 */}
      {showComparison && comparison && (
        <div className="demo-modal" onClick={() => setShowComparison(false)}>
          <div onClick={(e) => e.stopPropagation()}>
            <StrategyComparison
              comparison={comparison}
              onClose={() => setShowComparison(false)}
            />
          </div>
        </div>
      )}

      {/* 样式 */}
      <style>{`
        .scoring-demo {
          padding: 20px;
          max-width: 1200px;
          margin: 0 auto;
          background: #0d1117;
          min-height: 100vh;
          color: #c9d1d9;
        }

        h1 {
          color: #f0f6fc;
          margin-bottom: 24px;
        }

        h2 {
          color: #00CCFF;
          font-size: 18px;
          margin-bottom: 16px;
        }

        h3 {
          color: #8b949e;
          font-size: 14px;
          margin-bottom: 12px;
        }

        .demo-controls {
          background: #161b22;
          padding: 20px;
          border-radius: 12px;
          margin-bottom: 24px;
          border: 1px solid #30363d;
        }

        .demo-controls button {
          margin-right: 10px;
          margin-bottom: 10px;
          padding: 10px 16px;
          border-radius: 8px;
          border: 1px solid #30363d;
          background: #21262d;
          color: #c9d1d9;
          cursor: pointer;
          transition: all 0.2s;
        }

        .demo-controls button:hover {
          background: #30363d;
          border-color: #00CCFF;
        }

        .demo-controls button.danger:hover {
          border-color: #FF6B6B;
          background: #FF6B6B20;
        }

        .demo-section {
          margin-bottom: 32px;
        }

        .demo-modal {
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
          overflow-y: auto;
        }

        .demo-modal > div {
          max-width: 100%;
        }
      `}</style>
    </div>
  );
};

export default ScoringDemo;
