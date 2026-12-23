import { STAGE_HEIGHT, STAGE_WIDTH, VIEWPORT_HEIGHT, VIEWPORT_WIDTH } from '@engine/core/constants';
import { fromFixed } from '@engine/math/fixed';
import type { StageDef } from '@engine/types/stage';
import type { GameState } from '@engine/types/state';

/** Default world-space pixel height of panoramic multi-terrain stages (2160×520). */
export const STAGE_IMAGE_HEIGHT = STAGE_HEIGHT;

const MIN_CAMERA_ZOOM = 0.5;
const BASE_CAMERA_ZOOM = 1.0;

/**
 * Presentation-only 2D panoramic platform-fighter camera:
 * - Tracks P1 & P2 midpoint across the full 3x stage width (2160px) and multi-story height (520px).
 * - Smoothly zooms out (down to 0.78x) when fighters separate horizontally or duel on high tiers
 *   so both characters stay cleanly framed with generous tactical sightlines.
 * - Clamps camera center strictly inside `[halfVisibleW, worldW - halfVisibleW]` so zero black
 *   edge voids ever appear even while zoomed out!
 */
export class FightingCamera {
  /** Top-left of the unzoomed 640×360 reference frame centered on the camera focus point. */
  x = fromFixed(STAGE_WIDTH) * 0.5 - VIEWPORT_WIDTH * 0.5;
  y = STAGE_IMAGE_HEIGHT - VIEWPORT_HEIGHT;
  zoom = 1;
  targetZoom = 1;
  shakeIntensity = 0;
  shakeOffsetX = 0;
  shakeOffsetY = 0;

  private initialized = false;

  resetForStage(stage?: StageDef): void {
    const worldW = stage ? fromFixed(stage.width) : fromFixed(STAGE_WIDTH);
    const worldH = stage ? stage.height : STAGE_IMAGE_HEIGHT;
    this.zoom = 1;
    this.targetZoom = 1;
    this.x = Math.max(0, worldW * 0.5 - VIEWPORT_WIDTH * 0.5);
    this.y = Math.max(0, worldH - VIEWPORT_HEIGHT);
    this.shakeIntensity = 0;
    this.shakeOffsetX = 0;
    this.shakeOffsetY = 0;
    this.initialized = true;
  }

  triggerShake(intensity: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  triggerZoomPulse(amount: number): void {
    this.zoom = Math.max(this.zoom, amount);
  }

  update(state: Readonly<GameState>, stage?: StageDef): void {
    const worldW = stage ? fromFixed(stage.width) : fromFixed(STAGE_WIDTH);
    const worldH = stage ? stage.height : STAGE_IMAGE_HEIGHT;
    const floorY = stage ? stage.floorImageY : worldH - 52;

    let f0x = fromFixed(state.fighters[0].x);
    let f1x = fromFixed(state.fighters[1].x);
    let f0y = fromFixed(state.fighters[0].y);
    let f1y = fromFixed(state.fighters[1].y);

    // Puppet-Master camera framing: while channeling Garmentmaker, blend focus to midpoint
    // between Aglaea and her puppet so the player tracks both effortlessly!
    const p0 = state.fighters[0].puppet;
    if (state.fighters[0].action === 'puppet_hold' && p0?.active) {
      f0x = (f0x + fromFixed(p0.x)) * 0.5;
      f0y = Math.max(f0y, fromFixed(p0.y));
    }
    const p1 = state.fighters[1].puppet;
    if (state.fighters[1].action === 'puppet_hold' && p1?.active) {
      f1x = (f1x + fromFixed(p1.x)) * 0.5;
      f1y = Math.max(f1y, fromFixed(p1.y));
    }

    const sepX = Math.abs(f1x - f0x);
    const sepY = Math.abs(f1y - f0y);
    const peakY = Math.max(f0y, f1y);

    // Clamp minimum zoom dynamically to exact stage aspect bounds so zero black voids ever appear,
    // while allowing full-stage zoom-out (e.g. 0.50x on 1280x720) when fighters stand at opposite ends!
    const safeMinZoom = Math.max(MIN_CAMERA_ZOOM, VIEWPORT_WIDTH / worldW, VIEWPORT_HEIGHT / worldH);

    // Dynamic Smash/BVN separation zoom (keeps fighters large at close range, zooms out smoothly when apart!)
    const padX = Math.max(116, 190 - Math.max(0, sepX - 520) * 0.14);
    const neededW = sepX + padX;
    const neededH = sepY + 180;
    const fitZoomX = Math.min(BASE_CAMERA_ZOOM, Math.max(safeMinZoom, VIEWPORT_WIDTH / neededW));
    const fitZoomY = Math.min(BASE_CAMERA_ZOOM, Math.max(safeMinZoom, VIEWPORT_HEIGHT / neededH));
    let desiredZoom = Math.min(fitZoomX, fitZoomY);

    if (state.superFlashFrames > 0) {
      desiredZoom = Math.max(desiredZoom, 1.035);
    } else if (state.koSlowMoFrames > 0) {
      desiredZoom = Math.max(desiredZoom, 1.045);
    }

    this.targetZoom = Math.max(safeMinZoom, desiredZoom);
    if (!this.initialized) {
      this.zoom = this.targetZoom;
    } else {
      this.zoom += (this.targetZoom - this.zoom) * 0.1;
      // Snap cleanly to 1.0 when within 0.002 so resting close-up stays crisp integer-locked!
      if (Math.abs(this.zoom - 1) < 0.002 && Math.abs(this.targetZoom - 1) < 0.002) {
        this.zoom = 1;
      }
    }

    const effectiveZoom = Math.max(safeMinZoom, this.zoom);
    this.zoom = effectiveZoom;

    const halfVisW = (VIEWPORT_WIDTH * 0.5) / effectiveZoom;
    const halfVisH = (VIEWPORT_HEIGHT * 0.5) / effectiveZoom;

    const midX = (f0x + f1x) * 0.5;
    const targetCenterX = Math.max(halfVisW, Math.min(worldW - halfVisW, midX));

    // Vertical tracking: keep characters comfortably above bottom HUD & below top HP bars!
    const avgY = (f0y + f1y) * 0.5;
    const focusWorldAlt = avgY * 0.62 + peakY * 0.38;
    // Ideal vertical world center so fighters stand roughly 68% down the screen at ground level.
    const desiredCenterY = floorY - focusWorldAlt - 84;
    const targetCenterY = Math.max(halfVisH, Math.min(worldH - halfVisH, desiredCenterY));

    const targetX = targetCenterX - VIEWPORT_WIDTH * 0.5;
    const targetY = targetCenterY - VIEWPORT_HEIGHT * 0.5;

    if (!this.initialized) {
      this.x = targetX;
      this.y = targetY;
      this.initialized = true;
    } else {
      this.x += (targetX - this.x) * 0.14;
      this.y += (targetY - this.y) * 0.13;
    }

    if (this.shakeIntensity > 0.25) {
      const phase = state.frame * 2.1;
      this.shakeOffsetX = Math.cos(phase * 3.1) * this.shakeIntensity;
      this.shakeOffsetY = Math.sin(phase * 4.3) * this.shakeIntensity;
      this.shakeIntensity *= 0.8;
    } else {
      this.shakeIntensity = 0;
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }
  }

  getRenderX(): number {
    return this.x + this.shakeOffsetX;
  }

  getRenderY(): number {
    return this.y + this.shakeOffsetY;
  }

  /** Visible world-space bounding box `[left, right]` used by HUD minimap viewport box. */
  getVisibleWorldXRange(): [number, number] {
    const centerX = this.x + VIEWPORT_WIDTH * 0.5;
    const halfVisW = (VIEWPORT_WIDTH * 0.5) / Math.max(0.5, this.zoom);
    return [centerX - halfVisW, centerX + halfVisW];
  }
}
