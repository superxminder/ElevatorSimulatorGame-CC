/**
 * Snapshot Compression Utilities
 * 快照压缩工具，用于减少内存占用和传输数据量
 *
 * 功能：
 * 1. 差分压缩 - 只存储变化的部分
 * 2. 关键帧保留 - 保留关键帧用于快速跳转
 * 3. 内存管理 - 限制最大快照数量
 */

import type {
  SimulationSnapshot,
  ElevatorSnapshot,
  PassengerSnapshot,
} from '@elevator-simulator/simulation-engine';

// ============================================================================
// Types
// ============================================================================

export interface CompressedSnapshot {
  timestamp: number;
  isKeyFrame: boolean;
  elevatorDeltas: ElevatorDelta[];
  passengerDeltas: PassengerDelta[];
  statsDelta?: Partial<SimulationSnapshot['stats']>;
}

interface ElevatorDelta {
  index: number;
  position?: number;
  doorState?: number;
  status?: ElevatorSnapshot['status'];
  direction?: ElevatorSnapshot['direction'];
  passengerCount?: number;
  targetFloors?: number[];
}

interface PassengerDelta {
  id: string;
  status?: PassengerSnapshot['status'];
  position?: number;
  waitTime?: number;
  travelTime?: number;
  assignedElevatorId?: string | null;
}

export interface CompressionOptions {
  keyFrameInterval: number; // 关键帧间隔
  maxSnapshots: number; // 最大快照数量
  compressionThreshold: number; // 压缩阈值（变化比例低于此值时压缩）
}

export const DEFAULT_COMPRESSION_OPTIONS: CompressionOptions = {
  keyFrameInterval: 60, // 每60帧一个关键帧
  maxSnapshots: 10000,
  compressionThreshold: 0.1,
};

// ============================================================================
// Delta Compression
// ============================================================================

/**
 * 计算两个快照之间的差异
 */
export function computeDelta(
  prev: SimulationSnapshot,
  curr: SimulationSnapshot
): CompressedSnapshot {
  const elevatorDeltas: ElevatorDelta[] = [];
  const passengerDeltas: PassengerDelta[] = [];

  // 计算电梯差异
  curr.elevators.forEach((elevator, index) => {
    const prevElevator = prev.elevators[index];
    if (!prevElevator) return;

    const delta: ElevatorDelta = { index };
    let hasChanges = false;

    if (elevator.position !== prevElevator.position) {
      delta.position = elevator.position;
      hasChanges = true;
    }
    if (elevator.doorState !== prevElevator.doorState) {
      delta.doorState = elevator.doorState;
      hasChanges = true;
    }
    if (elevator.status !== prevElevator.status) {
      delta.status = elevator.status;
      hasChanges = true;
    }
    if (elevator.direction !== prevElevator.direction) {
      delta.direction = elevator.direction;
      hasChanges = true;
    }
    if (elevator.passengerCount !== prevElevator.passengerCount) {
      delta.passengerCount = elevator.passengerCount;
      hasChanges = true;
    }
    if (
      JSON.stringify(elevator.targetFloors) !== JSON.stringify(prevElevator.targetFloors)
    ) {
      delta.targetFloors = elevator.targetFloors;
      hasChanges = true;
    }

    if (hasChanges) {
      elevatorDeltas.push(delta);
    }
  });

  // 计算乘客差异
  const prevPassengerMap = new Map(prev.passengers.map((p) => [p.id, p]));

  curr.passengers.forEach((passenger) => {
    const prevPassenger = prevPassengerMap.get(passenger.id);

    if (!prevPassenger) {
      // 新乘客
      passengerDeltas.push({
        id: passenger.id,
        status: passenger.status,
        position: passenger.position,
        waitTime: passenger.waitTime,
        travelTime: passenger.travelTime,
        assignedElevatorId: passenger.assignedElevatorId,
      });
    } else {
      // 检查变化
      const delta: PassengerDelta = { id: passenger.id };
      let hasChanges = false;

      if (passenger.status !== prevPassenger.status) {
        delta.status = passenger.status;
        hasChanges = true;
      }
      if (passenger.position !== prevPassenger.position) {
        delta.position = passenger.position;
        hasChanges = true;
      }
      if (passenger.waitTime !== prevPassenger.waitTime) {
        delta.waitTime = passenger.waitTime;
        hasChanges = true;
      }
      if (passenger.travelTime !== prevPassenger.travelTime) {
        delta.travelTime = passenger.travelTime;
        hasChanges = true;
      }
      if (passenger.assignedElevatorId !== prevPassenger.assignedElevatorId) {
        delta.assignedElevatorId = passenger.assignedElevatorId;
        hasChanges = true;
      }

      if (hasChanges) {
        passengerDeltas.push(delta);
      }
    }
  });

  // 计算统计差异
  const statsDelta: Partial<SimulationSnapshot['stats']> = {};
  if (curr.stats.totalPassengers !== prev.stats.totalPassengers) {
    statsDelta.totalPassengers = curr.stats.totalPassengers;
  }
  if (curr.stats.completedPassengers !== prev.stats.completedPassengers) {
    statsDelta.completedPassengers = curr.stats.completedPassengers;
  }
  if (Math.abs(curr.stats.averageWaitTime - prev.stats.averageWaitTime) > 0.01) {
    statsDelta.averageWaitTime = curr.stats.averageWaitTime;
  }
  if (Math.abs(curr.stats.averageTravelTime - prev.stats.averageTravelTime) > 0.01) {
    statsDelta.averageTravelTime = curr.stats.averageTravelTime;
  }
  if (Math.abs(curr.stats.totalEnergy - prev.stats.totalEnergy) > 0.1) {
    statsDelta.totalEnergy = curr.stats.totalEnergy;
  }

  return {
    timestamp: curr.timestamp,
    isKeyFrame: false,
    elevatorDeltas,
    passengerDeltas,
    statsDelta: Object.keys(statsDelta).length > 0 ? statsDelta : undefined,
  };
}

/**
 * 应用差分到基础快照
 */
export function applyDelta(
  base: SimulationSnapshot,
  delta: CompressedSnapshot
): SimulationSnapshot {
  // 克隆基础快照
  const result: SimulationSnapshot = {
    timestamp: delta.timestamp,
    seed: base.seed,
    building: { ...base.building },
    elevators: base.elevators.map((e) => ({ ...e })),
    passengers: base.passengers.map((p) => ({ ...p })),
    stats: { ...base.stats },
  };

  // 应用电梯差异
  for (const elevatorDelta of delta.elevatorDeltas) {
    const elevator = result.elevators[elevatorDelta.index];
    if (!elevator) continue;

    if (elevatorDelta.position !== undefined) elevator.position = elevatorDelta.position;
    if (elevatorDelta.doorState !== undefined) elevator.doorState = elevatorDelta.doorState;
    if (elevatorDelta.status !== undefined) elevator.status = elevatorDelta.status;
    if (elevatorDelta.direction !== undefined) elevator.direction = elevatorDelta.direction;
    if (elevatorDelta.passengerCount !== undefined)
      elevator.passengerCount = elevatorDelta.passengerCount;
    if (elevatorDelta.targetFloors !== undefined) elevator.targetFloors = elevatorDelta.targetFloors;
  }

  // 应用乘客差异
  const passengerMap = new Map(result.passengers.map((p) => [p.id, p]));

  for (const passengerDelta of delta.passengerDeltas) {
    let passenger = passengerMap.get(passengerDelta.id);

    if (!passenger) {
      // 创建新乘客
      passenger = {
        id: passengerDelta.id,
        status: passengerDelta.status || 'waiting',
        position: passengerDelta.position || 1,
        targetFloor: 1,
        assignedElevatorId: passengerDelta.assignedElevatorId || null,
        waitTime: passengerDelta.waitTime || 0,
        travelTime: passengerDelta.travelTime || 0,
      };
      result.passengers.push(passenger);
      passengerMap.set(passenger.id, passenger);
    } else {
      if (passengerDelta.status !== undefined) passenger.status = passengerDelta.status;
      if (passengerDelta.position !== undefined) passenger.position = passengerDelta.position;
      if (passengerDelta.waitTime !== undefined) passenger.waitTime = passengerDelta.waitTime;
      if (passengerDelta.travelTime !== undefined) passenger.travelTime = passengerDelta.travelTime;
      if (passengerDelta.assignedElevatorId !== undefined)
        passenger.assignedElevatorId = passengerDelta.assignedElevatorId;
    }
  }

  // 应用统计差异
  if (delta.statsDelta) {
    Object.assign(result.stats, delta.statsDelta);
  }

  return result;
}

// ============================================================================
// Snapshot Compression
// ============================================================================

/**
 * 压缩快照数组
 */
export function compressSnapshots(
  snapshots: SimulationSnapshot[],
  options: Partial<CompressionOptions> = {}
): (SimulationSnapshot | CompressedSnapshot)[] {
  const opts = { ...DEFAULT_COMPRESSION_OPTIONS, ...options };
  const result: (SimulationSnapshot | CompressedSnapshot)[] = [];

  for (let i = 0; i < snapshots.length; i++) {
    if (i === 0 || i % opts.keyFrameInterval === 0) {
      // 关键帧 - 保存完整快照
      result.push(snapshots[i]);
    } else {
      // 差分帧 - 只保存差异
      const prev = snapshots[i - 1];
      const curr = snapshots[i];
      const delta = computeDelta(prev, curr);
      result.push(delta);
    }
  }

  return result;
}

/**
 * 解压快照数组
 */
export function decompressSnapshots(
  compressed: (SimulationSnapshot | CompressedSnapshot)[]
): SimulationSnapshot[] {
  const result: SimulationSnapshot[] = [];
  let lastKeyFrame: SimulationSnapshot | null = null;

  for (const item of compressed) {
    if (isKeyFrame(item)) {
      // 关键帧
      lastKeyFrame = item as SimulationSnapshot;
      result.push(lastKeyFrame);
    } else if (lastKeyFrame) {
      // 差分帧 - 应用差异
      const decompressed = applyDelta(lastKeyFrame, item as CompressedSnapshot);
      result.push(decompressed);
      lastKeyFrame = decompressed;
    }
  }

  return result;
}

/**
 * 检查是否为关键帧
 */
function isKeyFrame(item: SimulationSnapshot | CompressedSnapshot): boolean {
  return !('isKeyFrame' in item) || item.isKeyFrame === true;
}

// ============================================================================
// Snapshot Manager
// ============================================================================

export class SnapshotManager {
  private snapshots: SimulationSnapshot[] = [];
  private compressedSnapshots: (SimulationSnapshot | CompressedSnapshot)[] = [];
  private options: CompressionOptions;
  private keyFrameIndices: number[] = [];

  constructor(options: Partial<CompressionOptions> = {}) {
    this.options = { ...DEFAULT_COMPRESSION_OPTIONS, ...options };
  }

  /**
   * 添加快照
   */
  addSnapshot(snapshot: SimulationSnapshot): void {
    this.snapshots.push(snapshot);

    // 记录关键帧索引
    const index = this.snapshots.length - 1;
    if (index === 0 || index % this.options.keyFrameInterval === 0) {
      this.keyFrameIndices.push(index);
    }
  }

  /**
   * 批量添加快照
   */
  addSnapshots(snapshots: SimulationSnapshot[]): void {
    for (const snapshot of snapshots) {
      this.addSnapshot(snapshot);
    }
  }

  /**
   * 获取快照
   */
  getSnapshot(index: number): SimulationSnapshot | null {
    if (index < 0 || index >= this.snapshots.length) return null;
    return this.snapshots[index];
  }

  /**
   * 获取最近的完整快照（用于解压）- 简化后只返回未压缩区域的
   */
  getNearestKeyFrame(index: number): { snapshot: SimulationSnapshot; keyFrameIndex: number } | null {
    // 找到最近的关键帧
    let keyFrameIndex = -1;
    for (const kfIndex of this.keyFrameIndices) {
      if (kfIndex <= index) {
        keyFrameIndex = kfIndex;
      } else {
        break;
      }
    }

    if (keyFrameIndex === -1) {
      if (this.snapshots.length > 0) {
        return { snapshot: this.snapshots[0], keyFrameIndex: 0 };
      }
      return null;
    }

    // 只从未压缩区域获取
    if (keyFrameIndex < this.snapshots.length) {
      return { snapshot: this.snapshots[keyFrameIndex], keyFrameIndex };
    }

    return null;
  }

  /**
   * 获取所有快照
   */
  getAllSnapshots(): SimulationSnapshot[] {
    // 简化方案：只返回未压缩的快照（旧数据已被删除）
    return [...this.snapshots];
  }

  /**
   * 获取快照数量
   */
  getCount(): number {
    return this.snapshots.length;
  }

  /**
   * 清空所有快照
   */
  clear(): void {
    this.snapshots = [];
    this.compressedSnapshots = [];
    this.keyFrameIndices = [];
  }

  /**
   * 清理旧快照（简化方案：直接删除旧数据，避免压缩解压错误）
   * @returns 删除的快照数量
   */
  compressOldSnapshots(): number {
    // 当超过最大限制时，删除最早的20%数据
    const retainCount = Math.floor(this.options.maxSnapshots * 0.8);

    if (this.snapshots.length <= retainCount) return 0;

    // 计算要删除的数量
    const deleteCount = this.snapshots.length - retainCount;

    // 直接删除旧快照（不进行压缩，避免解压错误）
    this.snapshots = this.snapshots.slice(deleteCount);

    // 更新关键帧索引
    // 移除指向被删除区域的关键帧
    const compressedBase = this.compressedSnapshots.length;
    this.keyFrameIndices = this.keyFrameIndices
      .filter((idx) => idx >= compressedBase + deleteCount)
      .map((idx) => idx - deleteCount);

    return deleteCount;
  }

  /**
   * 获取内存使用估计（字节）
   */
  getMemoryEstimate(): number {
    // 简化后只计算未压缩的快照
    const avgSnapshotSize = 2000; // 约2KB每个快照
    return this.snapshots.length * avgSnapshotSize;
  }

  /**
   * 导出数据（简化后只导出未压缩的快照）
   */
  export(): { snapshots: SimulationSnapshot[]; count: number } {
    return {
      snapshots: [...this.snapshots],
      count: this.snapshots.length,
    };
  }

  /**
   * 导入数据
   */
  import(data: { snapshots: SimulationSnapshot[] }): void {
    this.clear();
    this.addSnapshots(data.snapshots);
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * 估计快照大小（字节）
 */
export function estimateSnapshotSize(snapshot: SimulationSnapshot): number {
  // 粗略估计
  const elevatorSize = snapshot.elevators.length * 100;
  const passengerSize = snapshot.passengers.length * 80;
  const baseSize = 500;
  return baseSize + elevatorSize + passengerSize;
}

/**
 * 计算压缩率
 */
export function calculateCompressionRatio(
  original: SimulationSnapshot[],
  compressed: (SimulationSnapshot | CompressedSnapshot)[]
): number {
  const originalSize = original.reduce((sum, s) => sum + estimateSnapshotSize(s), 0);

  // 估计压缩后大小
  let compressedSize = 0;
  for (const item of compressed) {
    if (isKeyFrame(item)) {
      compressedSize += estimateSnapshotSize(item as SimulationSnapshot);
    } else {
      // 差分帧通常小很多
      const delta = item as CompressedSnapshot;
      compressedSize += 50 + delta.elevatorDeltas.length * 40 + delta.passengerDeltas.length * 30;
    }
  }

  return compressedSize / originalSize;
}

// 导出单例
export const snapshotManager = new SnapshotManager();
