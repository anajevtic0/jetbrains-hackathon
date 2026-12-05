import { agents, createGame, getSnapshot, idePowers, PLAYER_HEIGHT, setHold, step, type AgentId, type Game, type GameTrack, type IdeName } from './engine';

const STEP_SECONDS = 1 / 120;
const VIEW_HEIGHT = 420;

const iconPaths = {
  PyCharm: 'pycharm.svg',
  CLion: 'clion.svg',
  'IntelliJ IDEA': 'intellij-idea.svg',
} satisfies Record<IdeName, string>;

const icons = new Map<IdeName, HTMLImageElement>();

function getIcon(name: IdeName): HTMLImageElement {
  const loaded = icons.get(name);
  if (loaded) return loaded;
  const icon = new Image();
  icon.src = `./icons/${iconPaths[name]}`;
  icons.set(name, icon);
  return icon;
}

const code = [
  ['export', ' function compile(project) {'],
  ['  const', ' agent = air.connect(project);'],
  ['  if', ' (agent.isReady()) {'],
  ['    await', ' agent.run();'],
  ['  }', ''],
  ['  return', ' project.build();'],
  ['}', ''],
  ['//', ' TODO: clear the next breakpoint'],
];

function drawEditor(ctx: CanvasRenderingContext2D, width: number, ground: number, camera: number): void {
  const background = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  const sector = Math.floor((camera + width * 0.23) / 3670) % 3;
  const palette = ['#262051', '#173f45', '#42254e'];
  background.addColorStop(0, '#11152c');
  background.addColorStop(1, palette[sector]);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, VIEW_HEIGHT);

  for (const [layer, velocity] of [0.2, 0.46].entries()) {
    const spacing = 132;
    const offset = camera * velocity;
    const first = Math.floor(offset / spacing);
    const skyline = ['#9294ff22', '#668bdf25'][layer];
    for (let i = first - 1; i < first + width / spacing + 2; i++) {
      const x = i * spacing - offset;
      const height = 45 + ((i * i * 31 + layer * 52) % 105);
      const y = ground - height;
      ctx.fillStyle = skyline;
      ctx.beginPath();
      ctx.moveTo(x, ground);
      ctx.lineTo(x, y + 25);
      ctx.lineTo(x + 28, y);
      ctx.lineTo(x + 102, y);
      ctx.lineTo(x + 116, y + 16);
      ctx.lineTo(x + 116, ground);
      ctx.fill();
      ctx.fillStyle = '#78dbff35';
      for (let row = y + 30; row < ground - 9; row += 13) {
        ctx.fillRect(x + 23, row, 35 + (i * i % 43), 2);
      }
    }
  }

  ctx.fillStyle = '#1f2433';
  ctx.fillRect(0, 0, width, 31);
  ctx.fillStyle = '#242a3a';
  ctx.fillRect(0, 0, 36, ground);
  ctx.fillStyle = '#555f7b';
  ctx.font = '12px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('TS   agent.ts', 50, 20);
  ctx.fillStyle = '#9a86ff';
  ctx.fillRect(42, 29, 112, 2);

  const tile = 365;
  const parallax = camera * 0.24;
  for (let x = 52 - (parallax % tile); x < width; x += tile) {
    code.forEach(([keyword, line], index) => {
      const y = 62 + index * 34;
      ctx.font = '12px ui-monospace, monospace';
      ctx.fillStyle = '#887da8';
      ctx.fillText(keyword, x, y);
      ctx.fillStyle = '#5d6985';
      ctx.fillText(line, x + ctx.measureText(keyword).width, y);
    });
  }

  ctx.fillStyle = '#272d3e';
  ctx.fillRect(0, 31, 36, ground - 31);
  ctx.textAlign = 'center';
  ctx.font = '11px ui-monospace, monospace';
  ctx.fillStyle = '#7c87a3';
  code.forEach((_, index) => ctx.fillText(String(index + 1).padStart(2, '0'), 18, 62 + index * 34));

  ctx.fillStyle = '#10141f';
  ctx.fillRect(0, ground, width, VIEW_HEIGHT - ground);
  ctx.fillStyle = '#a898ff';
  ctx.fillRect(0, ground, width, 2);
  ctx.fillStyle = '#2b3350';
  for (let x = -(camera % 28); x < width; x += 28) {
    ctx.fillRect(x, ground + 16, 14, 2);
  }
}

function drawAgent(ctx: CanvasRenderingContext2D, game: Game): void {
  const { x, y } = game.position;
  const stride = game.position.x / 18;
  const color = agents[game.agent].color;
  const inAir = !game.grounded;
  ctx.save();
  ctx.translate(x, y);

  if (game.turboSeconds > 0) {
    ctx.strokeStyle = '#ffd289';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const offset = (game.position.x + i * 17) % 90;
      ctx.beginPath();
      ctx.moveTo(-24 - offset, -8 - i * 7);
      ctx.lineTo(-39 - offset, -8 - i * 7);
      ctx.stroke();
    }
  }
  if (game.shield) {
    ctx.strokeStyle = '#60e4db';
    ctx.fillStyle = '#60e4db20';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -25, 24, 31, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  const bob = game.elapsedSeconds && !inAir ? Math.abs(Math.sin(stride)) * 3 : 0;
  const limb = (ink: string, width: number, points: number[][]) => {
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    points.forEach(([px, py], index) => index ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
    ctx.stroke();
  };

  for (const side of [-1, 1]) {
    const swing = Math.sin(stride) * side;
    const footX = inAir ? side * 10 : swing * 16;
    const footY = inAir ? -9 - side * 4 : -2 - Math.max(0, Math.cos(stride) * side) * 11;
    limb(side > 0 ? '#dce7ff' : '#7083a9', 5, [[-3, -20 + bob], [footX + 6, footY - 10], [footX, footY], [footX + 5, footY]]);
    const handX = inAir ? 12 * side : -13 * swing;
    limb(side > 0 ? color : '#667397', 4.5, [[1, -31 + bob], [handX - 5, -22 + bob], [handX + 4, -25 + bob]]);
  }

  ctx.translate(0, bob);
  ctx.fillStyle = '#303c59';
  ctx.fillRect(-16, -36, 10, 17);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-8, -36);
  ctx.lineTo(7, -36);
  ctx.lineTo(5, -23);
  ctx.lineTo(-5, -19);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#edf3ff';
  ctx.beginPath();
  ctx.roundRect(-6, -53, 24, 17, 5);
  ctx.fill();
  ctx.fillStyle = '#12182c';
  ctx.beginPath();
  ctx.roundRect(3, -50, 14, 10, 4);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillRect(10, -47, 5, 3);
  ctx.fillRect(-14, -32, 4, 7);
  ctx.restore();
}

export function drawGame(canvas: HTMLCanvasElement, game: Game): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D nije dostupan.');

  const scale = canvas.height / VIEW_HEIGHT;
  const width = canvas.width / scale;
  const ground = game.track.groundY;
  const camera = game.position.x - width * 0.23;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  drawEditor(ctx, width, ground, camera);
  ctx.translate(-camera, 0);

  for (const platform of game.track.platforms ?? []) {
    if (platform.x + platform.width < camera || platform.x > camera + width) continue;
    ctx.fillStyle = '#253c59';
    ctx.fillRect(platform.x, platform.y, platform.width, 10);
    ctx.fillStyle = '#7cdfec';
    ctx.fillRect(platform.x, platform.y, platform.width, 3);
    for (let x = platform.x + 6; x < platform.x + platform.width - 10; x += 19) {
      ctx.fillRect(x, platform.y + 5, 9, 2);
    }
  }

  for (const obstacle of game.track.obstacles) {
    if (obstacle.x + obstacle.width < camera || obstacle.x > camera + width) continue;
    const y = ground - obstacle.height;
    ctx.fillStyle = '#fe7e99';
    if (!obstacle.kind || obstacle.kind === 'spikes') {
      const count = Math.ceil(obstacle.width / 24);
      const spikeWidth = obstacle.width / count;
      for (let i = 0; i < count; i++) {
        const left = obstacle.x + i * spikeWidth;
        ctx.beginPath();
        ctx.moveTo(left, ground);
        ctx.lineTo(left + spikeWidth / 2, y);
        ctx.lineTo(left + spikeWidth, ground);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = obstacle.kind === 'bug' ? '#77378e' : '#703348';
      ctx.beginPath();
      ctx.roundRect(obstacle.x, y, obstacle.width, obstacle.height, 5);
      ctx.fill();
      ctx.fillStyle = '#ff93aa';
      ctx.fillRect(obstacle.x, y, obstacle.width, 3);
      ctx.textAlign = 'center';
      ctx.font = 'bold 13px ui-monospace, monospace';
      ctx.fillText(obstacle.kind === 'bug' ? 'BUG' : '!', obstacle.x + obstacle.width / 2, y + 23);
    }
  }

  const snapshot = getSnapshot(game);
  if (snapshot.linkedNode) {
    const node = snapshot.linkedNode;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(node.x, node.y);
    ctx.lineTo(game.position.x, game.position.y - PLAYER_HEIGHT / 2);
    ctx.strokeStyle = '#55c3ff44';
    ctx.lineWidth = 12;
    ctx.stroke();
    ctx.strokeStyle = '#6dcaff';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = '#e0faff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  for (const node of game.track.nodes) {
    if (node.x + 70 < camera || node.x - 70 > camera + width) continue;
    if (node.x < game.position.x - 25 && snapshot.linkedNode !== node) continue;
    const { initials, color, label } = idePowers[node.name];
    const active = node === snapshot.nextNode || node === snapshot.linkedNode;
    ctx.globalAlpha = active ? 1 : 0.45;
    ctx.fillStyle = '#171c2a';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(node.x - 24, node.y - 24, 48, 48, 10);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px system-ui';
    ctx.fillStyle = color;
    ctx.globalAlpha = 1;
    const icon = getIcon(node.name);
    if (icon.complete && icon.naturalWidth) ctx.drawImage(icon, node.x - 20, node.y - 20, 40, 40);
    else ctx.fillText(initials, node.x, node.y + 7);
    ctx.font = 'bold 15px system-ui';
    ctx.fillStyle = '#f0edff';
    ctx.fillText(node.name, node.x, node.y - 37);
    ctx.font = '13px system-ui';
    ctx.fillStyle = color;
    ctx.fillText(label, node.x, node.y + 44);
    ctx.globalAlpha = 1;
  }

  drawAgent(ctx, game);
  ctx.translate(camera, 0);
  if (snapshot.effect === 'damage') {
    const alpha = Math.min(0.85, (game.feedbackUntil - game.elapsedSeconds) * 0.7);
    const vignette = ctx.createRadialGradient(width / 2, VIEW_HEIGHT / 2, Math.min(width, VIEW_HEIGHT) * 0.27,
      width / 2, VIEW_HEIGHT / 2, Math.hypot(width / 2, VIEW_HEIGHT / 2));
    vignette.addColorStop(0, '#ff174b00');
    vignette.addColorStop(1, `rgba(255, 23, 75, ${alpha})`);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, VIEW_HEIGHT);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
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
    setHold(game, false);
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
    drawGame(canvas, game);
    onUpdate?.(game, paused);
    if (game.result) return;
    frameId = requestAnimationFrame(frame);
  }

  const previousTouchAction = canvas.style.touchAction;
  canvas.style.touchAction = 'none';
  const resize = new ResizeObserver(() => {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    drawGame(canvas, game);
  });
  resize.observe(canvas);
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
      resize.disconnect();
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
