import { describe, expect, it } from 'vitest';
import { createGame, getSnapshot, setHold, soloTrack, step, type AgentId, type Game } from './engine';

const tick = 1 / 120;

function advanceTo(game: Game, x: number) {
  while (game.position.x < x && !game.result) step(game, tick);
}

describe('Air Slingshot runner', () => {
  it('trči po zemlji, naplaćuje sudar jednom i ne povezuje se sa čvorom', () => {
    const game = createGame(soloTrack);
    advanceTo(game, 1010);
    expect(getSnapshot(game).phase).toBe('running');
    expect(game.tokens).toBeCloseTo(100 - 3 * game.elapsedSeconds - 8);
    expect(game.score).toBe(0);
    expect(game.linkedNode).toBeNull();
  });

  it('kratkim pritiskom preskače prepreku bez aktiviranja Air veze', () => {
    const game = createGame(soloTrack);
    advanceTo(game, 620);
    setHold(game, true);
    setHold(game, false);
    advanceTo(game, 1010);
    expect(game.score).toBe(50);
    expect(game.tokens).toBeCloseTo(100 - 3 * game.elapsedSeconds);
    expect(game.linkedNode).toBeNull();
  });

  it('držanje u skoku redom aktivira tri IDE moći i smanjuje potrošnju', () => {
    const game = createGame(soloTrack);
    const [pyCharm, clion, intelliJ] = soloTrack.nodes;

    for (const node of [pyCharm, clion, intelliJ]) {
      advanceTo(game, node.x - 285);
      setHold(game, true);
      while (!game.linkedNode && game.position.x < node.x + 140 && !game.result) step(game, tick);
      expect(game.linkedNode).toBe(node);

      if (node === pyCharm) expect(game.tokens).toBe(100);
      if (node === clion) expect(game.shield).toBe(true);
      if (node === intelliJ) expect(game.turboSeconds).toBe(2);

      const spent = game.spentTokens;
      const x = game.position.x;
      step(game, 0.1);
      expect(game.spentTokens - spent).toBeCloseTo(0.045);
      if (node === intelliJ) expect(game.position.x - x).toBeCloseTo(soloTrack.speed * 0.13);
      setHold(game, false);
      expect(game.linkedNode).toBeNull();
    }
    expect(game.bestCombo).toBe(3);
  });

  it('CLion štit upija jedan sudar i drugi sudar troši tokene', () => {
    const game = createGame(soloTrack);
    const clion = soloTrack.nodes[1];
    advanceTo(game, clion.x - 285);
    setHold(game, true);
    advanceTo(game, clion.x);
    setHold(game, false);
    expect(game.shield).toBe(true);
    const tokens = game.tokens;
    const spent = game.spentTokens;
    advanceTo(game, 3450);
    expect(game.shield).toBe(false);
    expect(game.tokens).toBeCloseTo(tokens - (game.spentTokens - spent) - 8);
  });

  it.each<AgentId>(['gpt', 'claude', 'gemini'])('agent %s može da završi 30 sekundi', (agent) => {
    const game = createGame(soloTrack, agent);
    for (const node of soloTrack.nodes) {
      advanceTo(game, node.x - 285);
      if (game.result) break;
      setHold(game, true);
      advanceTo(game, node.x + 325);
      setHold(game, false);
    }
    expect(game.result).toMatchObject({ durationMs: 30000, reason: 'time' });
    expect(game.result!.savingsPct).toBeGreaterThan(15);
    expect(game.score).toBeGreaterThan(2000);
    const result = game.result;
    step(game, 0.1);
    expect(game.result).toBe(result);
    expect(createGame(soloTrack)).toMatchObject({ elapsedSeconds: 0, tokens: 100, score: 0, shield: false, result: null });
  });

  it('Air veza dovodi na gornju platformu, sa koje je moguć novi skok', () => {
    const game = createGame(soloTrack);
    const node = soloTrack.nodes[2];
    const platform = soloTrack.platforms![0];
    advanceTo(game, node.x - 285);
    setHold(game, true);
    advanceTo(game, platform.x);
    expect(game.linkedNode).toBe(node);
    setHold(game, false);
    for (let i = 0; i < 240 && game.position.x <= platform.x + platform.width; i++) {
      step(game, tick);
      if (game.grounded && game.position.y === platform.y) break;
    }
    expect(game.position.y).toBe(platform.y);
    expect(game.grounded).toBe(true);
    setHold(game, false);
    setHold(game, true);
    step(game, tick);
    expect(game.position.y).toBeLessThan(platform.y);
  });

  it('šteta umanjuje poene i ima poseban vizuelni signal', () => {
    const game = createGame(soloTrack);
    advanceTo(game, 620);
    setHold(game, true);
    setHold(game, false);
    advanceTo(game, 1100);
    expect(game.score).toBe(50);
    advanceTo(game, 1780);
    expect(game.score).toBe(0);
    expect(getSnapshot(game)).toMatchObject({ effect: 'damage', feedback: 'Sudar · −8 tokena · −50 poena' });
  });

  it('završava ranije kad se potroše svi tokeni', () => {
    const game = createGame(soloTrack);
    advanceTo(game, Number.POSITIVE_INFINITY);
    expect(game.result).toMatchObject({ reason: 'tokens', savingsPct: 0 });
    expect(game.elapsedSeconds).toBeLessThan(30);
    expect(game.tokens).toBe(0);
  });
});
