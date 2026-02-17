# 测试指南

本文档描述了 Elevator Simulator Game 项目的测试策略和运行方法。

## 测试类型

本项目包含以下类型的测试：

1. **单元测试 (Unit Tests)** - 测试单个函数和组件
2. **集成测试 (Integration Tests)** - 测试模块间的集成
3. **端到端测试 (E2E Tests)** - 使用 Playwright 测试完整用户流程
4. **压力测试 (Stress Tests)** - 测试系统在高负载下的表现

## 环境要求

- Node.js 20+
- npm 10+
- 排行榜服务运行在 localhost:3001（集成测试需要）
- 前端开发服务器运行在 localhost:5173（E2E 测试需要）

## 运行测试

### 安装依赖

```bash
npm install
```

### 安装 Playwright 浏览器（首次运行 E2E 测试）

```bash
npx playwright install
```

### 运行所有测试

```bash
npm test
```

### 运行单元测试

```bash
npm run test:unit
```

### 运行集成测试

```bash
npm run test:integration
```

### 运行 E2E 测试

```bash
# 运行所有 E2E 测试
npm run test:e2e

# 以有头模式运行（可以看到浏览器）
npm run test:e2e:headed

# 以调试模式运行
npm run test:e2e:debug

# 打开 UI 模式
npm run test:e2e:ui
```

### 运行压力测试

```bash
npm run test:stress
```

### 生成覆盖率报告

```bash
npm run test:coverage
```

覆盖率报告将生成在 `coverage/` 目录下，可以打开 `coverage/index.html` 查看详细报告。

## 测试结构

```
tests/
├── integration/          # 集成测试
│   ├── frontend-engine.test.ts      # 前端与引擎集成
│   └── frontend-leaderboard.test.ts # 前端与排行榜集成
├── e2e/                  # E2E 测试
│   ├── full-game.spec.ts            # 完整游戏流程
│   ├── config-panel.spec.ts         # 配置面板
│   └── simulation-control.spec.ts   # 模拟控制
└── fixtures/             # 测试数据工厂
    └── simulation-data.ts           # 模拟数据工厂
```

## 测试数据工厂

`tests/fixtures/simulation-data.ts` 提供了以下工厂函数：

```typescript
// 创建测试配置
const config = createTestConfig({ elevatorCount: 4, seed: 'test' });

// 创建前端测试配置
const frontendConfig = createFrontendTestConfig({ strategyName: 'scan' });

// 创建模拟快照
const snapshot = createMockSnapshot({ timestamp: 100 });

// 创建多个快照
const snapshots = createMockSnapshots(100);

// 创建排行榜条目
const entry = createMockLeaderboardEntry({ playerName: 'Test', score: 85 });
```

## 目标覆盖率

| 测试类型 | 目标覆盖率 |
|---------|-----------|
| 单元测试 | > 80% |
| 集成测试 | > 60% |
| E2E | 核心流程覆盖 |

## 编写测试

### 单元测试示例

```typescript
import { describe, test, expect } from 'vitest';
import { myFunction } from './my-module';

describe('My Module', () => {
  test('should work correctly', () => {
    const result = myFunction('input');
    expect(result).toBe('expected output');
  });
});
```

### 集成测试示例

```typescript
import { describe, test, expect } from 'vitest';
import { SimulationService } from '../../apps/web-client/src/services/simulation-service';

describe('Frontend-Engine Integration', () => {
  test('should create simulation', () => {
    const service = new SimulationService();
    const config = createTestConfig();
    const engine = service.createSimulation(config);
    expect(engine).toBeDefined();
  });
});
```

### E2E 测试示例

```typescript
import { test, expect } from '@playwright/test';

test('user can configure and run simulation', async ({ page }) => {
  await page.goto('/');
  await page.locator('button:has-text("Apply & Start")').click();
  await expect(page.locator('text=Simulation is running')).toBeVisible();
});
```

## 在 CI 中运行测试

GitHub Actions 工作流配置在 `.github/workflows/ci.yml` 中，包含以下任务：

- **lint** - 代码检查和类型检查
- **test-unit** - 单元测试
- **test-integration** - 集成测试
- **test-e2e** - E2E 测试
- **test-stress** - 压力测试
- **coverage** - 覆盖率报告
- **build** - 构建验证

## 调试测试

### 调试单元/集成测试

```bash
# 使用 Vitest UI
npm run test:ui

# 或使用 VS Code 调试配置
```

### 调试 E2E 测试

```bash
# 有头模式
npm run test:e2e:headed

# 调试模式
npm run test:e2e:debug

# UI 模式
npm run test:e2e:ui
```

## 常见问题

### E2E 测试失败：找不到元素

确保前端开发服务器正在运行：

```bash
cd apps/web-client && npm run dev
```

### 集成测试失败：排行榜服务不可用

启动排行榜服务：

```bash
cd services/leaderboard-service && npm run dev
```

或者在运行测试时设置环境变量跳过排行榜测试：

```bash
SKIP_LEADERBOARD_TESTS=true npm run test:integration
```

### 覆盖率报告未生成

确保安装了覆盖率工具：

```bash
npm install -D @vitest/coverage-v8
```

## 最佳实践

1. **保持测试独立** - 每个测试应该独立运行，不依赖其他测试
2. **使用数据工厂** - 使用 `tests/fixtures` 中的工厂函数创建测试数据
3. **清理资源** - 在 `afterEach` 或 `afterAll` 中清理测试资源
4. **使用有意义的名称** - 测试描述应该清楚地说明测试的内容
5. **测试边界情况** - 不仅要测试正常路径，还要测试错误情况
