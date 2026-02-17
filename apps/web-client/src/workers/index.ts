/**
 * Web Workers Module
 * 导出Web Worker相关功能
 */

export {
  WorkerManager,
  workerManager,
  type SimulationProgress,
  type SimulationResult,
  type WorkerManagerOptions,
} from './worker-manager';

export type {
  SimulationWorkerConfig,
  WorkerMessage,
  WorkerResponse,
} from './simulation-worker';
