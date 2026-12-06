import {
  createGame, getGroundY, getObstacleBounds, getReleaseWindow, getSnapshot, idePowers, itemStyles, soloTrack,
  MAGNET_RANGE, PLAYER_HEIGHT, RELEASE_ANGLE, setHold, step,
  type AgentId, type Game, type GameNode, type GameSnapshot, type GameTrack, type IdeName,
  type Obstacle, type Pickup, type Platform, type Vec2,
} from './engine';
import { ATTRACT_STEP_SECONDS, stepAttractGame } from './attract';
import { backdropGround, getBackdropLayers } from './backdrop';
import { drawAgentSprite, getAgentFrame } from './agent-art';
import { ideIconData } from './icon-assets';

const STEP_SECONDS = 1 / 120;
const BUFFER_WIDTH = 1280;
const BUFFER_HEIGHT = 720;
const VIEW_HEIGHT = 420;
const palette = {
  sky: '#071318',
  metal: '#142c32',
  shadow: '#0a1b20',
  seam: '#285057',
  roof: '#83f52b',
  roofShade: '#386e24',
  air: '#33e9ff',
  hazard: '#ff416c',
  hazardShade: '#63243c',
  token: '#ffc857',
  shell: '#d9f7ef',
};
const effectColors = {
  damage: palette.hazard,
  refill: palette.token,
  shield: palette.air,
  'shield-hit': '#81fff5',
  turbo: '#ff73aa',
  magnet: '#72b8ff',
  item: '#cfabff',
};

const icons = new Map<IdeName, HTMLImageElement>();

function getIcon(name: IdeName): HTMLImageElement {
  const loaded = icons.get(name);
  if (loaded) return loaded;
  const icon = new Image();
  icon.src = ideIconData[name];
  icons.set(name, icon);
  return icon;
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D, width: number, ground: number, camera: number, cameraY: number, time: number,
): void {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (const { tile, scrollX, scrollY, lamps } of getBackdropLayers(ctx.canvas.ownerDocument, palette.sky)) {
    const offset = Math.round(camera * scrollX);
    // A positive remainder keeps the same tile in view when the camera starts left of zero.
    const wrapped = ((offset % tile.width) + tile.width) % tile.width;
    const y = scrollY === 0 ? 0 : Math.round(ground - backdropGround - cameraY * scrollY);
    for (let x = -wrapped; x < width; x += tile.width) {
      ctx.drawImage(tile, x, y);
      for (const lamp of lamps) {
        ctx.fillStyle = (time + lamp.x / 180) % 3 < 0.6 ? '#587257' : '#334a42';
        ctx.fillRect(x + lamp.x, y + lamp.y - 2, 2, 2);
      }
    }
  }
  ctx.restore();
}

function fillShape(ctx: CanvasRenderingContext2D, color: string, points: readonly (readonly [number, number])[]): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
  ctx.closePath();
  ctx.fill();
}

// A square service panel. The enclosing roof clips the pattern at its ends.
function drawRoofTile(ctx: CanvasRenderingContext2D, x: number, y: number, column: number): void {
  const variant = ((column % 4) + 4) % 4;
  ctx.fillStyle = palette.shadow;
  ctx.fillRect(x, y, 48, 48);
  ctx.fillStyle = variant % 2 ? '#1c3439' : '#223c41';
  ctx.fillRect(x + 2, y + 2, 44, 44);
  ctx.fillStyle = '#36545a';
  ctx.fillRect(x + 2, y + 2, 44, 2);
  ctx.fillRect(x + 3, y + 4, 2, 39);
  ctx.fillStyle = '#101f25';
  ctx.fillRect(x + 7, y + 6, 3, 3);
  ctx.fillRect(x + 38, y + 38, 3, 3);
  if (variant === 0) {
    ctx.fillRect(x + 10, y + 11, 29, 24);
    ctx.fillStyle = '#456268';
    for (let slat = 0; slat < 5; slat++) ctx.fillRect(x + 13, y + 13 + slat * 4, 23, 2);
  } else if (variant === 2) {
    ctx.fillRect(x + 10, y + 12, 28, 12);
    ctx.fillStyle = '#d09a48';
    ctx.fillRect(x + 13, y + 15, 10, 5);
    ctx.fillRect(x + 26, y + 15, 8, 5);
    ctx.fillStyle = '#f4cc71';
    ctx.fillRect(x + 13, y + 15, 10, 2);
  } else {
    ctx.fillRect(x + 9, y + 18, 28, 7);
    ctx.fillRect(x + 31, y + 19, 6, 19);
    ctx.fillStyle = '#4a6465';
    ctx.fillRect(x + 9, y + 18, 26, 2);
    ctx.fillRect(x + 32, y + 20, 2, 16);
    ctx.fillRect(x + 15, y + 16, 4, 10);
  }
}

function drawTerrain(ctx: CanvasRenderingContext2D, track: GameTrack, camera: number, width: number): void {
  const edge = [
    { x: camera, y: getGroundY(track, camera) },
    ...(track.terrain ?? []).filter(point => point.x > camera && point.x < camera + width),
    { x: camera + width, y: getGroundY(track, camera + width) },
  ];
  const base = Math.max(VIEW_HEIGHT, ...edge.map(point => point.y)) + 1;
  ctx.beginPath();
  ctx.moveTo(camera, base);
  for (const { x, y } of edge) ctx.lineTo(x, y);
  ctx.lineTo(camera + width, base);
  ctx.closePath();
  ctx.fillStyle = palette.metal;
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let x = Math.floor(camera / 48) * 48; x < camera + width; x += 48) {
    const top = Math.min(getGroundY(track, x), getGroundY(track, x + 48));
    for (let y = top + 8, row = 0; y < base; y += 48, row++) {
      drawRoofTile(ctx, x, y, x / 48 + row);
    }
  }
  // Uprights frame the short risers underneath the walking surface.
  for (const point of track.terrain ?? []) {
    if (point.x < camera || point.x > camera + width) continue;
    ctx.fillStyle = palette.shadow;
    ctx.fillRect(point.x, point.y + 8, 5, base - point.y - 8);
  }

  const cap = [[12, palette.shadow, 6], [6, palette.seam, 8], [3, palette.roofShade, 4], [0, palette.roof, 5]] as const;
  for (const [depth, color, weight] of cap) {
    ctx.beginPath();
    ctx.moveTo(edge[0].x, edge[0].y + depth);
    for (let i = 1; i < edge.length; i++) ctx.lineTo(edge[i].x, edge[i].y + depth);
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlatform(ctx: CanvasRenderingContext2D, { x, y, width }: Platform, track: GameTrack): void {
  const right = x + width;
  let floor = Math.min(getGroundY(track, x), getGroundY(track, right));
  for (const point of track.terrain ?? []) {
    if (point.x > x && point.x < right) floor = Math.min(floor, point.y);
  }
  // Leave the lower runner's headroom visible beneath each one-way platform.
  const depth = Math.max(5, Math.min(40, floor - y - PLAYER_HEIGHT - 3));
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, depth);
  ctx.clip();
  ctx.fillStyle = palette.shadow;
  ctx.fillRect(x, y, width, depth);
  for (let offset = 0; offset < width; offset += 48) {
    drawRoofTile(ctx, x + offset, y + 5, Math.floor((x + offset) / 48));
  }
  ctx.fillStyle = palette.shadow;
  ctx.fillRect(x, y + depth - 4, width, 4);
  for (const end of [x, right - 5]) {
    ctx.fillStyle = '#456168';
    ctx.fillRect(end, y + 4, 5, depth - 6);
    ctx.fillStyle = palette.shadow;
    ctx.fillRect(end + 1, y + 9, 2, 3);
  }
  ctx.fillStyle = palette.roofShade;
  ctx.fillRect(x, y + 2, width, 3);
  ctx.fillStyle = palette.roof;
  ctx.fillRect(x, y, width, 2);
  ctx.restore();
}

function drawObstacle(ctx: CanvasRenderingContext2D, obstacle: Obstacle, top: number, bottom: number): void {
  ctx.save();
  ctx.translate(obstacle.x, top);
  ctx.scale(obstacle.width / 64, (bottom - top) / 48);
  const edge = '#ff9cae';
  switch (obstacle.kind) {
    case 'bug':
      fillShape(ctx, palette.hazard, [[0, 44], [4, 29], [11, 25], [11, 17], [17, 10],
        [47, 10], [53, 17], [53, 25], [60, 29], [64, 44], [58, 48], [52, 35],
        [47, 43], [17, 43], [12, 35], [6, 48]]);
      fillShape(ctx, palette.hazardShade, [[14, 10], [10, 5], [6, 5], [6, 0], [14, 0], [21, 10]]);
      fillShape(ctx, palette.hazardShade, [[43, 10], [50, 0], [58, 0], [58, 5], [54, 5], [50, 10]]);
      ctx.fillStyle = edge;
      ctx.fillRect(7, 0, 6, 3);
      ctx.fillRect(51, 0, 6, 3);
      ctx.fillRect(18, 11, 28, 3);
      fillShape(ctx, '#2b1722', [[16, 20], [21, 16], [43, 16], [48, 20], [48, 33],
        [43, 38], [21, 38], [16, 33]]);
      fillShape(ctx, edge, [[20, 22], [29, 26], [29, 31], [24, 31], [24, 28], [20, 27]]);
      fillShape(ctx, edge, [[44, 22], [35, 26], [35, 31], [40, 31], [40, 28], [44, 27]]);
      break;
    case 'barrier':
      ctx.fillStyle = '#2b1722';
      ctx.fillRect(7, 7, 50, 35);
      ctx.fillStyle = palette.hazardShade;
      ctx.fillRect(9, 13, 46, 23);
      for (const x of [13, 24, 35]) {
        fillShape(ctx, palette.hazard, [[x, 34], [x + 10, 15], [x + 16, 15], [x + 6, 34]]);
      }
      for (const x of [0, 54]) {
        fillShape(ctx, palette.hazard, [[x, 4], [x + 3, 0], [x + 8, 0], [x + 10, 4],
          [x + 10, 48], [x, 48]]);
        ctx.fillStyle = edge;
        ctx.fillRect(x + 2, 6, 5, 4);
        ctx.fillStyle = palette.hazardShade;
        ctx.fillRect(x + 3, 13, 4, 28);
      }
      break;
    default: {
      const count = Math.ceil(obstacle.width / 24);
      const pitch = 64 / count;
      // Everything, including the faint light, stays inside the collision box.
      ctx.beginPath();
      ctx.rect(0, 0, 64, 48);
      ctx.clip();
      for (let i = 0; i < count; i++) {
        const x = i * pitch;
        const tip = x + pitch * 0.49;
        // A dark hard outline keeps the hazard separate from the roof and pickups.
        fillShape(ctx, '#261923', [[x, 40], [tip, 0], [x + pitch, 40]]);
        ctx.save();
        ctx.shadowColor = palette.hazard;
        ctx.shadowBlur = 5;
        ctx.globalAlpha = 0.8;
        fillShape(ctx, palette.hazard, [[x + 2, 38], [tip, 3], [x + pitch - 2, 38]]);
        ctx.restore();
        fillShape(ctx, palette.hazard, [[x + 2, 38], [tip, 3], [x + pitch - 2, 38]]);
        fillShape(ctx, palette.hazardShade, [[tip, 3], [x + pitch - 2, 38], [tip + 1, 38]]);
        fillShape(ctx, edge, [[tip, 3], [x + pitch * 0.23, 33], [x + pitch * 0.31, 26]]);
        ctx.fillStyle = '#ffbdc8';
        ctx.fillRect(tip - 1, 3, 2, 3);
      }
      // Segmented metal cradle echoes the square roof tiles, but its red rail
      // never reads as a safe, green landing surface.
      ctx.fillStyle = palette.shadow;
      ctx.fillRect(0, 39, 64, 9);
      ctx.fillStyle = '#40545a';
      ctx.fillRect(1, 41, 62, 5);
      ctx.fillStyle = '#142c32';
      ctx.fillRect(2, 42, 60, 5);
      ctx.fillStyle = palette.hazard;
      ctx.fillRect(0, 39, 64, 2);
      ctx.fillStyle = '#ff9cae';
      for (let i = 1; i < count; i++) ctx.fillRect(Math.round(i * pitch) - 1, 43, 2, 4);
      for (const x of [4, 60]) ctx.fillRect(x, 44, 2, 2);
      ctx.fillStyle = palette.shadow;
      ctx.fillRect(0, 47, 64, 1);
    }
  }
  ctx.restore();
}

const pickupIcons: Record<Pickup['kind'], readonly string[]> = {
  cache:      ['....###', '...###.', '..###..', '.#####.', '...##..', '..##...', '..#....'],
  shield:     ['..###..', '##...##', '#.....#', '#.....#', '.#...#.', '..#.#..', '...#...'],
  stash:      ['..#....', '.#.....', '######.', '......#', '#.....#', '#....#.', '#####..'],
  context:    ['..###..', '.#...#.', '#.....#', '#..#..#', '#.....#', '.#...#.', '..###..'],
  breakpoint: ['.......', '.##.##.', '.##.##.', '.##.##.', '.##.##.', '.##.##.', '.......'],
  build:      ['...#...', '...#...', '..###..', '#######', '..###..', '...#...', '...#...'],
};

function drawPickup(ctx: CanvasRenderingContext2D, { x, y, kind }: Pickup): void {
  const color = kind === 'cache' ? palette.token : itemStyles[kind].color;
  fillShape(ctx, color, [[x - 15, y - 8], [x - 10, y - 13], [x + 10, y - 13], [x + 15, y - 8],
    [x + 15, y + 8], [x + 10, y + 13], [x - 10, y + 13], [x - 15, y + 8]]);
  fillShape(ctx, palette.shadow, [[x - 13, y - 7], [x - 9, y - 11], [x + 9, y - 11], [x + 13, y - 7],
    [x + 13, y + 7], [x + 9, y + 11], [x - 9, y + 11], [x - 13, y + 7]]);
  ctx.fillStyle = color;
  pickupIcons[kind].forEach((row, py) => {
    for (let px = 0; px < row.length; px++) {
      if (row[px] === '#') ctx.fillRect(x - 7 + px * 2, y - 7 + py * 2, 2, 2);
    }
  });
}

type AgentFrame = ReturnType<typeof getAgentFrame>;

function drawAgent(ctx: CanvasRenderingContext2D, game: Game, frame: AgentFrame): void {
  const { x, y } = game.position;
  ctx.save();
  ctx.translate(x, y);

  if (game.turboSeconds > 0) {
    ctx.strokeStyle = '#ff73aa';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const offset = (game.position.x + i * 17) % 90;
      ctx.beginPath();
      ctx.moveTo(-24 - offset, -8 - i * 7);
      ctx.lineTo(-39 - offset, -8 - i * 7);
      ctx.stroke();
    }
  }
  if (game.shield) {
    ctx.strokeStyle = palette.air;
    ctx.fillStyle = `${palette.air}20`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = Math.PI * (i - 0.5) / 3;
      const pointX = Math.cos(angle) * 30;
      const pointY = -26 + Math.sin(angle) * 34;
      if (i === 0) ctx.moveTo(pointX, pointY);
      else ctx.lineTo(pointX, pointY);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
  drawAgentSprite(ctx, frame);
}

interface AirHistory {
  node: GameNode | null;
  linkedAt: number;
  perfectUntil: number;
  releasedAt: number;
  trails: { frame: AgentFrame; time: number }[];
}

const airHistory = new WeakMap<Game, AirHistory>();

const hitSparks = [[-31, -5], [-24, -18], [25, -12], [33, 8], [-18, 15]] as const;
const pickupSparks = [[-23, 0], [-14, -24], [2, -32], [17, -23], [24, -1], [7, 15]] as const;
const landingSparks = [[-22, -5], [-13, -10], [13, -8], [20, -3]] as const;
const releaseSparks = [[-31, -6], [-38, 7], [-20, 13], [-26, -17]] as const;

function drawSparks(
  ctx: CanvasRenderingContext2D, { x, y }: Vec2, color: string, progress: number,
  offsets: readonly (readonly [number, number])[],
): void {
  if (progress < 0 || progress >= 1) return;
  ctx.save();
  ctx.globalAlpha = (1 - progress) * 0.7;
  ctx.fillStyle = color;
  const size = progress < 0.4 ? 4 : 2;
  const spread = 0.45 + progress * 0.85;
  for (const [dx, dy] of offsets) {
    ctx.fillRect(x + Math.round(dx * spread), y + Math.round(dy * spread), size, size);
  }
  ctx.restore();
}

function drawAirEffects(
  ctx: CanvasRenderingContext2D, game: Game, snapshot: GameSnapshot, frame: AgentFrame,
): void {
  const time = game.elapsedSeconds;
  let history = airHistory.get(game);
  if (!history) {
    history = { node: null, linkedAt: -Infinity, perfectUntil: 0, releasedAt: -Infinity, trails: [] };
    airHistory.set(game, history);
  }
  const node = snapshot.linkedNode;
  if (node !== history.node) {
    history.node = node;
    history.linkedAt = time;
  }
  if (snapshot.perfectActive && game.perfectUntil !== history.perfectUntil) {
    history.perfectUntil = game.perfectUntil;
    history.releasedAt = time;
    history.trails.length = 0;
  }

  const launch = history.trails[0];
  if (launch) {
    drawSparks(ctx, { x: launch.frame.origin.x, y: launch.frame.origin.y - 19 }, palette.roof,
      (time - launch.time) / 0.21, releaseSparks);
  }
  ctx.save();
  for (const trail of history.trails) {
    const age = time - trail.time;
    if (age <= 0 || age >= 0.2) continue;
    ctx.globalAlpha = 0.23 * (1 - age / 0.2);
    drawAgentSprite(ctx, trail.frame);
  }
  const lastTrail = history.trails.at(-1);
  if (!node && game.launchSpeed !== null && time - history.releasedAt < 0.19 &&
      (!lastTrail || time - lastTrail.time >= 0.065)) {
    history.trails.push({ frame, time });
  }

  const linkAge = time - history.linkedAt;
  if (node && linkAge < 0.32) {
    const progress = linkAge / 0.32;
    ctx.globalAlpha = (1 - progress) * 0.55;
    ctx.fillStyle = idePowers[node.name].color;
    const radius = 37 + progress * 20;
    const count = snapshot.swingChain > 0 ? 8 : 4;
    for (let i = 0; i < count; i++) {
      const angle = Math.PI * 2 * i / count + Math.PI / 4;
      ctx.fillRect(node.x + Math.round(Math.cos(angle) * radius) - 2,
        node.y + Math.round(Math.sin(angle) * radius) - 2, 4, 4);
    }
  }
  ctx.restore();
}

function drawAirLink(ctx: CanvasRenderingContext2D, game: Game, snapshot: GameSnapshot, hand: Vec2): void {
  const node = snapshot.linkedNode;
  if (!node) return;
  const window = getReleaseWindow(game);
  const center = Math.PI / 2 - RELEASE_ANGLE;
  const radius = game.swingRadius;
  ctx.save();
  const arc = () => {
    ctx.beginPath();
    ctx.arc(node.x, node.y, radius, center - window, center + window);
    ctx.stroke();
  };
  ctx.strokeStyle = snapshot.perfectRelease ? '#83f52b44' : '#244329';
  ctx.lineWidth = 9;
  arc();
  ctx.strokeStyle = snapshot.perfectRelease ? '#e0ffb3' : palette.roof;
  ctx.lineWidth = snapshot.perfectRelease ? 5 : 3;
  if (!snapshot.perfectRelease) ctx.setLineDash([5, 4]);
  arc();
  ctx.setLineDash([]);
  for (const angle of [center - window, center + window]) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    ctx.beginPath();
    ctx.moveTo(node.x + dx * Math.max(0, radius - 6), node.y + dy * Math.max(0, radius - 6));
    ctx.lineTo(node.x + dx * (radius + 6), node.y + dy * (radius + 6));
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.moveTo(node.x, node.y);
  ctx.lineTo(hand.x, hand.y);
  ctx.strokeStyle = `${palette.air}33`;
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.strokeStyle = palette.air;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = '#e6ffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function cutBox(
  ctx: CanvasRenderingContext2D, color: string, left: number, top: number, width: number, height: number, cut: number,
): void {
  const right = left + width;
  const bottom = top + height;
  fillShape(ctx, color, [[left + cut, top], [right - cut, top], [right, top + cut], [right, bottom - cut],
    [right - cut, bottom], [left + cut, bottom], [left, bottom - cut], [left, top + cut]]);
}

function drawIdeNode(ctx: CanvasRenderingContext2D, node: GameNode, snapshot: GameSnapshot): void {
  const { x, y, name } = node;
  const { color, initials } = idePowers[name];
  const linked = node === snapshot.linkedNode;
  const next = node === snapshot.nextNode;
  const ready = next && snapshot.catchReady;
  const rim = linked ? palette.air : ready ? '#d8ff82' : next ? '#6b9a55' : palette.seam;
  ctx.save();
  if (ready) cutBox(ctx, rim, x - 34, y - 33, 68, 70, 12);
  cutBox(ctx, palette.shadow, x - 31, y - 30, 62, 64, 11);
  cutBox(ctx, '#476269', x - 29, y - 29, 58, 58, 10);
  cutBox(ctx, '#233a41', x - 28, y - 27, 56, 56, 9);
  cutBox(ctx, rim, x - 24, y - 24, 48, 48, 7);
  cutBox(ctx, palette.sky, x - 22, y - 22, 44, 44, 6);
  ctx.fillStyle = rim;
  ctx.fillRect(x - 10, y - 29, 20, 2);
  ctx.fillRect(x - 6, y + 27, 12, linked ? 5 : 2);
  if (linked || next) {
    const span = linked ? 34 : 33;
    for (const side of [-1, 1]) {
      const edge = x + side * span;
      ctx.fillRect(edge - (side < 0 ? 0 : 2), y - 10, 2, 20);
      ctx.fillRect(edge - (side < 0 ? 0 : 6), y - 10, 6, 2);
      ctx.fillRect(edge - (side < 0 ? 0 : 6), y + 8, 6, 2);
    }
  }
  if (linked) {
    ctx.fillStyle = color;
    ctx.fillRect(x - 4, y + 28, 8, 2);
  }
  const icon = getIcon(name);
  // Keep the SVG's original colors at full opacity over the dark inset.
  if (icon.complete && icon.naturalWidth) ctx.drawImage(icon, x - 21, y - 21, 42, 42);
  else {
    ctx.font = '600 18px "Chakra Petch", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.fillText(initials, x, y + 6);
  }
  ctx.restore();
}

interface LabelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

function drawAirLabels(
  ctx: CanvasRenderingContext2D, game: Game, snapshot: GameSnapshot, nodes: readonly GameNode[],
  viewX: number, viewY: number, viewWidth: number, refill: string | null,
): void {
  const occupied: LabelBox[] = nodes.map(({ x, y }) => ({ x: x - 36, y: y - 33, width: 72, height: 70 }));
  occupied.push({ x: game.position.x - 24, y: game.position.y - 47, width: 48, height: 52 });
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const place = (anchor: Vec2, gap: number, text: string, color: string, detail?: string) => {
    const font = '400 27px "Chakra Petch", ui-monospace, monospace';
    const detailFont = '600 16px "Chakra Petch", system-ui';
    ctx.letterSpacing = '1px';
    ctx.font = font;
    const titleWidth = ctx.measureText(text).width;
    ctx.letterSpacing = '0px';
    ctx.font = detailFont;
    const width = Math.ceil(Math.max(titleWidth, detail ? ctx.measureText(detail).width : 0)) + 18;
    const height = detail ? 55 : 35;
    const offsets = [[-width / 2, -gap - height], [-width / 2, gap], [gap, -height / 2],
      [-gap - width, -height / 2]];
    for (const [dx, dy] of offsets) {
      const x = Math.max(viewX + 5, Math.min(anchor.x + dx, viewX + viewWidth - width - 5));
      const y = Math.max(viewY + 5, Math.min(anchor.y + dy, viewY + VIEW_HEIGHT - height - 5));
      if (occupied.some(box => x < box.x + box.width && x + width > box.x &&
          y < box.y + box.height && y + height > box.y)) continue;
      occupied.push({ x, y, width, height });
      cutBox(ctx, '#071318ed', x, y, width, height, 4);
      ctx.fillStyle = color;
      ctx.fillRect(x + 5, y + height - 2, width - 10, 1);
      ctx.font = font;
      ctx.letterSpacing = '1px';
      ctx.fillStyle = detail ? palette.shell : color;
      ctx.fillText(text, x + width / 2, y + 18);
      if (detail) {
        ctx.font = detailFont;
        ctx.letterSpacing = '0px';
        ctx.fillStyle = color;
        ctx.fillText(detail, x + width / 2, y + 42);
      }
      return;
    }
  };
  const torso = { x: game.position.x, y: game.position.y - 23 };
  if (snapshot.perfectRelease || snapshot.perfectActive) {
    place(torso, 31, snapshot.perfectRelease ? 'RELEASE' : 'PERFECT', palette.roof);
  }
  const priority = (node: GameNode) => node === snapshot.linkedNode ? 0 : node === snapshot.nextNode ? 1 : 2;
  for (const node of [...nodes].sort((a, b) => priority(a) - priority(b))) {
    const { label, color, symbol } = idePowers[node.name];
    if (node === snapshot.nextNode && snapshot.catchReady) {
      place(node, 38, 'HOOK IN', palette.roof, node.name);
    } else {
      place(node, 38, node.name, color, `${symbol}  ${label}`);
    }
  }
  if (refill) place(torso, 28, refill, palette.token);
  let nearest: Pickup | undefined;
  for (const item of game.pickups) {
    if (item.x >= game.position.x - 12 && item.x <= viewX + viewWidth - 24 &&
        (!nearest || item.x < nearest.x)) nearest = item;
  }
  if (nearest) place(nearest, 22, itemStyles[nearest.kind].name, itemStyles[nearest.kind].color);
  ctx.restore();
}

function drawShieldPulse(ctx: CanvasRenderingContext2D, center: Vec2, age: number, broken: boolean): void {
  const progress = age / 0.36;
  if (progress >= 1) return;
  const radius = 29 + progress * 21;
  ctx.save();
  ctx.strokeStyle = broken ? effectColors['shield-hit'] : effectColors.shield;
  ctx.globalAlpha = (1 - progress) * 0.68;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = Math.PI * (i - 0.5) / 3;
    const next = angle + Math.PI / 3;
    const x = center.x + Math.cos(angle) * radius;
    const y = center.y + Math.sin(angle) * radius;
    const endX = center.x + Math.cos(next) * radius;
    const endY = center.y + Math.sin(next) * radius;
    ctx.moveTo(x, y);
    ctx.lineTo(broken ? (x + endX) / 2 : endX, broken ? (y + endY) / 2 : endY);
  }
  ctx.stroke();
  ctx.restore();
}

function drawWorldFeedback(
  ctx: CanvasRenderingContext2D, snapshot: GameSnapshot, frame: AgentFrame, age: number,
): void {
  const center = { x: snapshot.position.x, y: snapshot.position.y - PLAYER_HEIGHT / 2 };
  if (frame.landing) {
    drawSparks(ctx, frame.landing, '#a7c9b6', (snapshot.elapsedSeconds - frame.landing.time) / 0.18, landingSparks);
  }
  switch (snapshot.effect) {
    case 'damage':
      drawSparks(ctx, center, '#ff9cae', age / 0.24, hitSparks);
      break;
    case 'refill':
    case 'item':
      drawSparks(ctx, center, effectColors[snapshot.effect], age / 0.34, pickupSparks);
      break;
    case 'shield':
    case 'shield-hit':
      drawShieldPulse(ctx, center, age, snapshot.effect === 'shield-hit');
  }
}

function drawScreenFeedback(ctx: CanvasRenderingContext2D, width: number, snapshot: GameSnapshot, age: number): void {
  const flash = age < 0.42 && snapshot.effect && snapshot.effect !== 'clear' ? effectColors[snapshot.effect] : null;
  const active = snapshot.magnetSeconds > 0 ? effectColors.magnet :
    snapshot.turboSeconds > 0 ? effectColors.turbo : snapshot.shield ? effectColors.shield : null;
  const color = flash ?? active;
  if (!color) return;
  const strength = flash ? (1 - age / 0.42) * 0.58 : 0.19;
  const opacity = Math.round(strength * 0.44 * 255).toString(16).padStart(2, '0');
  const vignette = ctx.createRadialGradient(width / 2, VIEW_HEIGHT / 2, Math.min(width, VIEW_HEIGHT) * 0.31,
    width / 2, VIEW_HEIGHT / 2, Math.hypot(width / 2, VIEW_HEIGHT / 2));
  vignette.addColorStop(0, `${color}00`);
  vignette.addColorStop(1, `${color}${opacity}`);
  ctx.save();
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, VIEW_HEIGHT);
  ctx.globalAlpha = strength;
  ctx.fillStyle = color;
  for (const x of [2, width - 20]) {
    for (const y of [2, VIEW_HEIGHT - 5]) {
      ctx.fillRect(x, y, 18, 3);
      ctx.fillRect(x === 2 ? x : x + 15, y === 2 ? y : y - 9, 3, 12);
    }
  }
  ctx.restore();
}

// This is a read-only projection of the current run. A pickup or a new link can
// change the estimate, so it never acts as a round timer.
function drawFinalStretch(ctx: CanvasRenderingContext2D, game: Game, snapshot: GameSnapshot,
  camera: number, cameraY: number, width: number, reducedMotion: boolean): void {
  if (snapshot.result || snapshot.elapsedSeconds === 0) return;
  const seconds = snapshot.tokens / snapshot.tokenRate;
  if (seconds > 5 || seconds <= 0) return;
  const beat = reducedMotion ? 0 : (1 + Math.sin(snapshot.elapsedSeconds * 9)) / 2;
  const tint = seconds < 2 ? '#ff9cae' : '#ffc857';
  const front = game.position.x + 16;
  const right = camera + width - 42;
  const opportunities: { x: number; y: number; label: string }[] = [];
  if (snapshot.nextNode && snapshot.nextNode.x >= front && snapshot.nextNode.x <= right)
    opportunities.push({ ...snapshot.nextNode, label: 'IDE NODE' });
  for (const item of game.pickups) if (item.x >= front && item.x <= right)
    opportunities.push({ x: item.x, y: item.y, label: itemStyles[item.kind].name.toUpperCase() });
  for (const [index, obstacle] of game.track.obstacles.entries()) {
    if (game.removedObstacles.has(index) || obstacle.x < front || obstacle.x > right) continue;
    const bounds = getObstacleBounds(game.track, obstacle, snapshot.elapsedSeconds);
    opportunities.push({ x: obstacle.x + obstacle.width / 2, y: (bounds.top + bounds.bottom) / 2,
      label: 'AVOID HAZARD' });
  }
  opportunities.sort((a, b) => a.x - b.x);
  const target = opportunities[0];
  if (target) {
    const x = target.x - camera, y = target.y - cameraY;
    ctx.save();
    ctx.strokeStyle = tint;
    ctx.globalAlpha = reducedMotion ? 0.7 : 0.5 + beat * 0.35;
    ctx.lineWidth = 2;
    const radius = 39 + beat * 5;
    for (const side of [-1, 1]) {
      const edge = x + side * radius;
      ctx.beginPath();
      ctx.moveTo(edge, y - 13); ctx.lineTo(edge, y + 13);
      ctx.moveTo(edge, y - 13); ctx.lineTo(edge - side * 8, y - 13);
      ctx.moveTo(edge, y + 13); ctx.lineTo(edge - side * 8, y + 13);
      ctx.stroke();
    }
    ctx.font = '700 13px "Chakra Petch", system-ui';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#071318';
    const labelX = Math.max(65, Math.min(width - 65, x));
    ctx.fillRect(labelX - 61, Math.max(4, y - 60), 122, 23);
    ctx.fillStyle = tint;
    ctx.fillText(target.label, labelX, Math.max(20, y - 43));
    ctx.restore();
  }
  ctx.save();
  const center = width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#071318e8';
  ctx.fillRect(center - 99, 7, 198, 75);
  ctx.strokeStyle = tint;
  ctx.strokeRect(center - 99, 7, 198, 75);
  ctx.fillStyle = tint;
  ctx.font = '700 12px "Chakra Petch", system-ui';
  ctx.fillText('TOKENS LEFT · EST.', center, 24);
  ctx.font = '700 39px "Chakra Petch", ui-monospace, monospace';
  ctx.fillText(`${seconds.toFixed(1)}s`, center, 59);
  ctx.font = '700 14px "Chakra Petch", ui-monospace, monospace';
  ctx.fillStyle = '#b3f872';
  ctx.fillText(`COMBO ×${snapshot.combo}`, center, 76);
  ctx.restore();
}

export function drawGame(canvas: HTMLCanvasElement, game: Game, reducedMotion = false): void {
  // drawGame is also a standalone entry point for an unmounted canvas.
  if (canvas.width !== BUFFER_WIDTH) canvas.width = BUFFER_WIDTH;
  if (canvas.height !== BUFFER_HEIGHT) canvas.height = BUFFER_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is unavailable.');

  const scale = BUFFER_HEIGHT / VIEW_HEIGHT;
  const width = BUFFER_WIDTH / scale;
  const ground = game.track.groundY;
  const camera = game.position.x - width * 0.20;
  const cameraY = Math.min(0, game.position.y - 95);
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  drawBackdrop(ctx, width, ground, camera, cameraY, game.elapsedSeconds);
  ctx.save();
  ctx.translate(-camera, -cameraY);
  drawTerrain(ctx, game.track, camera, width);

  for (const platform of game.track.platforms ?? []) {
    if (platform.x + platform.width < camera || platform.x > camera + width) continue;
    drawPlatform(ctx, platform, game.track);
  }

  for (const [index, obstacle] of game.track.obstacles.entries()) {
    if (obstacle.x + obstacle.width < camera || obstacle.x > camera + width) continue;
    const { top, bottom } = getObstacleBounds(game.track, obstacle, game.elapsedSeconds);
    const removedAt = game.removedObstacles.get(index);
    if (removedAt === undefined) {
      drawObstacle(ctx, obstacle, top, bottom);
      continue;
    }
    const age = game.elapsedSeconds - removedAt;
    if (age >= 0.6) continue;
    const progress = age / 0.6;
    const height = bottom - top;
    const size = Math.min(obstacle.width, height) * 0.12;
    ctx.save();
    ctx.fillStyle = itemStyles.build.color;
    ctx.globalAlpha = 1 - progress;
    for (let i = 0; i < 12; i++) {
      const column = (i % 4 + 0.5) / 4 + (i * 7 % 5 - 2) * 0.06 * progress;
      const row = (Math.floor(i / 4) + 0.25 + i * 3 % 7 / 14) / 3;
      const x = obstacle.x + column * (obstacle.width - size);
      const y = top + (row + (1 - row) * progress ** 2) * (height - size);
      ctx.fillRect(x, y, size, size);
    }
    ctx.restore();
  }

  const snapshot = getSnapshot(game);
  for (const item of game.pickups) {
    if (item.x < camera - 22 || item.x > camera + width + 22) continue;
    const dx = item.x - game.position.x;
    const dy = item.y - (game.position.y - PLAYER_HEIGHT / 2);
    if (game.magnetSeconds > 0 && Math.hypot(dx, dy) <= MAGNET_RANGE) {
      ctx.beginPath();
      ctx.moveTo(game.position.x, game.position.y - PLAYER_HEIGHT / 2);
      ctx.quadraticCurveTo(game.position.x + dx / 2, item.y - 24, item.x, item.y);
      ctx.strokeStyle = '#72b8ffbd';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawPickup(ctx, item);
  }
  const frame = getAgentFrame(game);
  const nodes = game.track.nodes.filter(node => node.x + 70 >= camera && node.x - 70 <= camera + width &&
    (node.x >= game.position.x - 25 || node === snapshot.linkedNode));
  drawAirEffects(ctx, game, snapshot, frame);
  drawAirLink(ctx, game, snapshot, frame.handWorld);
  for (const node of nodes) drawIdeNode(ctx, node, snapshot);
  drawAgent(ctx, game, frame);

  const age = Math.max(0, 1.45 - (game.feedbackUntil - snapshot.elapsedSeconds));
  drawWorldFeedback(ctx, snapshot, frame, age);
  ctx.restore();
  if (!snapshot.linkedNode) {
    const fade = Math.min(1, (game.elapsedSeconds - game.lastUnlinkAt) / 1.5);
    ctx.save();
    ctx.fillStyle = '#02181d';
    ctx.globalAlpha = 0.24 * fade * fade * (3 - 2 * fade);
    ctx.fillRect(0, 0, width, VIEW_HEIGHT);
    ctx.restore();
  }
  drawScreenFeedback(ctx, width, snapshot, age);
  drawFinalStretch(ctx, game, snapshot, camera, cameraY, width, reducedMotion);

  const refill = snapshot.effect === 'refill' && game.tokenGain > 0 && age < 0.85
    ? `+${Math.round(game.tokenGain * 10) / 10}`
    : null;
  ctx.save();
  ctx.translate(-camera, -cameraY);
  drawAirLabels(ctx, game, snapshot, nodes, camera, cameraY, width, refill);
  ctx.restore();
  ctx.restore();
}

export function mountAttractMode(canvas: HTMLCanvasElement): () => void {
  const document = canvas.ownerDocument;
  const view = document.defaultView;
  if (!view) return () => undefined;

  const motionPreference = view.matchMedia('(prefers-reduced-motion: reduce)');
  let game = createGame(soloTrack);
  let frameId: number | null = null;
  let lastFrame = 0;
  let accumulator = 0;
  let destroyed = false;

  canvas.width = BUFFER_WIDTH;
  canvas.height = BUFFER_HEIGHT;

  function draw(): void {
    drawGame(canvas, game);
  }

  function frame(time: number): void {
    frameId = null;
    if (destroyed || document.hidden || motionPreference.matches) return;

    if (lastFrame) accumulator += Math.min((time - lastFrame) / 1000, 0.1);
    lastFrame = time;
    while (accumulator >= ATTRACT_STEP_SECONDS) {
      stepAttractGame(game);
      accumulator -= ATTRACT_STEP_SECONDS;
      if (game.result) game = createGame(soloTrack);
    }

    draw();
    frameId = view!.requestAnimationFrame(frame);
  }

  function stop(): void {
    if (frameId !== null) view!.cancelAnimationFrame(frameId);
    frameId = null;
    lastFrame = 0;
    accumulator = 0;
  }

  function syncPlayback(): void {
    stop();
    draw();
    if (!destroyed && !document.hidden && !motionPreference.matches) {
      frameId = view!.requestAnimationFrame(frame);
    }
  }

  document.addEventListener('visibilitychange', syncPlayback);
  motionPreference.addEventListener('change', syncPlayback);
  syncPlayback();

  return () => {
    destroyed = true;
    stop();
    document.removeEventListener('visibilitychange', syncPlayback);
    motionPreference.removeEventListener('change', syncPlayback);
  };
}

export function mountGame(
  canvas: HTMLCanvasElement,
  track: GameTrack,
  onUpdate?: (game: Game, paused: boolean) => void,
  agent: AgentId = 'gpt',
): { game: Game; start: () => void; destroy: () => void } {
  const game = createGame(track, agent);
  const pressedPointers = new Set<number>();
  let spacePressed = false;
  let paused = true;
  let lastFrame = 0;
  let accumulator = 0;
  let frameId = 0;
  const motionPreference = window.matchMedia?.('(prefers-reduced-motion: reduce)');

  function syncHold(): void {
    setHold(game, !paused && (pressedPointers.size > 0 || spacePressed));
  }

  function onPointerDown(event: PointerEvent): void {
    if (game.result) return;
    if (paused) {
      paused = false;
      lastFrame = 0;
    }
    canvas.setPointerCapture(event.pointerId);
    pressedPointers.add(event.pointerId);
    syncHold();
    event.preventDefault();
  }

  function onPointerEnd(event: PointerEvent): void {
    pressedPointers.delete(event.pointerId);
    syncHold();
  }

  function onPointerCancel(event: PointerEvent): void {
    pressedPointers.delete(event.pointerId);
    pause();
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.code !== 'Space' || event.repeat || event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    if (paused) {
      paused = false;
      lastFrame = 0;
    }
    spacePressed = true;
    syncHold();
  }

  function onKeyUp(event: KeyboardEvent): void {
    if (event.code !== 'Space' || !spacePressed) return;
    event.preventDefault();
    spacePressed = false;
    syncHold();
  }

  function pause(): void {
    if (paused) return;
    pressedPointers.clear();
    spacePressed = false;
    setHold(game, false, false);
    paused = true;
    accumulator = 0;
  }

  function onVisibilityChange(): void {
    if (document.hidden) pause();
  }

  function frame(time: number): void {
    if (!paused && lastFrame) {
      accumulator += (time - lastFrame) / 1000;
      while (accumulator >= STEP_SECONDS && !game.result) {
        step(game, STEP_SECONDS);
        accumulator -= STEP_SECONDS;
      }
    }
    lastFrame = time;
    drawGame(canvas, game, motionPreference?.matches ?? false);
    onUpdate?.(game, paused);
    if (game.result) return;
    frameId = requestAnimationFrame(frame);
  }

  const previousTouchAction = canvas.style.touchAction;
  canvas.style.touchAction = 'none';
  canvas.width = BUFFER_WIDTH;
  canvas.height = BUFFER_HEIGHT;
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerEnd);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('lostpointercapture', onPointerEnd);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', onVisibilityChange);
  frameId = requestAnimationFrame(frame);

  return {
    game,
    start: () => { paused = false; lastFrame = 0; },
    destroy: () => {
      cancelAnimationFrame(frameId);
      pause();
      canvas.style.touchAction = previousTouchAction;
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerEnd);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('lostpointercapture', onPointerEnd);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', pause);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    },
  };
}
