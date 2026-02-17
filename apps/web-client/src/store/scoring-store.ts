/**
 * 评分系统状态管理 Store
 * Scoring System State Management
 *
 * 集成 @elevator-game/scoring-engine 包
 * 管理评分计算、历史记录和对比功能
 */

import { create } from 'zustand';
import {
  calculateScore,
  getGradeDescription,
  type ScoringInput,
  type SimulationSnapshot as EngineSnapshot,
  type SimulationConfig as EngineConfig,
} from '@elevator-game/scoring-engine';
import type { ScoreResult, ScoreComparison, ScoreHistoryFilter } from '../types/scoring';

/**
 * 评分 Store 状态接口
 */
interface ScoringStore {
  // ========== 状态 ==========
  /** 当前评分结果 */
  currentScore: ScoreResult | null;
  /** 评分历史记录 */
  scoreHistory: ScoreResult[];
  /** 是否正在计算 */
  isCalculating: boolean;
  /** 选中的历史记录ID（用于对比） */
  selectedScoreIds: string[];

  // ========== 评分计算 ==========
  /**
   * 计算评分
   * @param snapshots 模拟快照序列
   * @param config 模拟配置
   * @param strategy 策略名称
   */
  calculateScore: (
    snapshots: EngineSnapshot[],
    config: EngineConfig,
    strategy: string
  ) => Promise<void>;

  /**
   * 快速估算评分（用于实时预览）
   * @param stats 当前统计数据
   */
  quickEstimate: (stats: {
    avgWaitTime: number;
    throughput: number;
    energyPerPassenger: number;
    cv: number;
  }) => number;

  // ========== 历史记录管理 ==========
  /** 添加评分到历史 */
  addToHistory: (score: ScoreResult) => void;
  /** 从历史中移除 */
  removeFromHistory: (scoreId: string) => void;
  /** 清空历史 */
  clearHistory: () => void;
  /** 获取过滤后的历史 */
  getFilteredHistory: (filter: ScoreHistoryFilter) => ScoreResult[];

  // ========== 对比功能 ==========
  /** 选择/取消选择评分 */
  toggleScoreSelection: (scoreId: string) => void;
  /** 清空选择 */
  clearSelection: () => void;
  /** 对比选中的评分 */
  compareSelectedScores: () => ScoreComparison | null;
  /** 对比指定评分 */
  compareScores: (scoreIds: string[]) => ScoreComparison;

  // ========== 当前评分操作 ==========
  /** 清除当前评分 */
  clearCurrentScore: () => void;
  /** 从历史加载评分 */
  loadScoreFromHistory: (scoreId: string) => void;
}

/**
 * 生成唯一ID
 */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * 将引擎评分结果转换为前端格式
 */
function convertToScoreResult(
  engineResult: Awaited<ReturnType<typeof calculateScore>>,
  config: EngineConfig,
  strategy: string
): ScoreResult {
  return {
    id: generateId(),
    timestamp: new Date(),
    totalScore: engineResult.totalScore,
    grade: engineResult.grade,
    breakdown: {
      waitTime: engineResult.waitTimeScore,
      throughput: engineResult.throughputScore,
      energy: engineResult.energyScore,
      fairness: engineResult.fairnessScore,
    },
    feedback: engineResult.feedback,
    strategy,
    config,
    stats: {
      avgWaitTime: engineResult.statistics.averageWaitTime,
      totalPassengers: engineResult.statistics.totalPassengersSpawned,
      deliveredPassengers: engineResult.statistics.totalPassengersDelivered,
      deliveryRate:
        engineResult.statistics.totalPassengersSpawned > 0
          ? engineResult.statistics.totalPassengersDelivered /
            engineResult.statistics.totalPassengersSpawned
          : 0,
      maxWaitTime: engineResult.statistics.maxWaitTime,
      energyPerPassenger: engineResult.statistics.energyPerPassenger,
      throughputPerMinute: engineResult.statistics.throughputPerMinute,
    },
  };
}

/**
 * 创建评分 Store
 */
export const useScoringStore = create<ScoringStore>((set, get) => ({
  // 初始状态
  currentScore: null,
  scoreHistory: [],
  isCalculating: false,
  selectedScoreIds: [],

  // ========== 评分计算 ==========
  calculateScore: async (
    snapshots: EngineSnapshot[],
    config: EngineConfig,
    strategy: string
  ) => {
    set({ isCalculating: true });

    try {
      const input: ScoringInput = {
        snapshots,
        duration: config.simulationDuration,
        config,
      };

      const result = calculateScore(input);
      const scoreResult = convertToScoreResult(result, config, strategy);

      set({
        currentScore: scoreResult,
        isCalculating: false,
      });

      // 自动添加到历史
      get().addToHistory(scoreResult);
    } catch (error) {
      console.error('Score calculation failed:', error);
      set({ isCalculating: false });
      throw error;
    }
  },

  quickEstimate: (stats) => {
    // 简化的快速估算逻辑
    const { avgWaitTime, throughput, energyPerPassenger, cv } = stats;

    // 等待时间分数 (40%)
    let waitScore = 100;
    if (avgWaitTime > 30) {
      waitScore = Math.max(0, 100 - (avgWaitTime - 30) * 0.8);
    }

    // 吞吐量分数 (30%)
    const throughputScore = Math.min(100, throughput * 5);

    // 能源效率分数 (15%)
    let energyScore = 100;
    if (energyPerPassenger > 5) {
      energyScore = Math.max(0, 100 - (energyPerPassenger - 5) * 8);
    }

    // 公平性分数 (15%)
    let fairnessScore = 100;
    if (cv > 0.3) {
      fairnessScore = Math.max(0, 100 - (cv - 0.3) * 50);
    }

    return Math.round(
      waitScore * 0.4 +
        throughputScore * 0.3 +
        energyScore * 0.15 +
        fairnessScore * 0.15
    );
  },

  // ========== 历史记录管理 ==========
  addToHistory: (score: ScoreResult) => {
    set((state) => ({
      scoreHistory: [score, ...state.scoreHistory].slice(0, 50), // 最多保留50条
    }));
  },

  removeFromHistory: (scoreId: string) => {
    set((state) => ({
      scoreHistory: state.scoreHistory.filter((s) => s.id !== scoreId),
      selectedScoreIds: state.selectedScoreIds.filter((id) => id !== scoreId),
    }));
  },

  clearHistory: () => {
    set({
      scoreHistory: [],
      selectedScoreIds: [],
    });
  },

  getFilteredHistory: (filter: ScoreHistoryFilter) => {
    const { scoreHistory } = get();

    return scoreHistory.filter((score) => {
      if (filter.strategy && score.strategy !== filter.strategy) return false;
      if (filter.grade && score.grade !== filter.grade) return false;
      if (filter.minScore !== undefined && score.totalScore < filter.minScore)
        return false;
      if (filter.maxScore !== undefined && score.totalScore > filter.maxScore)
        return false;
      if (filter.startDate && score.timestamp < filter.startDate) return false;
      if (filter.endDate && score.timestamp > filter.endDate) return false;
      return true;
    });
  },

  // ========== 对比功能 ==========
  toggleScoreSelection: (scoreId: string) => {
    set((state) => {
      const isSelected = state.selectedScoreIds.includes(scoreId);
      if (isSelected) {
        return {
          selectedScoreIds: state.selectedScoreIds.filter((id) => id !== scoreId),
        };
      } else {
        // 最多选择4个进行对比
        if (state.selectedScoreIds.length >= 4) {
          return {
            selectedScoreIds: [...state.selectedScoreIds.slice(1), scoreId],
          };
        }
        return {
          selectedScoreIds: [...state.selectedScoreIds, scoreId],
        };
      }
    });
  },

  clearSelection: () => {
    set({ selectedScoreIds: [] });
  },

  compareSelectedScores: () => {
    const { selectedScoreIds, scoreHistory } = get();
    if (selectedScoreIds.length < 2) return null;

    const selectedScores = scoreHistory.filter((s) =>
      selectedScoreIds.includes(s.id)
    );

    return get().compareScores(selectedScores.map((s) => s.id));
  },

  compareScores: (scoreIds: string[]) => {
    const { scoreHistory } = get();
    const scores = scoreHistory.filter((s) => scoreIds.includes(s.id));

    if (scores.length < 2) {
      throw new Error('Need at least 2 scores to compare');
    }

    // 找出最佳评分
    const bestScore = scores.reduce((best, current) =>
      current.totalScore > best.totalScore ? current : best
    );

    // 各维度对比
    const dimensions: (keyof ScoreResult['breakdown'])[] = [
      'waitTime',
      'throughput',
      'energy',
      'fairness',
    ];

    const dimensionComparison = {} as ScoreComparison['dimensionComparison'];

    dimensions.forEach((dim) => {
      const sorted = [...scores].sort((a, b) => b.breakdown[dim] - a.breakdown[dim]);
      dimensionComparison[dim] = {
        best: sorted[0],
        worst: sorted[sorted.length - 1],
        diff: sorted[0].breakdown[dim] - sorted[sorted.length - 1].breakdown[dim],
      };
    });

    // 推荐策略
    const strategyScores: Record<string, number> = {};
    scores.forEach((s) => {
      if (!strategyScores[s.strategy]) {
        strategyScores[s.strategy] = 0;
      }
      strategyScores[s.strategy] += s.totalScore;
    });

    const recommendedStrategy = Object.entries(strategyScores).sort(
      (a, b) => b[1] - a[1]
    )[0][0];

    return {
      scores,
      bestScore,
      dimensionComparison,
      recommendedStrategy,
    };
  },

  // ========== 当前评分操作 ==========
  clearCurrentScore: () => {
    set({ currentScore: null });
  },

  loadScoreFromHistory: (scoreId: string) => {
    const { scoreHistory } = get();
    const score = scoreHistory.find((s) => s.id === scoreId);
    if (score) {
      set({ currentScore: score });
    }
  },
}));

/**
 * 获取等级描述
 */
export function getScoreGradeDescription(grade: ScoreResult['grade']): string {
  return getGradeDescription(grade);
}
