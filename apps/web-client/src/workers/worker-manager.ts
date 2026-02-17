/**
 * Web Worker Manager
 * 管理模拟Web Worker，提供简单的接口给主线程使用
 *
 * 功能：
 * 1. 创建和管理Worker实例
 * 2. 处理Worker消息
 * 3. 提供Promise化的接口
 * 4. 支持进度回调
 */

import type { SimulationSnapshot } from '@elevator-simulator/simulation-engine';
import type {
  SimulationWorkerConfig,
  WorkerMessage,
  WorkerResponse,
} from './simulation-worker';

export interface SimulationProgress {
  currentStep: number;
  totalSteps: number;
  progress: number;
  snapshots: SimulationSnapshot[];
}

export interface SimulationResult {
  snapshots: SimulationSnapshot[];
  totalSteps: number;
  stats?: {
    totalPassengers: number;
    completedPassengers: number;
    averageWaitTime: number;
    totalEnergy: number;
  };
}

export interface WorkerManagerOptions {
  onProgress?: (progress: SimulationProgress) => void;
  onSnapshot?: (snapshot: SimulationSnapshot) => void;
  chunkSize?: number;
}

export class WorkerManager {
  private worker: Worker | null = null;
  private pendingSnapshots: SimulationSnapshot[] = [];
  private isRunning = false;
  private resolvePromise: ((result: SimulationResult) => void) | null = null;
  private rejectPromise: ((error: Error) => void) | null = null;
  private options: WorkerManagerOptions = {};

  /**
   * 检查是否支持Web Worker
   */
  static isSupported(): boolean {
    return typeof Worker !== 'undefined';
  }

  /**
   * 运行模拟
   */
  async runSimulation(
    config: SimulationWorkerConfig,
    options: WorkerManagerOptions = {}
  ): Promise<SimulationResult> {
    if (this.isRunning) {
      throw new Error('Simulation already running');
    }

    this.options = options;
    this.pendingSnapshots = [];
    this.isRunning = true;

    return new Promise((resolve, reject) => {
      this.resolvePromise = resolve;
      this.rejectPromise = reject;

      try {
        // 创建Worker
        this.createWorker();

        // 发送运行命令
        const message: WorkerMessage = {
          type: 'RUN',
          config,
          chunkSize: options.chunkSize || 100,
        };

        this.worker?.postMessage(message);
      } catch (error) {
        this.cleanup();
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  /**
   * 暂停模拟
   */
  pause(): void {
    if (!this.isRunning || !this.worker) return;

    const message: WorkerMessage = { type: 'PAUSE' };
    this.worker.postMessage(message);
  }

  /**
   * 继续模拟
   */
  resume(): void {
    if (!this.isRunning || !this.worker) return;

    const message: WorkerMessage = { type: 'RESUME' };
    this.worker.postMessage(message);
  }

  /**
   * 取消模拟
   */
  cancel(): void {
    if (!this.worker) return;

    const message: WorkerMessage = { type: 'CANCEL' };
    this.worker.postMessage(message);
    this.cleanup();
  }

  /**
   * 单步执行
   */
  step(): void {
    if (!this.worker) return;

    const message: WorkerMessage = { type: 'STEP' };
    this.worker.postMessage(message);
  }

  /**
   * 创建Worker实例
   */
  private createWorker(): void {
    // 使用Vite的worker导入方式
    this.worker = new Worker(
      new URL('./simulation-worker.ts', import.meta.url),
      { type: 'module' }
    );

    this.worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
      this.handleWorkerMessage(e.data);
    };

    this.worker.onerror = (error) => {
      this.handleWorkerError(error);
    };

    this.worker.onmessageerror = (error) => {
      this.handleWorkerError(error);
    };
  }

  /**
   * 处理Worker消息
   */
  private handleWorkerMessage(response: WorkerResponse): void {
    switch (response.type) {
      case 'PROGRESS':
        this.handleProgress(response);
        break;
      case 'COMPLETE':
        this.handleComplete(response);
        break;
      case 'ERROR':
        this.handleError(response.error || 'Unknown error');
        break;
      case 'PAUSED':
        // 暂停状态已更新
        break;
      case 'CANCELLED':
        this.cleanup();
        break;
      case 'SNAPSHOT':
        this.handleSnapshot(response);
        break;
    }
  }

  /**
   * 处理进度更新
   */
  private handleProgress(response: WorkerResponse): void {
    if (response.snapshots) {
      this.pendingSnapshots.push(...response.snapshots);
    }

    if (this.options.onProgress) {
      this.options.onProgress({
        currentStep: response.currentStep || 0,
        totalSteps: response.totalSteps || 0,
        progress: response.progress || 0,
        snapshots: response.snapshots || [],
      });
    }

    if (this.options.onSnapshot && response.snapshots) {
      for (const snapshot of response.snapshots) {
        this.options.onSnapshot(snapshot);
      }
    }
  }

  /**
   * 处理单步快照
   */
  private handleSnapshot(response: WorkerResponse): void {
    if (response.snapshots && this.options.onSnapshot) {
      for (const snapshot of response.snapshots) {
        this.options.onSnapshot(snapshot);
      }
    }
  }

  /**
   * 处理完成
   */
  private handleComplete(response: WorkerResponse): void {
    const result: SimulationResult = {
      snapshots: this.pendingSnapshots,
      totalSteps: response.totalSteps || 0,
      stats: response.stats,
    };

    this.cleanup();
    this.resolvePromise?.(result);
  }

  /**
   * 处理错误
   */
  private handleError(error: string): void {
    this.cleanup();
    this.rejectPromise?.(new Error(error));
  }

  /**
   * 处理Worker错误
   */
  private handleWorkerError(error: ErrorEvent | MessageEvent): void {
    const errorMessage = error instanceof ErrorEvent ? error.message : 'Worker error';
    this.handleError(errorMessage);
  }

  /**
   * 清理资源
   */
  private cleanup(): void {
    this.isRunning = false;

    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }

    this.resolvePromise = null;
    this.rejectPromise = null;
    this.options = {};
  }

  /**
   * 检查是否正在运行
   */
  isSimulationRunning(): boolean {
    return this.isRunning;
  }

  /**
   * 获取已收集的快照数量
   */
  getSnapshotCount(): number {
    return this.pendingSnapshots.length;
  }

  /**
   * 获取所有待处理的快照
   */
  getPendingSnapshots(): SimulationSnapshot[] {
    return [...this.pendingSnapshots];
  }

  /**
   * 清除待处理快照
   */
  clearPendingSnapshots(): void {
    this.pendingSnapshots = [];
  }
}

// 单例实例
export const workerManager = new WorkerManager();

// 导出类型
export type { SimulationWorkerConfig };
