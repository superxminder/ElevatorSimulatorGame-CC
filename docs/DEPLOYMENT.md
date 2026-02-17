# 部署指南

## 系统要求

- Docker 20.10+
- Docker Compose 2.0+
- 2GB RAM 最低
- 1GB 可用磁盘空间

## 使用 Docker Compose 部署

### 快速部署

```bash
# 1. 克隆代码
git clone <repo-url>
cd elevator-simulator-game

# 2. 构建并启动
docker-compose up --build -d

# 3. 查看日志
docker-compose logs -f

# 4. 访问
# 前端: http://localhost
# API: http://localhost:3001
```

### 常用命令

```bash
# 停止服务
docker-compose down

# 重启服务
docker-compose restart

# 查看服务状态
docker-compose ps

# 更新部署
docker-compose pull
docker-compose up -d

# 查看特定服务日志
docker-compose logs -f web-client
docker-compose logs -f leaderboard
```

## 手动部署

### 排行榜服务

```bash
cd services/leaderboard-service

# 安装依赖
npm ci

# 构建
npm run build

# 启动生产服务器
NODE_ENV=production PORT=3001 npm start
```

### 前端

```bash
cd apps/web-client

# 安装依赖
npm ci

# 构建生产版本
npm run build

# 部署 dist/ 目录到静态服务器 (nginx, Apache, etc.)
```

## 环境变量配置

### 前端 (.env.production)

```bash
VITE_API_URL=https://api.elevator-game.example.com
VITE_APP_NAME=电梯模拟器
```

### 排行榜服务

```bash
NODE_ENV=production
PORT=3001
```

## 生产环境建议

### 1. 使用反向代理 (nginx)

```nginx
server {
    listen 443 ssl;
    server_name elevator-game.example.com;

    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    location / {
        proxy_pass http://localhost:80;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location /api/ {
        proxy_pass http://localhost:3001/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

### 2. 使用 Docker Swarm

```bash
# 初始化 swarm
docker swarm init

# 部署服务
docker stack deploy -c docker-compose.yml elevator-game

# 查看服务
docker stack ps elevator-game
docker service ls
```

### 3. 监控与健康检查

- 前端健康检查: `http://localhost/health`
- API 健康检查: `http://localhost:3001/api/health`

## 故障排除

### 服务无法启动

```bash
# 检查端口占用
netstat -tlnp | grep 3001
netstat -tlnp | grep 80

# 查看详细日志
docker-compose logs --no-color
```

### 构建失败

```bash
# 清理并重建
docker-compose down -v
docker system prune -a
docker-compose up --build -d
```

## 安全建议

1. 使用 HTTPS 加密通信
2. 配置防火墙规则
3. 定期更新基础镜像
4. 使用非 root 用户运行容器
5. 启用容器资源限制

```yaml
# docker-compose.yml 资源限制示例
services:
  leaderboard:
    deploy:
      resources:
        limits:
          cpus: '0.5'
          memory: 512M
        reservations:
          cpus: '0.25'
          memory: 256M
```
