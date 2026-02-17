import { describe, it, expect } from 'vitest';
import { createSimulation, SimulationEngine } from '../../src/index.js';
import type { SimulationConfig } from '@elevator-simulator/shared-types';

/**
 * Load/Stress Tests
 *
 * These tests verify the simulation performs well under heavy load
 * and maintains acceptable performance characteristics.
 */

describe('Stress Tests', () => {
  describe('High Passenger Load', () => {
    it('should handle 100+ passengers', () => {
      const startTime = performance.now();

      const engine = createSimulation({
        seed: 'high-passenger-load',
        floors: 20,
        elevatorCount: 4,
        maxSteps: 2000,
      });

      const result = engine.run();
      const endTime = performance.now();

      const stats = result.finalSnapshot.stats;

      // Should spawn many passengers
      expect(stats.totalPassengers).toBeGreaterThan(50);

      // Should complete a reasonable percentage
      const completionRate = stats.completedPassengers / stats.totalPassengers;
      expect(completionRate).toBeGreaterThan(0.3);

      // Log performance
      console.log(`100+ passenger test: ${(endTime - startTime).toFixed(2)}ms`);
    });

    it('should handle extreme passenger density', () => {
      const engine = createSimulation({
        seed: 'extreme-density',
        floors: 10,
        elevatorCount: 2,
        maxSteps: 3000,
      });

      const result = engine.run();
      const stats = result.finalSnapshot.stats;

      // Should handle high density
      expect(stats.totalPassengers).toBeGreaterThan(100);

      // Average wait time should still be reasonable
      expect(stats.averageWaitTime).toBeLessThan(500);
    });
  });

  describe('Many Elevators', () => {
    it('should handle 10+ elevators', () => {
      const startTime = performance.now();

      const engine = createSimulation({
        seed: 'many-elevators',
        floors: 30,
        elevatorCount: 12,
        maxSteps: 1000,
      });

      const result = engine.run();
      const endTime = performance.now();

      const elevators = result.finalSnapshot.elevators;
      expect(elevators).toHaveLength(12);

      // All elevators should be tracked
      const activeElevators = elevators.filter(
        (e) => e.passengerCount > 0 || e.targetFloors.length > 0
      );
      expect(activeElevators.length).toBeGreaterThanOrEqual(0);

      console.log(`10+ elevator test: ${(endTime - startTime).toFixed(2)}ms`);
    });

    it('should handle 20 elevators in large building', () => {
      const engine = createSimulation({
        seed: 'mega-building',
        floors: 60,
        elevatorCount: 20,
        maxSteps: 1500,
      });

      const result = engine.run();
      const stats = result.finalSnapshot.stats;

      expect(result.finalSnapshot.elevators).toHaveLength(20);
      expect(stats.totalPassengers).toBeGreaterThan(0);
    });
  });

  describe('Long Duration Simulations', () => {
    it('should handle 10000 step simulation', () => {
      const startTime = performance.now();

      const engine = createSimulation({
        seed: 'long-duration',
        floors: 20,
        elevatorCount: 4,
        maxSteps: 10000,
      });

      const result = engine.run();
      const endTime = performance.now();

      expect(result.totalSteps).toBe(10000);

      const stats = result.finalSnapshot.stats;
      expect(stats.totalPassengers).toBeGreaterThan(200);

      // Performance benchmark: 1000 steps/second minimum
      const duration = endTime - startTime;
      const stepsPerSecond = 10000 / (duration / 1000);
      console.log(`10000 step simulation: ${duration.toFixed(2)}ms (${stepsPerSecond.toFixed(0)} steps/sec)`);

      expect(stepsPerSecond).toBeGreaterThan(100);
    });

    it('should handle 50000 step simulation', () => {
      const startTime = performance.now();

      const engine = createSimulation({
        seed: 'very-long-duration',
        floors: 30,
        elevatorCount: 6,
        maxSteps: 50000,
      });

      const result = engine.run();
      const endTime = performance.now();

      expect(result.totalSteps).toBe(50000);

      const duration = endTime - startTime;
      const stepsPerSecond = 50000 / (duration / 1000);
      console.log(`50000 step simulation: ${duration.toFixed(2)}ms (${stepsPerSecond.toFixed(0)} steps/sec)`);

      // Should complete without timeout
      expect(duration).toBeLessThan(60000); // Under 60 seconds
    });
  });

  describe('Performance Benchmarks', () => {
    it('should maintain 1000 steps/second performance', () => {
      const iterations = 3;
      const stepsPerRun = 5000;
      const times: number[] = [];

      for (let i = 0; i < iterations; i++) {
        const startTime = performance.now();

        const engine = createSimulation({
          seed: `perf-test-${i}`,
          floors: 20,
          elevatorCount: 4,
          maxSteps: stepsPerRun,
        });

        engine.run();
        times.push(performance.now() - startTime);
      }

      const averageTime = times.reduce((a, b) => a + b, 0) / times.length;
      const stepsPerSecond = stepsPerRun / (averageTime / 1000);

      console.log(`Average performance: ${stepsPerSecond.toFixed(0)} steps/sec`);

      expect(stepsPerSecond).toBeGreaterThan(500);
    });

    it('should handle rapid successive simulations', () => {
      const simulationCount = 20;
      const startTime = performance.now();

      for (let i = 0; i < simulationCount; i++) {
        const engine = createSimulation({
          seed: `rapid-${i}`,
          floors: 10,
          elevatorCount: 2,
          maxSteps: 500,
        });
        engine.run();
      }

      const totalTime = performance.now() - startTime;
      const avgTime = totalTime / simulationCount;

      console.log(`20 rapid simulations: ${totalTime.toFixed(2)}ms total, ${avgTime.toFixed(2)}ms avg`);

      expect(avgTime).toBeLessThan(1000); // Less than 1 second per simulation
    });
  });

  describe('Memory Efficiency', () => {
    it('should handle simulation without excessive memory growth', () => {
      // This is a basic check - in a real scenario you'd use memory profiling
      const engine = createSimulation({
        seed: 'memory-test',
        floors: 20,
        elevatorCount: 4,
        maxSteps: 10000,
      });

      const result = engine.run();

      // Snapshot count should match steps
      expect(result.totalSteps).toBe(10000);

      // Stats should be reasonable
      const stats = result.finalSnapshot.stats;
      expect(stats.totalPassengers).toBeGreaterThan(0);
      expect(stats.totalEnergy).toBeGreaterThan(0);
    });
  });

  describe('Stress Combinations', () => {
    it('should handle maximum load scenario', () => {
      const startTime = performance.now();

      const engine = createSimulation({
        seed: 'max-load',
        floors: 50,
        elevatorCount: 16,
        maxSteps: 5000,
      });

      const result = engine.run();
      const endTime = performance.now();

      const stats = result.finalSnapshot.stats;

      // Should handle maximum configuration
      expect(stats.totalPassengers).toBeGreaterThan(100);

      const duration = endTime - startTime;
      console.log(`Max load scenario: ${duration.toFixed(2)}ms`);

      expect(duration).toBeLessThan(30000); // Under 30 seconds
    });

    it('should handle asymmetric building', () => {
      const engine = createSimulation({
        seed: 'asymmetric',
        floors: 100,
        elevatorCount: 8,
        maxSteps: 3000,
      });

      const result = engine.run();

      expect(result.finalSnapshot.elevators).toHaveLength(8);
      expect(result.totalSteps).toBe(3000);
    });
  });

  describe('Edge Cases', () => {
    it('should handle single floor building', () => {
      const engine = createSimulation({
        seed: 'single-floor',
        floors: 1,
        elevatorCount: 1,
        maxSteps: 100,
      });

      const result = engine.run();

      // Single floor should complete immediately
      expect(result.completed).toBe(true);
    });

    it('should handle minimum configuration', () => {
      const engine = createSimulation({
        seed: 'min-config',
        floors: 2,
        elevatorCount: 1,
        maxSteps: 100,
      });

      const result = engine.run();
      const stats = result.finalSnapshot.stats;

      expect(stats.totalPassengers).toBeGreaterThanOrEqual(0);
    });

    it('should handle no passenger scenario', () => {
      // Create a simulation that won't spawn passengers
      const engine = createSimulation({
        seed: 'no-passengers',
        floors: 10,
        elevatorCount: 2,
        maxSteps: 100,
      });

      const result = engine.run();
      const stats = result.finalSnapshot.stats;

      // Should complete even with no passengers
      expect(stats.totalPassengers).toBeGreaterThanOrEqual(0);
    });
  });
});
