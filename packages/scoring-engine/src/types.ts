/**
 * 评分系统类型定义
 * Scoring Engine Type Definitions
 */

/**
 * 单个模拟快照 - 记录某一时刻的系统状态
 */
export interface SimulationSnapshot {
  /** 时间戳（秒） */
  timestamp: number;
  /** 当前等待的乘客列表 */
  waitingPassengers: WaitingPassenger[];
  /** 电梯状态列表 */
  elevators: ElevatorState[];
  /** 已送达乘客数 */
  deliveredCount: number;
  /** 累计能源消耗（相当于电梯移动距离） */
  totalEnergyConsumed: number;
}

/**
 * 等待中的乘客
 */
export interface WaitingPassenger {
  /** 乘客ID */
  id: string;
  /** 起始楼层 */
  fromFloor: number;
  /** 目标楼层 */
  toFloor: number;
  /** 等待开始时间 */
  waitStartTime: number;
  /** 当前等待时间 */
  currentWaitTime: number;
}

/**
 * 电梯状态
 */
export interface ElevatorState {
  /** 电梯ID */
  id: string;
  /** 当前楼层 */
  currentFloor: number;
  /** 当前方向 */
  direction: Direction;
  /** 载客数 */
  passengerCount: number;
  /** 是否运行中 */
  isMoving: boolean;
}

/**
 * 方向枚举
 */
export type Direction = 'up' | 'down' | 'idle';

/**
 * 模拟配置
 */
export interface SimulationConfig {
  /** 电梯数量 */
  elevatorCount: number;
  /** 楼层数 */
  floorCount: number;
  /** 模拟持续时间（秒） */
  simulationDuration: number;
  /** 乘客生成率（每秒） */
  passengerSpawnRate: number;
  /** 调度策略类型 */
  strategyType: StrategyType;
  /** 电梯容量 */
  elevatorCapacity: number;
  /** 电梯速度（楼层/秒） */
  elevatorSpeed: number;
}

/**
 * 调度策略类型
 */
export type StrategyType = 'SCAN' | 'SSTF' | 'ZONED';

/**
 * 评分系统输入
 */
export interface ScoringInput {
  /** 模拟快照序列 */
  snapshots: SimulationSnapshot[];
  /** 模拟持续时间（秒） */
  duration: number;
  /** 模拟配置 */
  config: SimulationConfig;
}

/**
 * 乘客完成记录
 */
export interface CompletedPassenger {
  /** 乘客ID */
  id: string;
  /** 总等待时间（秒） */
  waitTime: number;
  /** 服务时间（从生成到送达） */
  serviceTime: number;
  /** 起始楼层 */
  fromFloor: number;
  /** 目标楼层 */
  toFloor: number;
}

/**
 * 评分细项
 */
export interface ScoreBreakdown {
  /** 等待时间分数 0-100 */
  waitTimeScore: number;
  /** 吞吐量分数 0-100 */
  throughputScore: number;
  /** 能源效率分数 0-100 */
  energyScore: number;
  /** 公平性分数 0-100 */
  fairnessScore: number;
  /** 加权总分 */
  totalScore: number;
}

/**
 * 详细评分结果
 */
export interface ScoringResult extends ScoreBreakdown {
  /** 原始统计数据 */
  statistics: SimulationStatistics;
  /** 评分等级 */
  grade: ScoreGrade;
  /** 评语 */
  feedback: string[];
}

/**
 * 模拟统计数据
 */
export interface SimulationStatistics {
  /** 总生成乘客数 */
  totalPassengersSpawned: number;
  /** 成功送达乘客数 */
  totalPassengersDelivered: number;
  /** 平均等待时间（秒） */
  averageWaitTime: number;
  /** 等待时间标准差 */
  waitTimeStdDev: number;
  /** 最大等待时间（秒） */
  maxWaitTime: number;
  /** 总能源消耗 */
  totalEnergyConsumed: number;
  /** 每乘客平均能耗 */
  energyPerPassenger: number;
  /** 吞吐量（乘客/分钟） */
  throughputPerMinute: number;
  /** 理论最大吞吐量 */
  theoreticalMaxThroughput: number;
  /** 吞吐量达成率 */
  throughputEfficiency: number;
}

/**
 * 评分等级
 */
export type ScoreGrade =
  | 'S'   // 90-100: 完美
  | 'A'   // 80-89: 优秀
  | 'B'   // 70-79: 良好
  | 'C'   // 60-69: 及格
  | 'D'   // 50-59: 一般
  | 'E'   // 30-49: 较差
  | 'F';  // 0-29: 失败

/**
 * 评分权重配置
 */
export interface ScoringWeights {
  /** 等待时间权重 */
  waitTime: number;
  /** 吞吐量权重 */
  throughput: number;
  /** 能源效率权重 */
  energy: number;
  /** 公平性权重 */
  fairness: number;
}

/**
 * 评分阈值配置
 */
export interface ScoringThresholds {
  /** 等待时间阈值（秒） */
  waitTime: {
    excellent: number;  // < 30s
    good: number;       // < 60s
    acceptable: number; // < 120s
    poor: number;       // < 180s
  };
  /** 能源效率阈值（每乘客移动楼层数） */
  energy: {
    excellent: number;  // < 5 floors/passenger
    good: number;       // < 8 floors/passenger
    acceptable: number; // < 12 floors/passenger
    poor: number;       // < 18 floors/passenger
  };
  /** 公平性阈值（变异系数 CV = stdDev/mean） */
  fairness: {
    excellent: number;  // CV < 0.3
    good: number;       // CV < 0.5
    acceptable: number; // CV < 0.8
    poor: number;       // CV < 1.2
  };
}

/**
 * 难度级别配置
 */
export interface DifficultyConfig {
  /** 难度名称 */
  name: string;
  /** 乘客生成率（每秒） */
  spawnRate: number;
  /** 电梯数量 */
  elevatorCount: number;
  /** 预期得分范围 */
  expectedScoreRange: [number, number];
  /** 描述 */
  description: string;
}
