/**
 * Leaderboard Service
 * Express API for elevator simulator global leaderboard
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import routes from './routes';

const app = express();
const PORT = process.env.PORT || 3001;

// Security middleware
app.use(helmet());

// CORS configuration
const getCorsOrigins = (): string[] => {
  if (process.env.NODE_ENV === 'production') {
    const origins = ['http://localhost', 'http://127.0.0.1'];
    if (process.env.FRONTEND_URL) {
      origins.push(process.env.FRONTEND_URL);
    }
    return origins;
  }
  return ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost', 'http://127.0.0.1'];
};

app.use(
  cors({
    origin: getCorsOrigins(),
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  })
);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging middleware (development)
if (process.env.NODE_ENV !== 'production') {
  app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
  });
}

// API routes
app.use('/api', routes);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    service: 'Elevator Simulator Leaderboard API',
    version: '1.0.0',
    endpoints: {
      submitScore: 'POST /api/scores',
      getLeaderboard: 'GET /api/leaderboard?limit=100&strategy=all|SCAN|SSTF|ZONED',
      getPlayerRank: 'GET /api/rank/:playerName',
      getStats: 'GET /api/stats',
      health: 'GET /api/health',
    },
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found',
  });
});

// Error handler
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Leaderboard service running on port ${PORT}`);
  console.log(`API available at http://localhost:${PORT}/api`);
});

export default app;
