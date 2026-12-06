import { TestBed } from '@angular/core/testing';
import type { RoundResult } from '../../game';
import { DEFAULT_BOARD_ID } from '../../protocol';
import { EndScreenComponent } from './end-screen';

const sampleResult: RoundResult = {
  trackId: 'air-runner-v4',
  score: 1900,
  bestCombo: 7,
  durationMs: 31200,
  savingsPct: 61,
  reason: 'tokens',
};

describe('EndScreenComponent', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      new Response(
        JSON.stringify({
          boardId: DEFAULT_BOARD_ID,
          entries: [
            { runId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', nickname: 'Ana', score: 2200, createdAt: '2026-12-06T08:00:00.000Z' },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    await TestBed.configureTestingModule({
      imports: [EndScreenComponent],
    }).compileComponents();
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it('shows the result and submits the same score alongside student CTA', async () => {
    const fixture = TestBed.createComponent(EndScreenComponent);
    fixture.componentRef.setInput('result', sampleResult);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#round-title')?.textContent).toContain('Round complete');
    expect(el.querySelector('.savings-headline')?.textContent).toContain('61%');
    expect(el.querySelector('.performance-message')?.textContent).toContain('Great streak');
    expect(el.querySelectorAll('.run-metrics strong').length).toBe(3);
    expect(el.querySelector<HTMLAnchorElement>('.student-cta')?.href).toBe('https://www.jetbrains.com/academy/student-pack/');
    expect(el.querySelector<HTMLAnchorElement>('.air-link')?.href).toBe('https://www.jetbrains.com/air/ides/');
    expect(el.querySelector('.action-primary')?.textContent).toContain('Play again');
    expect(el.querySelector('.action-leaderboard')?.textContent).toContain('Leaderboard');

    fetchSpy
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: 'created',
            runId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
            entry: { runId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', nickname: 'Marko', score: 1900, createdAt: '2026-12-06T08:02:00.000Z' },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            boardId: DEFAULT_BOARD_ID,
            entries: [
              { runId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', nickname: 'Ana', score: 2200, createdAt: '2026-12-06T08:00:00.000Z' },
              { runId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', nickname: 'Marko', score: 1900, createdAt: '2026-12-06T08:02:00.000Z' },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    const input = el.querySelector<HTMLInputElement>('#player-nickname')!;
    input.value = 'Marko';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    el.querySelector<HTMLFormElement>('.score-form')!.dispatchEvent(new Event('submit'));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(el.textContent).toContain('Score saved to the leaderboard.');
      expect(el.textContent).toContain('1900');
      expect(input.disabled).toBe(true);
    });
  });
});
