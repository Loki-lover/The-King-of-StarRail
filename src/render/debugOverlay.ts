import {
  getActiveHitboxes,
  getFighterHurtbox,
  getFighterPushbox,
  getProjectileHitbox,
} from '@engine/core/collision';
import { type AABB, fromFixed } from '@engine/math/fixed';
import type { FighterDef } from '@engine/types/fighter';
import type { RollbackStats } from '@engine/types/netcode';
import type { StageDef } from '@engine/types/stage';
import type { GameState } from '@engine/types/state';

function drawWorldBox(
  ctx: CanvasRenderingContext2D,
  box: AABB,
  floorImageY: number,
  camX: number,
  camY: number,
  stroke: string,
  fill: string,
): void {
  const sx = Math.round(fromFixed(box.x) - camX);
  const sy = Math.round(floorImageY - fromFixed(box.y + box.h) - camY);
  const sw = Math.round(fromFixed(box.w));
  const sh = Math.round(fromFixed(box.h));

  ctx.fillStyle = fill;
  ctx.fillRect(sx, sy, sw, sh);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  ctx.strokeRect(sx + 0.5, sy + 0.5, sw - 1, sh - 1);
}

/**
 * F1 Fighting-Game Debug Overlay:
 * - World-space Pushboxes (yellow), Hurtboxes (cyan), Hitboxes (red), Projectiles (magenta)
 * - Exact One-Way Platform Physics Surfaces (bright green dashed lines!)
 * - Deterministic State Hash, Frame Advantage, Platform State, and Live Rollback Metrics
 */
export function renderDebugOverlay(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  defs: readonly [FighterDef, FighterDef],
  stage: StageDef,
  camX: number,
  camY: number,
  stats: RollbackStats,
  peerChecksum: number | null,
): void {
  const floorY = stage.floorImageY;

  // 1. One-Way Platform Physics Lines + Main Floor Line.
  ctx.save();
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 3]);
  for (const plat of stage.platforms) {
    const px = Math.round(fromFixed(plat.x) - camX);
    const py = Math.round(floorY - fromFixed(plat.y) - camY);
    const pw = Math.round(fromFixed(plat.width));
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + pw, py);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(34, 197, 94, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, Math.round(floorY - camY));
  ctx.lineTo(640, Math.round(floorY - camY));
  ctx.stroke();
  ctx.restore();

  // 2. Fighter & Projectile Collision Boxes.
  for (let i = 0; i < 2; i++) {
    const f = state.fighters[i]!;
    const def = defs[i]!;
    drawWorldBox(ctx, getFighterPushbox(f, def), floorY, camX, camY, '#facc15', 'rgba(250,204,21,0.12)');
    drawWorldBox(ctx, getFighterHurtbox(f, def), floorY, camX, camY, '#38bdf8', 'rgba(56,189,248,0.14)');
    for (const hb of getActiveHitboxes(f, def)) {
      drawWorldBox(ctx, hb, floorY, camX, camY, '#f43f5e', 'rgba(244,63,94,0.28)');
    }
  }

  for (const proj of state.projectiles) {
    drawWorldBox(ctx, getProjectileHitbox(proj), floorY, camX, camY, '#e879f9', 'rgba(232,121,249,0.28)');
  }

  // 3. Compact Telemetry Box.
  const px = 10;
  const py = 62;
  const pw = 276;
  const ph = peerChecksum !== null ? 78 : 66;

  ctx.save();
  ctx.fillStyle = 'rgba(7, 11, 22, 0.86)';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);

  ctx.font = '8px monospace';
  ctx.textAlign = 'left';

  const f0 = state.fighters[0];
  const f1 = state.fighters[1];
  const hashHex = `0x${stats.localChecksum.toString(16).padStart(8, '0')}`;

  ctx.fillStyle = '#67e8f9';
  ctx.fillText(
    `F:${state.frame} HASH:${hashHex} STOP:${state.hitstopFrames} STAGE:${stage.id}`,
    px + 6,
    py + 12,
  );

  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(
    `P1:${f0.action}(${f0.actionFrame}) ${f0.currentMove ?? '-'} Y:${Math.round(fromFixed(f0.y))} ${f0.standingPlatformId ? 'PLAT' : f0.grounded ? 'GND' : 'AIR'} ADV:${f0.lastFrameAdvantage >= 0 ? '+' : ''}${f0.lastFrameAdvantage}f`,
    px + 6,
    py + 24,
  );
  ctx.fillText(
    `P2:${f1.action}(${f1.actionFrame}) ${f1.currentMove ?? '-'} Y:${Math.round(fromFixed(f1.y))} ${f1.standingPlatformId ? 'PLAT' : f1.grounded ? 'GND' : 'AIR'} ADV:${f1.lastFrameAdvantage >= 0 ? '+' : ''}${f1.lastFrameAdvantage}f`,
    px + 6,
    py + 36,
  );

  ctx.fillStyle = stats.desyncDetected ? '#fb7185' : '#4ade80';
  ctx.fillText(
    `ROLLBACKS:${stats.totalRollbacks} LAST:${stats.lastRollbackDepth}f MAX:${stats.maxObservedRollback}f PRED:${stats.predictedFrames}f`,
    px + 6,
    py + 48,
  );

  ctx.fillStyle = '#94a3b8';
  ctx.fillText('BOX: [GRN]Platform [YEL]Push [CYN]Hurt [RED]Hit [MAG]Proj', px + 6, py + 60);

  if (peerChecksum !== null) {
    const peerHex = `0x${peerChecksum.toString(16).padStart(8, '0')}`;
    ctx.fillStyle = stats.desyncDetected ? '#f87171' : '#fde047';
    ctx.fillText(
      `NET SIM PEER-B:${peerHex}  ${stats.desyncDetected ? 'DESYNC!' : 'DETERMINISTIC OK'}`,
      px + 6,
      py + 72,
    );
  }

  ctx.restore();
}
