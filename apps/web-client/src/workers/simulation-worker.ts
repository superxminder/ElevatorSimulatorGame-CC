/**
 * Simulation Web Worker
 * 在后台线程运行模拟计算，避免阻塞主线程
 *
 * 功能：
 * 1. 接收模拟配置并运行模拟
 * 2. 分块发送快照避免内存问题
 * 3. 支持暂停/继续/取消操作
 * 4. 实时进度报告
 */

import {
  SimulationEngine,
  EnhancedSimulation,
  createSimulation,
  createEnhancedSimulation,
  createOfficeBuilding,
  type ElevatorPhysicsConfig,
  DEFAULT_ELEVATOR_PHYSICS_CONFIG,
} from '@elevator-simulator/simulation-engine';
import { defaultRegistry } from '@elevator-simulator/strategy-sdk';
import type { SimulationSnapshot } from '@elevator-simulator/simulation-engine';

// ============================================================================
// Types
// ============================================================================

export type SimulationMode = 'basic' | 'enhanced';

export interface SimulationWorkerConfig {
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
  startTimeMinutes: number;  // 模拟开始时间（从午夜开始的分钟数）
  endTimeMinutes: number;    // 模拟结束时间（从午夜开始的分钟数）
}

export interface WorkerMessage {
  type: 'RUN' | 'PAUSE' | 'RESUME' | 'CANCEL' | 'STEP';
  config?: SimulationWorkerConfig;
  chunkSize?: number;
}

export interface WorkerResponse {
  type: 'READY' | 'PROGRESS' | 'COMPLETE' | 'ERROR' | 'SNAPSHOT' | 'PAUSED' | 'CANCELLED';
  snapshots?: SimulationSnapshot[];
  progress?: number;
  currentStep?: number;
  totalSteps?: number;
  error?: string;
  stats?: {
    totalPassengers: number;
    completedPassengers: number;
    averageWaitTime: number;
    totalEnergy: number;
  };
}

// ============================================================================
// Worker State
// ============================================================================

class SimulationWorker {
  private engine: SimulationEngine | EnhancedSimulation | null = null;
  private config: SimulationWorkerConfig | null = null;
  private isRunning = false;
  private isPaused = false;
  private shouldCancel = false;
  private snapshots: SimulationSnapshot[] = [];
  private currentStep = 0;
  private chunkSize = 100;
  private lastChunkSent = 0;

  /**
   * 处理主线程消息
   */
  handleMessage(message: WorkerMessage): void {
    switch (message.type) {
      case 'RUN':
        if (message.config) {
          this.chunkSize = message.chunkSize || 100;
          this.runSimulation(message.config);
        }
        break;
      case 'PAUSE':
        this.pauseSimulation();
        break;
      case 'RESUME':
        this.resumeSimulation();
        break;
      case 'CANCEL':
        this.cancelSimulation();
        break;
      case 'STEP':
        this.stepSimulation();
        break;
    }
  }

  /**
   * 运行模拟
   */
  private async runSimulation(config: SimulationWorkerConfig): Promise<void> {
    try {
      this.config = config;
      this.snapshots = [];
      this.currentStep = 0;
      this.lastChunkSent = 0;
      this.shouldCancel = false;
      this.isPaused = false;

      // 创建模拟引擎
      this.engine = this.createEngine(config);

      // 设置策略
      this.setStrategy(config.strategyName);

      this.isRunning = true;

      // 运行模拟循环
      await this.runSimulationLoop();
    } catch (error) {
      this.postError(error instanceof Error ? error.message : String(error));
    }
  }

  /**
   * 创建模拟引擎
   */
  private createEngine(config: SimulationWorkerConfig): SimulationEngine | EnhancedSimulation {
    if (config.mode === 'enhanced') {
      const building = createOfficeBuilding();

      const elevatorConfigs: ElevatorPhysicsConfig[] = Array.from({ length: config.elevatorCount }, (_, i) =>
        ({
          ...DEFAULT_ELEVATOR_PHYSICS_CONFIG,
          id: `elevator-${i}`,
        })
      );

      return createEnhancedSimulation({
        seed: config.seed,
        maxSteps: config.maxSteps,
        building,
        elevatorConfigs,
        startTimeMinutes: config.startTimeMinutes, // 使用配置的开始时间
        endTimeMinutes: config.endTimeMinutes,     // 使用配置的结束时间
        timeStepMs: 100,
      });
    } else {
      return createSimulation({
        seed: config.seed,
        floors: config.floorCount,
        elevatorCount: config.elevatorCount,
        maxSteps: config.maxSteps,
      });
    }
  }

  /**
   * 设置调度策略
   */
  private setStrategy(strategyName: string): void {
    if (!this.engine) return;

    const strategy = defaultRegistry.get(strategyName);
    if (strategy) {
      this.engine.setStrategy(strategy);
    } else {
      // 使用默认策略
      const defaultStrategy = defaultRegistry.get('nearest-elevator');
      if (defaultStrategy) {
        this.engine.setStrategy(defaultStrategy);
      }
    }
  }

  /**
   * 运行模拟循环（分片执行避免阻塞）
   */
  private async runSimulationLoop(): Promise<void> {
    if (!this.engine || !this.config) return;

    const batchSize = 10; // 每批处理的步数
    let batchCount = 0;

    while (this.isRunning && !this.shouldCancel) {
      // 检查暂停状态
      if (this.isPaused) {
        await this.sleep(16); // 约60fps检查一次
        continue;
      }

      // 批量执行步数
      for (let i = 0; i < batchSize; i++) {
        if (this.shouldCancel || this.isPaused) break;

        // 检查是否到达最大步数
        if (this.currentStep >= this.config.maxSteps) {
          this.finishSimulation();
          return;
        }

        // 执行一步
        this.engine.step();
        const snapshot = this.engine.getSnapshot();
        this.snapshots.push(snapshot);
        this.currentStep++;

        // 检查模拟是否自然结束
        if (this.isSimulationComplete(snapshot)) {
          this.finishSimulation();
          return;
        }
      }

      batchCount++;

      // 每处理一定批次后，发送进度并让出时间片
      if (batchCount >= 5) {
        this.sendProgress();
        batchCount = 0;
        await this.yieldToMainThread();
      }

      // 检查是否需要发送快照块
      if (this.snapshots.length - this.lastChunkSent >= this.chunkSize) {
        this.sendSnapshotChunk();
      }
    }

    // 模拟被取消
    if (this.shouldCancel) {
      this.postMessage({ type: 'CANCELLED' });
      this.reset();
    }
  }

  /**
   * 单步执行
   */
  private stepSimulation(): void {
    if (!this.engine || this.shouldCancel) return;

    try {
      this.engine.step();
      const snapshot = this.engine.getSnapshot();
      this.snapshots.push(snapshot);
      this.currentStep++;

      this.postMessage({
        type: 'SNAPSHOT',
        snapshots: [snapshot],
        currentStep: this.currentStep,
      });

      if (this.isSimulationComplete(snapshot) || this.currentStep >= (this.config?.maxSteps || Infinity)) {
        this.finishSimulation();
      }
    } catch (error) {
      this.postError(error instanceof Error ? error.message : String(error));
    }
  }

  /**
   * 暂停模拟
   */
  private pauseSimulation(): void {
    this.isPaused = true;
    this.postMessage({ type: 'PAUSED', currentStep: this.currentStep });
  }

  /**
   * 继续模拟
   */
  private resumeSimulation(): void {
    this.isPaused = false;
    // 继续运行循环
    this.runSimulationLoop();
  }

  /**
   * 取消模拟
   */
  private cancelSimulation(): void {
    this.shouldCancel = true;
    this.isRunning = false;
  }

  /**
   * 完成模拟
   */
  private finishSimulation(): void {
    this.isRunning = false;

    // 发送剩余的快照
    if (this.snapshots.length > this.lastChunkSent) {
      this.sendSnapshotChunk();
    }

    // 发送完成消息
    const finalSnapshot = this.snapshots[this.snapshots.length - 1];
    this.postMessage({
      type: 'COMPLETE',
      totalSteps: this.currentStep,
      stats: finalSnapshot ? {
        totalPassengers: finalSnapshot.stats.totalPassengers,
        completedPassengers: finalSnapshot.stats.completedPassengers,
        averageWaitTime: finalSnapshot.stats.averageWaitTime,
        totalEnergy: finalSnapshot.stats.totalEnergy,
      } : undefined,
    });

    this.reset();
  }

  /**
   * 发送进度更新
   */
  private sendProgress(): void {
    if (!this.config) return;

    const progress = Math.min(1, this.currentStep / this.config.maxSteps);
    this.postMessage({
      type: 'PROGRESS',
      progress,
      currentStep: this.currentStep,
      totalSteps: this.config.maxSteps,
    });
  }

  /**
   * 发送快照块
   */
  private sendSnapshotChunk(): void {
    const chunk = this.snapshots.slice(this.lastChunkSent, this.lastChunkSent + this.chunkSize);
    this.lastChunkSent += chunk.length;

    this.postMessage({
      type: 'PROGRESS',
      snapshots: chunk,
      progress: this.config ? this.currentStep / this.config.maxSteps : 0,
      currentStep: this.currentStep,
    });
  }

  /**
   * 检查模拟是否完成
   */
  private isSimulationComplete(snapshot: SimulationSnapshot): boolean {
    const hasPendingRequests = snapshot.building.pendingRequests.some(r => !r.assigned);
    const hasWaitingPassengers = snapshot.passengers.some(
      p => p.status === 'waiting' || p.status === 'boarding'
    );

    return (
      snapshot.stats.totalPassengers > 0 &&
      snapshot.stats.completedPassengers === snapshot.stats.totalPassengers &&
      !hasPendingRequests &&
      !hasWaitingPassengers
    );
  }

  /**
   * 重置状态
   */
  private reset(): void {
    this.engine = null;
    this.config = null;
    this.snapshots = [];
    this.currentStep = 0;
    this.lastChunkSent = 0;
    this.isRunning = false;
    this.isPaused = false;
    this.shouldCancel = false;
  }

  /**
   * 让出时间片给主线程
   */
  private yieldToMainThread(): Promise<void> {
    return new Promise(resolve => {
      setTimeout(resolve, 0);
    });
  }

  /**
   * 休眠指定时间
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 发送消息到主线程
   */
  private postMessage(response: WorkerResponse): void {
    self.postMessage(response);
  }

  /**
   * 发送错误消息
   */
  private postError(error: string): void {
    this.postMessage({ type: 'ERROR', error });
    this.reset();
  }
}

// ============================================================================
// Worker Initialization
// ============================================================================

const worker = new SimulationWorker();

self.onmessage = (e: MessageEvent<WorkerMessage>) => {
  worker.handleMessage(e.data);
};

// 通知主线程Worker已就绪
self.postMessage({ type: 'READY' } as WorkerResponse);
