/**
 * API Routes for Leaderboard Service
 */

import { Router, Request, Response } from 'express';
import {
  submitScore,
  getLeaderboard,
  getPlayerRank,
  getStats,
  getSuspiciousScores,
  clearAllData,
} from './store';
import {
  SubmitScoreRequest,
  DEFAULT_LEADERBOARD_LIMIT,
  MAX_LEADERBOARD_SIZE,
  VALID_STRATEGIES,
} from './types';

const router = Router();

// POST /api/scores - Submit a score
router.post('/scores', (req: Request, res: Response) => {
  try {
    const data: SubmitScoreRequest = req.body;

    // Get client IP for rate limiting
    const ipAddress = req.ip || req.socket.remoteAddress;

    const { result, error, suspicious } = submitScore(data, ipAddress);

    if (error) {
      return res.status(400).json({
        success: false,
        error,
      });
    }

    if (!result) {
      return res.status(500).json({
        success: false,
        error: 'Failed to submit score',
      });
    }

    res.status(201).json({
      success: true,
      data: result,
      warning: suspicious
        ? 'Your score has been flagged for review due to unusually high performance'
        : undefined,
    });
  } catch (err) {
    console.error('Error submitting score:', err);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
});

// GET /api/leaderboard - Get leaderboard
router.get('/leaderboard', (req: Request, res: Response) => {
  try {
    // Parse limit parameter
    let limit = DEFAULT_LEADERBOARD_LIMIT;
    if (req.query.limit) {
      const parsedLimit = parseInt(req.query.limit as string, 10);
      if (!isNaN(parsedLimit) && parsedLimit > 0) {
        limit = Math.min(parsedLimit, MAX_LEADERBOARD_SIZE);
      }
    }

    // Parse strategy filter
    let strategy = 'all';
    if (req.query.strategy) {
      const strategyParam = req.query.strategy as string;
      if (strategyParam === 'all' || VALID_STRATEGIES.includes(strategyParam as any)) {
        strategy = strategyParam;
      }
    }

    const result = getLeaderboard(limit, strategy);

    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    console.error('Error getting leaderboard:', err);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
});

// GET /api/rank/:playerName - Get player rank
router.get('/rank/:playerName', (req: Request, res: Response) => {
  try {
    const { playerName } = req.params;

    if (!playerName) {
      return res.status(400).json({
        success: false,
        error: 'Player name is required',
      });
    }

    const result = getPlayerRank(playerName as string);

    if (!result) {
      return res.status(404).json({
        success: false,
        error: 'Player not found',
      });
    }

    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    console.error('Error getting player rank:', err);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
});

// GET /api/stats - Get statistics
router.get('/stats', (req: Request, res: Response) => {
  try {
    const result = getStats();

    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    console.error('Error getting stats:', err);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
});

// GET /api/admin/suspicious - Get suspicious scores (admin endpoint)
router.get('/admin/suspicious', (req: Request, res: Response) => {
  try {
    // In production, this should be protected by authentication
    const result = getSuspiciousScores();

    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    console.error('Error getting suspicious scores:', err);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
});

// POST /api/admin/clear - Clear all data (admin endpoint, for testing only)
router.post('/admin/clear', (req: Request, res: Response) => {
  try {
    // In production, this should be protected by authentication
    clearAllData();

    res.json({
      success: true,
      message: 'All data cleared',
    });
  } catch (err) {
    console.error('Error clearing data:', err);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
});

// Health check endpoint
router.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
});

export default router;
