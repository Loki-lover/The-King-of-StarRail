import type { CharacterSpriteManifest, SpriteFrameRect } from './spriteRegistry';

const CELL = 200;

function cell(
  col: number,
  row: number,
  sheetKey?: string,
  ticks?: number,
  anchorX = 100,
  anchorY = 192,
): SpriteFrameRect {
  return {
    x: col * CELL,
    y: row * CELL,
    w: CELL,
    h: CELL,
    ...(sheetKey ? { sheetKey } : {}),
    ...(ticks !== undefined ? { ticks } : {}),
    anchorX,
    anchorY,
  };
}

/**
 * 流萤 (Firefly) — 128-Frame Proportion-Locked (3.5-Head, 84px Core Height) Multi-Sheet Pixel Atlas.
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
        cell(0, 0, 's03', 10),
        cell(1, 0, 's03', 9),
        cell(2, 0, 's03', 10),
        cell(3, 0, 's03', 10),
        cell(2, 0, 's03', 9),
        cell(1, 0, 's03', 9),
      ],
      ticksPerFrame: 10,
      loop: true,
    },
    enhanced_idle: {
      frames: [
        cell(1, 3, 's08', 11),
        cell(3, 3, 's08', 11),
        cell(0, 1, 's08', 11),
        cell(3, 3, 's08', 11),
      ],
      ticksPerFrame: 11,
      loop: true,
    },
    walk_f: {
      frames: [
        cell(0, 1, 's03', 5),
        cell(1, 1, 's03', 5),
        cell(2, 1, 's03', 5),
        cell(3, 1, 's03', 5),
      ],
      ticksPerFrame: 5,
      loop: true,
    },
    walk_b: {
      frames: [
        cell(3, 1, 's03', 6),
        cell(2, 1, 's03', 6),
        cell(1, 1, 's03', 6),
        cell(0, 1, 's03', 6),
      ],
      ticksPerFrame: 6,
      loop: true,
    },
    dash_f: {
      frames: [
        cell(0, 0, 's04', 2),
        cell(1, 0, 's04', 3),
        cell(2, 0, 's04', 3),
        cell(3, 0, 's04', 3),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    dash_b: {
      frames: [
        cell(3, 0, 's04', 3),
        cell(0, 1, 's04', 4),
        cell(3, 1, 's04', 4),
      ],
      ticksPerFrame: 4,
      loop: false,
    },
    air_dash: {
      frames: [
        cell(0, 1, 's04', 2),
        cell(1, 1, 's04', 3),
        cell(2, 1, 's04', 3),
        cell(3, 1, 's04', 3),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    turn: {
      frames: [
        cell(0, 2, 's03', 3),
        cell(1, 2, 's03', 3),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    jump_squat: {
      frames: [
        cell(0, 3, 's03', 4),
      ],
      ticksPerFrame: 4,
      loop: false,
    },
    jump_up: {
      frames: [
        cell(2, 1, undefined, 8),
      ],
      ticksPerFrame: 8,
      loop: true,
    },
    jump_apex: {
      frames: [
        cell(2, 2, 's03', 7),
        cell(3, 2, 's03', 7),
      ],
      ticksPerFrame: 7,
      loop: true,
    },
    jump_fall: {
      frames: [
        cell(3, 1, undefined, 8),
      ],
      ticksPerFrame: 8,
      loop: true,
    },
    airborne: {
      frames: [
        cell(2, 1, undefined, 8),
        cell(2, 2, 's03', 6),
        cell(3, 1, undefined, 8),
      ],
      ticksPerFrame: 8,
      loop: false,
    },
    crouch: {
      frames: [
        cell(4, 1, undefined, 12),
      ],
      ticksPerFrame: 12,
      loop: true,
    },
    guard: {
      frames: [
        cell(1, 3, 's03', 12),
      ],
      ticksPerFrame: 12,
      loop: true,
    },
    blockstun: {
      frames: [
        cell(3, 3, 's03', 5),
        cell(1, 3, 's03', 5),
      ],
      ticksPerFrame: 5,
      loop: false,
    },
    parry: {
      frames: [
        cell(0, 0, 's06', 2),
        cell(1, 0, 's06', 3),
        cell(2, 0, 's06', 3),
        cell(3, 0, 's06', 3),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    hitstun: {
      frames: [
        cell(0, 2, 's04', 5),
        cell(1, 2, 's04', 8),
      ],
      ticksPerFrame: 7,
      loop: false,
    },
    weakness_broken: {
      frames: [
        cell(2, 2, 's04', 10),
        cell(3, 2, 's04', 10),
      ],
      ticksPerFrame: 10,
      loop: true,
    },
    knockdown: {
      frames: [
        cell(0, 3, 's04', 6),
        cell(1, 3, 's04', 12),
      ],
      ticksPerFrame: 9,
      loop: false,
    },
    wakeup: {
      frames: [
        cell(2, 3, 's04', 5),
        cell(0, 3, 's03', 4),
        cell(1, 2, 's03', 4),
      ],
      ticksPerFrame: 4,
      loop: false,
    },
    ko: {
      frames: [
        cell(2, 3, 's06', 8),
        cell(3, 3, 's06', 20),
      ],
      ticksPerFrame: 14,
      loop: false,
    },
    victory: {
      frames: [
        cell(0, 3, 's07', 10),
        cell(1, 3, 's07', 12),
        cell(2, 3, 's07', 14),
        cell(3, 3, 's07', 14),
        cell(1, 3, 's07', 12),
      ],
      ticksPerFrame: 12,
      loop: true,
    },
    light_1: {
      frames: [
        cell(0, 0, 's05', 2),
        cell(1, 0, 's05', 2),
        cell(0, 2, 's06', 2),
        cell(2, 0, 's05', 4),
        cell(1, 2, 's06', 3),
        cell(3, 0, 's05', 3),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    light_2: {
      frames: [
        cell(0, 1, 's05', 3),
        cell(1, 1, 's05', 3),
        cell(2, 1, 's05', 5),
        cell(3, 1, 's05', 4),
        cell(3, 2, 's06', 5),
      ],
      ticksPerFrame: 4,
      loop: false,
    },
    heavy: {
      frames: [
        cell(0, 1, 's06', 3),
        cell(0, 3, 's05', 3),
        cell(1, 3, 's05', 3),
        cell(1, 1, 's06', 3),
        cell(2, 3, 's05', 4),
        cell(2, 1, 's06', 4),
        cell(3, 1, 's06', 4),
        cell(3, 3, 's05', 5),
      ],
      ticksPerFrame: 4,
      loop: false,
    },
    air_attack: {
      frames: [
        cell(0, 2, 's05', 3),
        cell(1, 2, 's05', 3),
        cell(2, 2, 's05', 6),
        cell(0, 3, 's06', 6),
        cell(1, 3, 's06', 5),
        cell(3, 2, 's05', 5),
      ],
      ticksPerFrame: 5,
      loop: false,
    },
    skill: {
      frames: [
        cell(0, 0, 's07', 2),
        cell(1, 0, 's07', 2),
        cell(2, 0, 's07', 2),
        cell(3, 0, 's07', 3),
        cell(0, 1, 's07', 3),
        cell(1, 1, 's07', 3),
        cell(2, 1, 's07', 3),
        cell(3, 1, 's07', 3),
        cell(0, 2, 's07', 3),
        cell(1, 2, 's07', 3),
        cell(2, 2, 's07', 3),
        cell(3, 2, 's07', 2),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    ultimate: {
      frames: [
        cell(0, 0, 's08', 2),
        cell(1, 0, 's08', 2),
        cell(2, 0, 's08', 2),
        cell(3, 0, 's08', 3),
        cell(0, 1, 's08', 2),
        cell(1, 1, 's08', 3),
        cell(2, 1, 's08', 3),
        cell(3, 1, 's08', 5),
        cell(0, 2, 's08', 4),
        cell(1, 2, 's08', 5),
        cell(2, 2, 's08', 5),
        cell(3, 2, 's08', 6),
      ],
      ticksPerFrame: 4,
      loop: false,
    },
  },
};

/**
 * 丹恒 (Dan Heng) — 128-Frame Proportion-Locked (4.2-Head Sleek, 86px Core Height) Multi-Sheet Pixel Atlas.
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
        cell(1, 0, undefined, 11),
        cell(2, 0, undefined, 11),
        cell(3, 0, undefined, 11),
        cell(2, 0, undefined, 11),
      ],
      ticksPerFrame: 11,
      loop: true,
    },
    enhanced_idle: {
      frames: [
        cell(1, 3, 's08', 10),
        cell(2, 3, 's08', 10),
        cell(3, 3, 's08', 10),
        cell(2, 3, 's08', 10),
      ],
      ticksPerFrame: 10,
      loop: true,
    },
    walk_f: {
      frames: [
        cell(0, 1, 's03', 5),
        cell(1, 1, 's03', 5),
        cell(2, 1, 's03', 5),
        cell(3, 1, 's03', 5),
      ],
      ticksPerFrame: 5,
      loop: true,
    },
    walk_b: {
      frames: [
        cell(3, 1, 's03', 6),
        cell(2, 1, 's03', 6),
        cell(1, 1, 's03', 6),
        cell(0, 1, 's03', 6),
      ],
      ticksPerFrame: 6,
      loop: true,
    },
    dash_f: {
      frames: [
        cell(0, 0, 's04', 2),
        cell(1, 0, 's04', 3),
        cell(2, 0, 's04', 3),
        cell(3, 0, 's04', 3),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    dash_b: {
      frames: [
        cell(3, 0, 's04', 3),
        cell(0, 1, 's04', 4),
        cell(3, 1, 's04', 4),
      ],
      ticksPerFrame: 4,
      loop: false,
    },
    air_dash: {
      frames: [
        cell(0, 1, 's04', 2),
        cell(1, 1, 's04', 3),
        cell(2, 1, 's04', 3),
        cell(3, 1, 's04', 3),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    turn: {
      frames: [
        cell(0, 2, 's03', 3),
        cell(1, 2, 's03', 3),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    jump_squat: {
      frames: [
        cell(0, 3, 's03', 4),
      ],
      ticksPerFrame: 4,
      loop: false,
    },
    jump_up: {
      frames: [
        cell(2, 2, 's03', 8),
      ],
      ticksPerFrame: 8,
      loop: true,
    },
    jump_apex: {
      frames: [
        cell(3, 2, 's03', 8),
      ],
      ticksPerFrame: 8,
      loop: true,
    },
    jump_fall: {
      frames: [
        cell(3, 1, undefined, 8),
      ],
      ticksPerFrame: 8,
      loop: true,
    },
    airborne: {
      frames: [
        cell(2, 2, 's03', 8),
        cell(3, 2, 's03', 6),
        cell(3, 1, undefined, 8),
      ],
      ticksPerFrame: 8,
      loop: false,
    },
    crouch: {
      frames: [
        cell(2, 3, 's03', 12),
      ],
      ticksPerFrame: 12,
      loop: true,
    },
    guard: {
      frames: [
        cell(5, 1, undefined, 12),
      ],
      ticksPerFrame: 12,
      loop: true,
    },
    blockstun: {
      frames: [
        cell(3, 3, 's03', 5),
        cell(5, 1, undefined, 5),
      ],
      ticksPerFrame: 5,
      loop: false,
    },
    parry: {
      frames: [
        cell(0, 0, 's06', 2),
        cell(1, 0, 's06', 3),
        cell(2, 0, 's06', 3),
        cell(3, 0, 's06', 3),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    hitstun: {
      frames: [
        cell(0, 2, 's04', 5),
        cell(1, 2, 's04', 8),
      ],
      ticksPerFrame: 7,
      loop: false,
    },
    weakness_broken: {
      frames: [
        cell(2, 2, 's04', 10),
        cell(3, 2, 's04', 10),
      ],
      ticksPerFrame: 10,
      loop: true,
    },
    knockdown: {
      frames: [
        cell(0, 3, 's04', 6),
        cell(1, 3, 's04', 12),
      ],
      ticksPerFrame: 9,
      loop: false,
    },
    wakeup: {
      frames: [
        cell(2, 3, 's04', 5),
        cell(0, 3, 's03', 4),
        cell(1, 3, 's03', 4),
      ],
      ticksPerFrame: 4,
      loop: false,
    },
    ko: {
      frames: [
        cell(2, 3, 's06', 8),
        cell(3, 3, 's06', 20),
      ],
      ticksPerFrame: 14,
      loop: false,
    },
    victory: {
      frames: [
        cell(0, 3, 's07', 10),
        cell(1, 3, 's07', 12),
        cell(2, 3, 's07', 14),
        cell(3, 3, 's07', 14),
        cell(2, 3, 's07', 12),
      ],
      ticksPerFrame: 12,
      loop: true,
    },
    light_1: {
      frames: [
        cell(0, 0, 's05', 2),
        cell(1, 0, 's05', 2),
        cell(0, 2, 's06', 3),
        cell(2, 0, 's05', 4),
        cell(3, 0, 's05', 5),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    light_2: {
      frames: [
        cell(0, 1, 's05', 3),
        cell(1, 1, 's05', 3),
        cell(2, 1, 's05', 5),
        cell(3, 1, 's05', 4),
        cell(3, 2, 's06', 4),
      ],
      ticksPerFrame: 4,
      loop: false,
    },
    heavy: {
      frames: [
        cell(0, 1, 's06', 3),
        cell(0, 3, 's05', 3),
        cell(1, 3, 's05', 3),
        cell(1, 1, 's06', 3),
        cell(2, 3, 's05', 4),
        cell(2, 1, 's06', 3),
        cell(3, 1, 's06', 4),
        cell(3, 3, 's05', 5),
      ],
      ticksPerFrame: 4,
      loop: false,
    },
    air_attack: {
      frames: [
        cell(0, 2, 's05', 2),
        cell(1, 2, 's05', 3),
        cell(2, 2, 's05', 6),
        cell(0, 3, 's06', 6),
        cell(1, 3, 's06', 4),
        cell(3, 2, 's05', 5),
      ],
      ticksPerFrame: 4,
      loop: false,
    },
    skill: {
      frames: [
        cell(0, 0, 's07', 2),
        cell(1, 0, 's07', 2),
        cell(2, 0, 's07', 2),
        cell(3, 0, 's07', 2),
        cell(0, 1, 's07', 2),
        cell(1, 1, 's07', 3),
        cell(2, 1, 's07', 3),
        cell(3, 1, 's07', 3),
        cell(0, 2, 's07', 3),
        cell(1, 2, 's07', 3),
        cell(2, 2, 's07', 3),
        cell(3, 2, 's07', 2),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    ultimate: {
      frames: [
        cell(0, 0, 's08', 2),
        cell(1, 0, 's08', 2),
        cell(2, 0, 's08', 2),
        cell(3, 0, 's08', 3),
        cell(0, 1, 's08', 3),
        cell(1, 1, 's08', 3),
        cell(2, 1, 's08', 3),
        cell(3, 1, 's08', 4),
        cell(0, 2, 's08', 5),
        cell(1, 2, 's08', 5),
        cell(2, 2, 's08', 5),
        cell(3, 2, 's08', 7),
      ],
      ticksPerFrame: 4,
      loop: false,
    },
  },
};

export const ALL_SPRITE_MANIFESTS: readonly CharacterSpriteManifest[] = [
  FIREFLY_SPRITE_MANIFEST,
  DANHENG_SPRITE_MANIFEST,
];
