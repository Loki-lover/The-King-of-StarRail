import { STAGE_WIDTH, VIEWPORT_HEIGHT, VIEWPORT_WIDTH } from '@engine/core/constants';
import { fromFixed } from '@engine/math/fixed';
import type { GameState } from '@engine/types/state';

/** Full world-space pixel height of the 16:9 stage image (720x405). */
export const STAGE_IMAGE_HEIGHT = 405;

/**
 * Presentation-only 2D platform-fighter camera:
 * - Tracks both horizontal midpoint (camX ∈ [0, 80]) and vertical altitude lift (camY ∈ [0, 45])
 *   so aerial and upper-platform duels stay cleanly framed below the top HUD!
 * - Drives crisp impact screen shake and subtle dramatic Super Flash / Break zoom pulse.
 */
export class FightingCamera {
  x = 40;
  y = STAGE_IMAGE_HEIGHT - VIEWPORT_HEIGHT; // 45 at ground floor
  zoom = 1;
  targetZoom = 1;
  shakeIntensity = 0;
  shakeOffsetX = 0;
  shakeOffsetY = 0;

  private readonly maxCameraX = Math.max(0, fromFixed(STAGE_WIDTH) - VIEWPORT_WIDTH);
  private readonly maxCameraY = Math.max(0, STAGE_IMAGE_HEIGHT - VIEWPORT_HEIGHT);

  triggerShake(intensity: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  triggerZoomPulse(amount: number): void {
    this.zoom = Math.max(this.zoom, amount);
  }

  update(state: Readonly<GameState>): void {
    const f0x = fromFixed(state.fighters[0].x);
    const f1x = fromFixed(state.fighters[1].x);
    const f0y = fromFixed(state.fighters[0].y);
    const f1y = fromFixed(state.fighters[1].y);

    const midX = (f0x + f1x) * 0.5;
    const targetX = Math.max(0, Math.min(this.maxCameraX, midX - VIEWPORT_WIDTH * 0.5));

    // Smooth vertical camera lift when either fighter jumps onto elevated platforms!
    const peakY = Math.max(f0y, f1y);
    const avgY = (f0y + f1y) * 0.5;
    const desiredLift = Math.min(this.maxCameraY, peakY * 0.24 + avgY * 0.14);
    const targetY = Math.max(0, Math.min(this.maxCameraY, this.maxCameraY - desiredLift));

    this.x += (targetX - this.x) * 0.16;
    this.y += (targetY - this.y) * 0.14;

    this.targetZoom = state.superFlashFrames > 0 ? 1.035 : state.koSlowMoFrames > 0 ? 1.04 : 1;
    this.zoom += (this.targetZoom - this.zoom) * 0.15;

    if (this.shakeIntensity > 0.25) {
      const phase = state.frame * 2.1;
      this.shakeOffsetX = Math.round(Math.cos(phase * 3.1) * this.shakeIntensity);
      this.shakeOffsetY = Math.round(Math.sin(phase * 4.3) * this.shakeIntensity);
      this.shakeIntensity *= 0.8;
    } else {
      this.shakeIntensity = 0;
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }
  }

  getRenderX(): number {
    return Math.round(this.x) + this.shakeOffsetX;
  }

  getRenderY(): number {
    return Math.round(this.y) + this.shakeOffsetY;
  }
}
