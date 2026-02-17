/**
 * Utilities Module
 * 导出工具函数
 */

// Logger
export { logger, LogLevel, type LogEntry, type LoggerConfig, type LogHandler, Logger, simulationLogger, performanceLogger, createContextLogger } from './logger';

// Validation
export {
  validateConfig,
  validatePlayerName,
  validateFloor,
  validateSeed,
  sanitizeInput,
  validateRange,
  validateAlgorithmCode,
  type ValidationResult,
} from './validation';

// Snapshot Compression
export {
  SnapshotManager,
  snapshotManager,
  compressSnapshots,
  decompressSnapshots,
  computeDelta,
  applyDelta,
  calculateCompressionRatio,
  estimateSnapshotSize,
  type CompressedSnapshot,
  type CompressionOptions,
  DEFAULT_COMPRESSION_OPTIONS,
} from './snapshot-compression';

// Performance Monitor
export {
  PerformanceMonitor,
  performanceMonitor,
  formatBytes,
  formatTime,
  measureTime,
  markPerformance,
  measurePerformance,
  usePerformanceMonitor,
  type PerformanceMetrics,
  type PerformanceWarning,
  type MonitorOptions,
  DEFAULT_MONITOR_OPTIONS,
} from './performance-monitor';
