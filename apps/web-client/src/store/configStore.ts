import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  VisualConfig,
  SimulationParams,
  AlgorithmConfig,
  ThemeConfig,
  AlgorithmType,
  ThemeType,
} from '../types/config';
import { SimulationService } from '../services';

/**
 * 配置状态管理 Store
 * UI参数与模拟逻辑分离存储
 * 动画不影响模拟逻辑
 */

export interface ConfigStore {
  // ========== 可视化配置 ==========
  visual: VisualConfig;
  updateVisualConfig: (config: Partial<VisualConfig>) => void;
  resetVisualConfig: () => void;

  // ========== 模拟参数配置 ==========
  simulation: SimulationParams;
  updateSimulationConfig: (config: Partial<SimulationParams>) => void;
  resetSimulationConfig: () => void;

  // ========== 算法配置 ==========
  algorithm: AlgorithmConfig;
  setAlgorithmType: (type: AlgorithmType) => void;
  setCustomAlgorithmCode: (code: string) => void;

  // ========== 主题配置 ==========
  theme: ThemeConfig;
  setTheme: (theme: ThemeType) => void;

  // ========== 重置所有配置 ==========
  resetAllConfig: () => void;

  // ========== 生成模拟配置 ==========
  generateSimulationConfig: () => ReturnType<typeof SimulationService.createConfigFromParams>;
}

// 默认可视化配置
const defaultVisualConfig: VisualConfig = {
  canvasWidth: 1200,
  canvasHeight: 800,
  floorHeight: 80,
  elevatorWidth: 60,
  elevatorGap: 20,
  shaftWidth: 80,
  backgroundColor: '#f5f5f5',
  floorColor: '#ffffff',
  floorBorderColor: '#e0e0e0',
  elevatorColor: '#4a90d9',
  elevatorBorderColor: '#2c5aa0',
  doorColor: '#87ceeb',
  passengerColor: '#ff6b6b',
  animationSmoothing: true,
  frameRate: 60,
};

// 默认模拟参数配置
const defaultSimulationConfig: SimulationParams = {
  floorCount: 10,
  elevatorCount: 2,
  elevatorCapacity: 8,
  elevatorSpeed: 2,
  doorOpenTime: 2,
  doorOperationTime: 1,
  passengerSpawnRate: 0.5,
  maxPassengers: 100,
  // 时间配置：默认早上 7:00 到 10:00
  startTimeMinutes: 420,  // 7:00 AM
  endTimeMinutes: 600,    // 10:00 AM
  waitTimeWeight: 0.4,
  travelTimeWeight: 0.4,
  energyWeight: 0.2,
  seed: undefined,
  maxSteps: 0, // 0 表示自动计算（根据开始和结束时间）
  passengerSpawnLevel: 'medium',
};

// 默认算法配置
const defaultAlgorithmConfig: AlgorithmConfig = {
  type: 'scan',
};

// 默认主题配置
const defaultThemeConfig: ThemeConfig = {
  type: 'light',
};

export const useConfigStore = create<ConfigStore>()(
  persist(
    (set, get) => ({
      // 初始状态
      visual: { ...defaultVisualConfig },
      simulation: { ...defaultSimulationConfig },
      algorithm: { ...defaultAlgorithmConfig },
      theme: { ...defaultThemeConfig },

      // 可视化配置操作
      updateVisualConfig: (config: Partial<VisualConfig>) =>
        set((state) => ({
          visual: { ...state.visual, ...config },
        })),

      resetVisualConfig: () =>
        set({
          visual: { ...defaultVisualConfig },
        }),

      // 模拟参数配置操作
      updateSimulationConfig: (config: Partial<SimulationParams>) =>
        set((state) => ({
          simulation: { ...state.simulation, ...config },
        })),

      resetSimulationConfig: () =>
        set({
          simulation: { ...defaultSimulationConfig },
        }),

      // 算法配置操作
      setAlgorithmType: (type: AlgorithmType) =>
        set((state) => ({
          algorithm: { ...state.algorithm, type },
        })),

      setCustomAlgorithmCode: (code: string) =>
        set((state) => ({
          algorithm: { ...state.algorithm, customCode: code },
        })),

      // 主题配置操作
      setTheme: (theme: ThemeType) =>
        set({
          theme: { type: theme },
        }),

      // 重置所有配置
      resetAllConfig: () =>
        set({
          visual: { ...defaultVisualConfig },
          simulation: { ...defaultSimulationConfig },
          algorithm: { ...defaultAlgorithmConfig },
          theme: { ...defaultThemeConfig },
        }),

      // 生成模拟配置
      generateSimulationConfig: () => {
        const state = get();
        return SimulationService.createConfigFromParams(
          state.simulation,
          {
            seed: state.simulation.seed,
            strategyName: state.algorithm.type === 'custom' ? 'nearest-elevator' : state.algorithm.type,
            mode: 'enhanced',
            maxSteps: state.simulation.maxSteps,
          }
        );
      },
    }),
    {
      name: 'elevator-simulator-config',
      partialize: (state) => ({
        visual: state.visual,
        simulation: state.simulation,
        algorithm: state.algorithm,
        theme: state.theme,
      }),
    }
  )
);
