/**
 * Zoned Strategy (分区调度策略)
 *
 * 工作原理：
 * 1. 根据电梯数量和楼层数划分区域
 * 2. 每部电梯主要负责自己的区域
 * 3. 设置边界重叠区处理边界请求
 * 4. 支持动态负载均衡
 *
 * 适用场景：
 * - 高峰时段、多电梯场景
 * - 楼层数较多的建筑
 * - 请求分布有明显区域特征的情况
 *
 * 优点：
 * - 减少电梯空跑，提高效率
 * - 每部电梯专注于特定区域，响应更快
 * - 易于预测和维护
 * - 在高峰时段表现优秀
 *
 * 缺点：
 * - 边界请求可能需要协调
 * - 区域负载不均衡时效率下降
 * - 需要合理划分区域
 *
 * 区域划分策略：
 * - 静态划分：固定区域边界
 * - 重叠区：边界楼层由相邻电梯共享
 * - 动态调整：根据负载动态调整边界
 */

import type {
  StrategyContext,
  Assignment,
  ElevatorState,
  FloorRequest,
  StrategyMetadata,
  StrategyParameter,
} from '@elevator-simulator/shared-types';
import { BaseStrategy } from '../base-strategy.js';
import { calculateDistance } from '../utils.js';

/**
 * 区域定义
 */
interface Zone {
  /** 区域起始楼层 */
  startFloor: number;
  /** 区域结束楼层 */
  endFloor: number;
  /** 负责的电梯ID */
  elevatorId: string;
  /** 是否为主要负责区域 */
  isPrimary: boolean;
}

/**
 * 电梯负载信息
 */
interface ElevatorLoad {
  elevatorId: string;
  requestCount: number;
  passengerCount: number;
  loadRatio: number;
}

/**
 * 分区调度策略实现
 */
export class ZonedStrategy extends BaseStrategy {
  readonly name = 'zoned';
  readonly version = '1.0.0';

  /**
   * 区域重叠层数
   * 边界楼层由相邻电梯共享
   */
  private overlapSize = 2;

  /**
   * 负载均衡阈值
   * 当负载差异超过此值时触发重新分配
   */
  private loadBalanceThreshold = 0.3;

  /**
   * 缓存的区域分配
   */
  private zones: Zone[] = [];

  /**
   * 上次区域计算时的电梯数量
   */
  private lastElevatorCount = 0;

  /**
   * 上次区域计算时的楼层数
   */
  private lastFloorCount = 0;

  /**
   * 主分配方法
   * 根据分区策略将请求分配给电梯
   */
  assign(context: StrategyContext): Assignment[] {
    const assignments: Assignment[] = [];
    const assignedRequests = new Set<string>();
    const { elevators, pendingRequests, building, timestamp } = context;

    // 过滤出未分配的请求
    const unassignedRequests = pendingRequests.filter(r => !r.assigned);
    if (unassignedRequests.length === 0 || elevators.length === 0) {
      return assignments;
    }

    const floorCount = building.config.floorCount;

    // 检查是否需要重新计算区域
    if (
      this.zones.length === 0 ||
      elevators.length !== this.lastElevatorCount ||
      floorCount !== this.lastFloorCount
    ) {
      this.calculateZones(elevators, floorCount);
    }

    // 计算当前各电梯负载
    const elevatorLoads = this.calculateElevatorLoads(elevators, context);

    // 按区域分配请求
    for (const request of unassignedRequests) {
      if (assignedRequests.has(request.id)) continue;

      const assignment = this.assignRequestToZone(
        request,
        elevators,
        elevatorLoads,
        timestamp
      );

      if (assignment) {
        assignments.push(assignment);
        assignedRequests.add(request.id);

        // 更新负载信息
        const load = elevatorLoads.find(l => l.elevatorId === assignment.elevatorId);
        if (load) {
          load.requestCount++;
        }
      }
    }

    return assignments;
  }

  /**
   * 计算区域划分
   */
  private calculateZones(elevators: ElevatorState[], floorCount: number): void {
    this.zones = [];
    this.lastElevatorCount = elevators.length;
    this.lastFloorCount = floorCount;

    if (elevators.length === 0) return;

    // 计算每个区域的基础大小
    const baseZoneSize = Math.floor(floorCount / elevators.length);
    const remainder = floorCount % elevators.length;

    let currentFloor = 1;

    for (let i = 0; i < elevators.length; i++) {
      const elevator = elevators[i];
      // 将余数分配给前面的区域
      const zoneSize = baseZoneSize + (i < remainder ? 1 : 0);

      const startFloor = currentFloor;
      const endFloor = Math.min(currentFloor + zoneSize - 1, floorCount);

      // 主要区域
      this.zones.push({
        startFloor,
        endFloor,
        elevatorId: elevator.config.id,
        isPrimary: true,
      });

      // 添加重叠区域（除了第一个和最后一个电梯的部分边界）
      if (i > 0) {
        // 与前一个电梯共享下层边界
        const overlapStart = Math.max(startFloor - this.overlapSize, 1);
        const prevElevator = elevators[i - 1];

        for (let f = overlapStart; f < startFloor; f++) {
          this.zones.push({
            startFloor: f,
            endFloor: f,
            elevatorId: prevElevator.config.id,
            isPrimary: false,
          });
          this.zones.push({
            startFloor: f,
            endFloor: f,
            elevatorId: elevator.config.id,
            isPrimary: false,
          });
        }
      }

      currentFloor = endFloor + 1;
    }
  }

  /**
   * 计算各电梯当前负载
   */
  private calculateElevatorLoads(
    elevators: ElevatorState[],
    context: StrategyContext
  ): ElevatorLoad[] {
    return elevators.map(elevator => {
      const assignedRequests = context.pendingRequests.filter(
        r => !r.assigned // 这里简化处理，实际应该追踪已分配但未完成的请求
      ).length;

      const passengerCount = elevator.passengerIds.length;
      const capacity = elevator.config.capacity;

      return {
        elevatorId: elevator.config.id,
        requestCount: assignedRequests,
        passengerCount,
        loadRatio: passengerCount / capacity,
      };
    });
  }

  /**
   * 将请求分配到合适的区域
   */
  private assignRequestToZone(
    request: FloorRequest,
    elevators: ElevatorState[],
    elevatorLoads: ElevatorLoad[],
    timestamp: number
  ): Assignment | null {
    const requestFloor = request.floor;

    // 找到负责该楼层的电梯
    const responsibleZones = this.zones.filter(
      z => z.startFloor <= requestFloor && z.endFloor >= requestFloor
    );

    // 获取候选电梯
    let candidateElevators: ElevatorState[] = [];

    if (responsibleZones.length > 0) {
      // 使用区域分配的电梯
      const zoneElevatorIds = responsibleZones.map(z => z.elevatorId);
      candidateElevators = elevators.filter(e =>
        zoneElevatorIds.includes(e.config.id)
      );
    }

    // 如果没有找到区域电梯（异常情况），使用所有电梯
    if (candidateElevators.length === 0) {
      candidateElevators = elevators;
    }

    // 在候选电梯中选择最优的
    let bestElevator: ElevatorState | null = null;
    let bestScore = Infinity;

    for (const elevator of candidateElevators) {
      const score = this.calculateZonedPriority(
        elevator,
        request,
        elevatorLoads,
        timestamp
      );

      if (score < bestScore) {
        bestScore = score;
        bestElevator = elevator;
      }
    }

    if (bestElevator) {
      return {
        elevatorId: bestElevator.config.id,
        requestId: request.id,
        priority: bestScore,
      };
    }

    return null;
  }

  /**
   * 计算分区策略的优先级分数
   */
  private calculateZonedPriority(
    elevator: ElevatorState,
    request: FloorRequest,
    elevatorLoads: ElevatorLoad[],
    timestamp: number
  ): number {
    const distance = Math.abs(request.floor - elevator.position);
    const waitTime = timestamp - request.timestamp;
    const load = elevatorLoads.find(l => l.elevatorId === elevator.config.id);

    // 基础分数：距离
    let score = distance * 10;

    // 等待时间惩罚（防止饥饿）
    score -= Math.min(waitTime * 0.3, 25);

    // 负载均衡惩罚
    if (load) {
      score += load.loadRatio * 40;

      // 检查负载不均衡情况
      const avgLoad =
        elevatorLoads.reduce((sum, l) => sum + l.loadRatio, 0) /
        elevatorLoads.length;
      const loadDiff = load.loadRatio - avgLoad;

      // 如果该电梯负载明显高于平均，增加惩罚
      if (loadDiff > this.loadBalanceThreshold) {
        score += loadDiff * 50;
      }
    }

    // 区域匹配奖励
    const isInPrimaryZone = this.zones.some(
      z =>
        z.elevatorId === elevator.config.id &&
        z.isPrimary &&
        z.startFloor <= request.floor &&
        z.endFloor >= request.floor
    );

    if (isInPrimaryZone) {
      score -= 30; // 主要区域奖励
    } else if (
      this.zones.some(
        z =>
          z.elevatorId === elevator.config.id &&
          !z.isPrimary &&
          z.startFloor <= request.floor &&
          z.endFloor >= request.floor
      )
    ) {
      score -= 15; // 重叠区域奖励
    }

    // 方向兼容性奖励
    if (elevator.direction !== 'idle') {
      const movingUp = elevator.direction === 'up';
      const requestAbove = request.floor > elevator.position;

      if (movingUp === requestAbove && request.direction === elevator.direction) {
        score -= 10;
      }
    }

    return Math.max(0, score);
  }

  /**
   * 获取请求所在的主要区域电梯ID
   */
  getPrimaryElevatorForFloor(floor: number): string | null {
    const primaryZone = this.zones.find(
      z => z.isPrimary && z.startFloor <= floor && z.endFloor >= floor
    );
    return primaryZone?.elevatorId ?? null;
  }

  /**
   * 获取请求所在的所有区域电梯ID
   */
  getAllElevatorsForFloor(floor: number): string[] {
    return this.zones
      .filter(z => z.startFloor <= floor && z.endFloor >= floor)
      .map(z => z.elevatorId);
  }

  /**
   * 获取策略元数据
   */
  getMetadata(): StrategyMetadata {
    return {
      name: this.name,
      version: this.version,
      author: 'Elevator Simulator Team',
      description:
        '分区调度策略：将楼层分区分配给不同电梯，每部电梯主要负责自己的区域。适合高峰时段、多电梯场景。',
      parameters: [
        {
          name: 'overlapSize',
          type: 'number',
          description: '区域重叠层数，边界楼层由相邻电梯共享',
          defaultValue: 2,
          constraints: {
            min: 0,
            max: 5,
          },
        },
        {
          name: 'loadBalanceThreshold',
          type: 'number',
          description: '负载均衡阈值，当负载差异超过此值时触发重新分配',
          defaultValue: 0.3,
          constraints: {
            min: 0.1,
            max: 0.8,
          },
        },
      ],
    };
  }

  /**
   * 重置策略状态
   */
  reset(): void {
    this.zones = [];
    this.lastElevatorCount = 0;
    this.lastFloorCount = 0;
  }
}
