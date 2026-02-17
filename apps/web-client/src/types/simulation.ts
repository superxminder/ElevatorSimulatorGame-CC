/**
 * 模拟状态类型定义
 * 渲染层只读取模拟快照，不修改模拟状态
 *
 * 注意：这些类型与 @elevator-simulator/simulation-engine 导出的类型保持一致
 */

import type {
  SimulationSnapshot,
  RunningStats,
  BuildingState,
} from '@elevator-simulator/simulation-engine';

import type {
  Direction,
  ElevatorStatus,
  PassengerStatus,
  BuildingConfig,
} from '@elevator-simulator/shared-types';

// 重新导出引擎类型
export type {
  SimulationSnapshot,
  RunningStats,
  BuildingState,
  Direction,
  ElevatorStatus,
  PassengerStatus,
  BuildingConfig,
};

// 电梯快照类型
export interface ElevatorSnapshot {
  id: string;
  status: ElevatorStatus;
  position: number;
  direction: Direction;
  speed: number;
  targetFloors: number[];
  passengerCount: number;
  doorState: number;
}

// 乘客快照类型
export interface PassengerSnapshot {
  id: string;
  status: PassengerStatus;
  position: number;
  targetFloor: number;
  assignedElevatorId: string | null;
  waitTime: number;
  travelTime: number;
}

// 乘客状态（前端展示用）
export interface Passenger {
  id: string;
  sourceFloor: number;
  targetFloor: number;
  waitTime: number;
  travelTime: number;
  state: 'waiting' | 'boarding' | 'travelling' | 'arrived';
}

// 电梯状态（前端展示用）
export interface Elevator {
  id: string;
  currentFloor: number;
  targetFloor: number | null;
  passengers: Passenger[];
  state: 'idle' | 'moving_up' | 'moving_down' | 'opening' | 'open' | 'closing';
  doorOpenRatio: number; // 0-1，用于动画
}

// 楼层状态（前端展示用）
export interface Floor {
  floorNumber: number;
  waitingPassengers: Passenger[];
  hasUpRequest: boolean;
  hasDownRequest: boolean;
}

// 评分明细
export interface ScoreBreakdown {
  avgWaitTime: number;
  maxWaitTime: number;
  avgTravelTime: number;
  totalEnergyConsumption: number;
  passengerSatisfaction: number;
  totalScore: number;
}

// 模拟配置（前端展示用）
export interface SimulationDisplayConfig {
  floorCount: number;
  elevatorCount: number;
  elevatorCapacity: number;
  floorHeight: number; // 像素
  elevatorSpeed: number; // 楼层/秒
  doorOpenTime: number; // 秒
  passengerSpawnRate: number; // 每秒生成概率
}

// 策略信息
export interface StrategyInfo {
  name: string;
  displayName: string;
  description: string;
  category: 'basic' | 'advanced';
  complexity: 'simple' | 'medium' | 'complex';
}

// 模拟事件
export interface SimulationEvent {
  type: 'passenger_spawned' | 'elevator_assigned' | 'elevator_arrived' | 'passenger_boarded' | 'passenger_alighted' | 'request_completed';
  timestamp: number;
  data: Record<string, unknown>;
}

// 统计信息
export interface SimulationStatistics {
  totalPassengers: number;
  completedPassengers: number;
  averageWaitTime: number;
  averageTravelTime: number;
  maxWaitTime: number;
  maxTravelTime: number;
  totalEnergy: number;
}
