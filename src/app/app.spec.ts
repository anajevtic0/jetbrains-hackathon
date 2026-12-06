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
    expect(compiled.querySelector('.home-kicker')?.textContent).toContain('JETBRAINS ARCADE');
    expect(compiled.querySelector('.button-primary')?.textContent).toContain('Započni rundu');
    expect(compiled.querySelector('app-attract-canvas canvas')).not.toBeNull();
    expect(compiled.querySelector('.home-meta')?.textContent).toContain('SISTEM SPREMAN');
    expect(compiled.querySelector('.topbar')).toBeNull();
    expect(compiled.querySelector('.hero-description')).toBeNull();
    expect(compiled.querySelector('.home-bottom')).toBeNull();
    expect(compiled.querySelectorAll('.home-view button').length).toBe(1);
  });

  it('opens agent selection from the home screen', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();

    const startButton = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.button-primary');
    expect(startButton).not.toBeNull();
    startButton?.click();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Ko će leteti?');
    expect(fixture.nativeElement.querySelectorAll('[role="radio"]').length).toBe(3);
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
    expect(gameScreen?.querySelectorAll('.game-hud .hud-stat').length).toBe(4);
    expect(gameScreen?.querySelector('.game-hud')?.textContent).toContain('VREME');
    expect(gameScreen?.querySelector('.game-hud')?.textContent).toContain('POENI');
    expect(gameScreen?.querySelector('.game-hud')?.textContent).toContain('COMBO');
    expect(gameScreen?.querySelector('.game-hud')?.textContent).toContain('TOKENI');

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
