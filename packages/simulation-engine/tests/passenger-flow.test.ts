/**
 * Passenger Flow System Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  PassengerFlow,
  createMorningRushFlow,
  createEveningRushFlow,
  createLunchRushFlow,
  createOffPeakFlow,
  type PassengerFlowConfig,
  type TimeOfDay,
} from '../src/passenger-flow.js';
import { createOfficeBuilding, BuildingModel } from '../src/building.js';

describe('PassengerFlow', () => {
  let building: BuildingModel;
  let flow: PassengerFlow;

  beforeEach(() => {
    building = createOfficeBuilding();
    flow = new PassengerFlow({
      baseSpawnRate: 0.05,
      seed: 'test-seed',
      timeStepMs: 100,
      startTimeMinutes: 480, // 8:00 AM
      building,
    });
  });

  describe('Construction', () => {
    it('should initialize with correct time', () => {
      expect(flow.getCurrentTimeMinutes()).toBe(480);
      expect(flow.getCurrentTimeString()).toBe('08:00');
    });

    it('should classify time of day correctly', () => {
      expect(flow.getTimeOfDay()).toBe('morning');
    });

    it('should detect peak hours', () => {
      expect(flow.isPeakHour()).toBe(true); // 8:00 AM is morning rush
    });

    it('should initialize with zero statistics', () => {
      const stats = flow.getStatistics();
      expect(stats.totalSpawned).toBe(0);
      expect(stats.periodSpawned).toBe(0);
      expect(stats.spawnCountsByFloor.size).toBe(0);
      expect(stats.spawnCountsByDirection.up).toBe(0);
      expect(stats.spawnCountsByDirection.down).toBe(0);
      expect(stats.spawnCountsByDirection.interFloor).toBe(0);
    });
  });

  describe('Time Progression', () => {
    it('should advance time on update', () => {
      flow.update(600); // 600 steps = 1 minute (at 100ms per step)
      expect(flow.getCurrentTimeMinutes()).toBeGreaterThan(480);
    });

    it('should format time correctly', () => {
      // At step 0, time is 8:00
      expect(flow.getCurrentTimeString()).toBe('08:00');

      // After 60 minutes worth of steps
      const stepsPerMinute = 60000 / 100;
      flow.update(stepsPerMinute * 60);
      expect(flow.getCurrentTimeString()).toBe('09:00');
    });

    it('should transition between time periods', () => {
      // Start at 10:00 AM (off-peak)
      const offPeakFlow = new PassengerFlow({
        baseSpawnRate: 0.05,
        seed: 'test-seed',
        timeStepMs: 100,
        startTimeMinutes: 600, // 10:00 AM
        building,
      });

      expect(offPeakFlow.getTimeOfDay()).toBe('off-peak');
      expect(offPeakFlow.isPeakHour()).toBe(false);
    });
  });

  describe('Passenger Spawning', () => {
    it('should spawn passengers over time', () => {
      const passengers = flow.batchSpawn(1000);

      // Should spawn some passengers over 1000 steps
      expect(passengers.length).toBeGreaterThan(0);

      const stats = flow.getStatistics();
      expect(stats.totalSpawned).toBe(passengers.length);
    });

    it('should spawn valid passengers', () => {
      const passengers = flow.batchSpawn(500);

      for (const passenger of passengers) {
        // Check ID format
        expect(passenger.id).toMatch(/^passenger-\d+$/);

        // Check floors are valid
        expect(passenger.sourceFloor).toBeGreaterThanOrEqual(0);
        expect(passenger.sourceFloor).toBeLessThan(20);
        expect(passenger.targetFloor).toBeGreaterThanOrEqual(0);
        expect(passenger.targetFloor).toBeLessThan(20);

        // Source and target should be different
        expect(passenger.sourceFloor).not.toBe(passenger.targetFloor);

        // Check weight factor is in valid range
        expect(passenger.weightFactor).toBeGreaterThanOrEqual(0.8);
        expect(passenger.weightFactor).toBeLessThanOrEqual(1.2);

        // Check direction matches floor difference
        const expectedDirection =
          passenger.targetFloor > passenger.sourceFloor ? 'up' : 'down';
        expect(passenger.direction).toBe(expectedDirection);
      }
    });

    it('should track spawn statistics', () => {
      flow.batchSpawn(1000);

      const stats = flow.getStatistics();
      expect(stats.totalSpawned).toBeGreaterThan(0);

      // Should have spawned from some floors
      expect(stats.spawnCountsByFloor.size).toBeGreaterThan(0);

      // Should have some direction counts
      const totalDirections =
        stats.spawnCountsByDirection.up +
        stats.spawnCountsByDirection.down +
        stats.spawnCountsByDirection.interFloor;
      expect(totalDirections).toBe(stats.totalSpawned);
    });

    it('should spawn more passengers during peak hours', () => {
      // Morning rush flow
      const morningFlow = createMorningRushFlow(building, 'test-seed', 100);
      const morningPassengers = morningFlow.batchSpawn(1000);

      // Reset and create off-peak flow
      const offPeakFlow = createOffPeakFlow(building, 'test-seed', 100);
      const offPeakPassengers = offPeakFlow.batchSpawn(1000);

      // Morning rush should spawn more passengers
      expect(morningPassengers.length).toBeGreaterThan(offPeakPassengers.length);
    });
  });

  describe('Morning Rush Patterns', () => {
    it('should spawn mostly from lobby during morning rush', () => {
      const morningFlow = createMorningRushFlow(building, 'test-seed', 100);
      const passengers = morningFlow.batchSpawn(2000);

      // Count lobby spawns
      const lobbySpawns = passengers.filter((p) => p.sourceFloor === 0).length;

      // Most passengers should start from lobby during morning rush
      expect(lobbySpawns / passengers.length).toBeGreaterThan(0.5);
    });

    it('should have mostly upward direction during morning rush', () => {
      const morningFlow = createMorningRushFlow(building, 'test-seed', 100);
      const passengers = morningFlow.batchSpawn(2000);

      const upCount = passengers.filter((p) => p.direction === 'up').length;

      // Most passengers should go up during morning rush
      expect(upCount / passengers.length).toBeGreaterThan(0.5);
    });
  });

  describe('Evening Rush Patterns', () => {
    it('should spawn mostly to lobby during evening rush', () => {
      const eveningFlow = createEveningRushFlow(building, 'test-seed', 100);
      const passengers = eveningFlow.batchSpawn(2000);

      // Count lobby destinations
      const lobbyDestinations = passengers.filter(
        (p) => p.targetFloor === 0
      ).length;

      // Most passengers should go to lobby during evening rush
      expect(lobbyDestinations / passengers.length).toBeGreaterThan(0.5);
    });

    it('should have mostly downward direction during evening rush', () => {
      const eveningFlow = createEveningRushFlow(building, 'test-seed', 100);
      const passengers = eveningFlow.batchSpawn(2000);

      const downCount = passengers.filter((p) => p.direction === 'down').length;

      // Most passengers should go down during evening rush
      expect(downCount / passengers.length).toBeGreaterThan(0.5);
    });

    it('should spawn from upper floors during evening rush', () => {
      const eveningFlow = createEveningRushFlow(building, 'test-seed', 100);
      const passengers = eveningFlow.batchSpawn(2000);

      // Count spawns from upper floors (above floor 5)
      const upperFloorSpawns = passengers.filter(
        (p) => p.sourceFloor > 5
      ).length;

      // Most passengers should come from upper floors
      expect(upperFloorSpawns / passengers.length).toBeGreaterThan(0.3);
    });
  });

  describe('Lunch Rush Patterns', () => {
    it('should have bidirectional traffic during lunch', () => {
      const lunchFlow = createLunchRushFlow(building, 'test-seed', 100);
      const passengers = lunchFlow.batchSpawn(2000);

      const upCount = passengers.filter((p) => p.direction === 'up').length;
      const downCount = passengers.filter((p) => p.direction === 'down').length;

      // Should have significant traffic in both directions
      expect(upCount / passengers.length).toBeGreaterThan(0.2);
      expect(downCount / passengers.length).toBeGreaterThan(0.2);
    });
  });

  describe('Reset', () => {
    it('should reset all state', () => {
      flow.batchSpawn(1000);
      expect(flow.getStatistics().totalSpawned).toBeGreaterThan(0);

      flow.reset();

      const stats = flow.getStatistics();
      expect(stats.totalSpawned).toBe(0);
      expect(stats.periodSpawned).toBe(0);
      expect(stats.spawnCountsByFloor.size).toBe(0);
      expect(flow.getCurrentTimeMinutes()).toBe(480);
    });
  });

  describe('Determinism', () => {
    it('should produce same results with same seed', () => {
      const flow1 = new PassengerFlow({
        baseSpawnRate: 0.05,
        seed: 'deterministic-seed',
        timeStepMs: 100,
        startTimeMinutes: 480,
        building,
      });

      const flow2 = new PassengerFlow({
        baseSpawnRate: 0.05,
        seed: 'deterministic-seed',
        timeStepMs: 100,
        startTimeMinutes: 480,
        building,
      });

      const passengers1 = flow1.batchSpawn(1000);
      const passengers2 = flow2.batchSpawn(1000);

      expect(passengers1.length).toBe(passengers2.length);

      for (let i = 0; i < passengers1.length; i++) {
        expect(passengers1[i].sourceFloor).toBe(passengers2[i].sourceFloor);
        expect(passengers1[i].targetFloor).toBe(passengers2[i].targetFloor);
        expect(passengers1[i].direction).toBe(passengers2[i].direction);
      }
    });

    it('should produce different results with different seeds', () => {
      const flow1 = new PassengerFlow({
        baseSpawnRate: 0.05,
        seed: 'seed-a',
        timeStepMs: 100,
        startTimeMinutes: 480,
        building,
      });

      const flow2 = new PassengerFlow({
        baseSpawnRate: 0.05,
        seed: 'seed-b',
        timeStepMs: 100,
        startTimeMinutes: 480,
        building,
      });

      const passengers1 = flow1.batchSpawn(1000);
      const passengers2 = flow2.batchSpawn(1000);

      // There's a small chance they could be the same, but very unlikely
      let differences = 0;
      const minLength = Math.min(passengers1.length, passengers2.length);

      for (let i = 0; i < minLength; i++) {
        if (
          passengers1[i].sourceFloor !== passengers2[i].sourceFloor ||
          passengers1[i].targetFloor !== passengers2[i].targetFloor
        ) {
          differences++;
        }
      }

      expect(differences).toBeGreaterThan(0);
    });
  });
});

describe('Factory Functions', () => {
  let building: BuildingModel;

  beforeEach(() => {
    building = createOfficeBuilding();
  });

  it('createMorningRushFlow should start at 8:00 AM', () => {
    const flow = createMorningRushFlow(building, 'test');
    expect(flow.getCurrentTimeMinutes()).toBe(480);
    expect(flow.getTimeOfDay()).toBe('morning');
  });

  it('createEveningRushFlow should start at 17:30', () => {
    const flow = createEveningRushFlow(building, 'test');
    expect(flow.getCurrentTimeMinutes()).toBe(1050);
    expect(flow.getTimeOfDay()).toBe('evening');
  });

  it('createLunchRushFlow should start at 12:00', () => {
    const flow = createLunchRushFlow(building, 'test');
    expect(flow.getCurrentTimeMinutes()).toBe(720);
    expect(flow.getTimeOfDay()).toBe('lunch');
  });

  it('createOffPeakFlow should start at 10:00 AM', () => {
    const flow = createOffPeakFlow(building, 'test');
    expect(flow.getCurrentTimeMinutes()).toBe(600);
    expect(flow.getTimeOfDay()).toBe('off-peak');
  });
});
