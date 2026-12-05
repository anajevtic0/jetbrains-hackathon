import { DecimalPipe } from '@angular/common';
import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnDestroy, Output, ViewChild, signal } from '@angular/core';
import { agents, getSnapshot, mountGame, soloTrack, type AgentId, type GameSnapshot, type RoundResult } from '../game';

@Component({
  imports: [DecimalPipe],
  selector: 'app-game-screen',
  styleUrl: './game-screen.css',
  templateUrl: './game-screen.html',
})
export class GameScreenComponent implements AfterViewInit, OnDestroy {
  protected readonly track = soloTrack;
  @Input({ required: true }) agent: AgentId = 'gpt';
  @Output() readonly roundComplete = new EventEmitter<RoundResult>();
  @Output() readonly leave = new EventEmitter<void>();
  @ViewChild('canvas', { static: true }) private readonly canvas!: ElementRef<HTMLCanvasElement>;

  protected readonly snapshot = signal<GameSnapshot | null>(null);
  protected readonly paused = signal(true);
  private gameController?: ReturnType<typeof mountGame>;
  private resultEmitted = false;

  ngAfterViewInit(): void {
    this.gameController = mountGame(this.canvas.nativeElement, soloTrack, (game, paused) => {
      const snapshot = getSnapshot(game);
      this.snapshot.set(snapshot);
      this.paused.set(paused && snapshot.phase !== 'complete');

      if (snapshot.result && !this.resultEmitted) {
        this.resultEmitted = true;
        this.roundComplete.emit(snapshot.result);
      }
    }, this.agent);
  }

  ngOnDestroy(): void {
    this.gameController?.destroy();
  }

  protected remainingTime(): string {
    const remaining = Math.ceil(this.snapshot()?.remainingSeconds ?? soloTrack.durationSeconds);
    return `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
  }

  protected tokenWidth(): string {
    return `${Math.max(0, Math.min(100, this.snapshot()?.tokens ?? 100))}%`;
  }

  protected agentName(): string {
    return agents[this.agent].name;
  }
}