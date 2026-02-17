/**
 * Building Model - 20-floor office building configuration
 */

export type FloorType = 'lobby' | 'office' | 'executive';

export interface Floor {
  /** Floor ID (0-indexed, 0 = lobby) */
  id: number;
  /** Floor name */
  name: string;
  /** Floor type */
  type: FloorType;
  /** Floor height in meters */
  height: number;
}

export interface PeakHourConfig {
  /** Start time in minutes from midnight */
  startTime: number;
  /** End time in minutes from midnight */
  endTime: number;
  /** Spawn rate multiplier during peak */
  spawnMultiplier: number;
  /** Probability of going up (vs down or inter-floor) */
  upProbability: number;
  /** Probability of going down */
  downProbability: number;
  /** Probability of inter-floor travel */
  interFloorProbability: number;
}

export interface TrafficMatrix {
  /** Probability of travel from floor i to floor j */
  getProbability(fromFloor: number, toFloor: number): number;
  /** Get destination floor based on source floor and random value */
  getDestinationFloor(sourceFloor: number, random: number): number;
}

export interface BuildingModelConfig {
  /** Number of floors */
  floorCount: number;
  /** Floor definitions */
  floors: Floor[];
  /** Peak hour configurations */
  peakHours: PeakHourConfig[];
  /** Base spawn rate (passengers per second) */
  baseSpawnRate: number;
  /** Floor height in meters */
  floorHeight: number;
}

/**
 * Default 20-floor office building configuration
 */
export const DEFAULT_OFFICE_BUILDING: BuildingModelConfig = {
  floorCount: 20,
  floorHeight: 3.5, // meters per floor
  baseSpawnRate: 0.05, // passengers per second during off-peak
  floors: [
    { id: 0, name: 'Lobby', type: 'lobby', height: 5.0 }, // Higher ceiling for lobby
    { id: 1, name: 'Office 1', type: 'office', height: 3.5 },
    { id: 2, name: 'Office 2', type: 'office', height: 3.5 },
    { id: 3, name: 'Office 3', type: 'office', height: 3.5 },
    { id: 4, name: 'Office 4', type: 'office', height: 3.5 },
    { id: 5, name: 'Office 5', type: 'office', height: 3.5 },
    { id: 6, name: 'Office 6', type: 'office', height: 3.5 },
    { id: 7, name: 'Office 7', type: 'office', height: 3.5 },
    { id: 8, name: 'Office 8', type: 'office', height: 3.5 },
    { id: 9, name: 'Office 9', type: 'office', height: 3.5 },
    { id: 10, name: 'Office 10', type: 'office', height: 3.5 },
    { id: 11, name: 'Office 11', type: 'office', height: 3.5 },
    { id: 12, name: 'Office 12', type: 'office', height: 3.5 },
    { id: 13, name: 'Office 13', type: 'office', height: 3.5 },
    { id: 14, name: 'Office 14', type: 'office', height: 3.5 },
    { id: 15, name: 'Office 15', type: 'office', height: 3.5 },
    { id: 16, name: 'Office 16', type: 'office', height: 3.5 },
    { id: 17, name: 'Office 17', type: 'office', height: 3.5 },
    { id: 18, name: 'Office 18', type: 'office', height: 3.5 },
    { id: 19, name: 'Executive Suite', type: 'executive', height: 4.0 }, // Higher ceiling for executive
  ],
  peakHours: [
    // Morning rush: 8:00-9:30, mostly lobby -> upper floors
    {
      startTime: 480, // 8:00
      endTime: 570,   // 9:30
      spawnMultiplier: 4.0,
      upProbability: 0.85,
      downProbability: 0.05,
      interFloorProbability: 0.10,
    },
    // Lunch rush: 12:00-13:30, bidirectional
    {
      startTime: 720, // 12:00
      endTime: 810,   // 13:30
      spawnMultiplier: 2.5,
      upProbability: 0.40,
      downProbability: 0.45,
      interFloorProbability: 0.15,
    },
    // Evening rush: 17:30-19:00, mostly upper floors -> lobby
    {
      startTime: 1050, // 17:30
      endTime: 1140,   // 19:00
      spawnMultiplier: 3.5,
      upProbability: 0.05,
      downProbability: 0.85,
      interFloorProbability: 0.10,
    },
  ],
};

/**
 * Traffic flow matrix for the building
 * Defines the probability of traveling from one floor to another
 */
export class BuildingTrafficMatrix implements TrafficMatrix {
  private probabilities: Map<string, number> = new Map();
  private floorCount: number;

  constructor(floorCount: number) {
    this.floorCount = floorCount;
    this.initializeDefaultMatrix();
  }

  /**
   * Initialize default traffic patterns for an office building
   */
  private initializeDefaultMatrix(): void {
    // Default pattern: lobby is main hub, with some inter-floor traffic
    for (let from = 0; from < this.floorCount; from++) {
      for (let to = 0; to < this.floorCount; to++) {
        if (from === to) {
          this.setProbability(from, to, 0);
          continue;
        }

        let probability: number;

        if (from === 0) {
          // From lobby: evenly distributed to office floors
          probability = 1 / (this.floorCount - 1);
        } else if (to === 0) {
          // To lobby: higher probability from upper floors (executive floor has less traffic)
          if (from === 19) {
            probability = 0.03; // Executive floor less likely to go to lobby
          } else {
            probability = 0.08;
          }
        } else {
          // Inter-floor: small probability, higher for nearby floors
          const distance = Math.abs(from - to);
          probability = Math.max(0.001, 0.02 / distance);
        }

        this.setProbability(from, to, probability);
      }
    }

    // Normalize rows to sum to 1
    this.normalize();
  }

  /**
   * Set probability for a specific origin-destination pair
   */
  setProbability(fromFloor: number, toFloor: number, probability: number): void {
    const key = `${fromFloor}-${toFloor}`;
    this.probabilities.set(key, probability);
  }

  /**
   * Get probability for a specific origin-destination pair
   */
  getProbability(fromFloor: number, toFloor: number): number {
    if (fromFloor === toFloor) return 0;
    const key = `${fromFloor}-${toFloor}`;
    return this.probabilities.get(key) ?? 0;
  }

  /**
   * Get destination floor based on source floor and random value
   */
  getDestinationFloor(sourceFloor: number, random: number): number {
    let cumulative = 0;
    for (let to = 0; to < this.floorCount; to++) {
      if (to === sourceFloor) continue;
      cumulative += this.getProbability(sourceFloor, to);
      if (random <= cumulative) {
        return to;
      }
    }
    // Fallback: return lobby if nothing else matched
    return sourceFloor === 0 ? 1 : 0;
  }

  /**
   * Normalize all rows to sum to 1
   */
  normalize(): void {
    for (let from = 0; from < this.floorCount; from++) {
      let sum = 0;
      for (let to = 0; to < this.floorCount; to++) {
        if (from !== to) {
          sum += this.getProbability(from, to);
        }
      }
      if (sum > 0) {
        for (let to = 0; to < this.floorCount; to++) {
          if (from !== to) {
            const current = this.getProbability(from, to);
            this.setProbability(from, to, current / sum);
          }
        }
      }
    }
  }

  /**
   * Apply peak hour adjustments to the traffic matrix
   */
  applyPeakHour(peakHour: PeakHourConfig): void {
    // Morning rush: increase lobby -> upper floors
    if (peakHour.upProbability > 0.5) {
      for (let to = 10; to < this.floorCount; to++) {
        const current = this.getProbability(0, to);
        this.setProbability(0, to, current * 2);
      }
    }

    // Evening rush: increase upper floors -> lobby
    if (peakHour.downProbability > 0.5) {
      for (let from = 5; from < this.floorCount; from++) {
        const current = this.getProbability(from, 0);
        this.setProbability(from, 0, current * 3);
      }
    }

    this.normalize();
  }
}

/**
 * Building Model class
 * Manages floor configuration and traffic patterns
 */
export class BuildingModel {
  private config: BuildingModelConfig;
  private trafficMatrix: BuildingTrafficMatrix;

  constructor(config: BuildingModelConfig = DEFAULT_OFFICE_BUILDING) {
    this.config = config;
    this.trafficMatrix = new BuildingTrafficMatrix(config.floorCount);
  }

  /**
   * Get the building configuration
   */
  getConfig(): BuildingModelConfig {
    return this.config;
  }

  /**
   * Get floor count
   */
  getFloorCount(): number {
    return this.config.floorCount;
  }

  /**
   * Get floor by ID
   */
  getFloor(id: number): Floor | undefined {
    return this.config.floors.find(f => f.id === id);
  }

  /**
   * Get all floors
   */
  getFloors(): Floor[] {
    return [...this.config.floors];
  }

  /**
   * Get floors by type
   */
  getFloorsByType(type: FloorType): Floor[] {
    return this.config.floors.filter(f => f.type === type);
  }

  /**
   * Get the lobby floor
   */
  getLobbyFloor(): Floor {
    return this.config.floors[0];
  }

  /**
   * Get the top floor
   */
  getTopFloor(): Floor {
    return this.config.floors[this.config.floors.length - 1];
  }

  /**
   * Get the traffic matrix
   */
  getTrafficMatrix(): TrafficMatrix {
    return this.trafficMatrix;
  }

  /**
   * Get peak hour configuration for a given time
   * @param timeMinutes Time in minutes from midnight
   */
  getPeakHourForTime(timeMinutes: number): PeakHourConfig | null {
    return (
      this.config.peakHours.find(
        peak => timeMinutes >= peak.startTime && timeMinutes < peak.endTime
      ) ?? null
    );
  }

  /**
   * Get current spawn rate based on time
   * @param timeMinutes Time in minutes from midnight
   */
  getSpawnRate(timeMinutes: number): number {
    const peakHour = this.getPeakHourForTime(timeMinutes);
    if (peakHour) {
      return this.config.baseSpawnRate * peakHour.spawnMultiplier;
    }
    return this.config.baseSpawnRate;
  }

  /**
   * Get direction probabilities for a given time
   * @param timeMinutes Time in minutes from midnight
   */
  getDirectionProbabilities(timeMinutes: number): {
    up: number;
    down: number;
    interFloor: number;
  } {
    const peakHour = this.getPeakHourForTime(timeMinutes);
    if (peakHour) {
      return {
        up: peakHour.upProbability,
        down: peakHour.downProbability,
        interFloor: peakHour.interFloorProbability,
      };
    }
    // Default off-peak probabilities
    return {
      up: 0.35,
      down: 0.35,
      interFloor: 0.30,
    };
  }

  /**
   * Get destination floor based on source floor and time
   */
  getDestinationFloor(
    sourceFloor: number,
    random: number,
    timeMinutes: number
  ): number {
    const peakHour = this.getPeakHourForTime(timeMinutes);

    // Adjust random value based on peak hour patterns
    if (peakHour) {
      const dirs = this.getDirectionProbabilities(timeMinutes);

      // For morning rush from lobby, favor upper floors
      if (sourceFloor === 0 && peakHour.upProbability > 0.5) {
        // Bias toward upper floors (10-19)
        const biasedRandom = random * random; // Square to bias high
        return Math.floor(10 + biasedRandom * 10);
      }

      // For evening rush to lobby, any floor can go down
      if (peakHour.downProbability > 0.5) {
        // Higher floors more likely to go to lobby
        const floorRandom = Math.pow(random, 0.5); // Square root to bias high
        return 0;
      }
    }

    return this.trafficMatrix.getDestinationFloor(sourceFloor, random);
  }

  /**
   * Convert floor number to height in meters
   */
  getHeightAtFloor(floor: number): number {
    let height = 0;
    for (let i = 0; i <= floor && i < this.config.floors.length; i++) {
      height += this.config.floors[i].height;
    }
    return height;
  }

  /**
   * Get total building height
   */
  getTotalHeight(): number {
    return this.config.floors.reduce((sum, f) => sum + f.height, 0);
  }
}

/**
 * Create a standard 20-floor office building
 */
export function createOfficeBuilding(): BuildingModel {
  return new BuildingModel(DEFAULT_OFFICE_BUILDING);
}

/**
 * Create a custom building with specified floor count
 */
export function createCustomBuilding(
  floorCount: number,
  floorNames?: string[]
): BuildingModel {
  const floors: Floor[] = [];

  for (let i = 0; i < floorCount; i++) {
    let type: FloorType = 'office';
    let height = 3.5;

    if (i === 0) {
      type = 'lobby';
      height = 5.0;
    } else if (i === floorCount - 1) {
      type = 'executive';
      height = 4.0;
    }

    floors.push({
      id: i,
      name: floorNames?.[i] ?? (i === 0 ? 'Lobby' : `Floor ${i}`),
      type,
      height,
    });
  }

  const config: BuildingModelConfig = {
    ...DEFAULT_OFFICE_BUILDING,
    floorCount,
    floors,
  };

  return new BuildingModel(config);
}
