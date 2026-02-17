/**
 * Strategy SDK Utility Functions
 * 策略SDK工具函数
 */

import type {
  StrategyContext,
  ElevatorState,
  FloorRequest,
} from '@elevator-simulator/shared-types';

/**
 * Calculate the distance between an elevator and a floor request.
 * Takes into account the elevator's current direction and target floors.
 */
export function calculateDistance(
  elevator: ElevatorState,
  request: FloorRequest
): number {
  const currentFloor = elevator.position;
  const targetFloor = request.floor;

  // If elevator is idle, simple distance
  if (elevator.direction === 'idle') {
    return Math.abs(targetFloor - currentFloor);
  }

  // Check if the elevator is moving towards the request
  const movingUp = elevator.direction === 'up';
  const requestIsAbove = targetFloor > currentFloor;

  // If moving towards the request
  if (movingUp === requestIsAbove) {
    return Math.abs(targetFloor - currentFloor);
  }

  // Elevator is moving away, calculate distance to end of current trip
  // then back to the request
  const lastTarget = elevator.targetFloors[elevator.targetFloors.length - 1] ?? currentFloor;
  const distanceToEnd = Math.abs(lastTarget - currentFloor);
  const distanceBack = Math.abs(targetFloor - lastTarget);

  return distanceToEnd + distanceBack;
}

/**
 * Check if an elevator can accept a request based on its current state.
 * Considers capacity, direction compatibility, and current load.
 */
export function canAcceptRequest(
  elevator: ElevatorState,
  request: FloorRequest,
  passengerCount: number
): boolean {
  // Check capacity
  if (elevator.passengerIds.length >= elevator.config.capacity) {
    return false;
  }

  // If idle, can always accept
  if (elevator.direction === 'idle') {
    return true;
  }

  // Check if moving in the same direction as the request
  const movingUp = elevator.direction === 'up';
  const requestIsAbove = request.floor > elevator.position;

  // If moving away from request, reject
  if (movingUp !== requestIsAbove) {
    return false;
  }

  // Check if request direction matches elevator direction
  if (request.direction !== elevator.direction) {
    return false;
  }

  return true;
}

/**
 * Calculate a priority score for assigning a request to an elevator.
 * Lower score = higher priority.
 */
export function calculatePriority(
  elevator: ElevatorState,
  request: FloorRequest,
  context: StrategyContext
): number {
  let score = 0;

  // Distance penalty
  const distance = calculateDistance(elevator, request);
  score += distance * 10;

  // Load balancing penalty
  const loadRatio = elevator.passengerIds.length / elevator.config.capacity;
  score += loadRatio * 50;

  // Direction compatibility bonus
  if (canAcceptRequest(elevator, request, context.passengers.length)) {
    score -= 20;
  }

  // Waiting time bonus (older requests get priority)
  const waitTime = context.timestamp - request.timestamp;
  score -= Math.min(waitTime * 0.5, 30);

  return Math.max(0, score);
}
