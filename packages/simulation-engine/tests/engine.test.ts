/**
 * Simulation Engine Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  SimulationEngine,
  createSimulation,
  SeededRandom,
} from '../src/index.js';
import { NearestElevatorStrategy } from '@elevator-simulator/strategy-sdk';
import type { SimulationConfig, BuildingConfig, ElevatorConfig } from '@elevator-simulator/shared-types';

describe('SeededRandom', () => {
  it('should generate deterministic sequences with same seed', () => {
    const rng1 = new SeededRandom('test-seed');
    const rng2 = new SeededRandom('test-seed');

    const seq1 = Array.from({ length: 10 }, () => rng1.next());
    const seq2 = Array.from({ length: 10 }, () => rng2.next());

    expect(seq1).toEqual(seq2);
  });

  it('should generate different sequences with different seeds', () => {
    const rng1 = new SeededRandom('seed-1');
    const rng2 = new SeededRandom('seed-2');

    const seq1 = Array.from({ length: 10 }, () => rng1.next());
    const seq2 = Array.from({ length: 10 }, () => rng2.next());

    expect(seq1).not.toEqual(seq2);
  });

  it('should generate numbers in [0, 1) range', () => {
    const rng = new SeededRandom('test');

    for (let i = 0; i < 100; i++) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('should generate integers in range', () => {
    const rng = new SeededRandom('test');

    for (let i = 0; i < 100; i++) {
      const value = rng.nextInt(5, 10);
      expect(value).toBeGreaterThanOrEqual(5);
      expect(value).toBeLessThanOrEqual(10);
    }
  });
});

describe('SimulationEngine', () => {
  const createTestConfig = (): SimulationConfig => {
    const buildingConfig: BuildingConfig = {
      floorCount: 5,
      floorHeight: 3,
      floorTravelTime: 10,
    };

    const elevatorConfigs: ElevatorConfig[] = [
      {
        id: 'elevator-0',
        capacity: 5,
        maxSpeed: 0.5,
        acceleration: 0.1,
        doorOpenTime: 3,
        doorCloseTime: 3,
        passengerExchangeTime: 2,
      },
    ];

    return {
      seed: 'test-seed',
      timeStepMs: 100,
      maxSteps: 100,
      building: buildingConfig,
      elevators: elevatorConfigs,
      passengerSpawn: {
        baseRate: 0.5,
        peakMultiplier: 1,
        floorWeights: new Map(),
        timePattern: 'uniform',
      },
    };
  };

  it('should initialize with correct state', () => {
    const config = createTestConfig();
    const engine = new SimulationEngine(config);
    const snapshot = engine.getSnapshot();

    expect(snapshot.timestamp).toBe(0);
    expect(snapshot.seed).toBe('test-seed');
    expect(snapshot.elevators).toHaveLength(1);
    expect(snapshot.elevators[0].id).toBe('elevator-0');
    expect(snapshot.elevators[0].status).toBe('idle');
    expect(snapshot.elevators[0].position).toBe(1);
  });

  it('should advance timestamp on step', () => {
    const config = createTestConfig();
    const engine = new SimulationEngine(config);

    expect(engine.getTimestamp()).toBe(0);
    engine.step();
    expect(engine.getTimestamp()).toBe(1);
    engine.step();
    expect(engine.getTimestamp()).toBe(2);
  });

  it('should be deterministic', () => {
    const config1 = createTestConfig();
    const config2 = createTestConfig();

    const engine1 = new SimulationEngine(config1);
    const engine2 = new SimulationEngine(config2);

    // Run both engines for 50 steps
    for (let i = 0; i < 50; i++) {
      engine1.step();
      engine2.step();
    }

    const snapshot1 = engine1.getSnapshot();
    const snapshot2 = engine2.getSnapshot();

    expect(snapshot1.timestamp).toBe(snapshot2.timestamp);
    expect(snapshot1.elevators[0].position).toBe(snapshot2.elevators[0].position);
    expect(snapshot1.stats.totalPassengers).toBe(snapshot2.stats.totalPassengers);
  });

  it('should spawn passengers over time', () => {
    const config = createTestConfig();
    config.passengerSpawn.baseRate = 1.0; // High spawn rate
    const engine = new SimulationEngine(config);

    const initialSnapshot = engine.getSnapshot();
    expect(initialSnapshot.stats.totalPassengers).toBe(0);

    // Run for several steps
    for (let i = 0; i < 20; i++) {
      engine.step();
    }

    const finalSnapshot = engine.getSnapshot();
    expect(finalSnapshot.stats.totalPassengers).toBeGreaterThan(0);
  });

  it('should reset to initial state', () => {
    const config = createTestConfig();
    const engine = new SimulationEngine(config);

    // Run for some steps
    for (let i = 0; i < 20; i++) {
      engine.step();
    }

    const beforeReset = engine.getSnapshot();
    expect(beforeReset.timestamp).toBe(20);

    engine.reset();

    const afterReset = engine.getSnapshot();
    expect(afterReset.timestamp).toBe(0);
    expect(afterReset.stats.totalPassengers).toBe(0);
  });

  it('should run until completion', () => {
    const config = createTestConfig();
    config.maxSteps = 50;
    const engine = new SimulationEngine(config);

    const strategy = new NearestElevatorStrategy();
    engine.setStrategy(strategy);

    const result = engine.run();

    expect(result.completed).toBe(true);
    expect(result.totalSteps).toBeLessThanOrEqual(50);
  });

  it('should generate consistent snapshots', () => {
    const config = createTestConfig();
    const engine = new SimulationEngine(config);

    const snapshots: ReturnType<typeof engine.getSnapshot>[] = [];

    // Collect snapshots
    for (let i = 0; i < 10; i++) {
      engine.step();
      snapshots.push(engine.getSnapshot());
    }

    // Verify snapshots are consistent
    for (let i = 1; i < snapshots.length; i++) {
      expect(snapshots[i].timestamp).toBe(snapshots[i - 1].timestamp + 1);
    }
  });
});

describe('createSimulation factory', () => {
  it('should create simulation with default options', () => {
    const engine = createSimulation();
    const snapshot = engine.getSnapshot();

    expect(snapshot.elevators).toHaveLength(2);
    expect(snapshot.building.config.floorCount).toBe(10);
  });

  it('should create simulation with custom options', () => {
    const engine = createSimulation({
      seed: 'custom-seed',
      floors: 15,
      elevatorCount: 3,
      maxSteps: 500,
    });

    const snapshot = engine.getSnapshot();
    expect(snapshot.seed).toBe('custom-seed');
    expect(snapshot.elevators).toHaveLength(3);
    expect(snapshot.building.config.floorCount).toBe(15);
  });
});
