/**
 * SSTF Strategy (Shortest Seek Time First)
 * 最短寻道时间优先策略
 *
 * 工作原理：
 * 1. 为每个待处理请求计算距离当前电梯位置的距离
 * 2. 优先服务距离当前电梯最近的请求
 * 3. 使用老化机制防止饥饿问题
 *
 * 适用场景：
 * - 高随机负载场景
 * - 请求分布不均匀的情况
 * - 需要最小化平均响应时间的场景
 *
 * 优点：
 * - 平均等待时间最短
 * - 响应速度快
 * - 在高随机负载下表现优秀
 *
 * 缺点：
 * - 可能导致饥饿问题（需要老化机制解决）
 * - 在请求集中于某一区域时，远端请求可能长期等待
 * - 频繁改变方向可能增加能耗
 *
 * 防饥饿机制：
 * - 记录每个请求的等待时间
 * - 当等待时间超过阈值时，提升其优先级
 * - 使用指数退避算法动态调整阈值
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
import { calculateDistance, canAcceptRequest } from '../utils.js';

/**
 * 请求等待信息
 */
interface RequestWaitInfo {
  requestId: string;
  firstSeenTimestamp: number;
  assignedCount: number; // 被跳过的次数
}

/**
 * SSTF调度策略实现
 */
export class SstfStrategy extends BaseStrategy {
  readonly name = 'sstf';
  readonly version = '1.0.0';

  /**
   * 饥饿阈值：等待时间超过此值的请求将被优先处理
   */
  private starvationThreshold = 50;

  /**
   * 最大允许被跳过次数
   */
  private maxSkipCount = 5;

  /**
   * 请求等待信息映射
   */
  private requestWaitInfo = new Map<string, RequestWaitInfo>();

  /**
   * 老化因子：每步增加的优先级权重
   */
  private agingFactor = 2;

  /**
   * 主分配方法
   * 根据SSTF算法将请求分配给电梯，同时防止饥饿
   */
  assign(context: StrategyContext): Assignment[] {
    const assignments: Assignment[] = [];
    const assignedRequests = new Set<string>();
    const { elevators, pendingRequests, timestamp } = context;

    // 过滤出未分配的请求
    const unassignedRequests = pendingRequests.filter(r => !r.assigned);
    if (unassignedRequests.length === 0 || elevators.length === 0) {
      return assignments;
    }

    // 更新请求等待信息
    this.updateRequestWaitInfo(unassignedRequests, timestamp);

    // 为每个电梯分配请求
    for (const elevator of elevators) {
      // 过滤掉已分配的请求
      const availableRequests = unassignedRequests.filter(
        r => !assignedRequests.has(r.id)
      );

      if (availableRequests.length === 0) {
        break;
      }

      // 找到最适合该电梯的请求
      const bestRequest = this.findBestRequest(
        elevator,
        availableRequests,
        timestamp
      );

      if (bestRequest) {
        const priority = this.calculateSstfPriority(
          elevator,
          bestRequest,
          timestamp
        );

        assignments.push({
          elevatorId: elevator.config.id,
          requestId: bestRequest.id,
          priority,
        });

        assignedRequests.add(bestRequest.id);

        // 重置该请求的等待信息
        this.requestWaitInfo.delete(bestRequest.id);
      }
    }

    // 清理已分配或已消失的请求的等待信息
    this.cleanupWaitInfo(unassignedRequests);

    return assignments;
  }

  /**
   * 更新请求等待信息
   */
  private updateRequestWaitInfo(
    requests: FloorRequest[],
    currentTimestamp: number
  ): void {
    for (const request of requests) {
      const existingInfo = this.requestWaitInfo.get(request.id);

      if (!existingInfo) {
        // 新请求
        this.requestWaitInfo.set(request.id, {
          requestId: request.id,
          firstSeenTimestamp: currentTimestamp,
          assignedCount: 0,
        });
      } else {
        // 增加被跳过计数
        existingInfo.assignedCount++;
      }
    }
  }

  /**
   * 清理过期的等待信息
   */
  private cleanupWaitInfo(currentRequests: FloorRequest[]): void {
    const currentIds = new Set(currentRequests.map(r => r.id));

    for (const [id, _] of this.requestWaitInfo) {
      if (!currentIds.has(id)) {
        this.requestWaitInfo.delete(id);
      }
    }
  }

  /**
   * 检查请求是否处于饥饿状态
   */
  private isStarving(request: FloorRequest, currentTimestamp: number): boolean {
    const waitInfo = this.requestWaitInfo.get(request.id);
    if (!waitInfo) return false;

    const waitTime = currentTimestamp - request.timestamp;

    // 饥饿判定：等待时间过长或被跳过次数过多
    return (
      waitTime > this.starvationThreshold ||
      waitInfo.assignedCount > this.maxSkipCount
    );
  }

  /**
   * 计算请求的饥饿优先级提升
   */
  private calculateStarvationBoost(
    request: FloorRequest,
    currentTimestamp: number
  ): number {
    const waitInfo = this.requestWaitInfo.get(request.id);
    if (!waitInfo) return 0;

    const waitTime = currentTimestamp - request.timestamp;
    const skipCount = waitInfo.assignedCount;

    // 基于等待时间和被跳过次数计算优先级提升
    const timeBoost = Math.max(0, waitTime - this.starvationThreshold) * 0.5;
    const skipBoost = skipCount * 10;

    return timeBoost + skipBoost;
  }

  /**
   * 找到最适合电梯的请求
   */
  private findBestRequest(
    elevator: ElevatorState,
    requests: FloorRequest[],
    timestamp: number
  ): FloorRequest | null {
    if (requests.length === 0) {
      return null;
    }

    // 首先检查是否有饥饿的请求
    const starvingRequests = requests.filter(r =>
      this.isStarving(r, timestamp)
    );

    // 如果有饥饿请求，优先处理距离最近的饥饿请求
    if (starvingRequests.length > 0) {
      return this.findNearestRequest(elevator, starvingRequests);
    }

    // 否则使用标准SSTF算法
    return this.findNearestRequestWithDirection(elevator, requests);
  }

  /**
   * 找到距离最近的请求（不考虑方向）
   */
  private findNearestRequest(
    elevator: ElevatorState,
    requests: FloorRequest[]
  ): FloorRequest | null {
    if (requests.length === 0) return null;

    let bestRequest: FloorRequest | null = null;
    let minDistance = Infinity;

    for (const request of requests) {
      const distance = Math.abs(request.floor - elevator.position);

      if (distance < minDistance) {
        minDistance = distance;
        bestRequest = request;
      }
    }

    return bestRequest;
  }

  /**
   * 找到距离最近的请求（考虑方向兼容性）
   */
  private findNearestRequestWithDirection(
    elevator: ElevatorState,
    requests: FloorRequest[]
  ): FloorRequest | null {
    if (requests.length === 0) return null;

    // 首先尝试找同方向且在路径上的请求
    const sameDirectionRequests = requests.filter(r => {
      if (elevator.direction === 'idle') return true;

      const movingUp = elevator.direction === 'up';
      const requestAbove = r.floor > elevator.position;

      // 同方向且在移动方向上
      return movingUp === requestAbove && r.direction === elevator.direction;
    });

    // 如果电梯正在移动且没有同方向的请求，考虑所有请求
    const candidates =
      sameDirectionRequests.length > 0 ? sameDirectionRequests : requests;

    let bestRequest: FloorRequest | null = null;
    let bestScore = Infinity;

    for (const request of candidates) {
      const distance = Math.abs(request.floor - elevator.position);
      const loadRatio = elevator.passengerIds.length / elevator.config.capacity;

      // 综合评分：距离 + 负载
      let score = distance + loadRatio * 5;

      // 同方向奖励
      if (elevator.direction !== 'idle' && request.direction === elevator.direction) {
        score -= 3;
      }

      if (score < bestScore) {
        bestScore = score;
        bestRequest = request;
      }
    }

    return bestRequest;
  }

  /**
   * 计算SSTF优先级分数
   * 分数越低优先级越高
   */
  private calculateSstfPriority(
    elevator: ElevatorState,
    request: FloorRequest,
    timestamp: number
  ): number {
    const distance = Math.abs(request.floor - elevator.position);
    const waitTime = timestamp - request.timestamp;

    // 基础分数：距离
    let score = distance * 10;

    // 等待时间权重（老化机制）
    const agingBonus = Math.min(waitTime * this.agingFactor, 50);
    score -= agingBonus;

    // 饥饿状态额外奖励
    if (this.isStarving(request, timestamp)) {
      const starvationBoost = this.calculateStarvationBoost(request, timestamp);
      score -= starvationBoost;
    }

    // 负载均衡惩罚
    const loadRatio = elevator.passengerIds.length / elevator.config.capacity;
    score += loadRatio * 30;

    // 方向兼容性奖励
    if (elevator.direction !== 'idle') {
      const movingUp = elevator.direction === 'up';
      const requestAbove = request.floor > elevator.position;

      if (movingUp === requestAbove && request.direction === elevator.direction) {
        score -= 20;
      }
    }

    return Math.max(0, score);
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
        'SSTF算法：最短寻道时间优先。优先服务距离最近的请求，使用老化机制防止饥饿。适合高随机负载场景。',
      parameters: [
        {
          name: 'starvationThreshold',
          type: 'number',
          description: '饥饿阈值，等待时间超过此值的请求将被优先处理',
          defaultValue: 50,
          constraints: {
            min: 10,
            max: 500,
          },
        },
        {
          name: 'maxSkipCount',
          type: 'number',
          description: '最大允许被跳过次数，超过此值将被优先处理',
          defaultValue: 5,
          constraints: {
            min: 1,
            max: 20,
          },
        },
        {
          name: 'agingFactor',
          type: 'number',
          description: '老化因子，每步增加的优先级权重',
          defaultValue: 2,
          constraints: {
            min: 0.5,
            max: 10,
          },
        },
      ],
    };
  }

  /**
   * 重置策略状态（用于测试或重新开始模拟）
   */
  reset(): void {
    this.requestWaitInfo.clear();
  }
}
