/**
 * Data-driven Sprite Sheet Registry designed for Nano Banana generated pixel character sheets.
 *
 * When a character has a registered PNG manifest (e.g. `public/assets/sprites/firefly/sheet.png`),
 * CanvasRenderer automatically renders the sprite sheet frame-accurately with pixel-crisp scaling.
 * Characters without an imported sheet seamlessly fall back to the procedural pixel chibi renderer.
 */
export interface SpriteFrameRect {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Foot anchor relative to frame top-left in source pixels. Defaults to bottom-center. */
  anchorX?: number;
  anchorY?: number;
}

export interface SpriteClipDef {
  frames: SpriteFrameRect[];
  /** Simulation frames (at 60 FPS) each sprite frame is held. */
  ticksPerFrame: number;
  loop: boolean;
}

export interface CharacterSpriteManifest {
  fighterId: string;
  sheetUrl: string;
  enhancedSheetUrl?: string;
  portraitUrl?: string;
  /** Logical canvas draw scale (default 1). */
  scale?: number;
  /**
   * Animation clips keyed by standard pose IDs matching 参考图.png:
   * idle, ready, walk_f, walk_b, dash_f, dash_b, jump, crouch,
   * light_1, light_2, heavy, air_attack, skill, ultimate,
   * guard, hit, broken, knockdown, ko, victory
   */
  clips: Record<string, SpriteClipDef>;
}

export interface ResolvedSpriteFrame {
  image: HTMLImageElement;
  rect: SpriteFrameRect;
  scale: number;
}

interface LoadedManifest {
  manifest: CharacterSpriteManifest;
  sheet: HTMLImageElement | null;
  enhancedSheet: HTMLImageElement | null;
  portrait: HTMLImageElement | null;
  ready: boolean;
}

export class SpriteRegistry {
  private readonly entries = new Map<string, LoadedManifest>();

  registerManifest(manifest: CharacterSpriteManifest): void {
    const record: LoadedManifest = {
      manifest,
      sheet: null,
      enhancedSheet: null,
      portrait: null,
      ready: false,
    };
    this.entries.set(manifest.fighterId, record);

    const img = new Image();
    img.onload = () => {
      record.sheet = img;
      record.ready = true;
    };
    img.src = manifest.sheetUrl;

    if (manifest.enhancedSheetUrl) {
      const enhImg = new Image();
      enhImg.onload = () => {
        record.enhancedSheet = enhImg;
      };
      enhImg.src = manifest.enhancedSheetUrl;
    }

    if (manifest.portraitUrl) {
      const portImg = new Image();
      portImg.onload = () => {
        record.portrait = portImg;
      };
      portImg.src = manifest.portraitUrl;
    }
  }

  getPortrait(fighterId: string): HTMLImageElement | null {
    return this.entries.get(fighterId)?.portrait ?? null;
  }

  resolveFrame(
    fighterId: string,
    clipKey: string,
    actionFrame: number,
    enhanced: boolean,
  ): ResolvedSpriteFrame | null {
    const record = this.entries.get(fighterId);
    if (!record || !record.ready || !record.sheet) return null;

    const clip = record.manifest.clips[clipKey] ?? record.manifest.clips['idle'];
    if (!clip || clip.frames.length === 0) return null;

    const rawIdx = Math.floor(Math.max(0, actionFrame) / Math.max(1, clip.ticksPerFrame));
    const idx = clip.loop
      ? rawIdx % clip.frames.length
      : Math.min(clip.frames.length - 1, rawIdx);
    const rect = clip.frames[idx];
    if (!rect) return null;

    const image = enhanced && record.enhancedSheet ? record.enhancedSheet : record.sheet;
    return {
      image,
      rect,
      scale: record.manifest.scale ?? 1,
    };
  }
}
