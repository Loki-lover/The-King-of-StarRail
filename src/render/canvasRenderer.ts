import { STAGE_FLOOR_SCREEN_Y, VIEWPORT_HEIGHT, VIEWPORT_WIDTH } from '@engine/core/constants';
import { fromFixed } from '@engine/math/fixed';
import type { FighterDef } from '@engine/types/fighter';
import type { RollbackStats } from '@engine/types/netcode';
import type { FighterState, GameState, SimEvent } from '@engine/types/state';
import { FightingCamera } from './camera';
import { renderDebugOverlay } from './debugOverlay';
import { HudRenderer } from './hudRenderer';
import { renderProceduralFighter, renderProjectile } from './proceduralSprites';
import { SpriteRegistry } from './spriteRegistry';
import { renderStage } from './stageRenderer';
import { VfxManager } from './vfx';

/**
 * Master 640x360 pixel-art HTML5 Canvas renderer.
 * Strictly read-only over GameState — never mutates simulation state.
 */
export class CanvasRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  readonly camera = new FightingCamera();
  readonly vfx = new VfxManager();
  readonly hud = new HudRenderer();
  readonly sprites = new SpriteRegistry();

  showDebug = false;

  constructor(canvas: HTMLCanvasElement) {
    canvas.width = VIEWPORT_WIDTH;
    canvas.height = VIEWPORT_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context.');
    }
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
  }

  reset(p1MaxHp: number, p2MaxHp: number): void {
    this.vfx.clear();
    this.hud.reset(p1MaxHp, p2MaxHp);
    this.camera.shakeIntensity = 0;
  }

  handleEvents(events: readonly SimEvent[]): void {
    this.vfx.handleEvents(events, this.camera);
  }

  render(
    state: Readonly<GameState>,
    defs: readonly [FighterDef, FighterDef],
    rollbackStats: RollbackStats,
    peerChecksum: number | null,
  ): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    this.camera.update(state);
    this.vfx.update(state);

    const camX = this.camera.getRenderX();
    const camY = this.camera.getRenderY();
    const dimFactor = state.superFlashFrames > 0 ? 0.58 : 0;

    // 1. Background & Arena Stage
    renderStage(ctx, camX, camY, state.frame, dimFactor);

    // 2. Fighters (draw active attacker on top so attack silhouettes pop!)
    const drawOrder: [0 | 1, 0 | 1] =
      state.fighters[0].action === 'attack' && state.fighters[1].action !== 'attack'
        ? [1, 0]
        : [0, 1];

    for (const idx of drawOrder) {
      const f = state.fighters[idx];
      const def = defs[idx];
      this.drawFighter(ctx, f, def, camX, camY, state.frame);
    }

    // 3. Projectiles
    for (const proj of state.projectiles) {
      renderProjectile(ctx, proj, camX, camY, state.frame);
    }

    // 4. World-space VFX (sparks, shockwaves, floating damage/Break text)
    this.vfx.renderWorld(ctx, camX, camY);

    // 5. Optional F1 Hitbox / Rollback Debug Overlay
    if (this.showDebug) {
      renderDebugOverlay(ctx, state, defs, camX, camY, rollbackStats, peerChecksum);
    }

    // 6. Screen Flash (Weakness Break / Super Flash / KO)
    this.vfx.renderScreenFlash(ctx, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    // 7. Fighting HUD & Announcements
    this.hud.render(ctx, state, defs);
  }

  private drawFighter(
    ctx: CanvasRenderingContext2D,
    fighter: FighterState,
    def: FighterDef,
    camX: number,
    camY: number,
    globalFrame: number,
  ): void {
    const clipKey =
      fighter.action === 'attack' && fighter.currentMove
        ? fighter.currentMove
        : fighter.action;
    const sprite = this.sprites.resolveFrame(
      fighter.fighterId,
      clipKey,
      fighter.actionFrame,
      fighter.enhancedFrames > 0,
    );

    if (sprite) {
      const { image, rect, scale } = sprite;
      const sx = Math.round(fromFixed(fighter.x) - camX);
      const sy = Math.round(STAGE_FLOOR_SCREEN_Y - fromFixed(fighter.y) - camY);
      const anchorX = (rect.anchorX ?? rect.w / 2) * scale;
      const anchorY = (rect.anchorY ?? rect.h) * scale;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(fighter.facing, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        image,
        rect.x,
        rect.y,
        rect.w,
        rect.h,
        Math.round(-anchorX),
        Math.round(-anchorY),
        Math.round(rect.w * scale),
        Math.round(rect.h * scale),
      );
      ctx.restore();
      return;
    }

    renderProceduralFighter(ctx, fighter, def, camX, camY, globalFrame);
  }
}
