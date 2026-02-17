/**
 * @elevator/shared-types
 * Core type definitions for the elevator simulation system
 */

// ============================================================================
// Direction Types
// ============================================================================

export type Direction = 'up' | 'down' | 'idle';

export type VerticalDirection = 'up' | 'down';

// ============================================================================
// Building Types
// ============================================================================

export interface BuildingConfig {
  /** Number of floors in the building (1-indexed) */
  floorCount: number;
  /** Floor height in meters */
  floorHeight: number;
  /** Time to travel one floor at full speed (in steps) */
  floorTravelTime: number;
}

export interface BuildingState {
  config: BuildingConfig;
  /** Current floor requests waiting to be assigned */
  pendingRequests: FloorRequest[];
}

// ============================================================================
// Floor Request Types
// ============================================================================

export interface FloorRequest {
  /** Unique identifier for this request */
  id: string;
  /** Floor where the request originated */
  floor: number;
  /** Direction requested (up/down) */
  direction: VerticalDirection;
  /** Simulation timestamp when request was created */
  timestamp: number;
  /** Whether this request has been assigned to an elevator */
  assigned: boolean;
}

// ============================================================================
// Elevator Types
// ============================================================================

export type ElevatorStatus = 'idle' | 'moving' | 'loading' | 'unloading';

export interface ElevatorConfig {
  /** Unique identifier */
  id: string;
  /** Maximum passenger capacity */
  capacity: number;
  /** Maximum speed in floors per step */
  maxSpeed: number;
  /** Acceleration in floors per step squared */
  acceleration: number;
  /** Time to open doors (in steps) */
  doorOpenTime: number;
  /** Time to close doors (in steps) */
  doorCloseTime: number;
  /** Time for passengers to board/alight (in steps per passenger) */
  passengerExchangeTime: number;
}

export interface ElevatorState {
  config: ElevatorConfig;
  /** Current status */
  status: ElevatorStatus;
  /** Current position in floors (can be fractional) */
  position: number;
  /** Current movement direction */
  direction: Direction;
  /** Current speed in floors per step */
  speed: number;
  /** Target floors in visit order */
  targetFloors: number[];
  /** IDs of passengers currently inside */
  passengerIds: string[];
  /** Current door state (0 = closed, 1 = open) */
  doorState: number;
  /** Time remaining in current loading/unloading state */
  loadingTimer: number;
}

// ============================================================================
// Passenger Types
// ============================================================================

export type PassengerStatus = 'waiting' | 'boarding' | 'in-elevator' | 'alighting' | 'completed';

export interface PassengerConfig {
  /** Unique identifier */
  id: string;
  /** Starting floor */
  sourceFloor: number;
  /** Destination floor */
  targetFloor: number;
  /** Passenger weight factor (affects loading time) */
  weightFactor: number;
  /** Simulation timestamp when passenger arrived */
  arrivalTime: number;
}

export interface PassengerState {
  config: PassengerConfig;
  /** Current status */
  status: PassengerStatus;
  /** ID of assigned elevator (null if not assigned) */
  assignedElevatorId: string | null;
  /** Simulation timestamp when boarding started */
  boardingStartTime: number | null;
  /** Simulation timestamp when boarding completed */
  boardingCompleteTime: number | null;
  /** Simulation timestamp when alighting completed */
  alightingCompleteTime: number | null;
}

// ============================================================================
// Simulation Snapshot Types
// ============================================================================

export interface ElevatorSnapshot {
  /** Elevator ID */
  id: string;
  /** Current status */
  status: ElevatorStatus;
  /** Current position in floors */
  position: number;
  /** Current direction */
  direction: Direction;
  /** Current speed */
  speed: number;
  /** Target floors */
  targetFloors: number[];
  /** Number of passengers inside */
  passengerCount: number;
  /** Door state (0-1) */
  doorState: number;
}

export interface PassengerSnapshot {
  /** Passenger ID */
  id: string;
  /** Current status */
  status: PassengerStatus;
  /** Current floor (if waiting) or elevator position (if inside) */
  position: number;
  /** Target floor */
  targetFloor: number;
  /** Assigned elevator ID */
  assignedElevatorId: string | null;
  /** Time spent waiting */
  waitTime: number;
  /** Time spent in elevator (if applicable) */
  travelTime: number;
}

export interface RunningStats {
  /** Total passengers spawned */
  totalPassengers: number;
  /** Passengers completed their journey */
  completedPassengers: number;
  /** Current average wait time */
  averageWaitTime: number;
  /** Current average travel time */
  averageTravelTime: number;
  /** Total energy consumption (arbitrary units) */
  totalEnergy: number;
  /** Maximum wait time observed */
  maxWaitTime: number;
  /** Maximum travel time observed */
  maxTravelTime: number;
}

export interface SimulationSnapshot {
  /** Simulation timestamp (step number) */
  timestamp: number;
  /** Random seed used for this simulation */
  seed: string;
  /** Building state */
  building: BuildingState;
  /** Elevator snapshots */
  elevators: ElevatorSnapshot[];
  /** Passenger snapshots */
  passengers: PassengerSnapshot[];
  /** Running statistics */
  stats: RunningStats;
}

// ============================================================================
// Simulation Configuration
// ============================================================================

export interface SimulationConfig {
  /** Random seed for reproducibility */
  seed: string;
  /** Time step duration in milliseconds */
  timeStepMs: number;
  /** Maximum simulation steps (0 = unlimited) */
  maxSteps: number;
  /** Building configuration */
  building: BuildingConfig;
  /** Elevator configurations */
  elevators: ElevatorConfig[];
  /** Passenger spawn configuration */
  passengerSpawn: PassengerSpawnConfig;
}

export interface PassengerSpawnConfig {
  /** Base spawn rate (passengers per step) */
  baseRate: number;
  /** Peak hour multiplier */
  peakMultiplier: number;
  /** Floor weights for spawn probability */
  floorWeights: Map<number, number>;
  /** Time distribution pattern */
  timePattern: 'uniform' | 'morning-rush' | 'evening-rush' | 'lunch';
}

// ============================================================================
// Simulation Events
// ============================================================================

export type SimulationEventType =
  | 'passenger-spawned'
  | 'elevator-assigned'
  | 'elevator-arrived'
  | 'passenger-boarded'
  | 'passenger-alighted'
  | 'request-completed'
  | 'simulation-ended';

export interface SimulationEvent {
  type: SimulationEventType;
  timestamp: number;
  data: Record<string, unknown>;
}

// ============================================================================
// Strategy SDK Types
// ============================================================================

export interface Assignment {
  /** Elevator ID to assign */
  elevatorId: string;
  /** Request ID to assign */
  requestId: string;
  /** Priority score (lower = higher priority) */
  priority: number;
}

export interface StrategyContext {
  /** Current simulation timestamp */
  timestamp: number;
  /** Building state */
  building: BuildingState;
  /** Current elevator states */
  elevators: ElevatorState[];
  /** Pending floor requests */
  pendingRequests: FloorRequest[];
  /** Current passenger states */
  passengers: PassengerState[];
}

export interface SchedulingStrategy {
  /** Strategy name */
  readonly name: string;
  /** Strategy version */
  readonly version: string;
  /**
   * Assign pending requests to elevators
   * @param context Current simulation context
   * @returns Array of assignments
   */
  assign(context: StrategyContext): Assignment[];
}

// ============================================================================
// Strategy SDK Result Types
// ============================================================================

export interface StrategyValidationResult {
  valid: boolean;
  errors: string[];
}

export interface StrategyMetadata {
  name: string;
  version: string;
  author: string;
  description: string;
  parameters?: StrategyParameter[];
}

export interface StrategyParameter {
  name: string;
  type: 'number' | 'string' | 'boolean' | 'enum';
  description: string;
  defaultValue: unknown;
  constraints?: {
    min?: number;
    max?: number;
    options?: string[];
  };
}

// ============================================================================
// Utility Types
// ============================================================================

export type DeepReadonly<T> = {
  readonly [P in keyof T]: T[P] extends object ? DeepReadonly<T[P]> : T[P];
};

export type Nullable<T> = T | null;

export type Optional<T> = T | undefined;

/** Time step in milliseconds */
export const DEFAULT_TIME_STEP_MS = 100;

/** Maximum simulation steps */
export const DEFAULT_MAX_STEPS = 10000;

/** Default elevator capacity */
export const DEFAULT_ELEVATOR_CAPACITY = 10;

/** Default floor travel time in steps */
export const DEFAULT_FLOOR_TRAVEL_TIME = 10;
