import type { FighterDef, MoveId } from '../types/fighter';
import { type FrameInput, hasInput, InputBits } from '../types/input';
import type { FighterState } from '../types/state';
import { DASH_DOUBLE_TAP_WINDOW, INPUT_BUFFER_WINDOW, INPUT_HISTORY_LENGTH } from './constants';

export function pushInputHistory(fighter: FighterState, input: FrameInput): void {
  fighter.inputHistory.push(input);
  if (fighter.inputHistory.length > INPUT_HISTORY_LENGTH) {
    fighter.inputHistory.shift();
  }
}

export function getLatestInput(fighter: FighterState): FrameInput {
  return fighter.inputHistory[fighter.inputHistory.length - 1] ?? 0;
}

export function getPrevInput(fighter: FighterState): FrameInput {
  return fighter.inputHistory[fighter.inputHistory.length - 2] ?? 0;
}

export function isJustPressed(fighter: FighterState, bit: number): boolean {
  return hasInput(getLatestInput(fighter), bit) && !hasInput(getPrevInput(fighter), bit);
}

export function isHoldingForward(input: FrameInput, facing: 1 | -1): boolean {
  return facing === 1 ? hasInput(input, InputBits.RIGHT) : hasInput(input, InputBits.LEFT);
}

export function isHoldingBack(input: FrameInput, facing: 1 | -1): boolean {
  return facing === 1 ? hasInput(input, InputBits.LEFT) : hasInput(input, InputBits.RIGHT);
}

/**
 * Detects classic fighting-game double-tap forward/back dash within DASH_DOUBLE_TAP_WINDOW frames.
 */
export function detectDoubleTapDash(fighter: FighterState, forward: boolean): boolean {
  const dirBit =
    (forward && fighter.facing === 1) || (!forward && fighter.facing === -1)
      ? InputBits.RIGHT
      : InputBits.LEFT;

  const hist = fighter.inputHistory;
  const len = hist.length;
  if (len < 3) return false;

  // Must have just pressed the direction on the current frame.
  const curr = hist[len - 1] ?? 0;
  const prev = hist[len - 2] ?? 0;
  if (!hasInput(curr, dirBit) || hasInput(prev, dirBit)) {
    return false;
  }

  // Search backwards for an earlier press followed by release within window.
  const minIdx = Math.max(0, len - 1 - DASH_DOUBLE_TAP_WINDOW);
  let sawRelease = false;
  for (let i = len - 2; i >= minIdx; i--) {
    const sample = hist[i] ?? 0;
    if (!hasInput(sample, dirBit)) {
      sawRelease = true;
    } else if (sawRelease) {
      return true;
    }
  }
  return false;
}

/**
 * Updates buffered attack intent so pressing an attack a few frames early still executes cleanly.
 */
export function updateAttackBuffer(fighter: FighterState, def: FighterDef): void {
  const airborne = fighter.y > 0 || fighter.action === 'airborne';
  let requested: MoveId | null = null;

  if (isJustPressed(fighter, InputBits.ULTIMATE)) {
    requested = 'ultimate';
  } else if (isJustPressed(fighter, InputBits.SKILL)) {
    requested = 'skill';
  } else if (isJustPressed(fighter, InputBits.HEAVY)) {
    requested = airborne ? 'air_attack' : 'heavy';
  } else if (isJustPressed(fighter, InputBits.LIGHT)) {
    if (airborne) {
      requested = 'air_attack';
    } else if (fighter.action === 'attack' && fighter.currentMove === 'light_1') {
      requested = 'light_2';
    } else {
      requested = 'light_1';
    }
  }

  if (requested && def.moves[requested]) {
    fighter.bufferedMove = requested;
    fighter.bufferedMoveTimer = INPUT_BUFFER_WINDOW;
  } else if (fighter.bufferedMoveTimer > 0) {
    fighter.bufferedMoveTimer -= 1;
    if (fighter.bufferedMoveTimer === 0) {
      fighter.bufferedMove = null;
    }
  }
}

export function consumeBufferedMove(fighter: FighterState): MoveId | null {
  const move = fighter.bufferedMove;
  fighter.bufferedMove = null;
  fighter.bufferedMoveTimer = 0;
  return move;
}
