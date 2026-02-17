/**
 * Strategy Registry
 * 策略注册表 - 管理所有可用的调度策略
 *
 * 功能：
 * 1. 注册和注销策略
 * 2. 通过名称获取策略实例
 * 3. 获取所有可用策略列表
 * 4. 提供策略元数据查询
 */

import type {
  SchedulingStrategy,
  StrategyMetadata,
} from '@elevator-simulator/shared-types';

/**
 * 策略注册表类
 * 用于管理和查询所有可用的调度策略
 */
export class StrategyRegistry {
  private strategies = new Map<string, SchedulingStrategy>();

  /**
   * 注册一个策略
   * @param strategy 要注册的策略实例
   * @throws 如果策略名称为空或已存在同名策略
   */
  register(strategy: SchedulingStrategy): void {
    if (!strategy.name) {
      throw new Error('Strategy name cannot be empty');
    }

    if (this.strategies.has(strategy.name)) {
      throw new Error(`Strategy "${strategy.name}" is already registered`);
    }

    this.strategies.set(strategy.name, strategy);
  }

  /**
   * 注销一个策略
   * @param name 策略名称
   * @returns 是否成功注销
   */
  unregister(name: string): boolean {
    return this.strategies.delete(name);
  }

  /**
   * 通过名称获取策略实例
   * @param name 策略名称
   * @returns 策略实例，如果不存在则返回 undefined
   */
  get(name: string): SchedulingStrategy | undefined {
    return this.strategies.get(name);
  }

  /**
   * 获取所有已注册的策略
   * @returns 策略实例数组
   */
  getAll(): SchedulingStrategy[] {
    return Array.from(this.strategies.values());
  }

  /**
   * 获取所有已注册策略的名称列表
   * @returns 策略名称数组
   */
  getAllNames(): string[] {
    return Array.from(this.strategies.keys());
  }

  /**
   * 获取所有策略的元数据
   * @returns 策略元数据数组
   */
  getAllMetadata(): StrategyMetadata[] {
    return this.getAll().map((strategy) => this.getMetadata(strategy));
  }

  /**
   * 获取特定策略的元数据
   * @param strategy 策略实例或名称
   * @returns 策略元数据
   */
  getMetadata(strategy: SchedulingStrategy | string): StrategyMetadata {
    const s =
      typeof strategy === 'string' ? this.strategies.get(strategy) : strategy;

    if (!s) {
      return {
        name: typeof strategy === 'string' ? strategy : 'unknown',
        version: '0.0.0',
        author: 'Unknown',
        description: 'Strategy not found',
      };
    }

    // 如果策略有 getMetadata 方法，使用它
    if ('getMetadata' in s && typeof s.getMetadata === 'function') {
      return s.getMetadata();
    }

    // 否则返回基本元数据
    return {
      name: s.name,
      version: s.version,
      author: 'Unknown',
      description: 'No description provided',
    };
  }

  /**
   * 检查策略是否已注册
   * @param name 策略名称
   * @returns 是否已注册
   */
  has(name: string): boolean {
    return this.strategies.has(name);
  }

  /**
   * 清空所有已注册的策略
   */
  clear(): void {
    this.strategies.clear();
  }

  /**
   * 获取已注册策略的数量
   */
  get size(): number {
    return this.strategies.size;
  }

  /**
   * 创建策略的深拷贝（用于独立实例）
   * @param name 策略名称
   * @returns 新的策略实例，如果不支持克隆则返回 undefined
   */
  clone(name: string): SchedulingStrategy | undefined {
    const strategy = this.strategies.get(name);
    if (!strategy) return undefined;

    // 根据策略类型创建新实例
    // 注意：这里需要动态导入以避免循环依赖
    switch (name) {
      case 'nearest-elevator':
        return this.createStrategyInstance('NearestElevatorStrategy');
      case 'directional-grouping':
        return this.createStrategyInstance('DirectionalGroupingStrategy');
      case 'round-robin':
        return this.createStrategyInstance('RoundRobinStrategy');
      case 'scan':
        return this.createStrategyInstance('ScanStrategy');
      case 'sstf':
        return this.createStrategyInstance('SstfStrategy');
      case 'zoned':
        return this.createStrategyInstance('ZonedStrategy');
      default:
        // 对于未知策略，返回原实例（不推荐）
        return strategy;
    }
  }

  /**
   * 动态创建策略实例
   */
  private createStrategyInstance(className: string): SchedulingStrategy | undefined {
    // 动态导入 index.ts 以获取策略类
    try {
      const index = require('./index.js');
      const StrategyClass = index[className];
      if (StrategyClass) {
        return new StrategyClass();
      }
    } catch {
      // 如果导入失败，返回 undefined
    }
    return undefined;
  }
}

/**
 * 默认策略注册表实例
 * 注意：策略注册在 index.ts 中进行，以避免循环依赖
 */
export const defaultRegistry = new StrategyRegistry();

/**
 * 策略信息汇总
 * 用于前端展示
 */
export const strategySummaries = [
  {
    name: 'nearest-elevator',
    displayName: '最近电梯优先',
    category: '基础策略',
    complexity: '简单',
    bestFor: '通用场景',
  },
  {
    name: 'directional-grouping',
    displayName: '方向分组',
    category: '基础策略',
    complexity: '简单',
    bestFor: '方向明确的场景',
  },
  {
    name: 'round-robin',
    displayName: '轮询调度',
    category: '基础策略',
    complexity: '简单',
    bestFor: '负载均衡场景',
  },
  {
    name: 'scan',
    displayName: 'SCAN扫描',
    category: '高级策略',
    complexity: '中等',
    bestFor: '中等负载、公平性要求高',
  },
  {
    name: 'sstf',
    displayName: '最短寻道优先',
    category: '高级策略',
    complexity: '中等',
    bestFor: '高随机负载、响应时间敏感',
  },
  {
    name: 'zoned',
    displayName: '分区调度',
    category: '高级策略',
    complexity: '复杂',
    bestFor: '高峰时段、多电梯',
  },
];

/**
 * 根据场景推荐策略
 * @param scenario 场景描述
 * @returns 推荐的策略名称列表
 */
export function recommendStrategies(scenario: {
  elevatorCount?: number;
  floorCount?: number;
  expectedLoad?: 'low' | 'medium' | 'high';
  trafficPattern?: 'uniform' | 'up-peak' | 'down-peak' | 'lunch';
}): string[] {
  const recommendations: string[] = [];

  // 基于电梯数量推荐
  if (scenario.elevatorCount === 1) {
    // 单电梯场景
    recommendations.push('scan', 'sstf');
  } else if ((scenario.elevatorCount ?? 0) >= 4) {
    // 多电梯场景
    recommendations.push('zoned', 'directional-grouping');
  }

  // 基于负载推荐
  switch (scenario.expectedLoad) {
    case 'low':
      recommendations.push('nearest-elevator', 'sstf');
      break;
    case 'medium':
      recommendations.push('scan', 'directional-grouping');
      break;
    case 'high':
      recommendations.push('zoned', 'round-robin');
      break;
  }

  // 基于交通模式推荐
  switch (scenario.trafficPattern) {
    case 'up-peak':
    case 'down-peak':
      recommendations.push('zoned', 'directional-grouping');
      break;
    case 'lunch':
      recommendations.push('scan', 'round-robin');
      break;
    case 'uniform':
    default:
      recommendations.push('sstf', 'nearest-elevator');
      break;
  }

  // 去重并返回
  return [...new Set(recommendations)];
}
