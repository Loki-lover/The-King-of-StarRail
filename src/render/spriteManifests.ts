import type { CharacterSpriteManifest, SpriteFrameRect } from './spriteRegistry';

const CELL = 200;

function cell(col: number, row: number, anchorX = 100, anchorY = 192): SpriteFrameRect {
  return {
    x: col * CELL,
    y: row * CELL,
    w: CELL,
    h: CELL,
    anchorX,
    anchorY,
  };
}

/**
 * 流萤 (Firefly) — Full 32-frame (8x4) Multi-Frame Pixel Animation Atlas:
 * - 4f Idle breathing loop, 4f Run cycle, 2f Turnaround skid/pivot, Jump Up & Fall
 * - Windup -> Active -> Recovery on Light 1, Light 2, Heavy Thrust, Aerial Dive
 * - 4f Skill Blazing Swoop cyclone & 4f Ultimate Complete Combustion SAM sequence
 */
export const FIREFLY_SPRITE_MANIFEST: CharacterSpriteManifest = {
  fighterId: 'firefly',
  sheetUrl: './assets/sprites/firefly/sheet.png',
  portraitUrl: './assets/portraits/firefly.png',
  scale: 1,
  clips: {
    idle: {
      frames: [cell(0, 0), cell(1, 0), cell(2, 0), cell(3, 0)],
      ticksPerFrame: 10,
      loop: true,
    },
    walk_f: {
      frames: [cell(4, 0), cell(5, 0), cell(6, 0), cell(7, 0)],
      ticksPerFrame: 6,
      loop: true,
    },
    walk_b: {
      frames: [cell(7, 0), cell(6, 0), cell(5, 0), cell(4, 0)],
      ticksPerFrame: 7,
      loop: true,
    },
    dash_f: {
      frames: [cell(7, 0), cell(4, 0), cell(6, 0)],
      ticksPerFrame: 4,
      loop: true,
    },
    dash_b: {
      frames: [cell(2, 1), cell(3, 1)],
      ticksPerFrame: 5,
      loop: false,
    },
    turn: {
      frames: [cell(0, 1), cell(1, 1)],
      ticksPerFrame: 3,
      loop: false,
    },
    jump_squat: {
      frames: [cell(4, 1)],
      ticksPerFrame: 4,
      loop: false,
    },
    jump_up: {
      frames: [cell(2, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    jump_fall: {
      frames: [cell(3, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    airborne: {
      frames: [cell(2, 1), cell(3, 1)],
      ticksPerFrame: 10,
      loop: false,
    },
    crouch: {
      frames: [cell(4, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    guard: {
      frames: [cell(5, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    blockstun: {
      frames: [cell(5, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    hitstun: {
      frames: [cell(6, 1), cell(7, 1)],
      ticksPerFrame: 5,
      loop: false,
    },
    weakness_broken: {
      frames: [cell(7, 1), cell(6, 1)],
      ticksPerFrame: 12,
      loop: true,
    },
    knockdown: {
      frames: [cell(7, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    wakeup: {
      frames: [cell(4, 1), cell(1, 1)],
      ticksPerFrame: 6,
      loop: false,
    },
    ko: {
      frames: [cell(7, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    victory: {
      frames: [cell(2, 0), cell(1, 0), cell(2, 0)],
      ticksPerFrame: 14,
      loop: true,
    },
    // --- MULTI-FRAME COMBAT CLIPS (Row 2 & Row 3 of 8x4 atlas) ---
    light_1: {
      frames: [cell(0, 2), cell(1, 2), cell(1, 2), cell(1, 1)],
      ticksPerFrame: 4,
      loop: false,
    },
    light_2: {
      frames: [cell(2, 2), cell(3, 2), cell(3, 2), cell(1, 1)],
      ticksPerFrame: 5,
      loop: false,
    },
    heavy: {
      frames: [cell(4, 2), cell(4, 2), cell(5, 2, 98, 192), cell(5, 2, 98, 192), cell(5, 2, 98, 192), cell(1, 1)],
      ticksPerFrame: 5,
      loop: false,
    },
    air_attack: {
      frames: [cell(6, 2), cell(7, 2), cell(7, 2), cell(7, 2)],
      ticksPerFrame: 5,
      loop: false,
    },
    skill: {
      frames: [cell(0, 3), cell(1, 3), cell(2, 3), cell(2, 3), cell(3, 3)],
      ticksPerFrame: 6,
      loop: false,
    },
    ultimate: {
      frames: [cell(4, 3), cell(5, 3), cell(6, 3), cell(7, 3), cell(7, 3), cell(6, 3)],
      ticksPerFrame: 6,
      loop: false,
    },
  },
};

/**
 * 丹恒 (Dan Heng) — 22-frame (8x3) Combined Multi-Frame Pixel Animation Atlas:
 * - 3f smooth Idle breathing, 4f Run cycle, 2f Turnaround skid/pivot, Jump Up & Fall
 * - 2f Hitstun, multi-phase Windup -> Active -> Recovery on all attacks & Jade Dragon Ultimate
 */
export const DANHENG_SPRITE_MANIFEST: CharacterSpriteManifest = {
  fighterId: 'danheng',
  sheetUrl: './assets/sprites/danheng/sheet.png',
  portraitUrl: './assets/portraits/danheng.png',
  scale: 1,
  clips: {
    idle: {
      frames: [cell(0, 0), cell(2, 0), cell(3, 0)],
      ticksPerFrame: 12,
      loop: true,
    },
    walk_f: {
      frames: [cell(4, 0), cell(5, 0), cell(6, 0), cell(7, 0)],
      ticksPerFrame: 6,
      loop: true,
    },
    walk_b: {
      frames: [cell(7, 0), cell(6, 0), cell(5, 0), cell(4, 0)],
      ticksPerFrame: 7,
      loop: true,
    },
    dash_f: {
      frames: [cell(7, 0), cell(6, 0), cell(4, 0)],
      ticksPerFrame: 4,
      loop: true,
    },
    dash_b: {
      frames: [cell(2, 1), cell(3, 1)],
      ticksPerFrame: 5,
      loop: false,
    },
    turn: {
      frames: [cell(0, 1), cell(1, 1)],
      ticksPerFrame: 3,
      loop: false,
    },
    jump_squat: {
      frames: [cell(4, 1)],
      ticksPerFrame: 4,
      loop: false,
    },
    jump_up: {
      frames: [cell(2, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    jump_fall: {
      frames: [cell(3, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    airborne: {
      frames: [cell(2, 1), cell(3, 1)],
      ticksPerFrame: 10,
      loop: false,
    },
    crouch: {
      frames: [cell(4, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    guard: {
      frames: [cell(5, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    blockstun: {
      frames: [cell(5, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    hitstun: {
      frames: [cell(6, 1), cell(7, 1)],
      ticksPerFrame: 5,
      loop: false,
    },
    weakness_broken: {
      frames: [cell(7, 1), cell(6, 1)],
      ticksPerFrame: 12,
      loop: true,
    },
    knockdown: {
      frames: [cell(7, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    wakeup: {
      frames: [cell(4, 1), cell(1, 1)],
      ticksPerFrame: 6,
      loop: false,
    },
    ko: {
      frames: [cell(7, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    victory: {
      frames: [cell(2, 0), cell(0, 0)],
      ticksPerFrame: 15,
      loop: true,
    },
    // --- MULTI-PHASE COMBAT CLIPS (anticipation -> active strike -> recovery!) ---
    light_1: {
      frames: [cell(1, 0), cell(0, 2), cell(0, 2), cell(1, 1)],
      ticksPerFrame: 4,
      loop: false,
    },
    light_2: {
      frames: [cell(0, 1), cell(1, 2), cell(1, 2), cell(2, 0)],
      ticksPerFrame: 5,
      loop: false,
    },
    heavy: {
      frames: [cell(4, 1), cell(1, 0), cell(2, 2), cell(2, 2), cell(1, 1)],
      ticksPerFrame: 5,
      loop: false,
    },
    air_attack: {
      frames: [cell(2, 1), cell(3, 2), cell(3, 2), cell(3, 2)],
      ticksPerFrame: 5,
      loop: false,
    },
    skill: {
      frames: [cell(1, 0), cell(4, 2), cell(4, 2), cell(4, 2), cell(1, 1)],
      ticksPerFrame: 6,
      loop: false,
    },
    ultimate: {
      frames: [cell(4, 1), cell(5, 1), cell(5, 2), cell(5, 2), cell(2, 2), cell(1, 1)],
      ticksPerFrame: 7,
      loop: false,
    },
  },
};

export const ALL_SPRITE_MANIFESTS: readonly CharacterSpriteManifest[] = [
  FIREFLY_SPRITE_MANIFEST,
  DANHENG_SPRITE_MANIFEST,
];
