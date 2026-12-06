import type { DatabaseSync } from 'node:sqlite';
import {
  DEFAULT_BOARD_ID,
  DEFAULT_TRACK_ID,
  type LeaderboardEntry,
  type LeaderboardResponse,
  type ScoreSubmission,
  type ScoreSubmissionResponse,
} from '../protocol.ts';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CONTROL_CHARS_PATTERN = /[\u0000-\u001F\u007F]/;

const ALLOWED_BOARDS = new Set<string>([DEFAULT_BOARD_ID, 'booth-day-2', 'booth-day-3']);
const TRACK_LIMITS: Record<string, { maxScore: number; maxDurationMs: number }> = {
  [DEFAULT_TRACK_ID]: { maxScore: 100_000, maxDurationMs: 600_000 },
};

const MAX_NICKNAME_LENGTH = 24;
const LEADERBOARD_LIMIT = 10;

interface ScoreRow {
  run_id: string;
  board_id: string;
  track_id: string;
  nickname: string;
  score: number;
  best_combo: number;
  duration_ms: number;
  savings_pct: number;
  created_at_ms: number;
}

interface LeaderboardRow {
  run_id: string;
  nickname: string;
  score: number;
  created_at_ms: number;
}

export type StoreResult<T> =
  | { ok: true; status: 200 | 201; data: T }
  | { ok: false; status: 400 | 409; error: string };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateSubmission(payload: unknown): { ok: true; value: ScoreSubmission } | { ok: false; error: string } {
  if (!isPlainObject(payload)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const rawRunId = payload['runId'];
  if (typeof rawRunId !== 'string' || !UUID_PATTERN.test(rawRunId.trim())) {
    return { ok: false, error: 'runId must be a valid UUID.' };
  }
  const runId = rawRunId.trim().toLowerCase();

  const rawBoardId = payload['boardId'];
  if (typeof rawBoardId !== 'string' || !ALLOWED_BOARDS.has(rawBoardId)) {
    return { ok: false, error: 'Unknown boardId.' };
  }
  const boardId = rawBoardId;

  const rawTrackId = payload['trackId'];
  if (typeof rawTrackId !== 'string' || !Object.hasOwn(TRACK_LIMITS, rawTrackId)) {
    return { ok: false, error: 'Unknown trackId.' };
  }
  const trackId = rawTrackId;
  const limits = TRACK_LIMITS[trackId];

  const rawNickname = payload['nickname'];
  if (typeof rawNickname !== 'string') {
    return { ok: false, error: 'nickname must be a string.' };
  }
  const nickname = rawNickname.trim();
  if (!nickname || nickname.length > MAX_NICKNAME_LENGTH || CONTROL_CHARS_PATTERN.test(nickname)) {
    return { ok: false, error: `nickname must be between 1 and ${MAX_NICKNAME_LENGTH} printable characters.` };
  }

  const score = payload['score'];
  if (typeof score !== 'number' || !Number.isInteger(score) || score < 0 || score > limits.maxScore) {
    return { ok: false, error: `score must be an integer between 0 and ${limits.maxScore}.` };
  }

  const bestCombo = payload['bestCombo'];
  if (typeof bestCombo !== 'number' || !Number.isInteger(bestCombo) || bestCombo < 0 || bestCombo > 10) {
    return { ok: false, error: 'bestCombo must be an integer between 0 and 10.' };
  }

  const durationMs = payload['durationMs'];
  if (typeof durationMs !== 'number' || !Number.isInteger(durationMs) || durationMs < 1 || durationMs > limits.maxDurationMs) {
    return { ok: false, error: `durationMs must be an integer between 1 and ${limits.maxDurationMs}.` };
  }

  const savingsPct = payload['savingsPct'];
  if (typeof savingsPct !== 'number' || !Number.isInteger(savingsPct) || savingsPct < 0 || savingsPct > 100) {
    return { ok: false, error: 'savingsPct must be an integer between 0 and 100.' };
  }

  return {
    ok: true,
    value: {
      runId,
      boardId,
      trackId,
      nickname,
      score,
      bestCombo,
      durationMs,
      savingsPct,
    },
  };
}

function sameSubmission(row: ScoreRow, submission: ScoreSubmission): boolean {
  return (
    row.board_id === submission.boardId &&
    row.track_id === submission.trackId &&
    row.nickname === submission.nickname &&
    row.score === submission.score &&
    row.best_combo === submission.bestCombo &&
    row.duration_ms === submission.durationMs &&
    row.savings_pct === submission.savingsPct
  );
}

function toEntry(row: Pick<LeaderboardRow, 'run_id' | 'nickname' | 'score' | 'created_at_ms'>): LeaderboardEntry {
  return {
    runId: row.run_id,
    nickname: row.nickname,
    score: row.score,
    createdAt: new Date(row.created_at_ms).toISOString(),
  };
}

export function createScoresStore(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS scores (
      run_id TEXT PRIMARY KEY,
      board_id TEXT NOT NULL,
      track_id TEXT NOT NULL,
      nickname TEXT NOT NULL,
      score INTEGER NOT NULL,
      best_combo INTEGER NOT NULL,
      duration_ms INTEGER NOT NULL,
      savings_pct INTEGER NOT NULL,
      created_at_ms INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_scores_board_rank
      ON scores (board_id, score DESC, created_at_ms ASC);
  `);

  const insertStmt = database.prepare(`
    INSERT INTO scores (
      run_id, board_id, track_id, nickname, score, best_combo, duration_ms, savings_pct, created_at_ms
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(run_id) DO NOTHING
  `);

  const findByRunIdStmt = database.prepare(`
    SELECT run_id, board_id, track_id, nickname, score, best_combo, duration_ms, savings_pct, created_at_ms
    FROM scores
    WHERE run_id = ?
  `);

  const leaderboardStmt = database.prepare(`
    SELECT run_id, nickname, score, created_at_ms
    FROM scores
    WHERE board_id = ?
    ORDER BY score DESC, created_at_ms ASC, rowid ASC
    LIMIT ?
  `);

  function submitScore(payload: unknown): StoreResult<ScoreSubmissionResponse> {
    const validation = validateSubmission(payload);
    if (!validation.ok) {
      return { ok: false, status: 400, error: validation.error };
    }

    const submission = validation.value;
    const now = Date.now();
    const result = insertStmt.run(
      submission.runId,
      submission.boardId,
      submission.trackId,
      submission.nickname,
      submission.score,
      submission.bestCombo,
      submission.durationMs,
      submission.savingsPct,
      now,
    );

    if (result.changes === 1) {
      return {
        ok: true,
        status: 201,
        data: {
          status: 'created',
          runId: submission.runId,
          entry: {
            runId: submission.runId,
            nickname: submission.nickname,
            score: submission.score,
            createdAt: new Date(now).toISOString(),
          },
        },
      };
    }

    const existing = findByRunIdStmt.get(submission.runId) as ScoreRow | undefined;
    if (!existing || !sameSubmission(existing, submission)) {
      return {
        ok: false,
        status: 409,
        error: 'Score submission conflicts with existing runId.',
      };
    }

    return {
      ok: true,
      status: 200,
      data: {
        status: 'duplicate',
        runId: submission.runId,
        entry: toEntry(existing),
      },
    };
  }

  function getLeaderboard(boardId: string): StoreResult<LeaderboardResponse> {
    if (!ALLOWED_BOARDS.has(boardId)) {
      return { ok: false, status: 400, error: 'Unknown boardId.' };
    }

    const rows = leaderboardStmt.all(boardId, LEADERBOARD_LIMIT) as unknown as LeaderboardRow[];
    return {
      ok: true,
      status: 200,
      data: {
        boardId,
        entries: rows.map(toEntry),
      },
    };
  }

  return {
    submitScore,
    getLeaderboard,
  };
}
