/**
 * In-Memory Store for Leaderboard Data
 * MVP implementation - will be replaced with database in production
 */

import {
  ScoreEntry,
  PlayerSubmission,
  SubmitScoreRequest,
  SubmitScoreResponse,
  LeaderboardEntry,
  LeaderboardResponse,
  PlayerRankResponse,
  StatsResponse,
  StrategyStats,
  MAX_LEADERBOARD_SIZE,
  MIN_SCORE,
  MAX_SCORE,
  SUBMISSION_COOLDOWN_MS,
  DEFAULT_LEADERBOARD_LIMIT,
  VALID_STRATEGIES,
} from './types';

// In-memory storage
const leaderboard: ScoreEntry[] = [];
const playerSubmissions = new Map<string, PlayerSubmission>();
const suspiciousScores: ScoreEntry[] = [];

// Generate unique ID
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// Anti-cheat validation
export interface ValidationResult {
  valid: boolean;
  error?: string;
  suspicious?: boolean;
}

export function validateScoreSubmission(
  data: SubmitScoreRequest,
  ipAddress?: string
): ValidationResult {
  // Check required fields
  if (!data.playerName || typeof data.playerName !== 'string') {
    return { valid: false, error: 'Player name is required' };
  }

  if (data.playerName.length < 1 || data.playerName.length > 50) {
    return { valid: false, error: 'Player name must be between 1 and 50 characters' };
  }

  // Validate score range
  if (typeof data.score !== 'number' || isNaN(data.score)) {
    return { valid: false, error: 'Score must be a valid number' };
  }

  if (data.score < MIN_SCORE || data.score > MAX_SCORE) {
    return { valid: false, error: `Score must be between ${MIN_SCORE} and ${MAX_SCORE}` };
  }

  // Validate strategy
  if (!data.strategy || !VALID_STRATEGIES.includes(data.strategy as any)) {
    return { valid: false, error: `Strategy must be one of: ${VALID_STRATEGIES.join(', ')}` };
  }

  // Validate config
  if (!data.config || typeof data.config !== 'object') {
    return { valid: false, error: 'Config is required' };
  }

  if (typeof data.config.elevatorCount !== 'number' || data.config.elevatorCount < 1) {
    return { valid: false, error: 'Invalid elevator count' };
  }

  if (!data.config.passengerRate || typeof data.config.passengerRate !== 'string') {
    return { valid: false, error: 'Invalid passenger rate' };
  }

  // Validate seed
  if (!data.seed || typeof data.seed !== 'string') {
    return { valid: false, error: 'Seed is required' };
  }

  // Check for duplicate/suspicious submissions from same player
  const normalizedPlayerName = data.playerName.toLowerCase().trim();
  const existingSubmission = playerSubmissions.get(normalizedPlayerName);

  if (existingSubmission) {
    const timeSinceLastSubmission = Date.now() - existingSubmission.lastSubmissionTime.getTime();

    if (timeSinceLastSubmission < SUBMISSION_COOLDOWN_MS) {
      return {
        valid: false,
        error: `Please wait ${Math.ceil((SUBMISSION_COOLDOWN_MS - timeSinceLastSubmission) / 1000)} seconds before submitting again`,
      };
    }
  }

  // Check for suspiciously high scores (potential cheating)
  // Flag scores above 95 as suspicious for manual review
  const isSuspicious = data.score > 95;

  return { valid: true, suspicious: isSuspicious };
}

// Submit a score
export function submitScore(
  data: SubmitScoreRequest,
  ipAddress?: string
): { result: SubmitScoreResponse | null; error?: string; suspicious?: boolean } {
  // Validate submission
  const validation = validateScoreSubmission(data, ipAddress);
  if (!validation.valid) {
    return { result: null, error: validation.error };
  }

  const normalizedPlayerName = data.playerName.toLowerCase().trim();

  // Update player submission tracking
  const existingSubmission = playerSubmissions.get(normalizedPlayerName);
  playerSubmissions.set(normalizedPlayerName, {
    playerName: data.playerName,
    lastSubmissionTime: new Date(),
    submissionCount: (existingSubmission?.submissionCount || 0) + 1,
  });

  // Create score entry
  const entry: ScoreEntry = {
    id: generateId(),
    playerName: data.playerName.trim(),
    score: data.score,
    strategy: data.strategy,
    config: data.config,
    seed: data.seed,
    timestamp: new Date(),
  };

  // Check if suspicious
  if (validation.suspicious) {
    suspiciousScores.push(entry);
  }

  // Check if player already has a score
  const existingIndex = leaderboard.findIndex(
    (e) => e.playerName.toLowerCase().trim() === normalizedPlayerName
  );

  if (existingIndex >= 0) {
    // Update if new score is better
    if (data.score > leaderboard[existingIndex].score) {
      leaderboard[existingIndex] = entry;
    }
  } else {
    // Add new entry
    leaderboard.push(entry);
  }

  // Sort by score descending
  leaderboard.sort((a, b) => b.score - a.score);

  // Trim to max size (keep only top scores)
  if (leaderboard.length > MAX_LEADERBOARD_SIZE) {
    leaderboard.splice(MAX_LEADERBOARD_SIZE);
  }

  // Calculate rank
  const rank = leaderboard.findIndex(
    (e) => e.id === entry.id
  ) + 1;

  // If not found (because score wasn't high enough to be in top 1000)
  if (rank === 0) {
    // Find what rank they would have
    const allRanks = [...leaderboard, entry].sort((a, b) => b.score - a.score);
    const actualRank = allRanks.findIndex((e) => e.id === entry.id) + 1;
    const totalPlayers = new Set(allRanks.map((e) => e.playerName.toLowerCase().trim())).size;

    return {
      result: {
        rank: actualRank,
        topPercentile: Math.round((actualRank / totalPlayers) * 100),
        totalPlayers,
      },
      suspicious: validation.suspicious,
    };
  }

  const totalPlayers = new Set(leaderboard.map((e) => e.playerName.toLowerCase().trim())).size;

  return {
    result: {
      rank,
      topPercentile: Math.round((rank / totalPlayers) * 100),
      totalPlayers,
    },
    suspicious: validation.suspicious,
  };
}

// Get leaderboard
export function getLeaderboard(
  limit: number = DEFAULT_LEADERBOARD_LIMIT,
  strategyFilter: string = 'all'
): LeaderboardResponse {
  let entries = [...leaderboard];

  // Filter by strategy if specified
  if (strategyFilter !== 'all' && VALID_STRATEGIES.includes(strategyFilter as any)) {
    entries = entries.filter((e) => e.strategy === strategyFilter);
  }

  // Apply limit
  entries = entries.slice(0, Math.min(limit, MAX_LEADERBOARD_SIZE));

  // Map to response format
  const mappedEntries: LeaderboardEntry[] = entries.map((entry, index) => ({
    rank: index + 1,
    playerName: entry.playerName,
    score: entry.score,
    strategy: entry.strategy,
    date: entry.timestamp.toISOString(),
  }));

  const totalPlayers = new Set(leaderboard.map((e) => e.playerName.toLowerCase().trim())).size;

  return {
    entries: mappedEntries,
    totalPlayers,
  };
}

// Get player rank
export function getPlayerRank(playerName: string): PlayerRankResponse | null {
  const normalizedName = playerName.toLowerCase().trim();

  // Find player's best score
  const playerEntries = leaderboard.filter(
    (e) => e.playerName.toLowerCase().trim() === normalizedName
  );

  if (playerEntries.length === 0) {
    return null;
  }

  // Get best score
  const bestEntry = playerEntries.reduce((best, current) =>
    current.score > best.score ? current : best
  );

  // Calculate rank
  const rank = leaderboard.findIndex((e) => e.id === bestEntry.id) + 1;
  const totalPlayers = new Set(leaderboard.map((e) => e.playerName.toLowerCase().trim())).size;

  return {
    playerName: bestEntry.playerName,
    rank,
    score: bestEntry.score,
    strategy: bestEntry.strategy,
    topPercentile: Math.round((rank / totalPlayers) * 100),
    totalPlayers,
  };
}

// Get stats
export function getStats(): StatsResponse {
  const totalScores = leaderboard.length;
  const uniquePlayers = new Set(leaderboard.map((e) => e.playerName.toLowerCase().trim()));
  const totalPlayers = uniquePlayers.size;

  // Calculate stats per strategy
  const strategyStats: StrategyStats[] = VALID_STRATEGIES.map((strategy) => {
    const strategyEntries = leaderboard.filter((e) => e.strategy === strategy);

    if (strategyEntries.length === 0) {
      return {
        strategy,
        highestScore: 0,
        averageScore: 0,
        playerCount: 0,
      };
    }

    const highestScore = Math.max(...strategyEntries.map((e) => e.score));
    const averageScore =
      strategyEntries.reduce((sum, e) => sum + e.score, 0) / strategyEntries.length;
    const strategyPlayers = new Set(
      strategyEntries.map((e) => e.playerName.toLowerCase().trim())
    );

    return {
      strategy,
      highestScore: Math.round(highestScore * 100) / 100,
      averageScore: Math.round(averageScore * 100) / 100,
      playerCount: strategyPlayers.size,
    };
  });

  return {
    totalPlayers,
    totalScores,
    strategyStats,
  };
}

// Get suspicious scores (for admin review)
export function getSuspiciousScores(): ScoreEntry[] {
  return [...suspiciousScores];
}

// Clear all data (for testing)
export function clearAllData(): void {
  leaderboard.length = 0;
  playerSubmissions.clear();
  suspiciousScores.length = 0;
}

// Get raw leaderboard (for testing)
export function getRawLeaderboard(): ScoreEntry[] {
  return [...leaderboard];
}
