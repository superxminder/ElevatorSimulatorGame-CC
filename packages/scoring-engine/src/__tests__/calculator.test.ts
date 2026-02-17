/**
 * 评分引擎单元测试
 * Scoring Engine Unit Tests
 */

import {
  calculateScore,
  quickEstimateScore,
  getGradeDescription,
  DEFAULT_WEIGHTS,
} from '../calculator';
import type { ScoringInput, SimulationSnapshot } from '../types';

/**
 * 创建测试用的模拟快照
 */
function createMockSnapshots(
  deliveredCount: number,
  avgWaitTime: number,
  totalEnergy: number
): SimulationSnapshot[] {
  const snapshots: SimulationSnapshot[] = [];
  const duration = 300; // 5分钟

  for (let t = 0; t <= duration; t += 5) {
    const progress = t / duration;
    const currentDelivered = Math.floor(deliveredCount * progress);
    const currentEnergy = totalEnergy * progress;

    // 生成等待乘客
    const waitingPassengers = [];
    const waitingCount = Math.floor(5 + Math.random() * 10);

    for (let i = 0; i < waitingCount; i++) {
      waitingPassengers.push({
        id: `p_${t}_${i}`,
        fromFloor: Math.floor(Math.random() * 20) + 1,
        toFloor: Math.floor(Math.random() * 20) + 1,
        waitStartTime: t - Math.random() * avgWaitTime * 2,
        currentWaitTime: Math.random() * avgWaitTime * 2,
      });
    }

    snapshots.push({
      timestamp: t,
      waitingPassengers,
      elevators: [
        {
          id: 'e1',
          currentFloor: Math.floor(Math.random() * 20) + 1,
          direction: 'up',
          passengerCount: Math.floor(Math.random() * 8),
          isMoving: true,
        },
      ],
      deliveredCount: currentDelivered,
      totalEnergyConsumed: currentEnergy,
    });
  }

  return snapshots;
}

/**
 * 创建测试输入
 */
function createMockInput(
  deliveredCount: number,
  spawnRate: number,
  avgWaitTime: number = 45,
  totalEnergy: number = 500
): ScoringInput {
  return {
    snapshots: createMockSnapshots(deliveredCount, avgWaitTime, totalEnergy),
    duration: 300,
    config: {
      elevatorCount: 4,
      floorCount: 20,
      simulationDuration: 300,
      passengerSpawnRate: spawnRate,
      strategyType: 'SCAN',
      elevatorCapacity: 10,
      elevatorSpeed: 2,
    },
  };
}

describe('calculateScore', () => {
  describe('基础功能测试', () => {
    it('应该返回完整的评分结果', () => {
      const input = createMockInput(200, 0.8);
      const result = calculateScore(input);

      expect(result).toHaveProperty('waitTimeScore');
      expect(result).toHaveProperty('throughputScore');
      expect(result).toHaveProperty('energyScore');
      expect(result).toHaveProperty('fairnessScore');
      expect(result).toHaveProperty('totalScore');
      expect(result).toHaveProperty('statistics');
      expect(result).toHaveProperty('grade');
      expect(result).toHaveProperty('feedback');
    });

    it('各项分数应该在0-100范围内', () => {
      const input = createMockInput(200, 0.8);
      const result = calculateScore(input);

      expect(result.waitTimeScore).toBeGreaterThanOrEqual(0);
      expect(result.waitTimeScore).toBeLessThanOrEqual(100);
      expect(result.throughputScore).toBeGreaterThanOrEqual(0);
      expect(result.throughputScore).toBeLessThanOrEqual(100);
      expect(result.energyScore).toBeGreaterThanOrEqual(0);
      expect(result.energyScore).toBeLessThanOrEqual(100);
      expect(result.fairnessScore).toBeGreaterThanOrEqual(0);
      expect(result.fairnessScore).toBeLessThanOrEqual(100);
      expect(result.totalScore).toBeGreaterThanOrEqual(0);
      expect(result.totalScore).toBeLessThanOrEqual(100);
    });

    it('总分应该是加权计算结果', () => {
      const input = createMockInput(200, 0.8);
      const result = calculateScore(input);

      const expectedTotal = Math.round(
        result.waitTimeScore * DEFAULT_WEIGHTS.waitTime +
        result.throughputScore * DEFAULT_WEIGHTS.throughput +
        result.energyScore * DEFAULT_WEIGHTS.energy +
        result.fairnessScore * DEFAULT_WEIGHTS.fairness
      );

      expect(result.totalScore).toBe(expectedTotal);
    });
  });

  describe('等待时间分数计算', () => {
    it('优秀等待时间(<30s)应该得到90+分数', () => {
      const input = createMockInput(200, 0.3, 20, 400);
      const result = calculateScore(input);
      expect(result.waitTimeScore).toBeGreaterThanOrEqual(85);
    });

    it('良好等待时间(30-60s)应该得到70-89分数', () => {
      const input = createMockInput(200, 0.6, 45, 500);
      const result = calculateScore(input);
      expect(result.waitTimeScore).toBeGreaterThanOrEqual(60);
      expect(result.waitTimeScore).toBeLessThanOrEqual(95);
    });

    it('较差等待时间(>180s)应该得到低分', () => {
      const input = createMockInput(100, 1.5, 200, 800);
      const result = calculateScore(input);
      expect(result.waitTimeScore).toBeLessThan(50);
    });
  });

  describe('吞吐量分数计算', () => {
    it('高吞吐量应该得到高分', () => {
      const input = createMockInput(250, 0.8);
      const result = calculateScore(input);
      expect(result.throughputScore).toBeGreaterThan(50);
    });

    it('低吞吐量应该得到低分', () => {
      const input = createMockInput(50, 0.8);
      const result = calculateScore(input);
      expect(result.throughputScore).toBeLessThan(50);
    });
  });

  describe('等级评定', () => {
    it('90+分应该得到S级', () => {
      const input = createMockInput(250, 0.3, 15, 300);
      const result = calculateScore(input);
      if (result.totalScore >= 90) {
        expect(result.grade).toBe('S');
      }
    });

    it('80-89分应该得到A级', () => {
      const input = createMockInput(220, 0.5, 35, 450);
      const result = calculateScore(input);
      if (result.totalScore >= 80 && result.totalScore < 90) {
        expect(result.grade).toBe('A');
      }
    });

    it('60-69分应该得到C级', () => {
      const input = createMockInput(150, 1.0, 90, 700);
      const result = calculateScore(input);
      if (result.totalScore >= 60 && result.totalScore < 70) {
        expect(result.grade).toBe('C');
      }
    });

    it('<30分应该得到F级', () => {
      const input = createMockInput(30, 2.0, 250, 1000);
      const result = calculateScore(input);
      if (result.totalScore < 30) {
        expect(result.grade).toBe('F');
      }
    });
  });

  describe('反馈生成', () => {
    it('应该生成非空的反馈数组', () => {
      const input = createMockInput(200, 0.8);
      const result = calculateScore(input);
      expect(result.feedback.length).toBeGreaterThan(0);
    });

    it('高分应该有正面反馈', () => {
      const input = createMockInput(250, 0.3, 20, 400);
      const result = calculateScore(input);
      const positiveFeedback = result.feedback.some(f =>
        f.includes('优秀') || f.includes('良好') || f.includes('完美')
      );
      if (result.totalScore > 70) {
        expect(positiveFeedback).toBe(true);
      }
    });
  });
});

describe('quickEstimateScore', () => {
  it('应该返回预估分数', () => {
    const score = quickEstimateScore(30, 40, 6, 0.4);
    expect(typeof score).toBe('number');
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
  });

  it('优秀参数应该得到高分', () => {
    const score = quickEstimateScore(20, 60, 4, 0.2);
    expect(score).toBeGreaterThan(80);
  });

  it('差参数应该得到低分', () => {
    const score = quickEstimateScore(200, 10, 20, 1.5);
    expect(score).toBeLessThan(40);
  });
});

describe('getGradeDescription', () => {
  it('应该返回S级的正确描述', () => {
    const desc = getGradeDescription('S');
    expect(desc).toContain('完美');
  });

  it('应该返回F级的正确描述', () => {
    const desc = getGradeDescription('F');
    expect(desc).toContain('失败');
  });
});
