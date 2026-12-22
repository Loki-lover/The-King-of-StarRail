import { fpAbs, toFixed } from '../math/fixed';
import { type FrameInput, InputBits } from '../types/input';
import type { GameState, PlayerIndex } from '../types/state';

/**
 * Pure deterministic fighting AI controller (uses only GameState + frame hash, zero Math.random).
 * Keeps 1P vs CPU mode deterministic and replayable!
 */
export function computeCpuInput(state: GameState, player: PlayerIndex): FrameInput {
  if (state.phase !== 'fighting') return InputBits.NONE;

  const me = state.fighters[player];
  const opp = player === 0 ? state.fighters[1] : state.fighters[0];
  const dx = opp.x - me.x;
  const dist = fpAbs(dx);
  const towardBit = dx >= 0 ? InputBits.RIGHT : InputBits.LEFT;
  const awayBit = dx >= 0 ? InputBits.LEFT : InputBits.RIGHT;

  // Deterministic pseudo-random roll derived from frame + positions.
  const roll =
    (((state.frame * 2654435761) ^ (me.x >> 4) ^ (opp.x >> 3) ^ (player * 97)) >>> 0) %
    100;

  // 1. Defensive reaction when opponent is attacking nearby.
  if (opp.action === 'attack' && dist < toFixed(115) && me.y === 0) {
    if (roll < 58) {
      return awayBit | InputBits.GUARD;
    }
    if (roll < 72 && me.energy >= 100) {
      return InputBits.ULTIMATE;
    }
  }

  // 2. React to incoming projectile by guarding or jumping!
  for (const proj of state.projectiles) {
    if (proj.owner !== player) {
      const pDist = fpAbs(proj.x - me.x);
      if (pDist < toFixed(110)) {
        return roll < 55 ? awayBit | InputBits.GUARD : InputBits.UP | towardBit;
      }
    }
  }

  // 3. Chain combo follow-up if we just connected light_1!
  if (me.action === 'attack' && me.moveHasConnected) {
    if (me.currentMove === 'light_1' && state.frame % 3 === 0) {
      return InputBits.LIGHT;
    }
    if (me.currentMove === 'light_2' && state.frame % 4 === 0) {
      if (me.energy >= 100) return InputBits.ULTIMATE;
      if (me.sp >= 1) return InputBits.SKILL;
      return InputBits.HEAVY;
    }
  }

  // 4. Airborne dive attack!
  if (me.y > toFixed(18) && dist < toFixed(95) && state.frame % 6 === 0) {
    return InputBits.HEAVY;
  }

  // 5. Close range offense (< 86px).
  if (dist < toFixed(86)) {
    if (me.energy >= 100 && roll < 22 && state.frame % 10 === 0) {
      return InputBits.ULTIMATE;
    }
    if (opp.action === 'weakness_broken' && state.frame % 8 === 0) {
      return me.sp >= 1 ? InputBits.SKILL : InputBits.HEAVY;
    }
    if (state.frame % 14 === 0) {
      if (roll < 42) return InputBits.LIGHT;
      if (roll < 68) return InputBits.HEAVY;
      if (roll < 88 && me.sp >= 1) return InputBits.SKILL;
      return awayBit | InputBits.GUARD;
    }
    return towardBit;
  }

  // 6. Mid range (86..170px): poke, dash in, or fire Skill!
  if (dist < toFixed(170)) {
    if (state.frame % 18 === 0) {
      if (me.sp >= 1 && roll < 38) return InputBits.SKILL;
      if (roll < 62) return towardBit | InputBits.GUARD; // Forward dash!
      if (roll < 78) return InputBits.UP | towardBit;    // Jump-in!
    }
    return towardBit;
  }

  // 7. Far range: close distance (walk or dash).
  if (state.frame % 24 === 0 && roll < 50) {
    return towardBit | InputBits.GUARD;
  }
  return towardBit;
}
