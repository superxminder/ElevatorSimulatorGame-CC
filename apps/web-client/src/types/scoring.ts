/**
 * 前端评分系统类型定义
 * Frontend Scoring System Type Definitions
 */

import type { SimulationConfig as ScoringEngineConfig } from '@elevator-game/scoring-engine';

/**
 * 评分结果 - 前端扩展版本
 */
export interface ScoreResult {
  /** 唯一ID */
  id: string;
  /** 时间戳 */
  timestamp: Date;
  /** 总分数 (0-100) */
  totalScore: number;
  /** 等级 */
  grade: 'S' | 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
  /** 四维度分数明细 */
  breakdown: {
    waitTime: number;
    throughput: number;
    energy: number;
    fairness: number;
  };
  /** 改进建议 */
  feedback: string[];
  /** 使用的策略 */
  strategy: string;
  /** 模拟配置 */
  config: SimulationConfig;
  /** 统计数据 */
  stats: {
    avgWaitTime: number;
    totalPassengers: number;
    deliveredPassengers: number;
    deliveryRate: number;
    maxWaitTime: number;
    energyPerPassenger: number;
    throughputPerMinute: number;
  };
}

/**
 * 评分对比结果
 */
export interface ScoreComparison {
  /** 对比的评分列表 */
  scores: ScoreResult[];
  /** 最佳评分 */
  bestScore: ScoreResult;
  /** 各维度对比 */
  dimensionComparison: {
    waitTime: { best: ScoreResult; worst: ScoreResult; diff: number };
    throughput: { best: ScoreResult; worst: ScoreResult; diff: number };
    energy: { best: ScoreResult; worst: ScoreResult; diff: number };
    fairness: { best: ScoreResult; worst: ScoreResult; diff: number };
  };
  /** 推荐策略 */
  recommendedStrategy: string;
}

/**
 * 模拟配置 - 前端版本
 */
export interface SimulationConfig extends ScoringEngineConfig {}

/**
 * 评分历史过滤器
 */
export interface ScoreHistoryFilter {
  strategy?: string;
  grade?: ScoreResult['grade'];
  minScore?: number;
  maxScore?: number;
  startDate?: Date;
  endDate?: Date;
}

/**
 * 评分展示配置
 */
export interface ScoreDisplayConfig {
  /** 是否显示动画 */
  enableAnimation: boolean;
  /** 动画持续时间（毫秒） */
  animationDuration: number;
  /** 主题 */
  theme: 'dark' | 'light';
}

/**
 * 等级颜色配置
 */
export const GRADE_COLORS: Record<ScoreResult['grade'], { bg: string; text: string; glow: string }> = {
  S: { bg: '#FFD700', text: '#000000', glow: '0 0 20px #FFD700' },
  A: { bg: '#00FF88', text: '#000000', glow: '0 0 15px #00FF88' },
  B: { bg: '#00CCFF', text: '#000000', glow: '0 0 12px #00CCFF' },
  C: { bg: '#66AAFF', text: '#000000', glow: '0 0 10px #66AAFF' },
  D: { bg: '#FFAA44', text: '#000000', glow: '0 0 10px #FFAA44' },
  E: { bg: '#FF6644', text: '#FFFFFF', glow: '0 0 10px #FF6644' },
  F: { bg: '#FF2244', text: '#FFFFFF', glow: '0 0 15px #FF2244' },
};

/**
 * 等级名称映射
 */
export const GRADE_NAMES: Record<ScoreResult['grade'], string> = {
  S: '完美',
  A: '优秀',
  B: '良好',
  C: '及格',
  D: '一般',
  E: '较差',
  F: '失败',
};

/**
 * 维度名称映射
 */
export const DIMENSION_NAMES: Record<keyof ScoreResult['breakdown'], string> = {
  waitTime: '等待时间',
  throughput: '吞吐量',
  energy: '能源效率',
  fairness: '公平性',
};

/**
 * 维度图标（Unicode）
 */
export const DIMENSION_ICONS: Record<keyof ScoreResult['breakdown'], string> = {
  waitTime: '⏱️',
  throughput: '🚀',
  energy: '⚡',
  fairness: '⚖️',
};
