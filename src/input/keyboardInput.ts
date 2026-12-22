import { type FrameInput, InputBits, sanitizeInput } from '@engine/types/input';
import type { PlayerIndex } from '@engine/types/state';

interface PlayerKeyMap {
  up: string[];
  down: string[];
  left: string[];
  right: string[];
  light: string[];
  heavy: string[];
  skill: string[];
  ultimate: string[];
  guard: string[];
}

const P1_KEYS: PlayerKeyMap = {
  up: ['KeyW'],
  down: ['KeyS'],
  left: ['KeyA'],
  right: ['KeyD'],
  light: ['KeyJ'],
  heavy: ['KeyK'],
  skill: ['KeyL'],
  ultimate: ['KeyU'],
  guard: ['KeyI', 'ShiftLeft'],
};

const P2_KEYS: PlayerKeyMap = {
  up: ['ArrowUp'],
  down: ['ArrowDown'],
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  light: ['Numpad1', 'Comma'],
  heavy: ['Numpad2', 'Period'],
  skill: ['Numpad3', 'Slash'],
  ultimate: ['Numpad4', 'Semicolon'],
  guard: ['Numpad5', 'Quote', 'ShiftRight'],
};

const PREVENT_SCROLL_CODES = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]);

/**
 * Samples local 2-player Keyboard (by physical KeyboardEvent.code so IME never breaks controls)
 * and standard HTML5 Gamepad API controllers into compact 16-bit FrameInput masks.
 */
export class LocalInputManager {
  private readonly heldCodes = new Set<string>();
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;
  private readonly onBlurBound: () => void;

  constructor() {
    this.onKeyDownBound = (e: KeyboardEvent) => {
      if (PREVENT_SCROLL_CODES.has(e.code)) {
        e.preventDefault();
      }
      this.heldCodes.add(e.code);
    };

    this.onKeyUpBound = (e: KeyboardEvent) => {
      this.heldCodes.delete(e.code);
    };

    this.onBlurBound = () => {
      this.heldCodes.clear();
    };

    window.addEventListener('keydown', this.onKeyDownBound, { passive: false });
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
  }

  samplePlayer(player: PlayerIndex): FrameInput {
    const map = player === 0 ? P1_KEYS : P2_KEYS;
    let mask = this.sampleKeyboard(map);
    mask |= this.sampleGamepad(player);
    return sanitizeInput(mask);
  }

  private sampleKeyboard(map: PlayerKeyMap): FrameInput {
    let mask = 0;
    if (this.anyHeld(map.up)) mask |= InputBits.UP;
    if (this.anyHeld(map.down)) mask |= InputBits.DOWN;
    if (this.anyHeld(map.left)) mask |= InputBits.LEFT;
    if (this.anyHeld(map.right)) mask |= InputBits.RIGHT;
    if (this.anyHeld(map.light)) mask |= InputBits.LIGHT;
    if (this.anyHeld(map.heavy)) mask |= InputBits.HEAVY;
    if (this.anyHeld(map.skill)) mask |= InputBits.SKILL;
    if (this.anyHeld(map.ultimate)) mask |= InputBits.ULTIMATE;
    if (this.anyHeld(map.guard)) mask |= InputBits.GUARD;
    return mask;
  }

  private sampleGamepad(player: PlayerIndex): FrameInput {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return 0;
    const pads = navigator.getGamepads();
    const pad = pads[player];
    if (!pad || !pad.connected) return 0;

    let mask = 0;
    const axisX = pad.axes[0] ?? 0;
    const axisY = pad.axes[1] ?? 0;

    if (axisY < -0.45 || pad.buttons[12]?.pressed) mask |= InputBits.UP;
    if (axisY > 0.45 || pad.buttons[13]?.pressed) mask |= InputBits.DOWN;
    if (axisX < -0.45 || pad.buttons[14]?.pressed) mask |= InputBits.LEFT;
    if (axisX > 0.45 || pad.buttons[15]?.pressed) mask |= InputBits.RIGHT;

    // Standard gamepad face buttons: X=Light, Y/B=Heavy, A/RB=Skill, LB/RT=Ultimate, LT=Guard
    if (pad.buttons[2]?.pressed) mask |= InputBits.LIGHT;
    if (pad.buttons[3]?.pressed) mask |= InputBits.HEAVY;
    if (pad.buttons[1]?.pressed) mask |= InputBits.SKILL;
    if (pad.buttons[5]?.pressed || pad.buttons[7]?.pressed) mask |= InputBits.ULTIMATE;
    if (pad.buttons[0]?.pressed || pad.buttons[4]?.pressed || pad.buttons[6]?.pressed) {
      mask |= InputBits.GUARD;
    }

    return mask;
  }

  private anyHeld(codes: readonly string[]): boolean {
    for (const c of codes) {
      if (this.heldCodes.has(c)) return true;
    }
    return false;
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
  }
}
