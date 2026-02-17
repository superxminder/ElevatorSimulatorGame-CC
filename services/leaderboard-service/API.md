# 排行榜 API 文档

## 基础信息

- **Base URL**: `http://localhost:3001/api`
- **Content-Type**: `application/json`

## 接口列表

### 1. 提交分数

**POST** `/scores`

提交玩家分数并获取排名信息。

#### Request Body

```json
{
  "playerName": "string (必填, 2-20字符)",
  "score": "number (必填, 0-100)",
  "strategy": "string (必填, SCAN|SSTF|ZONED)",
  "config": {
    "elevatorCount": "number (1-8)",
    "passengerRate": "string (low|medium|high)"
  },
  "seed": "string (可选, 模拟种子)"
}
```

#### Response

**成功 (200)**

```json
{
  "success": true,
  "data": {
    "rank": 42,
    "topPercentile": 5.2,
    "totalPlayers": 805
  }
}
```

**错误 (400)**

```json
{
  "success": false,
  "error": "Invalid request: playerName is required"
}
```

#### 示例

```bash
curl -X POST http://localhost:3001/api/scores \
  -H "Content-Type: application/json" \
  -d '{
    "playerName": "Player1",
    "score": 85.5,
    "strategy": "SCAN",
    "config": {
      "elevatorCount": 4,
      "passengerRate": "medium"
    }
  }'
```

---

### 2. 获取排行榜

**GET** `/leaderboard`

获取全球排行榜数据。

#### Query Parameters

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| limit | number | 否 | 100 | 返回数量 (1-1000) |
| strategy | string | 否 | all | 策略过滤 (all\|SCAN\|SSTF\|ZONED) |

#### Response

**成功 (200)**

```json
{
  "success": true,
  "data": {
    "leaderboard": [
      {
        "rank": 1,
        "playerName": "TopPlayer",
        "score": 98.5,
        "strategy": "SCAN",
        "timestamp": "2024-01-15T08:30:00Z"
      }
    ],
    "total": 805,
    "strategy": "all"
  }
}
```

#### 示例

```bash
# 获取前 10 名
curl "http://localhost:3001/api/leaderboard?limit=10"

# 获取 SCAN 策略排行榜
curl "http://localhost:3001/api/leaderboard?strategy=SCAN&limit=50"
```

---

### 3. 获取玩家排名

**GET** `/rank/:playerName`

获取指定玩家的排名详情。

#### Path Parameters

| 参数 | 类型 | 说明 |
|------|------|------|
| playerName | string | 玩家名称 |

#### Response

**成功 (200)**

```json
{
  "success": true,
  "data": {
    "playerName": "Player1",
    "rank": 42,
    "score": 85.5,
    "strategy": "SCAN",
    "topPercentile": 5.2,
    "totalPlayers": 805
  }
}
```

**错误 (404)**

```json
{
  "success": false,
  "error": "Player not found"
}
```

#### 示例

```bash
curl "http://localhost:3001/api/rank/Player1"
```

---

### 4. 获取统计数据

**GET** `/stats`

获取排行榜统计信息。

#### Response

**成功 (200)**

```json
{
  "success": true,
  "data": {
    "totalScores": 805,
    "averageScore": 72.3,
    "strategyDistribution": {
      "SCAN": 320,
      "SSTF": 285,
      "ZONED": 200
    },
    "topScore": 98.5,
    "lastUpdated": "2024-01-15T10:00:00Z"
  }
}
```

#### 示例

```bash
curl "http://localhost:3001/api/stats"
```

---

### 5. 健康检查

**GET** `/health`

服务健康检查端点。

#### Response

**成功 (200)**

```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "timestamp": "2024-01-15T10:00:00Z",
    "uptime": 3600
  }
}
```

#### 示例

```bash
curl "http://localhost:3001/api/health"
```

---

### 6. 获取 API 信息

**GET** `/`

获取 API 基本信息和可用端点列表。

#### Response

```json
{
  "service": "Elevator Simulator Leaderboard API",
  "version": "1.0.0",
  "endpoints": {
    "submitScore": "POST /api/scores",
    "getLeaderboard": "GET /api/leaderboard?limit=100&strategy=all|SCAN|SSTF|ZONED",
    "getPlayerRank": "GET /api/rank/:playerName",
    "getStats": "GET /api/stats",
    "health": "GET /api/health"
  }
}
```

## 错误码说明

| 状态码 | 说明 |
|--------|------|
| 200 | 请求成功 |
| 400 | 请求参数错误 |
| 404 | 资源不存在 |
| 500 | 服务器内部错误 |

## 限流说明

- 默认限制: 100 请求/分钟/IP
- 超过限制返回 429 Too Many Requests

## CORS 支持

API 支持跨域请求，允许的源:
- `http://localhost:5173` (开发环境)
- `http://127.0.0.1:5173` (开发环境)
- 生产环境域名
