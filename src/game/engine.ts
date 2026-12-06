export interface Vec2 {
  x: number;
  y: number;
}

export const idePowers = {
  'IntelliJ IDEA': { label: 'Smart Boost', color: '#ff73aa', initials: 'IJ', symbol: '»' },
  PyCharm: { label: 'Token Recharge', color: '#86f3aa', initials: 'PY', symbol: '+' },
  CLion: { label: 'Memory Guard', color: '#60e4db', initials: 'CL', symbol: '⬡' },
  WebStorm: { label: 'Web Magnet', color: '#72b8ff', initials: 'WS', symbol: '∩' },
} as const;

export type IdeName = keyof typeof idePowers;

export const agents = {
  gpt: { name: 'Codex', color: '#73f5c7', speed: 1, jump: 1, cost: 1 },
  claude: { name: 'Claude', color: '#ffab83', speed: 0.93, jump: 1.12, cost: 0.95 },
  gemini: { name: 'Gemini', color: '#93b4ff', speed: 1.12, jump: 1.03, cost: 1.12 },
} as const;

export type AgentId = keyof typeof agents;
export type Effect = 'damage' | 'refill' | 'shield' | 'shield-hit' | 'turbo' | 'magnet' | 'item' | 'clear';

export const itemStyles = {
  cache: { name: 'Token Cache', color: '#ffe293', symbol: '+12' },
  shield: { name: 'Air Shield', color: '#60e4db', symbol: '⬡' },
  stash: { name: 'Git Stash', color: '#ffb379', symbol: '↶' },
  context: { name: 'Context Pack', color: '#cfabff', symbol: '◎' },
  breakpoint: { name: 'Breakpoint', color: '#e7b7ff', symbol: 'Ⅱ' },
  build: { name: 'Clean Build', color: '#f9e6cf', symbol: '✦' },
} as const;

type ItemKind = keyof typeof itemStyles;
export interface Pickup extends Vec2 {
  kind: ItemKind;
}

export interface Platform {
  x: number;
  width: number;
  y: number;
}

export interface GameNode extends Vec2 {
  id: string;
  name: IdeName;
}

export interface Obstacle {
  x: number;
  width: number;
  height: number;
  kind?: 'spikes' | 'bug' | 'barrier';
}

export interface GameTrack {
  id: string;
  startX?: number;
  groundY: number;
  durationSeconds: number;
  speed: number;
  nodes: readonly GameNode[];
  obstacles: readonly Obstacle[];
  platforms?: readonly Platform[];
  terrain?: readonly Vec2[];
  pickups?: readonly Pickup[];
}

const groundY = 352;
export const PLAYER_HEIGHT = 42;
const terrainHeights = [
  { x: 0, y: groundY }, { x: 340, y: 310 }, { x: 697, y: groundY },
  { x: 1160, y: groundY }, { x: 1420, y: 376 }, { x: 1700, y: groundY },
  { x: 2120, y: groundY }, { x: 2430, y: 320 }, { x: 2730, y: groundY },
  { x: 3380, y: groundY }, { x: 3780, y: 280 }, { x: 4200, y: 280 },
  { x: 4770, y: 385 }, { x: 5300, y: 365 }, { x: 5720, y: 297 },
  { x: 6170, y: 297 }, { x: 6370, y: 255 }, { x: 6770, y: 255 },
  { x: 7190, y: 380 }, { x: 7750, y: 365 }, { x: 8310, y: 277 },
  { x: 8700, y: 277 }, { x: 9330, y: 363 }, { x: 9770, y: 398 },
  { x: 10250, y: 318 }, { x: 10700, y: 260 }, { x: 11100, y: 260 },
  { x: 11730, y: 371 }, { x: 12000, y: 377 }, { x: 12490, y: 295 },
  { x: 12920, y: 270 }, { x: 13480, y: 375 }, { x: 13970, y: 390 },
  { x: 14600, y: 284 }, { x: 15020, y: 284 }, { x: 15580, y: 376 },
  { x: 16010, y: 382 }, { x: 16580, y: 280 }, { x: 17000, y: 266 },
  { x: 17700, y: 380 }, { x: 18200, y: 350 },
];

// Keep the original district elevations, with broad flat decks and short transitions.
const terrain: Vec2[] = [terrainHeights[0]];
for (let i = 1; i < terrainHeights.length; i++) {
  const from = terrainHeights[i - 1];
  const to = terrainHeights[i];
  const rise = to.y - from.y;
  const steps = Math.ceil(Math.abs(rise) / 26);
  for (let j = 0; j < steps; j++) {
    const middle = Math.round(from.x + (to.x - from.x) * (j + 0.5) / steps);
    terrain.push(
      { x: middle - 8, y: Math.round(from.y + rise * j / steps) },
      { x: middle + 8, y: Math.round(from.y + rise * (j + 1) / steps) },
    );
  }
  terrain.push(to);
}

export function getGroundY(track: Pick<GameTrack, 'groundY' | 'terrain'>, x: number): number {
  const points = track.terrain;
  if (!points?.length) return track.groundY;
  const right = points.findIndex(point => point.x >= x);
  if (right < 0) return points[points.length - 1].y;
  if (right === 0) return points[0].y;
  const from = points[right - 1];
  const to = points[right];
  return from.y + (to.y - from.y) * (x - from.x) / (to.x - from.x);
}

const stageStarts = [760, 1770, 2780, 3880, 4930, 5970, 6950, 8100, 9100, 10070, 11220,
  12260, 13230, 14380, 15460, 16420, 17480, 18530];
const stageIdes: readonly IdeName[] = ['PyCharm', 'CLion', 'IntelliJ IDEA', 'WebStorm',
  'PyCharm', 'IntelliJ IDEA', 'CLion', 'WebStorm'];
const stages = stageStarts.map((x, index) => ({
  x,
  height: [38, 52, 44, 60][index % 4],
  width: [52, 66, 58][index % 3],
  ide: stageIdes[index % stageIdes.length],
}));
const stageGround = (x: number) => getGroundY({ groundY, terrain }, x);

export const soloTrack: GameTrack = {
  id: 'air-runner-v4',
  startX: 700,
  groundY,
  terrain,
  durationSeconds: 30,
  speed: 375,
  nodes: stages.map((stage, index) => ({
    id: `ide-${index + 1}`,
    name: stage.ide,
    x: stage.x + 145,
    y: stageGround(stage.x + 145) - (index % 2 === 0 ? 170 : 188),
  })),
  obstacles: stages.flatMap((stage, index) => {
    const primary = { x: stage.x + 360, width: stage.width, height: stage.height };
    if (index < 2) return [primary];
    const obstacle: Obstacle = {
      x: stage.x + [490, 575, 450][index % 3],
      width: [66, 46, 92][index % 3],
      height: [38, 70, 32][index % 3],
      kind: (['bug', 'barrier', 'spikes'] as const)[index % 3],
    };
    return [primary, obstacle];
  }),
  platforms: [
    { x: 1040, width: 224, y: 246 },
    { x: 1500, width: 252, y: 224 },
    ...stages.slice(2).flatMap((stage, index) => {
      const first = stage.x + 255;
      const landing = stage.x + [628, 646, 664][index % 3];
      // The upper pickup sits one body-center above the second deck.
      const clearance = index % 2 === 0 ? 108 : 142;
      return [
        { x: first, width: [230, 186, 212][index % 3], y: stageGround(first) - [106, 119, 94][index % 3] },
        { x: landing, width: [168, 216, 184][index % 3], y: stageGround(stage.x + 740) - clearance + PLAYER_HEIGHT / 2 },
      ];
    }),
  ],
  pickups: [
    { x: 1370, y: stageGround(1370) - 57, kind: 'cache' },
    ...stages.slice(3).flatMap(({ x }, index): Pickup[] => {
      const lowerX = x + 540;
      const upperX = x + 740;
      const upperKinds: readonly ItemKind[] = ['stash', 'context', 'breakpoint', 'shield', 'context', 'build'];
      return [
        { x: lowerX, y: stageGround(lowerX) - 26, kind: index % 4 === 2 ? 'shield' : 'cache' },
        { x: upperX, y: stageGround(upperX) - (index % 2 ? 108 : 142), kind: upperKinds[index % upperKinds.length] },
      ];
    }),
  ],
};

export const PLAYER_WIDTH = 26;
const LINK_RANGE = 138;
const SWING_RATE = 3.2;
export const RELEASE_ANGLE = 0.57;
const MAX_SWING_ANGLE = 1.16;
const JUMP_SPEED = 545;
const GRAVITY = 1300;
const SMART_BOOST_PERCENT = 15;
const PRESS_GRACE_SECONDS = 0.09;
const RUN_COST = 3;
const AIR_COST = 0.45;
const EPSILON = 1e-9;

export interface RoundResult {
  trackId: string;
  score: number;
  bestCombo: number;
  durationMs: number;
  savingsPct: number;
  reason: 'time' | 'tokens';
}

export interface Game {
  track: GameTrack;
  agent: AgentId;
  grounded: boolean;
  effect: Effect | null;
  position: Vec2;
  verticalSpeed: number;
  elapsedSeconds: number;
  held: boolean;
  catchPressUntil: number;
  lastUnlinkAt: number;
  linkedNode: GameNode | null;
  swingAngle: number;
  swingRadius: number;
  launchSpeed: number | null;
  chainReady: boolean;
  swingChain: number;
  perfectUntil: number;
  nextNodeIndex: number;
  nextObstacleIndex: number;
  obstacleHit: boolean;
  tokens: number;
  spentTokens: number;
  score: number;
  combo: number;
  bestCombo: number;
  shield: boolean;
  turboSeconds: number;
  magnetSeconds: number;
  breakpointSeconds: number;
  stashedCombo: number | null;
  contextPack: boolean;
  pickups: Pickup[];
  removedObstacles: Map<number, number>;
  tokenGain: number;
  feedback: string;
  feedbackUntil: number;
  result: RoundResult | null;
}

export function createGame(track: GameTrack, agent: AgentId = 'gpt'): Game {
  return {
    track,
    agent,
    grounded: true,
    effect: null,
    position: { x: track.startX ?? 0, y: getGroundY(track, track.startX ?? 0) },
    verticalSpeed: 0,
    elapsedSeconds: 0,
    held: false,
    catchPressUntil: -Infinity,
    lastUnlinkAt: -Infinity,
    linkedNode: null,
    swingAngle: 0,
    swingRadius: 0,
    launchSpeed: null,
    chainReady: false,
    swingChain: 0,
    perfectUntil: 0,
    nextNodeIndex: 0,
    nextObstacleIndex: 0,
    obstacleHit: false,
    tokens: 100,
    spentTokens: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    shield: false,
    turboSeconds: 0,
    magnetSeconds: 0,
    breakpointSeconds: 0,
    stashedCombo: null,
    contextPack: false,
    pickups: (track.pickups ?? []).map(item => ({ ...item })),
    removedObstacles: new Map(),
    tokenGain: 0,
    feedback: '',
    feedbackUntil: 0,
    result: null,
  };
}

export function getReleaseWindow(game: Game): number {
  return game.nextNodeIndex === 1 ? 0.29 : 0.21;
}

export function canPerfectRelease(game: Game): boolean {
  return game.linkedNode !== null && Math.abs(game.swingAngle - RELEASE_ANGLE) <= getReleaseWindow(game);
}

function releaseSwing(game: Game, timed: boolean): void {
  if (!game.linkedNode) return;
  const perfect = timed && canPerfectRelease(game);
  const accuracy = perfect ? 1 - Math.abs(game.swingAngle - RELEASE_ANGLE) / getReleaseWindow(game) : 0;
  const speed = game.track.speed * agents[game.agent].speed;
  const angle = game.swingAngle;
  game.launchSpeed = speed * Math.max(0.8, Math.cos(angle) * 1.18);
  game.verticalSpeed = -Math.sin(angle) * 410;
  game.chainReady = perfect;
  if (perfect) {
    game.launchSpeed = speed * (1.52 + 0.16 * accuracy);
    game.verticalSpeed = -(695 + 45 * accuracy);
    game.perfectUntil = game.elapsedSeconds + 0.85;
  } else {
    game.swingChain = 0;
  }
  game.lastUnlinkAt = game.elapsedSeconds;
  game.linkedNode = null;
}

export function setHold(game: Game, held: boolean, timedRelease = true): void {
  if (game.result || game.held === held) return;
  game.held = held;
  if (!held) {
    game.catchPressUntil = -Infinity;
    releaseSwing(game, timedRelease);
  } else if (game.grounded) {
    game.verticalSpeed = -JUMP_SPEED * agents[game.agent].jump;
    game.grounded = false;
  } else {
    game.catchPressUntil = game.elapsedSeconds + PRESS_GRACE_SECONDS;
    advanceNodes(game);
  }
}

function showFeedback(game: Game, message: string, effect: Effect): void {
  game.effect = effect;
  game.feedback = message;
  game.feedbackUntil = game.elapsedSeconds + 1.45;
}

function recharge(game: Game, source: string): void {
  const before = game.tokens;
  game.tokens = Math.min(100, before + 12);
  game.tokenGain = game.tokens - before;
  showFeedback(game, `${source} · +${game.tokenGain.toLocaleString('sr-Latn', { maximumFractionDigits: 1 })} tokena`, 'refill');
}

function loseCombo(game: Game): void {
  game.chainReady = false;
  game.swingChain = 0;
  if (!game.combo) return;
  game.combo = game.stashedCombo ?? 0;
  game.stashedCombo = null;
}

function catchRange(game: Game): number {
  return (game.nextNodeIndex === 0 ? 147 : LINK_RANGE) * (game.contextPack ? 1.25 : 1);
}

function canCatch(game: Game): boolean {
  const node = game.track.nodes[game.nextNodeIndex];
  if (!node || game.result || game.grounded || game.linkedNode) return false;
  const dx = node.x - game.position.x;
  const dy = node.y - (game.position.y - PLAYER_HEIGHT / 2);
  const approachTime = game.nextNodeIndex === 0 ? 0.35 : 0.32;
  const reachAhead = game.track.speed * agents[game.agent].speed * approachTime;
  return dx >= 0 && dx <= reachAhead * (game.contextPack ? 1.25 : 1) && Math.hypot(dx, dy) <= catchRange(game);
}

function advanceNodes(game: Game): void {
  const node = game.track.nodes[game.nextNodeIndex];
  if (!node) return;
  if (game.position.x > node.x + catchRange(game)) {
    game.nextNodeIndex++;
    game.catchPressUntil = -Infinity;
    loseCombo(game);
    return;
  }
  if (game.elapsedSeconds > game.catchPressUntil || !canCatch(game)) return;
  game.catchPressUntil = -Infinity;
  game.linkedNode = node;
  const dx = game.position.x - node.x;
  const dy = game.position.y - PLAYER_HEIGHT / 2 - node.y;
  game.swingAngle = Math.max(-Math.PI * 0.63, Math.min(0, Math.atan2(dx, dy)));
  game.swingRadius = Math.hypot(dx, dy);
  game.launchSpeed = null;
  game.nextNodeIndex++;
  game.contextPack = false;
  game.combo = Math.min(10, game.combo + 1);
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  game.score += 100 * game.combo;
  if (game.chainReady) {
    game.swingChain++;
    game.score += Math.min(5, game.swingChain) * 100;
  }
  game.chainReady = false;

  if (node.name === 'PyCharm') {
    recharge(game, 'Token Recharge');
  } else if (node.name === 'CLion') {
    game.shield = true;
    showFeedback(game, 'Memory Guard · štit spreman', 'shield');
  } else if (node.name === 'IntelliJ IDEA') {
    game.turboSeconds = 2;
    showFeedback(game, `Smart Boost · +${SMART_BOOST_PERCENT}% brzine`, 'turbo');
  } else {
    game.magnetSeconds = 4;
    showFeedback(game, 'Web Magnet · privlači predmete', 'magnet');
  }
}

export const MAGNET_RANGE = 205;

function advancePickups(game: Game, dt: number): void {
  const { x, y } = game.position;
  const centerY = y - PLAYER_HEIGHT / 2;
  for (let i = game.pickups.length - 1; i >= 0; i--) {
    const item = game.pickups[i];
    let distance = Math.hypot(item.x - x, item.y - centerY);
    if (game.magnetSeconds > 0 && distance > 0 && distance <= MAGNET_RANGE) {
      const fraction = Math.min(1, 850 * dt / distance);
      item.x += (x - item.x) * fraction;
      item.y += (centerY - item.y) * fraction;
      distance *= 1 - fraction;
    }
    if (distance > 25) continue;
    game.pickups.splice(i, 1);
    switch (item.kind) {
      case 'cache':
        recharge(game, 'Token Cache');
        break;
      case 'shield':
        game.shield = true;
        showFeedback(game, 'Air Shield · štit spreman', 'shield');
        break;
      case 'stash':
        game.stashedCombo = game.combo;
        showFeedback(game, `Git Stash · sačuvan ×${game.combo}`, 'item');
        break;
      case 'context':
        game.contextPack = true;
        showFeedback(game, 'Context Pack · +25% dometa', 'item');
        break;
      case 'breakpoint':
        game.breakpointSeconds = 2.5;
        showFeedback(game, 'Breakpoint · usporenje', 'item');
        break;
      case 'build': {
        const index = game.track.obstacles.findIndex((obstacle, index) =>
          obstacle.x > x + PLAYER_WIDTH / 2 && !game.removedObstacles.has(index));
        if (index >= 0) game.removedObstacles.set(index, game.elapsedSeconds);
        showFeedback(game, 'Clean Build · prepreka uklonjena', 'item');
        break;
      }
    }
  }
}

export function getObstacleBounds(track: GameTrack, obstacle: Obstacle, time: number) {
  const base = getGroundY(track, obstacle.x + obstacle.width / 2);
  const lift = obstacle.kind === 'bug' ? (1 + Math.sin(time * 4 + obstacle.x)) * 13 : 0;
  const bottom = base - lift;
  return { top: bottom - obstacle.height, bottom };
}

function advanceObstacles(game: Game): void {
  const obstacle = game.track.obstacles[game.nextObstacleIndex];
  if (!obstacle) return;

  const left = game.position.x - PLAYER_WIDTH / 2;
  const { top, bottom } = getObstacleBounds(game.track, obstacle, game.elapsedSeconds);
  if (game.removedObstacles.has(game.nextObstacleIndex)) {
    game.nextObstacleIndex++;
    game.obstacleHit = false;
    return;
  }
  if (left >= obstacle.x + obstacle.width) {
    if (!game.obstacleHit) {
      game.score += 50;
      if (game.feedbackUntil <= game.elapsedSeconds) showFeedback(game, '+50 poena', 'clear');
    }
    game.nextObstacleIndex++;
    game.obstacleHit = false;
  } else if (!game.obstacleHit && game.position.x + PLAYER_WIDTH / 2 > obstacle.x &&
             game.position.y > top && game.position.y - PLAYER_HEIGHT < bottom) {
    game.obstacleHit = true;
    if (game.shield) {
      game.shield = false;
      showFeedback(game, 'Štit je upio udarac', 'shield-hit');
    } else {
      const tokenLoss = Math.min(game.tokens, obstacle.kind === 'bug' ? 10 : 8);
      const penalty = obstacle.kind === 'barrier' ? 160 : obstacle.kind === 'bug' ? 120 : 80;
      const scoreLoss = Math.min(game.score, penalty);
      game.tokens = Math.max(0, game.tokens - tokenLoss);
      game.score -= scoreLoss;
      loseCombo(game);
      showFeedback(game, `Sudar · −${Math.ceil(tokenLoss)} tokena${scoreLoss ? ` · −${scoreLoss} poena` : ''}`, 'damage');
    }
  }
}

export function step(game: Game, dtSeconds: number): void {
  if (!Number.isFinite(dtSeconds) || dtSeconds < 0 || dtSeconds > 0.1) {
    throw new Error('Korak simulacije mora biti između 0 i 0,1 sekundi.');
  }
  if (game.result || dtSeconds === 0) return;

  const stats = agents[game.agent];
  const rate = (game.linkedNode ? AIR_COST : RUN_COST) * stats.cost;
  const slowedTime = Math.min(dtSeconds, game.breakpointSeconds);
  game.breakpointSeconds -= slowedTime;
  const dt = Math.min(dtSeconds - slowedTime * 0.45, game.track.durationSeconds - game.elapsedSeconds, game.tokens / rate);
  game.elapsedSeconds += dt;
  const cost = rate * dt;
  game.spentTokens += cost;
  game.tokens = Math.max(0, game.tokens - cost);

  const speed = (game.launchSpeed ?? game.track.speed * stats.speed) * (game.turboSeconds > 0 ? 1 + SMART_BOOST_PERCENT / 100 : 1);
  const previousX = game.position.x;
  game.turboSeconds = Math.max(0, game.turboSeconds - dt);
  game.magnetSeconds = Math.max(0, game.magnetSeconds - dt);
  if (game.linkedNode) {
    const node = game.linkedNode;
    game.swingAngle = Math.min(MAX_SWING_ANGLE, game.swingAngle + SWING_RATE * dt);
    game.position.x = node.x + Math.sin(game.swingAngle) * game.swingRadius;
    game.position.y = node.y + Math.cos(game.swingAngle) * game.swingRadius + PLAYER_HEIGHT / 2;
    game.verticalSpeed = 0;
    if (game.swingAngle === MAX_SWING_ANGLE || game.position.y >= getGroundY(game.track, game.position.x)) {
      releaseSwing(game, false);
    }
  } else {
    game.position.x += speed * dt;
    const previousY = game.position.y;
    game.verticalSpeed += GRAVITY * dt;
    game.position.y += game.verticalSpeed * dt;
    let floor = getGroundY(game.track, game.position.x);
    const followsGround = game.grounded && previousY === getGroundY(game.track, previousX);
    if (game.verticalSpeed >= 0) {
      for (const platform of game.track.platforms ?? []) {
        if (game.position.x >= platform.x && game.position.x <= platform.x + platform.width &&
            previousY <= platform.y && game.position.y >= platform.y) {
          floor = Math.min(floor, platform.y);
        }
      }
    }
    game.grounded = followsGround || game.position.y >= floor;
    if (game.grounded) {
      game.catchPressUntil = -Infinity;
      game.position.y = floor;
      game.verticalSpeed = 0;
      game.launchSpeed = null;
      game.chainReady = false;
      game.swingChain = 0;
    }
  }

  // Running out before a pickup ends the round at that instant.
  if (game.tokens > EPSILON) {
    advanceNodes(game);
    advancePickups(game, dt);
    advanceObstacles(game);
  }

  const timedOut = game.elapsedSeconds >= game.track.durationSeconds - EPSILON;
  if (timedOut || game.tokens <= EPSILON) {
    if (timedOut) game.elapsedSeconds = game.track.durationSeconds;
    if (game.tokens <= EPSILON) game.tokens = 0;
    game.result = {
      trackId: game.track.id,
      score: game.score,
      bestCombo: game.bestCombo,
      durationMs: Math.round(game.elapsedSeconds * 1000),
      savingsPct: Math.max(0, Math.min(85, Math.round(100 * (1 - game.spentTokens / (RUN_COST * stats.cost * game.elapsedSeconds))))),
      reason: timedOut ? 'time' : 'tokens',
    };
  }
}

export function getSnapshot(game: Game) {
  const phase = game.result ? 'complete' : game.linkedNode ? 'linked' :
    game.grounded ? 'running' : 'jumping';
  return {
    phase,
    agent: game.agent,
    effect: game.elapsedSeconds < game.feedbackUntil ? game.effect : null,
    tokenRate: (game.linkedNode ? AIR_COST : RUN_COST) * agents[game.agent].cost,
    position: { ...game.position },
    elapsedSeconds: game.elapsedSeconds,
    remainingSeconds: game.track.durationSeconds - game.elapsedSeconds,
    tokens: game.tokens,
    score: game.score,
    combo: game.combo,
    bestCombo: game.bestCombo,
    linkedNode: game.linkedNode,
    swingChain: game.swingChain,
    perfectRelease: canPerfectRelease(game),
    perfectActive: game.elapsedSeconds < game.perfectUntil,
    catchReady: canCatch(game),
    nextNode: game.track.nodes[game.nextNodeIndex] ?? null,
    shield: game.shield,
    turboSeconds: game.turboSeconds,
    magnetSeconds: game.magnetSeconds,
    breakpointSeconds: game.breakpointSeconds,
    contextPack: game.contextPack,
    stashedCombo: game.stashedCombo,
    feedback: game.elapsedSeconds < game.feedbackUntil ? game.feedback : '',
    result: game.result && { ...game.result },
  };
}

export type GameSnapshot = ReturnType<typeof getSnapshot>;
