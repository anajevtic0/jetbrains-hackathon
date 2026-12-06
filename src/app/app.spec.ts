import { TestBed } from '@angular/core/testing';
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

  it('renders the Air Slingshot home screen', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.arcade-title')?.textContent).toContain('SLINGSHOT');
    expect(compiled.querySelector('.home-kicker')).toBeNull();
    expect(compiled.querySelector('.home-tagline')).toBeNull();
    expect(compiled.querySelector('.home-meta')).toBeNull();
    expect(compiled.querySelector('.button-primary')?.textContent).toContain('Započni rundu');
    expect(compiled.querySelector('app-attract-canvas canvas')).not.toBeNull();
    expect(compiled.querySelector('.topbar')).toBeNull();
    expect(compiled.querySelector('.hero-description')).toBeNull();
    expect(compiled.querySelector('.home-bottom')).toBeNull();
    expect(compiled.querySelectorAll('.home-view button').length).toBe(1);
  });

  it('starts a round directly from the minimal agent selection screen', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();

    const startButton = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.home-start');
    expect(startButton).not.toBeNull();
    startButton?.click();
    fixture.detectChanges();

    const selection = fixture.nativeElement as HTMLElement;
    expect(selection.querySelectorAll('.agent-card').length).toBe(3);
    expect(Array.from(selection.querySelectorAll('app-agent-avatar'), avatar => avatar.getAttribute('data-agent')))
      .toEqual(['gpt', 'claude', 'gemini']);
    expect(selection.querySelectorAll('app-agent-avatar canvas').length).toBe(3);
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

    expect(selection.querySelector('app-game-screen')).not.toBeNull();
    expect(app.selectedAgent()).toBe(chosenAgent);
  });

  it('shows the game HUD at the top without the old game header', async () => {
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
    expect(gameScreen?.querySelector('.game-header')).toBeNull();
    expect(gameScreen?.querySelector('.game-view')?.firstElementChild?.classList.contains('game-hud')).toBe(true);
    expect(gameScreen?.querySelectorAll('.game-hud .hud-stat').length).toBe(3);
    expect(gameScreen?.querySelector('.game-hud')?.textContent).not.toContain('VREME');
    expect(gameScreen?.querySelector('.game-hud')?.textContent).toContain('POENI');
    expect(gameScreen?.querySelector('.game-hud')?.textContent).toContain('COMBO');
    expect(gameScreen?.querySelector('.game-hud')?.textContent).toContain('TOKENI');
    expect(gameScreen?.textContent).not.toContain('TOUCH READY');
    expect(gameScreen?.querySelector('.game-controls')).toBeNull();
    expect(gameScreen?.textContent).not.toContain('DRŽI · PUSTI DA SLETIŠ');

    fixture.destroy();
  });

  it('shows the local demo leaderboard', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();

    (fixture.componentInstance as unknown as { showLeaderboard: () => void }).showLeaderboard();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('kodee-2741');
    expect(fixture.nativeElement.querySelectorAll('.leaderboard-row').length).toBe(6);
  });
});
