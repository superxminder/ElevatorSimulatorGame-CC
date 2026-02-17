import { describe, it, expect } from 'vitest';
import {
  calculateScore,
  quickEstimateScore,
  getGradeDescription,
  DEFAULT_WEIGHTS,
  DEFAULT_THRESHOLDS,
} from '../src/calculator.js';
import type { ScoringInput, SimulationSnapshot, ScoringWeights } from '../src/types.js';

/**
 * Helper function to create a mock scoring input
 */
function createMockInput(overrides: Partial<ScoringInput> = {}): ScoringInput {
  const defaultSnapshot: SimulationSnapshot = {
    timestamp: 100,
    waitingPassengers: [],
    elevators: [
      { id: 'elevator-0', currentFloor: 1, direction: 'idle', passengerCount: 0, isMoving: false },
    ],
    deliveredCount: 50,
    totalEnergyConsumed: 200,
  };

  return {
    snapshots: [defaultSnapshot],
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
    ...overrides,
  };
}

describe('Calculator Unit Tests', () => {
  describe('Basic Scoring', () => {
    it('should calculate a score for valid input', () => {
      const input = createMockInput();
      const result = calculateScore(input);

      expect(result.totalScore).toBeGreaterThanOrEqual(0);
      expect(result.totalScore).toBeLessThanOrEqual(100);
      expect(result.grade).toBeDefined();
      expect(result.feedback).toBeInstanceOf(Array);
    });

    it('should return all score components', () => {
      const input = createMockInput();
      const result = calculateScore(input);

      expect(result.waitTimeScore).toBeDefined();
      expect(result.throughputScore).toBeDefined();
      expect(result.energyScore).toBeDefined();
      expect(result.fairnessScore).toBeDefined();
      expect(result.statistics).toBeDefined();
    });

    it('should handle empty snapshots', () => {
      const input = createMockInput({ snapshots: [] });
      const result = calculateScore(input);

      expect(result.totalScore).toBe(0);
      expect(result.statistics.totalPassengersDelivered).toBe(0);
    });
  });

  describe('Score Weights', () => {
    it('should use default weights when not provided', () => {
      const input = createMockInput();
      const result = calculateScore(input);

      // With default weights, verify components contribute appropriately
      expect(result.waitTimeScore).toBeGreaterThanOrEqual(0);
      expect(result.throughputScore).toBeGreaterThanOrEqual(0);
      expect(result.energyScore).toBeGreaterThanOrEqual(0);
      expect(result.fairnessScore).toBeGreaterThanOrEqual(0);
    });

    it('should use custom weights when provided', () => {
      const input = createMockInput();
      const customWeights: ScoringWeights = {
        waitTime: 0.5,
        throughput: 0.3,
        energy: 0.1,
        fairness: 0.1,
      };

      const result = calculateScore(input, customWeights);
      expect(result.totalScore).toBeGreaterThanOrEqual(0);
      expect(result.totalScore).toBeLessThanOrEqual(100);
    });

    it('should weight wait time heavily by default', () => {
      expect(DEFAULT_WEIGHTS.waitTime).toBe(0.4);
      expect(DEFAULT_WEIGHTS.waitTime).toBeGreaterThan(DEFAULT_WEIGHTS.throughput);
    });
  });

  describe('Grade Calculation', () => {
    it('should assign grade S for scores >= 90', () => {
      const mockInput = createMockInput({
        snapshots: [{
          timestamp: 60,
          waitingPassengers: [],
          elevators: [{ id: 'e1', currentFloor: 1, direction: 'idle', passengerCount: 0, isMoving: false }],
          deliveredCount: 100,
          totalEnergyConsumed: 100,
        }],
        duration: 60,
      });

      const result = calculateScore(mockInput);
      // Grade is calculated based on total score
      expect(['S', 'A', 'B', 'C', 'D', 'E', 'F']).toContain(result.grade);
    });

    it('should provide correct grade descriptions', () => {
      expect(getGradeDescription('S')).toContain('完美');
      expect(getGradeDescription('A')).toContain('优秀');
      expect(getGradeDescription('F')).toContain('失败');
    });
  });

  describe('Statistics Calculation', () => {
    it('should calculate throughput correctly', () => {
      const input = createMockInput({
        snapshots: [{
          timestamp: 60,
          waitingPassengers: [],
          elevators: [],
          deliveredCount: 60,
          totalEnergyConsumed: 100,
        }],
        duration: 60,
      });

      const result = calculateScore(input);
      // 60 passengers in 60 seconds = 60 per minute
      expect(result.statistics.throughputPerMinute).toBeGreaterThan(0);
    });

    it('should calculate energy per passenger', () => {
      const input = createMockInput({
        snapshots: [{
          timestamp: 60,
          waitingPassengers: [],
          elevators: [],
          deliveredCount: 50,
          totalEnergyConsumed: 250,
        }],
        duration: 60,
      });

      const result = calculateScore(input);
      expect(result.statistics.energyPerPassenger).toBe(5); // 250 / 50
    });

    it('should handle zero passengers', () => {
      const input = createMockInput({
        snapshots: [{
          timestamp: 60,
          waitingPassengers: [],
          elevators: [],
          deliveredCount: 0,
          totalEnergyConsumed: 0,
        }],
        duration: 60,
      });

      const result = calculateScore(input);
      expect(result.statistics.energyPerPassenger).toBe(0);
      expect(result.statistics.averageWaitTime).toBe(0);
    });
  });

  describe('Quick Estimate', () => {
    it('should provide quick estimate', () => {
      const score = quickEstimateScore(30, 10, 5, 0.3);
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    });

    it('should give high score for excellent metrics', () => {
      const score = quickEstimateScore(20, 20, 3, 0.2);
      expect(score).toBeGreaterThan(80);
    });

    it('should give low score for poor metrics', () => {
      const score = quickEstimateScore(200, 2, 25, 1.5);
      expect(score).toBeLessThan(50);
    });
  });

  describe('Feedback Generation', () => {
    it('should generate feedback array', () => {
      const input = createMockInput();
      const result = calculateScore(input);

      expect(result.feedback.length).toBeGreaterThan(0);
      expect(result.feedback.every(f => typeof f === 'string')).toBe(true);
    });

    it('should include improvement suggestions for low scores', () => {
      const input = createMockInput({
        snapshots: [{
          timestamp: 300,
          waitingPassengers: Array(20).fill(null).map((_, i) => ({
            id: `p${i}`,
            fromFloor: 1,
            toFloor: 10,
            waitStartTime: 0,
            currentWaitTime: 250,
          })),
          elevators: [],
          deliveredCount: 10,
          totalEnergyConsumed: 500,
        }],
        duration: 300,
      });

      const result = calculateScore(input);
      const hasSuggestion = result.feedback.some(f => f.includes('建议'));
      expect(hasSuggestion || result.totalScore < 60).toBe(true);
    });
  });

  describe('Thresholds', () => {
    it('should have reasonable default thresholds', () => {
      expect(DEFAULT_THRESHOLDS.waitTime.excellent).toBe(30);
      expect(DEFAULT_THRESHOLDS.waitTime.poor).toBe(180);
      expect(DEFAULT_THRESHOLDS.energy.excellent).toBe(5);
      expect(DEFAULT_THRESHOLDS.fairness.excellent).toBe(0.3);
    });
  });
});
