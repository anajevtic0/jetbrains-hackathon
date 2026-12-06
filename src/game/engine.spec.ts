import { describe, expect, it } from 'vitest';
import { agents, createGame, getGroundY, getSnapshot, PLAYER_WIDTH, RELEASE_ANGLE, setHold, soloTrack, step, type AgentId, type Game } from './engine';

const tick = 1 / 120;

function advanceTo(game: Game, x: number) {
  while (game.position.x < x && !game.result) step(game, tick);
}

function jump(game: Game) {
  setHold(game, true);
  setHold(game, false);
}

function catchOnApproach(game: Game, nodeX: number) {
  advanceTo(game, nodeX - 210);
  while (!getSnapshot(game).catchReady && game.position.x < nodeX && !game.result) {
    if (game.grounded) jump(game);
    step(game, tick);
  }
  expect(getSnapshot(game).catchReady).toBe(true);
  setHold(game, true);
}

describe('Air Slingshot runner', () => {
  it('trči po zemlji, naplaćuje sudar jednom i ne povezuje se sa čvorom', () => {
    const game = createGame(soloTrack);
    advanceTo(game, 1200);
    expect(getSnapshot(game).phase).toBe('running');
    expect(game.tokens).toBeCloseTo(100 - 6 * game.elapsedSeconds - 8);
    expect(game.score).toBe(0);
    expect(game.linkedNode).toBeNull();
  });

  it('kratkim pritiskom preskače prepreku bez aktiviranja Air veze', () => {
    const game = createGame(soloTrack);
    advanceTo(game, 1000);
    setHold(game, true);
    setHold(game, false);
    advanceTo(game, 1200);
    expect(game.score).toBe(50);
    expect(game.tokens).toBeCloseTo(100 - 6 * game.elapsedSeconds);
    expect(game.linkedNode).toBeNull();
  });

  it('novi pritisak u skoku redom aktivira tri IDE moći i smanjuje potrošnju', () => {
    const game = createGame(soloTrack);
    const [pyCharm, clion, intelliJ] = soloTrack.nodes;

    for (const node of [pyCharm, clion, intelliJ]) {
      catchOnApproach(game, node.x);
      expect(game.linkedNode).toBe(node);

      if (node === pyCharm) expect(game.tokens).toBe(100);
      if (node === clion) expect(game.shield).toBe(true);
      if (node === intelliJ) expect(game.turboSeconds).toBe(2);

      const spent = game.spentTokens;
      step(game, 0.1);
      expect(game.spentTokens - spent).toBeCloseTo(0.09);
      while (game.linkedNode && game.swingAngle < RELEASE_ANGLE) step(game, tick);
      setHold(game, false);
      expect(game.linkedNode).toBeNull();
      if (node === intelliJ) {
        const x = game.position.x;
        const launchSpeed = game.launchSpeed!;
        step(game, tick);
        expect(game.position.x - x).toBeCloseTo(launchSpeed * 1.15 * tick);
      }
    }
    expect(game.bestCombo).toBe(3);
  });

  it.each<AgentId>(['gpt', 'claude', 'gemini', 'junie'])('prvi skok daje agentu %s vreme za nov pritisak', agent => {
    const game = createGame(soloTrack, agent);
    setHold(game, true);
    let readySeconds = 0;
    while (game.position.x <= soloTrack.nodes[0].x) {
      if (getSnapshot(game).catchReady) readySeconds += tick;
      step(game, tick);
      expect(game.linkedNode).toBeNull();
    }
    expect(readySeconds).toBeGreaterThanOrEqual(0.25);
    expect(readySeconds).toBeLessThanOrEqual(0.35 + tick);
    expect(game.effect).not.toBe('damage');
  });

  it('registruje i otpušta kratak drugi pritisak između dva koraka', () => {
    const game = createGame(soloTrack);
    catchOnApproach(game, soloTrack.nodes[0].x);
    expect(game.linkedNode).toBe(soloTrack.nodes[0]);
    expect(getSnapshot(game).catchReady).toBe(false);
    setHold(game, false);
    expect(game.linkedNode).toBeNull();
    expect(game.combo).toBe(1);
    expect(game.lastUnlinkAt).toBe(game.elapsedSeconds);
  });

  it.each([
    { lead: 0.15, cancel: false, catches: false },
    { lead: 0.075, cancel: false, catches: true },
    { lead: 0.075, cancel: true, catches: false },
  ])('rani pritisak ($lead s, otkazan $cancel) hvata čvor: $catches', ({ lead, cancel, catches }) => {
    const game = createGame(soloTrack);
    const probe = createGame(soloTrack);
    catchOnApproach(probe, soloTrack.nodes[0].x);
    jump(game);
    while (game.elapsedSeconds < probe.elapsedSeconds - lead) step(game, tick);
    expect(getSnapshot(game).catchReady).toBe(false);
    setHold(game, true);
    if (cancel) setHold(game, false, false);
    advanceTo(game, soloTrack.nodes[0].x - 60);
    expect(Boolean(game.linkedNode)).toBe(catches);
    expect(game.combo).toBe(catches ? 1 : 0);
  });

  it.each<AgentId>(['gpt', 'claude', 'gemini', 'junie'])('agent %s gradi lanac uzastopnim puštanjem i hvatanjem u letu', agent => {
    const nodes = soloTrack.nodes.slice(0, 3).map((node, i) => ({ ...node, x: 905 + i * 545, y: 170 }));
    const game = createGame({ ...soloTrack, nodes, platforms: [], obstacles: [], pickups: [], terrain: [] }, agent);
    jump(game);
    for (const node of nodes) {
      while (!getSnapshot(game).catchReady && game.position.x < node.x && !game.result) step(game, tick);
      setHold(game, true);
      expect(game.linkedNode).toBe(node);
      while (game.linkedNode && game.swingAngle < RELEASE_ANGLE) step(game, tick);
      setHold(game, false);
      expect(game.chainReady).toBe(true);
    }
    expect(game.swingChain).toBe(2);
    expect(game.score).toBe(900);
  });

  it('svi šiljci ostavljaju slobodan zamah i sa proširenim dometom', () => {
    const spikes = soloTrack.obstacles.filter(o => !o.kind || o.kind === 'spikes');
    expect(spikes.length).toBeGreaterThan(0);
    expect(soloTrack.obstacles.map(o => o.x)).toEqual(soloTrack.obstacles.map(o => o.x).sort((a, b) => a - b));
    for (const node of soloTrack.nodes) {
      // Reserve the whole horizontal reach including Context Pack and the body at either end.
      const clearance = 147 * 1.25 + PLAYER_WIDTH / 2;
      expect(spikes.some(o => o.x < node.x + clearance && o.x + o.width > node.x - clearance)).toBe(false);
    }
  });

  it('CLion štit upija jedan sudar i drugi sudar troši tokene', () => {
    const clion = soloTrack.nodes[1];
    const game = createGame({ ...soloTrack, obstacles: [
      { x: 2580, width: 50, height: 35 }, { x: 2980, width: 50, height: 35 },
    ] });
    catchOnApproach(game, clion.x);
    advanceTo(game, clion.x);
    setHold(game, false);
    expect(game.shield).toBe(true);
    const tokens = game.tokens;
    const spent = game.spentTokens;
    advanceTo(game, 3450);
    expect(game.shield).toBe(false);
    expect(game.tokens).toBeCloseTo(tokens - (game.spentTokens - spent) - 8);
  });

  it.each<AgentId>(['gpt', 'claude', 'gemini', 'junie'])('agent %s završava rundu pražnjenjem tokena oko 28 sekundi', (agent) => {
    const game = createGame(soloTrack, agent);
    while (!game.result) {
      const next = soloTrack.nodes[game.nextNodeIndex];
      if (game.linkedNode && game.swingAngle >= RELEASE_ANGLE) {
        expect(getSnapshot(game).perfectRelease).toBe(true);
        setHold(game, false);
      } else if (getSnapshot(game).catchReady) {
        setHold(game, true);
      } else if (game.grounded && next && next.x >= game.position.x && next.x - game.position.x <= 210) {
        jump(game);
      }
      step(game, tick);
    }
    expect(game.result?.reason).toBe('tokens');
    expect(game.result!.durationMs).toBeGreaterThanOrEqual(25000);
    expect(game.result!.durationMs).toBeLessThanOrEqual(31000);
    expect(game.result!.savingsPct).toBeGreaterThanOrEqual(30);
    expect(game.result!.savingsPct).toBeLessThanOrEqual(70);
    const baseSavingsPct = Math.round(100 * (1 - game.spentTokens / (6 * agents[agent].cost * game.elapsedSeconds)));
    expect(game.result!.savingsPct).toBe(Math.min(100, baseSavingsPct * 3));
    expect(game.score).toBeGreaterThan(2000);
    expect(game.bestCombo).toBeGreaterThanOrEqual(3);
    const result = game.result;
    step(game, 0.1);
    expect(game.result).toBe(result);
    expect(createGame(soloTrack)).toMatchObject({ elapsedSeconds: 0, tokens: 100, score: 0, shield: false, result: null });
  });

  it('zamah prati luk, a ranije puštanje daje slabiji izlet', () => {
    const game = createGame(soloTrack);
    catchOnApproach(game, soloTrack.nodes[0].x);
    const node = game.linkedNode!;
    const early = { ...game };
    setHold(early, false);
    expect(early.chainReady).toBe(false);
    while (game.swingAngle < RELEASE_ANGLE && game.linkedNode) step(game, tick);
    expect(Math.hypot(game.position.x - node.x, game.position.y - 21 - node.y)).toBeCloseTo(game.swingRadius);
    setHold(game, false);
    expect(game.launchSpeed!).toBeGreaterThan(early.launchSpeed! * 1.5);
    expect(game.verticalSpeed).toBeLessThan(early.verticalSpeed);
    expect(game.chainReady).toBe(true);
  });

  it('Air veza dovodi na gornju platformu, sa koje je moguć novi skok', () => {
    const game = createGame(soloTrack);
    const node = soloTrack.nodes[2];
    const platform = soloTrack.platforms!.find(deck => deck.x > node.x)!;
    catchOnApproach(game, node.x);
    while (game.linkedNode && game.swingAngle < 1.05) step(game, tick);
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

  it.each<AgentId>(['gpt', 'claude', 'gemini', 'junie'])('agent %s može da preskoči prvi razmak ili nastavi donjom stazom', agent => {
    const [first, second] = soloTrack.platforms!;
    for (const jump of [false, true]) {
      const game = createGame(soloTrack, agent);
      advanceTo(game, first.x - 165);
      setHold(game, true);
      setHold(game, false);
      advanceTo(game, first.x + first.width - 49);
      while (!game.grounded && game.position.x < first.x + first.width && !game.result) step(game, tick);
      expect(game.grounded).toBe(true);
      expect(game.position.y).toBe(first.y);
      if (jump) {
        setHold(game, true);
        setHold(game, false);
      }
      advanceTo(game, first.x + first.width + 16);
      expect(game.grounded).toBe(false);
      while (!game.grounded && !game.result) step(game, tick);
      if (jump) {
        expect(game.position.x).toBeGreaterThanOrEqual(second.x);
        expect(game.position.x).toBeLessThanOrEqual(second.x + second.width);
        expect(game.position.y).toBe(second.y);
      } else {
        expect(game.position.x).toBeLessThan(second.x);
        expect(game.position.y).toBe(getGroundY(soloTrack, game.position.x));
        advanceTo(game, second.x + 20);
        expect(game.grounded).toBe(true);
        expect(game.position.y).toBeGreaterThan(second.y);
      }
      expect(game.result).toBeNull();
    }
  });

  it('šteta umanjuje poene i ima poseban vizuelni signal', () => {
    const game = createGame(soloTrack);
    advanceTo(game, 1000);
    setHold(game, true);
    setHold(game, false);
    advanceTo(game, 1200);
    expect(game.score).toBe(50);
    advanceTo(game, soloTrack.obstacles[1].x + 10);
    expect(game.score).toBe(0);
    expect(getSnapshot(game)).toMatchObject({ effect: 'damage', feedback: 'Hit · −8 tokens · −50 points' });
  });

  it('završava ranije kad se potroše svi tokeni', () => {
    const game = createGame(soloTrack);
    advanceTo(game, Number.POSITIVE_INFINITY);
    expect(game.result).toMatchObject({ reason: 'tokens', savingsPct: 0 });
    expect(game.elapsedSeconds).toBeLessThan(30);
    expect(game.tokens).toBe(0);
  });

  it('ne prekida rundu na 30 sekundi dok rezervoar nije prazan', () => {
    const game = createGame({ ...soloTrack, nodes: [], obstacles: [], pickups: [], platforms: [] });
    game.tokens = 1000;
    while (game.elapsedSeconds <= 30 && !game.result) step(game, tick);
    expect(game.elapsedSeconds).toBeGreaterThan(30);
    expect(game.result).toBeNull();
  });

  it('prati uzbrdicu i nizbrdicu dok trči po tlu', () => {
    const game = createGame({ ...soloTrack, startX: 0 });
    advanceTo(game, 340);
    expect(game.grounded).toBe(true);
    expect(game.position.y).toBeLessThan(soloTrack.groundY - 35);
    advanceTo(game, 700);
    expect(game.position.y).toBe(soloTrack.groundY);
  });

  it('veza sa WebStormom privlači predmet van običnog dometa i troši ga jednom', () => {
    const webStorm = { id: 'web', name: 'WebStorm', x: 200, y: 190 } as const;
    const cache = { kind: 'cache', x: 355, y: 270 } as const;
    const track = { ...soloTrack, startX: 0, nodes: [webStorm], pickups: [cache], obstacles: [], terrain: [], platforms: [] };
    const game = createGame(track);
    game.tokens = 70;
    catchOnApproach(game, webStorm.x);
    advanceTo(game, 120);
    expect(game.linkedNode).toBe(webStorm);
    expect(game.magnetSeconds).toBeGreaterThan(3.5);
    advanceTo(game, 285);
    expect(game.pickups).toHaveLength(0);
    expect(game.tokens).toBeCloseTo(82 - game.spentTokens);
    advanceTo(game, 500);
    expect(game.tokens).toBeCloseTo(82 - game.spentTokens);
    expect(track.pickups).toEqual([cache]);
  });

  it('Breakpoint usporava i kretanje i sat runde', () => {
    const track = { ...soloTrack, startX: 0, nodes: [], obstacles: [], terrain: [], pickups: [
      { kind: 'breakpoint' as const, x: 5, y: soloTrack.groundY - 21 },
    ] };
    const game = createGame(track);
    step(game, tick);
    expect(game.breakpointSeconds).toBe(2.5);
    const x = game.position.x;
    step(game, 0.1);
    expect(game.elapsedSeconds - tick).toBeCloseTo(0.055);
    expect(game.position.x - x).toBeCloseTo(soloTrack.speed * 0.055);
  });
});
