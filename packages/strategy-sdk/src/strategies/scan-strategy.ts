/**
 * SCAN Strategy (Elevator Algorithm / LOOK Algorithm)
 *
 * 电梯来回扫描楼层，类似磁盘扫描算法(SCAN)或电梯算法(LOOK)。
 *
 * 工作原理：
 * 1. 电梯按一个方向移动直到最顶层/底层（或最后一个请求楼层）
 * 2. 沿途响应同方向的请求
 * 3. 到达顶端/底端后反向扫描
 * 4. 重复此过程
 *
 * 适用场景：
 * - 中等负载场景
 * - 请求分布较为均匀的情况
 * - 需要避免饥饿问题的场景
 *
 * 优点：
 * - 公平性好，避免某些请求长期等待
 * - 实现简单，易于理解和维护
 * - 在中等负载下效率较高
 *
 * 缺点：
 * - 在极端负载下可能不是最优
 * - 可能会服务到已经没有人等待的楼层
 */

import type {
  StrategyContext,
  Assignment,
  ElevatorState,
  FloorRequest,
  Direction,
  StrategyMetadata,
  StrategyParameter,
} from '@elevator-simulator/shared-types';
import { BaseStrategy } from '../base-strategy.js';
import { calculateDistance, canAcceptRequest } from '../utils.js';

/**
 * SCAN调度策略实现
 */
export class ScanStrategy extends BaseStrategy {
  readonly name = 'scan';
  readonly version = '1.0.0';

  /**
   * 每个电梯的扫描方向状态
   * 使用电梯ID作为键，存储当前扫描方向
   */
  private elevatorDirections = new Map<string, Direction>();

  /**
   * 主分配方法
   * 根据SCAN算法将请求分配给电梯
   */
  assign(context: StrategyContext): Assignment[] {
    const assignments: Assignment[] = [];
    const assignedRequests = new Set<string>();
    const { elevators, pendingRequests, building, timestamp } = context;

    // 过滤出未分配的请求
    let unassignedRequests = pendingRequests.filter(r => !r.assigned);
    if (unassignedRequests.length === 0 || elevators.length === 0) {
      return assignments;
    }

    const minFloor = 1;
    const maxFloor = building.config.floorCount;

    // 按楼层排序请求（用于扫描逻辑）
    const sortedRequests = [...unassignedRequests].sort((a, b) => a.floor - b.floor);

    // 为每个电梯确定其扫描方向（如果没有设置）
    for (const elevator of elevators) {
      if (!this.elevatorDirections.has(elevator.config.id)) {
        // 根据电梯当前位置初始化方向
        // 如果在下半部分，向上扫描；否则向下扫描
        const initialDirection: Direction = elevator.position < maxFloor / 2 ? 'up' : 'down';
        this.elevatorDirections.set(elevator.config.id, initialDirection);
      }
    }

    // 优先分配空闲的电梯
    const sortedElevators = [...elevators].sort((a, b) => {
      // 空闲电梯优先
      if (a.direction === 'idle' && b.direction !== 'idle') return -1;
      if (a.direction !== 'idle' && b.direction === 'idle') return 1;
      // 负载少的电梯优先
      return a.passengerIds.length - b.passengerIds.length;
    });

    // 按电梯当前位置和方向分组处理请求
    for (const elevator of sortedElevators) {
      let scanDirection = this.elevatorDirections.get(elevator.config.id) ?? 'up';

      // 根据电梯当前状态调整扫描方向
      if (elevator.direction !== 'idle') {
        scanDirection = elevator.direction;
      }

      // 检查是否需要反转方向（到达边界或没有同方向请求）
      const shouldReverse = this.shouldReverseDirection(
        elevator,
        scanDirection,
        sortedRequests.filter(r => !assignedRequests.has(r.id)),
        minFloor,
        maxFloor
      );

      if (shouldReverse) {
        scanDirection = scanDirection === 'up' ? 'down' : 'up';
        this.elevatorDirections.set(elevator.config.id, scanDirection);
      }

      // 为当前电梯分配多个请求（如果可能）
      let remainingRequests = sortedRequests.filter(r => !assignedRequests.has(r.id));

      // 空闲电梯可以分配更多请求
      const maxAssignments = elevator.direction === 'idle' ? 3 : 1;
      let assignedCount = 0;

      while (assignedCount < maxAssignments && remainingRequests.length > 0) {
        // 找到当前扫描方向上最适合该电梯的请求
        const bestRequest = this.findBestRequestInDirection(
          elevator,
          remainingRequests,
          scanDirection,
          minFloor,
          maxFloor,
          context
        );

        if (bestRequest) {
          const priority = this.calculateScanPriority(elevator, bestRequest, scanDirection, timestamp);
          assignments.push({
            elevatorId: elevator.config.id,
            requestId: bestRequest.id,
            priority,
          });
          assignedRequests.add(bestRequest.id);
          assignedCount++;

          // 更新剩余请求列表
          remainingRequests = remainingRequests.filter(r => r.id !== bestRequest.id);
        } else {
          break;
        }
      }
    }

    return assignments;
  }

  /**
   * 判断是否需要反转扫描方向
   */
  private shouldReverseDirection(
    elevator: ElevatorState,
    currentDirection: Direction,
    requests: FloorRequest[],
    minFloor: number,
    maxFloor: number
  ): boolean {
    // 如果电梯空闲且有请求，根据请求位置决定
    if (elevator.direction === 'idle' && requests.length > 0) {
      return false;
    }

    // 检查是否到达边界
    if (currentDirection === 'up' && elevator.position >= maxFloor) {
      return true;
    }
    if (currentDirection === 'down' && elevator.position <= minFloor) {
      return true;
    }

    // 检查当前方向是否还有未处理的请求
    const hasRequestInDirection = requests.some(r => {
      if (currentDirection === 'up') {
        return r.floor >= elevator.position;
      } else {
        return r.floor <= elevator.position;
      }
    });

    // 如果当前方向没有请求了，反转方向
    return !hasRequestInDirection && requests.length > 0;
  }

  /**
   * 在指定方向上找到最适合的请求
   */
  private findBestRequestInDirection(
    elevator: ElevatorState,
    requests: FloorRequest[],
    direction: Direction,
    minFloor: number,
    maxFloor: number,
    context: StrategyContext
  ): FloorRequest | null {
    if (requests.length === 0) {
      return null;
    }

    const currentFloor = elevator.position;

    // 对于空闲电梯，考虑所有请求（按距离排序）
    let candidates: typeof requests;
    if (elevator.direction === 'idle') {
      candidates = [...requests].sort((a, b) =>
        Math.abs(a.floor - currentFloor) - Math.abs(b.floor - currentFloor)
      );
      // 返回最近的请求
      return candidates[0] || null;
    }

    // 对于运行中的电梯，首先尝试找同方向且在路径上的请求
    candidates = requests.filter(r => {
      const requestInDirection = direction === 'up'
        ? r.floor >= currentFloor
        : r.floor <= currentFloor;
      const directionCompatible = r.direction === direction;
      return requestInDirection && directionCompatible;
    });

    // 如果没有同方向的候选，考虑所有请求（将在到达边界后处理）
    if (candidates.length === 0) {
      candidates = requests;
    }

    // 在候选中选择最优的
    let bestRequest: FloorRequest | null = null;
    let bestScore = Infinity;

    for (const request of candidates) {
      // 计算综合评分（距离 + 等待时间惩罚）
      const distance = calculateDistance(elevator, request);
      const waitTime = context.timestamp - request.timestamp;
      const starvationPenalty = Math.min(waitTime * 0.1, 50); // 防止饥饿

      const score = distance * 10 - starvationPenalty;

      // 优先选择同方向的请求
      const directionBonus = (request.direction === direction) ? -20 : 0;
      const finalScore = score + directionBonus;

      if (finalScore < bestScore) {
        bestScore = finalScore;
        bestRequest = request;
      }
    }

    return bestRequest;
  }

  /**
   * 计算SCAN优先级分数
   * 分数越低优先级越高
   */
  private calculateScanPriority(
    elevator: ElevatorState,
    request: FloorRequest,
    scanDirection: Direction,
    timestamp: number
  ): number {
    const distance = Math.abs(request.floor - elevator.position);
    const waitTime = timestamp - request.timestamp;

    // 基础分数：距离权重
    let score = distance * 10;

    // 同方向奖励
    if (request.direction === scanDirection) {
      score -= 15;
    }

    // 等待时间惩罚（防止饥饿）
    score -= Math.min(waitTime * 0.5, 30);

    // 负载均衡考虑
    const loadRatio = elevator.passengerIds.length / elevator.config.capacity;
    score += loadRatio * 20;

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
      description: 'SCAN算法：电梯来回扫描楼层，类似磁盘扫描算法。适合中等负载场景，具有良好的公平性。',
      parameters: [
        {
          name: 'directionPreference',
          type: 'enum',
          description: '初始扫描方向偏好',
          defaultValue: 'auto',
          constraints: {
            options: ['auto', 'up', 'down'],
          },
        },
        {
          name: 'starvationThreshold',
          type: 'number',
          description: '饥饿阈值（等待时间超过此值的请求优先处理）',
          defaultValue: 100,
          constraints: {
            min: 10,
            max: 1000,
          },
        },
      ],
    };
  }
}
