/**
 * Performance Benchmark Tests
 * 性能基准测试，用于验证系统性能指标
 *
 * 目标性能指标：
 * - 60fps 渲染
 * - 1000步/秒模拟速度
 * - 100+乘客流畅模拟
 * - 内存占用 < 200MB
 */

import {
  SimulationEngine,
  EnhancedSimulation,
  createSimulation,
  createEnhancedSimulation,
  createOfficeBuilding,
  createPassengerElevator,
  type SimulationSnapshot,
} from '@elevator-simulator/simulation-engine';
import { defaultRegistry } from '@elevator-simulator/strategy-sdk';
import { performanceMonitor, formatBytes, formatTime } from '../../apps/web-client/src/utils/performance-monitor';
import { snapshotManager, calculateCompressionRatio } from '../../apps/web-client/src/utils/snapshot-compression';

// ============================================================================
// Types
// ============================================================================

export interface BenchmarkConfig {
  name: string;
  elevators: number;
  passengers: number;
  steps: number;
  floors: number;
}

export interface BenchmarkResult {
  config: BenchmarkConfig;
  duration: number;
  stepsPerSecond: number;
  memoryUsed: number;
  avgSnapshotSize: number;
  totalSnapshots: number;
  success: boolean;
  error?: string;
}

export interface RenderBenchmarkResult {
  targetFPS: number;
  actualFPS: number;
  minFPS: number;
  avgRenderTime: number;
  droppedFrames: number;
  success: boolean;
}

// ============================================================================
// Benchmark Configurations
// ============================================================================

export const BENCHMARK_CONFIGS: BenchmarkConfig[] = [
  {
    name: 'Small Building',
    elevators: 2,
    passengers: 20,
    steps: 1000,
    floors: 5,
  },
  {
    name: 'Medium Building',
    elevators: 4,
    passengers: 50,
    steps: 2000,
    floors: 10,
  },
  {
    name: 'Large Building',
    elevators: 8,
    passengers: 100,
    steps: 5000,
    floors: 20,
  },
  {
    name: 'High Load',
    elevators: 8,
    passengers: 200,
    steps: 10000,
    floors: 25,
  },
];

// ============================================================================
// Simulation Benchmark
// ============================================================================

/**
 * 运行单个基准测试
 */
async function runSingleBenchmark(config: BenchmarkConfig): Promise<BenchmarkResult> {
  console.log(`\nRunning benchmark: ${config.name}`);
  console.log(`  Config: ${config.elevators} elevators, ${config.floors} floors, target ${config.passengers} passengers`);

  const startTime = performance.now();
  const startMemory = getMemoryUsage();

  try {
    // 创建增强版模拟
    const building = createOfficeBuilding();
    const timeStepSeconds = 0.1;

    const elevatorConfigs = Array.from({ length: config.elevators }, (_, i) =>
      createPassengerElevator(`elevator-${i}`, timeStepSeconds)
    );

    const simulation = createEnhancedSimulation({
      seed: `benchmark-${config.name}-${Date.now()}`,
      maxSteps: config.steps,
      building,
      elevatorConfigs: elevatorConfigs.map(e => e.getConfig()),
      startTimeMinutes: 480,
      timeStepMs: 100,
    });

    // 设置策略
    const strategy = defaultRegistry.get('scan');
    if (strategy) {
      simulation.setStrategy(strategy);
    }

    // 运行模拟
    const snapshots: SimulationSnapshot[] = [];
    let lastProgress = 0;

    simulation.run({
      onStep: (snapshot) => {
        snapshots.push(snapshot);

        // 显示进度
        const progress = Math.floor((snapshot.timestamp / config.steps) * 100);
        if (progress >= lastProgress + 10) {
          console.log(`  Progress: ${progress}%`);
          lastProgress = progress;
        }

        // 检查是否达到目标乘客数
        if (snapshot.stats.totalPassengers >= config.passengers) {
          // 继续运行直到所有乘客完成
          if (snapshot.stats.completedPassengers === snapshot.stats.totalPassengers) {
            return;
          }
        }
      },
    });

    const endTime = performance.now();
    const endMemory = getMemoryUsage();

    const duration = endTime - startTime;
    const stepsPerSecond = (snapshots.length / duration) * 1000;
    const memoryUsed = endMemory - startMemory;

    // 计算平均快照大小
    const totalSnapshotSize = snapshots.reduce((sum, s) => sum + estimateSnapshotSize(s), 0);
    const avgSnapshotSize = totalSnapshotSize / snapshots.length;

    // 测试压缩率
    snapshotManager.clear();
    snapshotManager.addSnapshots(snapshots);
    const compressed = snapshotManager.export();
    const compressionRatio = calculateCompressionRatio(snapshots, compressed.snapshots);

    console.log(`  ✓ Completed in ${formatTime(duration)}`);
    console.log(`  ✓ Steps/sec: ${stepsPerSecond.toFixed(1)}`);
    console.log(`  ✓ Memory: ${formatBytes(memoryUsed)}`);
    console.log(`  ✓ Avg snapshot size: ${formatBytes(avgSnapshotSize)}`);
    console.log(`  ✓ Compression ratio: ${(compressionRatio * 100).toFixed(1)}%`);
    console.log(`  ✓ Total passengers: ${snapshots[snapshots.length - 1]?.stats.totalPassengers || 0}`);

    // 验证性能指标
    const success =
      stepsPerSecond >= 1000 && // 1000步/秒
      memoryUsed < 200 * 1024 * 1026 && // 200MB
      snapshots[snapshots.length - 1]?.stats.totalPassengers >= config.passengers * 0.8; // 80%乘客目标

    return {
      config,
      duration,
      stepsPerSecond,
      memoryUsed,
      avgSnapshotSize,
      totalSnapshots: snapshots.length,
      success,
    };
  } catch (error) {
    console.error(`  ✗ Failed: ${error instanceof Error ? error.message : String(error)}`);
    return {
      config,
      duration: performance.now() - startTime,
      stepsPerSecond: 0,
      memoryUsed: 0,
      avgSnapshotSize: 0,
      totalSnapshots: 0,
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * 运行所有基准测试
 */
export async function runAllBenchmarks(): Promise<BenchmarkResult[]> {
  console.log('========================================');
  console.log('  Performance Benchmark Suite');
  console.log('========================================');
  console.log(`\nTarget Metrics:`);
  console.log(`  - Simulation Speed: 1000+ steps/sec`);
  console.log(`  - Memory Usage: < 200MB`);
  console.log(`  - Passenger Count: 100+`);

  const results: BenchmarkResult[] = [];

  for (const config of BENCHMARK_CONFIGS) {
    const result = await runSingleBenchmark(config);
    results.push(result);
  }

  // 打印汇总
  printSummary(results);

  return results;
}

/**
 * 打印汇总结果
 */
function printSummary(results: BenchmarkResult[]): void {
  console.log('\n========================================');
  console.log('  Benchmark Summary');
  console.log('========================================');

  let passed = 0;
  let failed = 0;

  for (const result of results) {
    const status = result.success ? '✓ PASS' : '✗ FAIL';
    console.log(`\n${status} - ${result.config.name}`);
    console.log(`  Duration: ${formatTime(result.duration)}`);
    console.log(`  Steps/sec: ${result.stepsPerSecond.toFixed(1)}`);
    console.log(`  Memory: ${formatBytes(result.memoryUsed)}`);
    console.log(`  Snapshots: ${result.totalSnapshots}`);

    if (result.success) {
      passed++;
    } else {
      failed++;
      if (result.error) {
        console.log(`  Error: ${result.error}`);
      }
    }
  }

  console.log('\n----------------------------------------');
  console.log(`Total: ${results.length} | Passed: ${passed} | Failed: ${failed}`);
  console.log('========================================');
}

// ============================================================================
// Render Benchmark
// ============================================================================

/**
 * 渲染性能基准测试
 * 注意：此测试需要在浏览器环境中运行
 */
export async function runRenderBenchmark(
  renderFn: () => void,
  duration: number = 5000
): Promise<RenderBenchmarkResult> {
  console.log('\nRunning render benchmark...');

  const frames: number[] = [];
  const startTime = performance.now();
  let rafId: number;
  let frameCount = 0;

  return new Promise((resolve) => {
    const tick = () => {
      const frameStart = performance.now();

      renderFn();

      const frameTime = performance.now() - frameStart;
      frames.push(frameTime);
      frameCount++;

      const elapsed = performance.now() - startTime;
      if (elapsed < duration) {
        rafId = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(rafId);

        const actualDuration = performance.now() - startTime;
        const actualFPS = (frameCount / actualDuration) * 1000;
        const minFPS = Math.min(...frames.map(f => 1000 / f));
        const avgRenderTime = frames.reduce((a, b) => a + b, 0) / frames.length;
        const droppedFrames = Math.max(0, Math.floor((duration / 1000) * 60) - frameCount);

        const result: RenderBenchmarkResult = {
          targetFPS: 60,
          actualFPS,
          minFPS,
          avgRenderTime,
          droppedFrames,
          success: actualFPS >= 55, // 允许5fps的误差
        };

        console.log(`  ✓ Render benchmark complete`);
        console.log(`    Actual FPS: ${actualFPS.toFixed(1)}`);
        console.log(`    Min FPS: ${minFPS.toFixed(1)}`);
        console.log(`    Avg render time: ${formatTime(avgRenderTime)}`);
        console.log(`    Dropped frames: ${droppedFrames}`);

        resolve(result);
      }
    };

    rafId = requestAnimationFrame(tick);
  });
}

// ============================================================================
// Stress Test
// ============================================================================

/**
 * 压力测试 - 测试系统在高负载下的表现
 */
export async function runStressTest(): Promise<void> {
  console.log('\n========================================');
  console.log('  Stress Test');
  console.log('========================================');

  const configs: BenchmarkConfig[] = [
    { name: 'Stress 1', elevators: 4, passengers: 50, steps: 5000, floors: 10 },
    { name: 'Stress 2', elevators: 8, passengers: 100, steps: 10000, floors: 20 },
    { name: 'Stress 3', elevators: 16, passengers: 200, steps: 20000, floors: 30 },
  ];

  for (const config of configs) {
    console.log(`\nRunning stress test: ${config.name}`);
    const result = await runSingleBenchmark(config);

    if (result.success) {
      console.log(`  ✓ Stress test passed`);
    } else {
      console.log(`  ✗ Stress test failed`);
    }

    // 强制垃圾回收（如果可用）
    if (globalThis.gc) {
      globalThis.gc();
    }

    // 等待一段时间让系统恢复
    await sleep(1000);
  }
}

// ============================================================================
// Memory Leak Test
// ============================================================================

/**
 * 内存泄漏测试
 */
export async function runMemoryLeakTest(iterations: number = 10): Promise<void> {
  console.log('\n========================================');
  console.log('  Memory Leak Test');
  console.log('========================================');

  const memories: number[] = [];

  for (let i = 0; i < iterations; i++) {
    // 运行一个中等规模的模拟
    const config = BENCHMARK_CONFIGS[1]; // Medium Building
    await runSingleBenchmark(config);

    // 强制垃圾回收
    if (globalThis.gc) {
      globalThis.gc();
    }

    // 记录内存使用
    const memory = getMemoryUsage();
    memories.push(memory);

    console.log(`  Iteration ${i + 1}: ${formatBytes(memory)}`);
  }

  // 分析内存趋势
  const firstHalf = memories.slice(0, Math.floor(iterations / 2));
  const secondHalf = memories.slice(Math.floor(iterations / 2));
  const avgFirst = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
  const avgSecond = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;
  const growth = avgSecond - avgFirst;

  console.log(`\n  Memory growth: ${formatBytes(growth)}`);

  if (growth > 10 * 1024 * 1024) {
    // 10MB
    console.log('  ⚠ Warning: Potential memory leak detected!');
  } else {
    console.log('  ✓ No significant memory leak detected');
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * 获取当前内存使用
 */
function getMemoryUsage(): number {
  const memory = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
  if (memory?.usedJSHeapSize) {
    return memory.usedJSHeapSize;
  }
  return 0;
}

/**
 * 估算快照大小
 */
function estimateSnapshotSize(snapshot: SimulationSnapshot): number {
  const elevatorSize = snapshot.elevators.length * 100;
  const passengerSize = snapshot.passengers.length * 80;
  const baseSize = 500;
  return baseSize + elevatorSize + passengerSize;
}

/**
 * 休眠
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ============================================================================
// Main Entry Point
// ============================================================================

/**
 * 运行所有性能测试
 */
export async function runAllTests(): Promise<void> {
  // 运行基准测试
  await runAllBenchmarks();

  // 运行压力测试
  await runStressTest();

  // 运行内存泄漏测试
  await runMemoryLeakTest();

  console.log('\n========================================');
  console.log('  All tests completed!');
  console.log('========================================');
}

// 如果直接运行此文件
if (import.meta.main) {
  runAllTests().catch(console.error);
}

// 导出所有测试函数
export {
  getMemoryUsage,
  estimateSnapshotSize,
};
