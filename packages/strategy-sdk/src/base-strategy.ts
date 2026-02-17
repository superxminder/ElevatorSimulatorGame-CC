/**
 * Abstract Base Strategy Class
 * 抽象基础策略类
 */

import type {
  SchedulingStrategy,
  StrategyContext,
  Assignment,
  StrategyMetadata,
  StrategyValidationResult,
} from '@elevator-simulator/shared-types';

/**
 * Abstract base class for elevator scheduling strategies.
 * Provides common utilities and enforces the strategy interface.
 */
export abstract class BaseStrategy implements SchedulingStrategy {
  abstract readonly name: string;
  abstract readonly version: string;

  /**
   * Main assignment method called by the simulation engine.
   * Override this to implement your scheduling logic.
   */
  abstract assign(context: StrategyContext): Assignment[];

  /**
   * Get metadata about this strategy for UI display.
   */
  getMetadata(): StrategyMetadata {
    return {
      name: this.name,
      version: this.version,
      author: 'Unknown',
      description: 'No description provided',
    };
  }

  /**
   * Validate the strategy configuration.
   * Override to add custom validation.
   */
  validate(): StrategyValidationResult {
    return { valid: true, errors: [] };
  }
}
