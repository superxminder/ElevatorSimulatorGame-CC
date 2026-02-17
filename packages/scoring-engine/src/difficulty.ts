/**
 * 难度配置模块
 * Difficulty Configuration Module
 *
 * 定义不同难度级别和游戏参数配置
 */

import type { DifficultyConfig, SimulationConfig, StrategyType } from './types.js';

/**
 * 预定义难度配置
 * 从简单到困难，覆盖不同玩家水平
 */
export const DIFFICULTY_CONFIGS: Record<string, DifficultyConfig> = {
  // 简单模式 - 适合新手学习
  easy: {
    name: '简单',
    spawnRate: 0.3,      // 每3秒生成1位乘客
    elevatorCount: 4,    // 4部电梯，资源充裕
    expectedScoreRange: [50, 80],
    description: '宽松的乘客流量，充足的电梯资源，适合熟悉游戏机制。',
  },

  // 普通模式 - 标准挑战
  normal: {
    name: '普通',
    spawnRate: 0.6,      // 每1.7秒生成1位乘客
    elevatorCount: 4,    // 4部电梯，资源适中
    expectedScoreRange: [40, 70],
    description: '平衡的乘客流量，需要合理调度才能取得好成绩。',
  },

  // 困难模式 - 极限挑战
  hard: {
    name: '困难',
    spawnRate: 1.0,      // 每秒生成1位乘客
    elevatorCount: 3,    // 3部电梯，资源紧张
    expectedScoreRange: [30, 60],
    description: '高密度的乘客流量，有限的电梯资源，考验调度能力。',
  },

  // 专家模式 - 大师挑战
  expert: {
    name: '专家',
    spawnRate: 1.5,      // 每秒1.5位乘客
    elevatorCount: 3,    // 3部电梯
    expectedScoreRange: [25, 55],
    description: '极限乘客流量，需要精通调度策略才能获得高分。',
  },

  // 地狱模式 - 不可能的挑战
  nightmare: {
    name: '地狱',
    spawnRate: 2.0,      // 每秒2位乘客
    elevatorCount: 2,    // 仅2部电梯
    expectedScoreRange: [20, 50],
    description: '几乎不可能完成的任务，只有真正的电梯大师才能生存。',
  },
};

/**
 * 自定义难度模板
 * 玩家可以基于这些模板进行调整
 */
export const CUSTOM_TEMPLATES = {
  // 低负载场景 - 测试策略基础性能
  lowLoad: {
    name: '低负载测试',
    spawnRate: 0.2,
    elevatorCount: 4,
    expectedScoreRange: [60, 95],
    description: '极低负载，用于测试策略的理论最优性能。',
  },

  // 中负载场景 - 日常办公模拟
  mediumLoad: {
    name: '中负载办公',
    spawnRate: 0.8,
    elevatorCount: 4,
    expectedScoreRange: [35, 65],
    description: '模拟普通办公楼的高峰期负载。',
  },

  // 高负载场景 - 高峰期挑战
  highLoad: {
    name: '高负载高峰',
    spawnRate: 1.8,
    elevatorCount: 4,
    expectedScoreRange: [25, 55],
    description: '模拟商业中心或交通枢纽的极端高峰期。',
  },

  // 电梯数量变化测试
  singleElevator: {
    name: '单电梯挑战',
    spawnRate: 0.4,
    elevatorCount: 1,
    expectedScoreRange: [30, 60],
    description: '仅使用1部电梯，考验极限调度能力。',
  },

  manyElevators: {
    name: '多电梯调度',
    spawnRate: 2.0,
    elevatorCount: 8,
    expectedScoreRange: [40, 75],
    description: '8部电梯同时运行，考验协调调度能力。',
  },
};

/**
 * 获取难度配置
 * @param difficultyKey 难度键名
 * @returns 难度配置对象
 */
export function getDifficultyConfig(difficultyKey: string): DifficultyConfig {
  return DIFFICULTY_CONFIGS[difficultyKey] || DIFFICULTY_CONFIGS.normal;
}

/**
 * 获取推荐的游戏设置
 * @param difficulty 难度级别
 * @param strategy 调度策略
 * @returns 完整的模拟配置
 */
export function getRecommendedSettings(
  difficulty: string = 'normal',
  strategy: StrategyType = 'SCAN'
): SimulationConfig {
  const config = getDifficultyConfig(difficulty);

  return {
    elevatorCount: config.elevatorCount,
    floorCount: 20,              // 固定20层
    simulationDuration: 300,     // 5分钟模拟
    passengerSpawnRate: config.spawnRate,
    strategyType: strategy,
    elevatorCapacity: 10,        // 标准容量
    elevatorSpeed: 2,            // 2层/秒
  };
}

/**
 * 计算预期得分范围
 * 基于当前配置给出合理的期望
 * @param config 模拟配置
 * @returns 预期得分范围 [min, max]
 */
export function calculateExpectedScoreRange(
  config: SimulationConfig
): [number, number] {
  // 基于配置计算理论负载率
  const theoreticalCapacity = calculateTheoreticalCapacity(config);
  const actualLoad = config.passengerSpawnRate * config.simulationDuration;
  const loadRatio = actualLoad / theoreticalCapacity;

  // 根据负载率确定预期得分
  if (loadRatio < 0.3) {
    // 低负载：容易获得高分
    return [60, 95];
  } else if (loadRatio < 0.6) {
    // 中低负载
    return [50, 85];
  } else if (loadRatio < 0.9) {
    // 中负载
    return [40, 75];
  } else if (loadRatio < 1.2) {
    // 高负载
    return [30, 65];
  } else if (loadRatio < 1.5) {
    // 极高负载
    return [20, 55];
  } else {
    // 超载
    return [15, 45];
  }
}

/**
 * 计算理论处理能力
 * @param config 模拟配置
 * @returns 理论可处理乘客数
 */
function calculateTheoreticalCapacity(config: SimulationConfig): number {
  const { elevatorCount, floorCount, elevatorCapacity, elevatorSpeed, simulationDuration } = config;

  // 平均行程时间
  const avgTripDistance = floorCount / 3;
  const moveTime = avgTripDistance / elevatorSpeed;
  const stopTime = 5;
  const avgTripTime = moveTime + stopTime;

  // 总行程次数
  const totalTrips = (simulationDuration / avgTripTime) * elevatorCount;

  // 理论容量（假设70%满载率）
  const capacity = totalTrips * elevatorCapacity * 0.7;

  return Math.floor(capacity);
}

/**
 * 获取策略推荐难度
 * 不同策略适合不同的负载场景
 * @param strategy 调度策略
 * @returns 推荐的难度配置列表
 */
export function getStrategyRecommendedDifficulties(
  strategy: StrategyType
): string[] {
  switch (strategy) {
    case 'SCAN':
      // SCAN策略平衡，适合所有难度
      return ['easy', 'normal', 'hard', 'expert'];
    case 'SSTF':
      // SSTF在低负载表现优秀，高负载可能出现饥饿
      return ['easy', 'normal', 'hard'];
    case 'ZONED':
      // 分区调度在高负载有优势
      return ['normal', 'hard', 'expert', 'nightmare'];
    default:
      return ['normal'];
  }
}

/**
 * 获取难度调整建议
 * @param currentScore 当前得分
 * @param config 当前配置
 * @returns 调整建议
 */
export function getDifficultyAdjustmentSuggestion(
  currentScore: number,
  config: SimulationConfig
): string {
  const expectedRange = calculateExpectedScoreRange(config);

  if (currentScore > expectedRange[1] + 10) {
    return '您的表现远超预期！建议提高难度或尝试更激进的策略。';
  } else if (currentScore > expectedRange[1]) {
    return '表现出色！可以尝试更高难度挑战。';
  } else if (currentScore < expectedRange[0] - 10) {
    return '得分低于预期，建议降低难度或尝试更保守的策略。';
  } else if (currentScore < expectedRange[0]) {
    return '还有提升空间，可以尝试调整参数或更换策略。';
  }

  return '表现符合预期，继续保持！';
}
