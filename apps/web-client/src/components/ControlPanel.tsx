import React from 'react';
import { useSimulationStore } from '../store';

/**
 * 模拟播放控制面板
 * 提供播放、暂停、重置、步进等控制功能
 */

export interface ControlPanelProps {
  /** 容器类名 */
  className?: string;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({ className }) => {
  const {
    isRunning,
    currentStep,
    totalSteps,
    playbackSpeed,
    loopPlayback,
    isRealTimeMode,
    startSimulation,
    pauseSimulation,
    resetSimulation,
    stepForward,
    stepBackward,
    setPlaybackSpeed,
    setLoopPlayback,
    gotoStep,
    stepForwardRealTime,
  } = useSimulationStore();

  // 播放速度选项
  const speedOptions = [0.5, 1, 2, 5, 10];

  // 进度百分比
  const progressPercent = totalSteps > 0 ? (currentStep / (totalSteps - 1)) * 100 : 0;

  // 格式化时间显示
  const formatStepDisplay = () => {
    if (totalSteps === 0) return '0 / 0';
    return `${currentStep + 1} / ${totalSteps}`;
  };

  // 处理单步前进
  const handleStepForward = () => {
    if (isRealTimeMode) {
      stepForwardRealTime();
    } else {
      stepForward(1);
    }
  };

  // 检查是否有模拟数据
  const hasData = totalSteps > 0;

  return (
    <div
      className={className}
      data-testid="control-panel"
      style={{
        padding: '16px',
        backgroundColor: '#fff',
        borderRadius: '8px',
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
      }}
    >
      <h3 style={{ margin: '0 0 16px 0', fontSize: '16px', color: '#333' }}>
        播放控制
      </h3>

      {/* 主控制按钮 - 停止/继续 */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
        {isRunning ? (
          <button
            data-testid="pause-button"
            onClick={pauseSimulation}
            style={{
              flex: 1,
              padding: '10px 16px',
              backgroundColor: '#ff9800',
              color: '#fff',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 'bold',
            }}
          >
            ⏸ 暂停
          </button>
        ) : (
          <button
            data-testid="start-button"
            onClick={startSimulation}
            disabled={!hasData}
            style={{
              flex: 1,
              padding: '10px 16px',
              backgroundColor: hasData ? '#4caf50' : '#ccc',
              color: '#fff',
              border: 'none',
              borderRadius: '4px',
              cursor: hasData ? 'pointer' : 'not-allowed',
              opacity: hasData ? 1 : 0.5,
              fontSize: '14px',
              fontWeight: 'bold',
            }}
          >
            ▶ 继续
          </button>
        )}

        <button
          data-testid="reset-button"
          onClick={resetSimulation}
          style={{
            padding: '10px 16px',
            backgroundColor: '#f44336',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '14px',
          }}
        >
          ⏹ 重置
        </button>
      </div>

      {/* 步进控制 */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
        <button
          data-testid="step-backward"
          onClick={() => stepBackward(1)}
          disabled={currentStep === 0 || isRunning}
          style={{
            flex: 1,
            padding: '8px 12px',
            backgroundColor: '#e0e0e0',
            color: '#333',
            border: 'none',
            borderRadius: '4px',
            cursor: currentStep === 0 || isRunning ? 'not-allowed' : 'pointer',
            opacity: currentStep === 0 || isRunning ? 0.5 : 1,
            fontSize: '12px',
          }}
        >
          ⏮ 后退
        </button>

        <button
          data-testid="step-forward"
          onClick={handleStepForward}
          disabled={isRunning && !isRealTimeMode}
          style={{
            flex: 1,
            padding: '8px 12px',
            backgroundColor: '#e0e0e0',
            color: '#333',
            border: 'none',
            borderRadius: '4px',
            cursor: isRunning && !isRealTimeMode ? 'not-allowed' : 'pointer',
            opacity: isRunning && !isRealTimeMode ? 0.5 : 1,
            fontSize: '12px',
          }}
        >
          前进 ⏭
        </button>
      </div>

      {/* 进度条 */}
      <div style={{ marginBottom: '16px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginBottom: '4px',
            fontSize: '12px',
            color: '#666',
          }}
        >
          <span>进度</span>
          <span data-testid="step-display">{formatStepDisplay()}</span>
        </div>
        <input
          type="range"
          data-testid="progress-slider"
          min={0}
          max={Math.max(totalSteps - 1, 0)}
          value={currentStep}
          onChange={(e) => gotoStep(parseInt(e.target.value))}
          disabled={totalSteps === 0}
          style={{
            width: '100%',
            height: '8px',
            cursor: totalSteps === 0 ? 'not-allowed' : 'pointer',
            opacity: totalSteps === 0 ? 0.5 : 1,
          }}
        />
        <div
          style={{
            height: '4px',
            backgroundColor: '#e0e0e0',
            borderRadius: '2px',
            marginTop: '4px',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${progressPercent}%`,
              backgroundColor: '#4caf50',
              borderRadius: '2px',
              transition: 'width 0.1s ease',
            }}
          />
        </div>
      </div>

      {/* 播放速度 */}
      <div style={{ marginBottom: '16px' }}>
        <label
          data-testid="speed-label"
          style={{
            display: 'block',
            marginBottom: '8px',
            fontSize: '12px',
            color: '#666',
          }}
        >
          播放速度: {playbackSpeed}x
        </label>
        <div style={{ display: 'flex', gap: '4px' }} data-testid="speed-control">
          {speedOptions.map((speed) => {
            const isActive = Math.abs(playbackSpeed - speed) < 0.01;
            return (
              <button
                key={speed}
                data-testid={`speed-${speed}x`}
                onClick={() => {
                  console.log(`Speed button clicked: ${speed}x`);
                  setPlaybackSpeed(speed);
                }}
                style={{
                  flex: 1,
                  padding: '6px 8px',
                  backgroundColor: isActive ? '#2196f3' : '#f5f5f5',
                  color: isActive ? '#fff' : '#333',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '11px',
                  fontWeight: isActive ? 'bold' : 'normal',
                }}
              >
                {speed}x
              </button>
            );
          })}
        </div>
      </div>

      {/* 循环播放 */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <label style={{ fontSize: '12px', color: '#666', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={loopPlayback}
            onChange={(e) => setLoopPlayback(e.target.checked)}
            style={{ marginRight: '8px' }}
          />
          循环播放
        </label>
      </div>

      {/* 状态指示 */}
      <div
        data-testid="simulation-status"
        style={{
          marginTop: '16px',
          padding: '8px',
          backgroundColor: isRunning ? '#e8f5e9' : '#f5f5f5',
          borderRadius: '4px',
          textAlign: 'center',
          fontSize: '12px',
          color: isRunning ? '#4caf50' : '#666',
        }}
      >
        {totalSteps === 0
          ? '请配置参数并点击"应用并开始"'
          : isRunning
          ? '▶ 运行中'
          : '⏸ 已暂停'}
      </div>

      {/* 实时模式指示 */}
      {isRealTimeMode && (
        <div
          style={{
            marginTop: '8px',
            padding: '4px',
            backgroundColor: '#e3f2fd',
            borderRadius: '4px',
            textAlign: 'center',
            fontSize: '11px',
            color: '#2196f3',
          }}
        >
          实时模拟模式
        </div>
      )}
    </div>
  );
};

export default ControlPanel;
