/**
 * 加载状态和过渡组件
 * 提供科技感加载动画、分数计算加载状态和页面切换效果
 */

import React, { useEffect, useState, useRef } from 'react';

// 加载状态类型
export type LoadingType = 'startup' | 'calculating' | 'transition' | 'saving';

// 加载组件属性
export interface LoadingProps {
  type?: LoadingType;
  message?: string;
  progress?: number; // 0-100
  showProgress?: boolean;
  size?: 'small' | 'medium' | 'large';
  className?: string;
}

// 启动加载属性
export interface StartupLoadingProps {
  onComplete?: () => void;
  minDuration?: number;
  className?: string;
}

// 分数计算加载属性
export interface ScoreCalculatingProps {
  onComplete?: () => void;
  className?: string;
}

// 页面过渡属性
export interface PageTransitionProps {
  children: React.ReactNode;
  duration?: number;
  className?: string;
}

/**
 * 科技感加载动画 - 核心圆圈
 */
const TechSpinner: React.FC<{ size: number }> = ({ size }) => {
  return (
    <div className="tech-spinner" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="spinner-svg">
        {/* 外圈 - 旋转 */}
        <circle
          className="spinner-track"
          cx="50"
          cy="50"
          r="45"
          fill="none"
          stroke="rgba(0, 204, 255, 0.2)"
          strokeWidth="2"
        />
        <circle
          className="spinner-circle spinner-circle-outer"
          cx="50"
          cy="50"
          r="45"
          fill="none"
          stroke="#00ccff"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="70 200"
        />
        {/* 中圈 - 反向旋转 */}
        <circle
          className="spinner-circle spinner-circle-mid"
          cx="50"
          cy="50"
          r="35"
          fill="none"
          stroke="#00a8ff"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="50 150"
        />
        {/* 内圈 - 脉冲 */}
        <circle
          className="spinner-circle spinner-circle-inner"
          cx="50"
          cy="50"
          r="25"
          fill="none"
          stroke="#0088ff"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="30 100"
        />
        {/* 中心点 */}
        <circle
          className="spinner-center"
          cx="50"
          cy="50"
          r="4"
          fill="#00ccff"
        />
      </svg>
    </div>
  );
};

/**
 * 科技感进度条
 */
const TechProgressBar: React.FC<{ progress: number; showGlow?: boolean }> = ({
  progress,
  showGlow = true,
}) => {
  return (
    <div className="tech-progress-container">
      <div className="tech-progress-track">
        <div
          className="tech-progress-fill"
          style={{ width: `${Math.min(Math.max(progress, 0), 100)}%` }}
        >
          {showGlow && <div className="tech-progress-glow" />}
        </div>
      </div>
      <div className="tech-progress-text">{Math.round(progress)}%</div>
    </div>
  );
};

/**
 * 基础加载组件
 */
export const Loading: React.FC<LoadingProps> = ({
  type = 'startup',
  message,
  progress,
  showProgress = true,
  size = 'medium',
  className = '',
}) => {
  const sizeMap = { small: 40, medium: 80, large: 120 };
  const spinnerSize = sizeMap[size];

  const defaultMessages: Record<LoadingType, string> = {
    startup: '系统初始化中...',
    calculating: '计算评分中...',
    transition: '加载中...',
    saving: '保存中...',
  };

  return (
    <div className={`loading-container ${className}`} data-type={type}>
      <div className="loading-content">
        <TechSpinner size={spinnerSize} />
        <div className="loading-message">{message || defaultMessages[type]}</div>
        {showProgress && progress !== undefined && (
          <TechProgressBar progress={progress} />
        )}
      </div>

      <style>{`
        .loading-container {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 200px;
          padding: 40px;
        }

        .loading-content {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 24px;
        }

        .tech-spinner {
          position: relative;
        }

        .spinner-svg {
          width: 100%;
          height: 100%;
          animation: spinner-rotate 3s linear infinite;
        }

        .spinner-circle {
          transform-origin: center;
        }

        .spinner-circle-outer {
          animation: spinner-rotate 2s linear infinite reverse;
        }

        .spinner-circle-mid {
          animation: spinner-rotate 1.5s linear infinite;
        }

        .spinner-circle-inner {
          animation: spinner-rotate 1s linear infinite reverse;
        }

        .spinner-center {
          animation: spinner-pulse 1.5s ease-in-out infinite;
        }

        @keyframes spinner-rotate {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        @keyframes spinner-pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(0.8); }
        }

        .loading-message {
          font-size: 16px;
          color: #aaccff;
          text-align: center;
          letter-spacing: 1px;
          animation: message-fade 2s ease-in-out infinite;
        }

        @keyframes message-fade {
          0%, 100% { opacity: 0.7; }
          50% { opacity: 1; }
        }

        .tech-progress-container {
          width: 200px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
        }

        .tech-progress-track {
          width: 100%;
          height: 4px;
          background: rgba(0, 204, 255, 0.2);
          border-radius: 2px;
          overflow: hidden;
          position: relative;
        }

        .tech-progress-fill {
          height: 100%;
          background: linear-gradient(90deg, #00ccff, #0088ff);
          border-radius: 2px;
          transition: width 0.3s ease;
          position: relative;
          overflow: hidden;
        }

        .tech-progress-glow {
          position: absolute;
          right: 0;
          top: 0;
          bottom: 0;
          width: 20px;
          background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.5));
          animation: progress-glow 1s ease-in-out infinite;
        }

        @keyframes progress-glow {
          0%, 100% { opacity: 0; }
          50% { opacity: 1; }
        }

        .tech-progress-text {
          font-size: 12px;
          color: #00ccff;
          font-family: 'SF Mono', Monaco, monospace;
        }
      `}</style>
    </div>
  );
};

/**
 * 启动加载动画
 */
export const StartupLoading: React.FC<StartupLoadingProps> = ({
  onComplete,
  minDuration = 2000,
  className = '',
}) => {
  const [progress, setProgress] = useState(0);
  const [fadeOut, setFadeOut] = useState(false);
  const startTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    // 加载阶段消息
    // const messages = [
    //   '初始化模拟引擎...',
    //   '加载策略模块...',
    //   '配置渲染器...',
    //   '准备就绪',
    // ];

    const interval = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      const newProgress = Math.min((elapsed / minDuration) * 100, 100);
      setProgress(newProgress);

      if (elapsed >= minDuration && progress >= 100) {
        clearInterval(interval);
        setFadeOut(true);
        setTimeout(() => {
          onComplete?.();
        }, 500);
      }
    }, 50);

    return () => clearInterval(interval);
  }, [minDuration, onComplete, progress]);

  return (
    <div
      className={`startup-loading ${className} ${fadeOut ? 'fade-out' : ''}`}
    >
      <div className="startup-content">
        <div className="startup-logo">
          <TechSpinner size={100} />
        </div>
        <h1 className="startup-title">Elevator Simulator</h1>
        <p className="startup-subtitle">智能电梯调度模拟系统</p>
        <div className="startup-progress">
          <TechProgressBar progress={progress} />
        </div>
        <div className="startup-dots">
          <span className="dot" />
          <span className="dot" />
          <span className="dot" />
        </div>
      </div>

      <style>{`
        .startup-loading {
          position: fixed;
          inset: 0;
          background: linear-gradient(135deg, #0a0f1a 0%, #0d1117 50%, #0a0f1a 100%);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 9999;
          transition: opacity 0.5s ease, visibility 0.5s ease;
        }

        .startup-loading.fade-out {
          opacity: 0;
          visibility: hidden;
        }

        .startup-content {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 24px;
          animation: startup-float 3s ease-in-out infinite;
        }

        @keyframes startup-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }

        .startup-logo {
          filter: drop-shadow(0 0 20px rgba(0, 204, 255, 0.5));
        }

        .startup-title {
          font-size: 32px;
          font-weight: 700;
          background: linear-gradient(135deg, #00ccff 0%, #0088ff 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          margin: 0;
          letter-spacing: 2px;
        }

        .startup-subtitle {
          font-size: 14px;
          color: #6b7a8f;
          margin: 0;
          letter-spacing: 4px;
        }

        .startup-progress {
          width: 300px;
          margin-top: 16px;
        }

        .startup-dots {
          display: flex;
          gap: 8px;
          margin-top: 16px;
        }

        .dot {
          width: 8px;
          height: 8px;
          background: #00ccff;
          border-radius: 50%;
          animation: dot-bounce 1.4s ease-in-out infinite both;
        }

        .dot:nth-child(1) { animation-delay: -0.32s; }
        .dot:nth-child(2) { animation-delay: -0.16s; }

        @keyframes dot-bounce {
          0%, 80%, 100% { transform: scale(0); opacity: 0.5; }
          40% { transform: scale(1); opacity: 1; }
        }
      `}</style>
    </div>
  );
};

/**
 * 分数计算加载状态
 */
export const ScoreCalculating: React.FC<ScoreCalculatingProps> = ({
  onComplete,
  className = '',
}) => {
  const [step, setStep] = useState(0);
  const [progress, setProgress] = useState(0);

  const steps = [
    { label: '分析等待时间数据...', duration: 500 },
    { label: '计算吞吐量指标...', duration: 500 },
    { label: '评估能源效率...', duration: 500 },
    { label: '计算公平性得分...', duration: 500 },
    { label: '生成最终评分...', duration: 300 },
  ];

  useEffect(() => {
    let currentStep = 0;
    let currentProgress = 0;

    const runStep = () => {
      if (currentStep >= steps.length) {
        setTimeout(() => onComplete?.(), 300);
        return;
      }

      setStep(currentStep);
      const stepProgress = steps[currentStep].duration / 50;
      const targetProgress = ((currentStep + 1) / steps.length) * 100;

      const interval = setInterval(() => {
        currentProgress += (targetProgress - currentProgress) / stepProgress;
        setProgress(Math.min(currentProgress, targetProgress));

        if (currentProgress >= targetProgress - 0.1) {
          clearInterval(interval);
          currentStep++;
          runStep();
        }
      }, 50);
    };

    runStep();

    return () => {
      // Cleanup handled by runStep recursion
    };
  }, [onComplete]);

  return (
    <div className={`score-calculating ${className}`}>
      <div className="calculating-content">
        <TechSpinner size={60} />
        <div className="calculating-steps">
          {steps.map((s, index) => (
            <div
              key={index}
              className={`calculating-step ${index === step ? 'active' : ''} ${
                index < step ? 'completed' : ''
              }`}
            >
              <div className="step-indicator">
                {index < step ? (
                  <svg viewBox="0 0 24 24" className="check-icon">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                  </svg>
                ) : (
                  <div className="step-dot" />
                )}
              </div>
              <span className="step-label">{s.label}</span>
            </div>
          ))}
        </div>
        <TechProgressBar progress={progress} />
      </div>

      <style>{`
        .score-calculating {
          background: linear-gradient(135deg, #1a1f2e 0%, #0d1117 100%);
          border-radius: 16px;
          padding: 32px;
          border: 1px solid #30363d;
          min-width: 320px;
        }

        .calculating-content {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 24px;
        }

        .calculating-steps {
          display: flex;
          flex-direction: column;
          gap: 12px;
          width: 100%;
        }

        .calculating-step {
          display: flex;
          align-items: center;
          gap: 12px;
          opacity: 0.5;
          transition: opacity 0.3s ease;
        }

        .calculating-step.active {
          opacity: 1;
        }

        .calculating-step.completed {
          opacity: 0.7;
        }

        .step-indicator {
          width: 20px;
          height: 20px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .step-dot {
          width: 8px;
          height: 8px;
          background: #6b7a8f;
          border-radius: 50%;
          transition: all 0.3s ease;
        }

        .calculating-step.active .step-dot {
          background: #00ccff;
          box-shadow: 0 0 10px rgba(0, 204, 255, 0.5);
          animation: dot-pulse 1s ease-in-out infinite;
        }

        @keyframes dot-pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.2); }
        }

        .check-icon {
          width: 16px;
          height: 16px;
          fill: #4caf50;
        }

        .step-label {
          font-size: 14px;
          color: #c9d1d9;
        }

        .calculating-step.active .step-label {
          color: #00ccff;
        }
      `}</style>
    </div>
  );
};

/**
 * 页面切换淡入淡出效果
 */
export const PageTransition: React.FC<PageTransitionProps> = ({
  children,
  duration = 300,
  className = '',
}) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), 50);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      className={`page-transition ${className} ${isVisible ? 'visible' : ''}`}
      style={{ '--transition-duration': `${duration}ms` } as React.CSSProperties}
    >
      {children}

      <style>{`
        .page-transition {
          opacity: 0;
          transform: translateY(20px);
          transition: opacity var(--transition-duration) ease,
                      transform var(--transition-duration) ease;
        }

        .page-transition.visible {
          opacity: 1;
          transform: translateY(0);
        }
      `}</style>
    </div>
  );
};

/**
 * 骨架屏加载
 */
export const Skeleton: React.FC<{
  width?: string | number;
  height?: string | number;
  circle?: boolean;
  className?: string;
}> = ({ width = '100%', height = 20, circle = false, className = '' }) => {
  return (
    <div
      className={`skeleton ${className}`}
      style={{
        width,
        height,
        borderRadius: circle ? '50%' : '4px',
      }}
    >
      <style>{`
        .skeleton {
          background: linear-gradient(
            90deg,
            rgba(0, 204, 255, 0.1) 25%,
            rgba(0, 204, 255, 0.2) 50%,
            rgba(0, 204, 255, 0.1) 75%
          );
          background-size: 200% 100%;
          animation: skeleton-shimmer 1.5s infinite;
        }

        @keyframes skeleton-shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>
    </div>
  );
};

export default Loading;
