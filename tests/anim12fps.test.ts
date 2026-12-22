import { describe, expect, it } from 'vitest';
import { ANIM_FPS, SIM_FPS, TICKS_PER_ANIM_FRAME } from '../src/engine/core/constants';
import { FIGHTER_LIST } from '../src/game/data/roster';
import { ALL_SPRITE_MANIFESTS } from '../src/render/spriteManifests';
import { computeClipTotalTicks } from '../src/render/spriteRegistry';

describe('Pure 12 FPS Animation Architecture', () => {
  it('locks animation clock to exact 12 FPS (5 sim ticks per animation frame at 60 Hz)', () => {
    expect(SIM_FPS).toBe(60);
    expect(ANIM_FPS).toBe(12);
    expect(TICKS_PER_ANIM_FRAME).toBe(5);
  });

  it('aligns every fighter move duration to exact 12 FPS frame multiples', () => {
    for (const fighter of FIGHTER_LIST) {
      expect(fighter.dashDuration % TICKS_PER_ANIM_FRAME).toBe(0);
      for (const [moveKey, move] of Object.entries(fighter.moves)) {
        expect(
          move.totalFrames % TICKS_PER_ANIM_FRAME,
          `${fighter.id}.${moveKey}.totalFrames (${move.totalFrames}) must align to 12 FPS grid`,
        ).toBe(0);
      }
    }
  });

  it('aligns every sprite manifest clip to 12 FPS base and matches attack clip durations 1:1', () => {
    for (const manifest of ALL_SPRITE_MANIFESTS) {
      const fighter = FIGHTER_LIST.find((f) => f.id === manifest.fighterId);
      expect(fighter).toBeDefined();

      for (const [clipKey, clip] of Object.entries(manifest.clips)) {
        expect(clip.ticksPerFrame, `${manifest.fighterId}.${clipKey} ticksPerFrame`).toBe(
          TICKS_PER_ANIM_FRAME,
        );
        const move = fighter?.moves[clipKey as keyof typeof fighter.moves];
        if (move) {
          expect(
            computeClipTotalTicks(clip),
            `${manifest.fighterId}.${clipKey} total anim ticks should equal move.totalFrames`,
          ).toBe(move.totalFrames);
        }
      }
    }
  });
});
