/**
 * Testing Utilities for Elevator Simulator Game
 *
 * Provides helper functions and utilities for testing
 * the elevator simulation system.
 */

import type {
  SimulationConfig,
  SimulationSnapshot,
  SimulationResult,
  TestScenario,
  MockSimulationConfig,
  SchedulingStrategy,
  StrategyContext,
  Assignment,
  ElevatorState,
  WaitingPassenger,
} from '@elevator-simulator/shared-types';

// Re-export types for convenience
export type {
  TestScenario,
  MockSimulationConfig,
};

/**
 * Default test configuration
 */
export const DEFAULT_TEST_CONFIG: Required<MockSimulationConfig> = {
  seed: 'test-seed',
  steps: 100,
  elevators: 4,
  floors: 20,
  maxPassengersPerElevator: 10,
  passengerSpawnRate: 0.1,
  deterministic: true,
};

/**
 * Create a mock simulation configuration
 */
export function createMockSimulationConfig(
  overrides: MockSimulationConfig = {}
): Required<MockSimulationConfig> {
  return {
    ...DEFAULT_TEST_CONFIG,
    ...overrides,
  };
}

/**
 * Create a test scenario
 */
export function createTestScenario(
  name: string,
  description: string,
  config: Partial<MockSimulationConfig>,
  expectedResults?: Record<string, number>
): TestScenario {
  return {
    name,
    description,
    config: createMockSimulationConfig(config),
    expectedResults,
  };
}

/**
 * Generate standard test scenarios
 */
export function generateTestScenarios(): TestScenario[] {
  return [
    createTestScenario(
      'Small Building',
      'Basic test with small building',
      { seed: 'small-test', steps: 100, elevators: 2, floors: 5 }
    ),
    createTestScenario(
      'Medium Building',
      'Standard office building scenario',
      { seed: 'medium-test', steps: 500, elevators: 4, floors: 20 }
    ),
    createTestScenario(
      'Large Building',
      'High-rise building scenario',
      { seed: 'large-test', steps: 1000, elevators: 8, floors: 50 }
    ),
    createTestScenario(
      'High Traffic',
      'Peak hour traffic scenario',
      { seed: 'high-traffic', steps: 500, elevators: 4, floors: 20, passengerSpawnRate: 0.5 }
    ),
    createTestScenario(
      'Low Traffic',
      'Off-peak traffic scenario',
      { seed: 'low-traffic', steps: 500, elevators: 2, floors: 10, passengerSpawnRate: 0.02 }
    ),
    createTestScenario(
      'Single Elevator',
      'Minimal configuration test',
      { seed: 'single-elevator', steps: 200, elevators: 1, floors: 5 }
    ),
    createTestScenario(
      'Many Elevators',
      'Stress test with many elevators',
      { seed: 'many-elevators', steps: 500, elevators: 16, floors: 40 }
    ),
    createTestScenario(
      'Long Duration',
      'Extended simulation test',
      { seed: 'long-duration', steps: 10000, elevators: 4, floors: 20 }
    ),
  ];
}

/**
 * Assertion helper for determinism testing
 */
export function assertDeterminism<T>(
  simFn: () => T,
  iterations: number = 3,
  message: string = 'Simulation should be deterministic'
): void {
  const results: T[] = [];

  for (let i = 0; i < iterations; i++) {
    results.push(simFn());
  }

  const firstResult = JSON.stringify(results[0]);
  for (let i = 1; i < results.length; i++) {
    if (JSON.stringify(results[i]) !== firstResult) {
      throw new Error(`${message}: Results differ at iteration ${i}`);
    }
  }
}

/**
 * Assertion helper for snapshot comparison
 */
export function assertSnapshotsEqual(
  snapshot1: SimulationSnapshot,
  snapshot2: SimulationSnapshot,
  message: string = 'Snapshots should be equal'
): void {
  const s1 = JSON.stringify(snapshot1);
  const s2 = JSON.stringify(snapshot2);

  if (s1 !== s2) {
    throw new Error(message);
  }
}

/**
 * Assertion helper for approximate equality
 */
export function assertApproxEqual(
  actual: number,
  expected: number,
  tolerance: number = 0.001,
  message: string = 'Values should be approximately equal'
): void {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(`${message}: expected ${expected} ±${tolerance}, got ${actual}`);
  }
}

/**
 * Create a mock simulation snapshot
 */
export function createMockSnapshot(
  overrides: Partial<SimulationSnapshot> = {}
): SimulationSnapshot {
  return {
    timestamp: 0,
    waitingPassengers: [],
    elevators: [
      {
        id: 'elevator-0',
        currentFloor: 1,
        direction: 'idle',
        passengerCount: 0,
        isMoving: false,
      },
    ],
    deliveredCount: 0,
    totalEnergyConsumed: 0,
    ...overrides,
  };
}

/**
 * Create a mock waiting passenger
 */
export function createMockPassenger(
  id: string,
  fromFloor: number,
  toFloor: number,
  waitTime: number = 0
): WaitingPassenger {
  return {
    id,
    fromFloor,
    toFloor,
    waitStartTime: 0,
    currentWaitTime: waitTime,
  };
}

/**
 * Create a mock elevator state
 */
export function createMockElevator(
  id: string,
  floor: number = 1,
  direction: ElevatorState['direction'] = 'idle'
): ElevatorState {
  return {
    id,
    currentFloor: floor,
    direction,
    passengerCount: 0,
    isMoving: direction !== 'idle',
  };
}

/**
 * Create a deterministic test strategy
 */
export function createDeterministicStrategy(
  name: string = 'TestStrategy'
): SchedulingStrategy {
  return {
    name,
    version: '1.0.0',
    assign(context: StrategyContext): Assignment[] {
      const assignments: Assignment[] = [];
      const pendingRequests = context.pendingRequests;

      for (let i = 0; i < pendingRequests.length; i++) {
        const elevatorIndex = i % context.elevators.length;
        assignments.push({
          elevatorId: context.elevators[elevatorIndex].config.id,
          requestId: pendingRequests[i].id,
          priority: i,
        });
      }

      return assignments;
    },
  };
}

/**
 * Performance measurement helper
 */
export function measurePerformance<T>(
  fn: () => T,
  iterations: number = 1
): { result: T; duration: number; averageDuration: number } {
  const start = performance.now();

  let result: T;
  for (let i = 0; i < iterations; i++) {
    result = fn();
  }

  const duration = performance.now() - start;
  const averageDuration = duration / iterations;

  return { result: result!, duration, averageDuration };
}

/**
 * Statistical analysis helper
 */
export function calculateStatistics(values: number[]): {
  min: number;
  max: number;
  mean: number;
  median: number;
  stdDev: number;
  variance: number;
} {
  if (values.length === 0) {
    return { min: 0, max: 0, mean: 0, median: 0, stdDev: 0, variance: 0 };
  }

  const sorted = [...values].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const mean = values.reduce((a, b) => a + b, 0) / values.length;

  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];

  const squaredDiffs = values.map((v) => Math.pow(v - mean, 2));
  const variance =
    squaredDiffs.reduce((a, b) => a + b, 0) / values.length;
  const stdDev = Math.sqrt(variance);

  return { min, max, mean, median, stdDev, variance };
}

/**
 * Generate a range of numbers
 */
export function range(start: number, end: number, step: number = 1): number[] {
  const result: number[] = [];
  for (let i = start; i < end; i += step) {
    result.push(i);
  }
  return result;
}

/**
 * Retry a function until it succeeds or max attempts reached
 */
export async function retry<T>(
  fn: () => Promise<T>,
  maxAttempts: number = 3,
  delay: number = 100
): Promise<T> {
  let lastError: Error | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
}

/**
 * Timeout wrapper for promises
 */
export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  message: string = 'Operation timed out'
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(message)), timeoutMs)
    ),
  ]);
}

/**
 * Deep clone an object
 */
export function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

/**
 * Compare two objects for equality
 */
export function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Generate a unique test ID
 */
let testIdCounter = 0;
export function generateTestId(prefix: string = 'test'): string {
  return `${prefix}-${Date.now()}-${++testIdCounter}`;
}

/**
 * Reset the test ID counter (for deterministic testing)
 */
export function resetTestIdCounter(): void {
  testIdCounter = 0;
}
