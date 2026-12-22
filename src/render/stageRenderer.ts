import {
  STAGE_FLOOR_SCREEN_Y,
  STAGE_MAX_X,
  STAGE_MIN_X,
  STAGE_WIDTH,
  VIEWPORT_HEIGHT,
  VIEWPORT_WIDTH,
} from '@engine/core/constants';
import { fromFixed } from '@engine/math/fixed';

interface StarPoint {
  x: number;
  y: number;
  size: number;
  phase: number;
  tint: string;
}

const STARS: StarPoint[] = Array.from({ length: 56 }, (_, i) => {
  // Deterministic procedural starfield so it's steady and clean.
  const s1 = ((i * 1103515245 + 12345) >>> 0) % 1000;
  const s2 = ((i * 214013 + 2531011) >>> 0) % 1000;
  return {
    x: Math.floor((s1 / 1000) * 760),
    y: Math.floor(14 + (s2 / 1000) * 140),
    size: i % 5 === 0 ? 2 : 1,
    phase: i * 0.7,
    tint: i % 7 === 0 ? '#fde68a' : i % 4 === 0 ? '#a5f3fc' : '#e2e8f0',
  };
});

/**
 * Renders the pixel-art Honkai: Star Rail stage: "星穹站台 · 黄金的时刻 (Astral Express Deck)".
 */
export function renderStage(
  ctx: CanvasRenderingContext2D,
  camX: number,
  camY: number,
  frame: number,
  dimFactor: number,
): void {
  const floorY = STAGE_FLOOR_SCREEN_Y - camY;
  const stageW = fromFixed(STAGE_WIDTH);

  // 1. Deep cosmic night gradient sky.
  const skyGrad = ctx.createLinearGradient(0, 0, 0, floorY);
  skyGrad.addColorStop(0, '#070c1a');
  skyGrad.addColorStop(0.45, '#101c36');
  skyGrad.addColorStop(0.82, '#1b2c4e');
  skyGrad.addColorStop(1, '#263a5e');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

  // 2. Twinkling pixel stars (slow parallax 0.15x).
  const starOffset = Math.round(camX * 0.15);
  for (const star of STARS) {
    const twinkle = 0.45 + 0.55 * Math.sin(frame * 0.05 + star.phase);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = star.tint;
    const sx = ((star.x - starOffset) % 720 + 720) % 720 - 40;
    ctx.fillRect(sx, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;

  // 3. Distant glowing nebula / golden astral moon arc (0.2x parallax).
  const moonX = Math.round(455 - camX * 0.2);
  const moonY = 92;
  ctx.fillStyle = 'rgba(78, 242, 200, 0.08)';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(253, 224, 71, 0.12)';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 22, 0, Math.PI * 2);
  ctx.fill();
  // Crescent shadow cutout
  ctx.fillStyle = '#11203d';
  ctx.beginPath();
  ctx.arc(moonX + 8, moonY - 4, 19, 0, Math.PI * 2);
  ctx.fill();

  // 4. Distant Penacony / Star Rail Art Deco skyline silhouettes (0.35x parallax).
  const cityShift = Math.round(camX * 0.35);
  const towers = [
    { x: 30, w: 46, h: 120 },
    { x: 88, w: 34, h: 86 },
    { x: 138, w: 58, h: 148 },
    { x: 214, w: 42, h: 102 },
    { x: 274, w: 66, h: 162 },
    { x: 364, w: 40, h: 98 },
    { x: 424, w: 54, h: 140 },
    { x: 498, w: 48, h: 112 },
    { x: 564, w: 62, h: 154 },
    { x: 644, w: 44, h: 108 },
    { x: 706, w: 58, h: 136 },
  ];
  for (const t of towers) {
    const tx = t.x - cityShift;
    const ty = floorY - t.h - 24;
    ctx.fillStyle = '#0e192e';
    ctx.fillRect(tx, ty, t.w, t.h + 24);
    // Art Deco gold spire & trim
    ctx.fillStyle = '#1e3557';
    ctx.fillRect(tx + 2, ty + 2, t.w - 4, 4);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.fillRect(tx + Math.floor(t.w / 2) - 1, ty - 14, 2, 14);
    // Lit pixel windows
    ctx.fillStyle = 'rgba(125, 211, 252, 0.35)';
    for (let wy = ty + 14; wy < floorY - 34; wy += 12) {
      for (let wx = tx + 6; wx < tx + t.w - 8; wx += 10) {
        if ((wx + wy) % 3 !== 0) {
          ctx.fillRect(wx, wy, 4, 5);
        }
      }
    }
  }

  // 5. Luminous Golden Astral Rail track sweeping across mid-ground (0.55x parallax).
  const railY = floorY - 46;
  ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
  ctx.fillRect(0, railY - 4, VIEWPORT_WIDTH, 10);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(0, railY, VIEWPORT_WIDTH, 2);
  ctx.fillStyle = '#4ef2c8';
  ctx.fillRect(0, railY + 3, VIEWPORT_WIDTH, 1);

  // Moving luminous Starlight Express streak on the rail!
  const trainX = ((frame * 3) % 1100) - 220;
  ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
  ctx.fillRect(trainX, railY - 5, 68, 4);
  ctx.fillStyle = 'rgba(78, 242, 200, 0.55)';
  ctx.fillRect(trainX - 38, railY - 4, 38, 2);

  // 6. Mid-ground station pillars & balustrade (0.8x parallax).
  const pillarShift = Math.round(camX * 0.8);
  ctx.fillStyle = '#14233b';
  ctx.fillRect(0, floorY - 22, VIEWPORT_WIDTH, 22);
  ctx.fillStyle = '#2d4b73';
  ctx.fillRect(0, floorY - 22, VIEWPORT_WIDTH, 2);
  ctx.fillStyle = 'rgba(78, 242, 200, 0.4)';
  ctx.fillRect(0, floorY - 19, VIEWPORT_WIDTH, 1);

  for (let px = 40; px <= stageW; px += 160) {
    const sx = px - pillarShift;
    ctx.fillStyle = '#182b47';
    ctx.fillRect(sx - 10, floorY - 68, 20, 68);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(sx - 2, floorY - 56, 4, 28);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(sx - 12, floorY - 70, 24, 3);
  }

  // 7. Arena Platform Deck (1.0x world-locked so fighter footwork is crystal clear!).
  const deckGrad = ctx.createLinearGradient(0, floorY, 0, VIEWPORT_HEIGHT);
  deckGrad.addColorStop(0, '#1e324d');
  deckGrad.addColorStop(0.2, '#142238');
  deckGrad.addColorStop(1, '#09101f');
  ctx.fillStyle = deckGrad;
  ctx.fillRect(0, floorY, VIEWPORT_WIDTH, VIEWPORT_HEIGHT - floorY);

  // Top luminous arena border line
  ctx.fillStyle = '#67e8f9';
  ctx.fillRect(0, floorY, VIEWPORT_WIDTH, 2);
  ctx.fillStyle = 'rgba(78, 242, 200, 0.25)';
  ctx.fillRect(0, floorY + 2, VIEWPORT_WIDTH, 4);

  // World-locked floor tiles & perspective grid lines (great spacing landmarks for footsies!).
  for (let wx = 0; wx <= stageW; wx += 48) {
    const sx = Math.round(wx - camX);
    const bottomSx = Math.round(sx + (sx - VIEWPORT_WIDTH * 0.5) * 0.28);
    ctx.strokeStyle = wx % 192 === 0 ? 'rgba(251, 191, 36, 0.28)' : 'rgba(103, 232, 249, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, floorY + 2);
    ctx.lineTo(bottomSx, VIEWPORT_HEIGHT);
    ctx.stroke();
  }
  // Horizontal floor bands
  ctx.fillStyle = 'rgba(103, 232, 249, 0.12)';
  ctx.fillRect(0, floorY + 14, VIEWPORT_WIDTH, 1);
  ctx.fillRect(0, floorY + 32, VIEWPORT_WIDTH, 1);

  // Stage corner energy beacons (STAGE_MIN_X / STAGE_MAX_X).
  const leftWall = Math.round(fromFixed(STAGE_MIN_X) - camX);
  const rightWall = Math.round(fromFixed(STAGE_MAX_X) - camX);
  for (const wallX of [leftWall - 14, rightWall + 14]) {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.fillRect(wallX - 2, floorY - 96, 4, 96);
    ctx.fillStyle = 'rgba(78, 242, 200, 0.25)';
    ctx.fillRect(wallX - 5, floorY - 96, 10, 96);
  }

  // Ambient floating golden-teal firefly motes
  for (let i = 0; i < 14; i++) {
    const mx = ((i * 73 + Math.floor(frame * 0.4)) % 680) - 20;
    const my = floorY - 22 - ((i * 41) % 130) + Math.round(Math.sin(frame * 0.04 + i) * 6);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(78, 242, 200, 0.55)' : 'rgba(253, 224, 71, 0.5)';
    ctx.fillRect(mx, my, 2, 2);
  }

  // Optional dim overlay during Ultimate Super Flash.
  if (dimFactor > 0) {
    ctx.fillStyle = `rgba(4, 7, 16, ${dimFactor})`;
    ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
  }
}
