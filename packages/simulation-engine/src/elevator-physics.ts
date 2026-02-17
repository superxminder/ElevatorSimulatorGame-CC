/**
 * Elevator Physics Model
 * Handles elevator movement physics, state transitions, door control, and energy calculation
 */

export type ElevatorPhysicsStatus =
  | 'idle'
  | 'moving'
  | 'decelerating'
  | 'loading'
  | 'unloading'
  | 'door-opening'
  | 'door-closing';

export type ElevatorDirection = 'up' | 'down' | 'idle';

export interface ElevatorPhysicsConfig {
  /** Unique elevator ID */
  id: string;
  /** Maximum passenger capacity */
  capacity: number;
  /** Maximum speed in floors per second */
  maxSpeed: number;
  /** Acceleration in floors per second squared */
  acceleration: number;
  /** Deceleration in floors per second squared */
  deceleration: number;
  /** Time to open doors in seconds */
  doorOpenTime: number;
  /** Time to close doors in seconds */
  doorCloseTime: number;
  /** Time to hold doors open in seconds */
  doorHoldTime: number;
  /** Time for passenger boarding per passenger in seconds */
  passengerBoardTime: number;
  /** Time for passenger alighting per passenger in seconds */
  passengerAlightTime: number;
  /** Jerk limit (rate of acceleration change) in floors per second cubed */
  maxJerk: number;
  /** Minimum floor (usually 1) */
  minFloor: number;
  /** Maximum floor */
  maxFloor: number;
}

export interface ElevatorPhysicsState {
  /** Current status */
  status: ElevatorPhysicsStatus;
  /** Current position in floors (can be fractional) */
  position: number;
  /** Current direction */
  direction: ElevatorDirection;
  /** Current speed in floors per second */
  speed: number;
  /** Current acceleration in floors per second squared */
  acceleration: number;
  /** Target floors queue */
  targetFloors: number[];
  /** Current passenger IDs */
  passengerIds: string[];
  /** Door state (0 = closed, 1 = open) */
  doorState: number;
  /** Timer for door operations */
  doorTimer: number;
  /** Timer for loading/unloading */
  loadingTimer: number;
  /** Total floors traveled */
  totalFloorsTraveled: number;
  /** Total energy consumed (arbitrary units) */
  totalEnergyConsumed: number;
  /** Number of stops made */
  stopCount: number;
  /** Current floor (rounded position) */
  currentFloor: number;
}

export interface MovementProfile {
  /** Distance to target in floors */
  distance: number;
  /** Current speed */
  speed: number;
  /** Maximum speed allowed */
  maxSpeed: number;
  /** Acceleration */
  acceleration: number;
  /** Deceleration */
  deceleration: number;
  /** Whether deceleration is needed */
  needsDeceleration: boolean;
  /** Distance needed to stop */
  stoppingDistance: number;
}

export interface EnergyMetrics {
  /** Energy consumed this step */
  stepEnergy: number;
  /** Total energy consumed */
  totalEnergy: number;
  /** Energy per floor traveled */
  energyPerFloor: number;
  /** Regenerative braking energy (if applicable) */
  regenerativeEnergy: number;
}

/**
 * Default elevator physics configuration
 */
export const DEFAULT_ELEVATOR_PHYSICS_CONFIG: ElevatorPhysicsConfig = {
  id: 'elevator-default',
  capacity: 15,
  maxSpeed: 3.0, // floors per second (about 10.5 m/s for 3.5m floors)
  acceleration: 1.0, // floors per second squared
  deceleration: 1.2, // floors per second squared (slightly faster deceleration)
  doorOpenTime: 1.5, // seconds
  doorCloseTime: 2.0, // seconds
  doorHoldTime: 3.0, // seconds
  passengerBoardTime: 0.5, // seconds per passenger
  passengerAlightTime: 0.4, // seconds per passenger
  maxJerk: 2.0, // floors per second cubed
  minFloor: 1, // 最小楼层
  maxFloor: 20, // 最大楼层（默认20层）
};

/**
 * Elevator Physics Engine
 * Handles realistic elevator movement physics
 */
export class ElevatorPhysics {
  private config: ElevatorPhysicsConfig;
  private state: ElevatorPhysicsState;
  private timeStep: number;

  // Constants for energy calculation
  private static readonly MASS_FACTOR = 1000; // kg (base cabin mass)
  private static readonly PASSENGER_MASS = 75; // kg per passenger
  private static readonly GRAVITY = 9.81; // m/s^2
  private static readonly EFFICIENCY = 0.85; // motor efficiency

  constructor(
    config: Partial<ElevatorPhysicsConfig> = {},
    timeStep: number = 0.1 // 100ms default
  ) {
    this.config = { ...DEFAULT_ELEVATOR_PHYSICS_CONFIG, ...config };
    this.timeStep = timeStep;

    this.state = {
      status: 'idle',
      position: this.config.minFloor, // 初始位置在最小楼层（通常是1楼）
      direction: 'idle',
      speed: 0,
      acceleration: 0,
      targetFloors: [],
      passengerIds: [],
      doorState: 0,
      doorTimer: 0,
      loadingTimer: 0,
      totalFloorsTraveled: 0,
      totalEnergyConsumed: 0,
      stopCount: 0,
      currentFloor: 0,
    };
  }

  /**
   * Get current state
   */
  getState(): ElevatorPhysicsState {
    return { ...this.state };
  }

  /**
   * Get configuration
   */
  getConfig(): ElevatorPhysicsConfig {
    return { ...this.config };
  }

  /**
   * Set target floors
   */
  setTargetFloors(floors: number[]): void {
    this.state.targetFloors = [...floors];
    // Sort based on current direction
    this.sortTargetFloors();
  }

  /**
   * Add a target floor
   * 包含边界条件检查
   */
  addTargetFloor(floor: number, minFloor?: number, maxFloor?: number): { success: boolean; reason?: string } {
    // 使用配置的边界作为默认值
    const effectiveMinFloor = minFloor ?? this.config.minFloor;
    const effectiveMaxFloor = maxFloor ?? this.config.maxFloor;

    // 边界条件检查
    if (floor < effectiveMinFloor || floor > effectiveMaxFloor) {
      return {
        success: false,
        reason: `Invalid floor: ${floor}. Must be between ${effectiveMinFloor} and ${effectiveMaxFloor}.`
      };
    }

    if (!this.state.targetFloors.includes(floor)) {
      this.state.targetFloors.push(floor);
      this.sortTargetFloors();
      console.log(`[ElevatorPhysics] Target added: id=${this.config.id}, added=${floor}, pos=${this.state.position.toFixed(1)}, direction=${this.state.direction}, targets=[${this.state.targetFloors.join(',')}]`);
    }
    return { success: true };
  }

  /**
   * Remove a target floor
   */
  removeTargetFloor(floor: number): void {
    this.state.targetFloors = this.state.targetFloors.filter((f) => f !== floor);
  }

  /**
   * Sort target floors based on current direction
   * 使用实际位置而非舍入后的楼层进行排序
   */
  private sortTargetFloors(): void {
    const position = this.state.position;

    if (this.state.direction === 'up') {
      // Sort ascending, but prioritize floors above current position
      this.state.targetFloors.sort((a, b) => {
        const aAbove = a >= position;
        const bAbove = b >= position;
        if (aAbove && !bAbove) return -1;
        if (!aAbove && bAbove) return 1;
        return a - b;
      });
    } else if (this.state.direction === 'down') {
      // Sort descending, but prioritize floors below current position
      this.state.targetFloors.sort((a, b) => {
        const aBelow = a <= position;
        const bBelow = b <= position;
        if (aBelow && !bBelow) return -1;
        if (!aBelow && bBelow) return 1;
        return b - a;
      });
    } else {
      // Idle: sort by distance, but prefer continuing in current movement direction if any
      this.state.targetFloors.sort(
        (a, b) => Math.abs(a - position) - Math.abs(b - position)
      );
    }
  }

  /**
   * Check if elevator has capacity for more passengers
   */
  hasCapacity(): boolean {
    return this.state.passengerIds.length < this.config.capacity;
  }

  /**
   * Get remaining capacity
   */
  getRemainingCapacity(): number {
    return this.config.capacity - this.state.passengerIds.length;
  }

  /**
   * Add passengers
   * 包含满载检查
   */
  addPassengers(passengerIds: string[]): { success: boolean; reason?: string } {
    const totalPassengers = this.state.passengerIds.length + passengerIds.length;
    if (totalPassengers > this.config.capacity) {
      return {
        success: false,
        reason: 'FULL'
      };
    }
    this.state.passengerIds.push(...passengerIds);
    return { success: true };
  }

  /**
   * Remove passengers
   */
  removePassengers(passengerIds: string[]): void {
    this.state.passengerIds = this.state.passengerIds.filter(
      (id) => !passengerIds.includes(id)
    );
  }

  /**
   * Calculate movement profile for current state
   */
  private calculateMovementProfile(): MovementProfile {
    if (this.state.targetFloors.length === 0) {
      return {
        distance: 0,
        speed: this.state.speed,
        maxSpeed: this.config.maxSpeed,
        acceleration: 0,
        deceleration: this.config.deceleration,
        needsDeceleration: true,
        stoppingDistance: 0,
      };
    }

    const targetFloor = this.state.targetFloors[0];
    const distance = targetFloor - this.state.position;
    const direction = Math.sign(distance) as 1 | -1 | 0;

    // Calculate stopping distance using v^2 = u^2 + 2as
    // s = v^2 / (2 * a) where v is current speed, a is deceleration
    const stoppingDistance =
      (this.state.speed * this.state.speed) / (2 * this.config.deceleration);

    const needsDeceleration = Math.abs(distance) <= stoppingDistance;

    return {
      distance: Math.abs(distance),
      speed: this.state.speed,
      maxSpeed: this.config.maxSpeed,
      acceleration:
        direction > 0
          ? this.config.acceleration
          : direction < 0
          ? -this.config.acceleration
          : 0,
      deceleration:
        direction > 0
          ? -this.config.deceleration
          : direction < 0
          ? this.config.deceleration
          : 0,
      needsDeceleration,
      stoppingDistance,
    };
  }


  /**
   * Update elevator physics for one time step
   */
  update(): void {
    switch (this.state.status) {
      case 'idle':
        this.updateIdle();
        break;
      case 'moving':
        this.updateMoving();
        break;
      case 'decelerating':
        this.updateDecelerating();
        break;
      case 'door-opening':
        this.updateDoorOpening();
        break;
      case 'door-closing':
        this.updateDoorClosing();
        break;
      case 'loading':
        this.updateLoading();
        break;
      case 'unloading':
        this.updateUnloading();
        break;
    }

    // Update current floor
    this.state.currentFloor = Math.round(this.state.position);
  }

  /**
   * Update idle state
   */
  private updateIdle(): void {
    if (this.state.targetFloors.length > 0) {
      const targetFloor = this.state.targetFloors[0];
      const distance = targetFloor - this.state.position;

      console.log(`[ElevatorPhysics] Idle->Moving: id=${this.config.id}, pos=${this.state.position.toFixed(1)}, target=${targetFloor}, distance=${distance.toFixed(1)}, targets=[${this.state.targetFloors.join(',')}]`);

      // 如果距离小于 1.0 层，直接跳到目标并开门
      if (Math.abs(distance) < 1.0) {
        this.state.position = targetFloor;
        this.startDoorOpening();
      } else {
        // Start moving
        this.state.status = 'moving';
        this.state.direction = distance > 0 ? 'up' : 'down';
        this.state.acceleration =
          distance > 0 ? this.config.acceleration : -this.config.acceleration;
        console.log(`[ElevatorPhysics] Started moving: id=${this.config.id}, direction=${this.state.direction}, accel=${this.state.acceleration.toFixed(2)}`);
      }
    }
  }

  /**
   * Update moving state
   * 核心原则：目标楼层必须到达
   */
  private updateMoving(): void {
    const targetFloor = this.state.targetFloors[0];
    const distance = targetFloor - this.state.position;

    // 核心原则：只要距离目标小于 1.0 层，就直接跳到目标
    if (Math.abs(distance) < 1.0) {
      this.state.position = targetFloor;
      this.state.speed = 0;
      this.state.acceleration = 0;
      this.state.stopCount++;
      this.startDoorOpening();
      return;
    }

    // 关键修复：重新评估方向，确保朝着第一个目标移动
    // 当新请求被添加时，方向可能与新目标不匹配
    const expectedDirection = distance > 0 ? 'up' : 'down';
    if (this.state.direction !== expectedDirection) {
      console.log(`[ElevatorPhysics] Direction corrected: ${this.state.direction} -> ${expectedDirection}, pos=${this.state.position.toFixed(1)}, target=${targetFloor}`);
      this.state.direction = expectedDirection;
      this.state.acceleration = expectedDirection === 'up' ? this.config.acceleration : -this.config.acceleration;
      // 重新排序目标，基于新的方向
      this.sortTargetFloors();
    }

    // 检查是否需要减速
    const profile = this.calculateMovementProfile();
    if (profile.needsDeceleration) {
      this.state.status = 'decelerating';
      this.updateDecelerating();
      return;
    }

    // Accelerate if below max speed
    if (this.state.speed < this.config.maxSpeed) {
      this.state.speed += this.config.acceleration * this.timeStep;
      this.state.speed = Math.min(this.state.speed, this.config.maxSpeed);
    }

    // Apply jerk limit to acceleration
    const maxAccelChange = this.config.maxJerk * this.timeStep;
    const targetAccel =
      this.state.direction === 'up'
        ? this.config.acceleration
        : this.state.direction === 'down'
        ? -this.config.acceleration
        : 0;

    const accelDiff = targetAccel - this.state.acceleration;
    if (Math.abs(accelDiff) > maxAccelChange) {
      this.state.acceleration +=
        Math.sign(accelDiff) * maxAccelChange;
    } else {
      this.state.acceleration = targetAccel;
    }

    // Move
    const direction = this.state.direction === 'up' ? 1 : -1;
    const distanceMoved = direction * this.state.speed * this.timeStep;

    // 确保不会越过目标楼层
    let newPosition = this.state.position + distanceMoved;
    if (direction > 0 && newPosition > targetFloor) {
      newPosition = targetFloor;
    } else if (direction < 0 && newPosition < targetFloor) {
      newPosition = targetFloor;
    }

    // 硬边界限制：确保电梯位置始终在 [minFloor, maxFloor] 范围内
    if (newPosition < this.config.minFloor) {
      console.log(`[ElevatorPhysics] Position clamped to minFloor: ${newPosition.toFixed(1)} -> ${this.config.minFloor}`);
      newPosition = this.config.minFloor;
      this.state.speed = 0;
      this.state.acceleration = 0;
    } else if (newPosition > this.config.maxFloor) {
      console.log(`[ElevatorPhysics] Position clamped to maxFloor: ${newPosition.toFixed(1)} -> ${this.config.maxFloor}`);
      newPosition = this.config.maxFloor;
      this.state.speed = 0;
      this.state.acceleration = 0;
    }

    this.state.position = newPosition;
    this.state.totalFloorsTraveled += Math.abs(distanceMoved);

    // Calculate energy
    this.calculateEnergy();
  }

  // 记录进入减速状态的时间，用于超时检测
  private decelStartTime: number = 0;

  /**
   * Update decelerating state
   * 核心原则：目标楼层必须到达，到达后必须立即开门
   */
  private updateDecelerating(): void {
    if (this.state.targetFloors.length === 0) {
      this.state.status = 'idle';
      this.state.speed = 0;
      this.state.acceleration = 0;
      return;
    }

    const targetFloor = this.state.targetFloors[0];
    const distance = targetFloor - this.state.position;

    // 核心原则 1：只要距离目标小于 1.0 层，就直接跳到目标
    // 这确保了无论速度如何，电梯都能到达目标楼层
    if (Math.abs(distance) < 1.0) {
      this.state.position = targetFloor;
      this.state.speed = 0;
      this.state.acceleration = 0;
      this.state.stopCount++;
      this.startDoorOpening();
      return;
    }

    // 关键修复：检查方向是否正确，如果不正确则切换回 moving 状态重新计算
    const expectedDirection = distance > 0 ? 'up' : 'down';
    if (this.state.direction !== expectedDirection) {
      console.log(`[ElevatorPhysics] Decelerating direction corrected: ${this.state.direction} -> ${expectedDirection}, pos=${this.state.position.toFixed(1)}, target=${targetFloor}`);
      this.state.status = 'moving';
      this.state.direction = expectedDirection;
      this.state.acceleration = expectedDirection === 'up' ? this.config.acceleration : -this.config.acceleration;
      this.sortTargetFloors();
      this.updateMoving();
      return;
    }

    // Decelerate
    const decel = this.config.deceleration * this.timeStep;
    if (this.state.speed > decel) {
      this.state.speed -= decel;
    } else {
      this.state.speed = 0;
    }

    // Move towards target with boundary check
    const direction = Math.sign(distance);
    const distanceMoved = direction * this.state.speed * this.timeStep;
    let newPosition = this.state.position + distanceMoved;
    if (direction > 0 && newPosition > targetFloor) {
      newPosition = targetFloor;
    } else if (direction < 0 && newPosition < targetFloor) {
      newPosition = targetFloor;
    }

    // 硬边界限制：确保电梯位置始终在 [minFloor, maxFloor] 范围内
    if (newPosition < this.config.minFloor) {
      console.log(`[ElevatorPhysics] Decelerating position clamped to minFloor: ${newPosition.toFixed(1)} -> ${this.config.minFloor}`);
      newPosition = this.config.minFloor;
      this.state.speed = 0;
      this.state.acceleration = 0;
    } else if (newPosition > this.config.maxFloor) {
      console.log(`[ElevatorPhysics] Decelerating position clamped to maxFloor: ${newPosition.toFixed(1)} -> ${this.config.maxFloor}`);
      newPosition = this.config.maxFloor;
      this.state.speed = 0;
      this.state.acceleration = 0;
    }

    this.state.position = newPosition;
    this.state.totalFloorsTraveled += Math.abs(distanceMoved);

    // Calculate energy (regenerative braking)
    this.calculateEnergy(true);
  }

  /**
   * Start door opening
   */
  private startDoorOpening(): void {
    this.state.status = 'door-opening';
    this.state.doorTimer = 0;
    this.state.speed = 0;
    this.state.acceleration = 0;
  }

  /**
   * Update door opening state
   */
  private updateDoorOpening(): void {
    // Door opening progress (0 to 1)
    this.state.doorTimer += this.timeStep;
    const progress = Math.min(1, this.state.doorTimer / this.config.doorOpenTime);
    this.state.doorState = progress;

    // 关键：当门开度达到 0.9 时，立即完成开门
    if (this.state.doorState >= 0.9) {
      this.state.doorState = 1;
      const hasPassengers = this.state.passengerIds.length > 0;
      if (hasPassengers) {
        this.startUnloading();
      } else {
        this.startLoading();
      }
    }
  }

  /**
   * Start loading passengers
   */
  private startLoading(): void {
    this.state.status = 'loading';
    this.state.loadingTimer = 0;
  }

  /**
   * Update loading state
   */
  private updateLoading(): void {
    this.state.loadingTimer += this.timeStep;

    // Calculate loading time
    const loadingTime = Math.max(
      this.config.doorHoldTime,
      this.state.passengerIds.length * this.config.passengerBoardTime + 1.0
    );

    if (this.state.loadingTimer >= loadingTime) {
      this.startDoorClosing();
    }
  }

  /**
   * Start unloading passengers
   */
  private startUnloading(): void {
    this.state.status = 'unloading';
    this.state.loadingTimer = 0;
  }

  /**
   * Update unloading state
   */
  private updateUnloading(): void {
    this.state.loadingTimer += this.timeStep;

    // Calculate unloading time
    const unloadingTime =
      this.state.passengerIds.length * this.config.passengerAlightTime;

    if (this.state.loadingTimer >= unloadingTime) {
      // After unloading, check if we need to load
      this.startLoading();
    }
  }

  /**
   * Start door closing
   */
  private startDoorClosing(): void {
    this.state.status = 'door-closing';
    this.state.doorTimer = 0;
  }

  /**
   * Update door closing state
   */
  private updateDoorClosing(): void {
    this.state.doorTimer += this.timeStep;

    // Door closing progress (1 to 0)
    const progress = Math.max(
      0,
      1 - this.state.doorTimer / this.config.doorCloseTime
    );
    this.state.doorState = progress;

    // 当门完全关闭时
    if (progress <= 0.01) {
      this.state.doorState = 0;
      const removedFloor = this.state.targetFloors.shift(); // Remove current floor from targets
      this.state.position = Math.round(this.state.position);

      console.log(`[ElevatorPhysics] Door closed: id=${this.config.id}, removed floor ${removedFloor}, remaining targets=[${this.state.targetFloors.join(',')}], pos=${this.state.position}`);

      if (this.state.targetFloors.length > 0) {
        // 根据当前位置重新排序目标
        this.state.direction = 'idle'; // 临时设为idle以便正确排序
        this.sortTargetFloors();

        const nextTarget = this.state.targetFloors[0];
        const distance = nextTarget - this.state.position;
        this.state.status = 'moving';
        this.state.direction = distance > 0 ? 'up' : 'down';
        this.state.acceleration = distance > 0 ? this.config.acceleration : -this.config.acceleration;
        console.log(`[ElevatorPhysics] Starting move: id=${this.config.id}, to floor ${nextTarget}, direction ${this.state.direction}`);
      } else {
        this.state.status = 'idle';
        this.state.direction = 'idle';
        this.state.speed = 0;
        this.state.acceleration = 0;
      }
    }
  }

  /**
   * Calculate energy consumption for this step
   */
  private calculateEnergy(isBraking: boolean = false): void {
    const totalMass =
      ElevatorPhysics.MASS_FACTOR +
      this.state.passengerIds.length * ElevatorPhysics.PASSENGER_MASS;

    // Energy = Force * Distance
    // Force = Mass * Acceleration (when accelerating)
    // For constant speed: Force = friction (simplified as proportional to mass)

    let stepEnergy = 0;

    if (isBraking && this.state.speed > 0) {
      // Regenerative braking: recover some energy
      const kineticEnergy =
        0.5 * totalMass * this.state.speed * this.state.speed;
      stepEnergy = -kineticEnergy * 0.3 * ElevatorPhysics.EFFICIENCY; // 30% recovery
    } else if (this.state.acceleration !== 0) {
      // Accelerating
      const force = totalMass * Math.abs(this.state.acceleration) * ElevatorPhysics.GRAVITY;
      const distance = this.state.speed * this.timeStep;
      stepEnergy = (force * distance) / ElevatorPhysics.EFFICIENCY;
    } else if (this.state.speed > 0) {
      // Constant speed - friction losses
      const frictionForce = totalMass * 0.01 * ElevatorPhysics.GRAVITY; // 1% friction
      const distance = this.state.speed * this.timeStep;
      stepEnergy = frictionForce * distance;
    }

    // Idle energy consumption (lights, control systems)
    if (this.state.status === 'idle') {
      stepEnergy = 0.1; // Small baseline consumption
    }

    this.state.totalEnergyConsumed += stepEnergy;
  }

  /**
   * Get energy metrics
   */
  getEnergyMetrics(): EnergyMetrics {
    const floorsTraveled = Math.max(1, this.state.totalFloorsTraveled);
    return {
      stepEnergy: 0, // Would need to track last step separately
      totalEnergy: this.state.totalEnergyConsumed,
      energyPerFloor: this.state.totalEnergyConsumed / floorsTraveled,
      regenerativeEnergy: 0, // Would need to track separately
    };
  }

  /**
   * Emergency stop - immediately stop the elevator
   */
  emergencyStop(): void {
    this.state.status = 'idle';
    this.state.speed = 0;
    this.state.acceleration = 0;
    this.state.targetFloors = [];
  }

  /**
   * Reset elevator to initial state
   */
  reset(position?: number): void {
    const resetPosition = position ?? this.config.minFloor;
    this.state = {
      status: 'idle',
      position: resetPosition,
      direction: 'idle',
      speed: 0,
      acceleration: 0,
      targetFloors: [],
      passengerIds: [],
      doorState: 0,
      doorTimer: 0,
      loadingTimer: 0,
      totalFloorsTraveled: 0,
      totalEnergyConsumed: 0,
      stopCount: 0,
      currentFloor: Math.round(resetPosition),
    };
  }

  /**
   * Check if elevator is at a floor with doors open
   */
  isReadyForPassengers(): boolean {
    return (
      (this.state.status === 'loading' || this.state.status === 'unloading') &&
      this.state.doorState >= 0.9
    );
  }

  /**
   * Get estimated time to reach a floor
   */
  getEstimatedTimeToFloor(targetFloor: number): number {
    const distance = Math.abs(targetFloor - this.state.position);

    if (this.state.status === 'idle') {
      // Simple calculation: accelerate, cruise, decelerate
      const accelTime = this.config.maxSpeed / this.config.acceleration;
      const accelDistance =
        0.5 * this.config.acceleration * accelTime * accelTime;

      if (distance <= 2 * accelDistance) {
        // Triangle profile (no cruising)
        return 2 * Math.sqrt(distance / this.config.acceleration);
      } else {
        // Trapezoid profile
        const cruiseDistance = distance - 2 * accelDistance;
        const cruiseTime = cruiseDistance / this.config.maxSpeed;
        return 2 * accelTime + cruiseTime;
      }
    }

    // If already moving, more complex calculation needed
    // Simplified: assume current speed and deceleration
    const currentSpeed = this.state.speed;
    const decelTime = currentSpeed / this.config.deceleration;
    const decelDistance =
      currentSpeed * decelTime - 0.5 * this.config.deceleration * decelTime * decelTime;

    if (distance <= decelDistance) {
      // Already need to decelerate
      return decelTime;
    }

    // Continue at speed then decelerate
    const remainingDistance = distance - decelDistance;
    return remainingDistance / currentSpeed + decelTime;
  }

  /**
   * Create a snapshot of current state
   */
  createSnapshot(): ElevatorPhysicsState {
    return { ...this.state };
  }
}

/**
 * Create a standard passenger elevator
 */
export function createPassengerElevator(
  id: string,
  timeStep: number = 0.1,
  floorCount: number = 20
): ElevatorPhysics {
  return new ElevatorPhysics(
    {
      ...DEFAULT_ELEVATOR_PHYSICS_CONFIG,
      id,
      minFloor: 1,
      maxFloor: floorCount,
    },
    timeStep
  );
}

/**
 * Create a high-speed elevator for tall buildings
 */
export function createHighSpeedElevator(
  id: string,
  timeStep: number = 0.1
): ElevatorPhysics {
  return new ElevatorPhysics(
    {
      ...DEFAULT_ELEVATOR_PHYSICS_CONFIG,
      id,
      capacity: 20,
      maxSpeed: 5.0,
      acceleration: 1.5,
      deceleration: 1.8,
      doorOpenTime: 1.0,
      doorCloseTime: 1.5,
    },
    timeStep
  );
}

/**
 * Create a service elevator with higher capacity
 */
export function createServiceElevator(
  id: string,
  timeStep: number = 0.1
): ElevatorPhysics {
  return new ElevatorPhysics(
    {
      ...DEFAULT_ELEVATOR_PHYSICS_CONFIG,
      id,
      capacity: 25,
      maxSpeed: 2.0,
      acceleration: 0.8,
      deceleration: 1.0,
      doorOpenTime: 2.0,
      doorCloseTime: 2.5,
      doorHoldTime: 5.0,
    },
    timeStep
  );
}
