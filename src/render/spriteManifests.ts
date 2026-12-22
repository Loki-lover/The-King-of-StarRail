import type { CharacterSpriteManifest, SpriteFrameRect } from './spriteRegistry';

const CELL = 200;

function cell(
  col: number,
  row: number,
  sheetKey?: string,
  anchorX = 100,
  anchorY = 192,
): SpriteFrameRect {
  return {
    x: col * CELL,
    y: row * CELL,
    w: CELL,
    h: CELL,
    ...(sheetKey ? { sheetKey } : {}),
    anchorX,
    anchorY,
  };
}

/**
 * 流萤 (Firefly) — Complete 128-Frame Modular Multi-Sheet Pixel Atlas (8 × 16-frame 3.5-Head Sleek Sheets):
 * - base (`sheet.png`, 32f): Core idle, run, turn, jump, crouch, guard, hitstun, attacks, skill, ultimate
 * - s03 (`03_move_inbetween.png`, 16f): Idle/run in-betweens, turn skid, jump apex, landing crouch, guard impact
 * - s04 (`04_dash_defense.png`, 16f): Ground dash, air dash & flip, hitstun/break, flat knockdown, wakeup, intro
 * - s05 (`05_attacks_a.png`, 16f): Light 1, Light 2 X-slash, Air Dive, and Heavy plasma thrust transitions
 * - s06 (`06_attacks_b.png`, 16f): Golden Perfect Guard Parry, extended Heavy/Light/Air smears, native KO
 * - s07 (`07_skill_victory.png`, 16f): Continuous 12f Skill Blazing Swoop cyclone + 4f Victory celebration loop
 * - s08 (`08_ultimate_aura.png`, 16f): Continuous 12f Complete Combustion SAM Ultimate + 4f Enhanced SAM Idle
 */
export const FIREFLY_SPRITE_MANIFEST: CharacterSpriteManifest = {
  fighterId: 'firefly',
  sheets: {
    default: './assets/sprites/firefly/sheet.png',
    s03: './assets/sprites/firefly/03_move_inbetween.png',
    s04: './assets/sprites/firefly/04_dash_defense.png',
    s05: './assets/sprites/firefly/05_attacks_a.png',
    s06: './assets/sprites/firefly/06_attacks_b.png',
    s07: './assets/sprites/firefly/07_skill_victory.png',
    s08: './assets/sprites/firefly/08_ultimate_aura.png',
  },
  portraitUrl: './assets/portraits/firefly.png',
  scale: 1,
  hasNativeKnockdown: true,
  clips: {
    idle: {
      frames: [
        cell(0, 0),
        cell(0, 0, 's03'),
        cell(1, 0),
        cell(1, 0, 's03'),
        cell(2, 0),
        cell(2, 0, 's03'),
        cell(3, 0),
        cell(3, 0, 's03'),
      ],
      ticksPerFrame: 5,
      loop: true,
    },
    enhanced_idle: {
      // Complete Combustion SAM blazing orange-gold flame wings idle loop!
      frames: [
        cell(1, 3, 's08'),
        cell(3, 3, 's08'),
        cell(0, 1, 's08'),
        cell(3, 0, 's08'),
      ],
      ticksPerFrame: 7,
      loop: true,
    },
    walk_f: {
      frames: [
        cell(4, 0),
        cell(0, 1, 's03'),
        cell(5, 0),
        cell(1, 1, 's03'),
        cell(6, 0),
        cell(2, 1, 's03'),
        cell(7, 0),
        cell(3, 1, 's03'),
      ],
      ticksPerFrame: 3,
      loop: true,
    },
    walk_b: {
      frames: [
        cell(3, 1, 's03'),
        cell(7, 0),
        cell(2, 1, 's03'),
        cell(6, 0),
        cell(1, 1, 's03'),
        cell(5, 0),
        cell(0, 1, 's03'),
        cell(4, 0),
      ],
      ticksPerFrame: 4,
      loop: true,
    },
    dash_f: {
      frames: [
        cell(0, 0, 's04'),
        cell(1, 0, 's04'),
        cell(2, 0, 's04'),
        cell(3, 0, 's04'),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    dash_b: {
      frames: [
        cell(3, 0, 's04'),
        cell(0, 1, 's04'),
        cell(3, 1, 's04'),
      ],
      ticksPerFrame: 4,
      loop: false,
    },
    air_dash: {
      frames: [
        cell(0, 1, 's04'),
        cell(1, 1, 's04'),
        cell(2, 1, 's04'),
        cell(3, 1, 's04'),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    turn: {
      frames: [
        cell(0, 1),
        cell(0, 2, 's03'),
        cell(1, 2, 's03'),
        cell(1, 1),
      ],
      ticksPerFrame: 2,
      loop: false,
    },
    jump_squat: {
      frames: [cell(0, 3, 's03'), cell(4, 1)],
      ticksPerFrame: 2,
      loop: false,
    },
    jump_up: {
      frames: [cell(2, 1), cell(0, 1, 's04')],
      ticksPerFrame: 6,
      loop: true,
    },
    jump_apex: {
      frames: [cell(2, 2, 's03'), cell(3, 2, 's03')],
      ticksPerFrame: 5,
      loop: true,
    },
    jump_fall: {
      frames: [cell(3, 1), cell(3, 1, 's04')],
      ticksPerFrame: 6,
      loop: true,
    },
    airborne: {
      frames: [cell(2, 1), cell(2, 2, 's03'), cell(3, 1)],
      ticksPerFrame: 6,
      loop: false,
    },
    crouch: {
      frames: [cell(4, 1), cell(0, 3, 's03')],
      ticksPerFrame: 12,
      loop: true,
    },
    guard: {
      frames: [cell(5, 1), cell(1, 3, 's03')],
      ticksPerFrame: 10,
      loop: true,
    },
    blockstun: {
      frames: [cell(3, 3, 's03'), cell(1, 3, 's03')],
      ticksPerFrame: 4,
      loop: true,
    },
    parry: {
      frames: [
        cell(0, 0, 's06'),
        cell(1, 0, 's06'),
        cell(2, 0, 's06'),
        cell(3, 0, 's06'),
      ],
      ticksPerFrame: 2,
      loop: false,
    },
    hitstun: {
      frames: [
        cell(6, 1),
        cell(0, 2, 's04'),
        cell(7, 1),
        cell(1, 2, 's04'),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    weakness_broken: {
      frames: [
        cell(2, 2, 's04'),
        cell(3, 2, 's04'),
        cell(6, 1),
        cell(2, 2, 's04'),
      ],
      ticksPerFrame: 7,
      loop: true,
    },
    knockdown: {
      frames: [cell(0, 3, 's04'), cell(1, 3, 's04')],
      ticksPerFrame: 6,
      loop: false,
    },
    wakeup: {
      frames: [
        cell(2, 3, 's04'),
        cell(0, 3, 's03'),
        cell(1, 1),
      ],
      ticksPerFrame: 4,
      loop: false,
    },
    ko: {
      frames: [cell(2, 3, 's06'), cell(3, 3, 's06')],
      ticksPerFrame: 8,
      loop: false,
    },
    victory: {
      frames: [
        cell(3, 3, 's04'),
        cell(0, 3, 's07'),
        cell(1, 3, 's07'),
        cell(2, 3, 's07'),
        cell(3, 3, 's07'),
      ],
      ticksPerFrame: 10,
      loop: true,
    },
    light_1: {
      // 16f move (active 5..8) -> 8 unique frames @ 30 FPS
      frames: [
        cell(0, 0, 's05'),
        cell(0, 2),
        cell(1, 0, 's05'),
        cell(0, 2, 's06'),
        cell(1, 2),
        cell(2, 0, 's05'),
        cell(1, 2, 's06'),
        cell(3, 0, 's05'),
      ],
      ticksPerFrame: 2,
      loop: false,
    },
    light_2: {
      // 20f move (active 6..10) -> 10 unique frames @ 30 FPS
      frames: [
        cell(0, 1, 's05'),
        cell(2, 2),
        cell(1, 1, 's05'),
        cell(2, 2, 's06'),
        cell(2, 1, 's05'),
        cell(3, 2),
        cell(3, 1, 's05'),
        cell(3, 2, 's06'),
        cell(1, 2, 's03'),
        cell(0, 0),
      ],
      ticksPerFrame: 2,
      loop: false,
    },
    heavy: {
      // 29f move (active 10..15) -> 10 unique frames @ 20 FPS
      frames: [
        cell(0, 1, 's06'),
        cell(0, 3, 's05'),
        cell(4, 2),
        cell(1, 3, 's05'),
        cell(1, 1, 's06'),
        cell(2, 1, 's06'),
        cell(2, 3, 's05'),
        cell(5, 2, undefined, 98, 192),
        cell(3, 1, 's06'),
        cell(3, 3, 's05'),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    air_attack: {
      // 28f move (active 6..22) -> 8 unique frames @ 20 FPS
      frames: [
        cell(6, 2),
        cell(0, 2, 's05'),
        cell(1, 2, 's05'),
        cell(2, 2, 's05'),
        cell(0, 3, 's06'),
        cell(7, 2),
        cell(1, 3, 's06'),
        cell(3, 2, 's05'),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    skill: {
      // 32f move (active 8..17) -> 16 unique frames @ 30 FPS!
      frames: [
        cell(0, 0, 's07'),
        cell(0, 3),
        cell(1, 0, 's07'),
        cell(2, 0, 's07'),
        cell(3, 0, 's07'),
        cell(1, 3),
        cell(0, 1, 's07'),
        cell(1, 1, 's07'),
        cell(2, 3),
        cell(2, 1, 's07'),
        cell(3, 1, 's07'),
        cell(0, 2, 's07'),
        cell(1, 2, 's07'),
        cell(3, 3),
        cell(2, 2, 's07'),
        cell(3, 2, 's07'),
      ],
      ticksPerFrame: 2,
      loop: false,
    },
    ultimate: {
      // 42f move (active 10..21, fire wave spawn f14, 10s Complete Combustion SAM install) -> 16 unique frames @ 30 FPS!
      frames: [
        cell(0, 0, 's08'),
        cell(1, 0, 's08'),
        cell(2, 0, 's08'),
        cell(5, 3),
        cell(3, 0, 's08'),
        cell(1, 1, 's08'),
        cell(2, 1, 's08'),
        cell(3, 1, 's08'),
        cell(7, 3),
        cell(0, 2, 's08'),
        cell(1, 2, 's08'),
        cell(2, 2, 's08'),
        cell(3, 2, 's08'),
        cell(6, 3),
        cell(0, 1, 's08'),
        cell(1, 3, 's08'),
      ],
      ticksPerFrame: 2,
      loop: false,
    },
  },
};

/**
 * 丹恒 (Dan Heng) — Complete 128-Frame Modular Multi-Sheet Pixel Atlas (8 × 16-frame 4-Head Sleek Sheets):
 * - base (`sheet.png`, 32f): Core idle, run, turn, jump, crouch, guard, hitstun, attacks, skill, ultimate
 * - s03 (`03_move_inbetween.png`, 16f): Idle/run in-betweens, turn skid, jump squat/apex, landing, guard brace
 * - s04 (`04_dash_defense.png`, 16f): Ground dash, air dash & flip, hitstun/break, flat knockdown, wakeup, intro
 * - s05 (`05_attacks_a.png`, 16f): Light 1, Light 2, Air Attack, and Heavy transition keyframes
 * - s06 (`06_attacks_b.png`, 16f): Golden Perfect Guard Parry, extended Heavy/Light/Air smears, native KO
 * - s07 (`07_skill_victory.png`, 16f): Continuous 12f Skill Gale Blade arc + 4f Victory flourish loop
 * - s08 (`08_ultimate_aura.png`, 16f): Continuous 12f Jade Dragon Ultimate + 4f Awakened Jade Aura idle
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
        cell(0, 0),
        cell(0, 0, 's03'),
        cell(1, 0),
        cell(1, 0, 's03'),
        cell(2, 0),
        cell(2, 0, 's03'),
        cell(3, 0),
        cell(3, 0, 's03'),
      ],
      ticksPerFrame: 5,
      loop: true,
    },
    enhanced_idle: {
      frames: [
        cell(1, 3, 's08'),
        cell(2, 3, 's08'),
        cell(3, 3, 's08'),
        cell(2, 3, 's08'),
      ],
      ticksPerFrame: 8,
      loop: true,
    },
    walk_f: {
      frames: [
        cell(4, 0),
        cell(0, 1, 's03'),
        cell(5, 0),
        cell(1, 1, 's03'),
        cell(6, 0),
        cell(2, 1, 's03'),
        cell(7, 0),
        cell(3, 1, 's03'),
      ],
      ticksPerFrame: 3,
      loop: true,
    },
    walk_b: {
      frames: [
        cell(3, 1, 's03'),
        cell(7, 0),
        cell(2, 1, 's03'),
        cell(6, 0),
        cell(1, 1, 's03'),
        cell(5, 0),
        cell(0, 1, 's03'),
        cell(4, 0),
      ],
      ticksPerFrame: 4,
      loop: true,
    },
    dash_f: {
      frames: [
        cell(0, 0, 's04'),
        cell(1, 0, 's04'),
        cell(2, 0, 's04'),
        cell(3, 0, 's04'),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    dash_b: {
      frames: [
        cell(3, 0, 's04'),
        cell(0, 1, 's04'),
        cell(3, 1, 's04'),
      ],
      ticksPerFrame: 4,
      loop: false,
    },
    air_dash: {
      frames: [
        cell(0, 1, 's04'),
        cell(1, 1, 's04'),
        cell(2, 1, 's04'),
        cell(3, 1, 's04'),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    turn: {
      frames: [
        cell(0, 1),
        cell(0, 2, 's03'),
        cell(1, 2, 's03'),
        cell(1, 1),
      ],
      ticksPerFrame: 2,
      loop: false,
    },
    jump_squat: {
      frames: [cell(2, 2, 's03'), cell(4, 1)],
      ticksPerFrame: 2,
      loop: false,
    },
    jump_up: {
      frames: [cell(2, 1), cell(0, 1, 's04')],
      ticksPerFrame: 6,
      loop: true,
    },
    jump_apex: {
      frames: [cell(3, 2, 's03')],
      ticksPerFrame: 6,
      loop: true,
    },
    jump_fall: {
      frames: [cell(3, 1), cell(3, 1, 's04')],
      ticksPerFrame: 6,
      loop: true,
    },
    airborne: {
      frames: [cell(2, 1), cell(3, 2, 's03'), cell(3, 1)],
      ticksPerFrame: 6,
      loop: false,
    },
    crouch: {
      frames: [cell(4, 1), cell(2, 3, 's03')],
      ticksPerFrame: 12,
      loop: true,
    },
    guard: {
      frames: [cell(5, 1), cell(3, 3, 's03')],
      ticksPerFrame: 10,
      loop: true,
    },
    blockstun: {
      frames: [cell(3, 3, 's03'), cell(5, 1)],
      ticksPerFrame: 4,
      loop: true,
    },
    parry: {
      frames: [
        cell(0, 0, 's06'),
        cell(1, 0, 's06'),
        cell(2, 0, 's06'),
        cell(3, 0, 's06'),
      ],
      ticksPerFrame: 2,
      loop: false,
    },
    hitstun: {
      frames: [
        cell(6, 1),
        cell(0, 2, 's04'),
        cell(7, 1),
        cell(1, 2, 's04'),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    weakness_broken: {
      frames: [
        cell(2, 2, 's04'),
        cell(3, 2, 's04'),
        cell(6, 1),
        cell(2, 2, 's04'),
      ],
      ticksPerFrame: 7,
      loop: true,
    },
    knockdown: {
      frames: [cell(0, 3, 's04'), cell(1, 3, 's04')],
      ticksPerFrame: 6,
      loop: false,
    },
    wakeup: {
      frames: [
        cell(2, 3, 's04'),
        cell(0, 3, 's03'),
        cell(1, 3, 's03'),
      ],
      ticksPerFrame: 4,
      loop: false,
    },
    ko: {
      frames: [cell(2, 3, 's06'), cell(3, 3, 's06')],
      ticksPerFrame: 8,
      loop: false,
    },
    victory: {
      frames: [
        cell(3, 3, 's04'),
        cell(0, 3, 's07'),
        cell(1, 3, 's07'),
        cell(2, 3, 's07'),
        cell(3, 3, 's07'),
      ],
      ticksPerFrame: 10,
      loop: true,
    },
    light_1: {
      // 16f move (active 5..8) -> 8 unique frames @ 30 FPS
      frames: [
        cell(0, 0, 's05'),
        cell(0, 2),
        cell(1, 0, 's05'),
        cell(0, 2, 's06'),
        cell(1, 2),
        cell(2, 0, 's05'),
        cell(1, 2, 's06'),
        cell(3, 0, 's05'),
      ],
      ticksPerFrame: 2,
      loop: false,
    },
    light_2: {
      // 19f move (active 6..10) -> 9 unique frames @ 30 FPS
      frames: [
        cell(0, 1, 's05'),
        cell(2, 2),
        cell(1, 1, 's05'),
        cell(2, 2, 's06'),
        cell(3, 2),
        cell(2, 1, 's05'),
        cell(3, 1, 's05'),
        cell(3, 2, 's06'),
        cell(0, 0),
      ],
      ticksPerFrame: 2,
      loop: false,
    },
    heavy: {
      // 28f move (active 9..14) -> 10 unique frames @ 20 FPS
      frames: [
        cell(0, 1, 's06'),
        cell(0, 3, 's05'),
        cell(4, 2),
        cell(1, 3, 's05'),
        cell(1, 1, 's06'),
        cell(2, 1, 's06'),
        cell(2, 3, 's05'),
        cell(5, 2),
        cell(3, 1, 's06'),
        cell(3, 3, 's05'),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    air_attack: {
      // 26f move (active 5..20) -> 8 unique frames @ 20 FPS
      frames: [
        cell(6, 2),
        cell(0, 2, 's05'),
        cell(1, 2, 's05'),
        cell(2, 2, 's05'),
        cell(0, 3, 's06'),
        cell(7, 2),
        cell(1, 3, 's06'),
        cell(3, 2, 's05'),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    skill: {
      // 30f move (active 9..13, wind blade spawn f11) -> 15 unique frames @ 30 FPS!
      frames: [
        cell(0, 0, 's07'),
        cell(1, 0, 's07'),
        cell(2, 0, 's07'),
        cell(0, 3),
        cell(3, 0, 's07'),
        cell(1, 1, 's07'),
        cell(2, 1, 's07'),
        cell(1, 3),
        cell(2, 3),
        cell(3, 1, 's07'),
        cell(0, 2, 's07'),
        cell(1, 2, 's07'),
        cell(2, 2, 's07'),
        cell(3, 3),
        cell(3, 2, 's07'),
      ],
      ticksPerFrame: 2,
      loop: false,
    },
    ultimate: {
      // 44f move (active 9..20, projectile spawn f15) -> 16 unique frames @ 30 FPS!
      frames: [
        cell(0, 0, 's08'),
        cell(1, 0, 's08'),
        cell(2, 0, 's08'),
        cell(5, 3),
        cell(3, 0, 's08'),
        cell(0, 1, 's08'),
        cell(1, 1, 's08'),
        cell(2, 1, 's08'),
        cell(3, 1, 's08'),
        cell(6, 3),
        cell(0, 2, 's08'),
        cell(1, 2, 's08'),
        cell(2, 2, 's08'),
        cell(4, 3),
        cell(3, 2, 's08'),
        cell(7, 3),
      ],
      ticksPerFrame: 2,
      loop: false,
    },
  },
};

export const ALL_SPRITE_MANIFESTS: readonly CharacterSpriteManifest[] = [
  FIREFLY_SPRITE_MANIFEST,
  DANHENG_SPRITE_MANIFEST,
];
