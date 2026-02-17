# 电梯模拟器游戏 - 玩家旅程图

## 文档说明
本文档描述玩家从进入游戏到提交分数的完整流程，使用 Mermaid 流程图语法绘制。

---

## 1. 整体玩家旅程流程图

```mermaid
flowchart TD
    Start([玩家进入游戏]) --> Landing[ landing page ]
    Landing --> { 首次访问? }

    { 首次访问? } -->|是| Tutorial[ 显示简短教程 ]
    { 首次访问? } -->|否| Config[ 进入配置页面 ]

    Tutorial --> Config

    Config --> SelectElevator[ 选择电梯数量 1-8 ]
    Config --> SelectStrategy[ 选择调度策略 ]
    Config --> SelectTraffic[ 选择乘客生成率 ]

    SelectElevator --> ValidateConfig{ 配置有效? }
    SelectStrategy --> ValidateConfig
    SelectTraffic --> ValidateConfig

    ValidateConfig -->|否| ShowError[ 显示错误提示 ]
    ShowError --> Config

    ValidateConfig -->|是| StartSim[ 点击开始模拟 ]
    StartSim --> Loading[ 加载模拟场景 ]

    Loading --> Simulation[ 模拟运行中 ]
    Simulation --> Observe[ 玩家观察电梯运行 ]
    Simulation --> CheckStats[ 查看实时统计 ]

    Simulation --> { 5分钟结束? }
    { 5分钟结束? } -->|否| Simulation
    { 5分钟结束? } -->|是| Results[ 显示结果页面 ]

    Results --> ShowScore[ 显示效率评分 ]
    Results --> ShowDetails[ 显示详细数据 ]
    Results --> ShowRank[ 显示预估排名 ]

    ShowScore --> NextAction{ 下一步行动? }
    ShowDetails --> NextAction
    ShowRank --> NextAction

    NextAction -->|再试一次| SameConfig[ 使用相同配置 ]
    SameConfig --> StartSim

    NextAction -->|修改配置| Config

    NextAction -->|提交成绩| EnterName[ 输入用户名 ]
    EnterName --> ValidateName{ 名称有效? }
    ValidateName -->|否| ShowNameError[ 显示错误 ]
    ShowNameError --> EnterName

    ValidateName -->|是| Submit[ 提交到排行榜 ]
    Submit --> Success[ 显示提交成功 ]

    Success --> ViewLeaderboard[ 查看排行榜 ]
    ViewLeaderboard --> Filter[ 筛选/搜索 ]
    ViewLeaderboard --> FindMe[ 查找我的排名 ]

    NextAction -->|直接查看| ViewLeaderboard

    ViewLeaderboard --> Exit([退出游戏])

    style Start fill:#90EE90
    style Exit fill:#FFB6C1
    style Simulation fill:#87CEEB
    style Results fill:#FFD700
    style Submit fill:#DDA0DD
```

---

## 2. 详细阶段说明

### 阶段 1：首次进入

```mermaid
flowchart LR
    A[玩家访问URL] --> B{本地存储有用户ID?}
    B -->|否| C[显示欢迎弹窗]
    B -->|是| D[识别为回归玩家]
    C --> E[简短游戏介绍]
    E --> F[可选：查看教程]
    D --> G[显示上次成绩]
    F --> H[进入配置页面]
    G --> H
```

**关键体验点**：
- 首屏加载时间 < 3秒
- 欢迎弹窗可跳过（老玩家）
- 自动识别回归玩家，显示个人记录

---

### 阶段 2：配置参数

```mermaid
flowchart TD
    A[进入配置页面] --> B[电梯数量选择]
    A --> C[策略选择]
    A --> D[乘客生成率]

    B --> B1[滑块 1-8]
    B1 --> B2[实时预览电梯数量]

    C --> C1[三选一卡片]
    C1 --> C2[点击显示策略说明]
    C2 --> C3[悬停显示简介]

    D --> D1[低/中/高三档]
    D1 --> D2[显示具体数值范围]

    B2 --> E[配置完成检查]
    C3 --> E
    D2 --> E

    E -->|全部完成| F[开始按钮高亮]
    E -->|有缺失| G[提示完成配置]
```

**关键体验点**：
- 默认配置已填充（3部电梯、SCAN策略、中等流量）
- 可立即点击开始，无需配置
- 策略说明一键可达

---

### 阶段 3：运行模拟

```mermaid
flowchart LR
    A[点击开始] --> B[3秒倒计时]
    B --> C[模拟启动]

    C --> D[主视图]
    C --> E[统计面板]

    D --> D1[20层建筑可视化]
    D --> D2[电梯实时移动]
    D --> D3[乘客上下动画]

    E --> E1[已运送人数]
    E --> E2[平均等待时间]
    E --> E3[当前时间]
    E --> E4[速度控制 1x/2x/4x]

    D2 --> F{5分钟结束?}
    E3 --> F
    F -->|否| C
    F -->|是| G[自动停止]
```

**关键体验点**：
- 可视化清晰易懂
- 统计信息一目了然
- 支持加速播放（2x/4x）

---

### 阶段 4：查看结果

```mermaid
flowchart TD
    A[模拟结束] --> B[结果页面]

    B --> C[效率评分大字体显示]
    B --> D[等级徽章动画]
    B --> E[详细数据统计]
    B --> F[与上次对比]

    C --> C1[数字滚动动画]
    D --> D1[S/A/B/C/D等级]

    E --> E1[运送人数]
    E --> E2[平均等待时间]
    E --> E3[策略类型]
    E --> E4[电梯数量]

    F --> F1[评分变化]
    F --> F2[排名变化]

    B --> G[行动按钮]
    G --> G1[再试一次]
    G --> G2[修改配置]
    G --> G3[提交成绩]
    G --> G4[查看排行榜]
```

**关键体验点**：
- 评分展示有仪式感（动画效果）
- 清晰展示改进空间
- 行动按钮突出显示

---

### 阶段 5：重试或提交

```mermaid
flowchart LR
    A[结果页面] --> B{玩家选择}

    B -->|再试一次| C[相同配置立即开始]
    B -->|修改配置| D[返回配置页保留默认值]

    B -->|提交成绩| E[输入用户名]
    E --> F{有效?}
    F -->|否| G[显示错误提示]
    G --> E
    F -->|是| H[提交中...]
    H --> I[成功提示]

    I --> J{是否查看排行榜?}
    J -->|是| K[跳转排行榜]
    J -->|否| L[留在结果页]

    B -->|查看排行榜| K
```

**关键体验点**：
- 再试一次无需重新配置
- 提交流程简单快速
- 用户名可匿名

---

### 阶段 6：查看排行榜

```mermaid
flowchart TD
    A[进入排行榜] --> B[加载前100名]

    B --> C[列表展示]
    C --> C1[排名]
    C --> C2[用户名]
    C --> C3[效率评分]
    C --> C4[策略类型标签]

    A --> D[筛选功能]
    D --> D1[按策略筛选]
    D --> D2[按电梯数筛选]

    A --> E[搜索功能]
    E --> E1[搜索用户名]

    A --> F[我的排名]
    F --> F1[高亮显示玩家位置]
    F --> F2[显示具体排名数字]

    C --> G[点击记录]
    G --> H[查看该记录详情]
```

**关键体验点**：
- 前100名快速加载
- 个人排名一键可达
- 支持多维度筛选

---

## 3. 玩家情绪曲线

```mermaid
xychart-beta
    title "玩家情绪曲线"
    x-axis ["进入", "配置", "等待开始", "观察模拟", "结果揭晓", "提交成绩", "查看排名"]
    y-axis "情绪指数" 0 --> 100
    line [60, 50, 65, 70, 85, 75, 80]

    annotation "好奇心" {"进入": 60}
    annotation "决策压力" {"配置": 50}
    annotation "期待" {"等待开始": 65}
    annotation "沉浸" {"观察模拟": 70}
    annotation "成就感" {"结果揭晓": 85}
    annotation "社交满足" {"查看排名": 80}
```

---

## 4. 关键决策点

| 阶段 | 决策点 | 玩家选择 | 设计目标 |
|------|--------|----------|----------|
| 配置 | 电梯数量 | 1-8部 | 让玩家感受资源约束 |
| 配置 | 策略选择 | 三种策略 | 教育玩家算法差异 |
| 模拟 | 速度控制 | 1x/2x/4x | 适应不同玩家偏好 |
| 结果 | 下一步 | 重试/提交/查看 | 提供清晰行动路径 |
| 排行榜 | 筛选 | 策略/电梯数 | 发现不同维度的优秀玩家 |

---

## 5. 流失风险点

```mermaid
flowchart TD
    A[潜在流失点] --> B[首次进入加载过慢]
    A --> C[配置过于复杂]
    A --> D[模拟过程无聊]
    A --> E[结果令人失望]
    A --> F[提交流程繁琐]

    B --> B1[优化：首屏<3秒]
    C --> C1[优化：提供默认配置]
    D --> D1[优化：支持加速+实时反馈]
    E --> E1[优化：鼓励性文案+改进建议]
    F --> F1[优化：一键匿名提交]
```

**缓解措施**：
1. **加载优化**：核心资源预加载，首屏快速呈现
2. **配置简化**：默认配置可直接开始，降低决策门槛
3. **过程优化**：支持4倍速，实时统计保持注意力
4. **结果优化**：即使低分也给予鼓励，提供改进建议
5. **提交优化**：支持匿名提交，无需注册

---

## 6. 玩家类型与旅程差异

### 6.1 探索型玩家

```mermaid
flowchart LR
    A[进入] --> B[尝试不同策略]
    B --> C[对比结果]
    C --> D[寻找最优解]
    D --> E[提交最佳成绩]
```

**特点**：喜欢尝试各种组合，追求理论最优
**需求**：清晰的对比功能，详细的统计数据

### 6.2 竞争型玩家

```mermaid
flowchart LR
    A[进入] --> B[快速配置]
    B --> C[多次尝试]
    C --> D[冲击高分]
    D --> E[查看排名]
    E --> F[反复优化]
```

**特点**：关注排名，追求高分
**需求**：实时排名反馈，与前100名的差距提示

### 6.3 休闲型玩家

```mermaid
flowchart LR
    A[进入] --> B[使用默认配置]
    B --> C[观察模拟]
    C --> D[获得成绩]
    D --> E[满意后退出]
```

**特点**：不追求高分，享受观察过程
**需求**：默认配置可用，可视化美观流畅
