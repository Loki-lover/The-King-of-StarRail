import type { CharacterSpriteManifest, SpriteClipDef, SpriteFrameRect } from './spriteRegistry';

interface RawAtlasFrames {
  idle: SpriteFrameRect;
  dash_f: SpriteFrameRect;
  airborne: SpriteFrameRect;
  crouch: SpriteFrameRect;
  light_1: SpriteFrameRect;
  light_2: SpriteFrameRect;
  heavy: SpriteFrameRect;
  air_attack: SpriteFrameRect;
  skill: SpriteFrameRect;
  ultimate: SpriteFrameRect;
  guard: SpriteFrameRect;
  hitstun: SpriteFrameRect;
}

function buildStandardClips(f: RawAtlasFrames): Record<string, SpriteClipDef> {
  const single = (rect: SpriteFrameRect): SpriteClipDef => ({
    frames: [rect],
    ticksPerFrame: 8,
    loop: true,
  });

  return {
    idle: single(f.idle),
    walk_f: { frames: [f.dash_f, f.idle], ticksPerFrame: 9, loop: true },
    walk_b: { frames: [f.idle, f.crouch], ticksPerFrame: 11, loop: true },
    dash_f: single(f.dash_f),
    dash_b: single(f.airborne),
    jump_squat: single(f.crouch),
    airborne: single(f.airborne),
    crouch: single(f.crouch),
    light_1: single(f.light_1),
    light_2: single(f.light_2),
    heavy: single(f.heavy),
    air_attack: single(f.air_attack),
    skill: single(f.skill),
    ultimate: single(f.ultimate),
    guard: single(f.guard),
    blockstun: single(f.guard),
    hitstun: single(f.hitstun),
    weakness_broken: single(f.hitstun),
    knockdown: single(f.hitstun),
    wakeup: single(f.crouch),
    ko: single(f.hitstun),
    victory: single(f.idle),
  };
}

/**
 * Generated from scripts/process_sprites.py (160x160 foot-anchored transparent pixel cells).
 */
export const FIREFLY_SPRITE_MANIFEST: CharacterSpriteManifest = {
  fighterId: 'firefly',
  sheetUrl: './assets/sprites/firefly/sheet.png',
  portraitUrl: './assets/portraits/firefly.png',
  scale: 1,
  clips: buildStandardClips({
    idle: { x: 0, y: 0, w: 160, h: 160, anchorX: 80, anchorY: 154 },
    dash_f: { x: 160, y: 0, w: 160, h: 160, anchorX: 80, anchorY: 154 },
    airborne: { x: 320, y: 0, w: 160, h: 160, anchorX: 80, anchorY: 154 },
    crouch: { x: 480, y: 0, w: 160, h: 160, anchorX: 80, anchorY: 154 },
    light_1: { x: 0, y: 160, w: 160, h: 160, anchorX: 71, anchorY: 154 },
    light_2: { x: 160, y: 160, w: 160, h: 160, anchorX: 80, anchorY: 154 },
    heavy: { x: 320, y: 160, w: 160, h: 160, anchorX: 49, anchorY: 154 },
    air_attack: { x: 480, y: 160, w: 160, h: 160, anchorX: 80, anchorY: 154 },
    skill: { x: 0, y: 320, w: 160, h: 160, anchorX: 83, anchorY: 154 },
    ultimate: { x: 160, y: 320, w: 160, h: 160, anchorX: 80, anchorY: 154 },
    guard: { x: 320, y: 320, w: 160, h: 160, anchorX: 80, anchorY: 154 },
    hitstun: { x: 480, y: 320, w: 160, h: 160, anchorX: 80, anchorY: 154 },
  }),
};

export const DANHENG_SPRITE_MANIFEST: CharacterSpriteManifest = {
  fighterId: 'danheng',
  sheetUrl: './assets/sprites/danheng/sheet.png',
  portraitUrl: './assets/portraits/danheng.png',
  scale: 1,
  clips: buildStandardClips({
    idle: { x: 0, y: 0, w: 160, h: 160, anchorX: 80, anchorY: 154 },
    dash_f: { x: 160, y: 0, w: 160, h: 160, anchorX: 80, anchorY: 154 },
    airborne: { x: 320, y: 0, w: 160, h: 160, anchorX: 80, anchorY: 154 },
    crouch: { x: 480, y: 0, w: 160, h: 160, anchorX: 80, anchorY: 154 },
    light_1: { x: 0, y: 160, w: 160, h: 160, anchorX: 72, anchorY: 154 },
    light_2: { x: 160, y: 160, w: 160, h: 160, anchorX: 80, anchorY: 154 },
    heavy: { x: 320, y: 160, w: 160, h: 160, anchorX: 66, anchorY: 154 },
    air_attack: { x: 480, y: 160, w: 160, h: 160, anchorX: 80, anchorY: 154 },
    skill: { x: 0, y: 320, w: 160, h: 160, anchorX: 80, anchorY: 154 },
    ultimate: { x: 160, y: 320, w: 160, h: 160, anchorX: 80, anchorY: 154 },
    guard: { x: 320, y: 320, w: 160, h: 160, anchorX: 80, anchorY: 154 },
    hitstun: { x: 480, y: 320, w: 160, h: 160, anchorX: 80, anchorY: 154 },
  }),
};

export const ALL_SPRITE_MANIFESTS: readonly CharacterSpriteManifest[] = [
  FIREFLY_SPRITE_MANIFEST,
  DANHENG_SPRITE_MANIFEST,
];
