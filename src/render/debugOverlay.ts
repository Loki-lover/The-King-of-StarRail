import {
  getActiveHitboxes,
  getFighterHurtbox,
  getFighterPushbox,
  getProjectileHitbox,
} from '@engine/core/collision';
import { STAGE_FLOOR_SCREEN_Y } from '@engine/core/constants';
import { type AABB, fromFixed } from '@engine/math/fixed';
import type { FighterDef } from '@engine/types/fighter';
import type { RollbackStats } from '@engine/types/netcode';
import type { GameState } from '@engine/types/state';

function drawWorldBox(
  ctx: CanvasRenderingContext2D,
  box: AABB,
  camX: number,
  camY: number,
  stroke: string,
  fill: string,
): void {
  const sx = Math.round(fromFixed(box.x) - camX);
  const sy = Math.round(STAGE_FLOOR_SCREEN_Y - fromFixed(box.y + box.h) - camY);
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
 * - World-space Pushboxes (yellow), Hurtboxes (cyan), Active Hitboxes (red), Projectiles (magenta)
 * - Deterministic State Hash, Frame Advantage, and Live Rollback Netcode Metrics
 */
export function renderDebugOverlay(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  defs: readonly [FighterDef, FighterDef],
  camX: number,
  camY: number,
  stats: RollbackStats,
  peerChecksum: number | null,
): void {
  // 1. World collision boxes.
  for (let i = 0; i < 2; i++) {
    const f = state.fighters[i]!;
    const def = defs[i]!;
    drawWorldBox(ctx, getFighterPushbox(f, def), camX, camY, '#facc15', 'rgba(250,204,21,0.12)');
    drawWorldBox(ctx, getFighterHurtbox(f, def), camX, camY, '#38bdf8', 'rgba(56,189,248,0.14)');
    for (const hb of getActiveHitboxes(f, def)) {
      drawWorldBox(ctx, hb, camX, camY, '#f43f5e', 'rgba(244,63,94,0.28)');
    }
  }

  for (const proj of state.projectiles) {
    drawWorldBox(ctx, getProjectileHitbox(proj), camX, camY, '#e879f9', 'rgba(232,121,249,0.28)');
  }

  // 2. Telemetry Panel (top-left under HP bar).
  const px = 12;
  const py = 62;
  const pw = 258;
  const ph = peerChecksum !== null ? 76 : 64;

  ctx.save();
  ctx.fillStyle = 'rgba(7, 11, 22, 0.84)';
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
    `FRAME:${state.frame}  HASH:${hashHex}  HITSTOP:${state.hitstopFrames}`,
    px + 6,
    py + 12,
  );

  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(
    `P1:${f0.action}(${f0.actionFrame}) ${f0.currentMove ?? '-'} ADV:${f0.lastFrameAdvantage >= 0 ? '+' : ''}${f0.lastFrameAdvantage}f`,
    px + 6,
    py + 24,
  );
  ctx.fillText(
    `P2:${f1.action}(${f1.actionFrame}) ${f1.currentMove ?? '-'} ADV:${f1.lastFrameAdvantage >= 0 ? '+' : ''}${f1.lastFrameAdvantage}f`,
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
  ctx.fillText('BOXES: [YEL]Push [CYN]Hurt [RED]Hit [MAG]Proj', px + 6, py + 59);

  if (peerChecksum !== null) {
    const peerHex = `0x${peerChecksum.toString(16).padStart(8, '0')}`;
    ctx.fillStyle = stats.desyncDetected ? '#f87171' : '#fde047';
    ctx.fillText(
      `NET SIM PEER-B:${peerHex}  STATUS:${stats.desyncDetected ? 'DESYNC!' : 'DETERMINISTIC OK'}`,
      px + 6,
      py + 70,
    );
  }

  ctx.restore();
}
