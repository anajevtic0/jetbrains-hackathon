export const DEFAULT_BOARD_ID = 'booth-day-1';
export const DEFAULT_TRACK_ID = 'air-runner-v4';

export interface ScoreSubmission {
  runId: string;
  boardId: string;
  trackId: string;
  nickname: string;
  score: number;
  bestCombo: number;
  durationMs: number;
  savingsPct: number;
}

export interface LeaderboardEntry {
  runId: string;
  nickname: string;
  score: number;
  createdAt: string;
}

export interface LeaderboardResponse {
  boardId: string;
  entries: LeaderboardEntry[];
}

export interface ScoreSubmissionResponse {
  status: 'created' | 'duplicate';
  runId: string;
  entry: LeaderboardEntry;
}
