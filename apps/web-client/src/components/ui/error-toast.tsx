/**
 * Error Toast Component
 * 用户友好的错误提示组件
 * 支持网络错误、模拟错误、配置错误等多种错误类型
 */

import React, { useState, useEffect, useCallback } from 'react';

export type ErrorType = 'network' | 'simulation' | 'config' | 'validation' | 'unknown';

export interface ErrorToastProps {
  type: ErrorType;
  message: string;
  details?: string;
  duration?: number;
  onClose?: () => void;
  onRetry?: () => void;
}

interface ErrorToastItem extends ErrorToastProps {
  id: string;
  timestamp: number;
}

/**
 * 单个错误提示组件
 */
export const ErrorToast: React.FC<ErrorToastProps> = ({
  type,
  message,
  details,
  duration = 5000,
  onClose,
  onRetry,
}) => {
  const [isVisible, setIsVisible] = useState(true);
  const [isExiting, setIsExiting] = useState(false);
  const [progress, setProgress] = useState(100);

  const handleClose = useCallback(() => {
    setIsExiting(true);
    setTimeout(() => {
      setIsVisible(false);
      onClose?.();
    }, 300);
  }, [onClose]);

  const handleRetry = useCallback(() => {
    onRetry?.();
    handleClose();
  }, [onRetry, handleClose]);

  useEffect(() => {
    if (duration <= 0) return;

    const startTime = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, duration - elapsed);
      setProgress((remaining / duration) * 100);

      if (remaining <= 0) {
        clearInterval(interval);
        handleClose();
      }
    }, 50);

    return () => clearInterval(interval);
  }, [duration, handleClose]);

  if (!isVisible) return null;

  const errorConfig = getErrorConfig(type);

  return (
    <div
      className={`error-toast ${isExiting ? 'error-toast-exit' : 'error-toast-enter'} ${errorConfig.className}`}
      role="alert"
      aria-live="polite"
    >
      <div className="error-toast-content">
        <div className="error-toast-icon">{errorConfig.icon}</div>
        <div className="error-toast-body">
          <h4 className="error-toast-title">{errorConfig.title}</h4>
          <p className="error-toast-message">{message}</p>
          {details && (
            <details className="error-toast-details">
              <summary>查看详情</summary>
              <p>{details}</p>
            </details>
          )}
          {onRetry && (
            <button
              onClick={handleRetry}
              className="error-toast-retry-btn"
              type="button"
            >
              重试
            </button>
          )}
        </div>
        <button
          onClick={handleClose}
          className="error-toast-close"
          aria-label="关闭"
          type="button"
        >
          ×
        </button>
      </div>
      {duration > 0 && (
        <div className="error-toast-progress">
          <div
            className="error-toast-progress-bar"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
};

/**
 * 获取错误配置
 */
function getErrorConfig(type: ErrorType): { icon: string; title: string; className: string } {
  switch (type) {
    case 'network':
      return {
        icon: '🌐',
        title: '网络错误',
        className: 'error-toast-network',
      };
    case 'simulation':
      return {
        icon: '🏢',
        title: '模拟错误',
        className: 'error-toast-simulation',
      };
    case 'config':
      return {
        icon: '⚙️',
        title: '配置错误',
        className: 'error-toast-config',
      };
    case 'validation':
      return {
        icon: '⚠️',
        title: '验证错误',
        className: 'error-toast-validation',
      };
    default:
      return {
        icon: '❌',
        title: '错误',
        className: 'error-toast-unknown',
      };
  }
}

/**
 * 错误提示管理器
 * 用于管理多个错误提示
 */
export const ErrorToastContainer: React.FC = () => {
  const [toasts, setToasts] = useState<ErrorToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // 全局错误处理器
  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      const error = event.error;
      showError({
        type: 'unknown',
        message: error?.message || '发生未知错误',
        details: error?.stack,
      });
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const error = event.reason;
      showError({
        type: 'unknown',
        message: error?.message || '异步操作失败',
        details: typeof error === 'string' ? error : error?.stack,
      });
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);

  const showError = useCallback((props: Omit<ErrorToastProps, 'onClose'>) => {
    const id = `error-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    setToasts((prev) => [
      ...prev,
      {
        ...props,
        id,
        timestamp: Date.now(),
      },
    ]);
  }, []);

  return (
    <div className="error-toast-container">
      {toasts.map((toast) => (
        <ErrorToast
          key={toast.id}
          {...toast}
          onClose={() => removeToast(toast.id)}
        />
      ))}
    </div>
  );
};

/**
 * 使用错误提示的 Hook
 */
export function useErrorToast() {
  const [toasts, setToasts] = useState<ErrorToastItem[]>([]);

  const showError = useCallback((props: Omit<ErrorToastProps, 'onClose'>) => {
    const id = `error-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    setToasts((prev) => [
      ...prev,
      {
        ...props,
        id,
        timestamp: Date.now(),
      },
    ]);
    return id;
  }, []);

  const showNetworkError = useCallback(
    (message: string, onRetry?: () => void) => {
      return showError({
        type: 'network',
        message: message || '网络连接失败，请检查网络设置',
        onRetry,
      });
    },
    [showError]
  );

  const showSimulationError = useCallback(
    (message: string, details?: string) => {
      return showError({
        type: 'simulation',
        message: message || '模拟运行失败',
        details,
      });
    },
    [showError]
  );

  const showConfigError = useCallback(
    (message: string, details?: string) => {
      return showError({
        type: 'config',
        message: message || '配置错误',
        details,
      });
    },
    [showError]
  );

  const showValidationError = useCallback(
    (message: string) => {
      return showError({
        type: 'validation',
        message,
        duration: 3000,
      });
    },
    [showError]
  );

  const dismissError = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const dismissAll = useCallback(() => {
    setToasts([]);
  }, []);

  return {
    toasts,
    showError,
    showNetworkError,
    showSimulationError,
    showConfigError,
    showValidationError,
    dismissError,
    dismissAll,
  };
}

export default ErrorToast;
