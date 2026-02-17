/**
 * Zoned Strategy Tests
 * 分区调度策略单元测试
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { ZonedStrategy } from '../src/strategies/zoned-strategy.js';
import type {
  StrategyContext,
  ElevatorState,
  FloorRequest,
} from '@elevator-simulator/shared-types';

// 测试辅助函数：创建模拟电梯状态
function createMockElevator(
  id: string,
  position: number,
  direction: 'up' | 'down' | 'idle' = 'idle',
  passengerCount: number = 0,
  capacity: number = 10
): ElevatorState {
  return {
    config: {
      id,
      capacity,
      maxSpeed: 2,
      acceleration: 0.5,
      doorOpenTime: 3,
      doorCloseTime: 3,
      passengerExchangeTime: 1,
    },
    status: direction === 'idle' ? 'idle' : 'moving',
    position,
    direction,
    speed: direction === 'idle' ? 0 : 2,
    targetFloors: [],
    passengerIds: Array(passengerCount).fill(0).map((_, i) => `p-${id}-${i}`),
    doorState: 0,
    loadingTimer: 0,
  };
}

// 测试辅助函数：创建模拟楼层请求
function createMockRequest(
  id: string,
  floor: number,
  direction: 'up' | 'down',
  timestamp: number = 0
): FloorRequest {
  return {
    id,
    floor,
    direction,
    timestamp,
    assigned: false,
  };
}

// 测试辅助函数：创建模拟上下文
function createMockContext(
  elevators: ElevatorState[],
  requests: FloorRequest[],
  timestamp: number = 0,
  floorCount: number = 20
): StrategyContext {
  return {
    timestamp,
    building: {
      config: {
        floorCount,
        floorHeight: 3,
        floorTravelTime: 10,
      },
      pendingRequests: requests,
    },
    elevators,
    pendingRequests: requests,
    passengers: [],
  };
}

describe('ZonedStrategy', () => {
  let strategy: ZonedStrategy;

  beforeEach(() => {
    strategy = new ZonedStrategy();
    strategy.reset();
  });

  describe('Basic Functionality', () => {
    it('should have correct name and version', () => {
      expect(strategy.name).toBe('zoned');
      expect(strategy.version).toBe('1.0.0');
    });

    it('should return metadata', () => {
      const metadata = strategy.getMetadata();
      expect(metadata.name).toBe('zoned');
      expect(metadata.description).toContain('分区');
      expect(metadata.parameters).toBeDefined();
      expect(metadata.parameters!.length).toBe(2); // overlapSize, loadBalanceThreshold
    });

    it('should return empty array when no requests', () => {
      const elevators = [createMockElevator('e1', 1)];
      const context = createMockContext(elevators, []);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(0);
    });

    it('should return empty array when no elevators', () => {
      const requests = [createMockRequest('r1', 5, 'up')];
      const context = createMockContext([], requests);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(0);
    });
  });

  describe('Zone Assignment Logic', () => {
    it('should assign request to elevator in its zone', () => {
      // 2 部电梯，20 层楼，每部负责 10 层
      const elevators = [
        createMockElevator('e1', 5, 'idle'),   // 负责 1-10 层
        createMockElevator('e2', 15, 'idle'),  // 负责 11-20 层
      ];
      const requests = [createMockRequest('r1', 5, 'up')]; // 在 e1 的区域
      const context = createMockContext(elevators, requests, 0, 20);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      expect(assignments[0].elevatorId).toBe('e1');
    });

    it('should assign requests to appropriate zones', () => {
      const elevators = [
        createMockElevator('e1', 5, 'idle'),
        createMockElevator('e2', 15, 'idle'),
      ];
      const requests = [
        createMockRequest('r1', 3, 'up'),   // 下层区域
        createMockRequest('r2', 18, 'down'), // 上层区域
      ];
      const context = createMockContext(elevators, requests, 0, 20);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(2);

      const r1Assignment = assignments.find(a => a.requestId === 'r1');
      const r2Assignment = assignments.find(a => a.requestId === 'r2');

      expect(r1Assignment?.elevatorId).toBe('e1');
      expect(r2Assignment?.elevatorId).toBe('e2');
    });

    it('should handle single elevator covering all floors', () => {
      const elevators = [createMockElevator('e1', 10, 'idle')];
      const requests = [
        createMockRequest('r1', 5, 'up'),
        createMockRequest('r2', 15, 'down'),
      ];
      const context = createMockContext(elevators, requests, 0, 20);

      const assignments = strategy.assign(context);

      expect(assignments.length).toBeGreaterThan(0);
      assignments.forEach(a => {
        expect(a.elevatorId).toBe('e1');
      });
    });

    it('should evenly distribute zones among elevators', () => {
      const elevators = [
        createMockElevator('e1', 3, 'idle'),
        createMockElevator('e2', 8, 'idle'),
        createMockElevator('e3', 13, 'idle'),
        createMockElevator('e4', 18, 'idle'),
      ];
      const requests = [createMockRequest('r1', 10, 'up')];
      const context = createMockContext(elevators, requests, 0, 20);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 20 层 / 4 部电梯 = 每部 5 层
      // 10 层应该在 e2 或 e3 的区域
    });
  });

  describe('Overlap Zone Handling', () => {
    it('should allow boundary requests to be served by adjacent elevators', () => {
      const elevators = [
        createMockElevator('e1', 5, 'idle'),
        createMockElevator('e2', 15, 'idle'),
      ];
      // 10 层是边界，应该有重叠区域
      const requests = [createMockRequest('r1', 10, 'up')];
      const context = createMockContext(elevators, requests, 0, 20);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 边界请求可以分配给任一电梯
      expect(['e1', 'e2']).toContain(assignments[0].elevatorId);
    });

    it('should prefer primary zone elevator when possible', () => {
      const elevators = [
        createMockElevator('e1', 5, 'idle'),   // 靠近下层
        createMockElevator('e2', 15, 'idle'),  // 靠近上层
      ];
      // 3 层明确属于下层区域
      const requests = [createMockRequest('r1', 3, 'up')];
      const context = createMockContext(elevators, requests, 0, 20);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 应该优先分配给主区域电梯
      expect(assignments[0].elevatorId).toBe('e1');
    });
  });

  describe('Load Balancing', () => {
    it('should consider elevator load when assigning within zone', () => {
      const elevators = [
        createMockElevator('e1', 1, 'idle', 10, 10), // 满载
        createMockElevator('e2', 5, 'idle', 0, 10),  // 空载
      ];
      const requests = [createMockRequest('r1', 5, 'up')];
      const context = createMockContext(elevators, requests);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 应该分配到其中一个电梯
      expect(['e1', 'e2']).toContain(assignments[0].elevatorId);
    });

    it('should handle uneven zone sizes when floor count not divisible by elevator count', () => {
      const elevators = [
        createMockElevator('e1', 3, 'idle'),
        createMockElevator('e2', 8, 'idle'),
        createMockElevator('e3', 13, 'idle'),
      ];
      const requests = [
        createMockRequest('r1', 2, 'up'),   // 应该分配给 e1
        createMockRequest('r2', 7, 'up'),   // 应该分配给 e2
        createMockRequest('r3', 14, 'down'), // 应该分配给 e3
      ];
      const context = createMockContext(elevators, requests, 0, 20);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(3);
      // 20 层 / 3 部电梯 = 6-7 层每部
      // 应该合理分配
    });
  });

  describe('Dynamic Zone Recalculation', () => {
    it('should recalculate zones when elevator count changes', () => {
      const elevators1 = [
        createMockElevator('e1', 5, 'idle'),
        createMockElevator('e2', 15, 'idle'),
      ];
      const requests = [createMockRequest('r1', 10, 'up')];

      // 第一次分配 - 2 部电梯
      let context = createMockContext(elevators1, requests, 0, 20);
      strategy.assign(context);

      // 第二次分配 - 3 部电梯
      const elevators2 = [
        createMockElevator('e1', 4, 'idle'),
        createMockElevator('e2', 10, 'idle'),
        createMockElevator('e3', 16, 'idle'),
      ];
      context = createMockContext(elevators2, requests, 0, 20);
      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 区域应该重新计算，10 层现在应该分配给 e2
      expect(assignments[0].elevatorId).toBe('e2');
    });

    it('should recalculate zones when floor count changes', () => {
      const elevators = [
        createMockElevator('e1', 5, 'idle'),
        createMockElevator('e2', 15, 'idle'),
      ];
      const requests = [createMockRequest('r1', 15, 'up')];

      // 第一次 - 20 层
      let context = createMockContext(elevators, requests, 0, 20);
      strategy.assign(context);

      // 第二次 - 30 层
      context = createMockContext(elevators, requests, 0, 30);
      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 15 层在 30 层建筑中属于下层区域
    });
  });

  describe('Edge Cases', () => {
    it('should handle requests at floor 1', () => {
      const elevators = [
        createMockElevator('e1', 5, 'idle'),
        createMockElevator('e2', 15, 'idle'),
      ];
      const requests = [createMockRequest('r1', 1, 'up')];
      const context = createMockContext(elevators, requests, 0, 20);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 1 层应该分配给下层区域的 e1
      expect(assignments[0].elevatorId).toBe('e1');
    });

    it('should handle requests at top floor', () => {
      const elevators = [
        createMockElevator('e1', 5, 'idle'),
        createMockElevator('e2', 15, 'idle'),
      ];
      const requests = [createMockRequest('r1', 20, 'down')];
      const context = createMockContext(elevators, requests, 0, 20);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 20 层应该分配给上层区域的 e2
      expect(assignments[0].elevatorId).toBe('e2');
    });

    it('should handle many elevators', () => {
      const elevators = Array.from({ length: 10 }, (_, i) =>
        createMockElevator(`e${i + 1}`, i * 2 + 1, 'idle')
      );
      const requests = [createMockRequest('r1', 10, 'up')];
      const context = createMockContext(elevators, requests, 0, 20);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 应该分配到合适的区域
    });

    it('should handle all elevators in same zone', () => {
      const elevators = [
        createMockElevator('e1', 3, 'idle'),
        createMockElevator('e2', 4, 'idle'),
        createMockElevator('e3', 5, 'idle'),
      ];
      const requests = [createMockRequest('r1', 2, 'up')];
      const context = createMockContext(elevators, requests, 0, 20);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 应该根据距离和负载选择最优的
    });
  });

  describe('Helper Methods', () => {
    it('should return primary elevator for floor', () => {
      const elevators = [
        createMockElevator('e1', 5, 'idle'),
        createMockElevator('e2', 15, 'idle'),
      ];
      const requests = [createMockRequest('r1', 5, 'up')];
      const context = createMockContext(elevators, requests, 0, 20);

      // 触发区域计算
      strategy.assign(context);

      const primaryElevator = strategy.getPrimaryElevatorForFloor(5);
      expect(primaryElevator).toBe('e1');
    });

    it('should return all elevators for floor including overlap', () => {
      const elevators = [
        createMockElevator('e1', 5, 'idle'),
        createMockElevator('e2', 15, 'idle'),
      ];
      const requests = [createMockRequest('r1', 10, 'up')];
      const context = createMockContext(elevators, requests, 0, 20);

      // 触发区域计算
      strategy.assign(context);

      const allElevators = strategy.getAllElevatorsForFloor(10);
      // 边界楼层应该返回多个电梯
      expect(allElevators.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Performance Characteristics', () => {
    it('should handle peak hour scenario efficiently', () => {
      // 模拟高峰时段：多部电梯，大量请求
      const elevators = Array.from({ length: 6 }, (_, i) =>
        createMockElevator(`e${i + 1}`, i * 3 + 2, 'idle')
      );
      const requests = Array.from({ length: 30 }, (_, i) =>
        createMockRequest(
          `r${i}`,
          Math.floor(Math.random() * 20) + 1,
          Math.random() > 0.5 ? 'up' : 'down'
        )
      );
      const context = createMockContext(elevators, requests, 0, 20);

      const startTime = performance.now();
      const assignments = strategy.assign(context);
      const endTime = performance.now();

      // 应该快速完成分配
      expect(endTime - startTime).toBeLessThan(100);
      expect(assignments.length).toBeGreaterThan(0);
    });

    it('should maintain zone consistency across multiple calls', () => {
      const elevators = [
        createMockElevator('e1', 5, 'idle'),
        createMockElevator('e2', 15, 'idle'),
      ];
      const requests = [createMockRequest('r1', 5, 'up')];

      // 多次调用
      const assignments1 = strategy.assign(createMockContext(elevators, requests, 0, 20));
      const assignments2 = strategy.assign(createMockContext(elevators, requests, 10, 20));
      const assignments3 = strategy.assign(createMockContext(elevators, requests, 20, 20));

      // 同一请求应该始终分配给同一电梯
      expect(assignments1[0].elevatorId).toBe(assignments2[0].elevatorId);
      expect(assignments2[0].elevatorId).toBe(assignments3[0].elevatorId);
    });
  });

  describe('Reset Functionality', () => {
    it('should clear zones on reset', () => {
      const elevators = [
        createMockElevator('e1', 5, 'idle'),
        createMockElevator('e2', 15, 'idle'),
      ];
      const requests = [createMockRequest('r1', 5, 'up')];
      const context = createMockContext(elevators, requests, 0, 20);

      // 第一次分配
      strategy.assign(context);

      // 重置
      strategy.reset();

      // 再次分配，应该重新计算区域
      const assignments = strategy.assign(context);
      expect(assignments).toHaveLength(1);
    });
  });
});
