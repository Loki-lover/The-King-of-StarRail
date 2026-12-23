import { VIEWPORT_HEIGHT, VIEWPORT_WIDTH } from '@engine/core/constants';
import { fromFixed } from '@engine/math/fixed';
import type { StageDef } from '@engine/types/stage';
import type { FighterState } from '@engine/types/state';
import { renderStageTerrain } from './stageTerrainRenderer';

interface StageAssetEntry {
  url: string;
  image: HTMLImageElement;
  ready: boolean;
}

/**
 * Multi-Layer Parallax & Architectural Terrain Stage Compositor:
 * - Layer 0: Unobstructed hi-bit pixel panoramic sky / cosmic vista (`0.30×` parallax scroll)
 * - Layer 1: Atmospheric midground depth accents (sweeping spotlights, floating dream bubbles,
 *            nebula shimmer) at `0.55×` parallax
 * - Layer 2: 1:1 world-space pixel-exact architectural terrain (`renderStageTerrain`) spanning
 *            the full 3× stage width (2160×520)
 * - Layer 3: Foreground drifting starlight/firefly motes + Super Flash dramatic dimming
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
    zoom: number,
    frame: number,
    dimFactor: number,
  ): void {
    const entry = this.ensureLoaded(stage);
    const worldW = fromFixed(stage.width);
    const worldH = stage.height;

    const effZoom = Math.max(0.5, zoom);
    const halfVisW = (VIEWPORT_WIDTH * 0.5) / effZoom;
    const halfVisH = (VIEWPORT_HEIGHT * 0.5) / effZoom;
    const camCenterX = camX + VIEWPORT_WIDTH * 0.5;
    const camCenterY = camY + VIEWPORT_HEIGHT * 0.5;
    const visLeft = camCenterX - halfVisW;
    const visRight = camCenterX + halfVisW;
    const visTop = camCenterY - halfVisH;
    const visBottom = camCenterY + halfVisH;

    // -------------------------------------------------------------------------
    // LAYER 0: FAR PANORAMIC PIXEL SKY / SPACE VISTA (smooth 0.30x parallax!)
    // -------------------------------------------------------------------------
    if (entry.ready) {
      // Map camera normalized progress [0..1] cleanly across the 1120x630 unobstructed panorama
      // so the entire 2160x520 world scrolls smoothly with zero stretching & zero blank edges!
      const drawW = 1240;
      const drawH = 698; // Exact 16:9 ratio of 1120x630!
      const panSpanX = Math.max(1, worldW - halfVisW * 2);
      const normX = Math.max(0, Math.min(1, (visLeft) / panSpanX));
      const panSpanY = Math.max(1, worldH - halfVisH * 2);
      const normY = Math.max(0, Math.min(1, (visTop) / panSpanY));

      const skyLeftWorld = visLeft - normX * Math.max(0, drawW - halfVisW * 2);
      const skyTopWorld = visTop - (0.35 + normY * 0.45) * Math.max(0, drawH - halfVisH * 2);

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        entry.image,
        Math.round(skyLeftWorld - camX),
        Math.round(skyTopWorld - camY),
        drawW,
        drawH,
      );

      // Subtle atmospheric depth mist unifying far panorama with foreground architecture!
      const mist = ctx.createLinearGradient(0, visTop - camY, 0, visBottom - camY);
      if (stage.platformStyle === 'penacony_gold') {
        mist.addColorStop(0, 'rgba(9, 14, 32, 0.08)');
        mist.addColorStop(0.68, 'rgba(18, 20, 42, 0.16)');
        mist.addColorStop(1, 'rgba(9, 13, 28, 0.52)');
      } else {
        mist.addColorStop(0, 'rgba(6, 12, 24, 0.1)');
        mist.addColorStop(0.7, 'rgba(10, 18, 36, 0.18)');
        mist.addColorStop(1, 'rgba(7, 13, 26, 0.56)');
      }
      ctx.fillStyle = mist;
      ctx.fillRect(
        Math.round(visLeft - camX) - 4,
        Math.round(visTop - camY) - 4,
        Math.ceil(halfVisW * 2) + 8,
        Math.ceil(halfVisH * 2) + 8,
      );
    } else {
      const grad = ctx.createLinearGradient(0, visTop - camY, 0, visBottom - camY);
      grad.addColorStop(0, '#070c1a');
      grad.addColorStop(1, '#18294a');
      ctx.fillStyle = grad;
      ctx.fillRect(
        Math.round(visLeft - camX) - 4,
        Math.round(visTop - camY) - 4,
        Math.ceil(halfVisW * 2) + 8,
        Math.ceil(halfVisH * 2) + 8,
      );
    }

    // -------------------------------------------------------------------------
    // LAYER 1: ANIMATED MIDGROUND PARALLAX AMBIENCE (0.55x parallax)
    // -------------------------------------------------------------------------
    ctx.save();
    if (stage.platformStyle === 'penacony_gold') {
      // Sweeping warm Art-Deco golden sky searchlights + rising background dream bubbles!
      for (let i = 0; i < 4; i++) {
        const baseX = 280 + i * 480 - camX * 0.55;
        const sway = Math.sin(frame * 0.014 + i * 1.9) * 90;
        ctx.fillStyle = 'rgba(253, 224, 71, 0.045)';
        ctx.beginPath();
        ctx.moveTo(baseX - 10, stage.floorImageY - camY);
        ctx.lineTo(baseX + 10, stage.floorImageY - camY);
        ctx.lineTo(baseX + sway + 72, -camY - 40);
        ctx.lineTo(baseX + sway - 72, -camY - 40);
        ctx.closePath();
        ctx.fill();
      }
      // Midground floating pastel dream bubbles
      for (let i = 0; i < 10; i++) {
        const bx = ((i * 211 + 80) % 1900) - camX * 0.55;
        const by = ((stage.floorImageY - ((frame * 0.45 + i * 67) % 380)) - camY * 0.65);
        const r = 4 + (i % 4) * 2;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(253, 224, 71, 0.34)' : 'rgba(78, 242, 200, 0.32)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(Math.round(bx), Math.round(by), r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
        ctx.fillRect(Math.round(bx - r * 0.45), Math.round(by - r * 0.45), 2, 2);
      }
    } else {
      // Subtle twinkling distant cosmos stars & soft cyan hangar light shafts!
      for (let i = 0; i < 4; i++) {
        const sx = 240 + i * 510 - camX * 0.55;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.04)';
        ctx.fillRect(Math.round(sx), Math.round(-camY), 44, stage.height);
      }
    }
    ctx.restore();

    // -------------------------------------------------------------------------
    // LAYER 2: 1:1 WORLD-SPACE ARCHITECTURAL TERRAIN (2160×520 PIXEL-EXACT!)
    // -------------------------------------------------------------------------
    renderStageTerrain(ctx, stage, fighters, camX, camY, frame, visLeft, visRight);

    // -------------------------------------------------------------------------
    // LAYER 3: ATMOSPHERIC FOREGROUND STARLIGHT MOTES
    // -------------------------------------------------------------------------
    ctx.save();
    for (let i = 0; i < 18; i++) {
      const worldMx = ((i * 137 + Math.floor(frame * 0.38)) % worldW);
      if (worldMx < visLeft - 10 || worldMx > visRight + 10) continue;
      const worldMy = 60 + ((i * 47) % 340) + Math.round(Math.sin(frame * 0.04 + i) * 5);
      ctx.fillStyle = i % 2 === 0 ? stage.secondaryColor : stage.accentColor;
      ctx.globalAlpha = 0.24 + 0.22 * Math.sin(frame * 0.07 + i);
      ctx.fillRect(Math.round(worldMx - camX), Math.round(worldMy - camY), 2, 2);
    }
    ctx.restore();

    // Dramatic dim overlay during Ultimate Super Flash.
    if (dimFactor > 0) {
      ctx.fillStyle = `rgba(4, 7, 16, ${dimFactor})`;
      ctx.fillRect(
        Math.round(visLeft - camX) - 4,
        Math.round(visTop - camY) - 4,
        Math.ceil(halfVisW * 2) + 8,
        Math.ceil(halfVisH * 2) + 8,
      );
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
