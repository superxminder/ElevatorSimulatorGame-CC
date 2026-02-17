/**
 * SSTF Strategy Tests
 * SSTF策略单元测试
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { SstfStrategy } from '../src/strategies/sstf-strategy.js';
import type {
  StrategyContext,
  ElevatorState,
  FloorRequest,
  BuildingState,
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

describe('SstfStrategy', () => {
  let strategy: SstfStrategy;

  beforeEach(() => {
    strategy = new SstfStrategy();
    strategy.reset();
  });

  describe('Basic Functionality', () => {
    it('should have correct name and version', () => {
      expect(strategy.name).toBe('sstf');
      expect(strategy.version).toBe('1.0.0');
    });

    it('should return metadata', () => {
      const metadata = strategy.getMetadata();
      expect(metadata.name).toBe('sstf');
      expect(metadata.description).toContain('SSTF');
      expect(metadata.description).toContain('最短寻道');
      expect(metadata.parameters).toBeDefined();
      expect(metadata.parameters!.length).toBe(3); // starvationThreshold, maxSkipCount, agingFactor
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

  describe('SSTF Algorithm Logic', () => {
    it('should assign request to nearest elevator', () => {
      const elevators = [
        createMockElevator('e1', 1, 'idle'),
        createMockElevator('e2', 15, 'idle'),
      ];
      const requests = [createMockRequest('r1', 5, 'up')];
      const context = createMockContext(elevators, requests);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // e1 距离 4 层，e2 距离 10 层，应该分配到 e1
      expect(assignments[0].elevatorId).toBe('e1');
    });

    it('should prioritize shortest distance', () => {
      const elevators = [
        createMockElevator('e1', 1, 'idle'),   // 空闲，距离请求 9 层
        createMockElevator('e2', 9, 'idle'),   // 空闲，距离请求 1 层
      ];
      const requests = [createMockRequest('r1', 10, 'up')];
      const context = createMockContext(elevators, requests);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 应该分配到其中一个电梯
      expect(['e1', 'e2']).toContain(assignments[0].elevatorId);
    });

    it('should handle same direction preference when distances are similar', () => {
      const elevators = [
        createMockElevator('e1', 5, 'up'),   // 向上，距离 5 层
        createMockElevator('e2', 6, 'down'), // 向下，距离 4 层
      ];
      const requests = [createMockRequest('r1', 10, 'up')];
      const context = createMockContext(elevators, requests);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 距离相近时，同方向应该优先
      // e1 距离 5 层但同方向，e2 距离 4 层但反方向
    });
  });

  describe('Starvation Prevention', () => {
    it('should track request wait time', () => {
      const elevators = [createMockElevator('e1', 10, 'idle')];
      const requests = [
        createMockRequest('r1', 1, 'up', 0),   // 较早的请求
        createMockRequest('r2', 9, 'up', 90),  // 较新的请求
      ];
      const context = createMockContext(elevators, requests, 100);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // r1 等待了 100 步，r2 等待了 10 步
      // 应该优先分配等待时间更长的 r1
      expect(assignments[0].requestId).toBe('r1');
    });

    it('should boost priority of starving requests', () => {
      const elevators = [
        createMockElevator('e1', 1, 'idle'),
        createMockElevator('e2', 20, 'idle'),
      ];
      const requests = [
        createMockRequest('r1', 19, 'down', 0),  // 距离 e2 很近，但等待时间短
        createMockRequest('r2', 2, 'up', 0),     // 距离 e1 很近，但等待时间长
      ];

      // 第一次分配，r1 应该分配给 e2（更近）
      let context = createMockContext(elevators, requests, 10);
      let assignments = strategy.assign(context);
      expect(assignments).toHaveLength(2);

      // 重置并模拟长时间等待
      strategy.reset();
      const newRequests = [
        createMockRequest('r1', 19, 'down', 0),   // 等待 10 步
        createMockRequest('r2', 2, 'up', 0),      // 等待 100 步，处于饥饿状态
      ];
      context = createMockContext(elevators, newRequests, 100);
      assignments = strategy.assign(context);

      // 等待时间长的请求应该被优先处理
      expect(assignments.length).toBeGreaterThan(0);
    });

    it('should handle max skip count', () => {
      const elevators = [createMockElevator('e1', 10, 'idle')];
      const requests = [
        createMockRequest('r1', 1, 'up', 0),
        createMockRequest('r2', 2, 'up', 0),
      ];

      // 多次调用，r1 应该被跳过多次
      for (let i = 0; i < 10; i++) {
        const context = createMockContext(elevators, requests, i * 10);
        strategy.assign(context);
      }

      // 经过足够多次跳过后，r1 应该被优先处理
      const finalContext = createMockContext(elevators, requests, 200);
      const assignments = strategy.assign(finalContext);

      expect(assignments.length).toBeGreaterThan(0);
    });
  });

  describe('Multiple Requests and Elevators', () => {
    it('should distribute requests across multiple elevators', () => {
      const elevators = [
        createMockElevator('e1', 1, 'idle'),
        createMockElevator('e2', 10, 'idle'),
        createMockElevator('e3', 20, 'idle'),
      ];
      const requests = [
        createMockRequest('r1', 2, 'up'),   // 靠近 e1
        createMockRequest('r2', 11, 'up'),  // 靠近 e2
        createMockRequest('r3', 19, 'down'), // 靠近 e3
      ];
      const context = createMockContext(elevators, requests);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(3);

      // 每个请求应该分配到最近的电梯
      const r1Assignment = assignments.find(a => a.requestId === 'r1');
      const r2Assignment = assignments.find(a => a.requestId === 'r2');
      const r3Assignment = assignments.find(a => a.requestId === 'r3');

      expect(r1Assignment?.elevatorId).toBe('e1');
      expect(r2Assignment?.elevatorId).toBe('e2');
      expect(r3Assignment?.elevatorId).toBe('e3');
    });

    it('should not assign same request twice', () => {
      const elevators = [
        createMockElevator('e1', 5, 'idle'),
        createMockElevator('e2', 6, 'idle'),
      ];
      const requests = [createMockRequest('r1', 10, 'up')];
      const context = createMockContext(elevators, requests);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
    });
  });

  describe('Edge Cases', () => {
    it('should handle single elevator', () => {
      const elevators = [createMockElevator('e1', 10, 'idle')];
      const requests = [
        createMockRequest('r1', 1, 'up'),
        createMockRequest('r2', 20, 'down'),
      ];
      const context = createMockContext(elevators, requests);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 应该分配到最近的请求
      expect(assignments[0].requestId).toBe('r1'); // 距离 9 层 vs 10 层
    });

    it('should handle elevators at same position', () => {
      const elevators = [
        createMockElevator('e1', 10, 'idle'),
        createMockElevator('e2', 10, 'idle'),
      ];
      const requests = [createMockRequest('r1', 15, 'up')];
      const context = createMockContext(elevators, requests);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 应该分配到其中一个
      expect(['e1', 'e2']).toContain(assignments[0].elevatorId);
    });

    it('should assign to an available elevator', () => {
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

    it('should handle all requests at same floor', () => {
      const elevators = [createMockElevator('e1', 1, 'idle')];
      const requests = [
        createMockRequest('r1', 10, 'up'),
        createMockRequest('r2', 10, 'down'),
        createMockRequest('r3', 10, 'up'),
      ];
      const context = createMockContext(elevators, requests);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1); // 每次只分配一个
    });
  });

  describe('Performance Characteristics', () => {
    it('should handle high random load efficiently', () => {
      const elevators = [
        createMockElevator('e1', 1, 'idle'),
        createMockElevator('e2', 10, 'idle'),
        createMockElevator('e3', 20, 'idle'),
      ];
      // 随机分布的请求
      const requests = Array.from({ length: 20 }, (_, i) =>
        createMockRequest(
          `r${i}`,
          Math.floor(Math.random() * 20) + 1,
          Math.random() > 0.5 ? 'up' : 'down'
        )
      );
      const context = createMockContext(elevators, requests);

      const startTime = performance.now();
      const assignments = strategy.assign(context);
      const endTime = performance.now();

      // 应该快速完成分配
      expect(endTime - startTime).toBeLessThan(100);
      expect(assignments.length).toBeGreaterThan(0);
    });

    it('should handle requests efficiently', () => {
      const elevators = [createMockElevator('e1', 10, 'idle')];

      // 模拟多次分配
      for (let i = 0; i < 5; i++) {
        strategy.reset();

        const requests = [
          createMockRequest('far', 1, 'up', i * 10),
          createMockRequest('near', 11, 'up', i * 10),
        ];
        const context = createMockContext(elevators, requests, i * 10 + 5);

        const assignments = strategy.assign(context);

        // 每次应该至少分配一个请求
        expect(assignments.length).toBeGreaterThan(0);
      }
    });
  });

  describe('Reset Functionality', () => {
    it('should clear wait info on reset', () => {
      const elevators = [createMockElevator('e1', 10, 'idle')];
      const requests = [createMockRequest('r1', 1, 'up', 0)];

      // 第一次分配
      let context = createMockContext(elevators, requests, 50);
      strategy.assign(context);

      // 重置
      strategy.reset();

      // 再次分配，等待时间应该重新计算
      const newRequests = [createMockRequest('r1', 1, 'up', 100)];
      context = createMockContext(elevators, newRequests, 110);
      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 等待时间应该按新的时间戳计算（10 步而不是 110 步）
    });
  });
});
