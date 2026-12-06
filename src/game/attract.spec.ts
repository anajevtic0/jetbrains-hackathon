import { describe, expect, it } from 'vitest';
import { createGame, soloTrack } from './engine';
import { stepAttractGame } from './attract';

describe('Air Slingshot attract mode', () => {
  it('autoplays the runner and catches an IDE node without user input', () => {
    const game = createGame(soloTrack);

    for (let frame = 0; frame < 5 * 120; frame++) stepAttractGame(game);

    expect(game.elapsedSeconds).toBeCloseTo(5);
    expect(game.bestCombo).toBeGreaterThan(0);
    expect(game.nextNodeIndex).toBeGreaterThan(0);
  });
});