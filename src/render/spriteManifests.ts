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
 * 流萤 (Firefly) — 22-frame (8x3 @ 200px) Proportion-Matched 3.5-Head Pixel Atlas:
 * - Row 0 cols 0..5: sleek 3.5-head movement/reactions from v2 sheet (idle, run, jump, crouch, guard, hit)
 * - Row 0 cols 6..7 & Rows 1..2: full 16-frame multi-phase combat suite (light 1/2, heavy, air, 4f skill, 4f SAM ultimate)
 */
export const FIREFLY_SPRITE_MANIFEST: CharacterSpriteManifest = {
  fighterId: 'firefly',
  sheetUrl: './assets/sprites/firefly/sheet.png',
  portraitUrl: './assets/portraits/firefly.png',
  scale: 1,
  clips: {
    idle: {
      frames: [cell(0, 0)],
      ticksPerFrame: 10,
      loop: true,
    },
    walk_f: {
      frames: [cell(1, 0), cell(2, 0)],
      ticksPerFrame: 8,
      loop: true,
    },
    walk_b: {
      frames: [cell(2, 0), cell(1, 0)],
      ticksPerFrame: 9,
      loop: true,
    },
    dash_f: {
      frames: [cell(1, 0)],
      ticksPerFrame: 6,
      loop: true,
    },
    dash_b: {
      frames: [cell(2, 0)],
      ticksPerFrame: 6,
      loop: false,
    },
    turn: {
      // Crisp 2-phase turnaround pivot: crouched skid brake -> ready combat stance!
      frames: [cell(3, 0), cell(0, 1)],
      ticksPerFrame: 3,
      loop: false,
    },
    jump_squat: {
      frames: [cell(3, 0)],
      ticksPerFrame: 4,
      loop: false,
    },
    jump_up: {
      frames: [cell(2, 0)],
      ticksPerFrame: 8,
      loop: true,
    },
    jump_fall: {
      frames: [cell(4, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    airborne: {
      frames: [cell(2, 0), cell(4, 1)],
      ticksPerFrame: 12,
      loop: false,
    },
    crouch: {
      frames: [cell(3, 0)],
      ticksPerFrame: 8,
      loop: true,
    },
    guard: {
      frames: [cell(4, 0)],
      ticksPerFrame: 8,
      loop: true,
    },
    blockstun: {
      frames: [cell(4, 0)],
      ticksPerFrame: 8,
      loop: true,
    },
    hitstun: {
      frames: [cell(5, 0)],
      ticksPerFrame: 8,
      loop: false,
    },
    weakness_broken: {
      frames: [cell(5, 0), cell(3, 0)],
      ticksPerFrame: 12,
      loop: true,
    },
    knockdown: {
      frames: [cell(5, 0)],
      ticksPerFrame: 8,
      loop: true,
    },
    wakeup: {
      frames: [cell(3, 0), cell(0, 0)],
      ticksPerFrame: 6,
      loop: false,
    },
    ko: {
      frames: [cell(5, 0)],
      ticksPerFrame: 8,
      loop: true,
    },
    victory: {
      frames: [cell(0, 0), cell(3, 2)],
      ticksPerFrame: 18,
      loop: true,
    },
    // --- FULL 16-FRAME MULTI-PHASE COMBAT SUITE ---
    light_1: {
      frames: [cell(6, 0), cell(7, 0), cell(7, 0), cell(0, 1)],
      ticksPerFrame: 4,
      loop: false,
    },
    light_2: {
      frames: [cell(0, 1), cell(1, 1), cell(1, 1), cell(0, 0)],
      ticksPerFrame: 5,
      loop: false,
    },
    heavy: {
      frames: [cell(2, 1), cell(2, 1), cell(3, 1, 98, 192), cell(3, 1, 98, 192), cell(3, 1, 98, 192), cell(0, 1)],
      ticksPerFrame: 5,
      loop: false,
    },
    air_attack: {
      frames: [cell(4, 1), cell(5, 1), cell(5, 1), cell(5, 1)],
      ticksPerFrame: 5,
      loop: false,
    },
    skill: {
      frames: [cell(6, 1), cell(7, 1), cell(0, 2), cell(0, 2), cell(1, 2)],
      ticksPerFrame: 6,
      loop: false,
    },
    ultimate: {
      frames: [cell(2, 2), cell(3, 2), cell(4, 2), cell(5, 2), cell(5, 2), cell(4, 2)],
      ticksPerFrame: 6,
      loop: false,
    },
  },
};

/**
 * 丹恒 (Dan Heng) — 12-frame (4x3 @ 200px) Proportion-Matched 3.5-Head Pixel Atlas:
 * All 12 frames come from one unified 3.5-head proportion sheet for 100% head-to-body consistency.
 */
export const DANHENG_SPRITE_MANIFEST: CharacterSpriteManifest = {
  fighterId: 'danheng',
  sheetUrl: './assets/sprites/danheng/sheet.png',
  portraitUrl: './assets/portraits/danheng.png',
  scale: 1,
  clips: {
    idle: {
      frames: [cell(0, 0)],
      ticksPerFrame: 12,
      loop: true,
    },
    walk_f: {
      frames: [cell(1, 0), cell(2, 0)],
      ticksPerFrame: 8,
      loop: true,
    },
    walk_b: {
      frames: [cell(2, 0), cell(1, 0)],
      ticksPerFrame: 9,
      loop: true,
    },
    dash_f: {
      frames: [cell(1, 0)],
      ticksPerFrame: 6,
      loop: true,
    },
    dash_b: {
      frames: [cell(2, 0)],
      ticksPerFrame: 6,
      loop: false,
    },
    turn: {
      frames: [cell(3, 0), cell(0, 0)],
      ticksPerFrame: 3,
      loop: false,
    },
    jump_squat: {
      frames: [cell(3, 0)],
      ticksPerFrame: 4,
      loop: false,
    },
    jump_up: {
      frames: [cell(2, 0)],
      ticksPerFrame: 8,
      loop: true,
    },
    jump_fall: {
      frames: [cell(2, 0)],
      ticksPerFrame: 8,
      loop: true,
    },
    airborne: {
      frames: [cell(2, 0)],
      ticksPerFrame: 10,
      loop: false,
    },
    crouch: {
      frames: [cell(3, 0)],
      ticksPerFrame: 8,
      loop: true,
    },
    guard: {
      frames: [cell(0, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    blockstun: {
      frames: [cell(0, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    hitstun: {
      frames: [cell(1, 1)],
      ticksPerFrame: 8,
      loop: false,
    },
    weakness_broken: {
      frames: [cell(1, 1), cell(3, 0)],
      ticksPerFrame: 12,
      loop: true,
    },
    knockdown: {
      frames: [cell(1, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    wakeup: {
      frames: [cell(3, 0), cell(0, 0)],
      ticksPerFrame: 6,
      loop: false,
    },
    ko: {
      frames: [cell(1, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    victory: {
      frames: [cell(0, 0)],
      ticksPerFrame: 15,
      loop: true,
    },
    // --- MULTI-PHASE COMBAT CLIPS (anticipation -> strike -> recovery!) ---
    light_1: {
      frames: [cell(3, 0), cell(2, 1), cell(2, 1), cell(0, 0)],
      ticksPerFrame: 4,
      loop: false,
    },
    light_2: {
      frames: [cell(0, 1), cell(3, 1), cell(3, 1), cell(0, 0)],
      ticksPerFrame: 5,
      loop: false,
    },
    heavy: {
      frames: [cell(3, 0), cell(0, 1), cell(0, 2), cell(0, 2), cell(0, 0)],
      ticksPerFrame: 5,
      loop: false,
    },
    air_attack: {
      frames: [cell(2, 0), cell(1, 2), cell(1, 2), cell(1, 2)],
      ticksPerFrame: 5,
      loop: false,
    },
    skill: {
      frames: [cell(0, 1), cell(2, 2), cell(2, 2), cell(2, 2), cell(0, 0)],
      ticksPerFrame: 6,
      loop: false,
    },
    ultimate: {
      frames: [cell(3, 0), cell(0, 1), cell(3, 2), cell(3, 2), cell(0, 2), cell(0, 0)],
      ticksPerFrame: 7,
      loop: false,
    },
  },
};

export const ALL_SPRITE_MANIFESTS: readonly CharacterSpriteManifest[] = [
  FIREFLY_SPRITE_MANIFEST,
  DANHENG_SPRITE_MANIFEST,
];
