import { describe, it, expect } from 'vitest';
import { SimulationEngine, createSimulation } from '../../src/index.js';
import type { SimulationConfig, SchedulingStrategy, StrategyContext, Assignment } from '@elevator-simulator/shared-types';

/**
 * Determinism Tests
 *
 * These tests ensure that the simulation produces identical results
 * when given the same seed and configuration.
 */

describe('Determinism Integration Tests', () => {
  describe('Same Seed Produces Same Results', () => {
    it('should produce identical snapshots with same seed', () => {
      const config: Partial<SimulationConfig> = {
        seed: 'test-abc',
        maxSteps: 100,
      };

      const engine1 = createSimulation({ ...config, seed: 'test-abc' });
      const engine2 = createSimulation({ ...config, seed: 'test-abc' });

      const result1 = engine1.run();
      const result2 = engine2.run();

      expect(result1.totalSteps).toBe(result2.totalSteps);
      expect(result1.completed).toBe(result2.completed);

      // Compare snapshots
      const snapshots1 = result1.finalSnapshot;
      const snapshots2 = result2.finalSnapshot;

      expect(snapshots1.timestamp).toBe(snapshots2.timestamp);
      expect(snapshots1.stats.totalPassengers).toBe(snapshots2.stats.totalPassengers);
      expect(snapshots1.stats.completedPassengers).toBe(snapshots2.stats.completedPassengers);
    });

    it('should produce identical elevator positions with same seed', () => {
      const config = { seed: 'elevator-test', floors: 10, elevatorCount: 4, maxSteps: 50 };

      const engine1 = createSimulation(config);
      const engine2 = createSimulation(config);

      const result1 = engine1.run();
      const result2 = engine2.run();

      const elevators1 = result1.finalSnapshot.elevators;
      const elevators2 = result2.finalSnapshot.elevators;

      expect(elevators1).toHaveLength(elevators2.length);

      for (let i = 0; i < elevators1.length; i++) {
        expect(elevators1[i].position).toBeCloseTo(elevators2[i].position, 5);
        expect(elevators1[i].direction).toBe(elevators2[i].direction);
        expect(elevators1[i].status).toBe(elevators2[i].status);
        expect(elevators1[i].passengerCount).toBe(elevators2[i].passengerCount);
      }
    });

    it('should produce identical passenger states with same seed', () => {
      const config = { seed: 'passenger-test', floors: 10, maxSteps: 100 };

      const engine1 = createSimulation(config);
      const engine2 = createSimulation(config);

      const result1 = engine1.run();
      const result2 = engine2.run();

      const passengers1 = result1.finalSnapshot.passengers;
      const passengers2 = result2.finalSnapshot.passengers;

      expect(passengers1).toHaveLength(passengers2.length);

      for (let i = 0; i < passengers1.length; i++) {
        expect(passengers1[i].status).toBe(passengers2[i].status);
        expect(passengers1[i].targetFloor).toBe(passengers2[i].targetFloor);
      }
    });

    it('should produce identical statistics with same seed', () => {
      const config = { seed: 'stats-test', floors: 15, elevatorCount: 4, maxSteps: 200 };

      const engine1 = createSimulation(config);
      const engine2 = createSimulation(config);

      const result1 = engine1.run();
      const result2 = engine2.run();

      const stats1 = result1.finalSnapshot.stats;
      const stats2 = result2.finalSnapshot.stats;

      expect(stats1.totalPassengers).toBe(stats2.totalPassengers);
      expect(stats1.completedPassengers).toBe(stats2.completedPassengers);
      expect(stats1.totalEnergy).toBeCloseTo(stats2.totalEnergy, 5);
      expect(stats1.maxWaitTime).toBe(stats1.maxWaitTime);
    });
  });

  describe('Different Seeds Produce Different Results', () => {
    it('should produce different results with different seeds', () => {
      const engine1 = createSimulation({ seed: 'seed-alpha', maxSteps: 100 });
      const engine2 = createSimulation({ seed: 'seed-beta', maxSteps: 100 });

      const result1 = engine1.run();
      const result2 = engine2.run();

      // Results should be different (with very high probability)
      const stats1 = result1.finalSnapshot.stats;
      const stats2 = result2.finalSnapshot.stats;

      // At least one statistic should differ
      const allSame =
        stats1.totalPassengers === stats2.totalPassengers &&
        stats1.completedPassengers === stats2.completedPassengers &&
        stats1.totalEnergy === stats2.totalEnergy;

      // Note: There's a tiny probability this could fail by chance,
      // but with different seeds it's extremely unlikely
      expect(allSame).toBe(false);
    });

    it('should produce different passenger spawns with different seeds', () => {
      const engine1 = createSimulation({ seed: 'spawn-seed-1', elevatorCount: 4, maxSteps: 50 });
      const engine2 = createSimulation({ seed: 'spawn-seed-2', elevatorCount: 4, maxSteps: 50 });

      // Run simulations
      const result1 = engine1.run();
      const result2 = engine2.run();

      // With different seeds, passenger spawn patterns should differ
      const stats1 = result1.finalSnapshot.stats;
      const stats2 = result2.finalSnapshot.stats;

      // At least one of these should differ (with very high probability)
      const allSame =
        stats1.totalPassengers === stats2.totalPassengers &&
        stats1.completedPassengers === stats2.completedPassengers;

      expect(allSame).toBe(false);
    });
  });

  describe('Determinism Across Multiple Runs', () => {
    it('should be deterministic across 10 consecutive runs', () => {
      const config = { seed: 'consistency-test', floors: 10, elevatorCount: 2, maxSteps: 100 };
      const results: number[] = [];

      for (let i = 0; i < 10; i++) {
        const engine = createSimulation(config);
        const result = engine.run();
        results.push(result.finalSnapshot.stats.totalPassengers);
      }

      // All results should be identical
      const firstResult = results[0];
      for (const result of results) {
        expect(result).toBe(firstResult);
      }
    });

    it('should maintain determinism after reset', () => {
      const engine = createSimulation({ seed: 'reset-test', maxSteps: 50 });

      const result1 = engine.run();
      engine.reset();
      const result2 = engine.run();

      expect(result1.finalSnapshot.stats.totalPassengers).toBe(
        result2.finalSnapshot.stats.totalPassengers
      );
      expect(result1.finalSnapshot.stats.completedPassengers).toBe(
        result2.finalSnapshot.stats.completedPassengers
      );
    });
  });

  describe('Determinism with Strategies', () => {
    it('should be deterministic with deterministic strategy', () => {
      // Create a simple deterministic strategy
      const deterministicStrategy: SchedulingStrategy = {
        name: 'DeterministicTest',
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

      const engine1 = createSimulation({ seed: 'strategy-test', maxSteps: 100 });
      const engine2 = createSimulation({ seed: 'strategy-test', maxSteps: 100 });

      engine1.setStrategy(deterministicStrategy);
      engine2.setStrategy(deterministicStrategy);

      const result1 = engine1.run();
      const result2 = engine2.run();

      expect(result1.finalSnapshot.stats.completedPassengers).toBe(
        result2.finalSnapshot.stats.completedPassengers
      );
    });
  });

  describe('Edge Cases', () => {
    it('should be deterministic with empty seed', () => {
      const engine1 = createSimulation({ seed: '', maxSteps: 50 });
      const engine2 = createSimulation({ seed: '', maxSteps: 50 });

      const result1 = engine1.run();
      const result2 = engine2.run();

      expect(result1.finalSnapshot.stats.totalPassengers).toBe(
        result2.finalSnapshot.stats.totalPassengers
      );
    });

    it('should be deterministic with special characters in seed', () => {
      const specialSeed = '!@#$%^&*()_+-=[]{}|;:,.<>?';
      const engine1 = createSimulation({ seed: specialSeed, maxSteps: 50 });
      const engine2 = createSimulation({ seed: specialSeed, maxSteps: 50 });

      const result1 = engine1.run();
      const result2 = engine2.run();

      expect(result1.finalSnapshot.stats.totalPassengers).toBe(
        result2.finalSnapshot.stats.totalPassengers
      );
    });

    it('should be deterministic with unicode seed', () => {
      const unicodeSeed = '你好世界🌍ñáéíóú';
      const engine1 = createSimulation({ seed: unicodeSeed, maxSteps: 50 });
      const engine2 = createSimulation({ seed: unicodeSeed, maxSteps: 50 });

      const result1 = engine1.run();
      const result2 = engine2.run();

      expect(result1.finalSnapshot.stats.totalPassengers).toBe(
        result2.finalSnapshot.stats.totalPassengers
      );
    });
  });
});
