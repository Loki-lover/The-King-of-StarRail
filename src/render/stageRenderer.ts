import { STAGE_WIDTH, VIEWPORT_HEIGHT, VIEWPORT_WIDTH } from '@engine/core/constants';
import { fromFixed } from '@engine/math/fixed';
import type { StageDef } from '@engine/types/stage';
import type { FighterState } from '@engine/types/state';
import { STAGE_IMAGE_HEIGHT } from './camera';

interface StageAssetEntry {
  url: string;
  image: HTMLImageElement;
  ready: boolean;
}

/**
 * Renders the hi-bit pixel art Honkai: Star Rail stages (720x405) plus subtle
 * interactive glowing platform deck edge cues when fighters stand on or hover above platforms.
 */
export class StageRenderer {
  private readonly cache = new Map<string, StageAssetEntry>();

  preload(stages: readonly StageDef[]): void {
    for (const s of stages) {
      this.ensureLoaded(s);
    }
  }

  render(
    ctx: CanvasRenderingContext2D,
    stage: StageDef,
    fighters: readonly [FighterState, FighterState],
    camX: number,
    camY: number,
    frame: number,
    dimFactor: number,
  ): void {
    const entry = this.ensureLoaded(stage);
    const worldW = fromFixed(STAGE_WIDTH);

    if (entry.ready) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(entry.image, -camX, -camY, worldW, STAGE_IMAGE_HEIGHT);
    } else {
      // Clean dark cosmos fallback during initial image load.
      const grad = ctx.createLinearGradient(0, 0, 0, VIEWPORT_HEIGHT);
      grad.addColorStop(0, '#070c1a');
      grad.addColorStop(1, '#18294a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
    }

    // Subtle animated atmospheric firefly/starlight motes over the backdrop.
    ctx.save();
    for (let i = 0; i < 12; i++) {
      const mx = ((i * 79 + Math.floor(frame * 0.35)) % 680) - 20;
      const my = 44 + ((i * 37) % 210) + Math.round(Math.sin(frame * 0.04 + i) * 5);
      ctx.fillStyle = i % 2 === 0 ? stage.secondaryColor : stage.accentColor;
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(frame * 0.07 + i);
      ctx.fillRect(mx, my, 2, 2);
    }
    ctx.restore();

    // Subtle interactive luminous surface shimmer on jumpable elevated platforms!
    for (const plat of stage.platforms) {
      const px = Math.round(fromFixed(plat.x) - camX);
      const py = Math.round(stage.floorImageY - fromFixed(plat.y) - camY);
      const pw = Math.round(fromFixed(plat.width));

      const occupied = fighters.some((f) => f.standingPlatformId === plat.id);
      const pulse = 0.32 + 0.18 * Math.sin(frame * 0.08);

      ctx.save();
      // Subtle top walkable guide shimmer (brightens cleanly when a fighter stands on it!)
      ctx.fillStyle = occupied ? stage.accentColor : stage.secondaryColor;
      ctx.globalAlpha = occupied ? 0.55 : pulse * 0.45;
      ctx.fillRect(px + 4, py - 1, pw - 8, 2);

      // Tiny corner chevron markers so players immediately read one-way platform edges!
      ctx.globalAlpha = occupied ? 0.8 : 0.42;
      ctx.fillStyle = stage.accentColor;
      ctx.fillRect(px + 2, py - 2, 4, 2);
      ctx.fillRect(px + pw - 6, py - 2, 4, 2);
      ctx.restore();
    }

    // Dramatic dim overlay during Ultimate Super Flash.
    if (dimFactor > 0) {
      ctx.fillStyle = `rgba(4, 7, 16, ${dimFactor})`;
      ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
    }
  }

  private ensureLoaded(stage: StageDef): StageAssetEntry {
    const existing = this.cache.get(stage.id);
    if (existing && existing.url === stage.backgroundUrl) {
      return existing;
    }
    const image = new Image();
    const entry: StageAssetEntry = {
      url: stage.backgroundUrl,
      image,
      ready: false,
    };
    image.onload = () => {
      entry.ready = true;
    };
    image.src = stage.backgroundUrl;
    this.cache.set(stage.id, entry);
    return entry;
  }
}
