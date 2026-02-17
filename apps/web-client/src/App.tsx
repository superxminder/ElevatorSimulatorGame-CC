import { useEffect, useState, useCallback } from 'react';
import { BuildingCanvas, ControlPanel, ConfigPanel } from './components';
import { StartupLoading, PageTransition } from './components/ui/loading';
import { useSimulationStore } from './store';
import './App.css';
import './styles/background.css';

/**
 * 电梯模拟器主应用
 * 整合 Canvas 渲染、控制面板和配置面板
 *
 * 响应式布局设计：
 * - 桌面端: 左侧边栏 (300px) + 主内容区
 * - 平板端: 左侧边栏 (250px) + 主内容区
 * - 移动端: 垂直堆叠布局
 */

function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);

  const {
    isRunning,
    isRealTimeMode,
    currentStep,
    totalSteps,
    loopPlayback,
    playbackSpeed,
    snapshots,
    currentScore,
    stepForward,
    resetSimulation,
    startSimulation,
    gotoStep,
  } = useSimulationStore();

  // 检测屏幕尺寸
  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth <= 768;
      setIsMobile(mobile);
      if (mobile) {
        setShowSidebar(false);
      } else {
        setShowSidebar(true);
      }
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // 播放循环 - 用于自动跟随最新快照（实时模式）或回放（非实时模式）
  useEffect(() => {
    if (!isRunning) return;

    // 实时模式：自动将 currentStep 设置为最新快照
    if (isRealTimeMode) {
      // 如果有新的快照添加，自动跳转到最新位置
      if (snapshots.length > 0 && currentStep < snapshots.length - 1) {
        gotoStep(snapshots.length - 1);
      }
      return;
    }

    // 非实时模式（回放模式）：按照播放速度自动前进
    if (snapshots.length > 0 && currentStep < snapshots.length - 1) {
      const interval = setInterval(() => {
        if (currentStep >= totalSteps - 1) {
          if (loopPlayback) {
            resetSimulation();
            startSimulation();
          } else {
            useSimulationStore.getState().pauseSimulation();
          }
        } else {
          stepForward(1);
        }
      }, 1000 / playbackSpeed);

      return () => clearInterval(interval);
    }
  }, [isRunning, isRealTimeMode, currentStep, totalSteps, loopPlayback, playbackSpeed, snapshots.length, stepForward, resetSimulation, startSimulation, gotoStep]);

  // 检查模拟是否结束
  const isSimulationEnded = totalSteps > 0 && currentStep >= totalSteps - 1 && !isRunning;

  // 处理加载完成
  const handleLoadingComplete = useCallback(() => {
    setIsLoading(false);
  }, []);

  // 切换侧边栏
  const toggleSidebar = useCallback(() => {
    setShowSidebar((prev) => !prev);
  }, []);

  // 如果还在加载中，显示启动加载动画
  if (isLoading) {
    return <StartupLoading onComplete={handleLoadingComplete} minDuration={2000} />;
  }

  return (
    <PageTransition duration={500}>
      <div className="app-container tech-background">
        {/* 背景光晕效果 */}
        <div className="tech-glow tech-glow-primary" />
        <div className="tech-glow tech-glow-secondary" />
        <div className="tech-glow tech-glow-accent" />

        {/* 浮动粒子 */}
        <div className="particles-container">
          {[...Array(10)].map((_, i) => (
            <div key={i} className="particle" />
          ))}
        </div>

        {/* 扫描线效果 */}
        <div className="scan-line" />

        {/* 顶部标题栏 */}
        <header className="app-header">
          <div className="header-left">
            {/* 移动端菜单按钮 */}
            {isMobile && (
              <button
                className="menu-toggle tech-button"
                onClick={toggleSidebar}
                aria-label="Toggle menu"
              >
                <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                  <path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z" />
                </svg>
              </button>
            )}
            <div className="header-title">
              <h1 className="text-glow">电梯调度模拟器</h1>
              <p>智能电梯调度模拟系统</p>
            </div>
          </div>

          {/* 统计信息摘要 */}
          {currentScore && (
            <div className="header-stats">
              <div className="stat-item">
                <div className="stat-label">总评分</div>
                <div
                  className="stat-value score-value"
                  style={{
                    color:
                      currentScore.totalScore >= 80
                        ? '#4caf50'
                        : currentScore.totalScore >= 60
                        ? '#ff9800'
                        : '#f44336',
                  }}
                >
                  {currentScore.totalScore}
                </div>
              </div>
              <div className="stat-item">
                <div className="stat-label">平均等待</div>
                <div className="stat-value">{currentScore.avgWaitTime.toFixed(1)}s</div>
              </div>
              <div className="stat-item">
                <div className="stat-label">满意度</div>
                <div className="stat-value">{currentScore.passengerSatisfaction.toFixed(0)}%</div>
              </div>
            </div>
          )}
        </header>

        {/* 主内容区 */}
        <div className={`app-main ${showSidebar ? 'sidebar-open' : 'sidebar-closed'}`}>
          {/* 左侧控制面板 */}
          <aside className={`app-sidebar ${showSidebar ? 'visible' : 'hidden'}`}>
            <div className="sidebar-content">
              <ConfigPanel />
              <ControlPanel />
            </div>
            {/* 角标装饰 */}
            <div className="tech-corner tech-corner-tl" />
            <div className="tech-corner tech-corner-tr" />
            <div className="tech-corner tech-corner-bl" />
            <div className="tech-corner tech-corner-br" />
          </aside>

          {/* 遮罩层（移动端） */}
          {isMobile && showSidebar && (
            <div className="sidebar-overlay" onClick={() => setShowSidebar(false)} />
          )}

          {/* 右侧 Canvas 区域 */}
          <main className="app-canvas-container tech-card" style={{ position: 'relative' }}>
            <BuildingCanvas />

            {/* 游戏结束得分面板 */}
            {isSimulationEnded && currentScore && (
              <div
                style={{
                  position: 'absolute',
                  top: '20px',
                  right: '20px',
                  width: '280px',
                  backgroundColor: 'rgba(255, 255, 255, 0.98)',
                  borderRadius: '12px',
                  padding: '20px',
                  boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
                  border: '2px solid #4caf50',
                  zIndex: 100,
                }}
              >
                <h3
                  style={{
                    margin: '0 0 16px 0',
                    fontSize: '18px',
                    color: '#333',
                    textAlign: 'center',
                    borderBottom: '2px solid #e0e0e0',
                    paddingBottom: '12px',
                  }}
                >
                  🎉 模拟结束
                </h3>

                {/* 总得分 */}
                <div
                  style={{
                    textAlign: 'center',
                    marginBottom: '20px',
                    padding: '12px',
                    backgroundColor:
                      currentScore.totalScore >= 80
                        ? '#e8f5e9'
                        : currentScore.totalScore >= 60
                        ? '#fff3e0'
                        : '#ffebee',
                    borderRadius: '8px',
                  }}
                >
                  <div style={{ fontSize: '14px', color: '#666', marginBottom: '4px' }}>总得分</div>
                  <div
                    style={{
                      fontSize: '36px',
                      fontWeight: 'bold',
                      color:
                        currentScore.totalScore >= 80
                          ? '#4caf50'
                          : currentScore.totalScore >= 60
                          ? '#ff9800'
                          : '#f44336',
                    }}
                  >
                    {currentScore.totalScore}
                  </div>
                </div>

                {/* 各项指标 */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '8px 0',
                      borderBottom: '1px solid #f0f0f0',
                    }}
                  >
                    <span style={{ color: '#666', fontSize: '14px' }}>平均等待时间</span>
                    <span style={{ fontWeight: 'bold', color: '#333' }}>
                      {currentScore.avgWaitTime.toFixed(1)}s
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '8px 0',
                      borderBottom: '1px solid #f0f0f0',
                    }}
                  >
                    <span style={{ color: '#666', fontSize: '14px' }}>最长等待时间</span>
                    <span style={{ fontWeight: 'bold', color: '#333' }}>
                      {currentScore.maxWaitTime.toFixed(1)}s
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '8px 0',
                      borderBottom: '1px solid #f0f0f0',
                    }}
                  >
                    <span style={{ color: '#666', fontSize: '14px' }}>平均行程时间</span>
                    <span style={{ fontWeight: 'bold', color: '#333' }}>
                      {currentScore.avgTravelTime.toFixed(1)}s
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '8px 0',
                      borderBottom: '1px solid #f0f0f0',
                    }}
                  >
                    <span style={{ color: '#666', fontSize: '14px' }}>能源消耗</span>
                    <span style={{ fontWeight: 'bold', color: '#333' }}>
                      {currentScore.totalEnergyConsumption.toFixed(0)}
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '8px 0',
                    }}
                  >
                    <span style={{ color: '#666', fontSize: '14px' }}>乘客满意度</span>
                    <span
                      style={{
                        fontWeight: 'bold',
                        color:
                          currentScore.passengerSatisfaction >= 80
                            ? '#4caf50'
                            : currentScore.passengerSatisfaction >= 60
                            ? '#ff9800'
                            : '#f44336',
                      }}
                    >
                      {currentScore.passengerSatisfaction.toFixed(1)}%
                    </span>
                  </div>
                </div>

                {/* 评分等级 */}
                <div
                  style={{
                    marginTop: '16px',
                    padding: '10px',
                    textAlign: 'center',
                    backgroundColor: '#f5f5f5',
                    borderRadius: '6px',
                    fontSize: '14px',
                    fontWeight: 'bold',
                    color: '#333',
                  }}
                >
                  评级:{' '}
                  {currentScore.totalScore >= 90
                    ? 'S - 完美'
                    : currentScore.totalScore >= 80
                    ? 'A - 优秀'
                    : currentScore.totalScore >= 70
                    ? 'B - 良好'
                    : currentScore.totalScore >= 60
                    ? 'C - 及格'
                    : 'D - 需改进'}
                </div>
              </div>
            )}
          </main>
        </div>

        {/* 底部统计面板 */}
        {currentScore && (
          <footer className="app-footer">
            <div className="footer-stats">
              <div className="footer-stat">
                <span className="footer-stat-label">平均等待时间</span>
                <span className="footer-stat-value">
                  {currentScore.avgWaitTime.toFixed(1)}s
                </span>
              </div>
              <div className="tech-divider vertical" />
              <div className="footer-stat">
                <span className="footer-stat-label">最长等待</span>
                <span className="footer-stat-value">
                  {currentScore.maxWaitTime.toFixed(1)}s
                </span>
              </div>
              <div className="tech-divider vertical" />
              <div className="footer-stat">
                <span className="footer-stat-label">平均行程</span>
                <span className="footer-stat-value">
                  {currentScore.avgTravelTime.toFixed(1)}s
                </span>
              </div>
              <div className="tech-divider vertical" />
              <div className="footer-stat">
                <span className="footer-stat-label">能源消耗</span>
                <span className="footer-stat-value">
                  {currentScore.totalEnergyConsumption.toFixed(0)}
                </span>
              </div>
              <div className="tech-divider vertical" />
              <div className="footer-stat">
                <span className="footer-stat-label">乘客满意度</span>
                <span className="footer-stat-value">
                  {currentScore.passengerSatisfaction.toFixed(1)}%
                </span>
              </div>
            </div>
          </footer>
        )}
      </div>
    </PageTransition>
  );
}

export default App;
