/**
 * Error Boundary Component
 * 捕获 React 组件树中的 JavaScript 错误，防止整个应用崩溃
 */

import React, { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

/**
 * 错误边界组件
 * 捕获子组件树中的错误并显示备用 UI
 */
export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): State {
    // 更新 state 使下一次渲染能够显示降级后的 UI
    return {
      hasError: true,
      error,
      errorInfo: null,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // 你同样可以将错误日志上报给服务器
    console.error('Error caught by ErrorBoundary:', error, errorInfo);

    this.setState({
      error,
      errorInfo,
    });

    // 调用外部错误处理回调
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }

    // 可以发送到错误追踪服务（如 Sentry）
    this.reportError(error, errorInfo);
  }

  private reportError(error: Error, errorInfo: ErrorInfo): void {
    // 这里可以集成 Sentry、LogRocket 等错误追踪服务
    // 示例：
    // Sentry.captureException(error, { extra: errorInfo });

    // 开发环境下打印详细信息
    if (import.meta.env.DEV) {
      console.group('ErrorBoundary Report');
      console.error('Error:', error);
      console.error('Component Stack:', errorInfo.componentStack);
      console.groupEnd();
    }
  }

  private handleReset = (): void => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  private handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      // 自定义降级 UI
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="error-boundary">
          <div className="error-boundary-content">
            <div className="error-icon">⚠️</div>
            <h2 className="error-title">出错了</h2>
            <p className="error-message">
              应用程序遇到了意外错误，请尝试刷新页面。
            </p>

            {import.meta.env.DEV && this.state.error && (
              <div className="error-details">
                <details>
                  <summary>错误详情（仅开发环境可见）</summary>
                  <pre className="error-stack">
                    {this.state.error.toString()}
                    {this.state.errorInfo?.componentStack}
                  </pre>
                </details>
              </div>
            )}

            <div className="error-actions">
              <button
                onClick={this.handleReset}
                className="error-btn error-btn-primary"
              >
                重试
              </button>
              <button
                onClick={this.handleReload}
                className="error-btn error-btn-secondary"
              >
                刷新页面
              </button>
            </div>
          </div>

          <style>{`
            .error-boundary {
              display: flex;
              align-items: center;
              justify-content: center;
              min-height: 100vh;
              padding: 20px;
              background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
              color: #fff;
            }

            .error-boundary-content {
              max-width: 600px;
              text-align: center;
              padding: 40px;
              background: rgba(255, 255, 255, 0.05);
              border-radius: 16px;
              backdrop-filter: blur(10px);
              border: 1px solid rgba(255, 255, 255, 0.1);
            }

            .error-icon {
              font-size: 64px;
              margin-bottom: 20px;
            }

            .error-title {
              font-size: 28px;
              font-weight: 600;
              margin-bottom: 12px;
              color: #ff6b6b;
            }

            .error-message {
              font-size: 16px;
              color: rgba(255, 255, 255, 0.7);
              margin-bottom: 24px;
              line-height: 1.6;
            }

            .error-details {
              margin: 20px 0;
              text-align: left;
            }

            .error-details summary {
              cursor: pointer;
              color: #4ecdc4;
              font-weight: 500;
              padding: 10px 0;
            }

            .error-stack {
              background: rgba(0, 0, 0, 0.3);
              padding: 16px;
              border-radius: 8px;
              overflow-x: auto;
              font-size: 12px;
              color: #ff6b6b;
              margin-top: 10px;
              text-align: left;
              white-space: pre-wrap;
              word-break: break-word;
            }

            .error-actions {
              display: flex;
              gap: 12px;
              justify-content: center;
              margin-top: 24px;
            }

            .error-btn {
              padding: 12px 24px;
              border-radius: 8px;
              font-size: 16px;
              font-weight: 500;
              cursor: pointer;
              transition: all 0.2s ease;
              border: none;
            }

            .error-btn-primary {
              background: linear-gradient(135deg, #4ecdc4 0%, #44a08d 100%);
              color: white;
            }

            .error-btn-primary:hover {
              transform: translateY(-2px);
              box-shadow: 0 4px 12px rgba(78, 205, 196, 0.4);
            }

            .error-btn-secondary {
              background: rgba(255, 255, 255, 0.1);
              color: white;
              border: 1px solid rgba(255, 255, 255, 0.2);
            }

            .error-btn-secondary:hover {
              background: rgba(255, 255, 255, 0.15);
            }
          `}</style>
        </div>
      );
    }

    return this.props.children;
  }
}

/**
 * 高阶组件：为组件添加错误边界
 */
export function withErrorBoundary<P extends object>(
  Component: React.ComponentType<P>,
  fallback?: ReactNode
): React.ComponentType<P> {
  return function WithErrorBoundaryWrapper(props: P) {
    return (
      <ErrorBoundary fallback={fallback}>
        <Component {...props} />
      </ErrorBoundary>
    );
  };
}

export default ErrorBoundary;
