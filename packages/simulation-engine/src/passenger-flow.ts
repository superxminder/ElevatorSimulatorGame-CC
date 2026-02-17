/**
 * Passenger Flow System
 * Manages passenger generation based on time patterns and building traffic
 */

import type { BuildingModel, PeakHourConfig } from './building.js';

export type TimeOfDay = 'morning' | 'lunch' | 'evening' | 'off-peak';

export interface PassengerFlowConfig {
  /** Base spawn rate (passengers per second) */
  baseSpawnRate: number;
  /** Random seed for reproducibility */
  seed: string;
  /** Time step in milliseconds */
  timeStepMs: number;
  /** Simulation start time in minutes from midnight */
  startTimeMinutes: number;
  /** Building model reference */
  building: BuildingModel;
}

export interface SpawnedPassenger {
  /** Unique passenger ID */
  id: string;
  /** Source floor */
  sourceFloor: number;
  /** Target floor */
  targetFloor: number;
  /** Spawn timestamp (simulation step) */
  spawnTime: number;
  /** Weight factor (affects loading time) */
  weightFactor: number;
  /** Direction of travel */
  direction: 'up' | 'down';
}

export interface FlowStatistics {
  /** Total passengers spawned */
  totalSpawned: number;
  /** Passengers spawned in current time period */
  periodSpawned: number;
  /** Current spawn rate */
  currentSpawnRate: number;
  /** Current time of day classification */
  currentTimeOfDay: TimeOfDay;
  /** Spawn counts by floor */
  spawnCountsByFloor: Map<number, number>;
  /** Spawn counts by direction */
  spawnCountsByDirection: { up: number; down: number; interFloor: number };
}

/**
 * Seeded random number generator for passenger flow
 */
class FlowRandom {
  private seed: number;

  constructor(seed: string) {
    // Simple hash function to convert string seed to number
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      const char = seed.charCodeAt(i);
      hash = ((hash << 5) - hash + char) | 0;
    }
    this.seed = Math.abs(hash) % 2147483647;
  }

  /**
   * Generate next random number between 0 and 1
   */
  next(): number {
    // Linear congruential generator
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  /**
   * Generate random integer between min and max (inclusive)
   */
  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  /**
   * Generate random boolean with given probability
   */
  nextBool(probability: number = 0.5): boolean {
    return this.next() < probability;
  }
}

/**
 * Passenger ID generator
 */
class PassengerIdGenerator {
  private counter = 0;

  next(): string {
    return `passenger-${this.counter++}`;
  }

  reset(): void {
    this.counter = 0;
  }
}

/**
 * Passenger Flow System
 * Handles time-based passenger generation with realistic patterns
 */
export class PassengerFlow {
  private config: PassengerFlowConfig;
  private rng: FlowRandom;
  private idGenerator: PassengerIdGenerator;

  // State
  private currentTimeMinutes: number;
  private statistics: FlowStatistics;
  private lastSpawnTime: number;
  private nextSpawnInterval: number;

  // Time tracking for peak hour transitions
  private currentPeakHour: PeakHourConfig | null = null;
  private timeInCurrentPeriod: number;

  constructor(config: PassengerFlowConfig) {
    this.config = config;
    this.rng = new FlowRandom(config.seed);
    this.idGenerator = new PassengerIdGenerator();

    this.currentTimeMinutes = config.startTimeMinutes;
    this.timeInCurrentPeriod = 0;
    this.lastSpawnTime = -1;
    this.nextSpawnInterval = this.calculateNextSpawnInterval();

    this.statistics = {
      totalSpawned: 0,
      periodSpawned: 0,
      currentSpawnRate: config.baseSpawnRate,
      currentTimeOfDay: this.classifyTimeOfDay(config.startTimeMinutes),
      spawnCountsByFloor: new Map(),
      spawnCountsByDirection: { up: 0, down: 0, interFloor: 0 },
    };

    this.currentPeakHour = config.building.getPeakHourForTime(
      config.startTimeMinutes
    );
  }

  /**
   * Classify time of day
   */
  private classifyTimeOfDay(timeMinutes: number): TimeOfDay {
    // Morning rush: 7:00-10:00
    if (timeMinutes >= 420 && timeMinutes < 600) {
      return 'morning';
    }
    // Lunch rush: 11:30-14:00
    if (timeMinutes >= 690 && timeMinutes < 840) {
      return 'lunch';
    }
    // Evening rush: 17:00-20:00
    if (timeMinutes >= 1020 && timeMinutes < 1200) {
      return 'evening';
    }
    return 'off-peak';
  }

  /**
   * Get current spawn rate based on time
   */
  private getCurrentSpawnRate(): number {
    const peakHour = this.config.building.getPeakHourForTime(
      this.currentTimeMinutes
    );

    if (peakHour) {
      return this.config.baseSpawnRate * peakHour.spawnMultiplier;
    }

    return this.config.baseSpawnRate;
  }

  /**
   * Calculate time until next passenger spawn (in steps)
   */
  private calculateNextSpawnInterval(): number {
    const spawnRate = this.getCurrentSpawnRate(); // passengers per second
    const timeStepSeconds = this.config.timeStepMs / 1000;

    // Use exponential distribution for realistic inter-arrival times
    // mean interval = 1 / rate (in seconds)
    const meanIntervalSeconds = 1 / Math.max(spawnRate, 0.001);
    const meanIntervalSteps = meanIntervalSeconds / timeStepSeconds;

    // Exponential distribution: -ln(U) * mean
    const u = this.rng.next();
    const interval = -Math.log(Math.max(u, 0.0001)) * meanIntervalSteps;

    return Math.max(1, Math.round(interval));
  }

  /**
   * Update the flow system for the next time step
   * @param currentStep Current simulation step
   * @returns Array of spawned passengers (empty if none)
   */
  update(currentStep: number): SpawnedPassenger[] {
    const spawnedPassengers: SpawnedPassenger[] = [];

    // Update time (assuming 100ms per step = 600 steps per minute)
    const stepsPerMinute = 60000 / this.config.timeStepMs;
    this.currentTimeMinutes =
      this.config.startTimeMinutes + currentStep / stepsPerMinute;
    this.timeInCurrentPeriod++;

    // Check for peak hour transitions
    const newPeakHour = this.config.building.getPeakHourForTime(
      this.currentTimeMinutes
    );
    if (newPeakHour !== this.currentPeakHour) {
      this.currentPeakHour = newPeakHour;
      this.timeInCurrentPeriod = 0;
      this.statistics.periodSpawned = 0;
      // Recalculate spawn interval with new rate
      this.nextSpawnInterval = this.calculateNextSpawnInterval();
    }

    // Update statistics
    this.statistics.currentSpawnRate = this.getCurrentSpawnRate();
    this.statistics.currentTimeOfDay = this.classifyTimeOfDay(
      this.currentTimeMinutes
    );

    // Check if it's time to spawn a passenger
    if (this.lastSpawnTime < 0 || currentStep - this.lastSpawnTime >= this.nextSpawnInterval) {
      const passenger = this.spawnPassenger(currentStep);
      if (passenger) {
        spawnedPassengers.push(passenger);
      }
      this.lastSpawnTime = currentStep;
      this.nextSpawnInterval = this.calculateNextSpawnInterval();
    }

    return spawnedPassengers;
  }

  /**
   * Spawn a single passenger based on current traffic patterns
   */
  private spawnPassenger(currentStep: number): SpawnedPassenger | null {
    const building = this.config.building;
    const floorCount = building.getFloorCount();

    // Get direction probabilities
    const dirProbs = building.getDirectionProbabilities(this.currentTimeMinutes);

    // Determine travel type
    const travelTypeRandom = this.rng.next();
    let travelType: 'up' | 'down' | 'interFloor';

    if (travelTypeRandom < dirProbs.up) {
      travelType = 'up';
    } else if (travelTypeRandom < dirProbs.up + dirProbs.down) {
      travelType = 'down';
    } else {
      travelType = 'interFloor';
    }

    // Select source floor based on travel type and time
    let sourceFloor: number;

    if (travelType === 'up') {
      // Morning rush: mostly from lobby
      if (this.currentPeakHour && this.currentPeakHour.upProbability > 0.5) {
        sourceFloor = 0;
      } else {
        // Weight lower floors more for upward travel
        sourceFloor = this.rng.nextInt(0, Math.floor(floorCount * 0.6));
      }
    } else if (travelType === 'down') {
      // Evening rush: mostly from upper floors
      if (this.currentPeakHour && this.currentPeakHour.downProbability > 0.5) {
        sourceFloor = this.rng.nextInt(Math.floor(floorCount * 0.3), floorCount - 1);
      } else {
        // Weight upper floors more for downward travel
        sourceFloor = this.rng.nextInt(Math.floor(floorCount * 0.2), floorCount - 1);
      }
    } else {
      // Inter-floor: any floor except lobby is more likely
      sourceFloor = this.rng.nextInt(1, floorCount - 1);
    }

    // Select target floor
    let targetFloor: number;

    if (travelType === 'up') {
      // Must go to a higher floor
      targetFloor = this.rng.nextInt(sourceFloor + 1, floorCount - 1);

      // During morning rush, bias toward upper floors
      if (this.currentPeakHour && this.currentPeakHour.upProbability > 0.5) {
        const bias = Math.floor(this.rng.next() * this.rng.next() * (floorCount - sourceFloor - 1));
        targetFloor = Math.max(sourceFloor + 1, sourceFloor + 1 + bias);
      }
    } else if (travelType === 'down') {
      // Must go to a lower floor
      targetFloor = this.rng.nextInt(0, sourceFloor - 1);

      // During evening rush, bias toward lobby
      if (this.currentPeakHour && this.currentPeakHour.downProbability > 0.5) {
        if (this.rng.next() < 0.7) {
          targetFloor = 0;
        }
      }
    } else {
      // Inter-floor: any floor except source
      do {
        targetFloor = this.rng.nextInt(0, floorCount - 1);
      } while (targetFloor === sourceFloor);
    }

    // Ensure valid floors (0-indexed at this point)
    sourceFloor = Math.max(0, Math.min(sourceFloor, floorCount - 1));
    targetFloor = Math.max(0, Math.min(targetFloor, floorCount - 1));

    if (sourceFloor === targetFloor) {
      // Fallback: go to lobby or top floor
      targetFloor = sourceFloor === 0 ? floorCount - 1 : 0;
    }

    // Convert to 1-indexed for the rest of the system
    sourceFloor = sourceFloor + 1;
    targetFloor = targetFloor + 1;

    // Determine actual direction
    const direction: 'up' | 'down' =
      targetFloor > sourceFloor ? 'up' : 'down';

    // Generate weight factor (0.8 - 1.2, normal distribution)
    const weightFactor = 0.8 + this.rng.next() * 0.4;

    const passenger: SpawnedPassenger = {
      id: this.idGenerator.next(),
      sourceFloor,
      targetFloor,
      spawnTime: currentStep,
      weightFactor,
      direction,
    };

    // Update statistics
    this.statistics.totalSpawned++;
    this.statistics.periodSpawned++;

    const floorSpawnCount = this.statistics.spawnCountsByFloor.get(sourceFloor) ?? 0;
    this.statistics.spawnCountsByFloor.set(sourceFloor, floorSpawnCount + 1);

    if (travelType === 'interFloor') {
      this.statistics.spawnCountsByDirection.interFloor++;
    } else if (direction === 'up') {
      this.statistics.spawnCountsByDirection.up++;
    } else {
      this.statistics.spawnCountsByDirection.down++;
    }

    return passenger;
  }

  /**
   * Get current flow statistics
   */
  getStatistics(): FlowStatistics {
    return {
      ...this.statistics,
      spawnCountsByFloor: new Map(this.statistics.spawnCountsByFloor),
    };
  }

  /**
   * Get current simulated time in minutes from midnight
   */
  getCurrentTimeMinutes(): number {
    return this.currentTimeMinutes;
  }

  /**
   * Get current time as formatted string (HH:MM)
   */
  getCurrentTimeString(): string {
    const hours = Math.floor(this.currentTimeMinutes / 60);
    const minutes = Math.floor(this.currentTimeMinutes % 60);
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  }

  /**
   * Get current time of day classification
   */
  getTimeOfDay(): TimeOfDay {
    return this.statistics.currentTimeOfDay;
  }

  /**
   * Check if currently in peak hour
   */
  isPeakHour(): boolean {
    return this.currentPeakHour !== null;
  }

  /**
   * Reset the flow system
   */
  reset(): void {
    this.currentTimeMinutes = this.config.startTimeMinutes;
    this.timeInCurrentPeriod = 0;
    this.lastSpawnTime = -1;
    this.nextSpawnInterval = this.calculateNextSpawnInterval();
    this.idGenerator.reset();

    this.statistics = {
      totalSpawned: 0,
      periodSpawned: 0,
      currentSpawnRate: this.config.baseSpawnRate,
      currentTimeOfDay: this.classifyTimeOfDay(this.config.startTimeMinutes),
      spawnCountsByFloor: new Map(),
      spawnCountsByDirection: { up: 0, down: 0, interFloor: 0 },
    };

    this.currentPeakHour = this.config.building.getPeakHourForTime(
      this.config.startTimeMinutes
    );
  }

  /**
   * Batch spawn passengers for a time period (useful for initialization)
   * @param durationSteps Duration in simulation steps
   * @returns Array of spawned passengers
   */
  batchSpawn(durationSteps: number): SpawnedPassenger[] {
    const passengers: SpawnedPassenger[] = [];
    const startStep = this.lastSpawnTime >= 0 ? this.lastSpawnTime : 0;

    for (let step = 0; step < durationSteps; step++) {
      const currentStep = startStep + step;
      const newPassengers = this.update(currentStep);
      passengers.push(...newPassengers);
    }

    return passengers;
  }
}

/**
 * Create a passenger flow system for morning rush simulation
 */
export function createMorningRushFlow(
  building: BuildingModel,
  seed: string,
  timeStepMs: number = 100
): PassengerFlow {
  return new PassengerFlow({
    baseSpawnRate: 0.05,
    seed,
    timeStepMs,
    startTimeMinutes: 480, // 8:00 AM
    building,
  });
}

/**
 * Create a passenger flow system for evening rush simulation
 */
export function createEveningRushFlow(
  building: BuildingModel,
  seed: string,
  timeStepMs: number = 100
): PassengerFlow {
  return new PassengerFlow({
    baseSpawnRate: 0.05,
    seed,
    timeStepMs,
    startTimeMinutes: 1050, // 17:30
    building,
  });
}

/**
 * Create a passenger flow system for lunch rush simulation
 */
export function createLunchRushFlow(
  building: BuildingModel,
  seed: string,
  timeStepMs: number = 100
): PassengerFlow {
  return new PassengerFlow({
    baseSpawnRate: 0.05,
    seed,
    timeStepMs,
    startTimeMinutes: 720, // 12:00
    building,
  });
}

/**
 * Create a passenger flow system for off-peak hours
 */
export function createOffPeakFlow(
  building: BuildingModel,
  seed: string,
  timeStepMs: number = 100
): PassengerFlow {
  return new PassengerFlow({
    baseSpawnRate: 0.02,
    seed,
    timeStepMs,
    startTimeMinutes: 600, // 10:00 AM (after morning rush)
    building,
  });
}
