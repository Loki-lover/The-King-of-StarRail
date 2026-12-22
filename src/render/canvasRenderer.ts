import { VIEWPORT_HEIGHT, VIEWPORT_WIDTH } from '@engine/core/constants';
import { fromFixed } from '@engine/math/fixed';
import type { FighterDef } from '@engine/types/fighter';
import type { RollbackStats } from '@engine/types/netcode';
import type { StageDef } from '@engine/types/stage';
import type { FighterState, GameState, SimEvent } from '@engine/types/state';
import { STAGE_LIST } from '@game/data/stages';
import { FightingCamera } from './camera';
import { renderDebugBoxes, renderDebugTelemetryHD } from './debugOverlay';
import { HudRenderer } from './hudRenderer';
import { renderProceduralFighter, renderProjectile } from './proceduralSprites';
import { ALL_SPRITE_MANIFESTS } from './spriteManifests';
import { SpriteRegistry } from './spriteRegistry';
import { StageRenderer } from './stageRenderer';
import { VfxManager } from './vfx';

interface AfterimageGhost {
  fighterId: string;
  clipKey: string;
  actionFrame: number;
  enhanced: boolean;
  x: number;
  y: number;
  facing: 1 | -1;
  alpha: number;
}

/**
 * Dual-Layer Canvas Compositor:
 * - Layer 1 (`pixelCanvas`, 640x360, image-rendering: pixelated):
 *   Pure pixel-art characters, multi-frame sprite animations, stage backgrounds, projectiles,
 *   pixel sparks/shockwaves, and world collision boxes.
 * - Layer 2 (`hudCanvas`, native HiDPI resolution × devicePixelRatio):
 *   Razor-sharp non-pixelated UI fonts, HUD bars, portraits, floating damage/Break text,
 *   Ultimate cut-in banners, and F1 debug telemetry.
 */
export class CanvasRenderer {
  private readonly pixelCtx: CanvasRenderingContext2D;
  private readonly hudCanvas: HTMLCanvasElement;
  private readonly hudCtx: CanvasRenderingContext2D;

  readonly camera = new FightingCamera();
  readonly vfx = new VfxManager();
  readonly hud = new HudRenderer();
  readonly sprites = new SpriteRegistry();
  readonly stageRenderer = new StageRenderer();

  private readonly afterimages: AfterimageGhost[] = [];

  showDebug = false;

  constructor(pixelCanvas: HTMLCanvasElement, hudCanvas: HTMLCanvasElement) {
    pixelCanvas.width = VIEWPORT_WIDTH;
    pixelCanvas.height = VIEWPORT_HEIGHT;
    const pixelCtx = pixelCanvas.getContext('2d');
    if (!pixelCtx) {
      throw new Error('Could not initialize 2D pixel canvas context.');
    }
    pixelCtx.imageSmoothingEnabled = false;
    this.pixelCtx = pixelCtx;

    this.hudCanvas = hudCanvas;
    const hudCtx = hudCanvas.getContext('2d');
    if (!hudCtx) {
      throw new Error('Could not initialize 2D HD HUD canvas context.');
    }
    this.hudCtx = hudCtx;

    for (const manifest of ALL_SPRITE_MANIFESTS) {
      this.sprites.registerManifest(manifest);
    }
    this.stageRenderer.preload(STAGE_LIST);
    this.syncHudCanvasResolution();
  }

  reset(p1MaxHp: number, p2MaxHp: number): void {
    this.vfx.clear();
    this.afterimages.length = 0;
    this.hud.reset(p1MaxHp, p2MaxHp);
    this.camera.shakeIntensity = 0;
  }

  handleEvents(events: readonly SimEvent[], stage: StageDef): void {
    this.vfx.handleEvents(events, this.camera, stage.floorImageY);
  }

  render(
    state: Readonly<GameState>,
    defs: readonly [FighterDef, FighterDef],
    stage: StageDef,
    rollbackStats: RollbackStats,
    peerChecksum: number | null,
  ): void {
    this.syncHudCanvasResolution();

    this.camera.update(state);
    this.vfx.update(state, stage.floorImageY);
    this.updateAfterimages(state);

    const camX = this.camera.getRenderX();
    const camY = this.camera.getRenderY();
    const dimFactor = state.superFlashFrames > 0 ? 0.56 : 0;

    // =========================================================================
    // LAYER 1: PIXEL-ART WORLD CANVAS (640x360, crisp pixel art ONLY!)
    // =========================================================================
    const ctx = this.pixelCtx;
    ctx.imageSmoothingEnabled = false;
    ctx.save();

    if (Math.abs(this.camera.zoom - 1) > 0.002) {
      ctx.translate(VIEWPORT_WIDTH / 2, VIEWPORT_HEIGHT / 2);
      ctx.scale(this.camera.zoom, this.camera.zoom);
      ctx.translate(-VIEWPORT_WIDTH / 2, -VIEWPORT_HEIGHT / 2);
    }

    this.stageRenderer.render(ctx, stage, state.fighters, camX, camY, state.frame, dimFactor);
    this.renderAfterimages(ctx, stage, camX, camY);

    const drawOrder: [0 | 1, 0 | 1] =
      state.fighters[0].action === 'attack' && state.fighters[1].action !== 'attack'
        ? [1, 0]
        : [0, 1];

    for (const idx of drawOrder) {
      this.drawFighter(
        ctx,
        state.fighters[idx],
        defs[idx],
        stage,
        camX,
        camY,
        state.frame,
        state.hitstopFrames > 0,
      );
    }

    for (const proj of state.projectiles) {
      renderProjectile(ctx, proj, stage.floorImageY, camX, camY, state.frame);
    }

    this.vfx.renderWorld(ctx, camX, camY);

    if (this.showDebug) {
      renderDebugBoxes(ctx, state, defs, stage, camX, camY);
    }

    ctx.restore();
    this.vfx.renderScreenFlash(ctx, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    // =========================================================================
    // LAYER 2: NATIVE HiDPI HD TEXT & HUD CANVAS (crystal-clear typography!)
    // =========================================================================
    const hCtx = this.hudCtx;
    hCtx.setTransform(1, 0, 0, 1, 0, 0);
    hCtx.clearRect(0, 0, this.hudCanvas.width, this.hudCanvas.height);

    const scaleX = this.hudCanvas.width / VIEWPORT_WIDTH;
    const scaleY = this.hudCanvas.height / VIEWPORT_HEIGHT;
    hCtx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    hCtx.imageSmoothingEnabled = true;

    // Crisp HD floating damage / Break / Perfect Guard popups (synced to camera zoom!)
    hCtx.save();
    if (Math.abs(this.camera.zoom - 1) > 0.002) {
      hCtx.translate(VIEWPORT_WIDTH / 2, VIEWPORT_HEIGHT / 2);
      hCtx.scale(this.camera.zoom, this.camera.zoom);
      hCtx.translate(-VIEWPORT_WIDTH / 2, -VIEWPORT_HEIGHT / 2);
    }
    this.vfx.renderPopupsHD(hCtx, camX, camY);
    hCtx.restore();

    // Crisp HD HUD (portraits, HP/Toughness/SP/Ult, announcements, Super Flash cut-in)
    this.hud.render(hCtx, state, defs, this.sprites);

    // Crisp HD F1 Debug Telemetry text panel
    if (this.showDebug) {
      renderDebugTelemetryHD(hCtx, state, stage, rollbackStats, peerChecksum);
    }
  }

  private syncHudCanvasResolution(): void {
    const rect = this.hudCanvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const targetW = Math.max(VIEWPORT_WIDTH * 2, Math.round(rect.width * dpr));
    const targetH = Math.max(VIEWPORT_HEIGHT * 2, Math.round(rect.height * dpr));
    if (this.hudCanvas.width !== targetW || this.hudCanvas.height !== targetH) {
      this.hudCanvas.width = targetW;
      this.hudCanvas.height = targetH;
    }
  }

  private resolveClipKey(fighter: FighterState): string {
    if (fighter.action === 'attack' && fighter.currentMove) {
      return fighter.currentMove;
    }
    if (fighter.action === 'airborne') {
      const vyPx = fromFixed(fighter.vy);
      if (Math.abs(vyPx) < 2.2 && this.sprites.hasClip(fighter.fighterId, 'jump_apex')) {
        return 'jump_apex';
      }
      return vyPx >= 0 ? 'jump_up' : 'jump_fall';
    }
    if (
      !fighter.grounded &&
      (fighter.action === 'dash_f' || fighter.action === 'dash_b') &&
      this.sprites.hasClip(fighter.fighterId, 'air_dash')
    ) {
      return 'air_dash';
    }
    if (
      fighter.action === 'blockstun' &&
      fighter.stunFrames <= 4 &&
      this.sprites.hasClip(fighter.fighterId, 'parry')
    ) {
      return 'parry';
    }
    if (
      fighter.action === 'idle' &&
      fighter.enhancedFrames > 0 &&
      this.sprites.hasClip(fighter.fighterId, 'enhanced_idle')
    ) {
      return 'enhanced_idle';
    }
    return fighter.action;
  }

  private updateAfterimages(state: Readonly<GameState>): void {
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const g = this.afterimages[i]!;
      g.alpha -= 0.09;
      if (g.alpha <= 0.02) {
        this.afterimages.splice(i, 1);
      }
    }

    if (state.hitstopFrames > 0 || state.superFlashFrames > 0) return;

    for (let i = 0; i < 2; i++) {
      const f = state.fighters[i]!;
      const activeTrail =
        f.action === 'dash_f' ||
        f.action === 'dash_b' ||
        (f.action === 'attack' && (f.currentMove === 'skill' || f.currentMove === 'ultimate')) ||
        (f.enhancedFrames > 0 && state.frame % 6 === 0);

      if (activeTrail && state.frame % 3 === 0) {
        this.afterimages.push({
          fighterId: f.fighterId,
          clipKey: this.resolveClipKey(f),
          actionFrame: f.actionFrame,
          enhanced: f.enhancedFrames > 0,
          x: fromFixed(f.x),
          y: fromFixed(f.y),
          facing: f.facing,
          alpha: 0.4,
        });
      }
    }
  }

  private renderAfterimages(
    ctx: CanvasRenderingContext2D,
    stage: StageDef,
    camX: number,
    camY: number,
  ): void {
    for (const g of this.afterimages) {
      const sprite = this.sprites.resolveFrame(g.fighterId, g.clipKey, g.actionFrame, g.enhanced);
      if (!sprite) continue;
      const sx = Math.round(g.x - camX);
      const sy = Math.round(stage.floorImageY - g.y - camY);
      const anchorX = (sprite.rect.anchorX ?? sprite.rect.w / 2) * sprite.scale;
      const anchorY = (sprite.rect.anchorY ?? sprite.rect.h) * sprite.scale;

      ctx.save();
      ctx.globalAlpha = g.alpha;
      ctx.translate(sx, sy);
      ctx.scale(g.facing, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        sprite.image,
        sprite.rect.x,
        sprite.rect.y,
        sprite.rect.w,
        sprite.rect.h,
        Math.round(-anchorX),
        Math.round(-anchorY),
        Math.round(sprite.rect.w * sprite.scale),
        Math.round(sprite.rect.h * sprite.scale),
      );
      ctx.restore();
    }
  }

  private findShadowAltitude(fighter: FighterState, stage: StageDef): number {
    let bestY = 0;
    for (const plat of stage.platforms) {
      if (
        fighter.y >= plat.y &&
        fighter.x >= plat.x - 10000 &&
        fighter.x <= plat.x + plat.width + 10000
      ) {
        const py = fromFixed(plat.y);
        if (py > bestY) bestY = py;
      }
    }
    return bestY;
  }

  private drawFighter(
    ctx: CanvasRenderingContext2D,
    fighter: FighterState,
    def: FighterDef,
    stage: StageDef,
    camX: number,
    camY: number,
    globalFrame: number,
    inHitstop: boolean,
  ): void {
    const clipKey = this.resolveClipKey(fighter);
    const sprite = this.sprites.resolveFrame(
      fighter.fighterId,
      clipKey,
      fighter.actionFrame,
      fighter.enhancedFrames > 0,
    );

    const worldX = fromFixed(fighter.x);
    const worldY = fromFixed(fighter.y);
    const sx = Math.round(worldX - camX);
    const sy = Math.round(stage.floorImageY - worldY - camY);

    // Dynamic contact shadow projected onto the platform or floor directly beneath fighter.
    const shadowAlt = this.findShadowAltitude(fighter, stage);
    const heightAboveShadow = Math.max(0, worldY - shadowAlt);
    const shadowY = Math.round(stage.floorImageY - shadowAlt - camY);
    const shadowScale = Math.max(0.35, 1 - heightAboveShadow / 180);

    ctx.save();
    ctx.fillStyle = 'rgba(4, 8, 18, 0.56)';
    ctx.beginPath();
    ctx.ellipse(sx, shadowY + 2, Math.round(22 * shadowScale), 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (!sprite) {
      renderProceduralFighter(ctx, fighter, def, stage.floorImageY, camX, camY, globalFrame);
      return;
    }

    const { image, rect, scale } = sprite;
    const anchorX = (rect.anchorX ?? rect.w / 2) * scale;
    const anchorY = (rect.anchorY ?? rect.h) * scale;

    let shakeX = 0;
    let bobY = 0;
    let scaleX = 1;
    let scaleY = 1;
    let rot = 0;

    if (inHitstop && (fighter.action === 'hitstun' || fighter.action === 'weakness_broken')) {
      shakeX = globalFrame % 2 === 0 ? -3 : 3;
    }

    if (fighter.action === 'jump_squat') {
      scaleX = 1.09;
      scaleY = 0.89;
    } else if (fighter.action === 'turn') {
      // Crisp skid brake squash during turnaround pivot!
      scaleX = fighter.actionFrame <= 2 ? 0.86 : 1.04;
      scaleY = fighter.actionFrame <= 2 ? 1.03 : 0.98;
    } else if (
      (fighter.action === 'knockdown' || fighter.action === 'ko') &&
      !this.sprites.hasNativeKnockdown(fighter.fighterId)
    ) {
      rot = -Math.PI * 0.42;
      bobY = -6;
    }

    ctx.save();
    ctx.translate(sx + shakeX, sy + bobY);

    if (fighter.invincibleFrames > 0 && fighter.actionFrame % 4 < 2) {
      ctx.globalAlpha = 0.65;
    }

    // Firefly Complete Combustion flaming aura halo behind sprite.
    if (fighter.enhancedFrames > 0) {
      const auraPulse = 36 + Math.sin(globalFrame * 0.25) * 4;
      const grad = ctx.createRadialGradient(0, -40, 4, 0, -40, auraPulse);
      grad.addColorStop(0, 'rgba(255, 145, 36, 0.46)');
      grad.addColorStop(0.6, 'rgba(255, 92, 24, 0.22)');
      grad.addColorStop(1, 'rgba(255, 92, 24, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, -40, auraPulse, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.scale(fighter.facing * scaleX, scaleY);
    if (rot !== 0) {
      ctx.rotate(rot);
    }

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

    if (fighter.action === 'guard' || fighter.action === 'blockstun') {
      ctx.strokeStyle = fighter.guardJustPressedFrames > 0 ? '#fef08a' : '#7dd3fc';
      ctx.lineWidth = fighter.guardJustPressedFrames > 0 ? 3 : 2;
      ctx.beginPath();
      ctx.arc(14, -40, 28, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
    }

    if (fighter.action === 'weakness_broken') {
      for (let i = 0; i < 3; i++) {
        const ang = globalFrame * 0.2 + (i * Math.PI * 2) / 3;
        const stx = Math.round(Math.cos(ang) * 20);
        const sty = Math.round(-88 + Math.sin(ang) * 6);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(stx - 2, sty - 2, 4, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(stx - 1, sty - 1, 2, 2);
      }
    }

    ctx.restore();
  }
}
