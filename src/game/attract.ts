import { getSnapshot, RELEASE_ANGLE, setHold, step, type Game } from './engine';

export const ATTRACT_STEP_SECONDS = 1 / 120;

export function stepAttractGame(game: Game, dtSeconds = ATTRACT_STEP_SECONDS): void {
  if (!game.result) {
    const snapshot = getSnapshot(game);

    if (game.linkedNode) {
      if (game.swingAngle >= RELEASE_ANGLE) setHold(game, false);
    } else if (game.held) {
      setHold(game, false);
    } else if (snapshot.catchReady) {
      setHold(game, true);
    } else if (game.grounded && snapshot.nextNode && snapshot.nextNode.x - game.position.x <= 300) {
      setHold(game, true);
      setHold(game, false);
    }
  }

  step(game, dtSeconds);
}