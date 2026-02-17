import { describe, it, expect } from 'vitest';
import { calculateScore, quickEstimateScore } from '../src/calculator.js';
import type { ScoringInput, SimulationSnapshot } from '../src/types.js';

/**
 * Regression Tests
 *
 * These tests verify that scoring produces consistent results
 * for predefined scenarios. Any change to the scoring algorithm
 * that affects these results should be intentional.
 */

// Predefined test scenarios with expected score ranges
const REGRESSION_SCENARIOS = {
  perfect: {
    name: 'Perfect Scenario',
    description: 'Ideal conditions with minimal wait times',
    input: (): ScoringInput => ({
      snapshots: [{
        timestamp: 60,
        waitingPassengers: [],
        elevators: [{ id: 'e1', currentFloor: 1, direction: 'idle', passengerCount: 0, isMoving: false }],
        deliveredCount: 120,
        totalEnergyConsumed: 300,
      }],
      duration: 60,
      config: {
        elevatorCount: 4,
        floorCount: 10,
        simulationDuration: 60,
        passengerSpawnRate: 2,
        strategyType: 'SCAN',
        elevatorCapacity: 10,
        elevatorSpeed: 2,
      },
    }),
    expectedGrade: ['S', 'A'] as const,
    minScore: 80,
  },

  good: {
    name: 'Good Scenario',
    description: 'Good performance with acceptable wait times',
    input: (): ScoringInput => ({
      snapshots: [{
        timestamp: 120,
        waitingPassengers: [],
        elevators: [{ id: 'e1', currentFloor: 5, direction: 'up', passengerCount: 3, isMoving: true }],
        deliveredCount: 100,
        totalEnergyConsumed: 600,
      }],
      duration: 120,
      config: {
        elevatorCount: 2,
        floorCount: 15,
        simulationDuration: 120,
        passengerSpawnRate: 1,
        strategyType: 'SCAN',
        elevatorCapacity: 8,
        elevatorSpeed: 1,
      },
    }),
    expectedGrade: ['A', 'B', 'C'] as const,
    minScore: 60,
  },

  average: {
    name: 'Average Scenario',
    description: 'Average performance with some delays',
    input: (): ScoringInput => ({
      snapshots: [{
        timestamp: 180,
        waitingPassengers: Array(10).fill(null).map((_, i) => ({
          id: `w${i}`,
          fromFloor: 1,
          toFloor: 10,
          waitStartTime: 100,
          currentWaitTime: 80,
        })),
        elevators: [{ id: 'e1', currentFloor: 3, direction: 'up', passengerCount: 5, isMoving: true }],
        deliveredCount: 80,
        totalEnergyConsumed: 800,
      }],
      duration: 180,
      config: {
        elevatorCount: 2,
        floorCount: 20,
        simulationDuration: 180,
        passengerSpawnRate: 0.5,
        strategyType: 'SSTF',
        elevatorCapacity: 6,
        elevatorSpeed: 1,
      },
    }),
    expectedGrade: ['B', 'C', 'D'] as const,
    minScore: 40,
  },

  poor: {
    name: 'Poor Scenario',
    description: 'Poor performance with long wait times',
    input: (): ScoringInput => ({
      snapshots: [{
        timestamp: 300,
        waitingPassengers: Array(30).fill(null).map((_, i) => ({
          id: `w${i}`,
          fromFloor: 1,
          toFloor: 20,
          waitStartTime: 50,
          currentWaitTime: 250,
        })),
        elevators: [{ id: 'e1', currentFloor: 1, direction: 'idle', passengerCount: 0, isMoving: false }],
        deliveredCount: 20,
        totalEnergyConsumed: 1000,
      }],
      duration: 300,
      config: {
        elevatorCount: 1,
        floorCount: 25,
        simulationDuration: 300,
        passengerSpawnRate: 0.3,
        strategyType: 'ZONED',
        elevatorCapacity: 8,
        elevatorSpeed: 0.5,
      },
    }),
    expectedGrade: ['D', 'E', 'F'] as const,
    minScore: 0,
  },

  empty: {
    name: 'Empty Scenario',
    description: 'No passengers or activity',
    input: (): ScoringInput => ({
      snapshots: [{
        timestamp: 60,
        waitingPassengers: [],
        elevators: [{ id: 'e1', currentFloor: 1, direction: 'idle', passengerCount: 0, isMoving: false }],
        deliveredCount: 0,
        totalEnergyConsumed: 0,
      }],
      duration: 60,
      config: {
        elevatorCount: 2,
        floorCount: 10,
        simulationDuration: 60,
        passengerSpawnRate: 0,
        strategyType: 'SCAN',
        elevatorCapacity: 10,
        elevatorSpeed: 1,
      },
    }),
    expectedGrade: ['F'] as const,
    minScore: 0,
  },

  highLoad: {
    name: 'High Load Scenario',
    description: 'Many passengers, stress test',
    input: (): ScoringInput => ({
      snapshots: [{
        timestamp: 120,
        waitingPassengers: Array(50).fill(null).map((_, i) => ({
          id: `w${i}`,
          fromFloor: Math.floor(i / 10) + 1,
          toFloor: 20 - Math.floor(i / 10),
          waitStartTime: 0,
          currentWaitTime: 60,
        })),
        elevators: [
          { id: 'e1', currentFloor: 10, direction: 'up', passengerCount: 8, isMoving: true },
          { id: 'e2', currentFloor: 5, direction: 'down', passengerCount: 6, isMoving: true },
          { id: 'e3', currentFloor: 15, direction: 'up', passengerCount: 7, isMoving: true },
          { id: 'e4', currentFloor: 8, direction: 'down', passengerCount: 5, isMoving: true },
        ],
        deliveredCount: 150,
        totalEnergyConsumed: 2000,
      }],
      duration: 120,
      config: {
        elevatorCount: 4,
        floorCount: 20,
        simulationDuration: 120,
        passengerSpawnRate: 2,
        strategyType: 'SCAN',
        elevatorCapacity: 10,
        elevatorSpeed: 1.5,
      },
    }),
    expectedGrade: ['A', 'B', 'C'] as const,
    minScore: 50,
  },
};

describe('Scoring Regression Tests', () => {
  describe('Predefined Scenarios', () => {
    Object.entries(REGRESSION_SCENARIOS).forEach(([key, scenario]) => {
      it(`should score "${scenario.name}" within expected range`, () => {
        const input = scenario.input();
        const result = calculateScore(input);

        // Score should be within valid range
        expect(result.totalScore).toBeGreaterThanOrEqual(0);
        expect(result.totalScore).toBeLessThanOrEqual(100);

        // Score should meet minimum threshold
        expect(result.totalScore).toBeGreaterThanOrEqual(scenario.minScore);

        // Grade should be in expected set
        expect(scenario.expectedGrade).toContain(result.grade);

        // All components should be valid
        expect(result.waitTimeScore).toBeGreaterThanOrEqual(0);
        expect(result.throughputScore).toBeGreaterThanOrEqual(0);
        expect(result.energyScore).toBeGreaterThanOrEqual(0);
        expect(result.fairnessScore).toBeGreaterThanOrEqual(0);
      });
    });
  });

  describe('Score Consistency', () => {
    it('should produce identical scores for identical inputs', () => {
      const input = REGRESSION_SCENARIOS.good.input();

      const result1 = calculateScore(input);
      const result2 = calculateScore(input);

      expect(result1.totalScore).toBe(result2.totalScore);
      expect(result1.grade).toBe(result2.grade);
      expect(result1.waitTimeScore).toBe(result2.waitTimeScore);
      expect(result1.throughputScore).toBe(result2.throughputScore);
      expect(result1.energyScore).toBe(result2.energyScore);
      expect(result1.fairnessScore).toBe(result2.fairnessScore);
    });

    it('should maintain relative ordering of scenarios', () => {
      const perfectScore = calculateScore(REGRESSION_SCENARIOS.perfect.input()).totalScore;
      const goodScore = calculateScore(REGRESSION_SCENARIOS.good.input()).totalScore;
      const averageScore = calculateScore(REGRESSION_SCENARIOS.average.input()).totalScore;
      const poorScore = calculateScore(REGRESSION_SCENARIOS.poor.input()).totalScore;

      // Perfect should be highest
      expect(perfectScore).toBeGreaterThanOrEqual(goodScore);

      // Good should be better than average
      expect(goodScore).toBeGreaterThanOrEqual(averageScore);

      // Average should be better than poor
      expect(averageScore).toBeGreaterThanOrEqual(poorScore);
    });
  });

  describe('Boundary Conditions', () => {
    it('should handle zero delivered passengers', () => {
      const input: ScoringInput = {
        snapshots: [{
          timestamp: 60,
          waitingPassengers: [],
          elevators: [],
          deliveredCount: 0,
          totalEnergyConsumed: 0,
        }],
        duration: 60,
        config: {
          elevatorCount: 2,
          floorCount: 10,
          simulationDuration: 60,
          passengerSpawnRate: 0.1,
          strategyType: 'SCAN',
          elevatorCapacity: 10,
          elevatorSpeed: 1,
        },
      };

      const result = calculateScore(input);
      expect(result.totalScore).toBeGreaterThanOrEqual(0);
      expect(result.statistics.energyPerPassenger).toBe(0);
    });

    it('should handle very high energy consumption', () => {
      const input: ScoringInput = {
        snapshots: [{
          timestamp: 60,
          waitingPassengers: [],
          elevators: [],
          deliveredCount: 10,
          totalEnergyConsumed: 10000,
        }],
        duration: 60,
        config: {
          elevatorCount: 2,
          floorCount: 10,
          simulationDuration: 60,
          passengerSpawnRate: 0.5,
          strategyType: 'SCAN',
          elevatorCapacity: 10,
          elevatorSpeed: 1,
        },
      };

      const result = calculateScore(input);
      expect(result.totalScore).toBeGreaterThanOrEqual(0);
      expect(result.energyScore).toBeLessThan(50); // Should penalize high energy
    });

    it('should handle very long wait times', () => {
      const input: ScoringInput = {
        snapshots: [{
          timestamp: 600,
          waitingPassengers: Array(5).fill(null).map((_, i) => ({
            id: `w${i}`,
            fromFloor: 1,
            toFloor: 10,
            waitStartTime: 0,
            currentWaitTime: 600,
          })),
          elevators: [],
          deliveredCount: 0,
          totalEnergyConsumed: 100,
        }],
        duration: 600,
        config: {
          elevatorCount: 1,
          floorCount: 10,
          simulationDuration: 600,
          passengerSpawnRate: 0.1,
          strategyType: 'SCAN',
          elevatorCapacity: 10,
          elevatorSpeed: 1,
        },
      };

      const result = calculateScore(input);
      expect(result.totalScore).toBeLessThan(50); // Should be low due to long waits
      expect(result.waitTimeScore).toBeLessThan(30);
    });

    it('should handle maximum capacity utilization', () => {
      const input: ScoringInput = {
        snapshots: [{
          timestamp: 60,
          waitingPassengers: [],
          elevators: [
            { id: 'e1', currentFloor: 5, direction: 'up', passengerCount: 10, isMoving: true },
            { id: 'e2', currentFloor: 3, direction: 'down', passengerCount: 10, isMoving: true },
          ],
          deliveredCount: 200,
          totalEnergyConsumed: 500,
        }],
        duration: 60,
        config: {
          elevatorCount: 2,
          floorCount: 10,
          simulationDuration: 60,
          passengerSpawnRate: 4,
          strategyType: 'SCAN',
          elevatorCapacity: 10,
          elevatorSpeed: 2,
        },
      };

      const result = calculateScore(input);
      expect(result.totalScore).toBeGreaterThanOrEqual(60); // Good utilization
      expect(result.throughputScore).toBeGreaterThan(70);
    });
  });

  describe('Quick Estimate Consistency', () => {
    it('should produce consistent quick estimates', () => {
      const score1 = quickEstimateScore(45, 8, 7, 0.5);
      const score2 = quickEstimateScore(45, 8, 7, 0.5);

      expect(score1).toBe(score2);
    });

    it('should rank scenarios consistently with full scoring', () => {
      const quickPerfect = quickEstimateScore(20, 20, 3, 0.2);
      const quickPoor = quickEstimateScore(200, 2, 25, 1.5);

      expect(quickPerfect).toBeGreaterThan(quickPoor);
    });
  });

  describe('Score Component Validation', () => {
    it('should have all score components sum approximately to total', () => {
      const input = REGRESSION_SCENARIOS.good.input();
      const result = calculateScore(input);

      // Calculate weighted sum
      const weightedSum =
        result.waitTimeScore * 0.4 +
        result.throughputScore * 0.3 +
        result.energyScore * 0.15 +
        result.fairnessScore * 0.15;

      // Should be close to total (within rounding error)
      expect(Math.abs(weightedSum - result.totalScore)).toBeLessThanOrEqual(1);
    });
  });
});
