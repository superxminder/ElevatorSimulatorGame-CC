/**
 * 评分系统引擎 - 主入口
 * Scoring Engine - Main Entry Point
 *
 * 导出所有类型和函数供外部使用
 */

// 类型导出
export type {
  SimulationSnapshot,
  WaitingPassenger,
  ElevatorState,
  Direction,
  SimulationConfig,
  StrategyType,
  ScoringInput,
  CompletedPassenger,
  ScoreBreakdown,
  ScoringResult,
  SimulationStatistics,
  ScoreGrade,
  ScoringWeights,
  ScoringThresholds,
  DifficultyConfig,
} from './types.js';

// 函数和常量导出
export {
  calculateScore,
  quickEstimateScore,
  getGradeDescription,
  DEFAULT_WEIGHTS,
  DEFAULT_THRESHOLDS,
} from './calculator.js';

// 难度配置导出
export {
  DIFFICULTY_CONFIGS,
  getDifficultyConfig,
  getRecommendedSettings,
} from './difficulty.js';
