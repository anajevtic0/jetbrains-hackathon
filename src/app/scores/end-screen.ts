import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import type { RoundResult } from '../../game';
import { DEFAULT_BOARD_ID } from '../../protocol';
import { ScoresService, createRunId, type SubmitStatus } from './scores.service';

@Component({
  selector: 'app-end-screen',
  templateUrl: './end-screen.html',
  styleUrl: './end-screen.css',
})
export class EndScreenComponent {
  readonly result = input.required<RoundResult>();
  readonly playAgain = output<void>();
  readonly showLeaderboard = output<void>();
  readonly goHome = output<void>();

  protected readonly scores = inject(ScoresService);

  protected readonly nickname = signal('');
  protected readonly submitStatus = signal<SubmitStatus>('idle');
  protected readonly errorMessage = signal('');
  protected readonly currentRunId = signal(createRunId());

  protected readonly isLocked = computed(() => {
    const status = this.submitStatus();
    return status === 'submitting' || status === 'synced' || status === 'queued';
  });
  protected readonly performanceMessage = computed(() => {
    const { bestCombo, savingsPct, score } = this.result();
    if (bestCombo >= 7) return 'Great streak! You linked IDE nodes with skill.';
    if (savingsPct >= 50) return 'Smart IDE connections saved plenty of tokens.';
    if (score >= 1000) return 'Nice flight! Keep building your combo.';
    return 'The next round is another chance to build a combo.';
  });

  constructor() {
    effect(() => {
      this.result();
      untracked(() => {
        this.currentRunId.set(createRunId());
        this.nickname.set('');
        this.submitStatus.set('idle');
        this.errorMessage.set('');
        void this.scores.loadLeaderboard(DEFAULT_BOARD_ID);
      });
    });
  }

  protected onNicknameInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.nickname.set(target.value);
    if (this.submitStatus() === 'rejected') {
      this.submitStatus.set('idle');
      this.errorMessage.set('');
    }
  }

  protected async submitScore(event: Event): Promise<void> {
    event.preventDefault();
    if (this.isLocked()) return;

    this.submitStatus.set('submitting');
    this.errorMessage.set('');

    const outcome = await this.scores.submitScore(
      this.result(),
      this.nickname(),
      this.currentRunId(),
      DEFAULT_BOARD_ID,
    );

    this.submitStatus.set(outcome.status);
    if (outcome.error) {
      this.errorMessage.set(outcome.error);
    }
  }

  protected refreshLeaderboard(): void {
    void this.scores.loadLeaderboard(DEFAULT_BOARD_ID);
  }

  protected formatDuration(durationMs: number): string {
    const seconds = Math.floor(durationMs / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }

  protected formatRank(index: number): string {
    return String(index + 1).padStart(2, '0');
  }
}
