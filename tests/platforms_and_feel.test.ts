import { describe, expect, it } from 'vitest';
import { stepSimulation } from '../src/engine/core/simulation';
import { createInitialGameState } from '../src/engine/core/stateFactory';
import { fromFixed, toFixed } from '../src/engine/math/fixed';
import { InputBits } from '../src/engine/types/input';
import { getStageGroundY } from '../src/engine/types/stage';
import { DANHENG_DEF } from '../src/game/data/danheng';
import { FIREFLY_DEF } from '../src/game/data/firefly';
import { FIGHTER_ROSTER } from '../src/game/data/roster';
import { HERTA_STAGE, PENACONY_STAGE, STAGE_MAP } from '../src/game/data/stages';

describe('Jumpable Platforms & Combat Feel Upgrades', () => {
  it('jumps up through a one-way platform, lands cleanly on top, and drops through via DOWN+GUARD', () => {
    const state = createInitialGameState(FIREFLY_DEF, DANHENG_DEF, {
      stageId: 'penacony',
      skipIntro: true,
    });
    const leftPlat = PENACONY_STAGE.platforms[0]!;
    // Stand directly underneath the left elevated platform!
    state.fighters[0].x = leftPlat.x + Math.trunc(leftPlat.width / 2);
    state.fighters[0].y = 0;

    // Hold UP to full-hop straight up through the one-way platform!
    for (let f = 0; f < 40; f++) {
      const inp = f < 22 ? InputBits.UP : InputBits.NONE;
      stepSimulation(state, [inp, InputBits.NONE], FIGHTER_ROSTER, STAGE_MAP);
      if (state.fighters[0].standingPlatformId === leftPlat.id) {
        break;
      }
    }

    expect(state.fighters[0].grounded).toBe(true);
    expect(state.fighters[0].standingPlatformId).toBe(leftPlat.id);
    expect(state.fighters[0].y).toBe(leftPlat.y);

    // Drop cleanly through the elevated platform via DOWN + GUARD!
    stepSimulation(state, [InputBits.DOWN | InputBits.GUARD, InputBits.NONE], FIGHTER_ROSTER, STAGE_MAP);
    expect(state.fighters[0].grounded).toBe(false);
    expect(state.fighters[0].standingPlatformId).toBeNull();

    // Fall back down to the main stage floor (y === 0).
    for (let f = 0; f < 30; f++) {
      stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER, STAGE_MAP);
      if (state.fighters[0].grounded) break;
    }
    expect(state.fighters[0].grounded).toBe(true);
    expect(state.fighters[0].y).toBe(0);
    expect(state.fighters[0].standingPlatformId).toBeNull();
  });

  it('supports Mid-Air Double Jump and Mid-Air Dash and refreshes both upon landing', () => {
    const state = createInitialGameState(FIREFLY_DEF, DANHENG_DEF, {
      stageId: 'penacony',
      skipIntro: true,
    });
    state.fighters[0].x = toFixed(340);

    // First jump
    for (let f = 0; f < 10; f++) {
      stepSimulation(state, [InputBits.UP, InputBits.NONE], FIGHTER_ROSTER, STAGE_MAP);
    }
    expect(state.fighters[0].grounded).toBe(false);
    expect(state.fighters[0].airJumpsRemaining).toBe(1);

    // Release UP for 1 frame, then press UP again for Double Jump!
    stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER, STAGE_MAP);
    const evsJump = stepSimulation(state, [InputBits.UP, InputBits.NONE], FIGHTER_ROSTER, STAGE_MAP);
    expect(evsJump.some((e) => e.type === 'jump' && e.doubleJump)).toBe(true);
    expect(state.fighters[0].airJumpsRemaining).toBe(0);

    // Execute Mid-Air Dash via RIGHT + GUARD!
    const evsDash = stepSimulation(
      state,
      [InputBits.RIGHT | InputBits.GUARD, InputBits.NONE],
      FIGHTER_ROSTER,
      STAGE_MAP,
    );
    expect(evsDash.some((e) => e.type === 'dash' && e.air)).toBe(true);
    expect(state.fighters[0].airDashesRemaining).toBe(0);

    // Wait until landing on floor or platform -> air resources refresh!
    for (let f = 0; f < 80; f++) {
      stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER, STAGE_MAP);
      if (state.fighters[0].grounded) break;
    }
    expect(state.fighters[0].grounded).toBe(true);
    expect(state.fighters[0].airJumpsRemaining).toBe(1);
    expect(state.fighters[0].airDashesRemaining).toBe(1);
  });

  it('triggers Perfect Guard with 0 chip damage, 0 toughness loss, +1 SP, and +18 Energy', () => {
    const state = createInitialGameState(FIREFLY_DEF, DANHENG_DEF, {
      stageId: 'penacony',
      skipIntro: true,
    });
    state.fighters[0].x = toFixed(320);
    state.fighters[1].x = toFixed(366);
    state.fighters[1].sp = 2;
    state.fighters[1].energy = 10;
    const initialHp = state.fighters[1].hp;
    const initialTough = state.fighters[1].toughness;

    // P1 starts light_1 (hits on frame 5)
    stepSimulation(state, [InputBits.LIGHT, InputBits.NONE], FIGHTER_ROSTER, STAGE_MAP);
    stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER, STAGE_MAP);
    stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER, STAGE_MAP);

    // P2 taps GUARD right before impact (within 6-frame Perfect Guard window!)
    let parried = false;
    for (let f = 0; f < 6; f++) {
      const evs = stepSimulation(
        state,
        [InputBits.NONE, InputBits.GUARD],
        FIGHTER_ROSTER,
        STAGE_MAP,
      );
      if (evs.some((e) => e.type === 'perfect_guard')) {
        parried = true;
        break;
      }
    }

    expect(parried).toBe(true);
    expect(state.fighters[1].hp).toBe(initialHp);
    expect(state.fighters[1].toughness).toBe(initialTough);
    expect(state.fighters[1].sp).toBe(3);
    expect(state.fighters[1].energy).toBe(28);
  });

  it('triggers crisp turnaround pivot action when changing direction and supports instant attack cancel', () => {
    const state = createInitialGameState(FIREFLY_DEF, DANHENG_DEF, {
      stageId: 'penacony',
      skipIntro: true,
    });
    expect(state.fighters[0].facing).toBe(1);

    // Press LEFT while facing RIGHT -> flips facing to -1, enters `turn`, emits `turn` event!
    const evsTurn = stepSimulation(state, [InputBits.LEFT, InputBits.NONE], FIGHTER_ROSTER, STAGE_MAP);
    expect(state.fighters[0].facing).toBe(-1);
    expect(state.fighters[0].action).toBe('turn');
    expect(evsTurn.some((e) => e.type === 'turn' && e.newFacing === -1)).toBe(true);

    // Hold LEFT through the 2f @ 12 FPS (10-tick) turnaround -> smoothly transitions into `walk_f` running left!
    for (let f = 0; f < 11; f++) {
      stepSimulation(state, [InputBits.LEFT, InputBits.NONE], FIGHTER_ROSTER, STAGE_MAP);
    }
    expect(state.fighters[0].action).toBe('walk_f');
    expect(state.fighters[0].facing).toBe(-1);
    expect(state.fighters[0].vx).toBeLessThan(0);

    // Snap RIGHT to enter `turn` again, then immediately cancel `turn` into `light_1` with zero lag!
    stepSimulation(state, [InputBits.RIGHT, InputBits.NONE], FIGHTER_ROSTER, STAGE_MAP);
    expect(state.fighters[0].action).toBe('turn');
    expect(state.fighters[0].facing).toBe(1);

    stepSimulation(state, [InputBits.LIGHT, InputBits.NONE], FIGHTER_ROSTER, STAGE_MAP);
    expect(state.fighters[0].action).toBe('attack');
    expect(state.fighters[0].currentMove).toBe('light_1');
  });

  it('supports Penacony illustrated architectural ledges (hovering limo, balcony, theater canopy & upper skybridge) and Herta 3x terrain staircases', () => {
    expect(PENACONY_STAGE.renderMode).toBe('illustrated');
    expect(fromFixed(PENACONY_STAGE.width)).toBe(1280);
    expect(PENACONY_STAGE.height).toBe(720);
    expect(PENACONY_STAGE.platforms.map((p) => p.id)).toEqual([
      'penacony_limo_hood',
      'penacony_limo_roof',
      'penacony_left_balcony',
      'penacony_theater_canopy',
      'penacony_skybridge',
    ]);

    // Verify jumping from Hovering Limousine Roof (y=147) cleanly onto Grand Theater Canopy (y=244)!
    const pState = createInitialGameState(FIREFLY_DEF, DANHENG_DEF, {
      stageId: 'penacony',
      stage: PENACONY_STAGE,
      skipIntro: true,
    });
    const limoRoof = PENACONY_STAGE.platforms.find((p) => p.id === 'penacony_limo_roof')!;
    const theaterCanopy = PENACONY_STAGE.platforms.find((p) => p.id === 'penacony_theater_canopy')!;
    pState.fighters[0].x = limoRoof.x + toFixed(14);
    pState.fighters[0].y = limoRoof.y;
    pState.fighters[0].grounded = true;
    pState.fighters[0].standingPlatformId = limoRoof.id;
    pState.fighters[1].x = theaterCanopy.x + toFixed(80);

    for (let f = 0; f < 45; f++) {
      const inp = f < 22 ? InputBits.UP | InputBits.LEFT : InputBits.LEFT;
      stepSimulation(pState, [inp, InputBits.NONE], FIGHTER_ROSTER, STAGE_MAP);
      if (pState.fighters[0].standingPlatformId === theaterCanopy.id) break;
    }
    expect(pState.fighters[0].grounded).toBe(true);
    expect(pState.fighters[0].standingPlatformId).toBe(theaterCanopy.id);
    expect(pState.fighters[0].y).toBe(theaterCanopy.y);

    // Verify Herta 3x (2160px) sloped hydraulic ramp climbing & descent!
    expect(fromFixed(HERTA_STAGE.width)).toBe(2160);
    const state = createInitialGameState(FIREFLY_DEF, DANHENG_DEF, {
      stageId: 'herta',
      stage: HERTA_STAGE,
      skipIntro: true,
    });
    state.fighters[0].x = toFixed(1530);
    state.fighters[0].y = 0;
    state.fighters[1].x = toFixed(1860);
    state.fighters[1].y = getStageGroundY(HERTA_STAGE, toFixed(1860));

    for (let f = 0; f < 55; f++) {
      stepSimulation(state, [InputBits.RIGHT, InputBits.NONE], FIGHTER_ROSTER, STAGE_MAP);
    }
    expect(state.fighters[0].grounded).toBe(true);
    expect(fromFixed(state.fighters[0].x)).toBeGreaterThan(1660);
    expect(state.fighters[0].y).toBe(toFixed(50));

    for (let f = 0; f < 60; f++) {
      stepSimulation(state, [InputBits.LEFT, InputBits.NONE], FIGHTER_ROSTER, STAGE_MAP);
    }
    expect(state.fighters[0].grounded).toBe(true);
    expect(fromFixed(state.fighters[0].x)).toBeLessThan(1540);
    expect(state.fighters[0].y).toBe(0);
  });

  it('launches fighters cleanly on Herta Anti-Grav Bounce Pads and refreshes air resources', () => {
    const state = createInitialGameState(FIREFLY_DEF, DANHENG_DEF, {
      stageId: 'herta',
      stage: HERTA_STAGE,
      skipIntro: true,
    });
    const pad = HERTA_STAGE.bouncePads[0]!;
    state.fighters[0].x = pad.x - toFixed(34);
    state.fighters[0].y = 0;
    state.fighters[0].airJumpsRemaining = 0;
    state.fighters[0].airDashesRemaining = 0;
    state.fighters[1].x = pad.x + toFixed(220);

    let bounced = false;
    for (let f = 0; f < 25; f++) {
      const evs = stepSimulation(state, [InputBits.RIGHT, InputBits.NONE], FIGHTER_ROSTER, STAGE_MAP);
      if (evs.some((e) => e.type === 'bounce_pad' && e.kind === pad.kind)) {
        bounced = true;
        break;
      }
    }

    expect(bounced).toBe(true);
    expect(state.fighters[0].grounded).toBe(false);
    expect(state.fighters[0].vy).toBeGreaterThan(toFixed(12));
    expect(state.fighters[0].airJumpsRemaining).toBe(1);
    expect(state.fighters[0].airDashesRemaining).toBe(1);
  });

  it('allows fighters to stand all the way at opposite stage boundaries with zero horizontal separation limit', () => {
    const state = createInitialGameState(FIREFLY_DEF, DANHENG_DEF, {
      stageId: 'penacony',
      stage: PENACONY_STAGE,
      skipIntro: true,
    });
    // Walk P1 continuously LEFT and P2 continuously RIGHT all the way to opposite ends of the 1280px stage!
    for (let f = 0; f < 160; f++) {
      stepSimulation(state, [InputBits.LEFT, InputBits.RIGHT], FIGHTER_ROSTER, STAGE_MAP);
    }

    expect(fromFixed(state.fighters[0].x)).toBeLessThanOrEqual(45);
    expect(fromFixed(state.fighters[1].x)).toBeGreaterThanOrEqual(1235);
    expect(fromFixed(state.fighters[1].x - state.fighters[0].x)).toBeGreaterThan(1180);
  });
});
