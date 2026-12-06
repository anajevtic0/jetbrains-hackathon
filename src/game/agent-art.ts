import { PLAYER_HEIGHT, PLAYER_WIDTH, type AgentId, type Game } from './engine';

const pixel = PLAYER_WIDTH / 13;
const headTop = -PLAYER_HEIGHT / pixel;
type Point = readonly [x: number, y: number];

interface Art {
  head: readonly string[];
  body: readonly string[];
  colors: Record<'h' | 's' | 'm' | 'o' | 'd' | 'a', string>;
}

// Each letter is one pixel. Heads and chassis share a shoulder pivot across poses.
const art: Record<AgentId, Art> = {
  gpt: {
    head: [
      '...hhhhhhh...',
      '..hsssssssh..',
      '.msssssssssh.',
      'masoooddddos.',
      'masodaddddos.',
      'masoddadddos.',
      'mmsodaddddos.',
      '.msodddaados.',
      '..msoooooosm.',
      '...mmssssmm..',
    ],
    body: [
      '..hhhhh..',
      '.hsssssh.',
      'mssoasssm',
      'mssassssm',
      '.msssssm.',
      '..mmmmm..',
    ],
    colors: { h: '#f2fff8', s: '#bedbd3', m: '#51777b', o: '#304f56', d: '#0b211f', a: '#a4fb64' },
  },
  claude: {
    head: [
      '....hhhh.....',
      '..hhssssh....',
      '.hsssssssh...',
      '.hssssssssm..',
      'hsssaaassssm.',
      'hssaasaasssm.',
      'msssaaassssm.',
      '.mssasassmm..',
      '..mmssssmm...',
      '....mmmm.....',
    ],
    body: [
      '..hhhhh..',
      'aaassssm.',
      'aamasassm',
      '.amssasmm',
      '..mssssm.',
      '...mmmm..',
    ],
    colors: { h: '#fff3d9', s: '#ffd4a6', m: '#a86650', o: '#633b32', d: '#472521', a: '#ea804d' },
  },
  gemini: {
    head: [
      '......h......',
      '.....hsh.....',
      '....hsssh....',
      '...hssmssh...',
      '..hssoddssm..',
      '.hssoadadosm.',
      'hssoddaadommm',
      '.mmsoooosmmm.',
      '...mmssmmm...',
      '.....mm......',
    ],
    body: [
      '...hhh...',
      'mmhssshmm',
      '.msaaasm.',
      '..mmasm..',
      '...msm...',
      '....m....',
    ],
    colors: { h: '#d9edff', s: '#91b8ff', m: '#655fbc', o: '#453e86', d: '#1b2046', a: '#a9f5ff' },
  },
  junie: {
    head: [
      '...hhhhhhh...',
      '..hsssssssh..',
      '.hsssssssssh.',
      'hsssoooossssh',
      'hssodddddossh',
      'hssodadadossh',
      'hssodddddossh',
      '.hsssoooossh.',
      '..msssssssm..',
      '...mmmmmmm...',
    ],
    body: [
      '..hhhhh..',
      '.hsssssh.',
      'mssaaassm',
      'mssaasssm',
      '.msssssm.',
      '..mmmmm..',
    ],
    colors: { h: '#f6eaff', s: '#c6aaff', m: '#7351b0', o: '#493275', d: '#1b1635', a: '#a5ffdc' },
  },
};

interface Pose {
  // Values are in sprite pixels relative to the feet.
  torso: Point;
  boots: readonly [rear: Point, front: Point];
  gloves: readonly [rear: Point, front: Point];
}

const idle: Pose = { torso: [0, 0], boots: [[-3, 0], [2, 0]], gloves: [[-5, -8], [5, -8]] };
const run: readonly Pose[] = [
  { torso: [0, 0], boots: [[0, 0], [5, -2]], gloves: [[4, -9], [-5, -8]] },
  { torso: [1, 1], boots: [[-5, -1], [0, 0]], gloves: [[-3, -8], [6, -9]] },
  { torso: [0, 0], boots: [[5, -2], [0, 0]], gloves: [[-5, -8], [4, -9]] },
  { torso: [1, 1], boots: [[0, 0], [-5, -1]], gloves: [[6, -9], [-3, -8]] },
];
const jump: Pose = { torso: [0, 0], boots: [[-4, -1], [3, -5]], gloves: [[-6, -8], [5, -12]] };
const fall: Pose = { torso: [0, 0], boots: [[-4, -1], [4, 0]], gloves: [[-6, -12], [6, -12]] };
const launch: Pose = { torso: [2, 0], boots: [[-6, -1], [-3, -3]], gloves: [[-6, -8], [8, -12]] };
const land: Pose = { torso: [1, 3], boots: [[-4, 0], [2, 0]], gloves: [[-6, -6], [6, -6]] };
const hit: Pose = { torso: [-2, 1], boots: [[-3, 0], [4, -2]], gloves: [[-6, -12], [5, -9]] };

const history = new WeakMap<Game, {
  airborne: boolean;
  launching: boolean;
  landing: { x: number; y: number; time: number } | null;
  launchedAt: number;
}>();

function observePoseTransitions(game: Game) {
  const previous = history.get(game);
  const airborne = !game.grounded;
  const launching = airborne && game.launchSpeed !== null;
  const landing = !airborne && previous?.airborne
    ? { ...game.position, time: game.elapsedSeconds }
    : previous?.landing ?? null;
  const launchedAt = launching && !previous?.launching ? game.elapsedSeconds : previous?.launchedAt ?? -Infinity;
  history.set(game, { airborne, launching, landing, launchedAt });
  return {
    landing,
    landed: !airborne && landing !== null && game.elapsedSeconds - landing.time < 0.11,
    launched: launching && game.elapsedSeconds - launchedAt < 0.15,
  };
}

function swingPose(game: Game): Pose {
  const lean = Math.round(Math.sin(game.swingAngle) * -2);
  return {
    torso: [lean, 0],
    boots: [[lean - 3, -2], [lean + 2, -4]],
    gloves: [[lean - 5, -7], [lean + 4, -12]],
  };
}

function selectPose(game: Game, landed: boolean, launched: boolean, damaged: boolean): Pose {
  if (damaged) return hit;
  if (game.linkedNode) return swingPose(game);
  if (game.grounded) {
    if (landed) return land;
    if (game.elapsedSeconds === 0 || game.result) return idle;
    return run[Math.floor(Math.abs(game.position.x) / 24) % run.length];
  }
  if (launched) return launch;
  return game.verticalSpeed < 0 ? jump : fall;
}

function shoulder(torso: Point, side: -1 | 1): Point {
  return [torso[0] + side * 3, torso[1] - 11];
}

export function getAgentFrame(game: Game) {
  // Damage feedback lasts longer in the HUD than the sprite's recoil.
  const damaged = game.effect === 'damage' && game.feedbackUntil - game.elapsedSeconds > 1.27;
  const { landing, landed, launched } = observePoseTransitions(game);
  const pose = selectPose(game, landed, launched, damaged);
  const origin = { ...game.position };
  const node = game.linkedNode;
  let armSide: -1 | 1 = 1;
  let hand = pose.gloves[1];
  let offHand = pose.gloves[0];
  if (node) {
    armSide = node.x >= origin.x ? 1 : -1;
    if (armSide === -1) offHand = [2 * pose.torso[0] - offHand[0], offHand[1]];
    const [sx, sy] = shoulder(pose.torso, armSide);
    const dx = node.x - (origin.x + sx * pixel);
    const dy = node.y - (origin.y + sy * pixel);
    const distance = Math.hypot(dx, dy) || 1;
    hand = [sx + Math.round(dx / distance * 7), sy + Math.round(dy / distance * 7)];
  }
  return {
    art: art[game.agent], origin, pose, damaged, armSide, hand, offHand, landing,
    // World position of the drawn glove for the Air art. The engine anchor is separate.
    handWorld: { x: origin.x + hand[0] * pixel, y: origin.y + hand[1] * pixel },
  };
}

function paintPixels(
  ctx: CanvasRenderingContext2D, pixels: readonly string[], colors: Art['colors'], x: number, y: number,
): void {
  for (const [row, line] of pixels.entries()) {
    for (let col = 0; col < line.length;) {
      const ink = line[col];
      let end = col + 1;
      while (line[end] === ink) end++;
      if (ink !== '.') {
        ctx.fillStyle = colors[ink as keyof typeof colors];
        ctx.fillRect(x + col, y + row, end - col, 1);
      }
      col = end;
    }
  }
}

function paintLimb(ctx: CanvasRenderingContext2D, from: Point, to: Point, color: string): void {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const steps = Math.max(1, Math.abs(dx), Math.abs(dy));
  ctx.fillStyle = color;
  for (let i = 0; i <= steps; i++) {
    ctx.fillRect(from[0] + Math.round(dx * i / steps) - 1, from[1] + Math.round(dy * i / steps) - 1, 2, 2);
  }
}

type AgentFrame = ReturnType<typeof getAgentFrame>;

export function drawAgentSprite(ctx: CanvasRenderingContext2D, frame: AgentFrame): void {
  const { art: { head, body, colors }, origin, pose, damaged, armSide, hand, offHand } = frame;
  const [x, y] = pose.torso;
  const [rear, front] = pose.boots;
  ctx.save();
  ctx.translate(origin.x, origin.y);
  ctx.scale(pixel, pixel);

  paintLimb(ctx, [x - 1, y - 7], [rear[0], rear[1] - 2], colors.m);
  ctx.fillRect(rear[0] - 1, rear[1] - 2, 3, 2);
  paintLimb(ctx, [x + 1, y - 7], [front[0], front[1] - 2], colors.s);
  ctx.fillRect(front[0] - 1, front[1] - 2, 3, 2);
  paintLimb(ctx, shoulder(pose.torso, armSide === 1 ? -1 : 1), offHand, colors.m);

  const inks = damaged ? { ...colors, a: '#ff899c' } : colors;
  paintPixels(ctx, body, inks, x - 4, y - 12);
  paintPixels(ctx, head, inks, x - 6, y + headTop);
  paintLimb(ctx, shoulder(pose.torso, armSide), hand, colors.s);
  ctx.fillStyle = damaged ? inks.a : colors.h;
  ctx.fillRect(hand[0] - 1, hand[1] - 1, 2, 2);
  ctx.restore();
}

export function drawAgentAvatar(canvas: HTMLCanvasElement, agent: AgentId): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const frame: AgentFrame = {
    art: art[agent],
    origin: { x: 0, y: 0 },
    pose: idle,
    damaged: false,
    armSide: 1,
    hand: idle.gloves[1],
    offHand: idle.gloves[0],
    landing: null,
    handWorld: { x: 0, y: 0 },
  };

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height * 0.875);
  ctx.scale(2.5, 2.5);
  drawAgentSprite(ctx, frame);
  ctx.restore();
}
