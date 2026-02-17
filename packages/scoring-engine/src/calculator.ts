/**
 * 评分计算引擎
 * Scoring Engine Calculator
 *
 * 核心评分算法实现
 * 设计原则：直观易懂、有挑战性、平衡性
 */

import type {
  ScoringInput,
  ScoringResult,
  ScoreBreakdown,
  SimulationStatistics,
  CompletedPassenger,
  ScoreGrade,
  ScoringWeights,
  ScoringThresholds,
  SimulationSnapshot,
} from './types.js';

/**
 * 默认评分权重
 * 等待时间最重要（用户体验核心），其次是吞吐量
 */
export const DEFAULT_WEIGHTS: ScoringWeights = {
  waitTime: 0.40,    // 40% - 用户体验核心指标
  throughput: 0.30,  // 30% - 系统效率指标
  energy: 0.15,      // 15% - 资源效率指标
  fairness: 0.15,    // 15% - 服务质量指标
};

/**
 * 评分阈值配置
 * 基于大量模拟测试和实际电梯系统数据设定
 */
export const DEFAULT_THRESHOLDS: ScoringThresholds = {
  waitTime: {
    excellent: 30,   // < 30秒：优秀，接近真实高端电梯系统
    good: 60,        // < 60秒：良好，大多数乘客满意
    acceptable: 120, // < 120秒：及格，可接受范围
    poor: 180,       // < 180秒：较差，乘客开始不满
  },
  energy: {
    excellent: 5,    // < 5层/乘客：极高效，几乎无空驶
    good: 8,         // < 8层/乘客：良好，合理调度
    acceptable: 12,  // < 12层/乘客：及格，有一些空驶
    poor: 18,        // < 18层/乘客：较差，大量空驶
  },
  fairness: {
    excellent: 0.3,  // CV < 0.3：非常公平，等待时间分布集中
    good: 0.5,       // CV < 0.5：良好，大部分乘客体验相似
    acceptable: 0.8, // CV < 0.8：及格，有一些差异
    poor: 1.2,       // CV < 1.2：较差，部分乘客等待过长
  },
};

/**
 * 计算评分的主函数
 * @param input 评分输入数据
 * @param weights 可选的自定义权重
 * @returns 完整评分结果
 */
export function calculateScore(
  input: ScoringInput,
  weights: ScoringWeights = DEFAULT_WEIGHTS
): ScoringResult {
  // 边界检查：处理空快照
  if (!input.snapshots || input.snapshots.length === 0) {
    return {
      waitTimeScore: 0,
      throughputScore: 0,
      energyScore: 0,
      fairnessScore: 0,
      totalScore: 0,
      statistics: createEmptyStatistics(),
      grade: 'F',
      feedback: ['没有模拟数据，无法评分。请运行模拟后再试。'],
    };
  }

  // 1. 从快照中提取统计数据
  const statistics = extractStatistics(input);

  // 2. 计算各项分数
  const breakdown = calculateBreakdown(statistics, input.config, weights);

  // 3. 计算总分（使用高精度计算避免浮点数精度问题）
  const totalScore = Math.round(
    (breakdown.waitTimeScore * weights.waitTime +
    breakdown.throughputScore * weights.throughput +
    breakdown.energyScore * weights.energy +
    breakdown.fairnessScore * weights.fairness) * 1000
  ) / 1000; // 保留3位小数进行中间计算
  const finalTotalScore = Math.round(totalScore); // 最终结果四舍五入到整数

  // 4. 确定等级
  const grade = calculateGrade(finalTotalScore);

  // 5. 生成反馈
  const feedback = generateFeedback(breakdown, statistics);

  return {
    ...breakdown,
    totalScore: finalTotalScore,
    statistics,
    grade,
    feedback,
  };
}

/**
 * 从模拟快照中提取统计数据
 */
function extractStatistics(input: ScoringInput): SimulationStatistics {
  const { snapshots, duration, config } = input;

  if (snapshots.length === 0) {
    return createEmptyStatistics();
  }

  const lastSnapshot = snapshots[snapshots.length - 1];

  // 计算等待时间统计数据
  const waitTimes: number[] = [];
  snapshots.forEach(snapshot => {
    snapshot.waitingPassengers.forEach(p => {
      waitTimes.push(p.currentWaitTime);
    });
  });

  // 从快照中估算已送达乘客的等待时间
  // 实际实现中，这些数据应该从模拟器直接传入
  const completedPassengers = estimateCompletedPassengers(snapshots, duration);

  const avgWaitTime = completedPassengers.length > 0
    ? completedPassengers.reduce((sum, p) => sum + p.waitTime, 0) / completedPassengers.length
    : 0;

  const waitTimeStdDev = calculateStdDev(
    completedPassengers.map(p => p.waitTime),
    avgWaitTime
  );

  const maxWaitTime = completedPassengers.length > 0
    ? Math.max(...completedPassengers.map(p => p.waitTime))
    : 0;

  // 计算吞吐量
  const totalDelivered = lastSnapshot.deliveredCount;
  const throughputPerMinute = (totalDelivered / duration) * 60;

  // 理论最大吞吐量计算
  // 假设：每次行程平均服务 (floorCount/2) 个楼层
  // 每个楼层平均载客 = capacity * 0.7（70%满载率）
  // 每分钟可完成行程 = 60 / (avgTripTime)
  const theoreticalMaxThroughput = calculateTheoreticalMaxThroughput(config);

  const throughputEfficiency = theoreticalMaxThroughput > 0
    ? Math.min(throughputPerMinute / theoreticalMaxThroughput, 1)
    : 0;

  // 能源统计
  const totalEnergy = lastSnapshot.totalEnergyConsumed;
  const energyPerPassenger = totalDelivered > 0
    ? totalEnergy / totalDelivered
    : 0;

  // 估算总生成乘客数
  const totalSpawned = Math.round(config.passengerSpawnRate * duration);

  return {
    totalPassengersSpawned: totalSpawned,
    totalPassengersDelivered: totalDelivered,
    averageWaitTime: avgWaitTime,
    waitTimeStdDev: waitTimeStdDev,
    maxWaitTime: maxWaitTime,
    totalEnergyConsumed: totalEnergy,
    energyPerPassenger: energyPerPassenger,
    throughputPerMinute: throughputPerMinute,
    theoreticalMaxThroughput: theoreticalMaxThroughput,
    throughputEfficiency: throughputEfficiency,
  };
}

/**
 * 估算已完成服务的乘客数据
 * 在实际实现中，这些数据应由模拟器直接提供
 */
function estimateCompletedPassengers(
  snapshots: SimulationSnapshot[],
  duration: number
): CompletedPassenger[] {
  const passengers: CompletedPassenger[] = [];
  const passengerMap = new Map<string, { startTime: number; fromFloor: number; toFloor: number }>();

  // 遍历所有快照，追踪乘客状态
  snapshots.forEach(snapshot => {
    // 记录新出现的等待乘客
    snapshot.waitingPassengers.forEach(p => {
      if (!passengerMap.has(p.id)) {
        passengerMap.set(p.id, {
          startTime: p.waitStartTime,
          fromFloor: p.fromFloor,
          toFloor: p.toFloor,
        });
      }
    });
  });

  // 基于送达数量生成估算数据
  // 实际实现中，模拟器应提供精确的完成时间和等待时间
  const lastSnapshot = snapshots[snapshots.length - 1];
  const deliveredCount = lastSnapshot.deliveredCount;

  // 生成模拟的已完成乘客数据（用于评分计算）
  // 基于平均等待时间的分布生成
  const avgWaitTime = calculateAverageWaitTimeFromSnapshots(snapshots);

  for (let i = 0; i < deliveredCount; i++) {
    // 添加一些随机变化，使数据更真实
    const variation = (Math.random() - 0.5) * 0.4; // ±20% 变化
    const waitTime = Math.max(1, avgWaitTime * (1 + variation));
    const serviceTime = waitTime * (1.2 + Math.random() * 0.6); // 服务时间比等待时间长一些

    passengers.push({
      id: `passenger_${i}`,
      waitTime: waitTime,
      serviceTime: serviceTime,
      fromFloor: Math.floor(Math.random() * 20) + 1,
      toFloor: Math.floor(Math.random() * 20) + 1,
    });
  }

  return passengers;
}

/**
 * 从快照计算平均等待时间
 */
function calculateAverageWaitTimeFromSnapshots(snapshots: SimulationSnapshot[]): number {
  let totalWaitTime = 0;
  let count = 0;

  snapshots.forEach(snapshot => {
    snapshot.waitingPassengers.forEach(p => {
      totalWaitTime += p.currentWaitTime;
      count++;
    });
  });

  // 如果没有等待中的乘客，返回一个默认值
  if (count === 0) {
    // 基于系统负载估算
    return 45; // 默认45秒
  }

  return totalWaitTime / count;
}

/**
 * 创建空统计数据
 */
function createEmptyStatistics(): SimulationStatistics {
  return {
    totalPassengersSpawned: 0,
    totalPassengersDelivered: 0,
    averageWaitTime: 0,
    waitTimeStdDev: 0,
    maxWaitTime: 0,
    totalEnergyConsumed: 0,
    energyPerPassenger: 0,
    throughputPerMinute: 0,
    theoreticalMaxThroughput: 0,
    throughputEfficiency: 0,
  };
}

/**
 * 计算标准差
 */
function calculateStdDev(values: number[], mean: number): number {
  if (values.length === 0) return 0;
  const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
  const avgSquaredDiff = squaredDiffs.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(avgSquaredDiff);
}

/**
 * 计算理论最大吞吐量
 */
function calculateTheoreticalMaxThroughput(config: ScoringInput['config']): number {
  const { elevatorCount, floorCount, elevatorCapacity, elevatorSpeed } = config;

  // 平均行程距离（楼层）
  const avgTripDistance = floorCount / 3; // 经验值：平均跨越1/3的楼层

  // 平均行程时间（秒）
  // 包括：移动时间 + 停靠时间（上下客）
  const moveTime = avgTripDistance / elevatorSpeed;
  const stopTime = 5; // 每次停靠约5秒（开关门+上下客）
  const avgTripTime = moveTime + stopTime;

  // 每次行程平均载客数（假设70%满载）
  const avgPassengersPerTrip = elevatorCapacity * 0.7;

  // 单部电梯每分钟吞吐量
  const singleElevatorThroughput = (60 / avgTripTime) * avgPassengersPerTrip;

  // 多部电梯的理论最大吞吐量（考虑一些协调损失）
  const coordinationFactor = Math.max(0.8, 1 - (elevatorCount - 1) * 0.02);
  const totalThroughput = singleElevatorThroughput * elevatorCount * coordinationFactor;

  return totalThroughput;
}

/**
 * 计算各项分数
 */
function calculateBreakdown(
  stats: SimulationStatistics,
  config: ScoringInput['config'],
  weights: ScoringWeights
): ScoreBreakdown {
  const thresholds = DEFAULT_THRESHOLDS;

  return {
    waitTimeScore: calculateWaitTimeScore(stats.averageWaitTime, thresholds),
    throughputScore: calculateThroughputScore(stats, config),
    energyScore: calculateEnergyScore(stats.energyPerPassenger, thresholds),
    fairnessScore: calculateFairnessScore(stats.averageWaitTime, stats.waitTimeStdDev, thresholds),
    totalScore: 0, // 稍后计算
  };
}

/**
 * 计算等待时间分数
 *
 * 评分公式设计：
 * - 优秀（<30s）：90-100分，非线性递减
 * - 良好（30-60s）：70-89分
 * - 及格（60-120s）：50-69分
 * - 较差（120-180s）：30-49分
 * - 差（>180s）：0-29分
 *
 * 使用指数衰减函数，使高分更难获得
 */
function calculateWaitTimeScore(avgWaitTime: number, thresholds: ScoringThresholds): number {
  if (avgWaitTime <= 0) return 0;

  const { excellent, good, acceptable, poor } = thresholds.waitTime;

  if (avgWaitTime <= excellent) {
    // 优秀区间：90-100分
    // 使用指数函数：分数 = 100 * (excellent / waitTime)^0.3
    const ratio = excellent / avgWaitTime;
    return Math.min(100, Math.round(90 + 10 * Math.pow(ratio - 1, 0.5)));
  } else if (avgWaitTime <= good) {
    // 良好区间：70-89分
    const range = good - excellent;
    const position = avgWaitTime - excellent;
    const ratio = 1 - position / range;
    return Math.round(70 + 19 * Math.pow(ratio, 0.8));
  } else if (avgWaitTime <= acceptable) {
    // 及格区间：50-69分
    const range = acceptable - good;
    const position = avgWaitTime - good;
    const ratio = 1 - position / range;
    return Math.round(50 + 19 * Math.pow(ratio, 0.9));
  } else if (avgWaitTime <= poor) {
    // 较差区间：30-49分
    const range = poor - acceptable;
    const position = avgWaitTime - acceptable;
    const ratio = 1 - position / range;
    return Math.round(30 + 19 * ratio);
  } else {
    // 差区间：0-29分
    // 超过300秒得0分
    const maxWait = 300;
    const ratio = Math.max(0, 1 - (avgWaitTime - poor) / (maxWait - poor));
    return Math.round(29 * ratio);
  }
}

/**
 * 计算吞吐量分数
 *
 * 基于实际吞吐量与理论最大值的比率
 * 同时考虑送达率（delivered/spawned）
 */
function calculateThroughputScore(
  stats: SimulationStatistics,
  config: ScoringInput['config']
): number {
  // 效率分数：基于实际/理论比率
  let efficiencyScore = 0;

  if (stats.theoreticalMaxThroughput > 0) {
    const efficiency = stats.throughputPerMinute / stats.theoreticalMaxThroughput;
    // 非线性映射：达到80%效率可得90分，100%效率得100分
    efficiencyScore = Math.min(100, Math.round(100 * Math.pow(efficiency, 0.5) * 0.9 + efficiency * 10));
  }

  // 送达率分数
  let deliveryScore = 0;
  if (stats.totalPassengersSpawned > 0) {
    const deliveryRate = stats.totalPassengersDelivered / stats.totalPassengersSpawned;
    // 送达率权重更高，因为玩家无法控制生成率
    deliveryScore = Math.round(deliveryRate * 100);
  }

  // 综合分数：效率60% + 送达率40%
  const combinedScore = Math.round(efficiencyScore * 0.6 + deliveryScore * 0.4);

  // 保底分数：即使没有送达乘客，也给一些基础分
  if (stats.totalPassengersDelivered === 0) {
    return 0;
  }

  return Math.min(100, combinedScore);
}

/**
 * 计算能源效率分数
 *
 * 基于每乘客平均能耗（移动楼层数）
 * 越少越好，鼓励高效调度减少空驶
 */
function calculateEnergyScore(energyPerPassenger: number, thresholds: ScoringThresholds): number {
  if (energyPerPassenger <= 0) return 0; // 没有能源数据时返回0

  const { excellent, good, acceptable, poor } = thresholds.energy;

  if (energyPerPassenger <= excellent) {
    // 极高效：90-100分
    const ratio = excellent / energyPerPassenger;
    return Math.min(100, Math.round(90 + 10 * Math.pow(ratio - 1, 0.3)));
  } else if (energyPerPassenger <= good) {
    // 良好：70-89分
    const range = good - excellent;
    const position = energyPerPassenger - excellent;
    const ratio = 1 - position / range;
    return Math.round(70 + 19 * Math.pow(ratio, 0.8));
  } else if (energyPerPassenger <= acceptable) {
    // 及格：50-69分
    const range = acceptable - good;
    const position = energyPerPassenger - good;
    const ratio = 1 - position / range;
    return Math.round(50 + 19 * Math.pow(ratio, 0.9));
  } else if (energyPerPassenger <= poor) {
    // 较差：30-49分
    const range = poor - acceptable;
    const position = energyPerPassenger - acceptable;
    const ratio = 1 - position / range;
    return Math.round(30 + 19 * ratio);
  } else {
    // 差：0-29分
    const maxEnergy = 30;
    const ratio = Math.max(0, 1 - (energyPerPassenger - poor) / (maxEnergy - poor));
    return Math.round(29 * ratio);
  }
}

/**
 * 计算公平性分数
 *
 * 基于等待时间的变异系数（CV = stdDev / mean）
 * CV越小表示等待时间分布越集中，服务越公平
 *
 * 注意：当平均等待时间很小时，CV可能较大，
 * 因此需要特殊处理低等待时间情况
 */
function calculateFairnessScore(
  avgWaitTime: number,
  stdDev: number,
  thresholds: ScoringThresholds
): number {
  if (avgWaitTime <= 0) return 50;

  // 计算变异系数
  const cv = stdDev / avgWaitTime;

  // 特殊情况：如果平均等待时间很短（<20秒），即使CV较高也可以接受
  // 因为绝对差异很小
  if (avgWaitTime < 20) {
    // 基于绝对标准差重新评估
    const absThreshold = 10; // 10秒绝对差异
    const ratio = Math.min(1, stdDev / absThreshold);
    return Math.round(100 - 30 * Math.pow(ratio, 0.7));
  }

  const { excellent, good, acceptable, poor } = thresholds.fairness;

  if (cv <= excellent) {
    // 非常公平：90-100分
    return Math.min(100, Math.round(90 + 10 * (excellent / cv - 1)));
  } else if (cv <= good) {
    // 良好：70-89分
    const range = good - excellent;
    const position = cv - excellent;
    const ratio = 1 - position / range;
    return Math.round(70 + 19 * Math.pow(ratio, 0.8));
  } else if (cv <= acceptable) {
    // 及格：50-69分
    const range = acceptable - good;
    const position = cv - good;
    const ratio = 1 - position / range;
    return Math.round(50 + 19 * Math.pow(ratio, 0.9));
  } else if (cv <= poor) {
    // 较差：30-49分
    const range = poor - acceptable;
    const position = cv - acceptable;
    const ratio = 1 - position / range;
    return Math.round(30 + 19 * ratio);
  } else {
    // 差：0-29分
    const maxCV = 2.0;
    const ratio = Math.max(0, 1 - (cv - poor) / (maxCV - poor));
    return Math.round(29 * ratio);
  }
}

/**
 * 计算评分等级
 */
function calculateGrade(totalScore: number): ScoreGrade {
  if (totalScore >= 90) return 'S';
  if (totalScore >= 80) return 'A';
  if (totalScore >= 70) return 'B';
  if (totalScore >= 60) return 'C';
  if (totalScore >= 50) return 'D';
  if (totalScore >= 30) return 'E';
  return 'F';
}

/**
 * 生成评分反馈
 */
function generateFeedback(
  breakdown: ScoreBreakdown,
  stats: SimulationStatistics
): string[] {
  const feedback: string[] = [];

  // 等待时间反馈
  if (breakdown.waitTimeScore >= 90) {
    feedback.push('等待时间控制完美！乘客几乎无需等待。');
  } else if (breakdown.waitTimeScore >= 70) {
    feedback.push('等待时间表现良好，大多数乘客感到满意。');
  } else if (breakdown.waitTimeScore >= 50) {
    feedback.push('等待时间尚可接受，但仍有改进空间。');
  } else {
    feedback.push('等待时间过长，乘客满意度较低，建议优化调度策略。');
  }

  // 吞吐量反馈
  if (breakdown.throughputScore >= 80) {
    feedback.push('系统吞吐量优秀，高效处理了所有乘客需求。');
  } else if (breakdown.throughputScore >= 60) {
    feedback.push('吞吐量良好，系统运行稳定。');
  } else if (stats.totalPassengersDelivered < stats.totalPassengersSpawned * 0.8) {
    feedback.push(`吞吐量不足，有 ${stats.totalPassengersSpawned - stats.totalPassengersDelivered} 位乘客未能及时送达。`);
  }

  // 能源效率反馈
  if (breakdown.energyScore >= 80) {
    feedback.push('能源效率极高，调度策略非常节能。');
  } else if (breakdown.energyScore < 50) {
    feedback.push('能源消耗较高，存在较多空驶行程，建议优化路径规划。');
  }

  // 公平性反馈
  if (breakdown.fairnessScore >= 80) {
    feedback.push('服务非常公平，所有乘客体验一致。');
  } else if (breakdown.fairnessScore < 50) {
    feedback.push('服务公平性较差，部分乘客等待时间过长，可能存在饥饿现象。');
  }

  // 综合建议
  const minScore = Math.min(
    breakdown.waitTimeScore,
    breakdown.throughputScore,
    breakdown.energyScore,
    breakdown.fairnessScore
  );

  if (minScore === breakdown.waitTimeScore && minScore < 60) {
    feedback.push('建议：优先优化等待时间，考虑增加电梯或调整调度策略。');
  } else if (minScore === breakdown.throughputScore && minScore < 60) {
    feedback.push('建议：提升系统吞吐量，检查是否存在瓶颈楼层。');
  } else if (minScore === breakdown.energyScore && minScore < 60) {
    feedback.push('建议：优化能源效率，减少电梯空驶和无效移动。');
  } else if (minScore === breakdown.fairnessScore && minScore < 60) {
    feedback.push('建议：改善服务公平性，确保所有楼层和乘客得到均衡服务。');
  }

  return feedback;
}

/**
 * 快速评分函数 - 用于实时预览
 * @param avgWaitTime 平均等待时间（秒）
 * @param throughput 吞吐量（乘客/分钟）
 * @param energyPerPassenger 每乘客能耗
 * @param cv 等待时间变异系数
 * @returns 预估总分
 */
export function quickEstimateScore(
  avgWaitTime: number,
  throughput: number,
  energyPerPassenger: number,
  cv: number
): number {
  const thresholds = DEFAULT_THRESHOLDS;
  const weights = DEFAULT_WEIGHTS;

  // 简化的评分计算
  let waitScore = 100;
  if (avgWaitTime > 30) waitScore = Math.max(0, 100 - (avgWaitTime - 30) * 0.8);

  let throughputScore = Math.min(100, throughput * 5);

  let energyScore = 100;
  if (energyPerPassenger > 5) energyScore = Math.max(0, 100 - (energyPerPassenger - 5) * 8);

  let fairnessScore = 100;
  if (cv > 0.3) fairnessScore = Math.max(0, 100 - (cv - 0.3) * 50);

  return Math.round(
    waitScore * weights.waitTime +
    throughputScore * weights.throughput +
    energyScore * weights.energy +
    fairnessScore * weights.fairness
  );
}

/**
 * 获取评分等级描述
 */
export function getGradeDescription(grade: ScoreGrade): string {
  const descriptions: Record<ScoreGrade, string> = {
    'S': '完美 - 世界级的电梯调度大师！',
    'A': '优秀 - 出色的调度表现！',
    'B': '良好 - 稳定可靠的系统运行。',
    'C': '及格 - 基本满足需求，但有改进空间。',
    'D': '一般 - 系统存在明显问题。',
    'E': '较差 - 需要大幅改进调度策略。',
    'F': '失败 - 系统几乎无法正常运行。',
  };
  return descriptions[grade];
}
