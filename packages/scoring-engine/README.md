# 电梯模拟器评分系统引擎

电梯模拟器游戏的核心评分计算模块，负责评估玩家调度策略的性能表现。

## 功能特性

- **四维度评分系统**：等待时间、吞吐量、能源效率、公平性
- **多种难度配置**：从简单到地狱，覆盖所有玩家水平
- **策略对比支持**：SCAN、SSTF、分区调度的性能评估
- **实时预估**：支持模拟过程中的实时分数估算

## 安装

```bash
npm install @elevator-game/scoring-engine
```

## 快速开始

```typescript
import { calculateScore, ScoringInput } from '@elevator-game/scoring-engine';

const input: ScoringInput = {
  snapshots: simulationSnapshots,  // 模拟快照序列
  duration: 300,                   // 模拟时长（秒）
  config: {
    elevatorCount: 4,
    floorCount: 20,
    simulationDuration: 300,
    passengerSpawnRate: 0.8,
    strategyType: 'SCAN',
    elevatorCapacity: 10,
    elevatorSpeed: 2,
  },
};

const result = calculateScore(input);

console.log(`总分: ${result.totalScore}`);
console.log(`等级: ${result.grade}`);
console.log(`等待时间分数: ${result.waitTimeScore}`);
console.log(`吞吐量分数: ${result.throughputScore}`);
console.log(`能源分数: ${result.energyScore}`);
console.log(`公平性分数: ${result.fairnessScore}`);
console.log(`反馈: ${result.feedback.join('\n')}`);
```

## API 文档

### calculateScore(input, weights?)

计算完整评分结果。

**参数：**
- `input: ScoringInput` - 评分输入数据
- `weights?: ScoringWeights` - 可选的自定义权重

**返回：** `ScoringResult`

### quickEstimateScore(avgWaitTime, throughput, energyPerPassenger, cv)

快速估算分数，适用于实时预览。

**参数：**
- `avgWaitTime: number` - 平均等待时间（秒）
- `throughput: number` - 吞吐量（乘客/分钟）
- `energyPerPassenger: number` - 每乘客能耗
- `cv: number` - 等待时间变异系数

**返回：** `number` - 预估总分

### 难度配置

```typescript
import { getDifficultyConfig, getRecommendedSettings } from '@elevator-game/scoring-engine';

// 获取难度配置
const easyConfig = getDifficultyConfig('easy');

// 获取推荐设置
const settings = getRecommendedSettings('normal', 'SCAN');
```

## 评分权重

默认权重配置：

| 维度 | 权重 | 说明 |
|-----|------|------|
| 等待时间 | 40% | 用户体验核心指标 |
| 吞吐量 | 30% | 系统效率指标 |
| 能源效率 | 15% | 资源效率指标 |
| 公平性 | 15% | 服务质量指标 |

## 评分等级

| 等级 | 分数范围 | 描述 |
|-----|---------|------|
| S | 90-100 | 完美 |
| A | 80-89 | 优秀 |
| B | 70-79 | 良好 |
| C | 60-69 | 及格 |
| D | 50-59 | 一般 |
| E | 30-49 | 较差 |
| F | 0-29 | 失败 |

## 开发

```bash
# 安装依赖
npm install

# 构建
npm run build

# 运行测试
npm test
```

## 许可证

MIT
