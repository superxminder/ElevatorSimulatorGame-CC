/**
 * Frontend-Engine Integration Tests
 * 测试前端与模拟引擎的集成
 *
 * @group integration
 */

import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import {
  SimulationService,
  SimulationMode,
} from '../../apps/web-client/src/services/simulation-service';
import {
  createTestConfig,
  createFrontendTestConfig,
  TEST_SEEDS,
} from '../fixtures/simulation-data';

describe('Frontend-Engine Integration', () => {
  let service: SimulationService;

  beforeEach(() => {
    service = new SimulationService();
  });

  afterEach(() => {
    service.pause();
  });

  describe('Simulation Creation', () => {
    test('should create basic simulation from config', () => {
      const config = createFrontendTestConfig({
        mode: 'basic' as SimulationMode,
        elevatorCount: 4,
        floorCount: 10,
        seed: TEST_SEEDS.standard,
      });

      const engine = service.createSimulation(config);

      expect(engine).toBeDefined();
      expect(service.getEngine()).toBe(engine);
    });

    test('should create enhanced simulation from config', () => {
      const config = createFrontendTestConfig({
        mode: 'enhanced' as SimulationMode,
        elevatorCount: 6,
        floorCount: 15,
        seed: TEST_SEEDS.standard,
      });

      const engine = service.createSimulation(config);

      expect(engine).toBeDefined();
      expect(service.getEngine()).toBe(engine);
    });

    test('should set strategy correctly', () => {
      const config = createFrontendTestConfig({
        strategyName: 'scan',
      });

      service.createSimulation(config);
      const result = service.setStrategy('scan');

      expect(result).toBe(true);
    });

    test('should handle invalid strategy gracefully', () => {
      const config = createFrontendTestConfig({
        strategyName: 'nearest-elevator',
      });

      service.createSimulation(config);
      const result = service.setStrategy('invalid-strategy');

      expect(result).toBe(false);
    });
  });

  describe('Simulation Execution', () => {
    test('should run full simulation and return snapshots', () => {
      const config = createFrontendTestConfig({
        mode: 'basic' as SimulationMode,
        maxSteps: 100,
        seed: TEST_SEEDS.standard,
      });

      service.createSimulation(config);
      const snapshots = service.runFullSimulation();

      expect(snapshots).toBeInstanceOf(Array);
      expect(snapshots.length).toBeGreaterThan(0);
    });

    test('should execute single step', () => {
      const config = createFrontendTestConfig({
        mode: 'basic' as SimulationMode,
        maxSteps: 100,
        seed: TEST_SEEDS.standard,
      });

      service.createSimulation(config);
      const initialStep = service.getCurrentStep();

      const continued = service.step();

      expect(continued).toBe(true);
      expect(service.getCurrentStep()).toBe(initialStep + 1);
    });

    test('should track snapshots during execution', () => {
      const config = createFrontendTestConfig({
        mode: 'basic' as SimulationMode,
        maxSteps: 50,
        seed: TEST_SEEDS.standard,
      });

      service.createSimulation(config);

      // Execute multiple steps
      for (let i = 0; i < 5; i++) {
        service.step();
      }

      const allSnapshots = service.getAllSnapshots();
      expect(allSnapshots.length).toBeGreaterThanOrEqual(5);
    });

    test('should provide current snapshot', () => {
      const config = createFrontendTestConfig({
        mode: 'basic' as SimulationMode,
        seed: TEST_SEEDS.standard,
      });

      service.createSimulation(config);
      service.step();

      const snapshot = service.getCurrentSnapshot();

      expect(snapshot).toBeDefined();
      expect(snapshot).toHaveProperty('timestamp');
      expect(snapshot).toHaveProperty('elevators');
      expect(snapshot).toHaveProperty('passengers');
      expect(snapshot).toHaveProperty('stats');
    });
  });

  describe('Simulation Control', () => {
    test('should start and pause simulation', () => {
      const config = createFrontendTestConfig({
        mode: 'basic' as SimulationMode,
        maxSteps: 100,
        seed: TEST_SEEDS.standard,
      });

      service.createSimulation(config);

      expect(service.isSimulationRunning()).toBe(false);

      service.start();
      expect(service.isSimulationRunning()).toBe(true);

      service.pause();
      expect(service.isSimulationRunning()).toBe(false);
    });

    test('should reset simulation', () => {
      const config = createFrontendTestConfig({
        mode: 'basic' as SimulationMode,
        maxSteps: 100,
        seed: TEST_SEEDS.standard,
      });

      service.createSimulation(config);
      service.step();
      service.step();

      const stepBeforeReset = service.getCurrentStep();
      expect(stepBeforeReset).toBeGreaterThan(0);

      service.reset();

      expect(service.getCurrentStep()).toBe(0);
      expect(service.isSimulationRunning()).toBe(false);
    });

    test('should set and get playback speed', () => {
      const config = createFrontendTestConfig();
      service.createSimulation(config);

      service.setPlaybackSpeed(2);
      expect(service.getPlaybackSpeed()).toBe(2);

      service.setPlaybackSpeed(5);
      expect(service.getPlaybackSpeed()).toBe(5);

      // Should clamp to valid range
      service.setPlaybackSpeed(0.1);
      expect(service.getPlaybackSpeed()).toBe(0.5);

      service.setPlaybackSpeed(20);
      expect(service.getPlaybackSpeed()).toBe(10);
    });
  });

  describe('Configuration Conversion', () => {
    test('should convert frontend params to service config', () => {
      const params = {
        floorCount: 12,
        elevatorCount: 3,
        elevatorCapacity: 10,
        elevatorSpeed: 3,
        doorOpenTime: 2500,
        passengerSpawnLevel: 'high' as const,
      };

      const config = SimulationService.createConfigFromParams(params, {
        seed: 'custom-seed',
        strategyName: 'sstf',
        mode: 'enhanced' as SimulationMode,
        maxSteps: 2000,
      });

      expect(config.floorCount).toBe(12);
      expect(config.elevatorCount).toBe(3);
      expect(config.elevatorCapacity).toBe(10);
      expect(config.elevatorSpeed).toBe(3);
      expect(config.doorOpenTime).toBe(2500);
      expect(config.passengerSpawnRate).toBe('high');
      expect(config.seed).toBe('custom-seed');
      expect(config.strategyName).toBe('sstf');
      expect(config.mode).toBe('enhanced');
      expect(config.maxSteps).toBe(2000);
    });

    test('should generate unique seeds', () => {
      const seed1 = SimulationService.generateSeed();
      const seed2 = SimulationService.generateSeed();

      expect(seed1).not.toBe(seed2);
      expect(seed1).toContain('sim-');
      expect(seed2).toContain('sim-');
    });
  });

  describe('Available Strategies', () => {
    test('should return list of available strategies', () => {
      const strategies = service.getAvailableStrategies();

      expect(strategies).toBeInstanceOf(Array);
      expect(strategies.length).toBeGreaterThan(0);

      strategies.forEach((strategy) => {
        expect(strategy).toHaveProperty('name');
        expect(strategy).toHaveProperty('displayName');
        expect(strategy).toHaveProperty('description');
      });
    });

    test('should include expected strategies', () => {
      const strategies = service.getAvailableStrategies();
      const strategyNames = strategies.map((s) => s.name);

      expect(strategyNames).toContain('scan');
      expect(strategyNames).toContain('sstf');
      expect(strategyNames).toContain('zoned');
    });
  });

  describe('Simulation Completion', () => {
    test('should complete simulation when max steps reached', () => {
      const snapshots: unknown[] = [];
      const config = createFrontendTestConfig({
        mode: 'basic' as SimulationMode,
        maxSteps: 10,
        seed: TEST_SEEDS.standard,
      });

      service.createSimulation(config);

      return new Promise<void>((resolve) => {
        service.start(
          () => {
            // Snapshot callback
          },
          () => {
            // Complete callback
            expect(service.isSimulationRunning()).toBe(false);
            expect(service.getCurrentStep()).toBeGreaterThanOrEqual(10);
            resolve();
          }
        );

        // Let it run for a bit then check
        setTimeout(() => {
          if (!service.isSimulationRunning()) {
            resolve();
          }
        }, 500);
      });
    });
  });

  describe('Determinism', () => {
    test('should produce same results with same seed', () => {
      const config1 = createFrontendTestConfig({
        mode: 'basic' as SimulationMode,
        maxSteps: 50,
        seed: 'deterministic-test-seed',
      });

      const config2 = { ...config1 };

      const service1 = new SimulationService();
      const service2 = new SimulationService();

      service1.createSimulation(config1);
      service2.createSimulation(config2);

      const snapshots1 = service1.runFullSimulation();
      const snapshots2 = service2.runFullSimulation();

      expect(snapshots1.length).toBe(snapshots2.length);

      // Compare key metrics
      for (let i = 0; i < snapshots1.length; i++) {
        expect(snapshots1[i].timestamp).toBe(snapshots2[i].timestamp);
        expect(snapshots1[i].stats.totalPassengers).toBe(
          snapshots2[i].stats.totalPassengers
        );
      }
    });
  });
});
