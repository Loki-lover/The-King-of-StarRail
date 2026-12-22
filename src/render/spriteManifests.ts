import { TICKS_PER_ANIM_FRAME } from '@engine/core/constants';
import type { CharacterSpriteManifest, SpriteFrameRect } from './spriteRegistry';

const CELL = 200;
/** Pure 12 FPS Animation Standard: 1 animation keyframe = 5 simulation ticks @ 60 Hz. */
const F12 = TICKS_PER_ANIM_FRAME;

function cell(
  col: number,
  row: number,
  sheetKey?: string,
  hold = 1,
  anchorX = 100,
  anchorY = 192,
): SpriteFrameRect {
  return {
    x: col * CELL,
    y: row * CELL,
    w: CELL,
    h: CELL,
    ...(sheetKey ? { sheetKey } : {}),
    ...(hold !== 1 ? { hold } : {}),
    anchorX,
    anchorY,
  };
}

/**
 * 流萤 (Firefly) — Pure 12 FPS Animation Standard (1 keyframe = 5 logic ticks @ 60 Hz).
 */
export const FIREFLY_SPRITE_MANIFEST: CharacterSpriteManifest = {
  fighterId: 'firefly',
  sheets: {
    v2_01: './assets/sprites/firefly/v2_01_move.png',
    v2_02: './assets/sprites/firefly/v2_02_jump_dash.png',
    v2_03: './assets/sprites/firefly/v2_03_light_combo.png',
    v2_04: './assets/sprites/firefly/v2_04_cross_air.png',
    v2_05: './assets/sprites/firefly/v2_05_heavy_death.png',
    v2_06: './assets/sprites/firefly/v2_06_skill_ult.png',
    v2_07: './assets/sprites/firefly/v2_07_enh_skill.png',
    v2_08: './assets/sprites/firefly/v2_08_vfx.png',
  },
  portraitUrl: './assets/portraits/firefly.png',
  scale: 1,
  hasNativeKnockdown: true,
  clips: {
    idle: {
      frames: [
        cell(0, 0, 'v2_01', 2),
        cell(1, 0, 'v2_01', 2),
        cell(2, 0, 'v2_01', 2),
        cell(3, 0, 'v2_01', 2),
        cell(0, 1, 'v2_01', 2),
        cell(1, 1, 'v2_01'),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    walk_f: {
      frames: [
        cell(0, 2, 'v2_01'),
        cell(1, 2, 'v2_01'),
        cell(2, 2, 'v2_01'),
        cell(3, 2, 'v2_01'),
        cell(0, 3, 'v2_01'),
        cell(1, 3, 'v2_01'),
        cell(2, 3, 'v2_01'),
        cell(3, 3, 'v2_01'),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    walk_b: {
      frames: [
        cell(3, 3, 'v2_01'),
        cell(2, 3, 'v2_01'),
        cell(1, 3, 'v2_01'),
        cell(0, 3, 'v2_01'),
        cell(3, 2, 'v2_01'),
        cell(2, 2, 'v2_01'),
        cell(1, 2, 'v2_01'),
        cell(0, 2, 'v2_01'),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    turn: {
      frames: [
        cell(3, 1, 'v2_01'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    jump_squat: {
      frames: [
        cell(0, 0, 'v2_02'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    jump_up: {
      frames: [
        cell(1, 0, 'v2_02'),
        cell(2, 0, 'v2_02'),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    jump_apex: {
      frames: [
        cell(3, 0, 'v2_02'),
        cell(0, 1, 'v2_02'),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    jump_fall: {
      frames: [
        cell(1, 1, 'v2_02'),
        cell(2, 1, 'v2_02'),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    landing: {
      frames: [
        cell(3, 1, 'v2_02'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    airborne: {
      frames: [
        cell(1, 0, 'v2_02'),
        cell(3, 0, 'v2_02'),
        cell(1, 1, 'v2_02'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    dash_f: {
      frames: [
        cell(0, 2, 'v2_02'),
        cell(1, 2, 'v2_02'),
        cell(2, 2, 'v2_02'),
        cell(3, 2, 'v2_02'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    dash_b: {
      frames: [
        cell(3, 2, 'v2_02'),
        cell(0, 2, 'v2_02'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    air_dash: {
      frames: [
        cell(3, 3, 'v2_04'),
        cell(2, 3, 'v2_05'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    crouch: {
      frames: [
        cell(3, 1, 'v2_03'),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    guard: {
      frames: [
        cell(3, 3, 'v2_02'),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    blockstun: {
      frames: [
        cell(1, 3, 'v2_02'),
        cell(2, 3, 'v2_02'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    parry: {
      frames: [
        cell(0, 3, 'v2_02'),
        cell(1, 3, 'v2_02'),
        cell(2, 3, 'v2_02'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    hitstun: {
      frames: [
        cell(1, 1, 'v2_03'),
        cell(2, 1, 'v2_03'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    weakness_broken: {
      frames: [
        cell(1, 3, 'v2_04', 2),
        cell(2, 3, 'v2_04', 2),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    knockdown: {
      frames: [
        cell(0, 2, 'v2_05'),
        cell(1, 2, 'v2_05'),
        cell(2, 2, 'v2_05'),
        cell(3, 2, 'v2_05'),
        cell(0, 3, 'v2_05'),
        cell(1, 3, 'v2_05'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    wakeup: {
      frames: [
        cell(2, 1, 'v2_04'),
        cell(3, 1, 'v2_04'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    ko: {
      frames: [
        cell(0, 2, 'v2_05'),
        cell(1, 2, 'v2_05'),
        cell(2, 2, 'v2_05'),
        cell(3, 2, 'v2_05'),
        cell(0, 3, 'v2_05'),
        cell(1, 3, 'v2_05', 4),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    victory: {
      frames: [
        cell(0, 0, 'v2_01', 3),
        cell(3, 3, 'v2_03', 12),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    light_1: {
      frames: [
        cell(0, 0, 'v2_03'),
        cell(1, 0, 'v2_03'),
        cell(2, 0, 'v2_03'),
        cell(3, 0, 'v2_03'),
        cell(0, 1, 'v2_03'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    light_2: {
      frames: [
        cell(0, 2, 'v2_03'),
        cell(1, 2, 'v2_03'),
        cell(2, 2, 'v2_03'),
        cell(3, 2, 'v2_03'),
        cell(0, 3, 'v2_03'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    light_3: {
      frames: [
        cell(0, 0, 'v2_04'),
        cell(1, 0, 'v2_04'),
        cell(2, 0, 'v2_04'),
        cell(3, 0, 'v2_04'),
        cell(0, 1, 'v2_04'),
        cell(1, 1, 'v2_04'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    air_attack: {
      frames: [
        cell(0, 2, 'v2_04'),
        cell(1, 2, 'v2_04'),
        cell(2, 2, 'v2_04'),
        cell(3, 2, 'v2_04'),
        cell(0, 3, 'v2_04'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    heavy: {
      frames: [
        cell(0, 0, 'v2_05'),
        cell(1, 0, 'v2_05'),
        cell(2, 0, 'v2_05'),
        cell(3, 0, 'v2_05'),
        cell(0, 1, 'v2_05'),
        cell(1, 1, 'v2_05'),
        cell(2, 1, 'v2_05'),
        cell(3, 1, 'v2_05'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    skill: {
      frames: [
        cell(0, 0, 'v2_06'),
        cell(1, 0, 'v2_06'),
        cell(2, 0, 'v2_06'),
        cell(3, 0, 'v2_06'),
        cell(0, 1, 'v2_06'),
        cell(1, 1, 'v2_06'),
        cell(2, 1, 'v2_06'),
        cell(3, 1, 'v2_06'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    enhanced_skill: {
      frames: [
        cell(0, 0, 'v2_07'),
        cell(1, 0, 'v2_07'),
        cell(2, 0, 'v2_07'),
        cell(3, 0, 'v2_07'),
        cell(0, 1, 'v2_07'),
        cell(1, 1, 'v2_07'),
        cell(2, 1, 'v2_07'),
        cell(3, 1, 'v2_07'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    ultimate: {
      frames: [
        cell(0, 2, 'v2_06'),
        cell(1, 2, 'v2_06'),
        cell(2, 2, 'v2_06'),
        cell(3, 2, 'v2_06'),
        cell(0, 3, 'v2_06'),
        cell(1, 3, 'v2_06'),
        cell(2, 3, 'v2_06'),
        cell(3, 3, 'v2_06'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    wing_overlay: {
      frames: [
        cell(0, 0, 'v2_08', 1, 100, 100),
        cell(1, 0, 'v2_08', 1, 100, 100),
        cell(2, 0, 'v2_08', 1, 100, 100),
        cell(3, 0, 'v2_08', 1, 100, 100),
        cell(0, 1, 'v2_08', 1, 100, 100),
        cell(1, 1, 'v2_08', 1, 100, 100),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    sword_wave: {
      frames: [
        cell(0, 2, 'v2_08', 1, 100, 100),
        cell(1, 2, 'v2_08', 1, 100, 100),
        cell(2, 2, 'v2_08', 1, 100, 100),
        cell(1, 2, 'v2_08', 1, 100, 100),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    crimson_slash: {
      frames: [
        cell(0, 3, 'v2_08', 1, 100, 100),
        cell(1, 3, 'v2_08', 1, 100, 100),
        cell(2, 3, 'v2_08', 1, 100, 100),
        cell(3, 3, 'v2_08', 1, 100, 100),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    crimson_slash_light_1: {
      frames: [
        cell(0, 3, 'v2_08', 1, 100, 100),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    crimson_slash_light_2: {
      frames: [
        cell(1, 3, 'v2_08', 1, 100, 100),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    crimson_slash_light_3: {
      frames: [
        cell(2, 3, 'v2_08', 1, 100, 100),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    crimson_slash_air_attack: {
      frames: [
        cell(3, 3, 'v2_08', 1, 100, 100),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    crimson_slash_heavy: {
      frames: [
        cell(0, 3, 'v2_08', 1, 100, 100),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
  },
};

/**
 * 丹恒 (Dan Heng) — Pure 12 FPS Animation Standard (1 keyframe = 5 logic ticks @ 60 Hz).
 */
export const DANHENG_SPRITE_MANIFEST: CharacterSpriteManifest = {
  fighterId: 'danheng',
  sheets: {
    default: './assets/sprites/danheng/sheet.png',
    s03: './assets/sprites/danheng/03_move_inbetween.png',
    s04: './assets/sprites/danheng/04_dash_defense.png',
    s05: './assets/sprites/danheng/05_attacks_a.png',
    s06: './assets/sprites/danheng/06_attacks_b.png',
    s07: './assets/sprites/danheng/07_skill_victory.png',
    s08: './assets/sprites/danheng/08_ultimate_aura.png',
  },
  portraitUrl: './assets/portraits/danheng.png',
  scale: 1,
  hasNativeKnockdown: true,
  clips: {
    idle: {
      frames: [
        cell(1, 0, undefined, 2),
        cell(2, 0, undefined, 2),
        cell(3, 0, undefined, 2),
        cell(2, 0, undefined, 2),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    enhanced_idle: {
      frames: [
        cell(1, 3, 's08', 2),
        cell(2, 3, 's08', 2),
        cell(3, 3, 's08', 2),
        cell(2, 3, 's08', 2),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    walk_f: {
      frames: [
        cell(0, 1, 's03'),
        cell(1, 1, 's03'),
        cell(2, 1, 's03'),
        cell(3, 1, 's03'),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    walk_b: {
      frames: [
        cell(3, 1, 's03'),
        cell(2, 1, 's03'),
        cell(1, 1, 's03'),
        cell(0, 1, 's03'),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    dash_f: {
      frames: [
        cell(1, 0, 's04'),
        cell(2, 0, 's04'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    dash_b: {
      frames: [
        cell(3, 0, 's04'),
        cell(3, 1, 's04'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    air_dash: {
      frames: [
        cell(1, 1, 's04'),
        cell(2, 1, 's04'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    turn: {
      frames: [
        cell(0, 2, 's03'),
        cell(1, 2, 's03'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    jump_squat: {
      frames: [
        cell(0, 3, 's03'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    jump_up: {
      frames: [
        cell(2, 2, 's03'),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    jump_apex: {
      frames: [
        cell(3, 2, 's03'),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    jump_fall: {
      frames: [
        cell(3, 1),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    airborne: {
      frames: [
        cell(2, 2, 's03'),
        cell(3, 2, 's03'),
        cell(3, 1),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    crouch: {
      frames: [
        cell(2, 3, 's03'),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    guard: {
      frames: [
        cell(5, 1),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    blockstun: {
      frames: [
        cell(3, 3, 's03'),
        cell(5, 1),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    parry: {
      frames: [
        cell(0, 0, 's06'),
        cell(1, 0, 's06'),
        cell(2, 0, 's06'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    hitstun: {
      frames: [
        cell(0, 2, 's04'),
        cell(1, 2, 's04'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    weakness_broken: {
      frames: [
        cell(2, 2, 's04', 2),
        cell(3, 2, 's04', 2),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    knockdown: {
      frames: [
        cell(0, 3, 's04'),
        cell(1, 3, 's04', 5),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    wakeup: {
      frames: [
        cell(2, 3, 's04'),
        cell(1, 3, 's03'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    ko: {
      frames: [
        cell(2, 3, 's06', 2),
        cell(3, 3, 's06', 5),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    victory: {
      frames: [
        cell(0, 3, 's07', 2),
        cell(1, 3, 's07', 2),
        cell(2, 3, 's07', 3),
        cell(3, 3, 's07', 3),
      ],
      ticksPerFrame: F12,
      loop: true,
    },
    light_1: {
      frames: [
        cell(1, 0, 's05'),
        cell(2, 0, 's05'),
        cell(3, 0, 's05'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    light_2: {
      frames: [
        cell(0, 1, 's05'),
        cell(2, 1, 's05'),
        cell(3, 1, 's05'),
        cell(3, 2, 's06'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    heavy: {
      frames: [
        cell(0, 3, 's05'),
        cell(1, 3, 's05'),
        cell(1, 1, 's06'),
        cell(2, 3, 's05'),
        cell(3, 1, 's06'),
        cell(3, 3, 's05'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    air_attack: {
      frames: [
        cell(0, 2, 's05'),
        cell(1, 2, 's05'),
        cell(2, 2, 's05'),
        cell(0, 3, 's06'),
        cell(3, 2, 's05'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    skill: {
      frames: [
        cell(0, 0, 's07'),
        cell(3, 0, 's07'),
        cell(1, 1, 's07'),
        cell(2, 1, 's07'),
        cell(0, 2, 's07'),
        cell(3, 2, 's07'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
    ultimate: {
      frames: [
        cell(0, 0, 's08'),
        cell(3, 0, 's08'),
        cell(0, 1, 's08'),
        cell(1, 1, 's08'),
        cell(2, 1, 's08'),
        cell(3, 1, 's08'),
        cell(0, 2, 's08'),
        cell(1, 2, 's08'),
        cell(3, 2, 's08'),
      ],
      ticksPerFrame: F12,
      loop: false,
    },
  },
};

export const ALL_SPRITE_MANIFESTS: readonly CharacterSpriteManifest[] = [
  FIREFLY_SPRITE_MANIFEST,
  DANHENG_SPRITE_MANIFEST,
];
