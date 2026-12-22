import { VIEWPORT_HEIGHT, VIEWPORT_WIDTH } from '@engine/core/constants';
import { fromFixed } from '@engine/math/fixed';
import type { FighterDef } from '@engine/types/fighter';
import type { RollbackStats } from '@engine/types/netcode';
import type { StageDef } from '@engine/types/stage';
import type { FighterState, GameState, SimEvent } from '@engine/types/state';
import { STAGE_LIST } from '@game/data/stages';
import { FightingCamera } from './camera';
import { renderDebugOverlay } from './debugOverlay';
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
  tint: string;
}

/**
 * Master 640x360 hi-bit pixel HTML5 Canvas compositor.
 * Renders real Nano Banana sprite sheets, pixel stage backgrounds with jumpable platforms,
 * motion afterimages, surface-projected shadows, VFX, and the redesigned Star Rail HUD.
 */
export class CanvasRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  readonly camera = new FightingCamera();
  readonly vfx = new VfxManager();
  readonly hud = new HudRenderer();
  readonly sprites = new SpriteRegistry();
  readonly stageRenderer = new StageRenderer();

  private readonly afterimages: AfterimageGhost[] = [];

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

    // Register all generated Nano Banana hi-bit pixel character atlases & portraits!
    for (const manifest of ALL_SPRITE_MANIFESTS) {
      this.sprites.registerManifest(manifest);
    }
    this.stageRenderer.preload(STAGE_LIST);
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
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    this.camera.update(state);
    this.vfx.update(state, stage.floorImageY);
    this.updateAfterimages(state, defs);

    const camX = this.camera.getRenderX();
    const camY = this.camera.getRenderY();
    const dimFactor = state.superFlashFrames > 0 ? 0.56 : 0;

    ctx.save();
    // Apply subtle dramatic camera zoom around viewport center on Super Flash / Break / KO!
    if (Math.abs(this.camera.zoom - 1) > 0.002) {
      ctx.translate(VIEWPORT_WIDTH / 2, VIEWPORT_HEIGHT / 2);
      ctx.scale(this.camera.zoom, this.camera.zoom);
      ctx.translate(-VIEWPORT_WIDTH / 2, -VIEWPORT_HEIGHT / 2);
    }

    // 1. Hi-bit Pixel Stage Background + Interactive Jumpable Platform Shimmers
    this.stageRenderer.render(ctx, stage, state.fighters, camX, camY, state.frame, dimFactor);

    // 2. Motion Afterimages (Dash / Air-Dash / Skill / Complete Combustion trails!)
    this.renderAfterimages(ctx, stage, camX, camY);

    // 3. Fighters (draw active attacker on top so attacks visually command priority!)
    const drawOrder: [0 | 1, 0 | 1] =
      state.fighters[0].action === 'attack' && state.fighters[1].action !== 'attack'
        ? [1, 0]
        : [0, 1];

    for (const idx of drawOrder) {
      const f = state.fighters[idx];
      const def = defs[idx];
      this.drawFighter(ctx, f, def, stage, camX, camY, state.frame, state.hitstopFrames > 0);
    }

    // 4. Projectiles
    for (const proj of state.projectiles) {
      renderProjectile(ctx, proj, stage.floorImageY, camX, camY, state.frame);
    }

    // 5. World-space VFX (directional hit streaks, Break shatters, popups)
    this.vfx.renderWorld(ctx, camX, camY);

    // 6. Optional F1 Hitbox / Platform / Rollback Debug Overlay
    if (this.showDebug) {
      renderDebugOverlay(ctx, state, defs, stage, camX, camY, rollbackStats, peerChecksum);
    }

    ctx.restore();

    // 7. Screen Flash (unzoomed full viewport)
    this.vfx.renderScreenFlash(ctx, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    // 8. Redesigned Honkai: Star Rail Pixel HUD
    this.hud.render(ctx, state, defs, this.sprites);
  }

  private updateAfterimages(
    state: Readonly<GameState>,
    defs: readonly [FighterDef, FighterDef],
  ): void {
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const g = this.afterimages[i]!;
      g.alpha -= 0.085;
      if (g.alpha <= 0.02) {
        this.afterimages.splice(i, 1);
      }
    }

    if (state.hitstopFrames > 0 || state.superFlashFrames > 0) return;

    for (let i = 0; i < 2; i++) {
      const f = state.fighters[i]!;
      const def = defs[i]!;
      const activeTrail =
        f.action === 'dash_f' ||
        f.action === 'dash_b' ||
        (f.action === 'attack' && (f.currentMove === 'skill' || f.currentMove === 'ultimate')) ||
        (f.enhancedFrames > 0 && state.frame % 6 === 0);

      if (activeTrail && state.frame % 3 === 0) {
        const clipKey =
          f.action === 'attack' && f.currentMove ? f.currentMove : f.action;
        this.afterimages.push({
          fighterId: f.fighterId,
          clipKey,
          actionFrame: f.actionFrame,
          enhanced: f.enhancedFrames > 0,
          x: fromFixed(f.x),
          y: fromFixed(f.y),
          facing: f.facing,
          alpha: 0.42,
          tint: f.enhancedFrames > 0 ? def.palette.enhancedGlow : def.palette.weaponGlow,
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

    const worldX = fromFixed(fighter.x);
    const worldY = fromFixed(fighter.y);
    const sx = Math.round(worldX - camX);
    const sy = Math.round(stage.floorImageY - worldY - camY);

    // 1. Dynamic contact shadow projected onto the platform or floor directly beneath fighter!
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

    // 2. Micro-animation juice (breathing, walk stride bob, squash/stretch, hitstop shake!).
    let shakeX = 0;
    let bobY = 0;
    let scaleX = 1;
    let scaleY = 1;
    let rot = 0;

    if (inHitstop && (fighter.action === 'hitstun' || fighter.action === 'weakness_broken')) {
      shakeX = globalFrame % 2 === 0 ? -3 : 3;
    }

    if (fighter.action === 'idle') {
      const breath = Math.sin(fighter.actionFrame * 0.11);
      scaleY = 1 + breath * 0.018;
      scaleX = 1 - breath * 0.012;
    } else if (fighter.action === 'walk_f' || fighter.action === 'walk_b') {
      bobY = -Math.abs(Math.round(Math.sin(fighter.actionFrame * 0.34) * 3));
    } else if (fighter.action === 'jump_squat') {
      scaleX = 1.1;
      scaleY = 0.88;
    } else if (fighter.action === 'knockdown' || fighter.action === 'ko') {
      rot = -Math.PI * 0.42;
      bobY = -6;
    }

    ctx.save();
    ctx.translate(sx + shakeX, sy + bobY);

    // Invincibility flicker on wakeup / backdash
    if (fighter.invincibleFrames > 0 && fighter.actionFrame % 4 < 2) {
      ctx.globalAlpha = 0.65;
    }

    // Firefly Complete Combustion flaming aura halo behind sprite!
    if (fighter.enhancedFrames > 0) {
      const auraPulse = 36 + Math.sin(globalFrame * 0.25) * 4;
      const grad = ctx.createRadialGradient(0, -40, 4, 0, -40, auraPulse);
      grad.addColorStop(0, 'rgba(255, 145, 36, 0.45)');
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

    // Guard luminous hexagonal energy barrier arc in front of fighter
    if (fighter.action === 'guard' || fighter.action === 'blockstun') {
      ctx.strokeStyle = fighter.guardJustPressedFrames > 0 ? '#fef08a' : '#7dd3fc';
      ctx.lineWidth = fighter.guardJustPressedFrames > 0 ? 3 : 2;
      ctx.beginPath();
      ctx.arc(14, -40, 28, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
    }

    // Weakness Broken spinning golden stars overhead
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
