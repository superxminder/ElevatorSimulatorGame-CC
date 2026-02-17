/**
 * @elevator/simulation-engine
 * Deterministic elevator simulation engine
 */

import type {
  SimulationConfig,
  SimulationSnapshot,
  SimulationEvent,
  ElevatorState,
  ElevatorConfig,
  ElevatorSnapshot,
  PassengerState,
  PassengerConfig,
  PassengerSnapshot,
  BuildingState,
  BuildingConfig,
  FloorRequest,
  RunningStats,
  Direction,
  VerticalDirection,
  PassengerStatus,
  ElevatorStatus,
  SchedulingStrategy,
  StrategyContext,
  Assignment,
} from '@elevator-simulator/shared-types';

import { DEFAULT_TIME_STEP_MS } from '@elevator-simulator/shared-types';
import seedrandom from 'seedrandom';
import { BuildingModel, createOfficeBuilding } from './building.js';
import { PassengerFlow, createMorningRushFlow } from './passenger-flow.js';
import { ElevatorPhysics, createPassengerElevator } from './elevator-physics.js';

// Import new modules
export {
  BuildingModel,
  BuildingTrafficMatrix,
  createOfficeBuilding,
  createCustomBuilding,
  DEFAULT_OFFICE_BUILDING,
  type Floor,
  type FloorType,
  type PeakHourConfig,
  type TrafficMatrix,
  type BuildingModelConfig,
} from './building.js';

export {
  PassengerFlow,
  createMorningRushFlow,
  createEveningRushFlow,
  createLunchRushFlow,
  createOffPeakFlow,
  type SpawnedPassenger,
  type PassengerFlowConfig,
  type FlowStatistics,
  type TimeOfDay,
} from './passenger-flow.js';

export {
  ElevatorPhysics,
  createPassengerElevator,
  createHighSpeedElevator,
  createServiceElevator,
  DEFAULT_ELEVATOR_PHYSICS_CONFIG,
  type ElevatorPhysicsConfig,
  type ElevatorPhysicsState,
  type ElevatorPhysicsStatus,
  type ElevatorDirection,
  type MovementProfile,
  type EnergyMetrics,
} from './elevator-physics.js';

export type {
  SimulationConfig,
  SimulationSnapshot,
  ElevatorState,
  ElevatorSnapshot,
  PassengerState,
  PassengerSnapshot,
  BuildingState,
  FloorRequest,
  RunningStats,
} from '@elevator-simulator/shared-types';

// ============================================================================
// Seeded Random Number Generator
// ============================================================================

/**
 * Seeded random number generator for deterministic simulation.
 * Uses seedrandom library for high-quality seeded randomness.
 */
export class SeededRandom {
  private rng: seedrandom.PRNG;
  private _seed: string;

  constructor(seed: string) {
    this._seed = seed;
    this.rng = seedrandom(seed);
  }

  /**
   * Generate next random number between 0 (inclusive) and 1 (exclusive).
   */
  next(): number {
    return this.rng();
  }

  /**
   * Generate random integer between min and max (inclusive).
   */
  nextInt(min: number, max: number): number {
    if (min > max) return min;
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  /**
   * Generate random boolean with given probability.
   */
  nextBool(probability: number = 0.5): boolean {
    return this.next() < probability;
  }

  /**
   * Pick random element from array.
   */
  pick<T>(array: readonly T[]): T | undefined {
    if (array.length === 0) return undefined;
    return array[this.nextInt(0, array.length - 1)];
  }

  /**
   * Generate random number from normal distribution.
   */
  nextGaussian(mean: number = 0, stdDev: number = 1): number {
    // Box-Muller transform
    const u1 = this.next();
    const u2 = this.next();
    const z0 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    return z0 * stdDev + mean;
  }

  /**
   * Get the seed value.
   */
  get seed(): string {
    return this._seed;
  }

  /**
   * Create a new independent generator with the same seed.
   */
  clone(): SeededRandom {
    return new SeededRandom(this._seed);
  }
}

// ============================================================================
// ID Generator
// ============================================================================

class IdGenerator {
  private counters = new Map<string, number>();

  next(prefix: string): string {
    const current = this.counters.get(prefix) ?? 0;
    this.counters.set(prefix, current + 1);
    return `${prefix}-${current}`;
  }

  reset(): void {
    this.counters.clear();
  }
}

// ============================================================================
// Simulation Engine
// ============================================================================

export interface SimulationOptions {
  /** Callback invoked on each step */
  onStep?: (snapshot: SimulationSnapshot) => void;
  /** Callback invoked when simulation ends */
  onEnd?: (snapshot: SimulationSnapshot) => void;
  /** Callback invoked on events */
  onEvent?: (event: SimulationEvent) => void;
}

export interface SimulationResult {
  /** Final simulation snapshot */
  finalSnapshot: SimulationSnapshot;
  /** Total steps executed */
  totalSteps: number;
  /** All events that occurred */
  events: SimulationEvent[];
  /** Whether simulation completed normally */
  completed: boolean;
}

/**
 * Deterministic elevator simulation engine.
 *
 * Features:
 * - Fixed time step simulation (100ms default)
 * - Pure logic (no UI dependencies)
 * - Seeded randomness for reproducibility
 * - Snapshot-based output
 */
export class SimulationEngine {
  private config: SimulationConfig;
  private rng: SeededRandom;
  private idGenerator: IdGenerator;
  private strategy: SchedulingStrategy | null = null;

  // Simulation state
  private timestamp: number = 0;
  private elevators: ElevatorState[] = [];
  private passengers: Map<string, PassengerState> = new Map();
  private building: BuildingState;
  private stats: RunningStats;
  private events: SimulationEvent[] = [];

  // Passenger spawn state
  private nextSpawnTime: number = 0;

  constructor(config: SimulationConfig) {
    this.config = {
      ...config,
      timeStepMs: config.timeStepMs ?? DEFAULT_TIME_STEP_MS,
    };
    this.rng = new SeededRandom(config.seed);
    this.idGenerator = new IdGenerator();

    // Initialize building state
    this.building = {
      config: config.building,
      pendingRequests: [],
    };

    // Initialize stats
    this.stats = {
      totalPassengers: 0,
      completedPassengers: 0,
      averageWaitTime: 0,
      averageTravelTime: 0,
      totalEnergy: 0,
      maxWaitTime: 0,
      maxTravelTime: 0,
    };

    // Initialize elevators
    this.elevators = config.elevators.map(elevatorConfig =>
      this.createInitialElevatorState(elevatorConfig)
    );

    // Schedule first passenger spawn
    this.scheduleNextSpawn();
  }

  /**
   * Set the scheduling strategy.
   */
  setStrategy(strategy: SchedulingStrategy): void {
    this.strategy = strategy;
  }

  /**
   * Run the simulation until completion.
   */
  run(options: SimulationOptions = {}): SimulationResult {
    const maxSteps = this.config.maxSteps || Infinity;

    while (this.timestamp < maxSteps) {
      this.step();

      if (options.onStep) {
        options.onStep(this.generateSnapshot());
      }

      // Check if simulation should end
      if (this.shouldEnd()) {
        break;
      }
    }

    const finalSnapshot = this.generateSnapshot();
    const result: SimulationResult = {
      finalSnapshot,
      totalSteps: this.timestamp,
      events: [...this.events],
      completed: this.shouldEnd(),
    };

    if (options.onEnd) {
      options.onEnd(finalSnapshot);
    }

    this.emitEvent('simulation-ended', { totalSteps: this.timestamp });

    return result;
  }

  /**
   * Execute a single simulation step.
   */
  step(): void {
    this.timestamp++;

    // Spawn passengers
    this.handlePassengerSpawning();

    // Run strategy to assign requests
    this.handleStrategyAssignment();

    // Update elevator physics
    this.updateElevators();

    // Update passenger states
    this.updatePassengers();

    // Update statistics
    this.updateStats();
  }

  /**
   * Get current simulation snapshot.
   */
  getSnapshot(): SimulationSnapshot {
    return this.generateSnapshot();
  }

  /**
   * Get current timestamp (step number).
   */
  getTimestamp(): number {
    return this.timestamp;
  }

  /**
   * Reset simulation to initial state.
   */
  reset(): void {
    this.timestamp = 0;
    this.rng = new SeededRandom(this.config.seed);
    this.idGenerator.reset();
    this.passengers.clear();
    this.events = [];

    // Reset building
    this.building = {
      config: this.config.building,
      pendingRequests: [],
    };

    // Reset stats
    this.stats = {
      totalPassengers: 0,
      completedPassengers: 0,
      averageWaitTime: 0,
      averageTravelTime: 0,
      totalEnergy: 0,
      maxWaitTime: 0,
      maxTravelTime: 0,
    };

    // Reset elevators
    this.elevators = this.config.elevators.map(elevatorConfig =>
      this.createInitialElevatorState(elevatorConfig)
    );

    this.scheduleNextSpawn();
  }

  // ==========================================================================
  // Private Methods - Initialization
  // ==========================================================================

  private createInitialElevatorState(config: ElevatorConfig): ElevatorState {
    return {
      config,
      status: 'idle',
      position: 1, // Start at ground floor
      direction: 'idle',
      speed: 0,
      targetFloors: [],
      passengerIds: [],
      doorState: 0,
      loadingTimer: 0,
    };
  }

  // ==========================================================================
  // Private Methods - Passenger Spawning
  // ==========================================================================

  private handlePassengerSpawning(): void {
    if (this.timestamp >= this.nextSpawnTime) {
      this.spawnPassenger();
      this.scheduleNextSpawn();
    }
  }

  private scheduleNextSpawn(): void {
    const spawnConfig = this.config.passengerSpawn;
    const baseRate = spawnConfig.baseRate;

    // Calculate time until next spawn using exponential distribution
    const lambda = -Math.log(this.rng.next()) / baseRate;
    this.nextSpawnTime = this.timestamp + Math.max(1, Math.ceil(lambda));
  }

  private spawnPassenger(): void {
    const spawnConfig = this.config.passengerSpawn;
    const floorCount = this.config.building.floorCount;

    // Select source floor based on weights
    const sourceFloor = this.selectWeightedFloor(spawnConfig.floorWeights, floorCount);

    // Select target floor (different from source)
    let targetFloor = sourceFloor;
    while (targetFloor === sourceFloor) {
      targetFloor = this.rng.nextInt(1, floorCount);
    }

    const passengerId = this.idGenerator.next('passenger');
    const passengerConfig: PassengerConfig = {
      id: passengerId,
      sourceFloor,
      targetFloor,
      weightFactor: 0.8 + this.rng.next() * 0.4, // 0.8 - 1.2
      arrivalTime: this.timestamp,
    };

    const passengerState: PassengerState = {
      config: passengerConfig,
      status: 'waiting',
      assignedElevatorId: null,
      boardingStartTime: null,
      boardingCompleteTime: null,
      alightingCompleteTime: null,
    };

    this.passengers.set(passengerId, passengerState);
    this.stats.totalPassengers++;

    // Create floor request
    const direction: VerticalDirection = targetFloor > sourceFloor ? 'up' : 'down';
    const request: FloorRequest = {
      id: this.idGenerator.next('request'),
      floor: sourceFloor,
      direction,
      timestamp: this.timestamp,
      assigned: false,
    };

    this.building.pendingRequests.push(request);

    this.emitEvent('passenger-spawned', {
      passengerId,
      sourceFloor,
      targetFloor,
      requestId: request.id,
    });
  }

  private selectWeightedFloor(weights: Map<number, number>, floorCount: number): number {
    if (weights.size === 0) {
      return this.rng.nextInt(1, floorCount);
    }

    const totalWeight = Array.from(weights.values()).reduce((a, b) => a + b, 0);
    let random = this.rng.next() * totalWeight;

    for (const [floor, weight] of weights) {
      random -= weight;
      if (random <= 0) {
        return floor;
      }
    }

    return floorCount;
  }

  // ==========================================================================
  // Private Methods - Strategy Assignment
  // ==========================================================================

  private handleStrategyAssignment(): void {
    if (!this.strategy) return;

    const unassignedRequests = this.building.pendingRequests.filter(r => !r.assigned);
    if (unassignedRequests.length === 0) return;

    const context = this.buildStrategyContext();
    const assignments = this.strategy.assign(context);

    for (const assignment of assignments) {
      this.applyAssignment(assignment);
    }
  }

  private buildStrategyContext(): StrategyContext {
    return {
      timestamp: this.timestamp,
      building: this.building,
      elevators: this.elevators,
      pendingRequests: this.building.pendingRequests.filter(r => !r.assigned),
      passengers: Array.from(this.passengers.values()),
    };
  }

  private applyAssignment(assignment: Assignment): void {
    const elevator = this.elevators.find(e => e.config.id === assignment.elevatorId);
    const request = this.building.pendingRequests.find(r => r.id === assignment.requestId);

    if (!elevator || !request) return;

    // Mark request as assigned
    request.assigned = true;

    // Add target floor to elevator if not already present
    if (!elevator.targetFloors.includes(request.floor)) {
      elevator.targetFloors.push(request.floor);
      // Sort based on direction
      this.sortTargetFloors(elevator);
    }

    // Find passengers waiting at this floor with matching direction
    const waitingPassengers = Array.from(this.passengers.values()).filter(
      p =>
        p.status === 'waiting' &&
        p.config.sourceFloor === request.floor &&
        !p.assignedElevatorId
    );

    for (const passenger of waitingPassengers) {
      passenger.assignedElevatorId = elevator.config.id;
    }

    this.emitEvent('elevator-assigned', {
      elevatorId: elevator.config.id,
      requestId: request.id,
      priority: assignment.priority,
    });
  }

  private sortTargetFloors(elevator: ElevatorState): void {
    const currentFloor = elevator.position;

    if (elevator.direction === 'up') {
      // Sort ascending for floors above current
      elevator.targetFloors.sort((a, b) => a - b);
    } else if (elevator.direction === 'down') {
      // Sort descending for floors below current
      elevator.targetFloors.sort((a, b) => b - a);
    } else {
      // For idle, sort by distance
      elevator.targetFloors.sort((a, b) =>
        Math.abs(a - currentFloor) - Math.abs(b - currentFloor)
      );
    }
  }

  // ==========================================================================
  // Private Methods - Elevator Updates
  // ==========================================================================

  private updateElevators(): void {
    for (const elevator of this.elevators) {
      switch (elevator.status) {
        case 'idle':
          this.updateIdleElevator(elevator);
          break;
        case 'moving':
          this.updateMovingElevator(elevator);
          break;
        case 'loading':
        case 'unloading':
          this.updateLoadingElevator(elevator);
          break;
      }
    }
  }

  private updateIdleElevator(elevator: ElevatorState): void {
    if (elevator.targetFloors.length > 0) {
      const targetFloor = elevator.targetFloors[0];
      if (targetFloor > elevator.position) {
        elevator.direction = 'up';
      } else if (targetFloor < elevator.position) {
        elevator.direction = 'down';
      } else {
        // Already at target floor
        this.startLoading(elevator);
        return;
      }
      elevator.status = 'moving';
      elevator.speed = 0; // Will accelerate
    } else {
      // 空闲电梯主动寻找最近的等待乘客
      this.assignNearestRequestToIdleElevator(elevator);
    }
  }

  /**
   * 为空闲电梯分配最近的请求
   * 确保只要有等待乘客，就一定有电梯会去响应
   */
  private assignNearestRequestToIdleElevator(elevator: ElevatorState): void {
    // 获取所有未分配且有等待乘客的楼层请求
    const unassignedRequests = this.building.pendingRequests.filter(r => !r.assigned);
    if (unassignedRequests.length === 0) return;

    // 找到距离当前电梯最近的请求
    let nearestRequest: typeof unassignedRequests[0] | null = null;
    let minDistance = Infinity;

    for (const request of unassignedRequests) {
      const distance = Math.abs(request.floor - elevator.position);
      if (distance < minDistance) {
        minDistance = distance;
        nearestRequest = request;
      }
    }

    if (nearestRequest) {
      // 分配此请求给该电梯
      nearestRequest.assigned = true;
      if (!elevator.targetFloors.includes(nearestRequest.floor)) {
        elevator.targetFloors.push(nearestRequest.floor);
        this.sortTargetFloors(elevator);
      }

      // 分配该楼层的所有等待乘客给此电梯
      const waitingPassengers = Array.from(this.passengers.values()).filter(
        p => p.status === 'waiting' &&
             p.config.sourceFloor === nearestRequest!.floor &&
             !p.assignedElevatorId
      );

      for (const passenger of waitingPassengers) {
        passenger.assignedElevatorId = elevator.config.id;
      }
    }
  }

  private updateMovingElevator(elevator: ElevatorState): void {
    const targetFloor = elevator.targetFloors[0];
    if (targetFloor === undefined) {
      elevator.status = 'idle';
      elevator.direction = 'idle';
      elevator.speed = 0;
      return;
    }

    const distanceToTarget = targetFloor - elevator.position;
    const direction = Math.sign(distanceToTarget) as 1 | -1 | 0;

    // Check if we need to stop
    if (Math.abs(distanceToTarget) < 0.01) {
      elevator.position = targetFloor;
      elevator.speed = 0;
      elevator.targetFloors.shift(); // Remove reached floor
      this.startLoading(elevator);
      return;
    }

    // Accelerate
    const maxSpeed = elevator.config.maxSpeed;
    const acceleration = elevator.config.acceleration;

    if (elevator.speed < maxSpeed) {
      elevator.speed = Math.min(maxSpeed, elevator.speed + acceleration);
    }

    // Move
    const moveDistance = direction * elevator.speed;
    elevator.position += moveDistance;

    // Update direction
    if (direction > 0) {
      elevator.direction = 'up';
    } else if (direction < 0) {
      elevator.direction = 'down';
    }

    // Energy consumption (proportional to speed squared)
    this.stats.totalEnergy += elevator.speed * elevator.speed;
  }

  private startLoading(elevator: ElevatorState): void {
    elevator.status = 'loading';
    // 总加载时间 = 开门时间 + 关门时间 + 额外等待时间（让乘客有足够时间上下）
    // 增加额外时间确保所有乘客都能完成上下
    elevator.loadingTimer = elevator.config.doorOpenTime + elevator.config.doorCloseTime + 5;
    elevator.speed = 0;

    this.emitEvent('elevator-arrived', {
      elevatorId: elevator.config.id,
      floor: Math.round(elevator.position),
    });
  }

  private updateLoadingElevator(elevator: ElevatorState): void {
    elevator.loadingTimer--;

    // 计算总加载周期（与 startLoading 中的时间一致）
    const extraWaitTime = 5;
    const totalCycle = elevator.config.doorOpenTime + elevator.config.doorCloseTime + extraWaitTime;
    const openEndTime = totalCycle - elevator.config.doorOpenTime;
    const closeStartTime = elevator.config.doorCloseTime;

    // Update door state based on loading timer
    if (elevator.loadingTimer > openEndTime) {
      // Opening phase
      const openProgress = (totalCycle - elevator.loadingTimer) / elevator.config.doorOpenTime;
      elevator.doorState = Math.min(1, openProgress);
    } else if (elevator.loadingTimer > closeStartTime) {
      // Fully open phase - doors stay open for passenger transfer
      elevator.doorState = 1;
    } else {
      // Closing phase
      const closeProgress = elevator.loadingTimer / elevator.config.doorCloseTime;
      elevator.doorState = Math.max(0, closeProgress);
    }

    if (elevator.loadingTimer <= 0) {
      elevator.doorState = 0;

      // 在关闭前确保所有已上电梯的乘客的目标楼层都在列表中
      for (const passengerId of elevator.passengerIds) {
        const passenger = this.passengers.get(passengerId);
        if (passenger && !elevator.targetFloors.includes(passenger.config.targetFloor)) {
          elevator.targetFloors.push(passenger.config.targetFloor);
        }
      }

      // 确保目标楼层列表不为空且有有效目标
      const uniqueTargets = [...new Set(elevator.targetFloors)];
      elevator.targetFloors = uniqueTargets;

      // Check if there are more target floors
      if (elevator.targetFloors.length > 0) {
        this.sortTargetFloors(elevator);
        // 设置方向
        const nextFloor = elevator.targetFloors[0];
        if (nextFloor > elevator.position) {
          elevator.direction = 'up';
        } else if (nextFloor < elevator.position) {
          elevator.direction = 'down';
        }
        elevator.status = 'moving';
      } else {
        elevator.status = 'idle';
        elevator.direction = 'idle';
      }
    }
  }

  // ==========================================================================
  // Private Methods - Passenger Updates
  // ==========================================================================

  private updatePassengers(): void {
    for (const [passengerId, passenger] of this.passengers) {
      switch (passenger.status) {
        case 'waiting':
          this.updateWaitingPassenger(passenger);
          break;
        case 'boarding':
          this.updateBoardingPassenger(passenger);
          break;
        case 'in-elevator':
          this.updateInElevatorPassenger(passenger);
          break;
        case 'alighting':
          this.updateAlightingPassenger(passenger);
          break;
      }
    }
  }

  private updateWaitingPassenger(passenger: PassengerState): void {
    if (!passenger.assignedElevatorId) return;

    const elevator = this.elevators.find(
      e => e.config.id === passenger.assignedElevatorId
    );
    if (!elevator) return;

    // Check if elevator has arrived at passenger's floor with doors open
    const floorMatch = Math.abs(elevator.position - passenger.config.sourceFloor) < 0.01;
    const doorsOpen = elevator.doorState > 0.5;
    const hasCapacity = elevator.passengerIds.length < elevator.config.capacity;

    if (floorMatch && doorsOpen && hasCapacity) {
      passenger.status = 'boarding';
      passenger.boardingStartTime = this.timestamp;

      this.emitEvent('passenger-boarded', {
        passengerId: passenger.config.id,
        elevatorId: elevator.config.id,
      });
    }
  }

  private updateBoardingPassenger(passenger: PassengerState): void {
    const elevator = this.elevators.find(
      e => e.config.id === passenger.assignedElevatorId
    );
    if (!elevator) return;

    // Boarding completes when doors are mostly open (>= 0.7)
    if (elevator.doorState >= 0.7) {
      passenger.status = 'in-elevator';
      passenger.boardingCompleteTime = this.timestamp;
      elevator.passengerIds.push(passenger.config.id);

      // Add destination floor to elevator targets immediately
      if (!elevator.targetFloors.includes(passenger.config.targetFloor)) {
        elevator.targetFloors.push(passenger.config.targetFloor);
        this.sortTargetFloors(elevator);
      }
    }
  }

  private updateInElevatorPassenger(passenger: PassengerState): void {
    const elevator = this.elevators.find(
      e => e.config.id === passenger.assignedElevatorId
    );
    if (!elevator) return;

    // Check if elevator has arrived at destination floor with doors open
    const floorMatch = Math.abs(elevator.position - passenger.config.targetFloor) < 0.01;
    const doorsOpen = elevator.doorState > 0.5;

    if (floorMatch && doorsOpen) {
      passenger.status = 'alighting';

      this.emitEvent('passenger-alighted', {
        passengerId: passenger.config.id,
        elevatorId: elevator.config.id,
        floor: passenger.config.targetFloor,
      });
    }
  }

  private updateAlightingPassenger(passenger: PassengerState): void {
    const elevator = this.elevators.find(
      e => e.config.id === passenger.assignedElevatorId
    );
    if (!elevator) return;

    // 修复：下客完成的条件是门完全打开（doorState >= 0.9）或门开始关闭（doorState < 0.5）
    if (elevator.doorState >= 0.9 || elevator.doorState < 0.5) {
      passenger.status = 'completed';
      passenger.alightingCompleteTime = this.timestamp;

      // Remove from elevator
      elevator.passengerIds = elevator.passengerIds.filter(
        id => id !== passenger.config.id
      );

      this.stats.completedPassengers++;

      this.emitEvent('request-completed', {
        passengerId: passenger.config.id,
        waitTime: (passenger.boardingStartTime ?? 0) - passenger.config.arrivalTime,
        travelTime: (passenger.alightingCompleteTime ?? 0) - (passenger.boardingCompleteTime ?? 0),
      });
    }
  }

  // ==========================================================================
  // Private Methods - Statistics
  // ==========================================================================

  private updateStats(): void {
    let totalWaitTime = 0;
    let totalTravelTime = 0;
    let waitingCount = 0;
    let travelingCount = 0;

    for (const passenger of this.passengers.values()) {
      if (passenger.status === 'waiting' || passenger.status === 'boarding') {
        const waitTime = this.timestamp - passenger.config.arrivalTime;
        totalWaitTime += waitTime;
        waitingCount++;
        this.stats.maxWaitTime = Math.max(this.stats.maxWaitTime, waitTime);
      }

      if (passenger.status === 'in-elevator') {
        const travelTime = this.timestamp - (passenger.boardingCompleteTime ?? this.timestamp);
        totalTravelTime += travelTime;
        travelingCount++;
      }

      if (passenger.status === 'completed' && passenger.alightingCompleteTime && passenger.boardingCompleteTime) {
        const travelTime = passenger.alightingCompleteTime - passenger.boardingCompleteTime;
        totalTravelTime += travelTime;
        travelingCount++;
        this.stats.maxTravelTime = Math.max(this.stats.maxTravelTime, travelTime);
      }
    }

    // 处理 0 乘客情况：如果没有等待乘客，平均等待时间为 0
    if (waitingCount > 0) {
      this.stats.averageWaitTime = totalWaitTime / waitingCount;
    } else {
      this.stats.averageWaitTime = 0;
    }

    // 处理 0 乘客行程情况
    if (travelingCount > 0) {
      this.stats.averageTravelTime = totalTravelTime / travelingCount;
    } else {
      this.stats.averageTravelTime = 0;
    }

    // 边界检查：确保统计数据不为负数
    this.stats.averageWaitTime = Math.max(0, this.stats.averageWaitTime);
    this.stats.averageTravelTime = Math.max(0, this.stats.averageTravelTime);
    this.stats.maxWaitTime = Math.max(0, this.stats.maxWaitTime);
    this.stats.maxTravelTime = Math.max(0, this.stats.maxTravelTime);
    this.stats.totalEnergy = Math.max(0, this.stats.totalEnergy);
  }

  // ==========================================================================
  // Private Methods - Snapshot Generation
  // ==========================================================================

  private generateSnapshot(): SimulationSnapshot {
    return {
      timestamp: this.timestamp,
      seed: this.config.seed,
      building: {
        config: this.building.config,
        pendingRequests: [...this.building.pendingRequests],
      },
      elevators: this.elevators.map(e => this.generateElevatorSnapshot(e)),
      passengers: Array.from(this.passengers.values()).map(p =>
        this.generatePassengerSnapshot(p)
      ),
      stats: { ...this.stats },
    };
  }

  private generateElevatorSnapshot(elevator: ElevatorState): ElevatorSnapshot {
    return {
      id: elevator.config.id,
      status: elevator.status,
      position: elevator.position,
      direction: elevator.direction,
      speed: elevator.speed,
      targetFloors: [...elevator.targetFloors],
      passengerCount: elevator.passengerIds.length,
      doorState: elevator.doorState,
    };
  }

  private generatePassengerSnapshot(passenger: PassengerState): PassengerSnapshot {
    let position = passenger.config.sourceFloor;

    if (passenger.status === 'in-elevator' || passenger.status === 'alighting') {
      const elevator = this.elevators.find(
        e => e.config.id === passenger.assignedElevatorId
      );
      if (elevator) {
        position = elevator.position;
      }
    }

    const waitTime =
      passenger.status === 'completed'
        ? (passenger.boardingStartTime ?? this.timestamp) - passenger.config.arrivalTime
        : this.timestamp - passenger.config.arrivalTime;

    const travelTime =
      passenger.status === 'completed' && passenger.alightingCompleteTime && passenger.boardingCompleteTime
        ? passenger.alightingCompleteTime - passenger.boardingCompleteTime
        : passenger.status === 'in-elevator' && passenger.boardingCompleteTime
        ? this.timestamp - passenger.boardingCompleteTime
        : 0;

    return {
      id: passenger.config.id,
      status: passenger.status,
      position,
      targetFloor: passenger.config.targetFloor,
      assignedElevatorId: passenger.assignedElevatorId,
      waitTime,
      travelTime,
    };
  }

  // ==========================================================================
  // Private Methods - Event Handling
  // ==========================================================================

  private emitEvent(type: SimulationEvent['type'], data: Record<string, unknown>): void {
    const event: SimulationEvent = {
      type,
      timestamp: this.timestamp,
      data,
    };
    this.events.push(event);
  }

  // ==========================================================================
  // Private Methods - Simulation Control
  // ==========================================================================

  private shouldEnd(): boolean {
    // End if max steps reached
    if (this.config.maxSteps > 0 && this.timestamp >= this.config.maxSteps) {
      return true;
    }

    // End if all passengers have completed (and at least some were spawned)
    if (this.stats.totalPassengers > 0 && this.stats.completedPassengers === this.stats.totalPassengers) {
      // Also check that there are no pending requests
      const hasPendingRequests = this.building.pendingRequests.some(r => !r.assigned);
      if (!hasPendingRequests) {
        const hasWaitingPassengers = Array.from(this.passengers.values()).some(
          p => p.status === 'waiting' || p.status === 'boarding'
        );
        if (!hasWaitingPassengers) {
          return true;
        }
      }
    }

    return false;
  }
}

// ============================================================================
// ============================================================================
// Enhanced Simulation with BuildingModel and PassengerFlow
// ============================================================================

export interface EnhancedSimulationConfig {
  /** Random seed for reproducibility */
  seed: string;
  /** Maximum simulation steps */
  maxSteps: number;
  /** Building model (uses default 20-floor office if not provided) */
  building?: BuildingModel;
  /** Number of elevators */
  elevatorCount?: number;
  /** Elevator configurations (overrides elevatorCount if provided) */
  elevatorConfigs?: import('./elevator-physics.js').ElevatorPhysicsConfig[];
  /** Simulation start time in minutes from midnight */
  startTimeMinutes?: number;
  /** Simulation end time in minutes from midnight (simulation stops when this time is reached) */
  endTimeMinutes?: number;
  /** Time step in milliseconds */
  timeStepMs?: number;
}

export interface EnhancedSimulationResult {
  /** Final simulation state */
  finalState: {
    timestamp: number;
    building: BuildingModel;
    elevatorStates: import('./elevator-physics.js').ElevatorPhysicsState[];
    stats: RunningStats;
  };
  /** Total steps executed */
  totalSteps: number;
  /** All events that occurred */
  events: SimulationEvent[];
  /** Flow statistics */
  flowStatistics: import('./passenger-flow.js').FlowStatistics;
  /** Whether simulation completed normally */
  completed: boolean;
}

/**
 * Enhanced Simulation Engine using new BuildingModel, PassengerFlow, and ElevatorPhysics
 */
export class EnhancedSimulation {
  private config: EnhancedSimulationConfig;
  private building: BuildingModel;
  private passengerFlow: PassengerFlow;
  private elevators: ElevatorPhysics[];
  private rng: SeededRandom;
  private idGenerator: IdGenerator;

  // State
  private timestamp: number = 0;
  private passengers: Map<string, PassengerState> = new Map();
  private pendingRequests: FloorRequest[] = [];
  private stats: RunningStats;
  private events: SimulationEvent[] = [];
  private strategy: SchedulingStrategy | null = null;

  constructor(config: EnhancedSimulationConfig) {
    this.config = {
      ...config,
      timeStepMs: config.timeStepMs ?? DEFAULT_TIME_STEP_MS,
      elevatorCount: config.elevatorCount ?? 4,
      startTimeMinutes: config.startTimeMinutes ?? 390, // 6:30 AM
      endTimeMinutes: config.endTimeMinutes ?? 600,     // 10:00 AM
    };

    this.rng = new SeededRandom(config.seed);
    this.idGenerator = new IdGenerator();

    // Initialize building
    this.building = config.building ?? createOfficeBuilding();

    // Initialize passenger flow
    this.passengerFlow = new PassengerFlow({
      baseSpawnRate: this.building.getConfig().baseSpawnRate,
      seed: config.seed,
      timeStepMs: this.config.timeStepMs!,
      startTimeMinutes: this.config.startTimeMinutes!,
      building: this.building,
    });

    // Initialize elevators
    const timeStepSeconds = (this.config.timeStepMs ?? DEFAULT_TIME_STEP_MS) / 1000;
    const floorCount = this.building.getFloorCount();
    if (config.elevatorConfigs) {
      this.elevators = config.elevatorConfigs.map((cfg) =>
        new ElevatorPhysics({
          ...cfg,
          minFloor: cfg.minFloor ?? 1,
          maxFloor: cfg.maxFloor ?? floorCount
        }, timeStepSeconds)
      );
    } else {
      this.elevators = Array.from({ length: this.config.elevatorCount! }, (_, i) =>
        createPassengerElevator(`elevator-${i}`, timeStepSeconds, floorCount)
      );
    }

    // Initialize stats
    this.stats = {
      totalPassengers: 0,
      completedPassengers: 0,
      averageWaitTime: 0,
      averageTravelTime: 0,
      totalEnergy: 0,
      maxWaitTime: 0,
      maxTravelTime: 0,
    };
  }

  /**
   * Set the scheduling strategy
   */
  setStrategy(strategy: SchedulingStrategy): void {
    this.strategy = strategy;
  }

  /**
   * Run the simulation until completion
   */
  run(options: SimulationOptions = {}): EnhancedSimulationResult {
    const maxSteps = this.config.maxSteps;

    while (this.timestamp < maxSteps) {
      this.step();

      if (options.onStep) {
        options.onStep(this.generateSnapshot());
      }

      if (this.shouldEnd()) {
        break;
      }
    }

    const result: EnhancedSimulationResult = {
      finalState: {
        timestamp: this.timestamp,
        building: this.building,
        elevatorStates: this.elevators.map((e) => e.getState()),
        stats: { ...this.stats },
      },
      totalSteps: this.timestamp,
      events: [...this.events],
      flowStatistics: this.passengerFlow.getStatistics(),
      completed: this.shouldEnd(),
    };

    if (options.onEnd) {
      options.onEnd(this.generateSnapshot());
    }

    this.emitEvent('simulation-ended', { totalSteps: this.timestamp });

    return result;
  }

  /**
   * Execute a single simulation step
   */
  step(): void {
    this.timestamp++;

    // Spawn passengers using PassengerFlow
    this.handlePassengerSpawning();

    // Run strategy to assign requests
    this.handleStrategyAssignment();

    // Update elevator physics
    this.updateElevators();

    // Update passenger states
    this.updatePassengers();

    // Update statistics
    this.updateStats();
  }

  /**
   * Handle passenger spawning using PassengerFlow
   */
  private handlePassengerSpawning(): void {
    const spawnedPassengers = this.passengerFlow.update(this.timestamp);

    for (const spawned of spawnedPassengers) {
      // Create passenger state
      const passengerConfig: PassengerConfig = {
        id: spawned.id,
        sourceFloor: spawned.sourceFloor,
        targetFloor: spawned.targetFloor,
        weightFactor: spawned.weightFactor,
        arrivalTime: this.timestamp,
      };

      const passengerState: PassengerState = {
        config: passengerConfig,
        status: 'waiting',
        assignedElevatorId: null,
        boardingStartTime: null,
        boardingCompleteTime: null,
        alightingCompleteTime: null,
      };

      this.passengers.set(spawned.id, passengerState);
      this.stats.totalPassengers++;

      // Create floor request
      const request: FloorRequest = {
        id: this.idGenerator.next('request'),
        floor: spawned.sourceFloor,
        direction: spawned.direction,
        timestamp: this.timestamp,
        assigned: false,
      };

      this.pendingRequests.push(request);

      this.emitEvent('passenger-spawned', {
        passengerId: spawned.id,
        sourceFloor: spawned.sourceFloor,
        targetFloor: spawned.targetFloor,
        requestId: request.id,
        timeOfDay: this.passengerFlow.getTimeOfDay(),
      });
    }
  }

  /**
   * Handle strategy assignment
   */
  private handleStrategyAssignment(): void {
    if (!this.strategy) {
      console.warn('[Simulation] No strategy set, skipping assignment');
      return;
    }

    const unassignedRequests = this.pendingRequests.filter((r) => !r.assigned);
    if (unassignedRequests.length === 0) return;

    try {
      // Build strategy context
      const context = this.buildStrategyContext();
      const assignments = this.strategy.assign(context);

      for (const assignment of assignments) {
        this.applyAssignment(assignment);
      }
    } catch (error) {
      console.error('[Simulation] STRATEGY ASSIGNMENT ERROR:', error);
    }
  }

  /**
   * Build strategy context from current state
   */
  private buildStrategyContext(): StrategyContext {
    // Convert ElevatorPhysics states to ElevatorState format
    const elevatorStates: ElevatorState[] = this.elevators.map((elevator, index) => {
      const state = elevator.getState();
      return {
        config: {
          id: this.config.elevatorConfigs?.[index]?.id ?? `elevator-${index}`,
          capacity: elevator.getConfig().capacity,
          maxSpeed: elevator.getConfig().maxSpeed,
          acceleration: elevator.getConfig().acceleration,
          doorOpenTime: elevator.getConfig().doorOpenTime / ((this.config.timeStepMs ?? 100) / 1000),
          doorCloseTime: elevator.getConfig().doorCloseTime / ((this.config.timeStepMs ?? 100) / 1000),
          passengerExchangeTime: 2,
        },
        status: this.mapPhysicsStatus(state.status),
        position: state.position,
        direction: state.direction,
        speed: state.speed,
        targetFloors: [...state.targetFloors],
        passengerIds: [...state.passengerIds],
        doorState: state.doorState,
        loadingTimer: state.loadingTimer,
      };
    });

    const buildingState: BuildingState = {
      config: {
        floorCount: this.building.getFloorCount(),
        floorHeight: this.building.getConfig().floorHeight,
        floorTravelTime: 10,
      },
      pendingRequests: [...this.pendingRequests],
    };

    return {
      timestamp: this.timestamp,
      building: buildingState,
      elevators: elevatorStates,
      pendingRequests: this.pendingRequests.filter((r) => !r.assigned),
      passengers: Array.from(this.passengers.values()),
    };
  }

  /**
   * Map physics status to ElevatorStatus
   */
  private mapPhysicsStatus(status: import('./elevator-physics.js').ElevatorPhysicsStatus): ElevatorStatus {
    switch (status) {
      case 'idle':
        return 'idle';
      case 'moving':
      case 'decelerating':
        return 'moving';
      case 'loading':
      case 'unloading':
      case 'door-opening':
      case 'door-closing':
        return 'loading';
      default:
        return 'idle';
    }
  }

  /**
   * Apply strategy assignment
   */
  private applyAssignment(assignment: Assignment): void {
    const elevatorIndex = this.elevators.findIndex(
      (e) => e.getConfig().id === assignment.elevatorId
    );
    const request = this.pendingRequests.find((r) => r.id === assignment.requestId);

    if (elevatorIndex < 0) {
      console.error(`[Simulation] APPLY ASSIGNMENT FAILED: elevator not found, id=${assignment.elevatorId}`);
      return;
    }
    if (!request) {
      console.error(`[Simulation] APPLY ASSIGNMENT FAILED: request not found, id=${assignment.requestId}`);
      return;
    }

    const elevator = this.elevators[elevatorIndex];
    const elevatorState = elevator.getState();

    // Mark request as assigned
    request.assigned = true;

    // Add target floor to elevator
    const addResult = elevator.addTargetFloor(request.floor, 1, this.building.getFloorCount());
    if (!addResult.success) {
      console.error(`[Simulation] APPLY ASSIGNMENT FAILED: elevator=${elevator.getConfig().id}, floor=${request.floor}, reason=${addResult.reason}`);
    } else {
      console.log(`[Simulation] APPLY ASSIGNMENT SUCCESS: elevator=${elevator.getConfig().id}, floor=${request.floor}, elevatorStatus=${elevatorState.status}, targetFloors=[${elevator.getState().targetFloors.join(',')}]`);
    }

    // Assign passengers waiting at this floor
    const waitingPassengers = Array.from(this.passengers.values()).filter(
      (p) =>
        p.status === 'waiting' &&
        p.config.sourceFloor === request.floor &&
        !p.assignedElevatorId
    );

    for (const passenger of waitingPassengers) {
      passenger.assignedElevatorId = elevator.getConfig().id;
    }

    this.emitEvent('elevator-assigned', {
      elevatorId: elevator.getConfig().id,
      requestId: request.id,
      priority: assignment.priority,
    });
  }

  /**
   * Update all elevators using ElevatorPhysics
   */
  private updateElevators(): void {
    for (const elevator of this.elevators) {
      const prevStatus = elevator.getState().status;

      elevator.update();

      const newState = elevator.getState();

      // Emit arrival event
      if (prevStatus !== 'door-opening' && newState.status === 'door-opening') {
        this.emitEvent('elevator-arrived', {
          elevatorId: elevator.getConfig().id,
          floor: Math.round(newState.position),
        });
      }

      // Update energy stats
      const energyMetrics = elevator.getEnergyMetrics();
      this.stats.totalEnergy = this.elevators.reduce(
        (sum, e) => sum + e.getEnergyMetrics().totalEnergy,
        0
      );
    }
  }

  /**
   * Update passenger states
   */
  private updatePassengers(): void {
    for (const [passengerId, passenger] of this.passengers) {
      switch (passenger.status) {
        case 'waiting':
          this.updateWaitingPassenger(passenger);
          break;
        case 'boarding':
          this.updateBoardingPassenger(passenger);
          break;
        case 'in-elevator':
          this.updateInElevatorPassenger(passenger);
          break;
        case 'alighting':
          this.updateAlightingPassenger(passenger);
          break;
      }
    }
  }

  private updateWaitingPassenger(passenger: PassengerState): void {
    if (!passenger.assignedElevatorId) return;

    const elevator = this.elevators.find(
      (e) => e.getConfig().id === passenger.assignedElevatorId
    );
    if (!elevator) return;

    const state = elevator.getState();
    const floorMatch = Math.abs(state.position - passenger.config.sourceFloor) < 0.1; // 放宽楼层匹配阈值
    const doorsOpen = state.doorState >= 0.5; // 门打开到一半以上就允许上客
    const hasCapacity = elevator.hasCapacity();

    // Log stuck waiting passenger
    const waitTime = this.timestamp - passenger.config.arrivalTime;
    if (waitTime > 1000 && waitTime % 500 === 0) {
      console.warn(`[Simulation] PASSENGER WAITING LONG: id=${passenger.config.id}, floor=${passenger.config.sourceFloor}, assigned=${passenger.assignedElevatorId}, waitTime=${waitTime}, elevatorPos=${state.position.toFixed(1)}, floorMatch=${floorMatch}, doorsOpen=${doorsOpen}, hasCapacity=${hasCapacity}, elevatorStatus=${state.status}, targets=[${state.targetFloors.join(',')}]`);
    }

    if (floorMatch && doorsOpen && hasCapacity) {
      passenger.status = 'boarding';
      passenger.boardingStartTime = this.timestamp;

      this.emitEvent('passenger-boarded', {
        passengerId: passenger.config.id,
        elevatorId: elevator.getConfig().id,
      });
    }
  }

  private updateBoardingPassenger(passenger: PassengerState): void {
    const elevator = this.elevators.find(
      (e) => e.getConfig().id === passenger.assignedElevatorId
    );
    if (!elevator) return;

    const state = elevator.getState();

    // Log stuck boarding passenger
    const boardingTime = this.timestamp - (passenger.boardingStartTime ?? this.timestamp);
    if (boardingTime > 100 && boardingTime % 50 === 0) {
      console.warn(`[Simulation] PASSENGER BOARDING STUCK: id=${passenger.config.id}, boardingTime=${boardingTime}, doorState=${state.doorState.toFixed(2)}, elevatorStatus=${state.status}`);
    }

    // Boarding completes when doors are sufficiently open (not necessarily fully)
    if (state.doorState >= 0.8) {
      passenger.status = 'in-elevator';
      passenger.boardingCompleteTime = this.timestamp;
      elevator.addPassengers([passenger.config.id]);

      // Add destination floor to elevator targets
      const result = elevator.addTargetFloor(passenger.config.targetFloor);
      if (!result.success) {
        console.error(`[Simulation] FAILED TO ADD TARGET: passenger=${passenger.config.id}, targetFloor=${passenger.config.targetFloor}, reason=${result.reason}`);
      }
    }
  }

  private updateInElevatorPassenger(passenger: PassengerState): void {
    const elevator = this.elevators.find(
      (e) => e.getConfig().id === passenger.assignedElevatorId
    );
    if (!elevator) return;

    const state = elevator.getState();
    const floorMatch = Math.abs(state.position - passenger.config.targetFloor) < 0.01;
    const doorsOpen = state.doorState > 0.5;

    if (floorMatch && doorsOpen) {
      passenger.status = 'alighting';

      this.emitEvent('passenger-alighted', {
        passengerId: passenger.config.id,
        elevatorId: elevator.getConfig().id,
        floor: passenger.config.targetFloor,
      });
    }
  }

  private updateAlightingPassenger(passenger: PassengerState): void {
    const elevator = this.elevators.find(
      (e) => e.getConfig().id === passenger.assignedElevatorId
    );
    if (!elevator) return;

    const state = elevator.getState();

    // 下客完成的条件是门完全打开（doorState >= 0.9）或门开始关闭（doorState < 0.5）
    if (state.doorState >= 0.9 || state.doorState < 0.5) {
      passenger.status = 'completed';
      passenger.alightingCompleteTime = this.timestamp;
      elevator.removePassengers([passenger.config.id]);
      this.stats.completedPassengers++;
      this.emitEvent('request-completed', {
        passengerId: passenger.config.id,
        waitTime: (passenger.boardingStartTime ?? 0) - passenger.config.arrivalTime,
        travelTime: (passenger.alightingCompleteTime ?? 0) - (passenger.boardingCompleteTime ?? 0),
      });
    }
  }

  /**
   * Update statistics
   * 处理边界情况：0乘客、满载等
   */
  private updateStats(): void {
    let totalWaitTime = 0;
    let totalTravelTime = 0;
    let waitingCount = 0;
    let travelingCount = 0;

    for (const passenger of this.passengers.values()) {
      if (passenger.status === 'waiting' || passenger.status === 'boarding') {
        const waitTime = this.timestamp - passenger.config.arrivalTime;
        totalWaitTime += waitTime;
        waitingCount++;
        this.stats.maxWaitTime = Math.max(this.stats.maxWaitTime, waitTime);
      }

      if (passenger.status === 'in-elevator') {
        const travelTime = this.timestamp - (passenger.boardingCompleteTime ?? this.timestamp);
        totalTravelTime += travelTime;
        travelingCount++;
      }

      if (passenger.status === 'completed' && passenger.alightingCompleteTime && passenger.boardingCompleteTime) {
        const travelTime = passenger.alightingCompleteTime - passenger.boardingCompleteTime;
        totalTravelTime += travelTime;
        travelingCount++;
        this.stats.maxTravelTime = Math.max(this.stats.maxTravelTime, travelTime);
      }
    }

    // 处理 0 乘客情况：如果没有等待乘客，平均等待时间为 0
    if (waitingCount > 0) {
      this.stats.averageWaitTime = totalWaitTime / waitingCount;
    } else {
      this.stats.averageWaitTime = 0;
    }

    // 处理 0 乘客行程情况
    if (travelingCount > 0) {
      this.stats.averageTravelTime = totalTravelTime / travelingCount;
    } else {
      this.stats.averageTravelTime = 0;
    }

    // 边界检查：确保统计数据不为负数
    this.stats.averageWaitTime = Math.max(0, this.stats.averageWaitTime);
    this.stats.averageTravelTime = Math.max(0, this.stats.averageTravelTime);
    this.stats.maxWaitTime = Math.max(0, this.stats.maxWaitTime);
    this.stats.maxTravelTime = Math.max(0, this.stats.maxTravelTime);
    this.stats.totalEnergy = Math.max(0, this.stats.totalEnergy);
  }

  /**
   * Generate simulation snapshot
   */
  private generateSnapshot(): SimulationSnapshot {
    const elevatorSnapshots: ElevatorSnapshot[] = this.elevators.map((elevator) => {
      const state = elevator.getState();
      return {
        id: elevator.getConfig().id,
        status: this.mapPhysicsStatus(state.status),
        position: state.position,
        direction: state.direction,
        speed: state.speed,
        targetFloors: [...state.targetFloors],
        passengerCount: state.passengerIds.length,
        doorState: state.doorState,
      };
    });

    const passengerSnapshots: PassengerSnapshot[] = Array.from(
      this.passengers.values()
    ).map((p) => this.generatePassengerSnapshot(p));

    const buildingState: BuildingState = {
      config: {
        floorCount: this.building.getFloorCount(),
        floorHeight: this.building.getConfig().floorHeight,
        floorTravelTime: 10,
      },
      pendingRequests: [...this.pendingRequests],
    };

    return {
      timestamp: this.timestamp,
      seed: this.config.seed,
      building: buildingState,
      elevators: elevatorSnapshots,
      passengers: passengerSnapshots,
      stats: { ...this.stats },
    };
  }

  private generatePassengerSnapshot(passenger: PassengerState): PassengerSnapshot {
    let position = passenger.config.sourceFloor;

    if (passenger.status === 'in-elevator' || passenger.status === 'alighting') {
      const elevator = this.elevators.find(
        (e) => e.getConfig().id === passenger.assignedElevatorId
      );
      if (elevator) {
        position = elevator.getState().position;
      }
    }

    const waitTime =
      passenger.status === 'completed'
        ? (passenger.boardingStartTime ?? this.timestamp) - passenger.config.arrivalTime
        : this.timestamp - passenger.config.arrivalTime;

    const travelTime =
      passenger.status === 'completed' && passenger.alightingCompleteTime && passenger.boardingCompleteTime
        ? passenger.alightingCompleteTime - passenger.boardingCompleteTime
        : passenger.status === 'in-elevator' && passenger.boardingCompleteTime
        ? this.timestamp - passenger.boardingCompleteTime
        : 0;

    return {
      id: passenger.config.id,
      status: passenger.status,
      position,
      targetFloor: passenger.config.targetFloor,
      assignedElevatorId: passenger.assignedElevatorId,
      waitTime,
      travelTime,
    };
  }

  /**
   * Emit simulation event
   */
  private emitEvent(type: SimulationEvent['type'], data: Record<string, unknown>): void {
    const event: SimulationEvent = {
      type,
      timestamp: this.timestamp,
      data,
    };
    this.events.push(event);
  }

  /**
   * Check if simulation should end
   */
  private shouldEnd(): boolean {
    // Check max steps
    if (this.config.maxSteps > 0 && this.timestamp >= this.config.maxSteps) {
      return true;
    }

    // Check end time (if configured) - this takes priority over passenger completion
    if (this.config.endTimeMinutes !== undefined && this.config.endTimeMinutes > 0) {
      const currentTimeMinutes = this.passengerFlow.getCurrentTimeMinutes();
      if (currentTimeMinutes >= this.config.endTimeMinutes) {
        return true;
      }
      // If end time is configured, don't end early just because all passengers completed
      // (new passengers may still spawn before end time)
      return false;
    }

    // Only check passenger completion if no end time is configured
    // Check if all passengers have completed
    if (this.stats.totalPassengers > 0 && this.stats.completedPassengers === this.stats.totalPassengers) {
      const hasPendingRequests = this.pendingRequests.some((r) => !r.assigned);
      if (!hasPendingRequests) {
        const hasWaitingPassengers = Array.from(this.passengers.values()).some(
          (p) => p.status === 'waiting' || p.status === 'boarding'
        );
        if (!hasWaitingPassengers) {
          return true;
        }
      }
    }

    return false;
  }

  /**
   * Get current snapshot
   */
  getSnapshot(): SimulationSnapshot {
    return this.generateSnapshot();
  }

  /**
   * Get current timestamp
   */
  getTimestamp(): number {
    return this.timestamp;
  }

  /**
   * Get building model
   */
  getBuilding(): BuildingModel {
    return this.building;
  }

  /**
   * Get passenger flow statistics
   */
  getFlowStatistics(): import('./passenger-flow.js').FlowStatistics {
    return this.passengerFlow.getStatistics();
  }

  /**
   * Get elevator states
   */
  getElevatorStates(): import('./elevator-physics.js').ElevatorPhysicsState[] {
    return this.elevators.map((e) => e.getState());
  }

  /**
   * Reset simulation
   */
  reset(): void {
    this.timestamp = 0;
    this.rng = new SeededRandom(this.config.seed);
    this.idGenerator.reset();
    this.passengers.clear();
    this.pendingRequests = [];
    this.events = [];

    this.stats = {
      totalPassengers: 0,
      completedPassengers: 0,
      averageWaitTime: 0,
      averageTravelTime: 0,
      totalEnergy: 0,
      maxWaitTime: 0,
      maxTravelTime: 0,
    };

    // Reset elevators
    const timeStepSeconds = (this.config.timeStepMs ?? DEFAULT_TIME_STEP_MS) / 1000;
    this.elevators.forEach((elevator) => elevator.reset(0));

    // Reset passenger flow
    this.passengerFlow.reset();
  }
}

// Factory Functions
// ============================================================================

export interface CreateSimulationOptions {
  seed?: string;
  floors?: number;
  elevatorCount?: number;
  maxSteps?: number;
}

/**
 * Create a simulation with default configuration.
 */
export function createSimulation(options: CreateSimulationOptions = {}): SimulationEngine {
  const seed = options.seed ?? `sim-${Date.now()}`;
  const floorCount = options.floors ?? 10;
  const elevatorCount = options.elevatorCount ?? 2;
  const maxSteps = options.maxSteps ?? 1000;

  const buildingConfig: BuildingConfig = {
    floorCount,
    floorHeight: 3,
    floorTravelTime: 10,
  };

  const elevatorConfigs: ElevatorConfig[] = Array.from({ length: elevatorCount }, (_, i) => ({
    id: `elevator-${i}`,
    capacity: 10,
    maxSpeed: 0.5,
    acceleration: 0.1,
    doorOpenTime: 5,
    doorCloseTime: 5,
    passengerExchangeTime: 2,
  }));

  // Create uniform floor weights
  const floorWeights = new Map<number, number>();
  for (let i = 1; i <= floorCount; i++) {
    floorWeights.set(i, 1);
  }

  const config: SimulationConfig = {
    seed,
    timeStepMs: DEFAULT_TIME_STEP_MS,
    maxSteps,
    building: buildingConfig,
    elevators: elevatorConfigs,
    passengerSpawn: {
      baseRate: 0.1,
      peakMultiplier: 1,
      floorWeights,
      timePattern: 'uniform',
    },
  };

  return new SimulationEngine(config);
}

/**
 * Create an enhanced simulation with BuildingModel and PassengerFlow
 */
export function createEnhancedSimulation(
  options: Partial<EnhancedSimulationConfig> = {}
): EnhancedSimulation {
  // 确保 maxSteps 有效（大于 0）
  const safeMaxSteps = options.maxSteps && options.maxSteps > 0 ? options.maxSteps : 5000;

  const config: EnhancedSimulationConfig = {
    seed: options.seed ?? `enhanced-${Date.now()}`,
    maxSteps: safeMaxSteps,
    building: options.building ?? createOfficeBuilding(),
    elevatorCount: options.elevatorCount ?? 4,
    startTimeMinutes: options.startTimeMinutes ?? 480, // 8:00 AM
    timeStepMs: options.timeStepMs ?? DEFAULT_TIME_STEP_MS,
    endTimeMinutes: options.endTimeMinutes,
    elevatorConfigs: options.elevatorConfigs,
  };

  return new EnhancedSimulation(config);
}

/**
 * Create a morning rush simulation
 */
export function createMorningRushSimulation(
  seed?: string,
  maxSteps?: number
): EnhancedSimulation {
  return createEnhancedSimulation({
    seed: seed ?? `morning-${Date.now()}`,
    maxSteps: maxSteps ?? 5000,
    startTimeMinutes: 480, // 8:00 AM
    elevatorCount: 4,
  });
}

/**
 * Create an evening rush simulation
 */
export function createEveningRushSimulation(
  seed?: string,
  maxSteps?: number
): EnhancedSimulation {
  return createEnhancedSimulation({
    seed: seed ?? `evening-${Date.now()}`,
    maxSteps: maxSteps ?? 5000,
    startTimeMinutes: 1050, // 17:30
    elevatorCount: 4,
  });
}

/**
 * Create a lunch rush simulation
 */
export function createLunchRushSimulation(
  seed?: string,
  maxSteps?: number
): EnhancedSimulation {
  return createEnhancedSimulation({
    seed: seed ?? `lunch-${Date.now()}`,
    maxSteps: maxSteps ?? 3000,
    startTimeMinutes: 720, // 12:00
    elevatorCount: 4,
  });
}
