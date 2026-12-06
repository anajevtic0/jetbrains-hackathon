import { Component, signal } from '@angular/core';
import { agents, type AgentId, type RoundResult } from '../game';
import { AttractCanvasComponent } from './attract-canvas';
import { GameScreenComponent } from './game-screen';

type Screen = 'home' | 'agents' | 'game' | 'result' | 'leaderboard';

interface AgentOption {
  id: AgentId;
  name: string;
  color: string;
  speed: number;
  jump: number;
  cost: number;
}

interface DemoScore {
  nickname: string;
  agent: string;
  score: number;
  combo: number;
}

@Component({
  imports: [AttractCanvasComponent, GameScreenComponent],
  selector: 'app-root',
  templateUrl: './app-shell.html',
})
export class App {
  protected readonly screen = signal<Screen>('home');
  protected readonly selectedAgent = signal<AgentId>('gpt');
  protected readonly result = signal<RoundResult | null>(null);
  protected readonly agentOptions: AgentOption[] = (Object.keys(agents) as AgentId[]).map((id) => ({
    id,
    ...agents[id],
  }));
  protected readonly demoScores: DemoScore[] = [
    { nickname: 'kodee-2741', agent: 'Claude', score: 1840, combo: 7 },
    { nickname: 'bug-hunter', agent: 'GPT', score: 1520, combo: 5 },
    { nickname: 'air-runner', agent: 'Gemini', score: 1260, combo: 4 },
    { nickname: 'pixel-pilot', agent: 'GPT', score: 980, combo: 3 },
    { nickname: 'fast-build', agent: 'Claude', score: 760, combo: 2 },
  ];

  protected showAgentSelection(): void {
    void this.enterMobileGameMode();
    this.screen.set('agents');
  }

  protected selectAgent(agent: AgentId): void {
    this.selectedAgent.set(agent);
  }

  protected startGame(): void {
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
  }

  protected selectedAgentName(): string {
    return agents[this.selectedAgent()].name;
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
