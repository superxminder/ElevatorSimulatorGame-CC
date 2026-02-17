import { create } from 'zustand';
import type { SimulationSnapshot, ScoreBreakdown } from '../types/simulation';
import {
  simulationService,
  type SimulationServiceConfig,
} from '../services';
import { logger } from '../utils/logger';
import { validateConfig } from '../utils/validation';
import { SnapshotManager } from '../utils/snapshot-compression';
import { performanceMonitor } from '../utils/performance-monitor';

/**
 * 模拟状态管理 Store
 * 负责管理模拟的运行状态、播放控制和快照数据
 * 与 SimulationService 集成，支持实时模拟
 * 包含自动恢复机制和内存管理
 */

// 内存管理常量
const MAX_HISTORY = 50; // 最大历史记录数
const MAX_SNAPSHOTS_IN_MEMORY = 4000; // 内存中最大快照数（清理后保留约80% = 3200）

export interface SimulationStore {
  // ========== 播放状态 ==========
  /** 是否正在运行 */
  isRunning: boolean;
  /** 当前步数 */
  currentStep: number;
  /** 播放速度 (0.5x, 1x, 2x, 5x, 10x) */
  playbackSpeed: number;
  /** 是否循环播放 */
  loopPlayback: boolean;
  /** 是否处于实时模拟模式 */
  isRealTimeMode: boolean;

  // ========== 数据 ==========
  /** 所有模拟快照 */
  snapshots: SimulationSnapshot[];
  /** 当前评分 */
  currentScore: ScoreBreakdown | null;
  /** 总步数 */
  totalSteps: number;
  /** 当前模拟配置 */
  currentConfig: SimulationServiceConfig | null;

  // ========== 内存管理 ==========
  /** 快照管理器 */
  snapshotManager: SnapshotManager;
  /** 评分历史 */
  scoreHistory: ScoreBreakdown[];

  // ========== 错误处理 ==========
  /** 当前错误信息 */
  error: string | null;
  /** 错误恢复计数 */
  recoveryAttempts: number;

  // ========== 播放控制 ==========
  /** 开始/继续模拟 */
  startSimulation: () => void;
  /** 暂停模拟 */
  pauseSimulation: () => void;
  /** 重置模拟到初始状态 */
  resetSimulation: () => void;
  /** 跳转到指定步数 */
  gotoStep: (step: number) => void;
  /** 前进/后退指定步数 */
  stepForward: (steps?: number) => void;
  stepBackward: (steps?: number) => void;
  /** 设置播放速度 */
  setPlaybackSpeed: (speed: number) => void;
  /** 设置循环播放 */
  setLoopPlayback: (loop: boolean) => void;

  // ========== 模拟控制 ==========
  /** 创建并启动新的模拟 */
  runSimulation: (config: SimulationServiceConfig) => void;
  /** 单步前进（实时模式） */
  stepForwardRealTime: () => void;
  /** 停止实时模拟 */
  stopSimulation: () => void;

  // ========== 数据加载 ==========
  /** 加载模拟结果（由外部模拟器传入） */
  loadSimulationResult: (snapshots: SimulationSnapshot[], score: ScoreBreakdown) => void;
  /** 清空数据 */
  clearSimulationData: () => void;

  // ========== 实时更新（用于连接实时模拟） ==========
  /** 添加新的快照（实时模式） */
  appendSnapshot: (snapshot: SimulationSnapshot) => void;
  /** 批量添加快照 */
  appendSnapshots: (snapshots: SimulationSnapshot[]) => void;
  /** 更新当前评分 */
  updateScore: (score: ScoreBreakdown) => void;
  /** 设置实时模式 */
  setRealTimeMode: (isRealTime: boolean) => void;

  // ========== 内存管理 ==========
  /** 添加评分到历史 */
  addToHistory: (result: ScoreBreakdown) => void;
  /** 清理旧快照 */
  clearOldSnapshots: () => void;
  /** 压缩快照 */
  compressSnapshots: () => void;
  /** 获取内存使用估计 */
  getMemoryUsage: () => number;

  // ========== 错误处理 ==========
  /** 清除错误 */
  clearError: () => void;
  /** 尝试恢复模拟 */
  attemptRecovery: () => void;
}

export const useSimulationStore = create<SimulationStore>((set, get) => ({
  // 初始状态
  isRunning: false,
  currentStep: 0,
  playbackSpeed: 1,
  loopPlayback: false,
  isRealTimeMode: false,
  snapshots: [],
  currentScore: null,
  totalSteps: 0,
  currentConfig: null,
  snapshotManager: new SnapshotManager({ maxSnapshots: MAX_SNAPSHOTS_IN_MEMORY }),
  scoreHistory: [],
  error: null,
  recoveryAttempts: 0,

  // 播放控制
  startSimulation: () => {
    const state = get();

    // 如果有错误，先清除
    if (state.error) {
      set({ error: null });
    }

    if (state.isRealTimeMode) {
      try {
        // 实时模式：启动 SimulationService
        simulationService.start(
          (snapshot) => {
            get().appendSnapshot(snapshot);
          },
          () => {
            // 模拟完成
            set({ isRunning: false });
            // 计算评分
            const score = calculateScore(get().snapshots);
            set({ currentScore: score });
            get().addToHistory(score);
            logger.info('Simulation completed successfully');
          }
        );
        set({ isRunning: true });
      } catch (error) {
        logger.error('Failed to start simulation', error as Error);
        set({
          error: '启动模拟失败: ' + (error instanceof Error ? error.message : '未知错误'),
          isRunning: false,
        });
      }
    } else {
      set({ isRunning: true });
    }
  },

  pauseSimulation: () => {
    try {
      simulationService.pause();
      set({ isRunning: false });
      logger.debug('Simulation paused');
    } catch (error) {
      logger.error('Failed to pause simulation', error as Error);
    }
  },

  resetSimulation: () => {
    try {
      simulationService.reset();

      // 清理内存
      const state = get();
      state.snapshotManager.clear();

      set({
        isRunning: false,
        currentStep: 0,
        snapshots: [],
        totalSteps: 0,
        error: null,
        recoveryAttempts: 0,
      });
      logger.info('Simulation reset');
    } catch (error) {
      logger.error('Failed to reset simulation', error as Error);
      set({
        error: '重置模拟失败: ' + (error instanceof Error ? error.message : '未知错误'),
      });
    }
  },

  gotoStep: (step: number) => {
    const { totalSteps } = get();
    const clampedStep = Math.max(0, Math.min(step, totalSteps - 1));
    set({ currentStep: clampedStep });
  },

  stepForward: (steps = 1) => {
    const { currentStep, totalSteps } = get();
    const newStep = Math.min(currentStep + steps, totalSteps - 1);
    set({ currentStep: newStep });
  },

  stepBackward: (steps = 1) => {
    const { currentStep } = get();
    const newStep = Math.max(currentStep - steps, 0);
    set({ currentStep: newStep });
  },

  setPlaybackSpeed: (speed: number) => {
    try {
      // 限制有效速度值
      const validSpeeds = [0.5, 1, 2, 5, 10];
      // 使用近似比较来处理浮点数
      const clampedSpeed = validSpeeds.find(s => Math.abs(s - speed) < 0.01) || 1;
      simulationService.setPlaybackSpeed(clampedSpeed);
      set({ playbackSpeed: clampedSpeed });
      logger.info(`Playback speed set to ${clampedSpeed}x`);
    } catch (error) {
      logger.error('Failed to set playback speed', error as Error);
    }
  },

  setLoopPlayback: (loop: boolean) => set({ loopPlayback: loop }),

  // 模拟控制
  runSimulation: (config: SimulationServiceConfig) => {
    // 验证配置
    const validation = validateConfig({
      floorCount: config.floorCount,
      elevatorCount: config.elevatorCount,
      elevatorCapacity: config.elevatorCapacity,
      elevatorSpeed: config.elevatorSpeed,
      doorOpenTime: config.doorOpenTime,
      maxSteps: config.maxSteps,
      seed: config.seed,
    });

    if (!validation.isValid) {
      const errorMsg = '配置验证失败: ' + validation.errors.join(', ');
      logger.error(errorMsg);
      set({ error: errorMsg });
      return;
    }

    try {
      // 清除之前的模拟
      simulationService.reset();

      // 清理旧快照
      const state = get();
      state.snapshotManager.clear();

      // 创建新模拟
      simulationService.createSimulation(config);

      // 清空快照并设置配置
      set({
        snapshots: [],
        totalSteps: 0,
        currentStep: 0,
        currentConfig: config,
        isRealTimeMode: true,
        isRunning: false,
        currentScore: null,
        error: null,
        recoveryAttempts: 0,
      });

      // 立即执行一步以获取初始状态
      simulationService.step();
      const initialSnapshot = simulationService.getCurrentSnapshot();
      if (initialSnapshot) {
        get().appendSnapshot(initialSnapshot);
        set({
          totalSteps: 1,
        });
      }

      // 自动开始模拟
      try {
        simulationService.start(
          (snapshot) => {
            get().appendSnapshot(snapshot);
          },
          () => {
            // 模拟完成
            set({ isRunning: false });
            // 计算评分
            const score = calculateScore(get().snapshots);
            set({ currentScore: score });
            get().addToHistory(score);
            logger.info('Simulation completed successfully');
          }
        );
        set({ isRunning: true });
        logger.info('Simulation created and started successfully', { config });
      } catch (error) {
        logger.error('Failed to start simulation', error as Error);
        set({
          error: '启动模拟失败: ' + (error instanceof Error ? error.message : '未知错误'),
          isRunning: false,
        });
      }
    } catch (error) {
      logger.error('Failed to create simulation', error as Error);
      set({
        error: '创建模拟失败: ' + (error instanceof Error ? error.message : '未知错误'),
      });
    }
  },

  stepForwardRealTime: () => {
    try {
      const success = simulationService.step();
      if (success) {
        const snapshot = simulationService.getCurrentSnapshot();
        if (snapshot) {
          get().appendSnapshot(snapshot);
          set((state) => ({
            totalSteps: state.totalSteps + 1,
            currentStep: state.totalSteps,
          }));
        }
      } else {
        // 模拟结束
        set({ isRunning: false });
        const score = calculateScore(get().snapshots);
        set({ currentScore: score });
        get().addToHistory(score);
        logger.info('Simulation completed');
      }
    } catch (error) {
      logger.error('Simulation step failed', error as Error);
      // 尝试恢复
      get().attemptRecovery();
    }
  },

  stopSimulation: () => {
    try {
      simulationService.pause();
      set({ isRunning: false, isRealTimeMode: false });
      logger.debug('Simulation stopped');
    } catch (error) {
      logger.error('Failed to stop simulation', error as Error);
    }
  },

  // 数据加载
  loadSimulationResult: (snapshots: SimulationSnapshot[], score: ScoreBreakdown) => {
    // 使用快照管理器管理内存
    const state = get();
    state.snapshotManager.clear();
    state.snapshotManager.addSnapshots(snapshots);

    set({
      snapshots: state.snapshotManager.getAllSnapshots(),
      currentScore: score,
      totalSteps: snapshots.length,
      currentStep: 0,
      isRunning: false,
      isRealTimeMode: false,
      error: null,
    });

    get().addToHistory(score);
    logger.info('Simulation result loaded', { snapshotCount: snapshots.length });
  },

  clearSimulationData: () => {
    const state = get();
    state.snapshotManager.clear();

    set({
      snapshots: [],
      currentScore: null,
      totalSteps: 0,
      currentStep: 0,
      isRunning: false,
      isRealTimeMode: false,
      currentConfig: null,
      error: null,
      recoveryAttempts: 0,
      scoreHistory: [],
    });
  },

  // 实时更新
  appendSnapshot: (snapshot: SimulationSnapshot) => {
    const state = get();

    // 添加到快照管理器
    state.snapshotManager.addSnapshot(snapshot);

    // 检查是否需要清理旧快照（当超过最大限制时）
    let deletedCount = 0;
    if (state.snapshotManager.getCount() > MAX_SNAPSHOTS_IN_MEMORY) {
      deletedCount = state.snapshotManager.compressOldSnapshots();
      if (deletedCount > 0) {
        logger.info(`Deleted ${deletedCount} old snapshots, remaining: ${state.snapshotManager.getCount()}`);
      }
    }

    // 更新状态
    set((state) => {
      const newSnapshots = state.snapshotManager.getAllSnapshots();
      // 确保 currentStep 指向有效位置（最后一条）
      const newCurrentStep = Math.max(0, newSnapshots.length - 1);
      return {
        snapshots: newSnapshots,
        totalSteps: state.totalSteps + 1,
        currentStep: newCurrentStep,
      };
    });

    // 记录模拟速度
    performanceMonitor.recordSimulationStep(snapshot.timestamp);
  },

  appendSnapshots: (snapshots: SimulationSnapshot[]) => {
    const state = get();

    // 批量添加到快照管理器
    state.snapshotManager.addSnapshots(snapshots);

    set((state) => {
      const newSnapshots = state.snapshotManager.getAllSnapshots();
      return {
        snapshots: newSnapshots,
        totalSteps: state.totalSteps + snapshots.length,
        currentStep: Math.max(0, newSnapshots.length - 1),
      };
    });

    if (snapshots.length > 0) {
      performanceMonitor.recordSimulationStep(snapshots[snapshots.length - 1].timestamp);
    }
  },

  updateScore: (score: ScoreBreakdown) => set({ currentScore: score }),

  setRealTimeMode: (isRealTime: boolean) => set({ isRealTimeMode: isRealTime }),

  // 内存管理
  addToHistory: (result: ScoreBreakdown) => {
    set((state) => {
      const newHistory = [result, ...state.scoreHistory];
      if (newHistory.length > MAX_HISTORY) {
        newHistory.pop(); // 移除最旧的
      }
      return { scoreHistory: newHistory };
    });
  },

  clearOldSnapshots: () => {
    const state = get();
    const currentStep = state.currentStep;

    // 只保留当前播放需要的快照（前后各保留一些缓冲）
    const bufferSize = 100;
    const startIdx = Math.max(0, currentStep - bufferSize);
    const endIdx = Math.min(state.snapshots.length, currentStep + bufferSize);

    // 清理快照管理器中的旧数据
    // 注意：这里只是示例，实际实现可能需要更复杂的逻辑
    logger.debug('Clearing old snapshots', { startIdx, endIdx });
  },

  compressSnapshots: () => {
    const state = get();
    const compressed = state.snapshotManager.export();
    logger.info('Snapshots compressed', {
      count: compressed.count,
      memoryEstimate: state.snapshotManager.getMemoryEstimate(),
    });
  },

  getMemoryUsage: () => {
    const state = get();
    return state.snapshotManager.getMemoryEstimate();
  },

  // 错误处理
  clearError: () => set({ error: null }),

  attemptRecovery: () => {
    const state = get();
    const maxRecoveryAttempts = 3;

    if (state.recoveryAttempts >= maxRecoveryAttempts) {
      logger.error('Max recovery attempts reached, giving up');
      set({
        error: '模拟运行失败，已达到最大重试次数，请检查配置后重试',
        isRunning: false,
      });
      return;
    }

    const newAttempts = state.recoveryAttempts + 1;
    logger.warn(`Attempting recovery (${newAttempts}/${maxRecoveryAttempts})...`);

    // 重置模拟状态
    try {
      simulationService.reset();
      state.snapshotManager.clear();

      set({
        snapshots: [],
        totalSteps: 0,
        currentStep: 0,
        isRunning: false,
        recoveryAttempts: newAttempts,
        error: `模拟运行失败，正在尝试恢复 (${newAttempts}/${maxRecoveryAttempts})...`,
      });

      // 如果有配置，尝试重新创建模拟
      if (state.currentConfig) {
        setTimeout(() => {
          try {
            get().runSimulation(state.currentConfig!);
            set({ error: null });
            logger.info('Recovery successful');
          } catch (error) {
            logger.error('Recovery failed', error as Error);
            set({
              error: '恢复失败: ' + (error instanceof Error ? error.message : '未知错误'),
            });
          }
        }, 1000);
      }
    } catch (error) {
      logger.error('Recovery failed', error as Error);
      set({
        error: '恢复失败: ' + (error instanceof Error ? error.message : '未知错误'),
        isRunning: false,
      });
    }
  },
}));

/**
 * 计算评分
 */
function calculateScore(snapshots: SimulationSnapshot[]): ScoreBreakdown {
  if (snapshots.length === 0) {
    return {
      avgWaitTime: 0,
      maxWaitTime: 0,
      avgTravelTime: 0,
      totalEnergyConsumption: 0,
      passengerSatisfaction: 0,
      totalScore: 0,
    };
  }

  const finalSnapshot = snapshots[snapshots.length - 1];
  const stats = finalSnapshot.stats;

  // 计算满意度（基于等待时间和行程时间）
  const waitScore = Math.max(0, 100 - stats.averageWaitTime * 2);
  const travelScore = Math.max(0, 100 - stats.averageTravelTime);
  const satisfaction = (waitScore + travelScore) / 2;

  // 计算总分
  const totalScore = Math.round(
    (waitScore * 0.4 + travelScore * 0.4 + (100 - stats.totalEnergy / 100) * 0.2)
  );

  return {
    avgWaitTime: Math.round(stats.averageWaitTime * 10) / 10,
    maxWaitTime: stats.maxWaitTime,
    avgTravelTime: Math.round(stats.averageTravelTime * 10) / 10,
    totalEnergyConsumption: Math.round(stats.totalEnergy * 10) / 10,
    passengerSatisfaction: Math.round(satisfaction * 10) / 10,
    totalScore: Math.max(0, Math.min(100, totalScore)),
  };
}
