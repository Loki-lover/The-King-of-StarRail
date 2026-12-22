import {
  aabbIntersects,
  aabbOverlapCenter,
  fpAbs,
  fpClamp,
  fpMul,
  fpSign,
  toFixed,
} from '../math/fixed';
import { nextUint32 } from '../math/prng';
import type { ElementType, FighterDef, MoveDef, MoveId } from '../types/fighter';
import { type FrameInput, hasInput, InputBits, sanitizeInput } from '../types/input';
import type { PlatformDef, StageDef } from '../types/stage';
import type { FighterState, GameState, PlayerIndex, ProjectileState, SimEvent } from '../types/state';
import {
  getActiveHitboxes,
  getFighterHurtbox,
  getProjectileHitbox,
  resolvePushboxes,
} from './collision';
import {
  AIR_DASH_DURATION,
  AIR_FRICTION,
  COMBO_SCALING_MIN_PCT,
  COMBO_SCALING_STEP_PCT,
  COYOTE_TIME_FRAMES,
  DROP_THROUGH_FRAMES,
  GROUND_FRICTION,
  JUMP_SQUAT_FRAMES,
  KNOCKDOWN_FRAMES,
  KO_SLOWMO_FRAMES,
  MAX_AIR_DASHES,
  MAX_AIR_JUMPS,
  MAX_ENERGY,
  MAX_SP,
  PERFECT_GUARD_ENERGY_GAIN,
  PERFECT_GUARD_SP_GAIN,
  ROUND_OVER_FRAMES,
  ROUNDS_TO_WIN,
  STAGE_MAX_X,
  STAGE_MIN_X,
  STARTING_SP,
  TOUGHNESS_REGEN_DELAY,
  TOUGHNESS_REGEN_INTERVAL,
  TRAINING_RECOVERY_IDLE_FRAMES,
  TURN_DURATION_FRAMES,
  VARIABLE_JUMP_CUT_MIN_VY,
  VARIABLE_JUMP_CUT_MULT,
  WAKEUP_FRAMES,
  WAKEUP_INVINCIBLE_FRAMES,
  WEAKNESS_BREAK_BONUS_DAMAGE,
  WEAKNESS_BREAK_HITSTOP,
  WEAKNESS_BREAK_STUN_FRAMES,
} from './constants';
import {
  consumeBufferedMove,
  detectDoubleTapDown,
  detectDoubleTapHorizontal,
  getLatestInput,
  isJustPressed,
  pushInputHistory,
  updateInputBuffers,
} from './inputBuffer';
import { resetRoundState } from './stateFactory';

interface PendingHit {
  attackerIdx: PlayerIndex;
  defenderIdx: PlayerIndex;
  x: number;
  y: number;
  damage: number;
  chipDamage: number;
  toughnessDamage: number;
  guardToughnessDamage: number;
  hitstun: number;
  blockstun: number;
  hitstop: number;
  knockbackX: number;
  knockbackY: number;
  causesKnockdown: boolean;
  spGainOnConnect: number;
  energyGainOnHit: number;
  energyGainOnBlock: number;
  attackerRemainingFrames: number;
  heavy: boolean;
  element: ElementType;
  sourceProjectileId?: number;
}

const PLATFORM_FOOT_MARGIN = toFixed(10);
const AIR_DRIFT_ACCEL = toFixed(0.36);
const EMPTY_PLATFORMS: readonly PlatformDef[] = [];

function getDef(roster: Record<string, FighterDef>, id: string): FighterDef {
  const def = roster[id];
  if (!def) {
    throw new Error(`Fighter definition not found for id: ${id}`);
  }
  return def;
}

function getStagePlatforms(
  stageId: string,
  stages?: Record<string, StageDef>,
): readonly PlatformDef[] {
  return stages?.[stageId]?.platforms ?? EMPTY_PLATFORMS;
}

function canExecuteMove(fighter: FighterState, move: MoveDef): boolean {
  const airborne = !fighter.grounded;
  if (move.airOnly && !airborne) return false;
  if (move.groundOnly && airborne) return false;
  if (fighter.sp < move.spCost) return false;
  if (fighter.energy < move.energyCost) return false;
  return true;
}

function startMove(
  state: GameState,
  fighter: FighterState,
  def: FighterDef,
  moveId: MoveId,
  events: SimEvent[],
): boolean {
  const move = def.moves[moveId];
  if (!move || !canExecuteMove(fighter, move)) {
    return false;
  }

  fighter.sp = Math.max(0, fighter.sp - move.spCost);
  fighter.energy = Math.max(0, fighter.energy - move.energyCost);
  fighter.action = 'attack';
  fighter.actionFrame = 0;
  fighter.currentMove = moveId;
  fighter.moveHasConnected = false;

  if (fighter.grounded) {
    // Keep slight dash carry momentum on neutral attacks for fluid offensive feel!
    fighter.vx = fpMul(fighter.vx, toFixed(0.35));
  }

  if (move.enhancedInstallFrames && move.enhancedInstallFrames > 0) {
    fighter.enhancedFrames = move.enhancedInstallFrames;
  }

  if (move.superFlashFrames && move.superFlashFrames > 0) {
    state.superFlashFrames = move.superFlashFrames;
    state.superFlashOwner = fighter.playerIndex;
    state.superFlashMoveName = def.ultimateTitle;
    events.push({
      type: 'super_flash',
      player: fighter.playerIndex,
      fighterId: fighter.fighterId,
      moveName: def.ultimateTitle,
      isInstall: (move.enhancedInstallFrames ?? 0) > 0,
    });
  }

  events.push({
    type: 'attack_start',
    player: fighter.playerIndex,
    moveId,
    sfx: move.sfx,
    x: fighter.x,
    y: fighter.y,
    facing: fighter.facing,
    enhanced: fighter.enhancedFrames > 0,
  });
  return true;
}

function canGuardIncoming(defender: FighterState, attackerX: number): boolean {
  if (!defender.grounded) return false;
  if (
    defender.action !== 'idle' &&
    defender.action !== 'walk_b' &&
    defender.action !== 'turn' &&
    defender.action !== 'crouch' &&
    defender.action !== 'guard' &&
    defender.action !== 'blockstun'
  ) {
    return false;
  }
  const input = getLatestInput(defender);
  if (hasInput(input, InputBits.GUARD)) return true;

  // Classic fighting game auto-guard: holding away from the attacker's position.
  const attackerIsRight = attackerX >= defender.x;
  return attackerIsRight
    ? hasInput(input, InputBits.LEFT)
    : hasInput(input, InputBits.RIGHT);
}

function dropThroughPlatform(fighter: FighterState): void {
  fighter.dropThroughFrames = DROP_THROUGH_FRAMES;
  fighter.grounded = false;
  fighter.standingPlatformId = null;
  fighter.coyoteFrames = 0;
  fighter.y = Math.max(0, fighter.y - toFixed(2));
  fighter.vy = toFixed(-2.4);
  fighter.action = 'airborne';
  fighter.actionFrame = 0;
}

function triggerAirDash(
  fighter: FighterState,
  def: FighterDef,
  dir: 1 | -1,
  events: SimEvent[],
): void {
  fighter.airDashesRemaining -= 1;
  fighter.facing = dir;
  fighter.action = 'dash_f';
  fighter.actionFrame = 0;
  fighter.vy = 0;
  fighter.vx = dir * def.dashSpeedF;
  events.push({
    type: 'dash',
    player: fighter.playerIndex,
    x: fighter.x,
    y: fighter.y,
    forward: true,
    air: true,
  });
}

function startTurn(
  fighter: FighterState,
  newFacing: 1 | -1,
  events: SimEvent[],
): void {
  fighter.facing = newFacing;
  fighter.action = 'turn';
  fighter.actionFrame = 0;
  fighter.vx = fpMul(fighter.vx, toFixed(0.32));
  events.push({
    type: 'turn',
    player: fighter.playerIndex,
    x: fighter.x,
    y: fighter.y,
    newFacing,
  });
}

function stepFighterTimers(fighter: FighterState, trainingMode: boolean): void {
  if (fighter.invincibleFrames > 0) fighter.invincibleFrames -= 1;
  if (fighter.enhancedFrames > 0) fighter.enhancedFrames -= 1;
  if (fighter.dropThroughFrames > 0) fighter.dropThroughFrames -= 1;
  if (fighter.coyoteFrames > 0) fighter.coyoteFrames -= 1;

  if (fighter.toughnessRegenCooldown > 0) {
    fighter.toughnessRegenCooldown -= 1;
  } else if (
    fighter.action !== 'weakness_broken' &&
    fighter.action !== 'hitstun' &&
    fighter.action !== 'blockstun' &&
    fighter.toughness < fighter.maxToughness &&
    fighter.actionFrame % TOUGHNESS_REGEN_INTERVAL === 0
  ) {
    fighter.toughness = Math.min(fighter.maxToughness, fighter.toughness + 1);
  }

  if (
    trainingMode &&
    fighter.action === 'idle' &&
    fighter.actionFrame >= TRAINING_RECOVERY_IDLE_FRAMES
  ) {
    fighter.hp = Math.min(fighter.maxHp, fighter.hp + 18);
    fighter.toughness = Math.min(fighter.maxToughness, fighter.toughness + 5);
    if (fighter.sp < STARTING_SP) fighter.sp = STARTING_SP;
    fighter.energy = Math.min(MAX_ENERGY, fighter.energy + 3);
  }
}

function stepFighterBehavior(
  state: GameState,
  fighter: FighterState,
  opponent: FighterState,
  def: FighterDef,
  events: SimEvent[],
): void {
  const input = getLatestInput(fighter);
  fighter.actionFrame += 1;

  // Reset combo counter when fighter leaves stunned/knocked states.
  if (
    fighter.action !== 'hitstun' &&
    fighter.action !== 'weakness_broken' &&
    fighter.action !== 'knockdown'
  ) {
    fighter.comboCount = 0;
    fighter.comboDamage = 0;
  }

  // Auto-face opponent ONLY when actively guarding so players have full free directional control!
  if (fighter.grounded && fighter.action === 'guard') {
    if (opponent.x > fighter.x) fighter.facing = 1;
    else if (opponent.x < fighter.x) fighter.facing = -1;
  }

  switch (fighter.action) {
    case 'ko':
    case 'victory':
      return;

    case 'hitstun':
    case 'blockstun': {
      fighter.stunFrames -= 1;
      if (fighter.stunFrames <= 0) {
        fighter.action = fighter.grounded ? 'idle' : 'airborne';
        fighter.actionFrame = 0;
      }
      return;
    }

    case 'weakness_broken': {
      fighter.stunFrames -= 1;
      if (fighter.stunFrames <= 0 && fighter.grounded) {
        fighter.toughness = fighter.maxToughness;
        fighter.toughnessRegenCooldown = 0;
        fighter.action = 'idle';
        fighter.actionFrame = 0;
      }
      return;
    }

    case 'knockdown': {
      fighter.stunFrames -= 1;
      // Quick tech wakeup if player taps UP or GUARD after first 10 frames!
      const techPressed =
        fighter.actionFrame >= 10 &&
        (isJustPressed(fighter, InputBits.UP) || isJustPressed(fighter, InputBits.GUARD));
      if ((fighter.stunFrames <= 0 || techPressed) && fighter.grounded) {
        fighter.action = 'wakeup';
        fighter.actionFrame = 0;
        fighter.stunFrames = WAKEUP_FRAMES;
        fighter.invincibleFrames = WAKEUP_INVINCIBLE_FRAMES;
      }
      return;
    }

    case 'wakeup': {
      fighter.stunFrames -= 1;
      if (fighter.stunFrames <= 0) {
        fighter.action = 'idle';
        fighter.actionFrame = 0;
      }
      return;
    }

    case 'jump_squat': {
      if (fighter.actionFrame >= JUMP_SQUAT_FRAMES) {
        fighter.grounded = false;
        fighter.standingPlatformId = null;
        fighter.coyoteFrames = 0;
        fighter.jumpBufferFrames = 0;
        fighter.action = 'airborne';
        fighter.actionFrame = 0;
        fighter.vy = def.jumpVelocityY;

        // Preserve dash-jump horizontal momentum if jumping out of forward dash!
        const dashCarry = fpAbs(fighter.vx) > def.jumpVelocityX ? fpMul(fighter.vx, toFixed(0.75)) : 0;
        if (hasInput(input, InputBits.RIGHT)) {
          fighter.vx = dashCarry > def.jumpVelocityX ? dashCarry : def.jumpVelocityX;
        } else if (hasInput(input, InputBits.LEFT)) {
          fighter.vx = dashCarry < -def.jumpVelocityX ? dashCarry : -def.jumpVelocityX;
        } else {
          fighter.vx = fpMul(fighter.vx, toFixed(0.45));
        }

        events.push({
          type: 'jump',
          player: fighter.playerIndex,
          x: fighter.x,
          y: fighter.y,
          doubleJump: false,
        });
      }
      return;
    }

    case 'dash_f':
    case 'dash_b': {
      const forward = fighter.action === 'dash_f';
      const isAirDash = !fighter.grounded;
      const speed = forward ? def.dashSpeedF : def.dashSpeedB;
      fighter.vx = (forward ? 1 : -1) * fighter.facing * speed;
      if (isAirDash) {
        fighter.vy = 0; // Crisp horizontal anime air-dash glide!
      }

      // Ground dash-jump cancel for explosive platform traversal!
      if (!isAirDash && fighter.actionFrame >= 2 && fighter.jumpBufferFrames > 0) {
        fighter.action = 'jump_squat';
        fighter.actionFrame = 0;
        fighter.jumpBufferFrames = 0;
        return;
      }

      // Attack cancel from forward dash (or air-dash into air_attack!).
      if (fighter.actionFrame >= 3 && fighter.bufferedMove) {
        const rawNext = fighter.bufferedMove;
        const nextMove: MoveId =
          rawNext === 'light_2' || rawNext === 'light_3' ? 'light_1' : rawNext;
        if (startMove(state, fighter, def, nextMove, events)) {
          consumeBufferedMove(fighter);
          return;
        }
      }

      const maxDur = isAirDash ? AIR_DASH_DURATION : def.dashDuration;
      if (fighter.actionFrame >= maxDur) {
        fighter.action = isAirDash ? 'airborne' : 'idle';
        fighter.actionFrame = 0;
        if (isAirDash) {
          fighter.vx = fpMul(fighter.vx, toFixed(0.65));
        }
      }
      return;
    }

    case 'attack': {
      const move = fighter.currentMove ? def.moves[fighter.currentMove] : null;
      if (!move) {
        fighter.action = fighter.grounded ? 'idle' : 'airborne';
        fighter.actionFrame = 0;
        return;
      }

      if (
        move.invincibleRange &&
        fighter.actionFrame >= move.invincibleRange[0] &&
        fighter.actionFrame <= move.invincibleRange[1]
      ) {
        fighter.invincibleFrames = Math.max(fighter.invincibleFrames, 1);
      }

      if (move.impulses) {
        for (const imp of move.impulses) {
          if (imp.frame === fighter.actionFrame) {
            fighter.vx = imp.vx * fighter.facing;
            if (imp.vy !== 0) {
              fighter.vy = imp.vy;
              if (imp.vy > 0) {
                fighter.grounded = false;
                fighter.standingPlatformId = null;
              }
            }
          }
        }
      }

      if (move.projectile && fighter.actionFrame === move.projectile.spawnFrame) {
        const pDef = move.projectile;
        const enhancedBoost =
          fighter.enhancedFrames > 0 ? move.enhancedDamageBonusPct ?? 0 : 0;
        const projDamage = Math.trunc((pDef.damage * (100 + enhancedBoost)) / 100);
        const proj: ProjectileState = {
          id: state.nextProjectileId++,
          owner: fighter.playerIndex,
          x: fighter.x + pDef.offsetX * fighter.facing,
          y: fighter.y + pDef.offsetY,
          vx: pDef.vx * fighter.facing,
          vy: pDef.vy,
          width: pDef.width,
          height: pDef.height,
          facing: fighter.facing,
          lifetime: pDef.lifetime,
          damage: projDamage,
          chipDamage: pDef.chipDamage,
          toughnessDamage: pDef.toughnessDamage,
          guardToughnessDamage: pDef.guardToughnessDamage,
          hitstun: pDef.hitstun,
          blockstun: pDef.blockstun,
          hitstop: pDef.hitstop,
          knockbackX: pDef.knockbackX,
          knockbackY: pDef.knockbackY,
          hitsRemaining: pDef.hitsMax,
          hitCooldown: 0,
          element: def.element,
          visualKind: pDef.visualKind,
          color: fighter.enhancedFrames > 0 ? def.palette.enhancedGlow : pDef.color,
        };
        state.projectiles.push(proj);
      }

      // Jump-Cancel (JC) on launcher hit to pursue opponent into the air / onto upper platforms!
      if (
        fighter.moveHasConnected &&
        move.canJumpCancelOnHit &&
        fighter.grounded &&
        fighter.jumpBufferFrames > 0 &&
        move.cancelWindowStart !== undefined &&
        fighter.actionFrame >= move.cancelWindowStart
      ) {
        fighter.currentMove = null;
        fighter.moveHasConnected = false;
        fighter.grounded = false;
        fighter.standingPlatformId = null;
        fighter.jumpBufferFrames = 0;
        fighter.action = 'airborne';
        fighter.actionFrame = 0;
        fighter.vy = def.jumpVelocityY;
        fighter.vx = def.jumpVelocityX * fighter.facing;
        events.push({
          type: 'jump',
          player: fighter.playerIndex,
          x: fighter.x,
          y: fighter.y,
          doubleJump: false,
        });
        return;
      }

      // Target-combo / Special / Ultimate cancel on hit or block!
      if (
        fighter.moveHasConnected &&
        move.cancelInto &&
        move.cancelWindowStart !== undefined &&
        fighter.actionFrame >= move.cancelWindowStart &&
        fighter.bufferedMove &&
        move.cancelInto.includes(fighter.bufferedMove)
      ) {
        const cancelTarget = fighter.bufferedMove;
        if (startMove(state, fighter, def, cancelTarget, events)) {
          consumeBufferedMove(fighter);
          return;
        }
      }

      if (fighter.actionFrame >= move.totalFrames) {
        fighter.currentMove = null;
        fighter.moveHasConnected = false;
        fighter.action = fighter.grounded ? 'idle' : 'airborne';
        fighter.actionFrame = 0;
      }
      return;
    }

    case 'airborne': {
      // 1. Variable Jump Height cut when player releases UP early while rising!
      if (fighter.vy > VARIABLE_JUMP_CUT_MIN_VY && !hasInput(input, InputBits.UP)) {
        fighter.vy = fpMul(fighter.vy, VARIABLE_JUMP_CUT_MULT);
      }

      // 2. Smooth mid-air horizontal steering so landing on elevated platforms feels effortless.
      const maxAirVx = fpMul(def.jumpVelocityX, toFixed(1.18));
      if (hasInput(input, InputBits.RIGHT)) {
        fighter.vx = fpClamp(fighter.vx + AIR_DRIFT_ACCEL, -maxAirVx, maxAirVx);
      } else if (hasInput(input, InputBits.LEFT)) {
        fighter.vx = fpClamp(fighter.vx - AIR_DRIFT_ACCEL, -maxAirVx, maxAirVx);
      }

      // Fast-fall when tapping DOWN while descending!
      if (hasInput(input, InputBits.DOWN) && fighter.vy < 0 && fighter.vy > toFixed(-9.5)) {
        fighter.vy -= toFixed(0.45);
      }

      // 3. Coyote jump if just stepped off a platform edge!
      if (fighter.coyoteFrames > 0 && fighter.jumpBufferFrames > 0) {
        fighter.coyoteFrames = 0;
        fighter.jumpBufferFrames = 0;
        fighter.vy = def.jumpVelocityY;
        events.push({
          type: 'jump',
          player: fighter.playerIndex,
          x: fighter.x,
          y: fighter.y,
          doubleJump: false,
        });
        return;
      }

      // 4. Buffered aerial attack!
      if (fighter.bufferedMove) {
        const airMove = fighter.bufferedMove;
        if (startMove(state, fighter, def, airMove, events)) {
          consumeBufferedMove(fighter);
          return;
        }
      }

      // 5. Mid-air Dash (Direction + Guard OR double-tap Left/Right — turns freely in air!).
      const guardJust = isJustPressed(fighter, InputBits.GUARD);
      const doubleTapAir = detectDoubleTapHorizontal(fighter);
      if (fighter.airDashesRemaining > 0) {
        if ((guardJust && hasInput(input, InputBits.RIGHT)) || doubleTapAir === 1) {
          triggerAirDash(fighter, def, 1, events);
          return;
        }
        if ((guardJust && hasInput(input, InputBits.LEFT)) || doubleTapAir === -1) {
          triggerAirDash(fighter, def, -1, events);
          return;
        }
      }

      // 6. Mid-air Double Jump (also turns facing toward held horizontal direction!).
      if (isJustPressed(fighter, InputBits.UP) && fighter.airJumpsRemaining > 0) {
        fighter.airJumpsRemaining -= 1;
        fighter.jumpBufferFrames = 0;
        fighter.actionFrame = 0;
        fighter.vy = fpMul(def.jumpVelocityY, toFixed(0.92));
        if (hasInput(input, InputBits.RIGHT)) {
          fighter.facing = 1;
          fighter.vx = def.jumpVelocityX;
        } else if (hasInput(input, InputBits.LEFT)) {
          fighter.facing = -1;
          fighter.vx = -def.jumpVelocityX;
        }
        events.push({
          type: 'jump',
          player: fighter.playerIndex,
          x: fighter.x,
          y: fighter.y,
          doubleJump: true,
        });
      }
      return;
    }

    case 'turn': {
      // Turnaround is 100% responsive: instantly cancellable into attacks, jump, dash, or guard!
      if (fighter.bufferedMove) {
        const moveId: MoveId =
          fighter.bufferedMove === 'light_2' || fighter.bufferedMove === 'light_3'
            ? 'light_1'
            : fighter.bufferedMove;
        if (startMove(state, fighter, def, moveId, events)) {
          consumeBufferedMove(fighter);
          return;
        }
      }

      if (hasInput(input, InputBits.GUARD) && !hasInput(input, InputBits.LEFT) && !hasInput(input, InputBits.RIGHT)) {
        fighter.action = 'guard';
        fighter.actionFrame = 0;
        fighter.vx = 0;
        return;
      }

      if (hasInput(input, InputBits.UP) || fighter.jumpBufferFrames > 0) {
        fighter.action = 'jump_squat';
        fighter.actionFrame = 0;
        fighter.jumpBufferFrames = 0;
        return;
      }

      // Immediate reverse if player snaps stick back the other way!
      const wantDir: -1 | 0 | 1 = hasInput(input, InputBits.RIGHT)
        ? 1
        : hasInput(input, InputBits.LEFT)
          ? -1
          : 0;
      if (wantDir !== 0 && wantDir !== fighter.facing) {
        startTurn(fighter, wantDir, events);
        return;
      }

      // Gently build momentum into the new direction during second half of turn.
      if (wantDir === fighter.facing && fighter.actionFrame >= 3) {
        fighter.vx = fpMul(def.walkSpeedF, toFixed(0.62)) * fighter.facing;
      }

      if (fighter.actionFrame >= TURN_DURATION_FRAMES) {
        if (wantDir === fighter.facing) {
          fighter.action = 'walk_f';
          fighter.actionFrame = 0;
          fighter.vx = def.walkSpeedF * fighter.facing;
        } else {
          fighter.action = 'idle';
          fighter.actionFrame = 0;
        }
      }
      return;
    }

    case 'idle':
    case 'walk_f':
    case 'walk_b':
    case 'crouch':
    case 'guard': {
      // 1. Check buffered attacks first!
      if (fighter.bufferedMove) {
        const moveId: MoveId =
          fighter.bufferedMove === 'light_2' || fighter.bufferedMove === 'light_3'
            ? 'light_1'
            : fighter.bufferedMove;
        if (startMove(state, fighter, def, moveId, events)) {
          consumeBufferedMove(fighter);
          return;
        }
      }

      // 2. Drop through one-way elevated platform (DOWN + GUARD or double-tap DOWN)!
      if (
        fighter.standingPlatformId !== null &&
        ((hasInput(input, InputBits.DOWN) && isJustPressed(fighter, InputBits.GUARD)) ||
          detectDoubleTapDown(fighter))
      ) {
        dropThroughPlatform(fighter);
        return;
      }

      // 3. Directional Dash (Direction + Guard button tap OR double-tap Left/Right).
      const guardJustPressed = isJustPressed(fighter, InputBits.GUARD);
      const doubleTapDir = detectDoubleTapHorizontal(fighter);
      const wantDir: -1 | 0 | 1 = hasInput(input, InputBits.RIGHT)
        ? 1
        : hasInput(input, InputBits.LEFT)
          ? -1
          : 0;

      if ((guardJustPressed && wantDir !== 0) || doubleTapDir !== 0) {
        const dashDir = (doubleTapDir !== 0 ? doubleTapDir : wantDir) as 1 | -1;
        fighter.facing = dashDir;
        fighter.action = 'dash_f';
        fighter.actionFrame = 0;
        fighter.vx = def.dashSpeedF * dashDir;
        events.push({
          type: 'dash',
          player: fighter.playerIndex,
          x: fighter.x,
          y: fighter.y,
          forward: true,
          air: false,
        });
        return;
      }

      // 4. Dedicated Guard hold (auto-faces opponent!).
      if (hasInput(input, InputBits.GUARD)) {
        if (opponent.x > fighter.x) fighter.facing = 1;
        else if (opponent.x < fighter.x) fighter.facing = -1;
        fighter.action = 'guard';
        fighter.vx = 0;
        return;
      }

      // 5. Jump (supports buffered jump right upon landing!).
      if (hasInput(input, InputBits.UP) || fighter.jumpBufferFrames > 0) {
        if (wantDir !== 0) fighter.facing = wantDir;
        fighter.action = 'jump_squat';
        fighter.actionFrame = 0;
        fighter.jumpBufferFrames = 0;
        return;
      }

      // 6. Crouch (also allows turning while crouching!).
      if (hasInput(input, InputBits.DOWN)) {
        if (wantDir !== 0 && wantDir !== fighter.facing) {
          fighter.facing = wantDir;
        }
        if (fighter.action !== 'crouch') {
          fighter.action = 'crouch';
          fighter.actionFrame = 0;
        }
        fighter.vx = 0;
        return;
      }

      // 7. Free directional movement with crisp `turn` turnaround pivot!
      if (wantDir !== 0) {
        if (wantDir !== fighter.facing) {
          startTurn(fighter, wantDir, events);
          return;
        }
        if (fighter.action !== 'walk_f') {
          fighter.action = 'walk_f';
          fighter.actionFrame = 0;
        }
        fighter.vx = def.walkSpeedF * fighter.facing;
        return;
      }

      // 8. Neutral idle (keep current facing!).
      if (fighter.action !== 'idle') {
        fighter.action = 'idle';
        fighter.actionFrame = 0;
      }
      return;
    }
  }
}

function onFighterLand(
  fighter: FighterState,
  def: FighterDef,
  surfaceY: number,
  platformId: string | null,
  events: SimEvent[],
): void {
  const wasAirborne = !fighter.grounded;
  fighter.y = surfaceY;
  fighter.vy = 0;
  fighter.grounded = true;
  fighter.standingPlatformId = platformId;
  fighter.coyoteFrames = 0;
  fighter.airJumpsRemaining = MAX_AIR_JUMPS;
  fighter.airDashesRemaining = MAX_AIR_DASHES;

  if (!wasAirborne) return;

  events.push({
    type: 'land',
    player: fighter.playerIndex,
    x: fighter.x,
    y: surfaceY,
    onPlatform: platformId !== null,
  });

  if (fighter.action === 'airborne' || fighter.action === 'dash_f' || fighter.action === 'dash_b') {
    fighter.action = 'idle';
    fighter.actionFrame = 0;
    fighter.vx = fpMul(fighter.vx, toFixed(0.45));
  } else if (fighter.action === 'attack' && fighter.currentMove) {
    const move = def.moves[fighter.currentMove];
    if (move?.cancelOnLand) {
      fighter.currentMove = null;
      fighter.moveHasConnected = false;
      fighter.action = 'idle';
      fighter.actionFrame = 0;
      fighter.vx = 0;
    }
  } else if (fighter.action === 'hitstun' && fighter.stunFrames <= 0) {
    fighter.action = 'idle';
    fighter.actionFrame = 0;
  }
}

function stepFighterPhysics(
  fighter: FighterState,
  def: FighterDef,
  platforms: readonly PlatformDef[],
  events: SimEvent[],
): void {
  const prevY = fighter.y;
  const isAirDash =
    !fighter.grounded && (fighter.action === 'dash_f' || fighter.action === 'dash_b');

  fighter.x += fighter.vx;
  fighter.y += fighter.vy;
  fighter.x = fpClamp(fighter.x, STAGE_MIN_X, STAGE_MAX_X);

  // Check if fighter walked/was pushed off an elevated platform edge!
  if (fighter.grounded && fighter.standingPlatformId !== null) {
    const plat = platforms.find((p) => p.id === fighter.standingPlatformId);
    const stillOverPlatform =
      plat !== undefined &&
      fighter.x >= plat.x - PLATFORM_FOOT_MARGIN &&
      fighter.x <= plat.x + plat.width + PLATFORM_FOOT_MARGIN;

    if (!stillOverPlatform) {
      fighter.grounded = false;
      fighter.standingPlatformId = null;
      fighter.coyoteFrames = COYOTE_TIME_FRAMES;
      if (
        fighter.action === 'idle' ||
        fighter.action === 'walk_f' ||
        fighter.action === 'walk_b' ||
        fighter.action === 'crouch' ||
        fighter.action === 'guard'
      ) {
        fighter.action = 'airborne';
        fighter.actionFrame = 0;
      }
    }
  }

  // Gravity & air drag when airborne (paused during horizontal air-dash burst!).
  if (!fighter.grounded) {
    if (!isAirDash) {
      fighter.vy -= def.gravity;
      if (fighter.vx !== 0) {
        const drag = AIR_FRICTION;
        if (fpAbs(fighter.vx) <= drag) fighter.vx = 0;
        else fighter.vx -= fpSign(fighter.vx) * drag;
      }
    }

    // Check one-way elevated platform landing when descending!
    if (fighter.vy <= 0 && fighter.dropThroughFrames === 0 && platforms.length > 0) {
      let landedPlat: PlatformDef | null = null;
      for (const plat of platforms) {
        if (
          prevY >= plat.y &&
          fighter.y <= plat.y &&
          fighter.x >= plat.x - PLATFORM_FOOT_MARGIN &&
          fighter.x <= plat.x + plat.width + PLATFORM_FOOT_MARGIN
        ) {
          if (!landedPlat || plat.y > landedPlat.y) {
            landedPlat = plat;
          }
        }
      }
      if (landedPlat) {
        onFighterLand(fighter, def, landedPlat.y, landedPlat.id, events);
      }
    }
  }

  // Main stage floor landing (y === 0).
  if (fighter.y <= 0) {
    onFighterLand(fighter, def, 0, null, events);
  }

  // Ground friction when grounded and not actively walking/dashing.
  if (
    fighter.grounded &&
    fighter.action !== 'walk_f' &&
    fighter.action !== 'walk_b' &&
    fighter.action !== 'dash_f' &&
    fighter.action !== 'dash_b'
  ) {
    if (fpAbs(fighter.vx) <= GROUND_FRICTION) {
      fighter.vx = 0;
    } else {
      fighter.vx -= fpSign(fighter.vx) * GROUND_FRICTION;
    }
  }
}

function stepProjectiles(state: GameState): void {
  const remaining: ProjectileState[] = [];
  for (const p of state.projectiles) {
    p.x += p.vx;
    p.y += p.vy;
    p.lifetime -= 1;
    if (p.hitCooldown > 0) p.hitCooldown -= 1;

    if (
      p.lifetime > 0 &&
      p.hitsRemaining > 0 &&
      p.x >= STAGE_MIN_X - toFixed(60) &&
      p.x <= STAGE_MAX_X + toFixed(60) &&
      p.y >= -toFixed(20)
    ) {
      remaining.push(p);
    }
  }
  state.projectiles = remaining;
}

function applyPendingHits(
  state: GameState,
  pendingHits: PendingHit[],
  events: SimEvent[],
): void {
  let maxHitstop = 0;

  for (const hit of pendingHits) {
    const attacker = state.fighters[hit.attackerIdx];
    const defender = state.fighters[hit.defenderIdx];

    if (defender.invincibleFrames > 0 || defender.action === 'ko') {
      continue;
    }

    const attackerPosX = hit.sourceProjectileId !== undefined ? hit.x : attacker.x;
    const blocked = canGuardIncoming(defender, attackerPosX);
    const pushDir = defender.x >= attackerPosX ? 1 : -1;

    if (blocked && defender.guardJustPressedFrames > 0) {
      // --- PERFECT GUARD PARRY! ---
      defender.guardJustPressedFrames = 0;
      defender.energy = Math.min(MAX_ENERGY, defender.energy + PERFECT_GUARD_ENERGY_GAIN);
      if (defender.sp < MAX_SP) {
        defender.sp = Math.min(MAX_SP, defender.sp + PERFECT_GUARD_SP_GAIN);
        events.push({ type: 'sp_gain', player: defender.playerIndex, sp: defender.sp });
      }
      defender.action = 'blockstun';
      defender.actionFrame = 0;
      defender.stunFrames = Math.min(4, hit.blockstun);
      defender.vx = pushDir * toFixed(1.4);
      if (hit.sourceProjectileId === undefined) {
        attacker.vx = -pushDir * toFixed(3.2);
      }
      attacker.lastFrameAdvantage = defender.stunFrames - hit.attackerRemainingFrames;
      maxHitstop = Math.max(maxHitstop, 10);

      events.push({
        type: 'perfect_guard',
        defender: hit.defenderIdx,
        attacker: hit.attackerIdx,
        x: hit.x,
        y: hit.y,
      });
      continue;
    }

    // SP gain on normal connect (hit or standard guard).
    if (hit.spGainOnConnect > 0 && attacker.sp < MAX_SP) {
      attacker.sp = Math.min(MAX_SP, attacker.sp + hit.spGainOnConnect);
      events.push({ type: 'sp_gain', player: attacker.playerIndex, sp: attacker.sp });
    }

    if (blocked) {
      const appliedChip = Math.min(hit.chipDamage, Math.max(0, defender.hp - 1));
      defender.hp -= appliedChip;
      defender.toughness = Math.max(0, defender.toughness - hit.guardToughnessDamage);
      defender.toughnessRegenCooldown = TOUGHNESS_REGEN_DELAY;

      attacker.energy = Math.min(MAX_ENERGY, attacker.energy + hit.energyGainOnBlock);
      defender.energy = Math.min(
        MAX_ENERGY,
        defender.energy + Math.trunc(hit.energyGainOnBlock / 2) + 2,
      );

      defender.vx = pushDir * Math.trunc((hit.knockbackX * 70) / 100);
      defender.action = 'blockstun';
      defender.actionFrame = 0;
      defender.stunFrames = hit.blockstun;
      attacker.lastFrameAdvantage = hit.blockstun - hit.attackerRemainingFrames;

      maxHitstop = Math.max(maxHitstop, Math.max(3, Math.trunc(hit.hitstop * 0.75)));

      events.push({
        type: 'hit',
        attacker: hit.attackerIdx,
        defender: hit.defenderIdx,
        x: hit.x,
        y: hit.y,
        damage: appliedChip,
        heavy: hit.heavy,
        combo: 0,
        blocked: true,
        element: hit.element,
      });

      if (defender.toughness === 0 && defender.hp > 0) {
        triggerWeaknessBreak(state, attacker, defender, hit.x, hit.y, hit.element, events);
        maxHitstop = Math.max(maxHitstop, WEAKNESS_BREAK_HITSTOP);
      }
    } else {
      const comboIdx = defender.comboCount;
      const scalePct = Math.max(
        COMBO_SCALING_MIN_PCT,
        100 - comboIdx * COMBO_SCALING_STEP_PCT,
      );
      const scaledDamage = Math.max(1, Math.trunc((hit.damage * scalePct) / 100));

      defender.hp = Math.max(0, defender.hp - scaledDamage);
      defender.comboCount += 1;
      defender.comboDamage += scaledDamage;

      let brokeNow = false;
      if (defender.action !== 'weakness_broken' && defender.toughness > 0) {
        defender.toughness = Math.max(0, defender.toughness - hit.toughnessDamage);
        defender.toughnessRegenCooldown = TOUGHNESS_REGEN_DELAY;
        if (defender.toughness === 0) {
          brokeNow = true;
        }
      }

      attacker.energy = Math.min(MAX_ENERGY, attacker.energy + hit.energyGainOnHit);
      defender.energy = Math.min(
        MAX_ENERGY,
        defender.energy + Math.trunc(hit.energyGainOnHit * 0.7) + 3,
      );

      defender.currentMove = null;
      defender.moveHasConnected = false;
      defender.vx = pushDir * hit.knockbackX;
      if (hit.knockbackY > 0) {
        defender.vy = hit.knockbackY;
        defender.grounded = false;
        defender.standingPlatformId = null;
      }

      if (hit.causesKnockdown && !brokeNow) {
        defender.action = 'knockdown';
        defender.actionFrame = 0;
        defender.stunFrames = KNOCKDOWN_FRAMES;
      } else {
        defender.action = 'hitstun';
        defender.actionFrame = 0;
        defender.stunFrames = hit.hitstun;
      }

      attacker.lastFrameAdvantage = hit.hitstun - hit.attackerRemainingFrames;
      maxHitstop = Math.max(maxHitstop, hit.hitstop);

      events.push({
        type: 'hit',
        attacker: hit.attackerIdx,
        defender: hit.defenderIdx,
        x: hit.x,
        y: hit.y,
        damage: scaledDamage,
        heavy: hit.heavy,
        combo: defender.comboCount,
        blocked: false,
        element: hit.element,
      });

      if (brokeNow && defender.hp > 0) {
        triggerWeaknessBreak(state, attacker, defender, hit.x, hit.y, hit.element, events);
        maxHitstop = Math.max(maxHitstop, WEAKNESS_BREAK_HITSTOP);
      }
    }
  }

  if (maxHitstop > 0) {
    state.hitstopFrames = Math.max(state.hitstopFrames, maxHitstop);
  }
}

function triggerWeaknessBreak(
  state: GameState,
  attacker: FighterState,
  defender: FighterState,
  x: number,
  y: number,
  element: ElementType,
  events: SimEvent[],
): void {
  nextUint32(state);
  const bonus = Math.max(
    35,
    Math.trunc(
      (WEAKNESS_BREAK_BONUS_DAMAGE *
        Math.max(COMBO_SCALING_MIN_PCT, 100 - defender.comboCount * 8)) /
        100,
    ),
  );
  defender.hp = Math.max(0, defender.hp - bonus);
  defender.comboDamage += bonus;
  defender.action = 'weakness_broken';
  defender.actionFrame = 0;
  defender.stunFrames = WEAKNESS_BREAK_STUN_FRAMES;
  defender.grounded = false;
  defender.standingPlatformId = null;
  defender.vx = (defender.x >= attacker.x ? 1 : -1) * toFixed(3.8);
  defender.vy = toFixed(5.2);
  attacker.energy = Math.min(MAX_ENERGY, attacker.energy + 12);

  events.push({
    type: 'weakness_break',
    attacker: attacker.playerIndex,
    defender: defender.playerIndex,
    x,
    y,
    bonusDamage: bonus,
    element,
  });
}

function resolveCombatHits(
  state: GameState,
  defs: readonly [FighterDef, FighterDef],
  events: SimEvent[],
): void {
  const pendingHits: PendingHit[] = [];

  for (let i = 0; i < 2; i++) {
    const attackerIdx = i as PlayerIndex;
    const defenderIdx = (1 - i) as PlayerIndex;
    const attacker = state.fighters[attackerIdx];
    const defender = state.fighters[defenderIdx];
    const aDef = defs[attackerIdx];
    const dDef = defs[defenderIdx];

    if (
      attacker.action !== 'attack' ||
      !attacker.currentMove ||
      attacker.moveHasConnected ||
      defender.invincibleFrames > 0
    ) {
      continue;
    }

    const move = aDef.moves[attacker.currentMove];
    if (!move) continue;

    const hitboxes = getActiveHitboxes(attacker, aDef);
    if (hitboxes.length === 0) continue;

    const hurtbox = getFighterHurtbox(defender, dDef);
    for (const hb of hitboxes) {
      if (aabbIntersects(hb, hurtbox)) {
        const contact = aabbOverlapCenter(hb, hurtbox);
        const enhancedPct =
          attacker.enhancedFrames > 0 ? move.enhancedDamageBonusPct ?? 0 : 0;
        const enhancedTough =
          attacker.enhancedFrames > 0 ? move.enhancedToughnessBonus ?? 0 : 0;

        const finalDamage = Math.trunc((move.damage * (100 + enhancedPct)) / 100);
        attacker.moveHasConnected = true;

        pendingHits.push({
          attackerIdx,
          defenderIdx,
          x: contact.x,
          y: contact.y,
          damage: finalDamage,
          chipDamage: move.chipDamage,
          toughnessDamage: move.toughnessDamage + enhancedTough,
          guardToughnessDamage: move.guardToughnessDamage + Math.trunc(enhancedTough / 2),
          hitstun: move.hitstun,
          blockstun: move.blockstun,
          hitstop: move.hitstop,
          knockbackX: move.knockbackX,
          knockbackY: move.knockbackY,
          causesKnockdown: Boolean(move.causesKnockdown),
          spGainOnConnect: move.spGainOnConnect,
          energyGainOnHit: move.energyGainOnHit,
          energyGainOnBlock: move.energyGainOnBlock,
          attackerRemainingFrames: Math.max(0, move.totalFrames - attacker.actionFrame),
          heavy: move.id === 'heavy' || move.id === 'skill' || move.id === 'ultimate',
          element: aDef.element,
        });
        break;
      }
    }
  }

  for (const proj of state.projectiles) {
    if (proj.hitsRemaining <= 0 || proj.hitCooldown > 0) continue;
    const defenderIdx = (1 - proj.owner) as PlayerIndex;
    const defender = state.fighters[defenderIdx];
    if (defender.invincibleFrames > 0) continue;

    const pBox = getProjectileHitbox(proj);
    const hurtbox = getFighterHurtbox(defender, defs[defenderIdx]);
    if (aabbIntersects(pBox, hurtbox)) {
      const contact = aabbOverlapCenter(pBox, hurtbox);
      proj.hitsRemaining -= 1;
      proj.hitCooldown = 6;

      pendingHits.push({
        attackerIdx: proj.owner,
        defenderIdx,
        x: contact.x,
        y: contact.y,
        damage: proj.damage,
        chipDamage: proj.chipDamage,
        toughnessDamage: proj.toughnessDamage,
        guardToughnessDamage: proj.guardToughnessDamage,
        hitstun: proj.hitstun,
        blockstun: proj.blockstun,
        hitstop: proj.hitstop,
        knockbackX: proj.knockbackX,
        knockbackY: proj.knockbackY,
        causesKnockdown: false,
        spGainOnConnect: 0,
        energyGainOnHit: 7,
        energyGainOnBlock: 3,
        attackerRemainingFrames: 0,
        heavy: true,
        element: proj.element,
        sourceProjectileId: proj.id,
      });
    }
  }

  if (pendingHits.length > 0) {
    applyPendingHits(state, pendingHits, events);
  }
}

function finishRound(
  state: GameState,
  roundWinner: PlayerIndex | -1,
  events: SimEvent[],
): void {
  const f0 = state.fighters[0];
  const f1 = state.fighters[1];

  if (roundWinner === 0) {
    f0.roundsWon += 1;
    f0.action = 'victory';
    f0.actionFrame = 0;
    f0.vx = 0;
    f1.action = 'ko';
    f1.actionFrame = 0;
  } else if (roundWinner === 1) {
    f1.roundsWon += 1;
    f1.action = 'victory';
    f1.actionFrame = 0;
    f1.vx = 0;
    f0.action = 'ko';
    f0.actionFrame = 0;
  } else {
    f0.action = 'ko';
    f1.action = 'ko';
    f0.actionFrame = 0;
    f1.actionFrame = 0;
  }

  state.phase = 'round_over';
  state.phaseTimer = ROUND_OVER_FRAMES;
  state.hitstopFrames = 12;
  state.koSlowMoFrames = KO_SLOWMO_FRAMES;
  state.projectiles = [];

  const koTarget = roundWinner === 0 ? f1 : f0;
  events.push({
    type: 'ko',
    winner: roundWinner,
    x: koTarget.x,
    y: koTarget.y + toFixed(42),
  });
}

/**
 * Pure deterministic 60 FPS simulation step with one-way platform collision and anime fighter feel.
 */
export function stepSimulation(
  state: GameState,
  rawInputs: readonly [FrameInput, FrameInput],
  roster: Record<string, FighterDef>,
  stages?: Record<string, StageDef>,
): SimEvent[] {
  const events: SimEvent[] = [];
  const f0 = state.fighters[0];
  const f1 = state.fighters[1];
  const def0 = getDef(roster, f0.fighterId);
  const def1 = getDef(roster, f1.fighterId);
  const defs: readonly [FighterDef, FighterDef] = [def0, def1];
  const platforms = getStagePlatforms(state.stageId, stages);

  state.frame += 1;

  // Always record sanitized inputs so buffers survive hitstop / superflash freezes.
  const in0 = sanitizeInput(rawInputs[0]);
  const in1 = sanitizeInput(rawInputs[1]);
  pushInputHistory(f0, in0);
  pushInputHistory(f1, in1);

  if (state.phase === 'fighting') {
    updateInputBuffers(f0, def0);
    updateInputBuffers(f1, def1);
  }

  // Super Flash dramatic freeze.
  if (state.superFlashFrames > 0) {
    state.superFlashFrames -= 1;
    if (state.superFlashFrames === 0) {
      state.superFlashOwner = -1;
      state.superFlashMoveName = '';
    }
    return events;
  }

  // Hitstop impact freeze.
  if (state.hitstopFrames > 0) {
    state.hitstopFrames -= 1;
    return events;
  }

  if (state.phase === 'intro') {
    state.phaseTimer -= 1;
    f0.actionFrame += 1;
    f1.actionFrame += 1;
    if (state.phaseTimer <= 0) {
      state.phase = 'fighting';
      events.push({ type: 'round_start', round: state.roundNumber });
    }
    return events;
  }

  if (state.phase === 'round_over') {
    state.phaseTimer -= 1;
    const shouldStepSlow = state.koSlowMoFrames <= 0 || state.koSlowMoFrames % 3 === 0;
    if (state.koSlowMoFrames > 0) {
      state.koSlowMoFrames -= 1;
    }

    if (shouldStepSlow) {
      f0.actionFrame += 1;
      f1.actionFrame += 1;
      stepFighterPhysics(f0, def0, platforms, events);
      stepFighterPhysics(f1, def1, platforms, events);
      resolvePushboxes(f0, def0, f1, def1);
    }

    if (state.phaseTimer <= 0) {
      if (f0.roundsWon >= ROUNDS_TO_WIN) {
        state.phase = 'match_over';
        state.winner = 0;
      } else if (f1.roundsWon >= ROUNDS_TO_WIN) {
        state.phase = 'match_over';
        state.winner = 1;
      } else {
        resetRoundState(state, def0, def1);
      }
    }
    return events;
  }

  if (state.phase === 'match_over') {
    f0.actionFrame += 1;
    f1.actionFrame += 1;
    return events;
  }

  // --- FIGHTING PHASE ---
  if (!state.trainingMode && state.roundTimerFrames > 0) {
    state.roundTimerFrames -= 1;
  }

  stepFighterTimers(f0, state.trainingMode);
  stepFighterTimers(f1, state.trainingMode);

  stepFighterBehavior(state, f0, f1, def0, events);
  stepFighterBehavior(state, f1, f0, def1, events);

  stepFighterPhysics(f0, def0, platforms, events);
  stepFighterPhysics(f1, def1, platforms, events);
  resolvePushboxes(f0, def0, f1, def1);

  stepProjectiles(state);
  resolveCombatHits(state, defs, events);

  if (state.trainingMode) {
    if (f0.hp <= 0) f0.hp = f0.maxHp;
    if (f1.hp <= 0) f1.hp = f1.maxHp;
    return events;
  }

  if (f0.hp <= 0 || f1.hp <= 0) {
    const winner: PlayerIndex | -1 =
      f0.hp <= 0 && f1.hp <= 0 ? -1 : f0.hp <= 0 ? 1 : 0;
    finishRound(state, winner, events);
  } else if (state.roundTimerFrames <= 0) {
    const ratio0 = Math.trunc((f0.hp * 10000) / f0.maxHp);
    const ratio1 = Math.trunc((f1.hp * 10000) / f1.maxHp);
    const winner: PlayerIndex | -1 =
      ratio0 === ratio1 ? -1 : ratio0 > ratio1 ? 0 : 1;
    finishRound(state, winner, events);
  }

  return events;
}
