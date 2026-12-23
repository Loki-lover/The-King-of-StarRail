import { fromFixed, toFixed } from '@engine/math/fixed';
import {
  type BouncePadDef,
  getStageGroundY,
  type PlatformDef,
  type StageDef,
} from '@engine/types/stage';
import type { FighterState } from '@engine/types/state';

/**
 * Pixel-Exact Architectural Terrain Renderer for 3× Panoramic Stages (2160×520):
 * Draws background-matched foreground architecture directly from `StageDef` terrain geometry:
 * - Stepped marble plazas & grand staircases (Penacony) / armored cargo decks & hazard ramps (Herta)
 * - 10 distinct architectural walkable structures anchored with columns, arches, marquee lights,
 *   live ticking clock faces, stacked interstellar cargo modules, overhead gantry trusses, and
 *   holographic bridges — zero generic floating slabs!
 * - Interactive thematic bounce pads (Dream Bubbles / Anti-Grav Jump Pads).
 */
export function renderStageTerrain(
  ctx: CanvasRenderingContext2D,
  stage: StageDef,
  fighters: readonly [FighterState, FighterState],
  camX: number,
  camY: number,
  frame: number,
  visLeft: number,
  visRight: number,
): void {
  const isPenacony = stage.platformStyle === 'penacony_gold';

  // 1. Background structural supports, zone landmarks & balustrades behind fighters
  if (isPenacony) {
    drawPenaconyBackProps(ctx, stage, camX, camY, frame, visLeft, visRight);
  } else {
    drawHertaBackProps(ctx, stage, camX, camY, frame, visLeft, visRight);
  }

  // 2. Architectural walkable structures (columns, arches, crates, canopies, trusses, decks)
  for (const plat of stage.platforms) {
    const px = fromFixed(plat.x);
    const pw = fromFixed(plat.width);
    if (px + pw < visLeft - 48 || px > visRight + 48) continue;
    const occupied = fighters.some((f) => f.standingPlatformId === plat.id);
    drawArchitecturalPlatform(ctx, stage, plat, occupied, camX, camY, frame);
  }

  // 3. Continuous walkable ground terrain (terraces, staircases, sloped boarding ramps)
  drawGroundTerrain(ctx, stage, camX, camY, frame, visLeft, visRight);

  // 4. Interactive stage bounce pads (Dream Bubbles / Anti-Grav Jump Pads)
  for (const pad of stage.bouncePads) {
    const bx = fromFixed(pad.x);
    if (bx < visLeft - 60 || bx > visRight + 60) continue;
    drawBouncePad(ctx, stage, pad, camX, camY, frame);
  }
}

// ============================================================================
// 1. CONTINUOUS GROUND TERRAIN (TERRACES, GRAND STAIRS & HYDRAULIC RAMPS)
// ============================================================================

function drawGroundTerrain(
  ctx: CanvasRenderingContext2D,
  stage: StageDef,
  camX: number,
  camY: number,
  frame: number,
  visLeft: number,
  visRight: number,
): void {
  const isPenacony = stage.platformStyle === 'penacony_gold';
  const floorY = stage.floorImageY;
  const bottomY = Math.round(stage.height - camY) + 120;
  const pts = stage.groundProfile;
  if (pts.length < 2) return;

  // Fill deep solid foundation body under the walkable contour
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(Math.round(fromFixed(pts[0]!.x) - camX) - 20, bottomY);
  for (const pt of pts) {
    ctx.lineTo(Math.round(fromFixed(pt.x) - camX), Math.round(floorY - fromFixed(pt.y) - camY));
  }
  ctx.lineTo(Math.round(fromFixed(pts[pts.length - 1]!.x) - camX) + 20, bottomY);
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(0, floorY - 60 - camY, 0, floorY + 70 - camY);
  if (isPenacony) {
    bodyGrad.addColorStop(0, '#1f2842');
    bodyGrad.addColorStop(0.45, '#13192e');
    bodyGrad.addColorStop(1, '#090d1b');
  } else {
    bodyGrad.addColorStop(0, '#223147');
    bodyGrad.addColorStop(0.45, '#152032');
    bodyGrad.addColorStop(1, '#0a101b');
  }
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Clip interior architectural paneling neatly inside the terrain polygon
  ctx.clip();

  const worldW = fromFixed(stage.width);
  const startTile = Math.max(0, Math.floor(visLeft / 64) * 64);
  const endTile = Math.min(worldW, Math.ceil(visRight / 64) * 64 + 64);

  if (isPenacony) {
    // Art-Deco golden recessed arch alcoves & marble pilasters beneath plazas!
    for (let wx = startTile; wx <= endTile; wx += 64) {
      const gx = Math.round(wx - camX);
      const gy = Math.round(floorY - fromFixed(getStageGroundY(stage, toFixed(wx))) - camY);

      // Vertical brass divider pilaster
      ctx.fillStyle = '#3b2f1e';
      ctx.fillRect(gx, gy + 10, 6, 90);
      ctx.fillStyle = '#c89b44';
      ctx.fillRect(gx + 1, gy + 10, 2, 90);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(gx + 1, gy + 10, 1, 20);

      // Recessed turquoise-gold stained glass Art-Deco arched alcove inside terrace wall
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(gx + 12, gy + 18, 44, 34);
      ctx.strokeStyle = '#c89b44';
      ctx.lineWidth = 1;
      ctx.strokeRect(gx + 12.5, gy + 18.5, 43, 33);

      // Warm Art-Deco golden arch & luminous turquoise-amber stained glass inlay
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.beginPath();
      ctx.arc(gx + 34, gy + 34, 14, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(78, 242, 200, 0.22)';
      ctx.fillRect(gx + 25, gy + 24, 18, 22);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.36)';
      ctx.fillRect(gx + 31, gy + 26, 6, 18);
      ctx.fillStyle = 'rgba(254, 243, 199, 0.45)';
      ctx.fillRect(gx + 33, gy + 28, 2, 12);
    }
  } else {
    // Herta Space Station reinforced hull plating, conduits & glowing cyan power cells!
    for (let wx = startTile; wx <= endTile; wx += 64) {
      const gx = Math.round(wx - camX);
      const gy = Math.round(floorY - fromFixed(getStageGroundY(stage, toFixed(wx))) - camY);

      // Steel bulkhead rib
      ctx.fillStyle = '#334663';
      ctx.fillRect(gx, gy + 10, 8, 90);
      ctx.fillStyle = '#5b769c';
      ctx.fillRect(gx + 1, gy + 10, 2, 90);

      // Recessed tech bay with cyan status cell
      ctx.fillStyle = '#0d1524';
      ctx.fillRect(gx + 13, gy + 17, 44, 24);
      ctx.fillStyle = '#1e2f4a';
      ctx.fillRect(gx + 15, gy + 19, 40, 20);
      const pulse = 0.45 + 0.35 * Math.sin(frame * 0.08 + wx * 0.02);
      ctx.fillStyle = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
      ctx.fillRect(gx + 19, gy + 26, 20, 4);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(gx + 44, gy + 26, 6, 4);

      // Lower cabling pipes
      ctx.fillStyle = '#101a2c';
      ctx.fillRect(gx + 8, gy + 48, 56, 5);
      ctx.fillStyle = '#2a3d5a';
      ctx.fillRect(gx + 8, gy + 49, 56, 2);
    }
  }
  ctx.restore();

  // Draw crisp walkable surface decks, grand marble staircases & sloped hydraulic ramps!
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const ax = fromFixed(a.x);
    const bx = fromFixed(b.x);
    if (bx < visLeft - 24 || ax > visRight + 24) continue;

    const ay = floorY - fromFixed(a.y);
    const by = floorY - fromFixed(b.y);
    const isSlope = a.y !== b.y;

    if (!isSlope) {
      drawFlatGroundSegment(ctx, isPenacony, ax - camX, bx - camX, ay - camY, frame);
    } else if (isPenacony) {
      // Penacony Grand Staircases (East staircase features VIP Crimson Carpet Runner!)
      const isEastCarpet = ax > 1200;
      drawPenaconyStaircase(ctx, ax - camX, ay - camY, bx - camX, by - camY, isEastCarpet);
    } else {
      // Herta Sloped Hydraulic Boarding Ramp w/ animated chevron lights!
      drawHertaRamp(ctx, ax - camX, ay - camY, bx - camX, by - camY, frame);
    }
  }
}

function drawFlatGroundSegment(
  ctx: CanvasRenderingContext2D,
  isPenacony: boolean,
  sx1: number,
  sx2: number,
  sy: number,
  frame: number,
): void {
  const x = Math.round(sx1);
  const w = Math.round(sx2 - sx1);
  const y = Math.round(sy);

  if (isPenacony) {
    // Gleaming dark marble deck slab with multi-tone champagne gold coping!
    ctx.fillStyle = '#33415f';
    ctx.fillRect(x, y, w, 6);
    ctx.fillStyle = '#53668d';
    ctx.fillRect(x, y, w, 2);
    // Warm golden brass edge molding
    ctx.fillStyle = '#b47b2b';
    ctx.fillRect(x, y + 6, w, 5);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(x, y + 6, w, 2);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(x, y + 6, w, 1);
    // Crisp dark base shadow line
    ctx.fillStyle = '#090d1a';
    ctx.fillRect(x, y + 11, w, 2);

    // Periodic brass floor inlays & warm floor uplights
    for (let tx = Math.floor(x / 48) * 48; tx < x + w; tx += 48) {
      if (tx < x + 4 || tx > x + w - 12) continue;
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(tx, y + 1, 8, 2);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
      ctx.fillRect(tx - 2, y - 3, 12, 3);
    }
  } else {
    // Brushed titanium docking deck with bolted plates & glowing cyan holographic trim!
    ctx.fillStyle = '#394b66';
    ctx.fillRect(x, y, w, 7);
    ctx.fillStyle = '#60789c';
    ctx.fillRect(x, y, w, 2);
    // Cyan holo edge rail
    ctx.fillStyle = '#0e7490';
    ctx.fillRect(x, y + 7, w, 4);
    const glow = 0.72 + 0.25 * Math.sin(frame * 0.08);
    ctx.fillStyle = `rgba(56, 189, 248, ${glow.toFixed(2)})`;
    ctx.fillRect(x, y + 7, w, 2);
    ctx.fillStyle = '#cffafe';
    ctx.fillRect(x, y + 7, w, 1);
    ctx.fillStyle = '#080e1a';
    ctx.fillRect(x, y + 11, w, 2);

    // Plate seams & recessed caution ticks
    for (let tx = Math.floor(x / 40) * 40; tx < x + w; tx += 40) {
      if (tx < x + 2 || tx > x + w - 4) continue;
      ctx.fillStyle = '#1e2b40';
      ctx.fillRect(tx, y, 2, 7);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(tx + 4, y + 2, 2, 2);
    }
  }
}

function drawPenaconyStaircase(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  redCarpet: boolean,
): void {
  const steps = 10;
  const dx = (x2 - x1) / steps;
  const dy = (y2 - y1) / steps;

  // Draw crisp stepped marble stairs matching exact slope contour!
  for (let s = 0; s < steps; s++) {
    const sx = Math.round(x1 + dx * s);
    const sw = Math.ceil(Math.abs(dx)) + 1;
    const sy = Math.round(Math.min(y1 + dy * s, y1 + dy * (s + 1)));

    // Step riser + tread
    ctx.fillStyle = '#1c243b';
    ctx.fillRect(sx, sy, sw, 14);
    ctx.fillStyle = redCarpet ? '#9f1239' : '#415278';
    ctx.fillRect(sx, sy, sw, 5);
    ctx.fillStyle = redCarpet ? '#e11d48' : '#6479a8';
    ctx.fillRect(sx, sy, sw, 2);
    // Golden brass stair nosing strip!
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(sx, sy + 5, sw, 2);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(sx, sy + 5, sw, 1);
  }

  // Sweeping golden diagonal balustrade handrail above staircase
  ctx.save();
  ctx.strokeStyle = '#d99b38';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(Math.round(x1), Math.round(y1 - 18));
  ctx.lineTo(Math.round(x2), Math.round(y2 - 18));
  ctx.stroke();

  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(Math.round(x1), Math.round(y1 - 19));
  ctx.lineTo(Math.round(x2), Math.round(y2 - 19));
  ctx.stroke();

  // Vertical gilded balusters
  for (let s = 1; s < steps; s += 2) {
    const bx = Math.round(x1 + dx * s);
    const by = Math.round(y1 + dy * s);
    ctx.fillStyle = '#b47b2b';
    ctx.fillRect(bx, by - 18, 2, 18);
  }
  ctx.restore();
}

function drawHertaRamp(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  frame: number,
): void {
  ctx.save();
  // Metallic sloped deck slab
  ctx.fillStyle = '#394b66';
  ctx.beginPath();
  ctx.moveTo(Math.round(x1), Math.round(y1));
  ctx.lineTo(Math.round(x2), Math.round(y2));
  ctx.lineTo(Math.round(x2), Math.round(y2 + 12));
  ctx.lineTo(Math.round(x1), Math.round(y1 + 12));
  ctx.closePath();
  ctx.fill();

  // Top brushed highlight line
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(Math.round(x1), Math.round(y1 + 1));
  ctx.lineTo(Math.round(x2), Math.round(y2 + 1));
  ctx.stroke();

  // Hazard yellow-black safety strip along the ramp side
  const segs = 10;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 0.65) / segs;
    const px0 = Math.round(x1 + (x2 - x1) * t0);
    const py0 = Math.round(y1 + (y2 - y1) * t0) + 5;
    const px1 = Math.round(x1 + (x2 - x1) * t1);
    const py1 = Math.round(y1 + (y2 - y1) * t1) + 5;
    ctx.strokeStyle = i % 2 === 0 ? '#facc15' : '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px0, py0);
    ctx.lineTo(px1, py1);
    ctx.stroke();
  }

  // Animated cyan energy chevron pulses riding up the ramp!
  const pulseIdx = Math.floor(frame / 10) % 5;
  const climbRight = y2 < y1;
  for (let c = 0; c < 5; c++) {
    const t = (c + 0.5) / 5;
    const cx = Math.round(x1 + (x2 - x1) * t);
    const cy = Math.round(y1 + (y2 - y1) * t) - 7;
    const lit = climbRight ? c === pulseIdx : 4 - c === pulseIdx;
    ctx.fillStyle = lit ? '#67e8f9' : 'rgba(56, 189, 248, 0.28)';
    ctx.fillRect(cx - 2, cy, 4, 2);
  }
  ctx.restore();
}

// ============================================================================
// 2. BACKGROUND ARCHITECTURAL PROPS (BALUSTRADES, LAMPS, HANGAR RIBS)
// ============================================================================

function drawPenaconyBackProps(
  ctx: CanvasRenderingContext2D,
  stage: StageDef,
  camX: number,
  camY: number,
  frame: number,
  visLeft: number,
  visRight: number,
): void {
  const floorY = stage.floorImageY;

  // Ornate Art-Deco golden railing along flat zones + glowing vintage streetlamps!
  const lampXs = [150, 440, 740, 1080, 1420, 1740, 2020];
  for (const wx of lampXs) {
    if (wx < visLeft - 40 || wx > visRight + 40) continue;
    const gy = fromFixed(getStageGroundY(stage, toFixed(wx)));
    const sx = Math.round(wx - camX);
    const sy = Math.round(floorY - gy - camY);

    // Fluted brass streetlamp pole
    ctx.fillStyle = '#2d2419';
    ctx.fillRect(sx - 2, sy - 64, 5, 64);
    ctx.fillStyle = '#c89b44';
    ctx.fillRect(sx - 1, sy - 64, 2, 64);
    // Decorative finial & crossbar
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(sx - 7, sy - 58, 15, 2);
    ctx.fillRect(sx - 3, sy - 8, 7, 8);

    // Warm glowing lantern globe + soft halo
    const glow = 0.22 + 0.08 * Math.sin(frame * 0.06 + wx);
    ctx.save();
    const grad = ctx.createRadialGradient(sx, sy - 64, 2, sx, sy - 64, 24);
    grad.addColorStop(0, `rgba(254, 240, 138, ${(glow + 0.25).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy - 64, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(sx - 3, sy - 68, 7, 7);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(sx - 4, sy - 69, 9, 2);
    ctx.fillRect(sx - 4, sy - 61, 9, 2);
  }

  // Low golden boulevard balustrades along Central & East/West terraces
  const railSpans: [number, number][] = [
    [20, 505],
    [652, 1508],
    [1655, 2140],
  ];
  for (const [rx1, rx2] of railSpans) {
    if (rx2 < visLeft || rx1 > visRight) continue;
    const gy = fromFixed(getStageGroundY(stage, toFixed((rx1 + rx2) * 0.5)));
    const sx1 = Math.round(Math.max(rx1, visLeft - 20) - camX);
    const sx2 = Math.round(Math.min(rx2, visRight + 20) - camX);
    const sy = Math.round(floorY - gy - camY);

    ctx.fillStyle = 'rgba(200, 155, 68, 0.55)';
    ctx.fillRect(sx1, sy - 16, sx2 - sx1, 2);
    ctx.fillStyle = 'rgba(146, 102, 34, 0.55)';
    ctx.fillRect(sx1, sy - 4, sx2 - sx1, 2);

    const firstPost = Math.ceil(Math.max(rx1, visLeft - 20) / 18) * 18;
    for (let px = firstPost; px <= Math.min(rx2, visRight + 20); px += 18) {
      const lx = Math.round(px - camX);
      ctx.fillStyle = 'rgba(180, 134, 52, 0.45)';
      ctx.fillRect(lx, sy - 14, 2, 12);
    }
  }
}

function drawHertaBackProps(
  ctx: CanvasRenderingContext2D,
  stage: StageDef,
  camX: number,
  camY: number,
  frame: number,
  visLeft: number,
  visRight: number,
): void {
  const floorY = stage.floorImageY;

  // Tall architectural docking bay bulkhead columns dividing the 3 wings
  const columnXs = [44, 580, 1580, 2116];
  for (const wx of columnXs) {
    if (wx < visLeft - 50 || wx > visRight + 50) continue;
    const gy = fromFixed(getStageGroundY(stage, toFixed(wx)));
    const sx = Math.round(wx - camX);
    const sy = Math.round(floorY - gy - camY);

    ctx.fillStyle = 'rgba(28, 41, 64, 0.85)';
    ctx.fillRect(sx - 14, -camY, 28, sy + camY);
    ctx.fillStyle = 'rgba(65, 88, 122, 0.85)';
    ctx.fillRect(sx - 12, -camY, 4, sy + camY);
    ctx.fillRect(sx + 8, -camY, 4, sy + camY);
    // Vertical cyan status strip running down bulkhead
    const pulse = 0.45 + 0.3 * Math.sin(frame * 0.06 + wx);
    ctx.fillStyle = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
    ctx.fillRect(sx - 2, -camY + 40, 4, sy + camY - 64);
  }

  // Sci-fi deck safety holo-railings behind flat decks
  const railSpans: [number, number][] = [
    [52, 490],
    [635, 1525],
    [1675, 2110],
  ];
  for (const [rx1, rx2] of railSpans) {
    if (rx2 < visLeft || rx1 > visRight) continue;
    const gy = fromFixed(getStageGroundY(stage, toFixed((rx1 + rx2) * 0.5)));
    const sx1 = Math.round(Math.max(rx1, visLeft - 20) - camX);
    const sx2 = Math.round(Math.min(rx2, visRight + 20) - camX);
    const sy = Math.round(floorY - gy - camY);

    ctx.fillStyle = 'rgba(56, 189, 248, 0.32)';
    ctx.fillRect(sx1, sy - 16, sx2 - sx1, 2);
    ctx.fillStyle = 'rgba(100, 116, 139, 0.55)';
    ctx.fillRect(sx1, sy - 18, sx2 - sx1, 2);

    const firstPost = Math.ceil(Math.max(rx1, visLeft - 20) / 36) * 36;
    for (let px = firstPost; px <= Math.min(rx2, visRight + 20); px += 36) {
      const lx = Math.round(px - camX);
      ctx.fillStyle = 'rgba(71, 85, 105, 0.72)';
      ctx.fillRect(lx, sy - 18, 3, 18);
    }
  }
}

// ============================================================================
// 3. ARCHITECTURAL WALKABLE PLATFORMS (10 UNIQUE BACKGROUND-MATCHED TYPES!)
// ============================================================================

function drawArchitecturalPlatform(
  ctx: CanvasRenderingContext2D,
  stage: StageDef,
  plat: PlatformDef,
  occupied: boolean,
  camX: number,
  camY: number,
  frame: number,
): void {
  const floorY = stage.floorImageY;
  const wx = fromFixed(plat.x);
  const wy = fromFixed(plat.y);
  const pw = Math.round(fromFixed(plat.width));
  const px = Math.round(wx - camX);
  const py = Math.round(floorY - wy - camY);

  // Ground screen Y underneath center/left/right ends so pillars connect cleanly to terrain!
  const leftGroundY = Math.round(floorY - fromFixed(getStageGroundY(stage, plat.x + toFixed(16))) - camY);
  const rightGroundY = Math.round(
    floorY - fromFixed(getStageGroundY(stage, plat.x + plat.width - toFixed(16))) - camY,
  );

  ctx.save();
  switch (plat.kind) {
    case 'invisible_ledge':
      break;

    case 'penacony_arch_bridge': {
      // Twin fluted Art-Deco brass columns descending all the way to the boulevard!
      const colW = 10;
      const colLX = px + 14;
      const colRX = px + pw - 24;
      drawBrassColumn(ctx, colLX, py + 12, Math.max(12, leftGroundY - (py + 12)), colW);
      drawBrassColumn(ctx, colRX, py + 12, Math.max(12, rightGroundY - (py + 12)), colW);

      // Ornate Art-Deco arch spandrels bridging between the columns
      ctx.fillStyle = 'rgba(30, 41, 70, 0.86)';
      ctx.fillRect(px + 20, py + 10, pw - 40, 14);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(px + pw / 2, py + 28, Math.max(20, (pw - 56) / 2), 16, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d99b38';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Glowing turquoise stained-glass center jewel under arch
      ctx.fillStyle = '#4ef2c8';
      ctx.fillRect(px + Math.round(pw / 2) - 8, py + 12, 16, 3);

      // Walkable marbled Art-Deco deck + golden balustrade lip
      drawPenaconyDeckTop(ctx, px, py, pw, occupied);
      break;
    }

    case 'penacony_balcony': {
      // Fluted side marble pilasters anchoring balcony into background architecture
      drawBrassColumn(ctx, px + 8, py + 12, Math.max(20, leftGroundY - (py + 12)), 12);
      drawBrassColumn(ctx, px + pw - 20, py + 12, Math.max(20, rightGroundY - (py + 12)), 12);

      // Back ornate golden balustrade railing behind fighter feet
      ctx.fillStyle = 'rgba(251, 191, 36, 0.65)';
      ctx.fillRect(px + 6, py - 14, pw - 12, 2);
      for (let bx = px + 10; bx < px + pw - 10; bx += 14) {
        ctx.fillStyle = 'rgba(200, 155, 68, 0.55)';
        ctx.fillRect(bx, py - 12, 2, 12);
      }

      // Hanging glowing Art-Deco lanterns beneath balcony soffit
      for (const lx of [px + 34, px + Math.round(pw / 2), px + pw - 34]) {
        ctx.fillStyle = '#b47b2b';
        ctx.fillRect(lx - 1, py + 12, 2, 7);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(lx - 3, py + 19, 6, 5);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.25)';
        ctx.fillRect(lx - 6, py + 17, 12, 9);
      }

      drawPenaconyDeckTop(ctx, px, py, pw, occupied);
      break;
    }

    case 'penacony_marquee': {
      // Retro-glam Theater / Antique Shop Marquee Canopy w/ chasing neon bulbs!
      // Iron wall-mount brackets anchoring into theater facade pillars
      drawBrassColumn(ctx, px + 12, py + 14, Math.max(16, leftGroundY - (py + 14)), 8);
      drawBrassColumn(ctx, px + pw - 20, py + 14, Math.max(16, rightGroundY - (py + 14)), 8);

      // Deep crimson & gold scalloped awning fascia
      ctx.fillStyle = '#4c0519';
      ctx.fillRect(px + 2, py + 6, pw - 4, 15);
      ctx.fillStyle = '#881337';
      ctx.fillRect(px + 4, py + 7, pw - 8, 12);

      // Animated chasing marquee light bulbs!
      const phase = Math.floor(frame / 8) % 3;
      let bulbIdx = 0;
      for (let bx = px + 10; bx < px + pw - 10; bx += 12) {
        const lit = bulbIdx % 3 === phase;
        ctx.fillStyle = lit ? '#fef9c3' : '#d97706';
        ctx.fillRect(bx, py + 11, 4, 4);
        if (lit) {
          ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
          ctx.fillRect(bx - 2, py + 9, 8, 8);
        }
        bulbIdx += 1;
      }

      // Gold trim bottom edge
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(px + 2, py + 20, pw - 4, 2);

      drawPenaconyDeckTop(ctx, px, py, pw, occupied);
      break;
    }

    case 'penacony_belfry': {
      // Openwork Art-Deco Golden Clock-Arch Pavilion (skyline shines right through!)
      const colH = Math.max(40, leftGroundY - (py + 10));
      drawBrassColumn(ctx, px + 14, py + 10, colH, 9);
      drawBrassColumn(ctx, px + pw - 23, py + 10, colH, 9);

      // Delicate openwork Art-Deco golden arch rib + stained-glass corner spandrels
      const cx = px + Math.round(pw / 2);
      const archRx = Math.max(36, Math.round((pw - 48) * 0.5));
      ctx.strokeStyle = '#d99b38';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, py + 38, archRx, 26, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx, py + 36, archRx - 3, 23, 0, Math.PI, Math.PI * 2);
      ctx.stroke();

      // Filigree vertical golden suspension struts cradling the clock medallion
      ctx.fillStyle = '#b47b2b';
      ctx.fillRect(cx - 24, py + 10, 2, 16);
      ctx.fillRect(cx + 22, py + 10, 2, 16);
      ctx.fillStyle = 'rgba(78, 242, 200, 0.5)';
      ctx.fillRect(px + 26, py + 12, 26, 3);
      ctx.fillRect(px + pw - 52, py + 12, 26, 3);

      // Compact ornamental luminous golden clock medallion suspended under the pavilion arch!
      const cy = py + 30;
      const r = 15;
      ctx.fillStyle = 'rgba(18, 22, 42, 0.92)';
      ctx.beginPath();
      ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // 12 crisp clock ticks
      ctx.fillStyle = '#78350f';
      for (let h = 0; h < 12; h++) {
        const ang = (h * Math.PI) / 6;
        const tx = Math.round(cx + Math.cos(ang) * (r - 3));
        const ty = Math.round(cy + Math.sin(ang) * (r - 3));
        ctx.fillRect(tx - 1, ty - 1, 2, 2);
      }
      // Smoothly ticking clock hands!
      const minAng = frame * 0.015 - Math.PI / 2;
      const hrAng = frame * 0.002 - Math.PI / 3;
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(Math.round(cx + Math.cos(minAng) * (r - 4)), Math.round(cy + Math.sin(minAng) * (r - 4)));
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(Math.round(cx + Math.cos(hrAng) * (r - 7)), Math.round(cy + Math.sin(hrAng) * (r - 7)));
      ctx.stroke();
      ctx.fillStyle = '#b45309';
      ctx.fillRect(cx - 1, cy - 1, 3, 3);

      // Ornate golden belfry finials & back filigree rail
      ctx.fillStyle = 'rgba(251, 191, 36, 0.6)';
      ctx.fillRect(px + 6, py - 11, pw - 12, 2);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(px - 2, py - 10, 5, 18);
      ctx.fillRect(px + pw - 3, py - 10, 5, 18);
      ctx.fillStyle = '#4ef2c8';
      ctx.fillRect(px - 1, py - 13, 3, 3);
      ctx.fillRect(px + pw - 2, py - 13, 3, 3);

      drawPenaconyDeckTop(ctx, px, py, pw, occupied);
      break;
    }

    case 'penacony_skyway': {
      // Sweeping translucent dream-glass Art-Deco skybridge with crystal finials
      ctx.fillStyle = 'rgba(20, 32, 60, 0.88)';
      ctx.fillRect(px + 8, py + 7, pw - 16, 10);
      // Glowing cyan-gold dream glass core
      const glow = 0.5 + 0.25 * Math.sin(frame * 0.08);
      ctx.fillStyle = `rgba(78, 242, 200, ${glow.toFixed(2)})`;
      ctx.fillRect(px + 18, py + 10, pw - 36, 4);

      // Central Art-Deco inverted crystal finial
      const mid = px + Math.round(pw / 2);
      ctx.fillStyle = '#d99b38';
      ctx.fillRect(mid - 16, py + 17, 32, 4);
      ctx.fillRect(mid - 9, py + 21, 18, 4);
      ctx.fillStyle = '#4ef2c8';
      ctx.fillRect(mid - 4, py + 25, 8, 4);
      ctx.fillRect(mid - 2, py + 29, 4, 3);

      // Curved corner trusses
      ctx.fillStyle = '#b47b2b';
      ctx.fillRect(px + 10, py + 17, 14, 4);
      ctx.fillRect(px + pw - 24, py + 17, 14, 4);

      drawPenaconyDeckTop(ctx, px, py, pw, occupied);
      break;
    }

    case 'herta_gangway': {
      // Hydraulic Starship Boarding Gangway with diagonal steel struts!
      const hL = Math.max(16, leftGroundY - (py + 10));
      const hR = Math.max(16, rightGroundY - (py + 10));

      // Diagonal hydraulic steel support legs
      ctx.strokeStyle = '#475e80';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(px + 20, py + 10);
      ctx.lineTo(px + 8, py + 10 + hL);
      ctx.moveTo(px + pw - 20, py + 10);
      ctx.lineTo(px + pw - 8, py + 10 + hR);
      ctx.stroke();

      // Cross-bracing strut
      ctx.strokeStyle = '#2c3d57';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + 16, py + 26);
      ctx.lineTo(px + 42, py + 10);
      ctx.moveTo(px + pw - 16, py + 26);
      ctx.lineTo(px + pw - 42, py + 10);
      ctx.stroke();

      // Blinking amber docking beacons on both corners
      const blink = frame % 36 < 18;
      ctx.fillStyle = blink ? '#fbbf24' : '#78350f';
      ctx.fillRect(px + 4, py + 11, 5, 4);
      ctx.fillRect(px + pw - 9, py + 11, 5, 4);

      drawHertaDeckTop(ctx, px, py, pw, occupied, frame);
      break;
    }

    case 'herta_cargo': {
      // Solid-looking Stacked Interstellar Shipping Containers resting onto West Cargo Deck!
      const totalH = Math.max(40, leftGroundY - py);
      const halfH = Math.round(totalH * 0.52);

      // Bottom tier: Two armored blue-slate supply crates
      drawSciFiCrate(ctx, px + 2, py + halfH, Math.round(pw * 0.48), totalH - halfH, '#253957', '#38bdf8', frame);
      drawSciFiCrate(
        ctx,
        px + Math.round(pw * 0.5) + 2,
        py + halfH,
        pw - Math.round(pw * 0.5) - 4,
        totalH - halfH,
        '#2d3d54',
        '#fbbf24',
        frame + 17,
      );

      // Top tier: Wide amber-trimmed Curio Transport Container forming the walkable surface!
      drawSciFiCrate(ctx, px, py, pw, halfH, '#334663', '#5eead4', frame + 9);

      // Subtle walkable surface highlight when occupied
      if (occupied) {
        ctx.fillStyle = '#38bdf8';
        ctx.globalAlpha = 0.65;
        ctx.fillRect(px + 3, py - 1, pw - 6, 2);
      }
      break;
    }

    case 'herta_catwalk': {
      // Overhead Gantry Crane Maintenance Catwalk suspended from station ceiling!
      const topY = Math.round(-camY);
      const cableH = Math.max(20, py - topY);

      // Dual vertical industrial steel truss hangers + yellow-black crane winch blocks
      for (const hx of [px + 20, px + pw - 26]) {
        ctx.fillStyle = '#1e2c42';
        ctx.fillRect(hx, topY, 6, cableH);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(hx + 1, topY, 2, cableH);
        // Diagonal lattice ticks inside truss
        ctx.fillStyle = '#334155';
        for (let ty = topY + 6; ty < py - 6; ty += 10) {
          ctx.fillRect(hx + 1, ty, 4, 2);
        }
        // Yellow-black crane hoist clamp
        ctx.fillStyle = '#eab308';
        ctx.fillRect(hx - 3, py - 12, 12, 10);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(hx - 1, py - 10, 3, 6);
        ctx.fillRect(hx + 4, py - 10, 3, 6);
      }

      // Safety metal handrail behind walkway
      ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.fillRect(px + 8, py - 13, pw - 16, 2);
      for (let rx = px + 14; rx < px + pw - 14; rx += 22) {
        ctx.fillRect(rx, py - 13, 2, 13);
      }

      drawHertaDeckTop(ctx, px, py, pw, occupied, frame);
      break;
    }

    case 'herta_holo_bridge': {
      // Glowing Hard-Light Cyan Holographic Command Skybridge!
      const pulse = 0.65 + 0.25 * Math.sin(frame * 0.1);
      // Translucent cyan projection field underneath
      ctx.fillStyle = `rgba(56, 189, 248, ${(0.18 * pulse).toFixed(2)})`;
      ctx.fillRect(px + 10, py + 8, pw - 20, 12);

      // Metallic emitter pods at both ends
      ctx.fillStyle = '#1e2d45';
      ctx.fillRect(px, py + 2, 16, 14);
      ctx.fillRect(px + pw - 16, py + 2, 16, 14);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(px + 3, py + 6, 10, 4);
      ctx.fillRect(px + pw - 13, py + 6, 10, 4);

      // Animated scrolling holographic data scanlines
      ctx.fillStyle = `rgba(103, 232, 249, ${(0.55 * pulse).toFixed(2)})`;
      const scanOffset = (frame * 2) % 24;
      for (let sx = px + 18 + scanOffset; sx < px + pw - 22; sx += 24) {
        ctx.fillRect(sx, py + 11, 10, 2);
      }

      drawHertaDeckTop(ctx, px, py, pw, occupied, frame);
      break;
    }

    case 'herta_observatory': {
      // Curved White-Silver Space Station Observatory Deck w/ holographic star-map consoles!
      // Sweeping structural side ribs anchoring into east wall
      ctx.fillStyle = '#253650';
      ctx.fillRect(px + 14, py + 10, 10, Math.max(20, leftGroundY - (py + 10)));
      ctx.fillRect(px + pw - 24, py + 10, 10, Math.max(20, rightGroundY - (py + 10)));

      // Glowing azure glass back railing
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.fillRect(px + 8, py - 15, pw - 16, 15);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(px + 8, py - 16, pw - 16, 2);

      // Twin animated holo star-map terminal screens standing behind deck
      for (const tx of [px + 42, px + pw - 66]) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(tx, py - 24, 24, 24);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.fillRect(tx + 2, py - 22, 20, 14);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(tx + 5 + ((frame >> 3) % 10), py - 17, 4, 2);
        ctx.fillRect(tx + 6, py - 12, 11, 1);
      }

      drawHertaDeckTop(ctx, px, py, pw, occupied, frame);
      break;
    }
  }
  ctx.restore();
}

function drawBrassColumn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  h: number,
  w: number,
): void {
  ctx.fillStyle = '#1c1926';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#855c24';
  ctx.fillRect(x + 1, y, w - 2, h);
  ctx.fillStyle = '#d99b38';
  ctx.fillRect(x + 2, y, 2, h);
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(x + 2, y, 1, Math.min(24, h));
  // Decorative capital & plinth rings
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(x - 2, y, w + 4, 4);
  ctx.fillRect(x - 2, y + h - 5, w + 4, 5);
}

function drawPenaconyDeckTop(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pw: number,
  occupied: boolean,
): void {
  // Crisp Art-Deco marble & champagne gold walkable surface
  ctx.fillStyle = '#090d1a';
  ctx.fillRect(px - 1, py - 1, pw + 2, 12);
  ctx.fillStyle = '#3c4c70';
  ctx.fillRect(px, py, pw, 5);
  ctx.fillStyle = '#6076a6';
  ctx.fillRect(px, py, pw, 2);
  ctx.fillStyle = '#b47b2b';
  ctx.fillRect(px, py + 5, pw, 5);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(px, py + 5, pw, 2);
  ctx.fillStyle = '#4ef2c8';
  ctx.fillRect(px + 6, py + 7, pw - 12, 2);

  // Subtle top shimmer guide (brightens when a fighter lands on it!)
  ctx.fillStyle = occupied ? '#fde047' : '#4ef2c8';
  ctx.globalAlpha = occupied ? 0.72 : 0.34;
  ctx.fillRect(px + 4, py - 1, pw - 8, 2);
  ctx.globalAlpha = 1;
}

function drawHertaDeckTop(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pw: number,
  occupied: boolean,
  frame: number,
): void {
  // Crisp brushed steel & holographic cyan walkable catwalk surface
  ctx.fillStyle = '#070d18';
  ctx.fillRect(px - 1, py - 1, pw + 2, 11);
  ctx.fillStyle = '#475c7a';
  ctx.fillRect(px, py, pw, 5);
  ctx.fillStyle = '#8aa1c2';
  ctx.fillRect(px, py, pw, 2);
  ctx.fillStyle = '#1e2f47';
  ctx.fillRect(px, py + 5, pw, 4);

  const glow = 0.6 + 0.3 * Math.sin(frame * 0.08);
  ctx.fillStyle = `rgba(56, 189, 248, ${glow.toFixed(2)})`;
  ctx.fillRect(px + 4, py + 6, pw - 8, 2);

  ctx.fillStyle = occupied ? '#7dd3fc' : '#5eead4';
  ctx.globalAlpha = occupied ? 0.75 : 0.36;
  ctx.fillRect(px + 4, py - 1, pw - 8, 2);
  ctx.globalAlpha = 1;
}

function drawSciFiCrate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bodyColor: string,
  trimColor: string,
  frame: number,
): void {
  ctx.fillStyle = '#090f1d';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = bodyColor;
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  // Top metallic highlight bevel
  ctx.fillStyle = '#6f87ab';
  ctx.fillRect(x + 2, y + 2, w - 4, 3);
  // Corrugated vertical container ribs
  ctx.fillStyle = 'rgba(10, 18, 34, 0.35)';
  for (let rx = x + 10; rx < x + w - 10; rx += 12) {
    ctx.fillRect(rx, y + 7, 4, h - 14);
  }
  // Corner reinforcement bumpers
  ctx.fillStyle = '#141e30';
  ctx.fillRect(x + 1, y + 1, 7, 7);
  ctx.fillRect(x + w - 8, y + 1, 7, 7);
  ctx.fillRect(x + 1, y + h - 8, 7, 7);
  ctx.fillRect(x + w - 8, y + h - 8, 7, 7);
  // Accent stripe, Herta station geometric stencil emblem & blinking status LED
  ctx.fillStyle = trimColor;
  ctx.fillRect(x + 10, y + 5, w - 20, 2);
  if (w >= 76 && h >= 26) {
    // Crisp Herta hexagonal curio emblem stencil on container faceplate
    const ex = x + 16;
    const ey = y + Math.round(h * 0.5) - 3;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.fillRect(ex, ey, 8, 6);
    ctx.fillStyle = bodyColor;
    ctx.fillRect(ex + 2, ey + 2, 4, 2);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.38)';
    ctx.fillRect(ex + 11, ey + 1, 14, 2);
    ctx.fillRect(ex + 11, ey + 4, 9, 1);
  }
  if (frame % 48 < 30) {
    ctx.fillStyle = trimColor;
    ctx.fillRect(x + w - 16, y + 10, 5, 3);
  }
}

// ============================================================================
// 4. INTERACTIVE BOUNCE PADS (DREAM BUBBLES & ANTI-GRAV JUMP PADS)
// ============================================================================

function drawBouncePad(
  ctx: CanvasRenderingContext2D,
  stage: StageDef,
  pad: BouncePadDef,
  camX: number,
  camY: number,
  frame: number,
): void {
  const cx = Math.round(fromFixed(pad.x) - camX);
  const cy = Math.round(stage.floorImageY - fromFixed(pad.y) - camY);
  const hw = Math.round(fromFixed(pad.halfWidth));

  ctx.save();
  if (pad.kind === 'dream_bubble') {
    // Ornate golden chalice base on floor
    ctx.fillStyle = '#92400e';
    ctx.fillRect(cx - hw + 6, cy - 4, (hw - 6) * 2, 5);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(cx - hw + 8, cy - 6, (hw - 8) * 2, 3);

    // Large bobbing iridescent Dream Bubble ("忆质梦泡")
    const bob = Math.round(Math.sin(frame * 0.1 + cx) * 3);
    const r = 17;
    const by = cy - 19 + bob;

    const grad = ctx.createRadialGradient(cx - 5, by - 5, 2, cx, by, r);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
    grad.addColorStop(0.45, 'rgba(240, 171, 252, 0.34)');
    grad.addColorStop(0.8, 'rgba(78, 242, 200, 0.42)');
    grad.addColorStop(1, 'rgba(251, 191, 36, 0.75)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, by, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Crisp pixel specular crescent + upward jump chevron
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 8, by - 8, 4, 3);
    ctx.fillRect(cx - 10, by - 5, 2, 3);

    const chevY = by - 3 - ((frame >> 2) % 7);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(cx - 1, chevY - 2, 2, 2);
    ctx.fillRect(cx - 3, chevY, 2, 2);
    ctx.fillRect(cx + 1, chevY, 2, 2);
  } else {
    // Herta Anti-Grav Jump Pad ("反重力跃迁垫")
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx - hw, cy - 5, hw * 2, 6);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(cx - hw + 4, cy - 6, (hw - 4) * 2, 3);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(cx - hw + 8, cy - 6, (hw - 8) * 2, 1);

    // Rising stacked translucent cyan anti-grav rings
    for (let i = 0; i < 3; i++) {
      const cycle = ((frame * 0.7 + i * 11) % 33) / 33;
      const ry = Math.round(cy - 8 - cycle * 32);
      const rw = Math.round((hw - 4) * (1 - cycle * 0.35));
      ctx.globalAlpha = (1 - cycle) * 0.85;
      ctx.strokeStyle = i % 2 === 0 ? '#38bdf8' : '#5eead4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, ry, Math.max(4, rw), 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
