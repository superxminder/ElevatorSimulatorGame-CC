/**
 * Building Model Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  BuildingModel,
  BuildingTrafficMatrix,
  createOfficeBuilding,
  createCustomBuilding,
  DEFAULT_OFFICE_BUILDING,
  type Floor,
  type FloorType,
} from '../src/building.js';

describe('BuildingModel', () => {
  let building: BuildingModel;

  beforeEach(() => {
    building = createOfficeBuilding();
  });

  describe('Construction', () => {
    it('should create a 20-floor office building by default', () => {
      expect(building.getFloorCount()).toBe(20);
    });

    it('should have correct floor types', () => {
      const floors = building.getFloors();

      // Floor 0 should be lobby
      expect(floors[0].type).toBe('lobby');
      expect(floors[0].name).toBe('Lobby');

      // Floor 19 should be executive
      expect(floors[19].type).toBe('executive');
      expect(floors[19].name).toBe('Executive Suite');

      // Floors 1-18 should be office
      for (let i = 1; i <= 18; i++) {
        expect(floors[i].type).toBe('office');
      }
    });

    it('should have correct floor heights', () => {
      const floors = building.getFloors();

      // Lobby has higher ceiling
      expect(floors[0].height).toBe(5.0);

      // Executive floor has slightly higher ceiling
      expect(floors[19].height).toBe(4.0);

      // Standard office floors
      for (let i = 1; i <= 18; i++) {
        expect(floors[i].height).toBe(3.5);
      }
    });
  });

  describe('Floor Access', () => {
    it('should get floor by ID', () => {
      const floor = building.getFloor(5);
      expect(floor).toBeDefined();
      expect(floor?.id).toBe(5);
      expect(floor?.type).toBe('office');
    });

    it('should return undefined for invalid floor ID', () => {
      expect(building.getFloor(-1)).toBeUndefined();
      expect(building.getFloor(20)).toBeUndefined();
    });

    it('should get floors by type', () => {
      const lobbyFloors = building.getFloorsByType('lobby');
      expect(lobbyFloors).toHaveLength(1);
      expect(lobbyFloors[0].id).toBe(0);

      const executiveFloors = building.getFloorsByType('executive');
      expect(executiveFloors).toHaveLength(1);
      expect(executiveFloors[0].id).toBe(19);

      const officeFloors = building.getFloorsByType('office');
      expect(officeFloors).toHaveLength(18);
    });

    it('should get lobby and top floor', () => {
      const lobby = building.getLobbyFloor();
      expect(lobby.id).toBe(0);
      expect(lobby.type).toBe('lobby');

      const topFloor = building.getTopFloor();
      expect(topFloor.id).toBe(19);
      expect(topFloor.type).toBe('executive');
    });
  });

  describe('Height Calculations', () => {
    it('should calculate height at floor', () => {
      // Lobby height
      expect(building.getHeightAtFloor(0)).toBe(5.0);

      // Floor 1 = lobby + floor 1
      expect(building.getHeightAtFloor(1)).toBe(5.0 + 3.5);

      // Floor 19 = sum of all floors
      const expectedHeight = 5.0 + 18 * 3.5 + 4.0;
      expect(building.getHeightAtFloor(19)).toBe(expectedHeight);
    });

    it('should calculate total building height', () => {
      const expectedHeight = 5.0 + 18 * 3.5 + 4.0; // lobby + 18 offices + executive
      expect(building.getTotalHeight()).toBe(expectedHeight);
    });
  });

  describe('Peak Hours', () => {
    it('should identify morning rush hour', () => {
      const peakHour = building.getPeakHourForTime(480); // 8:00 AM
      expect(peakHour).toBeDefined();
      expect(peakHour?.startTime).toBe(480);
      expect(peakHour?.endTime).toBe(570);
      expect(peakHour?.upProbability).toBe(0.85);
      expect(peakHour?.spawnMultiplier).toBe(4.0);
    });

    it('should identify lunch rush hour', () => {
      const peakHour = building.getPeakHourForTime(720); // 12:00 PM
      expect(peakHour).toBeDefined();
      expect(peakHour?.startTime).toBe(720);
      expect(peakHour?.endTime).toBe(810);
    });

    it('should identify evening rush hour', () => {
      const peakHour = building.getPeakHourForTime(1050); // 17:30
      expect(peakHour).toBeDefined();
      expect(peakHour?.startTime).toBe(1050);
      expect(peakHour?.endTime).toBe(1140);
      expect(peakHour?.downProbability).toBe(0.85);
    });

    it('should return null for off-peak hours', () => {
      expect(building.getPeakHourForTime(600)).toBeNull(); // 10:00 AM
      expect(building.getPeakHourForTime(900)).toBeNull(); // 15:00
    });
  });

  describe('Spawn Rates', () => {
    it('should return base spawn rate during off-peak', () => {
      const rate = building.getSpawnRate(600); // 10:00 AM
      expect(rate).toBe(DEFAULT_OFFICE_BUILDING.baseSpawnRate);
    });

    it('should return multiplied spawn rate during peak hours', () => {
      const baseRate = DEFAULT_OFFICE_BUILDING.baseSpawnRate;

      const morningRate = building.getSpawnRate(480); // 8:00 AM
      expect(morningRate).toBe(baseRate * 4.0);

      const lunchRate = building.getSpawnRate(720); // 12:00 PM
      expect(lunchRate).toBe(baseRate * 2.5);

      const eveningRate = building.getSpawnRate(1050); // 17:30
      expect(eveningRate).toBe(baseRate * 3.5);
    });
  });

  describe('Direction Probabilities', () => {
    it('should return default probabilities during off-peak', () => {
      const probs = building.getDirectionProbabilities(600);
      expect(probs.up).toBe(0.35);
      expect(probs.down).toBe(0.35);
      expect(probs.interFloor).toBe(0.30);
    });

    it('should return peak probabilities during rush hours', () => {
      const morningProbs = building.getDirectionProbabilities(480);
      expect(morningProbs.up).toBe(0.85);
      expect(morningProbs.down).toBe(0.05);

      const eveningProbs = building.getDirectionProbabilities(1050);
      expect(eveningProbs.up).toBe(0.05);
      expect(eveningProbs.down).toBe(0.85);

      const lunchProbs = building.getDirectionProbabilities(720);
      expect(lunchProbs.up).toBe(0.40);
      expect(lunchProbs.down).toBe(0.45);
    });
  });

  describe('Traffic Matrix', () => {
    it('should have a valid traffic matrix', () => {
      const matrix = building.getTrafficMatrix();
      expect(matrix).toBeDefined();
    });

    it('should return valid destination floors', () => {
      const matrix = building.getTrafficMatrix();

      // From lobby, should be able to go to any floor
      const destFloor = matrix.getDestinationFloor(0, 0.5);
      expect(destFloor).toBeGreaterThanOrEqual(0);
      expect(destFloor).toBeLessThan(20);
      expect(destFloor).not.toBe(0); // Should not return same floor
    });

    it('should return different destinations for different random values', () => {
      const matrix = building.getTrafficMatrix();

      const destinations = new Set<number>();
      for (let i = 0; i < 10; i++) {
        const random = i / 10;
        destinations.add(matrix.getDestinationFloor(0, random));
      }

      // Should have some variety in destinations
      expect(destinations.size).toBeGreaterThan(1);
    });
  });

  describe('Destination Floor Selection', () => {
    it('should return valid destination during morning rush', () => {
      const destFloor = building.getDestinationFloor(0, 0.5, 480);
      expect(destFloor).toBeGreaterThanOrEqual(0);
      expect(destFloor).toBeLessThan(20);
    });

    it('should return lobby during evening rush', () => {
      // During evening rush, most passengers go down to lobby
      const destFloor = building.getDestinationFloor(10, 0.5, 1050);
      expect(destFloor).toBe(0);
    });
  });
});

describe('BuildingTrafficMatrix', () => {
  let matrix: BuildingTrafficMatrix;

  beforeEach(() => {
    matrix = new BuildingTrafficMatrix(20);
  });

  it('should initialize with default probabilities', () => {
    const prob = matrix.getProbability(0, 5);
    expect(prob).toBeGreaterThan(0);
    expect(prob).toBeLessThan(1);
  });

  it('should return 0 for same floor', () => {
    expect(matrix.getProbability(5, 5)).toBe(0);
  });

  it('should set and get probabilities', () => {
    matrix.setProbability(0, 10, 0.5);
    expect(matrix.getProbability(0, 10)).toBe(0.5);
  });

  it('should normalize probabilities to sum to 1', () => {
    // Create a fresh matrix for this test
    const testMatrix = new BuildingTrafficMatrix(3);
    testMatrix.setProbability(0, 1, 1);
    testMatrix.setProbability(0, 2, 1);
    testMatrix.normalize();

    const prob1 = testMatrix.getProbability(0, 1);
    const prob2 = testMatrix.getProbability(0, 2);

    // With only 2 destinations set, they should share the probability equally
    expect(prob1).toBeCloseTo(0.5, 5);
    expect(prob2).toBeCloseTo(0.5, 5);
  });
});

describe('createCustomBuilding', () => {
  it('should create a building with specified floor count', () => {
    const building = createCustomBuilding(10);
    expect(building.getFloorCount()).toBe(10);
  });

  it('should create floors with custom names', () => {
    const names = ['Ground', 'First', 'Second', 'Third'];
    const building = createCustomBuilding(4, names);

    expect(building.getFloor(0)?.name).toBe('Ground');
    expect(building.getFloor(1)?.name).toBe('First');
    expect(building.getFloor(2)?.name).toBe('Second');
    expect(building.getFloor(3)?.name).toBe('Third');
  });

  it('should use default names if not provided', () => {
    const building = createCustomBuilding(3);

    expect(building.getFloor(0)?.name).toBe('Lobby');
    expect(building.getFloor(1)?.name).toBe('Floor 1');
    expect(building.getFloor(2)?.name).toBe('Floor 2');
  });

  it('should set correct floor types', () => {
    const building = createCustomBuilding(5);

    expect(building.getFloor(0)?.type).toBe('lobby');
    expect(building.getFloor(1)?.type).toBe('office');
    expect(building.getFloor(2)?.type).toBe('office');
    expect(building.getFloor(3)?.type).toBe('office');
    expect(building.getFloor(4)?.type).toBe('executive');
  });
});
