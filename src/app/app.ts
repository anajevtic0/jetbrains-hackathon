import { Component, inject, signal } from '@angular/core';
import { agents, type AgentId, type RoundResult } from '../game';
import { DEFAULT_BOARD_ID } from '../protocol';
import { AgentAvatarComponent } from './agent-avatar';
import { AttractCanvasComponent } from './attract-canvas';
import { GameScreenComponent } from './game-screen';
import { EndScreenComponent } from './scores/end-screen';
import { ScoresService } from './scores/scores.service';

type Screen = 'home' | 'agents' | 'game' | 'result' | 'leaderboard';

interface AgentOption {
  id: AgentId;
  name: string;
  color: string;
}

@Component({
  imports: [AgentAvatarComponent, AttractCanvasComponent, EndScreenComponent, GameScreenComponent],
  selector: 'app-root',
  templateUrl: './app-shell.html',
})
export class App {
  protected readonly scores = inject(ScoresService);
  protected readonly screen = signal<Screen>('home');
  protected readonly selectedAgent = signal<AgentId>('gpt');
  protected readonly result = signal<RoundResult | null>(null);
  protected readonly agentOptions: AgentOption[] = (Object.keys(agents) as AgentId[]).map((id) => ({
    id,
    name: agents[id].name,
    color: agents[id].color,
  }));

  protected showAgentSelection(): void {
    void this.enterMobileGameMode();
    this.screen.set('agents');
  }

  protected startGame(agent: AgentId = this.selectedAgent()): void {
    this.selectedAgent.set(agent);
    this.result.set(null);
    this.screen.set('game');
  }

  protected finishRound(result: RoundResult): void {
    this.exitMobileGameMode();
    this.result.set(result);
    this.screen.set('result');
  }

  protected showHome(): void {
    if (this.screen() !== 'agents') this.exitMobileGameMode();
    this.screen.set('home');
  }

  protected showLeaderboard(): void {
    this.screen.set('leaderboard');
    void this.scores.loadLeaderboard(DEFAULT_BOARD_ID);
  }

  protected playAgain(): void {
    this.startGame();
  }

  protected formatDuration(durationMs: number): string {
    const seconds = Math.floor(durationMs / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }

  protected formatRank(index: number): string {
    return String(index + 1).padStart(2, '0');
  }

  private async enterMobileGameMode(): Promise<void> {
    if (typeof window.matchMedia !== 'function' || !window.matchMedia('(pointer: coarse)').matches) return;

    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    } catch {}

    try {
      await window.screen.orientation?.lock('landscape');
    } catch {}
  }

  private exitMobileGameMode(): void {
    try {
      window.screen.orientation?.unlock();
    } catch {}

    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  }
}
