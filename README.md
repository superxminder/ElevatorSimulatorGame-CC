# 电梯模拟器 (Elevator Simulator)

一个教育性的电梯调度策略模拟游戏，帮助用户理解和比较不同的电梯调度算法。

[English](#english) | [中文](#中文)

---

## 中文

### 功能特性

- **3 种调度策略**：SCAN（扫描算法）、SSTF（最短寻道优先）、ZONED（分区调度）
- **实时可视化模拟**：直观展示电梯运行状态和乘客流动
- **四维度评分系统**：等待时间、吞吐量、能源效率、服务公平性
- **全球排行榜**：与世界各地玩家比拼分数
- **策略对比分析**：并排比较不同策略的表现

### 快速开始

```bash
# 安装依赖
npm install

# 运行测试
npm test

# 启动开发服务器
npm run dev

# 构建生产版本
npm run build
```

### Docker 部署

```bash
# 一键部署
docker-compose up --build -d

# 访问
# 前端: http://localhost
# API: http://localhost:3001
```

### 项目架构

Monorepo 结构：

```
├── apps/
│   └── web-client/          # React 前端应用
├── packages/
│   ├── simulation-engine/   # 模拟引擎核心
│   ├── strategy-sdk/        # 策略 SDK
│   ├── scoring-engine/      # 评分系统
│   └── shared-types/        # 共享类型定义
├── services/
│   └── leaderboard-service/ # 排行榜 API 服务
└── docs/                    # 项目文档
```

### 技术栈

- **前端**: React 19, TypeScript, Vite, Zustand
- **后端**: Node.js, Express, TypeScript
- **测试**: Vitest
- **部署**: Docker, Docker Compose

### 文档

- [用户指南](docs/USER-GUIDE.md) - 游戏玩法和策略说明
- [部署指南](docs/DEPLOYMENT.md) - 部署和运维文档
- [API 文档](services/leaderboard-service/API.md) - 排行榜 API 文档

### 截图

![游戏界面](docs/screenshots/game-interface.png)
![排行榜](docs/screenshots/leaderboard.png)

---

## English

### Features

- **3 Scheduling Strategies**: SCAN, SSTF (Shortest Seek Time First), ZONED
- **Real-time Visualization**: Visual demonstration of elevator operations and passenger flow
- **Four-dimensional Scoring**: Wait time, throughput, energy efficiency, service fairness
- **Global Leaderboard**: Compete with players worldwide
- **Strategy Comparison**: Side-by-side comparison of different strategies

### Quick Start

```bash
# Install dependencies
npm install

# Run tests
npm test

# Start development server
npm run dev

# Build for production
npm run build
```

### Docker Deployment

```bash
# One-click deployment
docker-compose up --build -d

# Access
# Frontend: http://localhost
# API: http://localhost:3001
```

### Project Architecture

Monorepo structure:

```
├── apps/
│   └── web-client/          # React frontend application
├── packages/
│   ├── simulation-engine/   # Simulation engine core
│   ├── strategy-sdk/        # Strategy SDK
│   ├── scoring-engine/      # Scoring system
│   └── shared-types/        # Shared type definitions
├── services/
│   └── leaderboard-service/ # Leaderboard API service
└── docs/                    # Project documentation
```

### Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Zustand
- **Backend**: Node.js, Express, TypeScript
- **Testing**: Vitest
- **Deployment**: Docker, Docker Compose

### Documentation

- [User Guide](docs/USER-GUIDE.md) (Chinese) - Gameplay and strategy guide
- [Deployment Guide](docs/DEPLOYMENT.md) (Chinese) - Deployment and operations
- [API Documentation](services/leaderboard-service/API.md) - Leaderboard API reference

### License

MIT License - see [LICENSE](LICENSE) file for details.

---

## 贡献 / Contributing

欢迎提交 Issue 和 Pull Request！

Issues and Pull Requests are welcome!

## 致谢 / Acknowledgments

- 电梯调度算法研究
- React 和 Node.js 社区
- 所有贡献者
