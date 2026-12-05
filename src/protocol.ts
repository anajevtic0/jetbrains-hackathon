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
