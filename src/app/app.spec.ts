import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('renders the Agent Runner home screen', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.arcade-title')?.textContent?.replace(/\u00a0/g, ' ')).toContain('AGENT RUNNER');
    expect(compiled.querySelector('.arcade-title')?.textContent).toContain('AGENT');
    expect(compiled.querySelector('.arcade-title')?.textContent).toContain('RUNNER');
    expect(compiled.querySelector('.home-kicker')).toBeNull();
    expect(compiled.querySelector('.home-tagline')).toBeNull();
    expect(compiled.querySelector('.home-meta')).toBeNull();
    expect(compiled.querySelector('.button-primary')?.textContent).toContain('Start a round');
    expect(compiled.querySelector('app-attract-canvas canvas')).not.toBeNull();
    expect(compiled.querySelector('.topbar')).toBeNull();
    expect(compiled.querySelector('.hero-description')).toBeNull();
    expect(compiled.querySelector('.home-bottom')).toBeNull();
    expect(compiled.querySelectorAll('.home-view button').length).toBe(1);
  });

  it('shows the existing powers before starting with the selected agent', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();

    const startButton = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.home-start');
    expect(startButton).not.toBeNull();
    startButton?.click();
    fixture.detectChanges();

    const selection = fixture.nativeElement as HTMLElement;
    expect(selection.querySelectorAll('.agent-card').length).toBe(4);
    expect(Array.from(selection.querySelectorAll('app-agent-avatar'), avatar => avatar.getAttribute('data-agent')))
      .toEqual(['gpt', 'claude', 'gemini', 'junie']);
    expect(selection.querySelectorAll('app-agent-avatar canvas').length).toBe(4);
    expect(selection.querySelector('.eyebrow')).toBeNull();
    expect(selection.querySelector('.selection-view h1')).toBeNull();
    expect(selection.querySelector('.section-description')).toBeNull();
    expect(selection.querySelector('.selection-footer')).toBeNull();
    expect(selection.querySelector('.agent-caption')).toBeNull();
    expect(selection.querySelector('.agent-stats')).toBeNull();

    const app = fixture.componentInstance as unknown as {
      agentOptions: { id: string }[];
      selectedAgent: () => string;
    };
    const chosenAgent = app.agentOptions[1].id;
    selection.querySelectorAll<HTMLButtonElement>('.agent-card')[1].click();
    fixture.detectChanges();

    expect(selection.querySelector('.power-guide')).not.toBeNull();
    expect(selection.querySelectorAll('.guide-grid-ide .guide-card')).toHaveLength(4);
    expect(selection.querySelectorAll('.guide-grid-items .guide-card')).toHaveLength(6);
    expect(selection.textContent).toContain('Smart Boost');
    expect(selection.textContent).toContain('Clean Build');
    selection.querySelector<HTMLButtonElement>('.guide-back')!.click();
    fixture.detectChanges();
    expect(selection.querySelector('.agent-grid')).not.toBeNull();
    expect(app.selectedAgent()).toBe(chosenAgent);
    selection.querySelectorAll<HTMLButtonElement>('.agent-card')[1].click();
    fixture.detectChanges();
    selection.querySelector<HTMLButtonElement>('.guide-start')!.click();
    fixture.detectChanges();
    expect(selection.querySelector('app-game-screen')).not.toBeNull();
    expect(app.selectedAgent()).toBe(chosenAgent);
  });

  it('shows transparent game stats and a token fuse on the canvas', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const app = fixture.componentInstance as unknown as {
      showAgentSelection: () => void;
      startGame: () => void;
    };

    app.showAgentSelection();
    app.startGame();
    fixture.detectChanges();

    const gameScreen = (fixture.nativeElement as HTMLElement).querySelector('app-game-screen');
    const hud = gameScreen?.querySelector('.game-hud');
    expect(gameScreen?.querySelector('.game-header')).toBeNull();
    expect(hud?.parentElement?.classList.contains('canvas-frame')).toBe(true);
    expect(gameScreen?.querySelectorAll('.game-hud .hud-stat').length).toBe(3);
    expect(hud?.querySelector('.score-stat')?.textContent).toContain('SCORE');
    expect(hud?.querySelector('.combo-stat')?.textContent).toContain('COMBO');
    expect(hud?.querySelector('.token-stat')?.textContent).toContain('TOKENS');
    const tokenFuse = gameScreen?.querySelector<HTMLElement>('.token-fuse');
    expect(tokenFuse?.getAttribute('role')).toBe('progressbar');
    expect(tokenFuse?.getAttribute('aria-valuenow')).toBe('100');
    expect(tokenFuse?.querySelector('span')?.style.transform).toBe('scaleX(1)');

    const gameScreenComponent = fixture.debugElement.query(By.css('app-game-screen')).componentInstance as {
      snapshot: { set: (value: { tokens: number }) => void };
    };
    gameScreenComponent.snapshot.set({ tokens: 42 });
    fixture.detectChanges();
    expect(tokenFuse?.getAttribute('aria-valuenow')).toBe('42');
    expect(tokenFuse?.querySelector('span')?.style.transform).toBe('scaleX(0.42)');
    expect(gameScreen?.textContent).not.toContain('TOUCH READY');
    expect(gameScreen?.querySelector('.game-controls')).toBeNull();
    expect(gameScreen?.textContent).not.toContain('HOLD · RELEASE TO FLY');

    fixture.destroy();
  });

  it('opens the leaderboard from results and starts another round with the same agent', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          boardId: 'booth-day-1',
          entries: [
            { runId: '11111111-1111-4111-8111-111111111111', nickname: 'kodee-2741', score: 1840, createdAt: '2026-12-06T08:00:00.000Z' },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    try {
      const fixture = TestBed.createComponent(App);
      await fixture.whenStable();

      (fixture.componentInstance as unknown as { selectedAgent: { set: (agent: string) => void } }).selectedAgent.set('claude');

      (fixture.componentInstance as unknown as {
        finishRound: (r: { trackId: string; score: number; bestCombo: number; durationMs: number; savingsPct: number; reason: 'tokens' }) => void;
      }).finishRound({
        trackId: 'air-runner-v4',
        score: 1450,
        bestCombo: 5,
        durationMs: 28000,
        savingsPct: 52,
        reason: 'tokens',
      });
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector('app-end-screen')).not.toBeNull();
      expect(el.querySelector('.topbar')).toBeNull();
      expect(el.querySelector('#round-title')?.textContent).toContain('Round complete');
      expect(el.textContent).toContain('52%');
      expect(el.querySelector<HTMLAnchorElement>('.student-cta')?.href).toContain('jetbrains.com/academy/student-pack');
      expect(el.querySelector('#player-nickname')).not.toBeNull();

      const nickname = el.querySelector<HTMLInputElement>('#player-nickname')!;
      nickname.value = 'Marko';
      nickname.dispatchEvent(new Event('input'));
      el.querySelector<HTMLButtonElement>('.action-leaderboard')!.click();
      fixture.detectChanges();
      expect(el.querySelector('.leaderboard-view')).not.toBeNull();
      expect(el.querySelector('#leaderboard-title')?.textContent).toContain('Leaderboard');
      expect(el.querySelector('.board-badge')?.textContent).toContain('TOP 10');
      expect(el.querySelector('.back-link')?.textContent).toContain('Back to results');
      expect(el.querySelector('app-end-screen')?.hasAttribute('hidden')).toBe(true);
      el.querySelector<HTMLButtonElement>('.back-link')!.click();
      fixture.detectChanges();
      expect(el.querySelector('app-end-screen')?.hasAttribute('hidden')).toBe(false);
      expect(el.querySelector<HTMLInputElement>('#player-nickname')?.value).toBe('Marko');

      el.querySelector<HTMLButtonElement>('.action-primary')!.click();
      fixture.detectChanges();
      expect(el.querySelector('app-game-screen')).not.toBeNull();
      expect((fixture.componentInstance as unknown as { selectedAgent: () => string }).selectedAgent()).toBe('claude');
      expect(el.querySelector('app-end-screen')).toBeNull();
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
