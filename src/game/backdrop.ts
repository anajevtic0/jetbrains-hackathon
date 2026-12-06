const TILE_WIDTH = 1440;
const TILE_HEIGHT = 420;
export const backdropGround = 352;

interface BackdropLayer {
  tile: HTMLCanvasElement;
  scrollX: number;
  scrollY: number;
  lamps: readonly { x: number; y: number }[];
}

let layers: readonly BackdropLayer[] | undefined;

function makeLayer(
  document: Document, scrollX: number, scrollY: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
  lamps: BackdropLayer['lamps'] = [],
): BackdropLayer {
  const tile = document.createElement('canvas');
  tile.width = TILE_WIDTH;
  tile.height = TILE_HEIGHT;
  paint(tile.getContext('2d')!);
  return { tile, scrollX, scrollY, lamps };
}

function paintSky(ctx: CanvasRenderingContext2D, sky: string): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, TILE_HEIGHT);
  gradient.addColorStop(0, sky);
  gradient.addColorStop(0.42, '#0d2227');
  gradient.addColorStop(0.72, '#1b3836');
  gradient.addColorStop(1, '#102629');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, TILE_WIDTH, TILE_HEIGHT);

  for (const [x, y, radius] of [[215, 175, 198], [670, 222, 270], [1160, 170, 240]]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.28);
    const haze = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    haze.addColorStop(0, '#4a75622b');
    haze.addColorStop(1, '#4a756200');
    ctx.fillStyle = haze;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }

  ctx.fillStyle = '#345653';
  for (let i = 0; i < 48; i++) {
    ctx.fillRect(6 + (i * 137 + i * i * 11) % (TILE_WIDTH - 12), 10 + i * 43 % 119, 2, 1);
  }
}

function paintDistance(ctx: CanvasRenderingContext2D): void {
  const ridge = [
    [0, 233], [97, 220], [189, 171], [279, 214], [380, 229], [475, 199],
    [548, 221], [636, 233], [742, 210], [858, 163], [954, 202],
    [1038, 223], [1122, 214], [1226, 180], [1346, 217], [TILE_WIDTH, 233],
  ];
  ctx.fillStyle = '#182f32';
  ctx.strokeStyle = '#2a4b48';
  ctx.beginPath();
  ctx.moveTo(0, 233);
  for (const [x, y] of ridge.slice(1)) ctx.lineTo(x, y);
  ctx.stroke();
  ctx.lineTo(TILE_WIDTH, 324);
  ctx.lineTo(0, 324);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#284541';
  ctx.beginPath();
  for (let i = 1; i < ridge.length - 1; i++) {
    const [x, y] = ridge[i];
    ctx.moveTo(x, y);
    ctx.lineTo(x + 34, 274);
    ctx.lineTo(ridge[i + 1][0], ridge[i + 1][1]);
  }
  for (const band of [0.35, 0.7]) {
    ridge.forEach(([x, y], index) => {
      const lineY = y + (274 - y) * band;
      if (index === 0) ctx.moveTo(x, lineY);
      else ctx.lineTo(x, lineY);
    });
  }
  ctx.stroke();

  for (let i = 0; i < 29; i++) {
    const x = 8 + i * 49 + i * 13 % 11;
    const y = 239 + i * i * 31 % 58;
    const width = 14 + i * 23 % 22;
    ctx.fillStyle = '#1b3739';
    ctx.fillRect(x, y + 6, width, 337 - y);
    ctx.fillRect(x + 3, y, width - 8, 6);
    ctx.fillStyle = '#31504a';
    ctx.fillRect(x + 6, y + 13, 2, 4);
    ctx.fillRect(x + width - 8, y + 23, 2, 3);
  }
}

const industrialLamps = [{ x: 254, y: 109 }, { x: 780, y: 127 }, { x: 1253, y: 120 }];

function paintIndustry(ctx: CanvasRenderingContext2D): void {
  const towers = [
    [26, 252, 47], [97, 194, 56], [230, 121, 64], [307, 182, 56], [378, 251, 87],
    [497, 213, 56], [573, 155, 65], [660, 226, 55], [752, 139, 71], [842, 191, 56],
    [914, 250, 69], [1012, 188, 55], [1099, 169, 74], [1228, 132, 72], [1312, 215, 65],
  ];

  for (const [x, y, width] of [[130, 252, 255], [542, 235, 221], [884, 270, 265], [1151, 225, 144]]) {
    ctx.fillStyle = '#172e32';
    ctx.fillRect(x, y, width, 9);
    for (let pier = x + 20; pier < x + width; pier += 52) {
      ctx.fillRect(pier, y + 8, 6, 102);
      ctx.beginPath();
      ctx.moveTo(pier + 6, y + 22);
      ctx.lineTo(pier + 6, y + 8);
      ctx.lineTo(pier + 22, y + 8);
      ctx.fill();
    }
    ctx.fillStyle = '#2d4944';
    ctx.fillRect(x, y, width, 2);
  }

  for (const [index, [x, y, width]] of towers.entries()) {
    ctx.fillStyle = '#132b30';
    ctx.fillRect(x, y + 8, width, TILE_HEIGHT - y - 8);
    ctx.fillRect(x + 8, y, width - 19, 8);
    ctx.fillStyle = '#1b393b';
    ctx.fillRect(x + 5, y + 12, 3, 160);
    ctx.fillStyle = '#0e2428';
    ctx.fillRect(x + width - 12, y + 12, 12, TILE_HEIGHT - y - 12);
    ctx.fillStyle = '#445347';
    for (let row = 18; row < 120; row += 14) {
      for (let col = 15; col < width - 15; col += 9) {
        if ((row * 7 + col + index * 13) % 11 < 4) ctx.fillRect(x + col, y + row, 3, 5);
      }
    }
  }

  ctx.fillStyle = '#294640';
  for (const { x, y } of industrialLamps) ctx.fillRect(x, y, 2, 14);
}

function paintNear(ctx: CanvasRenderingContext2D): void {
  const buildings = [
    [13, 298, 99], [140, 261, 64], [292, 315, 140], [461, 236, 81], [580, 291, 88],
    [705, 324, 116], [869, 270, 77], [968, 309, 92], [1131, 254, 79], [1303, 286, 107],
  ];
  for (const [x, y, width] of buildings) {
    ctx.fillStyle = '#0d2227';
    ctx.fillRect(x, y + 9, width, TILE_HEIGHT - y - 9);
    ctx.fillRect(x + 9, y, width - 23, 10);
    ctx.fillStyle = '#1b3538';
    ctx.fillRect(x + 5, y + 12, width - 10, 2);
    ctx.fillRect(x + width - 17, y + 22, 3, 93);
    ctx.fillRect(x + width - 31, y + 22, 17, 3);
    ctx.fillStyle = '#3d4738';
    ctx.fillRect(x + 14, y + 29, 5, 9);
    ctx.fillRect(x + 23, y + 29, 5, 9);
  }
}

export function getBackdropLayers(document: Document, sky: string): readonly BackdropLayer[] {
  return layers ??= [
    makeLayer(document, 0.045, 0, ctx => paintSky(ctx, sky)),
    makeLayer(document, 0.17, 0.12, paintDistance),
    makeLayer(document, 0.36, 0.26, paintIndustry, industrialLamps),
    makeLayer(document, 0.64, 0.42, paintNear),
  ];
}
