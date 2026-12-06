import { TestBed } from '@angular/core/testing';
import type { RoundResult } from '../../game';
import { DEFAULT_BOARD_ID } from '../../protocol';
import { ScoresService, createRunId } from './scores.service';

const sampleResult: RoundResult = {
  trackId: 'air-runner-v4',
  score: 1620,
  bestCombo: 6,
  durationMs: 24300,
  savingsPct: 54,
  reason: 'tokens',
};

describe('ScoresService', () => {
  let service: ScoresService;
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ScoresService);
    fetchSpy = vi.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it('rejects empty nickname without making a network request', async () => {
    const outcome = await service.submitScore(sampleResult, '   ', createRunId());
    expect(outcome.status).toBe('rejected');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('submits score and refreshes live leaderboard', async () => {
    const runId = createRunId();
    fetchSpy
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: 'created',
            runId,
            entry: { runId, nickname: 'Jelena', score: 1620, createdAt: '2026-12-06T08:00:00.000Z' },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            boardId: DEFAULT_BOARD_ID,
            entries: [
              { runId, nickname: 'Jelena', score: 1620, createdAt: '2026-12-06T08:00:00.000Z' },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    const outcome = await service.submitScore(sampleResult, 'Jelena', runId);

    expect(outcome.status).toBe('synced');
    expect(service.source()).toBe('live');
    expect(service.entries()).toHaveLength(1);
    expect(service.entries()[0].nickname).toBe('Jelena');
    expect(service.pendingCount()).toBe(0);
  });

  it('queues failed submissions and flushes them later with the same runId', async () => {
    const runId = createRunId();
    fetchSpy.mockRejectedValueOnce(new Error('Network offline'));

    const queued = await service.submitScore(sampleResult, 'OfflinePilot', runId);
    expect(queued.status).toBe('queued');
    expect(service.pendingCount()).toBe(1);

    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: 'created',
          runId,
          entry: { runId, nickname: 'OfflinePilot', score: 1620, createdAt: '2026-12-06T08:01:00.000Z' },
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    await service.flushPending();
    expect(service.pendingCount()).toBe(0);
    const secondCallBody = JSON.parse(String(fetchSpy.mock.calls[1][1]?.body));
    expect(secondCallBody.runId).toBe(runId);
    expect(secondCallBody.nickname).toBe('OfflinePilot');
  });

  it('marks 409 conflicts as rejected and keeps cached leaderboard when offline', async () => {
    const runId = createRunId();
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Conflict' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const outcome = await service.submitScore(sampleResult, 'DupRun', runId);
    expect(outcome.status).toBe('rejected');
    expect(service.pendingCount()).toBe(0);

    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          boardId: DEFAULT_BOARD_ID,
          entries: [
            { runId: createRunId(), nickname: 'CachedTop', score: 2100, createdAt: '2026-12-06T08:00:00.000Z' },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    await service.loadLeaderboard();
    expect(service.source()).toBe('live');

    fetchSpy.mockRejectedValueOnce(new Error('Offline'));
    await service.loadLeaderboard();
    expect(service.source()).toBe('cached');
    expect(service.entries()[0].nickname).toBe('CachedTop');
  });

  it('distinguishes an empty live board from a failed load', async () => {
    fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify({ boardId: DEFAULT_BOARD_ID, entries: [] }), { status: 200 }));
    await service.loadLeaderboard();
    expect(service.source()).toBe('live');
    expect(service.entries()).toHaveLength(0);
    expect(service.loadError()).toBe(false);

    fetchSpy.mockRejectedValueOnce(new Error('Offline'));
    await service.loadLeaderboard();
    expect(service.source()).toBe('empty');
    expect(service.loadError()).toBe(true);
  });
});
