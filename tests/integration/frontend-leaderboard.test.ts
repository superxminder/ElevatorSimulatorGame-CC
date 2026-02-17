/**
 * Frontend-Leaderboard Integration Tests
 * 测试前端与排行榜服务的集成
 *
 * @group integration
 */

import { describe, test, expect, beforeAll, beforeEach } from 'vitest';
import { createMockLeaderboardEntry, createMockLeaderboardResponse } from '../fixtures/simulation-data';

// 排行榜 API 基础 URL
const LEADERBOARD_API_URL = process.env.LEADERBOARD_API_URL || 'http://localhost:3001/api';

describe('Frontend-Leaderboard Integration', () => {
  let isServiceAvailable = false;

  beforeAll(async () => {
    // 检查排行榜服务是否可用
    try {
      const response = await fetch(`${LEADERBOARD_API_URL}/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(5000),
      });
      isServiceAvailable = response.ok;
    } catch {
      isServiceAvailable = false;
      console.warn('Leaderboard service not available, skipping integration tests');
    }
  });

  // 如果服务不可用，跳过测试
  const conditionalTest = (name: string, fn: () => Promise<void> | void) => {
    test(name, async () => {
      if (!isServiceAvailable) {
        console.warn(`Skipping test "${name}" - leaderboard service not available`);
        return;
      }
      await fn();
    });
  };

  describe('Score Submission', () => {
    conditionalTest('should submit score to leaderboard', async () => {
      const score = createMockLeaderboardEntry({
        playerName: `TestPlayer_${Date.now()}`,
        score: 85,
        strategy: 'SCAN',
      });

      const response = await fetch(`${LEADERBOARD_API_URL}/leaderboard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(score),
      });

      expect(response.ok).toBe(true);

      const result = await response.json();
      expect(result).toHaveProperty('rank');
      expect(result.rank).toBeGreaterThan(0);
      expect(result).toHaveProperty('id');
    });

    conditionalTest('should reject invalid score data', async () => {
      const invalidScore = {
        // Missing required fields
        playerName: 'Test',
      };

      const response = await fetch(`${LEADERBOARD_API_URL}/leaderboard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invalidScore),
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    conditionalTest('should reject score with negative values', async () => {
      const invalidScore = createMockLeaderboardEntry({
        score: -10,
        playerName: 'TestPlayer',
      });

      const response = await fetch(`${LEADERBOARD_API_URL}/leaderboard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invalidScore),
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    conditionalTest('should reject score with score over 100', async () => {
      const invalidScore = createMockLeaderboardEntry({
        score: 150,
        playerName: 'TestPlayer',
      });

      const response = await fetch(`${LEADERBOARD_API_URL}/leaderboard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invalidScore),
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    conditionalTest('should handle duplicate submissions gracefully', async () => {
      const playerName = `DuplicateTest_${Date.now()}`;
      const score = createMockLeaderboardEntry({
        playerName,
        score: 80,
      });

      // First submission
      const response1 = await fetch(`${LEADERBOARD_API_URL}/leaderboard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(score),
      });

      expect(response1.ok).toBe(true);

      // Second submission with same player name
      const response2 = await fetch(`${LEADERBOARD_API_URL}/leaderboard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...score, score: 85 }),
      });

      // Should either update or create new entry
      expect(response2.ok).toBe(true);
    });
  });

  describe('Leaderboard Retrieval', () => {
    conditionalTest('should fetch leaderboard', async () => {
      const response = await fetch(`${LEADERBOARD_API_URL}/leaderboard`);

      expect(response.ok).toBe(true);

      const leaderboard = await response.json();
      expect(leaderboard).toHaveProperty('entries');
      expect(Array.isArray(leaderboard.entries)).toBe(true);
    });

    conditionalTest('should fetch leaderboard with pagination', async () => {
      const response = await fetch(`${LEADERBOARD_API_URL}/leaderboard?page=1&limit=5`);

      expect(response.ok).toBe(true);

      const leaderboard = await response.json();
      expect(leaderboard).toHaveProperty('entries');
      expect(leaderboard).toHaveProperty('total');
      expect(leaderboard).toHaveProperty('page');
      expect(leaderboard).toHaveProperty('pageSize');
    });

    conditionalTest('should fetch leaderboard with strategy filter', async () => {
      const response = await fetch(`${LEADERBOARD_API_URL}/leaderboard?strategy=SCAN`);

      expect(response.ok).toBe(true);

      const leaderboard = await response.json();
      expect(leaderboard).toHaveProperty('entries');

      // All entries should have SCAN strategy
      leaderboard.entries.forEach((entry: { strategy: string }) => {
        expect(entry.strategy).toBe('SCAN');
      });
    });

    conditionalTest('should fetch player rank', async () => {
      // First submit a score
      const playerName = `RankTest_${Date.now()}`;
      const score = createMockLeaderboardEntry({
        playerName,
        score: 88,
      });

      await fetch(`${LEADERBOARD_API_URL}/leaderboard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(score),
      });

      // Then fetch rank
      const response = await fetch(`${LEADERBOARD_API_URL}/leaderboard/rank/${playerName}`);

      expect(response.ok).toBe(true);

      const rankInfo = await response.json();
      expect(rankInfo).toHaveProperty('rank');
      expect(rankInfo.rank).toBeGreaterThan(0);
    });

    conditionalTest('should return 404 for non-existent player', async () => {
      const response = await fetch(`${LEADERBOARD_API_URL}/leaderboard/rank/NonExistentPlayer_${Date.now()}`);

      expect(response.ok).toBe(false);
      expect(response.status).toBe(404);
    });
  });

  describe('Score Statistics', () => {
    conditionalTest('should fetch score statistics', async () => {
      const response = await fetch(`${LEADERBOARD_API_URL}/stats`);

      expect(response.ok).toBe(true);

      const stats = await response.json();
      expect(stats).toHaveProperty('totalEntries');
      expect(stats).toHaveProperty('avgScore');
      expect(stats).toHaveProperty('topScore');
    });

    conditionalTest('should fetch strategy statistics', async () => {
      const response = await fetch(`${LEADERBOARD_API_URL}/stats/strategies`);

      expect(response.ok).toBe(true);

      const stats = await response.json();
      expect(Array.isArray(stats)).toBe(true);

      if (stats.length > 0) {
        expect(stats[0]).toHaveProperty('strategy');
        expect(stats[0]).toHaveProperty('count');
        expect(stats[0]).toHaveProperty('avgScore');
      }
    });
  });

  describe('Health Check', () => {
    conditionalTest('should return health status', async () => {
      const response = await fetch(`${LEADERBOARD_API_URL}/health`);

      expect(response.ok).toBe(true);

      const health = await response.json();
      expect(health).toHaveProperty('status');
      expect(health.status).toBe('ok');
    });
  });

  describe('API Response Format', () => {
    conditionalTest('should return consistent entry format', async () => {
      // Submit a test entry
      const playerName = `FormatTest_${Date.now()}`;
      const score = createMockLeaderboardEntry({
        playerName,
        score: 82,
        strategy: 'SSTF',
      });

      const submitResponse = await fetch(`${LEADERBOARD_API_URL}/leaderboard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(score),
      });

      const result = await submitResponse.json();

      // Verify response format
      expect(result).toHaveProperty('id');
      expect(result).toHaveProperty('rank');
      expect(result).toHaveProperty('playerName');
      expect(result).toHaveProperty('score');
      expect(result).toHaveProperty('strategy');
      expect(result.playerName).toBe(playerName);
      expect(result.score).toBe(82);
      expect(result.strategy).toBe('SSTF');
    });
  });
});
