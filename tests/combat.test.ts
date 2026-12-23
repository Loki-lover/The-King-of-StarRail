import { describe, expect, it } from 'vitest';
import { stepSimulation } from '../src/engine/core/simulation';
import { createInitialGameState } from '../src/engine/core/stateFactory';
import { toFixed } from '../src/engine/math/fixed';
import { InputBits } from '../src/engine/types/input';
import { AGLAEA_DEF } from '../src/game/data/aglaea';
import { DANHENG_DEF } from '../src/game/data/danheng';
import { FIREFLY_DEF } from '../src/game/data/firefly';
import { FIGHTER_ROSTER } from '../src/game/data/roster';

describe('Honkai: Star Rail Fighting Mechanics', () => {
  it('chains light_1 -> light_2, deals damage, and generates SP on connect', () => {
    const state = createInitialGameState(FIREFLY_DEF, DANHENG_DEF, { skipIntro: true });
    // Position fighters in melee range.
    state.fighters[0].x = toFixed(440);
    state.fighters[1].x = toFixed(486);
    state.fighters[0].sp = 2;

    // Trigger light_1
    stepSimulation(state, [InputBits.LIGHT, InputBits.NONE], FIGHTER_ROSTER);
    expect(state.fighters[0].currentMove).toBe('light_1');

    // Advance through startup/active frames until light_1 hits.
    let connected = false;
    for (let i = 0; i < 12; i++) {
      stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER);
      if (state.fighters[0].moveHasConnected) {
        connected = true;
        break;
      }
    }
    expect(connected).toBe(true);
    expect(state.fighters[0].sp).toBe(3); // +1 SP gained!
    expect(state.fighters[1].hp).toBeLessThan(state.fighters[1].maxHp);

    // Clear hitstop, then press LIGHT again to cancel into light_2!
    while (state.hitstopFrames > 0) {
      stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER);
    }
    stepSimulation(state, [InputBits.LIGHT, InputBits.NONE], FIGHTER_ROSTER);
    expect(state.fighters[0].currentMove).toBe('light_2');

    // Wait for light_2 to hit, clear hitstop, then press LIGHT a third time for Firefly's 3-hit Cross Slash!
    for (let i = 0; i < 16; i++) {
      stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER);
      if (state.fighters[0].moveHasConnected) break;
    }
    expect(state.fighters[0].moveHasConnected).toBe(true);
    while (state.hitstopFrames > 0) {
      stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER);
    }
    stepSimulation(state, [InputBits.LIGHT, InputBits.NONE], FIGHTER_ROSTER);
    expect(state.fighters[0].currentMove).toBe('light_3');
  });

  it('switches Firefly Skill to Enhanced Blazing Whirlwind and launches sword_wave projectile during Ultimate', () => {
    const state = createInitialGameState(FIREFLY_DEF, DANHENG_DEF, { skipIntro: true });
    state.fighters[0].x = toFixed(280);
    state.fighters[1].x = toFixed(480);
    state.fighters[0].enhancedFrames = 600;
    state.fighters[0].sp = 3;

    stepSimulation(state, [InputBits.SKILL, InputBits.NONE], FIGHTER_ROSTER);
    expect(state.fighters[0].currentMove).toBe('enhanced_skill');

    let sawSwordWave = false;
    for (let i = 0; i < 35; i++) {
      stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER);
      if (state.projectiles.some((p) => p.visualKind === 'sword_wave')) {
        sawSwordWave = true;
        break;
      }
    }
    expect(sawSwordWave).toBe(true);
  });

  it('spends 1 SP on Dan Heng Skill and fires a hitting Wind Blade projectile', () => {
    const state = createInitialGameState(FIREFLY_DEF, DANHENG_DEF, { skipIntro: true });
    state.fighters[0].x = toFixed(340);
    state.fighters[1].x = toFixed(520);
    const initialHp = state.fighters[0].hp;

    stepSimulation(state, [InputBits.NONE, InputBits.SKILL], FIGHTER_ROSTER);
    expect(state.fighters[1].sp).toBe(2);

    let sawProjectile = false;
    for (let i = 0; i < 60; i++) {
      stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER);
      if (state.projectiles.length > 0) sawProjectile = true;
    }

    expect(sawProjectile).toBe(true);
    expect(state.fighters[0].hp).toBeLessThan(initialHp);
  });

  it('chains Dan Heng 3-hit spear combo light_1 -> light_2 -> light_3 (Spin Pierce)', () => {
    const state = createInitialGameState(DANHENG_DEF, FIREFLY_DEF, { skipIntro: true });
    state.fighters[0].x = toFixed(430);
    state.fighters[1].x = toFixed(484);

    stepSimulation(state, [InputBits.LIGHT, InputBits.NONE], FIGHTER_ROSTER);
    expect(state.fighters[0].currentMove).toBe('light_1');

    for (let i = 0; i < 14; i++) {
      stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER);
      if (state.fighters[0].moveHasConnected) break;
    }
    expect(state.fighters[0].moveHasConnected).toBe(true);
    while (state.hitstopFrames > 0) {
      stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER);
    }

    stepSimulation(state, [InputBits.LIGHT, InputBits.NONE], FIGHTER_ROSTER);
    expect(state.fighters[0].currentMove).toBe('light_2');

    for (let i = 0; i < 16; i++) {
      stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER);
      if (state.fighters[0].moveHasConnected) break;
    }
    expect(state.fighters[0].moveHasConnected).toBe(true);
    while (state.hitstopFrames > 0) {
      stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER);
    }

    stepSimulation(state, [InputBits.LIGHT, InputBits.NONE], FIGHTER_ROSTER);
    expect(state.fighters[0].currentMove).toBe('light_3');
  });

  it('supports Guarding and triggers Weakness Break when Toughness hits 0', () => {
    const state = createInitialGameState(FIREFLY_DEF, DANHENG_DEF, { skipIntro: true });
    state.fighters[0].x = toFixed(320);
    state.fighters[1].x = toFixed(368);
    state.fighters[1].toughness = 18; // Close to breaking!

    // Hold GUARD for 7 frames first so the 6-frame Perfect Guard window expires (testing standard Guard!)
    for (let i = 0; i < 7; i++) {
      stepSimulation(state, [InputBits.NONE, InputBits.GUARD], FIGHTER_ROSTER);
    }

    // P2 holds GUARD while P1 uses Skill (high guard toughness damage = 24 > 18!)
    stepSimulation(state, [InputBits.SKILL, InputBits.GUARD], FIGHTER_ROSTER);

    let broke = false;
    for (let i = 0; i < 30; i++) {
      const evs = stepSimulation(state, [InputBits.NONE, InputBits.GUARD], FIGHTER_ROSTER);
      if (evs.some((e) => e.type === 'weakness_break')) {
        broke = true;
        break;
      }
    }

    expect(broke).toBe(true);
    expect(state.fighters[1].action).toBe('weakness_broken');
    expect(state.fighters[1].toughness).toBe(0);
  });

  it('activates Firefly Complete Combustion Ultimate (Super Flash + 600f Install)', () => {
    const state = createInitialGameState(FIREFLY_DEF, DANHENG_DEF, { skipIntro: true });
    state.fighters[0].energy = 100;
    state.fighters[0].x = toFixed(430);
    state.fighters[1].x = toFixed(500);

    const evs = stepSimulation(state, [InputBits.ULTIMATE, InputBits.NONE], FIGHTER_ROSTER);
    expect(evs.some((e) => e.type === 'super_flash')).toBe(true);
    expect(state.superFlashFrames).toBeGreaterThan(0);
    expect(state.fighters[0].energy).toBe(0);
    expect(state.fighters[0].enhancedFrames).toBe(600);
  });

  it('transitions cleanly through KO -> round_over -> next round', () => {
    const state = createInitialGameState(FIREFLY_DEF, DANHENG_DEF, { skipIntro: true });
    state.fighters[0].x = toFixed(440);
    state.fighters[1].x = toFixed(484);
    state.fighters[1].hp = 20;

    stepSimulation(state, [InputBits.LIGHT, InputBits.NONE], FIGHTER_ROSTER);

    let koTriggered = false;
    for (let i = 0; i < 20; i++) {
      const evs = stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER);
      if (evs.some((e) => e.type === 'ko')) {
        koTriggered = true;
        break;
      }
    }

    expect(koTriggered).toBe(true);
    expect(state.phase).toBe('round_over');
    expect(state.fighters[0].roundsWon).toBe(1);
  });

  it('supports Aglaea Puppet Master mechanics: Skill Summon, Hold-Heavy Channel + Scissor, Tap-Heavy Swap, and Supreme Stance Co-op', () => {
    const state = createInitialGameState(AGLAEA_DEF, DANHENG_DEF, { skipIntro: true });
    state.fighters[0].x = toFixed(300);
    state.fighters[1].x = toFixed(430);
    state.fighters[0].sp = 3;

    // 1. Skill summons Garmentmaker on empty field!
    stepSimulation(state, [InputBits.SKILL, InputBits.NONE], FIGHTER_ROSTER);
    for (let i = 0; i < 32; i++) {
      stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER);
    }
    expect(state.fighters[0].puppet?.active).toBe(true);
    expect(state.fighters[0].action).toBe('idle');

    // 2. Hold HEAVY >= 10 ticks -> stationary Puppet Channeling (`puppet_hold`), steer puppet right & trigger Scissor!
    const startAglaeaX = state.fighters[0].x;
    const startPuppetX = state.fighters[0].puppet!.x;
    for (let i = 0; i < 12; i++) {
      stepSimulation(state, [InputBits.HEAVY, InputBits.NONE], FIGHTER_ROSTER);
    }
    expect(state.fighters[0].action).toBe('puppet_hold');
    for (let i = 0; i < 8; i++) {
      stepSimulation(state, [InputBits.HEAVY | InputBits.RIGHT, InputBits.NONE], FIGHTER_ROSTER);
    }
    expect(state.fighters[0].x).toBe(startAglaeaX); // Aglaea stays planted!
    expect(state.fighters[0].puppet!.x).toBeGreaterThan(startPuppetX); // Garmentmaker glided right!

    // Press LIGHT while holding HEAVY -> Garmentmaker executes Scissor Attack!
    stepSimulation(state, [InputBits.HEAVY | InputBits.LIGHT, InputBits.NONE], FIGHTER_ROSTER);
    expect(state.fighters[0].puppet!.action).toBe('scissor');

    // Release HEAVY -> control immediately returns to Aglaea!
    for (let i = 0; i < 28; i++) {
      stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER);
    }
    expect(state.fighters[0].action).toBe('idle');

    // 3. Tap HEAVY (< 10 ticks) -> Weave Swap exchanges positions, grants invincibility, & fires golden thread beam!
    state.fighters[0].x = toFixed(260);
    state.fighters[1].x = toFixed(340);
    state.fighters[0].puppet!.x = toFixed(420);
    const hpBeforeSwap = state.fighters[1].hp;
    stepSimulation(state, [InputBits.HEAVY, InputBits.NONE], FIGHTER_ROSTER);
    stepSimulation(state, [InputBits.HEAVY, InputBits.NONE], FIGHTER_ROSTER);
    stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER);
    expect(state.fighters[0].currentMove).toBe('heavy');
    expect(state.fighters[0].invincibleFrames).toBeGreaterThan(0);
    expect(state.fighters[0].x).toBeGreaterThan(toFixed(410)); // Swapped behind opponent!
    expect(state.fighters[0].puppet!.swapBeamFrames).toBeGreaterThan(0);
    expect(state.fighters[1].hp).toBeLessThan(hpBeforeSwap); // Lightning thread pierced opponent!

    // 4. Ultimate activates Supreme Stance (600f) + Garmentmaker Ult X-Slash!
    for (let i = 0; i < 30; i++) {
      stepSimulation(state, [InputBits.NONE, InputBits.NONE], FIGHTER_ROSTER);
    }
    state.fighters[0].energy = 100;
    stepSimulation(state, [InputBits.ULTIMATE, InputBits.NONE], FIGHTER_ROSTER);
    expect(state.fighters[0].enhancedFrames).toBe(600);
    expect(state.fighters[0].puppet!.action).toBe('ult');
  });
});
