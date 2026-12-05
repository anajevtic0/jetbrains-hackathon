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
    expect(compiled.querySelector('h1')?.textContent).toContain('Leti kroz');
    expect(compiled.textContent).toContain('Započni rundu');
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

    const recordsButton = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.button-quiet');
    expect(recordsButton).not.toBeNull();
    recordsButton?.click();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('kodee-2741');
    expect(fixture.nativeElement.querySelectorAll('.leaderboard-row').length).toBe(6);
  });
});
