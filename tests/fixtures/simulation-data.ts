/**
 * Test Data Factory
 * 为集成测试和 E2E 测试提供测试数据
 */

import type {
  SimulationConfig,
  SimulationSnapshot,
  ElevatorSnapshot,
  PassengerSnapshot,
  FloorRequest,
} from '@elevator-simulator/simulation-engine';

/**
 * 创建测试配置
 */
export function createTestConfig(overrides: Partial<SimulationConfig> = {}): SimulationConfig {
  return {
    elevatorCount: 4,
    floorCount: 10,
    seed: 'test-seed',
    maxSteps: 1000,
    ...overrides,
  };
}

/**
 * 创建前端测试配置
 */
export function createFrontendTestConfig(overrides: Record<string, unknown> = {}) {
  return {
    floorCount: 10,
    elevatorCount: 4,
    elevatorCapacity: 8,
    elevatorSpeed: 2,
    doorOpenTime: 2000,
    passengerSpawnLevel: 'medium' as const,
    seed: 'test-seed',
    strategyName: 'scan',
    mode: 'enhanced' as const,
    maxSteps: 1000,
    ...overrides,
  };
}

/**
 * 创建模拟电梯快照
 */
export function createMockElevatorSnapshot(overrides: Partial<ElevatorSnapshot> = {}): ElevatorSnapshot {
  return {
    id: 'elevator-0',
    currentFloor: 1,
    targetFloor: null,
    direction: 'idle' as const,
    passengers: [],
    capacity: 8,
    doorState: 'closed' as const,
    doorOpenAmount: 0,
    state: 'idle' as const,
    ...overrides,
  };
}

/**
 * 创建模拟乘客快照
 */
export function createMockPassengerSnapshot(overrides: Partial<PassengerSnapshot> = {}): PassengerSnapshot {
  return {
    id: 'passenger-0',
    currentFloor: 1,
    targetFloor: 5,
    status: 'waiting' as const,
    waitTime: 0,
    travelTime: 0,
    ...overrides,
  };
}

/**
 * 创建模拟快照
 */
export function createMockSnapshot(overrides: Partial<SimulationSnapshot> = {}): SimulationSnapshot {
  return {
    timestamp: 0,
    elevators: [createMockElevatorSnapshot()],
    passengers: [],
    building: {
      floors: [
        { floorNumber: 1, waitingPassengers: [], upQueue: [], downQueue: [] },
        { floorNumber: 2, waitingPassengers: [], upQueue: [], downQueue: [] },
      ],
      pendingRequests: [],
    },
    stats: {
      totalPassengers: 0,
      waitingPassengers: 0,
      travelingPassengers: 0,
      completedPassengers: 0,
      avgWaitTime: 0,
      avgTravelTime: 0,
      totalEnergyConsumed: 0,
    },
    events: [],
    ...overrides,
  };
}

/**
 * 创建多个模拟快照（用于测试回放）
 */
export function createMockSnapshots(count = 100): SimulationSnapshot[] {
  return Array.from({ length: count }, (_, i) =>
    createMockSnapshot({
      timestamp: i * 100,
      elevators: [
        createMockElevatorSnapshot({
          id: 'elevator-0',
          currentFloor: Math.min(10, 1 + Math.floor(i / 10)),
          state: i % 20 < 10 ? ('moving' as const) : ('idle' as const),
        }),
      ],
      passengers: i > 10
        ? [
            createMockPassengerSnapshot({
              id: `passenger-${i}`,
              status: i % 3 === 0 ? ('waiting' as const) : ('traveling' as const),
              waitTime: i * 10,
            }),
          ]
        : [],
      stats: {
        totalPassengers: i,
        waitingPassengers: Math.floor(i / 3),
        travelingPassengers: Math.floor(i / 3),
        completedPassengers: Math.floor(i / 3),
        avgWaitTime: i * 5,
        avgTravelTime: i * 10,
        totalEnergyConsumed: i * 100,
      },
    })
  );
}

/**
 * 创建楼层请求
 */
export function createMockFloorRequest(overrides: Partial<FloorRequest> = {}): FloorRequest {
  return {
    floor: 1,
    direction: 'up' as const,
    timestamp: 0,
    assigned: false,
    ...overrides,
  };
}

/**
 * 创建排行榜提交数据
 */
export function createMockLeaderboardEntry(overrides: Record<string, unknown> = {}) {
  return {
    playerName: 'TestPlayer',
    score: 85,
    strategy: 'SCAN',
    elevatorCount: 4,
    floorCount: 10,
    passengerCount: 50,
    avgWaitTime: 15,
    maxWaitTime: 45,
    throughput: 2.5,
    timestamp: Date.now(),
    ...overrides,
  };
}

/**
 * 创建排行榜响应
 */
export function createMockLeaderboardResponse(overrides: Record<string, unknown> = {}) {
  return {
    entries: [
      { rank: 1, playerName: 'Player1', score: 95, strategy: 'SCAN' },
      { rank: 2, playerName: 'Player2', score: 90, strategy: 'SSTF' },
      { rank: 3, playerName: 'TestPlayer', score: 85, strategy: 'SCAN' },
    ],
    total: 3,
    page: 1,
    pageSize: 10,
    ...overrides,
  };
}

/**
 * 测试种子值集合
 */
export const TEST_SEEDS = {
  standard: 'test-seed-001',
  highTraffic: 'test-seed-002',
  lowTraffic: 'test-seed-003',
  random: () => `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
};

/**
 * 测试配置预设
 */
export const TEST_CONFIGS = {
  small: createTestConfig({ elevatorCount: 2, floorCount: 5 }),
  medium: createTestConfig({ elevatorCount: 4, floorCount: 10 }),
  large: createTestConfig({ elevatorCount: 8, floorCount: 20 }),
  highCapacity: createTestConfig({ elevatorCount: 4, floorCount: 10, maxSteps: 5000 }),
};
