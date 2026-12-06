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
    expect(compiled.querySelector('.hero-art')).not.toBeNull();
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
