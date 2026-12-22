import { STAGE_WIDTH, VIEWPORT_WIDTH } from '@engine/core/constants';
import { fromFixed } from '@engine/math/fixed';
import type { GameState } from '@engine/types/state';

/**
 * Presentation-only 2D fighting game camera with smooth midpoint tracking and impact shake.
 */
export class FightingCamera {
  x = 160;
  shakeIntensity = 0;
  shakeOffsetX = 0;
  shakeOffsetY = 0;

  private readonly maxCameraX = fromFixed(STAGE_WIDTH) - VIEWPORT_WIDTH;

  triggerShake(intensity: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  update(state: Readonly<GameState>): void {
    const f0x = fromFixed(state.fighters[0].x);
    const f1x = fromFixed(state.fighters[1].x);
    const midX = (f0x + f1x) * 0.5;
    const targetX = Math.max(0, Math.min(this.maxCameraX, midX - VIEWPORT_WIDTH * 0.5));

    // Smooth camera pan (snaps faster during super flash).
    this.x += (targetX - this.x) * 0.18;

    if (this.shakeIntensity > 0.25) {
      const phase = state.frame * 1.9;
      this.shakeOffsetX = Math.round(Math.cos(phase * 3.1) * this.shakeIntensity);
      this.shakeOffsetY = Math.round(Math.sin(phase * 4.3) * this.shakeIntensity);
      this.shakeIntensity *= 0.82;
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
    return this.shakeOffsetY;
  }
}
