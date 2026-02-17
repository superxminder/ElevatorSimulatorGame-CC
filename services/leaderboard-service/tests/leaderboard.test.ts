/**
 * Leaderboard Service Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { clearAllData, getRawLeaderboard } from '../src/store';

describe('Leaderboard API', () => {
  beforeEach(() => {
    clearAllData();
  });

  describe('POST /api/scores', () => {
    it('should submit a valid score', async () => {
      const response = await request(app)
        .post('/api/scores')
        .send({
          playerName: 'TestPlayer',
          score: 85,
          strategy: 'SCAN',
          config: {
            elevatorCount: 4,
            passengerRate: 'medium',
          },
          seed: 'test-seed-123',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('rank');
      expect(response.body.data).toHaveProperty('topPercentile');
      expect(response.body.data).toHaveProperty('totalPlayers');
      expect(response.body.data.rank).toBe(1);
      expect(response.body.data.totalPlayers).toBe(1);
    });

    it('should reject score without player name', async () => {
      const response = await request(app)
        .post('/api/scores')
        .send({
          score: 85,
          strategy: 'SCAN',
          config: {
            elevatorCount: 4,
            passengerRate: 'medium',
          },
          seed: 'test-seed-123',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Player name');
    });

    it('should reject score out of range', async () => {
      const response = await request(app)
        .post('/api/scores')
        .send({
          playerName: 'TestPlayer',
          score: 150,
          strategy: 'SCAN',
          config: {
            elevatorCount: 4,
            passengerRate: 'medium',
          },
          seed: 'test-seed-123',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Score must be between');
    });

    it('should reject invalid strategy', async () => {
      const response = await request(app)
        .post('/api/scores')
        .send({
          playerName: 'TestPlayer',
          score: 85,
          strategy: 'INVALID',
          config: {
            elevatorCount: 4,
            passengerRate: 'medium',
          },
          seed: 'test-seed-123',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Strategy must be one of');
    });

    it('should reject missing config', async () => {
      const response = await request(app)
        .post('/api/scores')
        .send({
          playerName: 'TestPlayer',
          score: 85,
          strategy: 'SCAN',
          seed: 'test-seed-123',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should reject missing seed', async () => {
      const response = await request(app)
        .post('/api/scores')
        .send({
          playerName: 'TestPlayer',
          score: 85,
          strategy: 'SCAN',
          config: {
            elevatorCount: 4,
            passengerRate: 'medium',
          },
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should rate limit submissions from same player', async () => {
      // First submission
      await request(app)
        .post('/api/scores')
        .send({
          playerName: 'TestPlayer',
          score: 80,
          strategy: 'SCAN',
          config: {
            elevatorCount: 4,
            passengerRate: 'medium',
          },
          seed: 'test-seed-1',
        });

      // Second submission immediately
      const response = await request(app)
        .post('/api/scores')
        .send({
          playerName: 'TestPlayer',
          score: 85,
          strategy: 'SCAN',
          config: {
            elevatorCount: 4,
            passengerRate: 'medium',
          },
          seed: 'test-seed-2',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('wait');
    });

    it('should flag suspiciously high scores', async () => {
      const response = await request(app)
        .post('/api/scores')
        .send({
          playerName: 'TestPlayer',
          score: 98,
          strategy: 'SCAN',
          config: {
            elevatorCount: 4,
            passengerRate: 'medium',
          },
          seed: 'test-seed-123',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.warning).toContain('flagged');
    });

    it('should update player score if new score is higher', async () => {
      // First submission
      await request(app)
        .post('/api/scores')
        .send({
          playerName: 'TestPlayer',
          score: 70,
          strategy: 'SCAN',
          config: {
            elevatorCount: 4,
            passengerRate: 'medium',
          },
          seed: 'test-seed-1',
        });

      // Wait for rate limit
      await new Promise((resolve) => setTimeout(resolve, 5100));

      // Higher score submission
      const response = await request(app)
        .post('/api/scores')
        .send({
          playerName: 'TestPlayer',
          score: 90,
          strategy: 'SCAN',
          config: {
            elevatorCount: 4,
            passengerRate: 'medium',
          },
          seed: 'test-seed-2',
        });

      expect(response.status).toBe(201);
      expect(response.body.data.rank).toBe(1);

      // Check that only one entry exists
      const leaderboard = getRawLeaderboard();
      const playerEntries = leaderboard.filter(
        (e) => e.playerName.toLowerCase() === 'testplayer'
      );
      expect(playerEntries.length).toBe(1);
      expect(playerEntries[0].score).toBe(90);
    });

    it('should handle case-insensitive player names', async () => {
      await request(app)
        .post('/api/scores')
        .send({
          playerName: 'TestPlayer',
          score: 80,
          strategy: 'SCAN',
          config: {
            elevatorCount: 4,
            passengerRate: 'medium',
          },
          seed: 'test-seed-1',
        });

      // Wait for rate limit
      await new Promise((resolve) => setTimeout(resolve, 5100));

      // Same player with different case
      const response = await request(app)
        .post('/api/scores')
        .send({
          playerName: 'TESTPLAYER',
          score: 85,
          strategy: 'SCAN',
          config: {
            elevatorCount: 4,
            passengerRate: 'medium',
          },
          seed: 'test-seed-2',
        });

      expect(response.status).toBe(201);
      expect(response.body.data.totalPlayers).toBe(1);
    });
  });

  describe('GET /api/leaderboard', () => {
    beforeEach(async () => {
      // Add some test scores with unique names to avoid conflicts
      const scores = [
        { playerName: 'LeaderAlice', score: 95, strategy: 'SCAN' },
        { playerName: 'LeaderBob', score: 88, strategy: 'SSTF' },
        { playerName: 'LeaderCharlie', score: 92, strategy: 'ZONED' },
        { playerName: 'LeaderDavid', score: 85, strategy: 'SCAN' },
        { playerName: 'LeaderEve', score: 90, strategy: 'SSTF' },
      ];

      for (const s of scores) {
        await request(app).post('/api/scores').send({
          playerName: s.playerName,
          score: s.score,
          strategy: s.strategy,
          config: { elevatorCount: 4, passengerRate: 'medium' },
          seed: `seed-${s.playerName}`,
        });
      }
    });

    it('should return sorted leaderboard', async () => {
      const response = await request(app).get('/api/leaderboard');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.entries.length).toBe(5);

      // Check sorting (highest score first)
      expect(response.body.data.entries[0].score).toBe(95);
      expect(response.body.data.entries[0].playerName).toBe('LeaderAlice');
      expect(response.body.data.entries[1].score).toBe(92);
      expect(response.body.data.entries[4].score).toBe(85);
    });

    it('should respect limit parameter', async () => {
      const response = await request(app).get('/api/leaderboard?limit=3');

      expect(response.status).toBe(200);
      expect(response.body.data.entries.length).toBe(3);
    });

    it('should filter by strategy', async () => {
      const response = await request(app).get('/api/leaderboard?strategy=SCAN');

      expect(response.status).toBe(200);
      expect(response.body.data.entries.length).toBe(2);
      expect(response.body.data.entries.every((e: any) => e.strategy === 'SCAN')).toBe(true);
    });

    it('should return total players count', async () => {
      const response = await request(app).get('/api/leaderboard');

      expect(response.status).toBe(200);
      expect(response.body.data.totalPlayers).toBe(5);
    });

    it('should assign correct ranks', async () => {
      const response = await request(app).get('/api/leaderboard');

      expect(response.status).toBe(200);
      expect(response.body.data.entries[0].rank).toBe(1);
      expect(response.body.data.entries[1].rank).toBe(2);
      expect(response.body.data.entries[4].rank).toBe(5);
    });

    it('should include date in entries', async () => {
      const response = await request(app).get('/api/leaderboard');

      expect(response.status).toBe(200);
      expect(response.body.data.entries[0].date).toBeDefined();
      expect(new Date(response.body.data.entries[0].date)).toBeInstanceOf(Date);
    });
  });

  describe('GET /api/rank/:playerName', () => {
    beforeEach(async () => {
      await request(app)
        .post('/api/scores')
        .send({
          playerName: 'TestPlayer',
          score: 85,
          strategy: 'SCAN',
          config: { elevatorCount: 4, passengerRate: 'medium' },
          seed: 'test-seed',
        });
    });

    it('should return player rank', async () => {
      const response = await request(app).get('/api/rank/TestPlayer');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.playerName).toBe('TestPlayer');
      expect(response.body.data.rank).toBe(1);
      expect(response.body.data.score).toBe(85);
      expect(response.body.data.strategy).toBe('SCAN');
      expect(response.body.data).toHaveProperty('topPercentile');
      expect(response.body.data).toHaveProperty('totalPlayers');
    });

    it('should return 404 for non-existent player', async () => {
      const response = await request(app).get('/api/rank/NonExistent');

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Player not found');
    });

    it('should handle case-insensitive lookup', async () => {
      const response = await request(app).get('/api/rank/TESTPLAYER');

      expect(response.status).toBe(200);
      expect(response.body.data.playerName).toBe('TestPlayer');
    });
  });

  describe('GET /api/stats', () => {
    beforeEach(async () => {
      const scores = [
        { playerName: 'StatsAlice', score: 95, strategy: 'SCAN' },
        { playerName: 'StatsBob', score: 88, strategy: 'SSTF' },
        { playerName: 'StatsCharlie', score: 92, strategy: 'ZONED' },
        { playerName: 'StatsDavid', score: 85, strategy: 'SCAN' },
      ];

      for (const s of scores) {
        await request(app).post('/api/scores').send({
          playerName: s.playerName,
          score: s.score,
          strategy: s.strategy,
          config: { elevatorCount: 4, passengerRate: 'medium' },
          seed: `seed-${s.playerName}`,
        });
      }
    });

    it('should return total players and scores', async () => {
      const response = await request(app).get('/api/stats');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.totalPlayers).toBe(4);
      expect(response.body.data.totalScores).toBe(4);
    });

    it('should return strategy stats', async () => {
      const response = await request(app).get('/api/stats');

      expect(response.status).toBe(200);
      expect(response.body.data.strategyStats).toBeInstanceOf(Array);
      expect(response.body.data.strategyStats.length).toBe(3);

      const scanStats = response.body.data.strategyStats.find(
        (s: any) => s.strategy === 'SCAN'
      );
      expect(scanStats).toBeDefined();
      expect(scanStats.highestScore).toBe(95);
      expect(scanStats.playerCount).toBe(2);
    });

    it('should calculate average scores correctly', async () => {
      const response = await request(app).get('/api/stats');

      expect(response.status).toBe(200);
      const scanStats = response.body.data.strategyStats.find(
        (s: any) => s.strategy === 'SCAN'
      );
      expect(scanStats.averageScore).toBe(90); // (95 + 85) / 2
    });
  });

  describe('GET /api/health', () => {
    it('should return health status', async () => {
      const response = await request(app).get('/api/health');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('healthy');
      expect(response.body.timestamp).toBeDefined();
    });
  });

  describe('GET /', () => {
    it('should return API info', async () => {
      const response = await request(app).get('/');

      expect(response.status).toBe(200);
      expect(response.body.service).toBe('Elevator Simulator Leaderboard API');
      expect(response.body.endpoints).toBeDefined();
    });
  });

  describe('404 handling', () => {
    it('should return 404 for unknown endpoints', async () => {
      const response = await request(app).get('/api/unknown');

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Endpoint not found');
    });
  });
});
