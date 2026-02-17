/**
 * 配置类型定义
 * UI参数与模拟逻辑分离存储
 */

// 可视化配置
export interface VisualConfig {
  // 画布尺寸
  canvasWidth: number;
  canvasHeight: number;
  // 建筑布局
  floorHeight: number;      // 每层高度（像素）
  elevatorWidth: number;    // 电梯宽度（像素）
  elevatorGap: number;      // 电梯间距（像素）
  shaftWidth: number;       // 井道宽度（像素）
  // 颜色
  backgroundColor: string;
  floorColor: string;
  floorBorderColor: string;
  elevatorColor: string;
  elevatorBorderColor: string;
  doorColor: string;
  passengerColor: string;
  // 动画
  animationSmoothing: boolean;
  frameRate: number;
}

// 模拟参数配置
export interface SimulationParams {
  // 建筑参数
  floorCount: number;
  elevatorCount: number;
  elevatorCapacity: number;
  // 运行参数
  elevatorSpeed: number;        // 楼层/秒
  doorOpenTime: number;         // 开门保持时间（秒）
  doorOperationTime: number;    // 开关门时间（秒）
  passengerSpawnRate: number;   // 乘客生成率（每秒）
  maxPassengers: number;        // 最大乘客数
  // 时间配置
  startTimeMinutes: number;     // 模拟开始时间（从午夜开始的分钟数，默认6:30=390）
  endTimeMinutes: number;       // 模拟结束时间（从午夜开始的分钟数，默认10:00=600）
  // 评分权重
  waitTimeWeight: number;
  travelTimeWeight: number;
  energyWeight: number;
  // 模拟参数
  seed?: string;                // 随机种子
  maxSteps: number;             // 最大步数
  passengerSpawnLevel: 'low' | 'medium' | 'high';  // 乘客生成级别
}

// 算法选择 - 更新为与 strategy-sdk 一致
export type AlgorithmType =
  | 'nearest-elevator'
  | 'directional-grouping'
  | 'round-robin'
  | 'scan'
  | 'sstf'
  | 'zoned'
  | 'custom';

export interface AlgorithmConfig {
  type: AlgorithmType;
  customCode?: string;  // 自定义算法代码
}

// 主题配置
export type ThemeType = 'light' | 'dark';

export interface ThemeConfig {
  type: ThemeType;
}

// 策略选项
export const ALGORITHM_OPTIONS: {
  value: AlgorithmType;
  label: string;
  description: string;
  category: 'basic' | 'advanced';
}[] = [
  {
    value: 'nearest-elevator',
    label: '最近电梯优先',
    description: '将请求分配给距离最近的可用电梯，响应快速',
    category: 'basic',
  },
  {
    value: 'directional-grouping',
    label: '方向分组',
    description: '按方向分组处理请求，适合方向明确的场景',
    category: 'basic',
  },
  {
    value: 'round-robin',
    label: '轮询调度',
    description: '轮流分配给各电梯，实现负载均衡',
    category: 'basic',
  },
  {
    value: 'scan',
    label: 'SCAN扫描',
    description: '扫描算法，像磁盘调度一样公平服务所有请求',
    category: 'advanced',
  },
  {
    value: 'sstf',
    label: '最短寻道优先',
    description: '优先处理距离最近的请求，响应时间最短',
    category: 'advanced',
  },
  {
    value: 'zoned',
    label: '分区调度',
    description: '将楼层分区，每个电梯负责特定区域',
    category: 'advanced',
  },
  {
    value: 'custom',
    label: '自定义策略',
    description: '编写自己的调度算法',
    category: 'advanced',
  },
];
