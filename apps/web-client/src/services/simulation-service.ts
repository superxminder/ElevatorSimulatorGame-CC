/**
 * SimulationService
 * 连接 simulation-engine 和前端状态管理
 *
 * 功能：
 * 1. 创建和管理模拟实例
 * 2. 运行控制（开始、暂停、重置、步进）
 * 3. 获取模拟状态快照
 * 4. 与前端状态管理集成
 */

import {
  SimulationEngine,
  EnhancedSimulation,
  createSimulation,
  createEnhancedSimulation,
  createOfficeBuilding,
  type EnhancedSimulationConfig,
  type ElevatorPhysicsConfig,
  DEFAULT_ELEVATOR_PHYSICS_CONFIG,
} from '@elevator-simulator/simulation-engine';
import {
  defaultRegistry,
} from '@elevator-simulator/strategy-sdk';
import type { SimulationParams } from '../types/config';

export type SimulationMode = 'basic' | 'enhanced';

export interface SimulationServiceConfig {
  mode: SimulationMode;
  seed: string;
  floorCount: number;
  elevatorCount: number;
  elevatorCapacity: number;
  elevatorSpeed: number;
  doorOpenTime: number;
  passengerSpawnRate: 'low' | 'medium' | 'high';
  strategyName: string;
  maxSteps: number;
  // 时间配置
  startTimeMinutes: number;  // 模拟开始时间（从午夜开始的分钟数）
  endTimeMinutes: number;    // 模拟结束时间（从午夜开始的分钟数）
}

export class SimulationService {
  private engine: SimulationEngine | EnhancedSimulation | null = null;
  private config: SimulationServiceConfig | null = null;
  private snapshots: import('@elevator-simulator/simulation-engine').SimulationSnapshot[] = [];
  private isRunning = false;
  private intervalId: number | null = null;
  private playbackSpeed = 1;
  private onSnapshotCallback: ((snapshot: import('@elevator-simulator/simulation-engine').SimulationSnapshot) => void) | null = null;
  private onCompleteCallback: (() => void) | null = null;

  /**
   * 创建模拟实例
   */
  createSimulation(config: SimulationServiceConfig): SimulationEngine | EnhancedSimulation {
    this.config = config;
    this.snapshots = [];

    // 确保 maxSteps 不为 0（最低 10000 步作为保底）
    const safeMaxSteps = config.maxSteps > 0 ? config.maxSteps : 10000;
    if (config.maxSteps === 0) {
      console.warn('[SimulationService] maxSteps was 0, using fallback value:', safeMaxSteps);
    }

    if (config.mode === 'enhanced') {
      // 创建增强版模拟（使用 BuildingModel 和 PassengerFlow）
      const building = createOfficeBuilding();

      const elevatorConfigs: ElevatorPhysicsConfig[] = Array.from({ length: config.elevatorCount }, (_, i) =>
        ({
          ...DEFAULT_ELEVATOR_PHYSICS_CONFIG,
          id: `elevator-${i}`,
        })
      );

      const enhancedConfig: EnhancedSimulationConfig = {
        seed: config.seed,
        maxSteps: safeMaxSteps,
        building,
        elevatorConfigs,
        startTimeMinutes: config.startTimeMinutes, // 使用配置的开始时间
        endTimeMinutes: config.endTimeMinutes,     // 使用配置的结束时间
        timeStepMs: 100,
      };

      this.engine = createEnhancedSimulation(enhancedConfig);
    } else {
      // 创建基础模拟
      this.engine = createSimulation({
        seed: config.seed,
        floors: config.floorCount,
        elevatorCount: config.elevatorCount,
        maxSteps: safeMaxSteps,
      });
    }

    // 设置调度策略
    this.setStrategy(config.strategyName);

    return this.engine;
  }

  /**
   * 设置调度策略
   */
  setStrategy(strategyName: string): boolean {
    if (!this.engine) return false;

    const strategy = defaultRegistry.get(strategyName);
    if (!strategy) {
      console.warn(`Strategy "${strategyName}" not found, using default`);
      // 使用默认策略
      const defaultStrategy = defaultRegistry.get('nearest-elevator');
      if (defaultStrategy) {
        this.engine.setStrategy(defaultStrategy);
      }
      return false;
    }

    this.engine.setStrategy(strategy);
    return true;
  }

  /**
   * 获取所有可用的策略列表
   */
  getAvailableStrategies(): { name: string; displayName: string; description: string }[] {
    return [
      { name: 'nearest-elevator', displayName: '最近电梯优先', description: '将请求分配给最近的可用电梯' },
      { name: 'directional-grouping', displayName: '方向分组', description: '按方向分组处理请求' },
      { name: 'round-robin', displayName: '轮询调度', description: '轮流分配给各电梯' },
      { name: 'scan', displayName: 'SCAN扫描', description: '扫描算法，公平性高' },
      { name: 'sstf', displayName: '最短寻道优先', description: '优先处理距离最近的请求' },
      { name: 'zoned', displayName: '分区调度', description: '将楼层分区，每个电梯负责特定区域' },
    ];
  }

  /**
   * 开始模拟
   */
  start(
    onSnapshot?: (snapshot: import('@elevator-simulator/simulation-engine').SimulationSnapshot) => void,
    onComplete?: () => void
  ): void {
    if (!this.engine) {
      throw new Error('Simulation not created. Call createSimulation first.');
    }

    if (this.isRunning) return;

    this.isRunning = true;
    this.onSnapshotCallback = onSnapshot || null;
    this.onCompleteCallback = onComplete || null;

    // 使用 setInterval 实现自动播放
    const stepInterval = Math.max(16, Math.floor(100 / this.playbackSpeed)); // 最小16ms (约60fps)

    this.intervalId = window.setInterval(() => {
      this.step();
    }, stepInterval);
  }

  /**
   * 暂停模拟
   */
  pause(): void {
    this.isRunning = false;
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  /**
   * 重置模拟
   */
  reset(): void {
    this.pause();
    this.snapshots = [];
    if (this.engine) {
      this.engine.reset();
    }
  }

  /**
   * 单步执行
   */
  step(): boolean {
    if (!this.engine) return false;

    this.engine.step();
    const snapshot = this.engine.getSnapshot();
    this.snapshots.push(snapshot);

    // 通知回调
    this.onSnapshotCallback?.(snapshot);

    // 检查模拟是否自然结束（包括时间检查）
    if (this.isSimulationComplete(snapshot)) {
      this.pause();
      this.onCompleteCallback?.();
      return false;
    }

    // 检查是否已到达最大步数
    const currentTimestamp = this.engine.getTimestamp();
    if (this.config && currentTimestamp >= this.config.maxSteps) {
      console.log(`Simulation reached maxSteps: ${currentTimestamp} >= ${this.config.maxSteps}`);
      this.pause();
      this.onCompleteCallback?.();
      return false;
    }

    return true;
  }

  /**
   * 检查模拟是否完成
   */
  private isSimulationComplete(snapshot: import('@elevator-simulator/simulation-engine').SimulationSnapshot): boolean {
    // 检查是否到达结束时间（优先检查）
    if (this.config?.endTimeMinutes !== undefined) {
      // 计算当前模拟时间：每600步=1分钟（100ms步长）
      const stepsPerMinute = 600;
      const elapsedMinutes = snapshot.timestamp / stepsPerMinute;
      const currentTimeMinutes = (this.config.startTimeMinutes ?? 420) + elapsedMinutes;

      if (currentTimeMinutes >= this.config.endTimeMinutes) {
        return true; // 到达结束时间
      }
    }

    // 如果所有乘客都已完成且没有待处理的请求
    const hasPendingRequests = snapshot.building.pendingRequests.some(r => !r.assigned);
    const hasWaitingPassengers = snapshot.passengers.some(
      p => p.status === 'waiting' || p.status === 'boarding'
    );

    // 只有在没有结束时间配置时，才在乘客全部完成时结束
    if (this.config?.endTimeMinutes === undefined) {
      return (
        snapshot.stats.totalPassengers > 0 &&
        snapshot.stats.completedPassengers === snapshot.stats.totalPassengers &&
        !hasPendingRequests &&
        !hasWaitingPassengers
      );
    }

    return false;
  }

  /**
   * 运行完整的模拟（非实时模式）
   */
  runFullSimulation(): import('@elevator-simulator/simulation-engine').SimulationSnapshot[] {
    if (!this.engine) {
      throw new Error('Simulation not created. Call createSimulation first.');
    }

    this.snapshots = [];

    this.engine.run({
      onStep: (snapshot) => {
        this.snapshots.push(snapshot);
      },
    });

    return this.snapshots;
  }

  /**
   * 获取当前快照
   */
  getCurrentSnapshot(): import('@elevator-simulator/simulation-engine').SimulationSnapshot | null {
    if (!this.engine) return null;
    return this.engine.getSnapshot();
  }

  /**
   * 获取所有快照
   */
  getAllSnapshots(): import('@elevator-simulator/simulation-engine').SimulationSnapshot[] {
    return [...this.snapshots];
  }

  /**
   * 获取当前步数
   */
  getCurrentStep(): number {
    if (!this.engine) return 0;
    return this.engine.getTimestamp();
  }

  /**
   * 设置播放速度
   */
  setPlaybackSpeed(speed: number): void {
    this.playbackSpeed = Math.max(0.5, Math.min(10, speed));

    // 如果正在运行，重新启动以应用新速度
    if (this.isRunning) {
      this.pause();
      this.start(this.onSnapshotCallback || undefined, this.onCompleteCallback || undefined);
    }
  }

  /**
   * 获取播放速度
   */
  getPlaybackSpeed(): number {
    return this.playbackSpeed;
  }

  /**
   * 检查是否正在运行
   */
  isSimulationRunning(): boolean {
    return this.isRunning;
  }

  /**
   * 获取模拟引擎实例
   */
  getEngine(): SimulationEngine | EnhancedSimulation | null {
    return this.engine;
  }

  /**
   * 生成随机种子
   */
  static generateSeed(): string {
    return `sim-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 将前端配置转换为模拟配置
   */
  static createConfigFromParams(
    params: SimulationParams,
    options: {
      seed?: string;
      strategyName?: string;
      mode?: SimulationMode;
      maxSteps?: number;
    } = {}
  ): SimulationServiceConfig {
    // 计算所需的步数：每600步=1分钟（100ms步长）
    const startTime = params.startTimeMinutes ?? 420; // 默认 7:00 AM
    const endTime = params.endTimeMinutes ?? 600;     // 默认 10:00 AM
    const durationMinutes = Math.max(30, endTime - startTime); // 至少30分钟
    const stepsPerMinute = 600; // 60000ms / 100ms = 600 steps per minute
    const requiredSteps = durationMinutes * stepsPerMinute;

    // 确定maxSteps：
    // 1. 优先使用传入的options.maxSteps（如果大于0）
    // 2. 其次使用params.maxSteps（如果大于0）
    // 3. 最后自动计算（根据时间范围）
    const userMaxSteps = options.maxSteps || params.maxSteps || 0;
    const maxSteps = userMaxSteps > 0
      ? userMaxSteps
      : Math.max(requiredSteps + 6000, 10000); // 额外buffer

    return {
      mode: options.mode || 'enhanced',
      seed: options.seed || SimulationService.generateSeed(),
      floorCount: params.floorCount,
      elevatorCount: params.elevatorCount,
      elevatorCapacity: params.elevatorCapacity,
      elevatorSpeed: params.elevatorSpeed,
      doorOpenTime: params.doorOpenTime,
      passengerSpawnRate: params.passengerSpawnLevel,
      strategyName: options.strategyName || 'nearest-elevator',
      maxSteps: maxSteps,
      // 时间配置
      startTimeMinutes: startTime,
      endTimeMinutes: endTime,
    };
  }
}

// 单例实例
export const simulationService = new SimulationService();
