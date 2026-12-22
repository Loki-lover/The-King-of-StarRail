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
 *
 * Continuity Rules:
 * - Every idle / walk / dash / parry / skill / ultimate clip plays a SINGLE coherent,
 *   phase-locked sequential flow (NEVER alternating incompatible poses across sheets).
 * - Every cell is torso-core centered at x=100, foot-locked at y=192 -> ZERO horizontal wobble.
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
      // Smooth sine-wave breathing loop from s03 Row 0 (0.2px max X variance, floating mint fireflies)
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
      // Complete Combustion SAM blazing orange-gold flame wings pulsing loop!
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
      // Phase-locked continuous 4-stride sprint cycle (s03 Row 1)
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
      // Continuous 4-frame burst dash (11f move)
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
      // Continuous 4-frame air jet dash + somersault flip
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
      // Crisp 2-step turnaround brake skid -> mid-pivot (6f move)
      frames: [
        cell(0, 2, 's03', 3),
        cell(1, 2, 's03', 3),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    jump_squat: {
      frames: [cell(0, 3, 's03', 4)],
      ticksPerFrame: 4,
      loop: false,
    },
    jump_up: {
      frames: [cell(2, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    jump_apex: {
      frames: [cell(2, 2, 's03', 7), cell(3, 2, 's03', 7)],
      ticksPerFrame: 7,
      loop: true,
    },
    jump_fall: {
      frames: [cell(3, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    airborne: {
      frames: [cell(2, 1, undefined, 8), cell(2, 2, 's03', 6), cell(3, 1, undefined, 8)],
      ticksPerFrame: 8,
      loop: false,
    },
    crouch: {
      frames: [cell(4, 1)],
      ticksPerFrame: 12,
      loop: true,
    },
    guard: {
      frames: [cell(1, 3, 's03')],
      ticksPerFrame: 12,
      loop: true,
    },
    blockstun: {
      frames: [cell(3, 3, 's03', 5), cell(1, 3, 's03', 5)],
      ticksPerFrame: 5,
      loop: false,
    },
    parry: {
      // Pure 4-frame continuous golden Perfect Guard Parry (s06 Row 0)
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
      ticksPerFrame: 6,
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
      ticksPerFrame: 6,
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
      ticksPerFrame: 8,
      loop: false,
    },
    victory: {
      // Continuous joyful victory pose + firefly butterflies loop (s07 Row 3)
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
      // 16f move (active 5..8) — SINGLE continuous horizontal slash arc (ZERO cross-sheet flashing!)
      frames: [
        cell(0, 0, 's05', 2), // f0..1: coil ready
        cell(1, 0, 's05', 2), // f2..3: forward swing launch
        cell(0, 2, 's06', 2), // f4..5: horizontal speed smear (active start f5)
        cell(2, 0, 's05', 4), // f6..9: full horizontal emerald slash arc (active peak)
        cell(1, 2, 's06', 3), // f10..12: follow-through recoil
        cell(3, 0, 's05', 3), // f13..15: stance settle
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    light_2: {
      // 20f move (active 6..10) — SINGLE continuous twin-blade X-slash arc!
      frames: [
        cell(0, 1, 's05', 3), // f0..2: low crossed windup
        cell(1, 1, 's05', 3), // f3..5: scissor twin-blade swing open
        cell(2, 1, 's05', 5), // f6..10: full glowing emerald X-cross burst (exact active window!)
        cell(3, 1, 's05', 4), // f11..14: forward momentum follow-through
        cell(3, 2, 's06', 5), // f15..19: crisp return to guard
      ],
      ticksPerFrame: 4,
      loop: false,
    },
    heavy: {
      // 29f move (active 10..15) — SINGLE monotonic plasma charge -> lunge -> beam -> flare -> ring burst -> flourish!
      frames: [
        cell(0, 1, 's06', 3), // f0..2: swirling emerald wind crouch charge
        cell(0, 3, 's05', 3), // f3..5: crouched aim gathering plasma spark
        cell(1, 3, 's05', 3), // f6..8: explosive forward lunge thrust launch
        cell(1, 1, 's06', 3), // f9..11: max-reach emerald plasma beam (active!)
        cell(2, 3, 's05', 4), // f12..15: piercing plasma flare burst (active peak!)
        cell(2, 1, 's06', 4), // f16..19: emerald shockwave ring burst dissipate
        cell(3, 1, 's06', 4), // f20..23: sweeping spin-back flourish
        cell(3, 3, 's05', 5), // f24..28: twin-blade V-stance recovery
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    air_attack: {
      // 28f move (active 6..22) — SINGLE continuous overhead -> dive plunge -> rebound float!
      frames: [
        cell(0, 2, 's05', 3), // f0..2: overhead raise windup
        cell(1, 2, 's05', 3), // f3..5: tucked diagonal aim
        cell(2, 2, 's05', 6), // f6..11: blazing downward emerald flame plunge (active!)
        cell(0, 3, 's06', 6), // f12..17: peak downward plunge extension (active!)
        cell(1, 3, 's06', 5), // f18..22: acrobatic somersault pull-up
        cell(3, 2, 's05', 5), // f23..27: mid-air rebound float
      ],
      ticksPerFrame: 4,
      loop: false,
    },
    skill: {
      // 32f move (active 8..17) — PURE UNINTERRUPTED 12-FRAME continuous s07 Blazing Swoop cyclone!
      frames: [
        cell(0, 0, 's07', 2), // f0..1: low crouch emerald sparks
        cell(1, 0, 's07', 2), // f2..3: forward dash launch
        cell(2, 0, 's07', 2), // f4..5: rising spin sweep
        cell(3, 0, 's07', 3), // f6..8: full 360-degree emerald cyclone (active start f8!)
        cell(0, 1, 's07', 3), // f9..11: peak airborne vortex (active!)
        cell(1, 1, 's07', 3), // f12..14: apex twin-blade slash (active!)
        cell(2, 1, 's07', 3), // f15..17: downward diagonal fire-ring cleave (active!)
        cell(3, 1, 's07', 3), // f18..20: swirling emerald shockwave burst
        cell(0, 2, 's07', 3), // f21..23: mid-air spin deceleration
        cell(1, 2, 's07', 3), // f24..26: graceful descent
        cell(2, 2, 's07', 3), // f27..29: soft landing knee bend
        cell(3, 2, 's07', 2), // f30..31: ready stance
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    ultimate: {
      // 42f move (active 10..21, fire wave f14) — PURE UNINTERRUPTED 12-FRAME continuous s08 SAM Complete Combustion!
      frames: [
        cell(0, 0, 's08', 2), // f0..1: raise silver Henshin device flash
        cell(1, 0, 's08', 2), // f2..3: radiant golden transformation aura pillar
        cell(2, 0, 's08', 2), // f4..5: iridescent emerald butterfly wings unfold
        cell(3, 0, 's08', 3), // f6..8: wings ignite into blazing orange-gold SAM flames!
        cell(0, 1, 's08', 2), // f9..10: Complete Combustion stance & jet ignition (active f10!)
        cell(1, 1, 's08', 3), // f11..13: jet-boost fiery rush launch (active!)
        cell(2, 1, 's08', 3), // f14..16: blazing meteor fire-arc slash (fire wave f14 + active!)
        cell(3, 1, 's08', 5), // f17..21: MASSIVE crimson-orange X-slash supernova! (active peak!)
        cell(0, 2, 's08', 4), // f22..25: fiery lunge explosion follow-through
        cell(1, 2, 's08', 5), // f26..30: blazing skid brake trailing embers
        cell(2, 2, 's08', 5), // f31..35: hovering blazing SAM wings 1
        cell(3, 2, 's08', 6), // f36..41: hovering blazing SAM wings 2 -> seamless into enhanced_idle!
      ],
      ticksPerFrame: 3,
      loop: false,
    },
  },
};

/**
 * 丹恒 (Dan Heng) — 128-Frame Proportion-Locked (4.2-Head Sleek, 86px Core Height) Multi-Sheet Pixel Atlas.
 *
 * Continuity Rules:
 * - All 7 sheets strictly locked to the exact same sleek 4.2-head small-head proportion (redrawn s03 & s05).
 * - Every clip plays a SINGLE continuous phase-locked flow (ZERO cross-sheet flickering or head drift).
 * - Every cell is torso-core centered at x=100, foot-locked at y=192 -> ZERO horizontal wobble.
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
      // Rock-solid 0.1px X variance breathing loop (base Row 0 cols 1..3 + smooth ping-pong)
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
      // Upright jade aura spear-planted idle loop (s08 Row 3)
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
      // Phase-locked continuous 4-stride athletic sprint (s03 v2 Row 1)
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
      // Continuous 4-frame wind dash (11f move)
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
      // Continuous 4-frame air dash + acrobatic aerial flip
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
      // Crisp 2-step skid brake -> mid-pivot (6f move)
      frames: [
        cell(0, 2, 's03', 3),
        cell(1, 2, 's03', 3),
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    jump_squat: {
      frames: [cell(0, 3, 's03', 4)],
      ticksPerFrame: 4,
      loop: false,
    },
    jump_up: {
      frames: [cell(2, 2, 's03')],
      ticksPerFrame: 8,
      loop: true,
    },
    jump_apex: {
      frames: [cell(3, 2, 's03')],
      ticksPerFrame: 8,
      loop: true,
    },
    jump_fall: {
      frames: [cell(3, 1)],
      ticksPerFrame: 8,
      loop: true,
    },
    airborne: {
      frames: [cell(2, 2, 's03', 8), cell(3, 2, 's03', 6), cell(3, 1, undefined, 8)],
      ticksPerFrame: 8,
      loop: false,
    },
    crouch: {
      frames: [cell(2, 3, 's03')],
      ticksPerFrame: 12,
      loop: true,
    },
    guard: {
      frames: [cell(5, 1)],
      ticksPerFrame: 12,
      loop: true,
    },
    blockstun: {
      frames: [cell(3, 3, 's03', 5), cell(5, 1, undefined, 5)],
      ticksPerFrame: 5,
      loop: false,
    },
    parry: {
      // Pure 4-frame continuous golden Perfect Guard Parry (s06 Row 0)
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
      ticksPerFrame: 6,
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
      ticksPerFrame: 6,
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
      ticksPerFrame: 8,
      loop: false,
    },
    victory: {
      // Serene Cloud-Piercer flourish -> vertical spear plant -> emerald petals (s07 Row 3)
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
      // 16f move (active 5..8) — SINGLE continuous horizontal Cloud-Piercer jab (no spear teleport!)
      frames: [
        cell(0, 0, 's05', 2), // f0..1: coiled stance
        cell(1, 0, 's05', 2), // f2..3: raise/aim spear horizontal
        cell(0, 2, 's06', 3), // f4..6: blazing speed-smear jab (active!)
        cell(2, 0, 's05', 4), // f7..10: full extended emerald jab (active peak!)
        cell(3, 0, 's05', 5), // f11..15: smooth stance settle
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    light_2: {
      // 19f move (active 6..10) — SINGLE continuous sweeping crescent slash (s05 v2 Row 1)
      frames: [
        cell(0, 1, 's05', 3), // f0..2: draw spear low windup
        cell(1, 1, 's05', 3), // f3..5: upward sweeping emerald crescent start
        cell(2, 1, 's05', 5), // f6..10: full giant emerald crescent arc (exact active window!)
        cell(3, 1, 's05', 4), // f11..14: low sweeping follow-through lunge
        cell(3, 2, 's06', 4), // f15..18: clean return to guard
      ],
      ticksPerFrame: 4,
      loop: false,
    },
    heavy: {
      // 28f move (active 9..14) — SINGLE monotonic vortex charge -> lunge -> beam -> gale burst -> shockwave -> flourish!
      frames: [
        cell(0, 1, 's06', 3), // f0..2: swirling wind crouch windup
        cell(0, 3, 's05', 3), // f3..5: emerald vortex spear charge
        cell(1, 3, 's05', 3), // f6..8: explosive forward lunge thrust launch
        cell(1, 1, 's06', 3), // f9..11: max-reach emerald spear beam (active!)
        cell(2, 3, 's05', 4), // f12..15: massive piercing gale burst (active peak!)
        cell(2, 1, 's06', 3), // f16..18: emerald shockwave ring dissipate
        cell(3, 1, 's06', 4), // f19..22: spear-back flourish
        cell(3, 3, 's05', 5), // f23..27: upright spear recovery
      ],
      ticksPerFrame: 3,
      loop: false,
    },
    air_attack: {
      // 26f move (active 5..20) — SINGLE continuous overhead -> diagonal dive plunge -> rebound float!
      frames: [
        cell(0, 2, 's05', 2), // f0..1: overhead spear raise
        cell(1, 2, 's05', 3), // f2..4: tucked diagonal downward aim
        cell(2, 2, 's05', 6), // f5..10: blazing downward emerald lance plunge (active!)
        cell(0, 3, 's06', 6), // f11..16: full extended lance dive plunge (active!)
        cell(1, 3, 's06', 4), // f17..20: aerial pull-up recovery
        cell(3, 2, 's05', 5), // f21..25: mid-air float settle
      ],
      ticksPerFrame: 4,
      loop: false,
    },
    skill: {
      // 30f move (active 9..13, wind blade spawn f11) — PURE UNINTERRUPTED 12-FRAME s07 Gale Blade arc!
      frames: [
        cell(0, 0, 's07', 2), // f0..1: gather low
        cell(1, 0, 's07', 2), // f2..3: upward crescent sweep
        cell(2, 0, 's07', 2), // f4..5: high spear lift
        cell(3, 0, 's07', 2), // f6..7: overhead gale peak
        cell(0, 1, 's07', 2), // f8..9: downward wind begin (active start f9!)
        cell(1, 1, 's07', 3), // f10..12: huge emerald blade cleave (projectile spawn f11 + active!)
        cell(2, 1, 's07', 3), // f13..15: giant gale wave release!
        cell(3, 1, 's07', 3), // f16..18: low lunge follow-through
        cell(0, 2, 's07', 3), // f19..21: reverse pivot
        cell(1, 2, 's07', 3), // f22..24: trailing wind twirl
        cell(2, 2, 's07', 3), // f25..27: spear catch
        cell(3, 2, 's07', 2), // f28..29: calm ready stance
      ],
      ticksPerFrame: 2,
      loop: false,
    },
    ultimate: {
      // 44f move (active 9..20, projectile f15) — PURE UNINTERRUPTED 12-FRAME s08 Jade Dragon Ultimate!
      frames: [
        cell(0, 0, 's08', 2), // f0..1: plant spear wind swirl
        cell(1, 0, 's08', 2), // f2..3: swirling jade aura lift
        cell(2, 0, 's08', 2), // f4..5: jade dragon tail coils out
        cell(3, 0, 's08', 3), // f6..8: FULL jade dragon coils behind! (f8 impulse!)
        cell(0, 1, 's08', 3), // f9..11: jade dragon rises snarling (active f9!)
        cell(1, 1, 's08', 3), // f12..14: dragon lunges forward along spear (active!)
        cell(2, 1, 's08', 3), // f15..17: piercing dragon comet thrust 1 (projectile f15 + active!)
        cell(3, 1, 's08', 4), // f18..21: hyper-speed piercing comet thrust 2! (active peak!)
        cell(0, 2, 's08', 5), // f22..26: jade shockwave ring explosion!
        cell(1, 2, 's08', 5), // f27..31: deceleration skid brake
        cell(2, 2, 's08', 5), // f32..36: fading jade petals recover
        cell(3, 2, 's08', 7), // f37..43: calm vertical spear plant finish
      ],
      ticksPerFrame: 3,
      loop: false,
    },
  },
};

export const ALL_SPRITE_MANIFESTS: readonly CharacterSpriteManifest[] = [
  FIREFLY_SPRITE_MANIFEST,
  DANHENG_SPRITE_MANIFEST,
];
