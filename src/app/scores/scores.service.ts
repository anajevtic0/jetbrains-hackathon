import { Injectable, OnDestroy, signal } from '@angular/core';
import type { RoundResult } from '../../game';
import {
  DEFAULT_BOARD_ID,
  type LeaderboardEntry,
  type LeaderboardResponse,
  type ScoreSubmission,
} from '../../protocol';

export type SubmitStatus = 'idle' | 'submitting' | 'synced' | 'queued' | 'rejected';

export interface SubmitOutcome {
  status: 'synced' | 'queued' | 'rejected';
  submission?: ScoreSubmission;
  error?: string;
}

interface PendingRecord {
  runId: string;
  submission: ScoreSubmission;
  status: 'pending' | 'rejected';
  error?: string;
  createdAtMs: number;
}

interface CachedLeaderboardRecord {
  boardId: string;
  entries: LeaderboardEntry[];
  updatedAtMs: number;
}

const DB_NAME = 'air-slingshot-scores';
const DB_VERSION = 1;
const STORE_PENDING = 'pending';
const STORE_LEADERBOARDS = 'leaderboards';
const REQUEST_TIMEOUT_MS = 6000;

export function createRunId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function fetchWithTimeout(input: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

@Injectable({ providedIn: 'root' })
export class ScoresService implements OnDestroy {
  readonly entries = signal<LeaderboardEntry[]>([]);
  readonly source = signal<'live' | 'cached' | 'empty'>('empty');
  readonly loading = signal(false);
  readonly loadError = signal(false);
  readonly pendingCount = signal(0);

  private dbPromise: Promise<IDBDatabase | null> | null = null;
  private readonly memoryPending = new Map<string, PendingRecord>();
  private readonly memoryLeaderboards = new Map<string, CachedLeaderboardRecord>();
  private flushing = false;

  private readonly handleOnline = () => {
    void this.flushPending().then(() => this.loadLeaderboard());
  };

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.handleOnline);
    }
    void this.refreshPendingCount();
  }

  ngOnDestroy(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.handleOnline);
    }
  }

  async loadLeaderboard(boardId = DEFAULT_BOARD_ID): Promise<void> {
    this.loading.set(true);
    this.loadError.set(false);

    const cached = await this.readCachedLeaderboard(boardId);
    if (cached && cached.entries.length > 0 && this.entries().length === 0) {
      this.entries.set(cached.entries);
      this.source.set('cached');
    }

    try {
      await this.flushPending();
      const response = await fetchWithTimeout(`/api/leaderboard?boardId=${encodeURIComponent(boardId)}`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = (await response.json()) as LeaderboardResponse;
      const list = Array.isArray(data.entries) ? data.entries : [];
      await this.writeCachedLeaderboard({
        boardId,
        entries: list,
        updatedAtMs: Date.now(),
      });
      this.entries.set(list);
      this.source.set('live');
    } catch {
      this.loadError.set(true);
      const latestCached = cached ?? (await this.readCachedLeaderboard(boardId));
      if (latestCached && latestCached.entries.length > 0) {
        this.entries.set(latestCached.entries);
        this.source.set('cached');
      } else {
        this.entries.set([]);
        this.source.set('empty');
      }
    } finally {
      this.loading.set(false);
    }
  }

  async submitScore(
    result: RoundResult,
    rawNickname: string,
    runId: string,
    boardId = DEFAULT_BOARD_ID,
  ): Promise<SubmitOutcome> {
    const nickname = rawNickname.trim();
    if (!nickname) {
      return { status: 'rejected', error: 'Enter a nickname before submitting.' };
    }
    if (nickname.length > 24) {
      return { status: 'rejected', error: 'Nickname must be 24 characters or fewer.' };
    }

    const submission: ScoreSubmission = {
      runId,
      boardId,
      trackId: result.trackId,
      nickname,
      score: Math.max(0, Math.round(result.score)),
      bestCombo: Math.max(0, Math.min(10, Math.round(result.bestCombo))),
      durationMs: Math.max(1, Math.round(result.durationMs)),
      savingsPct: Math.max(0, Math.min(100, Math.round(result.savingsPct))),
    };

    const record: PendingRecord = {
      runId,
      submission,
      status: 'pending',
      createdAtMs: Date.now(),
    };

    await this.writePendingRecord(record);
    await this.refreshPendingCount();

    const outcome = await this.sendSubmission(record);
    if (outcome.status === 'synced') {
      await this.loadLeaderboard(boardId);
    }
    return outcome;
  }

  async flushPending(): Promise<void> {
    if (this.flushing) return;
    this.flushing = true;
    try {
      const records = await this.readPendingRecords();
      for (const record of records) {
        if (record.status !== 'pending') continue;
        await this.sendSubmission(record);
      }
    } finally {
      this.flushing = false;
      await this.refreshPendingCount();
    }
  }

  private async sendSubmission(record: PendingRecord): Promise<SubmitOutcome> {
    try {
      const response = await fetchWithTimeout('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record.submission),
      });

      if (response.status === 200 || response.status === 201) {
        await this.deletePendingRecord(record.runId);
        await this.refreshPendingCount();
        return { status: 'synced', submission: record.submission };
      }

      if (response.status === 400 || response.status === 409) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        const error = body?.error ?? 'Score was not accepted.';
        await this.writePendingRecord({ ...record, status: 'rejected', error });
        await this.refreshPendingCount();
        return { status: 'rejected', submission: record.submission, error };
      }

      return { status: 'queued', submission: record.submission };
    } catch {
      return { status: 'queued', submission: record.submission };
    }
  }

  private openDatabase(): Promise<IDBDatabase | null> {
    if (this.dbPromise) return this.dbPromise;

    if (typeof indexedDB === 'undefined') {
      this.dbPromise = Promise.resolve(null);
      return this.dbPromise;
    }

    this.dbPromise = new Promise((resolve) => {
      try {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_PENDING)) {
            db.createObjectStore(STORE_PENDING, { keyPath: 'runId' });
          }
          if (!db.objectStoreNames.contains(STORE_LEADERBOARDS)) {
            db.createObjectStore(STORE_LEADERBOARDS, { keyPath: 'boardId' });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });

    return this.dbPromise;
  }

  private async readPendingRecords(): Promise<PendingRecord[]> {
    const db = await this.openDatabase();
    if (!db) return Array.from(this.memoryPending.values());

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_PENDING, 'readonly');
        const req = tx.objectStore(STORE_PENDING).getAll();
        req.onsuccess = () => resolve((req.result as PendingRecord[]) ?? []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  private async writePendingRecord(record: PendingRecord): Promise<void> {
    const db = await this.openDatabase();
    if (!db) {
      this.memoryPending.set(record.runId, record);
      return;
    }

    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_PENDING, 'readwrite');
        tx.objectStore(STORE_PENDING).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  private async deletePendingRecord(runId: string): Promise<void> {
    const db = await this.openDatabase();
    if (!db) {
      this.memoryPending.delete(runId);
      return;
    }

    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_PENDING, 'readwrite');
        tx.objectStore(STORE_PENDING).delete(runId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  private async refreshPendingCount(): Promise<void> {
    const records = await this.readPendingRecords();
    this.pendingCount.set(records.filter((r) => r.status === 'pending').length);
  }

  private async readCachedLeaderboard(boardId: string): Promise<CachedLeaderboardRecord | null> {
    const db = await this.openDatabase();
    if (!db) return this.memoryLeaderboards.get(boardId) ?? null;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_LEADERBOARDS, 'readonly');
        const req = tx.objectStore(STORE_LEADERBOARDS).get(boardId);
        req.onsuccess = () => resolve((req.result as CachedLeaderboardRecord | undefined) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  private async writeCachedLeaderboard(record: CachedLeaderboardRecord): Promise<void> {
    const db = await this.openDatabase();
    if (!db) {
      this.memoryLeaderboards.set(record.boardId, record);
      return;
    }

    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_LEADERBOARDS, 'readwrite');
        tx.objectStore(STORE_LEADERBOARDS).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
}
