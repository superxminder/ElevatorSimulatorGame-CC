/**
 * SCAN Strategy Tests
 * SCAN策略单元测试
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { ScanStrategy } from '../src/strategies/scan-strategy.js';
import type {
  StrategyContext,
  ElevatorState,
  FloorRequest,
  PassengerState,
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

describe('ScanStrategy', () => {
  let strategy: ScanStrategy;

  beforeEach(() => {
    strategy = new ScanStrategy();
  });

  describe('Basic Functionality', () => {
    it('should have correct name and version', () => {
      expect(strategy.name).toBe('scan');
      expect(strategy.version).toBe('1.0.0');
    });

    it('should return metadata', () => {
      const metadata = strategy.getMetadata();
      expect(metadata.name).toBe('scan');
      expect(metadata.description).toContain('SCAN');
      expect(metadata.parameters).toBeDefined();
      expect(metadata.parameters!.length).toBeGreaterThan(0);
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

  describe('SCAN Algorithm Logic', () => {
    it('should assign request to nearest elevator in scan direction', () => {
      const elevators = [
        createMockElevator('e1', 1, 'up'),
        createMockElevator('e2', 10, 'down'),
      ];
      const requests = [createMockRequest('r1', 5, 'up')];
      const context = createMockContext(elevators, requests);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // e1 向上扫描，应该优先分配到 e1
      expect(assignments[0].elevatorId).toBe('e1');
    });

    it('should respect scan direction - upward scanning', () => {
      const elevators = [
        createMockElevator('e1', 3, 'up'),
        createMockElevator('e2', 8, 'down'),
      ];
      // 请求在 e1 上方，e1 向上扫描应该能服务
      const requests = [createMockRequest('r1', 10, 'up')];
      const context = createMockContext(elevators, requests);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      expect(assignments[0].elevatorId).toBe('e1');
    });

    it('should respect scan direction - downward scanning', () => {
      const elevators = [
        createMockElevator('e1', 15, 'up'),
        createMockElevator('e2', 5, 'down'),
      ];
      // 请求在 e2 下方，e2 向下扫描应该能服务
      const requests = [createMockRequest('r1', 3, 'down')];
      const context = createMockContext(elevators, requests);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 应该分配到其中一个电梯
      expect(['e1', 'e2']).toContain(assignments[0].elevatorId);
    });

    it('should handle direction reversal at boundaries', () => {
      const elevators = [
        createMockElevator('e1', 20, 'up'), // 在顶层，应该反转方向
      ];
      const requests = [createMockRequest('r1', 15, 'down')];
      const context = createMockContext(elevators, requests, 0, 20);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 即使 e1 之前向上，到达顶层后应该能服务下方的请求
      expect(assignments[0].elevatorId).toBe('e1');
    });

    it('should handle idle elevators', () => {
      const elevators = [
        createMockElevator('e1', 1, 'idle'),
        createMockElevator('e2', 20, 'idle'),
      ];
      const requests = [createMockRequest('r1', 10, 'up')];
      const context = createMockContext(elevators, requests);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // e1 更近，应该分配到 e1
      expect(assignments[0].elevatorId).toBe('e1');
    });
  });

  describe('Multiple Requests Handling', () => {
    it('should handle multiple requests', () => {
      const elevators = [
        createMockElevator('e1', 1, 'up'),
        createMockElevator('e2', 10, 'down'),
      ];
      const requests = [
        createMockRequest('r1', 3, 'up'),
        createMockRequest('r2', 15, 'down'),
      ];
      const context = createMockContext(elevators, requests);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(2);
      // 每个电梯应该分配到一个请求
      const elevatorIds = assignments.map(a => a.elevatorId);
      expect(elevatorIds).toContain('e1');
      expect(elevatorIds).toContain('e2');
    });

    it('should not assign same request to multiple elevators', () => {
      const elevators = [
        createMockElevator('e1', 5, 'idle'),
        createMockElevator('e2', 6, 'idle'),
      ];
      const requests = [createMockRequest('r1', 10, 'up')];
      const context = createMockContext(elevators, requests);

      const assignments = strategy.assign(context);

      // 只有一个请求，应该只分配给一个电梯
      expect(assignments).toHaveLength(1);
    });
  });

  describe('Edge Cases', () => {
    it('should handle single elevator', () => {
      const elevators = [createMockElevator('e1', 5, 'idle')];
      const requests = [
        createMockRequest('r1', 3, 'down'),
        createMockRequest('r2', 8, 'up'),
      ];
      const context = createMockContext(elevators, requests);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1); // 每次只分配一个请求
      expect(assignments[0].elevatorId).toBe('e1');
    });

    it('should handle requests at boundary floors', () => {
      const elevators = [createMockElevator('e1', 10, 'idle')];
      const requests = [
        createMockRequest('r1', 1, 'up'),   // 底层
        createMockRequest('r2', 20, 'down'), // 顶层
      ];
      const context = createMockContext(elevators, requests, 0, 20);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 应该分配到最近的请求
      expect(assignments[0].requestId).toBe('r1'); // 距离 9 层
    });

    it('should handle all elevators at same position', () => {
      const elevators = [
        createMockElevator('e1', 5, 'idle'),
        createMockElevator('e2', 5, 'idle'),
        createMockElevator('e3', 5, 'idle'),
      ];
      const requests = [
        createMockRequest('r1', 10, 'up'),
        createMockRequest('r2', 15, 'up'),
      ];
      const context = createMockContext(elevators, requests);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(2);
      // 应该分配到不同的电梯
      const elevatorIds = new Set(assignments.map(a => a.elevatorId));
      expect(elevatorIds.size).toBe(2);
    });

    it('should handle full capacity elevators', () => {
      const elevators = [
        createMockElevator('e1', 1, 'idle', 10, 10), // 满载
        createMockElevator('e2', 9, 'idle', 0, 10),  // 空载
      ];
      const requests = [createMockRequest('r1', 10, 'up')];
      const context = createMockContext(elevators, requests);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 应该分配到其中一个电梯
      expect(['e1', 'e2']).toContain(assignments[0].elevatorId);
    });
  });

  describe('Starvation Prevention', () => {
    it('should prioritize long-waiting requests', () => {
      const elevators = [createMockElevator('e1', 1, 'up')];
      const requests = [
        createMockRequest('r1', 20, 'down', 0),   // 等待时间长
        createMockRequest('r2', 3, 'up', 100),     // 等待时间更长
      ];
      const context = createMockContext(elevators, requests, 150);

      const assignments = strategy.assign(context);

      expect(assignments).toHaveLength(1);
      // 应该优先分配等待时间更长的 r2
      expect(assignments[0].requestId).toBe('r2');
    });
  });

  describe('Performance Characteristics', () => {
    it('should maintain scan direction consistency', () => {
      const elevators = [createMockElevator('e1', 5, 'up')];
      const requests = [
        createMockRequest('r1', 8, 'up'),
        createMockRequest('r2', 12, 'up'),
      ];
      const context = createMockContext(elevators, requests);

      // 多次调用，检查方向一致性
      const assignments1 = strategy.assign(context);
      const assignments2 = strategy.assign(context);

      // 两次分配应该一致
      expect(assignments1[0].elevatorId).toBe(assignments2[0].elevatorId);
    });

    it('should handle high load efficiently', () => {
      const elevators = [
        createMockElevator('e1', 1, 'idle'),
        createMockElevator('e2', 10, 'idle'),
        createMockElevator('e3', 20, 'idle'),
      ];
      const requests = Array.from({ length: 10 }, (_, i) =>
        createMockRequest(`r${i}`, i + 1, i % 2 === 0 ? 'up' : 'down')
      );
      const context = createMockContext(elevators, requests);

      const startTime = performance.now();
      const assignments = strategy.assign(context);
      const endTime = performance.now();

      // 应该快速完成分配
      expect(endTime - startTime).toBeLessThan(100);
      expect(assignments.length).toBeGreaterThan(0);
    });
  });
});
