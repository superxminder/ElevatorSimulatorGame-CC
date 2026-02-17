/**
 * @elevator/strategy-sdk
 * Strategy SDK for elevator scheduling algorithms
 */

import type {
  SchedulingStrategy,
  StrategyContext,
  Assignment,
  StrategyMetadata,
  StrategyValidationResult,
  StrategyParameter,
  ElevatorState,
  FloorRequest,
  Direction,
  VerticalDirection,
} from '@elevator-simulator/shared-types';

export type {
  SchedulingStrategy,
  StrategyContext,
  Assignment,
  StrategyMetadata,
  StrategyValidationResult,
  StrategyParameter,
} from '@elevator-simulator/shared-types';

// ============================================================================
// Abstract Base Strategy Class
// ============================================================================

export { BaseStrategy } from './base-strategy.js';

// ============================================================================
// Utility Functions
// ============================================================================

export {
  calculateDistance,
  canAcceptRequest,
  calculatePriority,
} from './utils.js';

// ============================================================================
// Built-in Strategies
// ============================================================================

import { BaseStrategy } from './base-strategy.js';
import { calculateDistance, canAcceptRequest, calculatePriority } from './utils.js';
import type { StrategyContext as SC, Assignment as A, ElevatorState as ES, FloorRequest as FR, StrategyMetadata as SM } from '@elevator-simulator/shared-types';

/**
 * Simple nearest elevator strategy.
 * Assigns each request to the closest idle or compatible elevator.
 */
export class NearestElevatorStrategy extends BaseStrategy {
  readonly name = 'nearest-elevator';
  readonly version = '1.0.0';

  assign(context: SC): A[] {
    const assignments: A[] = [];
    const assignedRequests = new Set<string>();

    // Sort requests by age (oldest first)
    const sortedRequests = [...context.pendingRequests]
      .filter(r => !r.assigned)
      .sort((a, b) => a.timestamp - b.timestamp);

    for (const request of sortedRequests) {
      if (assignedRequests.has(request.id)) continue;

      let bestElevator: ES | null = null;
      let bestScore = Infinity;

      for (const elevator of context.elevators) {
        const score = calculatePriority(elevator, request, context);
        if (score < bestScore) {
          bestScore = score;
          bestElevator = elevator;
        }
      }

      if (bestElevator) {
        assignments.push({
          elevatorId: bestElevator.config.id,
          requestId: request.id,
          priority: bestScore,
        });
        assignedRequests.add(request.id);
      }
    }

    return assignments;
  }

  getMetadata(): SM {
    return {
      name: this.name,
      version: this.version,
      author: 'Elevator Simulator Team',
      description: 'Assigns requests to the nearest available elevator',
    };
  }
}

/**
 * Directional grouping strategy.
 * Groups requests by direction and assigns to elevators moving in that direction.
 */
export class DirectionalGroupingStrategy extends BaseStrategy {
  readonly name = 'directional-grouping';
  readonly version = '1.0.0';

  assign(context: SC): A[] {
    const assignments: A[] = [];

    // Group requests by direction
    const upRequests = context.pendingRequests.filter(
      r => !r.assigned && r.direction === 'up'
    );
    const downRequests = context.pendingRequests.filter(
      r => !r.assigned && r.direction === 'down'
    );

    // Assign up requests to elevators moving up or idle
    const upElevators = context.elevators.filter(
      e => e.direction === 'up' || e.direction === 'idle'
    );

    for (const request of upRequests) {
      const bestElevator = this.findBestElevator(upElevators, request, context);
      if (bestElevator) {
        assignments.push({
          elevatorId: bestElevator.config.id,
          requestId: request.id,
          priority: calculatePriority(bestElevator, request, context),
        });
      }
    }

    // Assign down requests to elevators moving down or idle
    const downElevators = context.elevators.filter(
      e => e.direction === 'down' || e.direction === 'idle'
    );

    for (const request of downRequests) {
      const bestElevator = this.findBestElevator(downElevators, request, context);
      if (bestElevator) {
        assignments.push({
          elevatorId: bestElevator.config.id,
          requestId: request.id,
          priority: calculatePriority(bestElevator, request, context),
        });
      }
    }

    return assignments;
  }

  private findBestElevator(
    elevators: ES[],
    request: FR,
    context: SC
  ): ES | null {
    let bestElevator: ES | null = null;
    let bestScore = Infinity;

    for (const elevator of elevators) {
      const score = calculatePriority(elevator, request, context);
      if (score < bestScore) {
        bestScore = score;
        bestElevator = elevator;
      }
    }

    return bestElevator;
  }

  getMetadata(): SM {
    return {
      name: this.name,
      version: this.version,
      author: 'Elevator Simulator Team',
      description: 'Groups requests by direction and assigns to compatible elevators',
    };
  }
}

/**
 * Round-robin strategy.
 * Distributes requests evenly across all elevators.
 */
export class RoundRobinStrategy extends BaseStrategy {
  readonly name = 'round-robin';
  readonly version = '1.0.0';

  private lastAssignedIndex = -1;

  assign(context: SC): A[] {
    const assignments: A[] = [];
    const elevators = context.elevators;

    if (elevators.length === 0) return assignments;

    const unassignedRequests = context.pendingRequests.filter(r => !r.assigned);

    for (const request of unassignedRequests) {
      this.lastAssignedIndex = (this.lastAssignedIndex + 1) % elevators.length;
      const elevator = elevators[this.lastAssignedIndex];

      assignments.push({
        elevatorId: elevator.config.id,
        requestId: request.id,
        priority: this.lastAssignedIndex,
      });
    }

    return assignments;
  }

  getMetadata(): SM {
    return {
      name: this.name,
      version: this.version,
      author: 'Elevator Simulator Team',
      description: 'Distributes requests evenly across elevators in round-robin fashion',
    };
  }
}

// ============================================================================
// Advanced Strategies Export
// ============================================================================

export { ScanStrategy } from './strategies/scan-strategy.js';
export { SstfStrategy } from './strategies/sstf-strategy.js';
export { ZonedStrategy } from './strategies/zoned-strategy.js';

// ============================================================================
// Strategy Registry Export
// ============================================================================

export { StrategyRegistry, strategySummaries, recommendStrategies } from './registry.js';

// Import registry and strategies for initialization
import { StrategyRegistry } from './registry.js';
import { ScanStrategy } from './strategies/scan-strategy.js';
import { SstfStrategy } from './strategies/sstf-strategy.js';
import { ZonedStrategy } from './strategies/zoned-strategy.js';

// Create and populate the default registry
const registry = new StrategyRegistry();

// Register all built-in strategies
registry.register(new NearestElevatorStrategy());
registry.register(new DirectionalGroupingStrategy());
registry.register(new RoundRobinStrategy());
registry.register(new ScanStrategy());
registry.register(new SstfStrategy());
registry.register(new ZonedStrategy());

// Export the populated registry
export const defaultRegistry = registry;
