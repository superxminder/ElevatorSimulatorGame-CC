import React, { useState } from 'react';
import { useConfigStore, useSimulationStore } from '../store';
import { ALGORITHM_OPTIONS } from '../types/config';
import { SimulationService } from '../services';

/**
 * 将分钟数转换为 HH:MM 格式
 */
function minutesToTimeString(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
}

/**
 * 将 HH:MM 格式转换为分钟数
 */
function timeStringToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return hours * 60 + minutes;
}

/**
 * 格式化时间显示（例如：390 -> "6:30 AM"）
 */
function formatTimeDisplay(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
  return `${displayHours}:${mins.toString().padStart(2, '0')} ${period}`;
}

/**
 * 参数配置面板
 * 用于配置模拟参数、算法选择和可视化设置
 * UI参数与模拟逻辑分离存储
 */

export interface ConfigPanelProps {
  /** 容器类名 */
  className?: string;
}

export const ConfigPanel: React.FC<ConfigPanelProps> = ({ className }) => {
  const [activeTab, setActiveTab] = useState<'simulation' | 'visual' | 'algorithm'>('simulation');

  // 配置 store
  const {
    simulation: simConfig,
    visual: visualConfig,
    algorithm: algorithmConfig,
    updateSimulationConfig,
    updateVisualConfig,
    setAlgorithmType,
    setCustomAlgorithmCode,
    resetSimulationConfig,
    resetVisualConfig,
    generateSimulationConfig,
  } = useConfigStore();

  // 模拟 store（用于检查是否可以修改）
  const { isRunning, runSimulation } = useSimulationStore();

  // 检查是否可以编辑（运行中不能修改某些参数）
  const isEditable = !isRunning;

  // 生成随机种子
  const generateSeed = () => {
    updateSimulationConfig({ seed: SimulationService.generateSeed() });
  };

  // 应用配置并启动模拟
  const applyConfig = () => {
    if (isRunning) return;
    const config = generateSimulationConfig();
    runSimulation(config);
  };

  return (
    <div
      className={className}
      data-testid="config-panel"
      style={{
        padding: '16px',
        backgroundColor: '#fff',
        borderRadius: '8px',
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
      }}
    >
      <h3 style={{ margin: '0 0 16px 0', fontSize: '16px', color: '#333' }}>
        参数配置
      </h3>

      {/* 操作按钮 - 移到顶端 */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
        <button
          data-testid="reset-config"
          onClick={resetSimulationConfig}
          style={{
            flex: 1,
            padding: '10px',
            backgroundColor: '#f5f5f5',
            color: '#333',
            border: '1px solid #ddd',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '13px',
            fontWeight: 'bold',
          }}
        >
          重置
        </button>
        <button
          data-testid="run-button"
          onClick={applyConfig}
          disabled={!isEditable}
          style={{
            flex: 2,
            padding: '10px',
            backgroundColor: isEditable ? '#4caf50' : '#ccc',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            cursor: isEditable ? 'pointer' : 'not-allowed',
            fontSize: '13px',
            fontWeight: 'bold',
          }}
        >
          应用并开始
        </button>
      </div>

      {/* 标签页切换 */}
      <div style={{ display: 'flex', gap: '4px', marginBottom: '16px' }}>
        {[
          { key: 'simulation', label: '模拟' },
          { key: 'visual', label: '视觉' },
          { key: 'algorithm', label: '算法' },
        ].map((tab) => (
          <button
            key={tab.key}
            data-testid={`tab-${tab.key}`}
            onClick={() => setActiveTab(tab.key as typeof activeTab)}
            style={{
              flex: 1,
              padding: '8px 12px',
              backgroundColor: activeTab === tab.key ? '#2196f3' : '#f5f5f5',
              color: activeTab === tab.key ? '#fff' : '#333',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '12px',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 模拟参数配置 */}
      {activeTab === 'simulation' && (
        <div>
          {!isEditable && (
            <div
              data-testid="running-warning"
              style={{
                padding: '8px',
                marginBottom: '12px',
                backgroundColor: '#fff3cd',
                borderRadius: '4px',
                fontSize: '12px',
                color: '#856404',
              }}
            >
              模拟运行中，请先停止以编辑参数
            </div>
          )}

          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '4px' }}>
              楼层数: {simConfig.floorCount}
            </label>
            <input
              type="range"
              data-testid="floor-slider"
              min={2}
              max={50}
              value={simConfig.floorCount}
              onChange={(e) => updateSimulationConfig({ floorCount: parseInt(e.target.value) })}
              disabled={!isEditable}
              style={{ width: '100%' }}
            />
          </div>

          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '4px' }}>
              电梯数量: {simConfig.elevatorCount}
            </label>
            <input
              type="range"
              data-testid="elevator-slider"
              min={1}
              max={8}
              value={simConfig.elevatorCount}
              onChange={(e) => updateSimulationConfig({ elevatorCount: parseInt(e.target.value) })}
              disabled={!isEditable}
              style={{ width: '100%' }}
            />
          </div>

          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '4px' }}>
              电梯容量: {simConfig.elevatorCapacity}
            </label>
            <input
              type="range"
              min={2}
              max={20}
              value={simConfig.elevatorCapacity}
              onChange={(e) => updateSimulationConfig({ elevatorCapacity: parseInt(e.target.value) })}
              disabled={!isEditable}
              style={{ width: '100%' }}
            />
          </div>

          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '4px' }}>
              乘客生成密度
            </label>
            <select
              data-testid="passenger-rate-select"
              value={simConfig.passengerSpawnLevel}
              onChange={(e) => updateSimulationConfig({ passengerSpawnLevel: e.target.value as 'low' | 'medium' | 'high' })}
              disabled={!isEditable}
              style={{
                width: '100%',
                padding: '8px',
                borderRadius: '4px',
                border: '1px solid #ddd',
                fontSize: '12px',
              }}
            >
              <option value="low">稀疏</option>
              <option value="medium">中等</option>
              <option value="high">密集</option>
            </select>
          </div>

          {/* 时间配置 */}
          <div style={{ marginBottom: '12px', padding: '12px', backgroundColor: '#f9f9f9', borderRadius: '4px' }}>
            <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '8px', fontWeight: 'bold' }}>
              模拟时间范围
            </label>

            <div style={{ marginBottom: '8px' }}>
              <label style={{ display: 'block', fontSize: '11px', color: '#888', marginBottom: '4px' }}>
                开始时间: {formatTimeDisplay(simConfig.startTimeMinutes)}
              </label>
              <input
                type="time"
                value={minutesToTimeString(simConfig.startTimeMinutes)}
                onChange={(e) => {
                  const minutes = timeStringToMinutes(e.target.value);
                  updateSimulationConfig({ startTimeMinutes: minutes });
                }}
                disabled={!isEditable}
                style={{
                  width: '100%',
                  padding: '6px',
                  borderRadius: '4px',
                  border: '1px solid #ddd',
                  fontSize: '12px',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '11px', color: '#888', marginBottom: '4px' }}>
                结束时间: {formatTimeDisplay(simConfig.endTimeMinutes)}
              </label>
              <input
                type="time"
                value={minutesToTimeString(simConfig.endTimeMinutes)}
                onChange={(e) => {
                  const minutes = timeStringToMinutes(e.target.value);
                  updateSimulationConfig({ endTimeMinutes: minutes });
                }}
                disabled={!isEditable}
                style={{
                  width: '100%',
                  padding: '6px',
                  borderRadius: '4px',
                  border: '1px solid #ddd',
                  fontSize: '12px',
                }}
              />
            </div>

            <div style={{ marginTop: '8px', fontSize: '11px', color: '#999' }}>
              持续时长: {simConfig.endTimeMinutes - simConfig.startTimeMinutes} 分钟
            </div>
          </div>

          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '4px' }}>
              随机种子
            </label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                data-testid="seed-input"
                value={simConfig.seed || ''}
                onChange={(e) => updateSimulationConfig({ seed: e.target.value })}
                placeholder="留空自动生成"
                disabled={!isEditable}
                style={{
                  flex: 1,
                  padding: '8px',
                  borderRadius: '4px',
                  border: '1px solid #ddd',
                  fontSize: '12px',
                }}
              />
              <button
                data-testid="generate-seed"
                onClick={generateSeed}
                disabled={!isEditable}
                style={{
                  padding: '8px 12px',
                  backgroundColor: isEditable ? '#2196f3' : '#ccc',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: isEditable ? 'pointer' : 'not-allowed',
                  fontSize: '12px',
                }}
              >
                生成
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 可视化配置 */}
      {activeTab === 'visual' && (
        <div data-testid="visual-config">
          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '4px' }}>
              楼层高度: {visualConfig.floorHeight}px
            </label>
            <input
              type="range"
              data-testid="floor-height-slider"
              min={40}
              max={120}
              value={visualConfig.floorHeight}
              onChange={(e) => updateVisualConfig({ floorHeight: parseInt(e.target.value) })}
              style={{ width: '100%' }}
            />
          </div>

          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '4px' }}>
              电梯宽度: {visualConfig.elevatorWidth}px
            </label>
            <input
              type="range"
              min={40}
              max={100}
              value={visualConfig.elevatorWidth}
              onChange={(e) => updateVisualConfig({ elevatorWidth: parseInt(e.target.value) })}
              style={{ width: '100%' }}
            />
          </div>

          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'flex', alignItems: 'center', fontSize: '12px', color: '#666', cursor: 'pointer' }}>
              <input
                type="checkbox"
                data-testid="animation-smoothing-checkbox"
                checked={visualConfig.animationSmoothing}
                onChange={(e) => updateVisualConfig({ animationSmoothing: e.target.checked })}
                style={{ marginRight: '8px' }}
              />
              启用动画平滑
            </label>
          </div>

          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '8px' }}>
              颜色设置
            </label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {[
                { key: 'elevatorColor', label: '电梯' },
                { key: 'doorColor', label: '门' },
                { key: 'passengerColor', label: '乘客' },
              ].map(({ key, label }) => (
                <div key={key} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <input
                    type="color"
                    value={visualConfig[key as keyof typeof visualConfig] as string}
                    onChange={(e) => updateVisualConfig({ [key]: e.target.value })}
                    style={{ width: '24px', height: '24px', border: 'none', cursor: 'pointer' }}
                  />
                  <span style={{ fontSize: '11px', color: '#666' }}>{label}</span>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={resetVisualConfig}
            style={{
              width: '100%',
              padding: '8px',
              backgroundColor: '#f5f5f5',
              color: '#333',
              border: '1px solid #ddd',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '12px',
            }}
          >
            恢复默认
          </button>
        </div>
      )}

      {/* 算法配置 */}
      {activeTab === 'algorithm' && (
        <div>
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '8px' }}>
              调度算法
            </label>
            <select
              data-testid="strategy-select"
              value={algorithmConfig.type}
              onChange={(e) => setAlgorithmType(e.target.value as typeof algorithmConfig.type)}
              disabled={!isEditable}
              style={{
                width: '100%',
                padding: '8px',
                borderRadius: '4px',
                border: '1px solid #ddd',
                fontSize: '12px',
                marginBottom: '12px',
              }}
            >
              <optgroup label="基础策略">
                {ALGORITHM_OPTIONS.filter(a => a.category === 'basic').map((algo) => (
                  <option key={algo.value} value={algo.value}>
                    {algo.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="高级策略">
                {ALGORITHM_OPTIONS.filter(a => a.category === 'advanced' && a.value !== 'custom').map((algo) => (
                  <option key={algo.value} value={algo.value}>
                    {algo.label}
                  </option>
                ))}
              </optgroup>
            </select>

            {/* 显示选中策略的描述 */}
            <div
              data-testid="algorithm-description"
              style={{
                padding: '12px',
                backgroundColor: '#f5f5f5',
                borderRadius: '4px',
                fontSize: '12px',
                color: '#666',
              }}
            >
              {ALGORITHM_OPTIONS.find(a => a.value === algorithmConfig.type)?.description}
            </div>
          </div>

          {algorithmConfig.type === 'custom' && (
            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '4px' }}>
                自定义算法代码
              </label>
              <textarea
                value={algorithmConfig.customCode || ''}
                onChange={(e) => setCustomAlgorithmCode(e.target.value)}
                placeholder="// 在此输入您的自定义调度算法..."
                style={{
                  width: '100%',
                  height: '150px',
                  padding: '8px',
                  fontFamily: 'monospace',
                  fontSize: '12px',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  resize: 'vertical',
                }}
              />
              <div style={{ fontSize: '11px', color: '#999', marginTop: '4px' }}>
                返回目标楼层的 JavaScript/TypeScript 函数
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ConfigPanel;
