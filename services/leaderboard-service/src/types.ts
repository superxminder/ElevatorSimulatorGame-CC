/**
 * Leaderboard Service Types
 */

// Score entry stored in memory
export interface ScoreEntry {
  id: string;
  playerName: string;
  score: number;
  strategy: string;
  config: {
    elevatorCount: number;
    passengerRate: string;
  };
  seed: string;
  timestamp: Date;
}

// Request to submit a score
export interface SubmitScoreRequest {
  playerName: string;
  score: number;
  strategy: string;
  config: {
    elevatorCount: number;
    passengerRate: string;
  };
  seed: string;
}

// Response after submitting a score
export interface SubmitScoreResponse {
  rank: number;
  topPercentile: number;
  totalPlayers: number;
}

// Leaderboard entry for display
export interface LeaderboardEntry {
  rank: number;
  playerName: string;
  score: number;
  strategy: string;
  date: string;
}

// Leaderboard response
export interface LeaderboardResponse {
  entries: LeaderboardEntry[];
  totalPlayers: number;
}

// Player rank response
export interface PlayerRankResponse {
  playerName: string;
  rank: number;
  score: number;
  strategy: string;
  topPercentile: number;
  totalPlayers: number;
}

// Strategy stats
export interface StrategyStats {
  strategy: string;
  highestScore: number;
  averageScore: number;
  playerCount: number;
}

// Stats response
export interface StatsResponse {
  totalPlayers: number;
  totalScores: number;
  strategyStats: StrategyStats[];
}

// Anti-cheat: Player submission tracking
export interface PlayerSubmission {
  playerName: string;
  lastSubmissionTime: Date;
  submissionCount: number;
}

// Valid strategies
export const VALID_STRATEGIES = ['SCAN', 'SSTF', 'ZONED'] as const;
export type Strategy = typeof VALID_STRATEGIES[number];

// Constants
export const MAX_LEADERBOARD_SIZE = 1000;
export const MIN_SCORE = 0;
export const MAX_SCORE = 100;
export const SUBMISSION_COOLDOWN_MS = 5000; // 5 seconds between submissions
export const DEFAULT_LEADERBOARD_LIMIT = 100;
