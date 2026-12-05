export interface Vec2 {
  x: number;
  y: number;
}

export const idePowers = {
  'IntelliJ IDEA': { label: 'Turbo', color: '#ff73aa', initials: 'IJ' },
  PyCharm: { label: '+12 tokena', color: '#86f3aa', initials: 'PY' },
  CLion: { label: 'Štit', color: '#60e4db', initials: 'CL' },
} as const;

export type IdeName = keyof typeof idePowers;

export const agents = {
  gpt: { name: 'GPT', color: '#73f5c7', speed: 1, jump: 1, cost: 1 },
  claude: { name: 'Claude', color: '#ffab83', speed: 0.93, jump: 1.12, cost: 0.95 },
  gemini: { name: 'Gemini', color: '#93b4ff', speed: 1.12, jump: 1.03, cost: 1.12 },
} as const;

export type AgentId = keyof typeof agents;
export type Effect = 'damage' | 'refill' | 'shield' | 'shield-hit' | 'turbo' | 'clear';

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
  groundY: number;
  durationSeconds: number;
  speed: number;
  nodes: readonly GameNode[];
  obstacles: readonly Obstacle[];
  platforms?: readonly Platform[];
}

const stages = Array.from({ length: 18 }, (_, index) => ({
  obstacleX: 760 + index * 1010,
  height: [38, 52, 44, 60][index % 4],
  width: [52, 66, 58][index % 3],
  ide: (['PyCharm', 'CLion', 'IntelliJ IDEA'] as const)[index % 3],
}));

export const soloTrack: GameTrack = {
  id: 'air-runner-v2',
  groundY: 352,
  durationSeconds: 30,
  speed: 440,
  nodes: stages.map((stage, index) => ({
    id: `ide-${index + 1}`,
    name: stage.ide,
    x: stage.obstacleX + 145,
    y: 182 - (index % 2) * 18,
  })),
  obstacles: stages.flatMap((stage, index) => {
    const primary = { x: stage.obstacleX, width: stage.width, height: stage.height };
    if (index < 2) return [primary];
    const obstacle: Obstacle = {
      x: stage.obstacleX + [490, 575, 450][index % 3],
      width: [66, 46, 92][index % 3],
      height: [38, 70, 32][index % 3],
      kind: (['bug', 'barrier', 'spikes'] as const)[index % 3],
    };
    return [primary, obstacle];
  }),
  platforms: stages.slice(2).map((stage, index) => ({
    x: stage.obstacleX + 255,
    width: [230, 305, 260][index % 3],
    y: [246, 222, 234][index % 3],
  })),
};

export const PLAYER_WIDTH = 26;
export const PLAYER_HEIGHT = 42;
const LINK_RANGE = 138;
const LINK_DURATION = 0.8;
const JUMP_SPEED = 545;
const GRAVITY = 1150;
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
  linkedNode: GameNode | null;
  linkSeconds: number;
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
    position: { x: 0, y: track.groundY },
    verticalSpeed: 0,
    elapsedSeconds: 0,
    held: false,
    linkedNode: null,
    linkSeconds: 0,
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
    feedback: '',
    feedbackUntil: 0,
    result: null,
  };
}

export function setHold(game: Game, held: boolean): void {
  if (game.result || game.held === held) return;
  game.held = held;
  if (held && game.grounded) {
    game.verticalSpeed = -JUMP_SPEED * agents[game.agent].jump;
    game.grounded = false;
  }
  if (!held) game.linkedNode = null;
}

function showFeedback(game: Game, message: string, effect: Effect): void {
  game.effect = effect;
  game.feedback = message;
  game.feedbackUntil = game.elapsedSeconds + 1.45;
}

function advanceNodes(game: Game): void {
  const node = game.track.nodes[game.nextNodeIndex];
  if (!node) return;

  if (game.position.x > node.x + LINK_RANGE) {
    game.nextNodeIndex++;
    game.combo = 0;
    return;
  }

  if (!game.held || game.linkedNode || game.grounded || game.position.y > game.track.groundY - 30) return;
  const distance = Math.hypot(node.x - game.position.x, node.y - (game.position.y - PLAYER_HEIGHT / 2));
  if (distance > LINK_RANGE) return;

  game.linkedNode = node;
  game.linkSeconds = LINK_DURATION;
  game.nextNodeIndex++;
  game.combo = Math.min(10, game.combo + 1);
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  game.score += 100 * game.combo;

  if (node.name === 'PyCharm') {
    const before = game.tokens;
    game.tokens = Math.min(100, game.tokens + 12);
    showFeedback(game, `PyCharm · +${(game.tokens - before).toFixed(1)} tokena`, 'refill');
  } else if (node.name === 'CLion') {
    game.shield = true;
    showFeedback(game, 'CLion · štit spreman', 'shield');
  } else {
    game.turboSeconds = 2;
    showFeedback(game, 'IntelliJ IDEA · turbo +30%', 'turbo');
  }
}

function advanceObstacles(game: Game): void {
  const obstacle = game.track.obstacles[game.nextObstacleIndex];
  if (!obstacle) return;

  const left = game.position.x - PLAYER_WIDTH / 2;
  if (left >= obstacle.x + obstacle.width) {
    if (!game.obstacleHit) {
      game.score += 50;
      if (game.feedbackUntil <= game.elapsedSeconds) showFeedback(game, '+50 poena', 'clear');
    }
    game.nextObstacleIndex++;
    game.obstacleHit = false;
  } else if (!game.obstacleHit && game.position.x + PLAYER_WIDTH / 2 > obstacle.x &&
             game.position.y > game.track.groundY - obstacle.height) {
    game.obstacleHit = true;
    if (game.shield) {
      game.shield = false;
      showFeedback(game, 'Štit je upio udarac', 'shield-hit');
    } else {
      const tokenLoss = obstacle.kind === 'bug' ? 10 : 8;
      const penalty = obstacle.kind === 'barrier' ? 160 : obstacle.kind === 'bug' ? 120 : 80;
      const scoreLoss = Math.min(game.score, penalty);
      game.tokens = Math.max(0, game.tokens - tokenLoss);
      game.score -= scoreLoss;
      game.combo = 0;
      showFeedback(game, `Sudar · −${tokenLoss} tokena${scoreLoss ? ` · −${scoreLoss} poena` : ''}`, 'damage');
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
  const dt = Math.min(dtSeconds, game.track.durationSeconds - game.elapsedSeconds, game.tokens / rate);
  game.elapsedSeconds += dt;
  const cost = rate * dt;
  game.spentTokens += cost;
  game.tokens = Math.max(0, game.tokens - cost);

  const speed = game.track.speed * stats.speed * (game.turboSeconds > 0 ? 1.3 : 1);
  game.position.x += speed * dt;
  game.turboSeconds = Math.max(0, game.turboSeconds - dt);
  if (game.linkedNode) {
    game.linkSeconds -= dt;
    const targetY = game.linkedNode.y + 32;
    game.position.y += (targetY - game.position.y) * (1 - Math.exp(-10 * dt));
    game.verticalSpeed = 0;
    if (game.linkSeconds <= 0) game.linkedNode = null;
  } else {
    const previousY = game.position.y;
    game.verticalSpeed += GRAVITY * dt;
    game.position.y += game.verticalSpeed * dt;
    let floor = game.track.groundY;
    if (game.verticalSpeed >= 0) {
      for (const platform of game.track.platforms ?? []) {
        if (game.position.x >= platform.x && game.position.x <= platform.x + platform.width &&
            previousY <= platform.y && game.position.y >= platform.y) {
          floor = Math.min(floor, platform.y);
        }
      }
    }
    game.grounded = game.position.y >= floor;
    if (game.grounded) {
      game.position.y = floor;
      game.verticalSpeed = 0;
    }
  }

  // Running out before a pickup ends the round at that instant.
  if (game.tokens > EPSILON) {
    advanceNodes(game);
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
    nextNode: game.track.nodes[game.nextNodeIndex] ?? null,
    shield: game.shield,
    turboSeconds: game.turboSeconds,
    feedback: game.elapsedSeconds < game.feedbackUntil ? game.feedback : '',
    result: game.result && { ...game.result },
  };
}

export type GameSnapshot = ReturnType<typeof getSnapshot>;
