/**
 * 组件统一导出
 */

export { BuildingCanvas } from './BuildingCanvas';
export type { BuildingCanvasProps } from './BuildingCanvas';

export { ControlPanel } from './ControlPanel';
export type { ControlPanelProps } from './ControlPanel';

export { ConfigPanel } from './ConfigPanel';
export type { ConfigPanelProps } from './ConfigPanel';

// 评分系统组件
export {
  ScoreDisplay,
  ScoreBreakdown,
  ScoreHistory,
  ResultsPanel,
  StrategyComparison,
  ScoringDemo,
} from './scoring';

export type {
  ScoreDisplayProps,
} from './scoring/ScoreDisplay';

// UI 组件
export {
  Loading,
  StartupLoading,
  ScoreCalculating,
  PageTransition,
  Skeleton,
} from './ui/loading';

export type {
  LoadingProps,
  LoadingType,
  StartupLoadingProps,
  ScoreCalculatingProps,
  PageTransitionProps,
} from './ui/loading';

// 错误处理组件
export { ErrorBoundary, withErrorBoundary } from './error-boundary';
export { ErrorToast, ErrorToastContainer, useErrorToast } from './ui/error-toast';
export type { ErrorType, ErrorToastProps } from './ui/error-toast';
