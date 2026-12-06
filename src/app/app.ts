import { Component, computed, inject, signal } from '@angular/core';
import { agents, idePowers, type AgentId, type IdeName, type RoundResult } from '../game';
import { itemStyles } from '../game/engine';
import { ideIconData } from '../game/icon-assets';
import { DEFAULT_BOARD_ID } from '../protocol';
import { AgentAvatarComponent } from './agent-avatar';
import { AttractCanvasComponent } from './attract-canvas';
import { GameScreenComponent } from './game-screen';
import { EndScreenComponent } from './scores/end-screen';
import { ScoresService } from './scores/scores.service';

type Screen = 'home' | 'agents' | 'powers' | 'game' | 'result' | 'leaderboard';

const ideDescriptions: Record<IdeName, string> = {
  PyCharm: 'Restores 12 tokens, up to 100.',
  CLion: 'The shield absorbs the next obstacle hit.',
  'IntelliJ IDEA': '+15% speed for 2 seconds.',
  WebStorm: 'Attracts nearby pickups for 4 seconds.',
};

const itemDescriptions: Record<keyof typeof itemStyles, string> = {
  cache: 'Restores 12 tokens, up to 100.',
  shield: 'Absorbs the next obstacle hit.',
  stash: 'Saves your current combo for the next mistake.',
  context: '+25% hook range until the next node.',
  breakpoint: 'Slows the game for 2.5 seconds.',
  build: 'Clears the next obstacle ahead.',
};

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
  protected readonly selectedAgentName = computed(() => agents[this.selectedAgent()].name);
  protected readonly result = signal<RoundResult | null>(null);
  protected readonly leaderboardFromResult = signal(false);
  protected readonly agentOptions: AgentOption[] = (Object.keys(agents) as AgentId[]).map((id) => ({
    id,
    name: agents[id].name,
    color: agents[id].color,
  }));
  protected readonly ideCards = (Object.keys(idePowers) as IdeName[]).map(name => ({
    name, label: idePowers[name].label, color: idePowers[name].color,
    icon: ideIconData[name], description: ideDescriptions[name],
  }));
  protected readonly itemCards = (Object.keys(itemStyles) as (keyof typeof itemStyles)[]).map(kind => ({
    kind, name: itemStyles[kind].name, symbol: itemStyles[kind].symbol,
    color: itemStyles[kind].color, description: itemDescriptions[kind],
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

  protected prepareGame(agent: AgentId): void {
    this.selectedAgent.set(agent);
    this.screen.set('powers');
  }

  protected backToAgents(): void {
    this.screen.set('agents');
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
    this.leaderboardFromResult.set(this.screen() === 'result');
    this.screen.set('leaderboard');
    void this.scores.loadLeaderboard(DEFAULT_BOARD_ID);
  }

  protected backFromLeaderboard(): void {
    this.screen.set(this.leaderboardFromResult() && this.result() ? 'result' : 'home');
  }

  protected refreshLeaderboard(): void {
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
