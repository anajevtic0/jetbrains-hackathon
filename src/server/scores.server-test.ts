import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, it } from 'node:test';
import { DEFAULT_BOARD_ID, DEFAULT_TRACK_ID, type ScoreSubmission } from '../protocol.ts';
import { createApp } from './app.ts';

function makeSubmission(overrides: Partial<ScoreSubmission> = {}): ScoreSubmission {
  return {
    runId: crypto.randomUUID(),
    boardId: DEFAULT_BOARD_ID,
    trackId: DEFAULT_TRACK_ID,
    nickname: 'Kodee-2741',
    score: 1200,
    bestCombo: 4,
    durationMs: 24500,
    savingsPct: 48,
    ...overrides,
  };
}

async function withServer(dbPath: string, run: (baseUrl: string) => Promise<void>) {
  const database = new DatabaseSync(dbPath);
  const app = createApp({ database, development: true });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    await run(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        database.close();
        if (error) reject(error);
        else resolve();
      });
    });
  }
}

describe('Scores API', () => {
  it('validates, deduplicates, and rejects conflicting runIds', async () => {
    await withServer(':memory:', async (baseUrl) => {
      const health = await fetch(`${baseUrl}/api/health`);
      assert.equal(health.status, 200);
      assert.deepEqual(await health.json(), { status: 'ok' });

      const payload = makeSubmission({ nickname: '  Marko  ', score: 2450, savingsPct: 100 });

      const first = await fetch(`${baseUrl}/api/scores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      assert.equal(first.status, 201);
      const firstBody = await first.json();
      assert.equal(firstBody.status, 'created');
      assert.equal(firstBody.entry.nickname, 'Marko');
      assert.equal(firstBody.entry.score, 2450);

      const duplicate = await fetch(`${baseUrl}/api/scores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, nickname: 'Marko' }),
      });
      assert.equal(duplicate.status, 200);
      const duplicateBody = await duplicate.json();
      assert.equal(duplicateBody.status, 'duplicate');

      const conflict = await fetch(`${baseUrl}/api/scores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, score: 9999 }),
      });
      assert.equal(conflict.status, 409);

      const invalidList: unknown[] = [
        makeSubmission({ runId: 'not-a-uuid' }),
        makeSubmission({ boardId: 'unknown-board' }),
        makeSubmission({ trackId: 'unknown-track' }),
        makeSubmission({ nickname: '   ' }),
        makeSubmission({ nickname: 'a'.repeat(25) }),
        makeSubmission({ score: -1 }),
        makeSubmission({ bestCombo: 11 }),
        makeSubmission({ durationMs: 0 }),
        makeSubmission({ savingsPct: 101 }),
      ];

      for (const invalid of invalidList) {
        const res = await fetch(`${baseUrl}/api/scores`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(invalid),
        });
        assert.equal(res.status, 400);
      }

      const malformed = await fetch(`${baseUrl}/api/scores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid-json',
      });
      assert.equal(malformed.status, 400);
    });
  });

  it('handles concurrent identical submissions without errors', async () => {
    await withServer(':memory:', async (baseUrl) => {
      const payload = makeSubmission({ nickname: 'Parallel', score: 1700 });
      const [resA, resB] = await Promise.all([
        fetch(`${baseUrl}/api/scores`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }),
        fetch(`${baseUrl}/api/scores`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }),
      ]);

      const statuses = [resA.status, resB.status].sort((a, b) => a - b);
      assert.deepEqual(statuses, [200, 201]);
    });
  });

  it('returns top 10 ordered by score DESC then submission order ASC and persists across restarts', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'air-slingshot-scores-'));
    const dbPath = join(tempDir, 'scores.sqlite');

    try {
      await withServer(dbPath, async (baseUrl) => {
        const submissions = [
          makeSubmission({ nickname: 'TieFirst', score: 2000 }),
          makeSubmission({ nickname: 'TieSecond', score: 2000 }),
          ...Array.from({ length: 10 }, (_, index) =>
            makeSubmission({ nickname: `Player-${index + 1}`, score: 1000 + index * 150 }),
          ),
        ];

        for (const item of submissions) {
          const res = await fetch(`${baseUrl}/api/scores`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(item),
          });
          assert.equal(res.status, 201);
        }
      });

      await withServer(dbPath, async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/leaderboard?boardId=${DEFAULT_BOARD_ID}`);
        assert.equal(res.status, 200);
        const body = await res.json();

        assert.equal(body.boardId, DEFAULT_BOARD_ID);
        assert.equal(body.entries.length, 10);
        assert.equal(body.entries[0].nickname, 'Player-10');
        assert.equal(body.entries[0].score, 2350);
        assert.equal(body.entries[3].nickname, 'TieFirst');
        assert.equal(body.entries[4].nickname, 'TieSecond');
        assert.deepEqual(Object.keys(body.entries[0]).sort(), ['createdAt', 'nickname', 'runId', 'score']);
      });
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
