import { toFixed } from '../math/fixed';

export const SIM_FPS = 60;
export const FIXED_DT_MS = 1000 / SIM_FPS;

/** Logical internal canvas resolution (16:9 hi-bit pixel art). */
export const VIEWPORT_WIDTH = 640;
export const VIEWPORT_HEIGHT = 360;
/** Screen-space pixel Y coordinate of the stage floor. */
export const STAGE_FLOOR_SCREEN_Y = 304;

/** World-space stage geometry in Fixed units (1000 = 1 px). */
export const STAGE_WIDTH = toFixed(960);
export const STAGE_MIN_X = toFixed(52);
export const STAGE_MAX_X = toFixed(908);
export const P1_SPAWN_X = toFixed(360);
export const P2_SPAWN_X = toFixed(600);
/** Maximum distance allowed between two fighters so both stay on camera. */
export const MAX_FIGHTER_SEPARATION = toFixed(520);

/** Physics & timing constants (in fixed units per frame or frame counts). */
export const GROUND_FRICTION = toFixed(0.68);
export const AIR_FRICTION = toFixed(0.04);
export const JUMP_SQUAT_FRAMES = 3;
export const KNOCKDOWN_FRAMES = 32;
export const WAKEUP_FRAMES = 14;
export const WAKEUP_INVINCIBLE_FRAMES = 18;

/** Match flow timing. */
export const ROUND_INTRO_FRAMES = 75;
export const ROUND_OVER_FRAMES = 125;
export const ROUND_DURATION_FRAMES = 99 * SIM_FPS;
export const ROUNDS_TO_WIN = 2;

/** Input feel constants. */
export const INPUT_HISTORY_LENGTH = 16;
export const INPUT_BUFFER_WINDOW = 7;
export const DASH_DOUBLE_TAP_WINDOW = 12;

/** Honkai: Star Rail combat resource rules. */
export const STARTING_SP = 3;
export const MAX_SP = 5;
export const MAX_ENERGY = 100;

export const WEAKNESS_BREAK_STUN_FRAMES = 60;
export const WEAKNESS_BREAK_HITSTOP = 14;
export const WEAKNESS_BREAK_BONUS_DAMAGE = 90;
export const TOUGHNESS_REGEN_DELAY = 150;
export const TOUGHNESS_REGEN_INTERVAL = 12;

export const COMBO_SCALING_STEP_PCT = 10;
export const COMBO_SCALING_MIN_PCT = 40;

/** Training mode auto-recovery delay after leaving combat state. */
export const TRAINING_RECOVERY_IDLE_FRAMES = 90;
