import { aabbIntersects, aabbOverlapCenter, fpAbs, fpClamp, fpSign, toFixed } from '../math/fixed';
import { nextUint32 } from '../math/prng';
import type { ElementType, FighterDef, MoveDef, MoveId } from '../types/fighter';
import { type FrameInput, hasInput, InputBits, sanitizeInput } from '../types/input';
import type { FighterState, GameState, PlayerIndex, ProjectileState, SimEvent } from '../types/state';
import {
  getActiveHitboxes,
  getFighterHurtbox,
  getProjectileHitbox,
  resolvePushboxes,
} from './collision';
import {
  AIR_FRICTION,
  COMBO_SCALING_MIN_PCT,
  COMBO_SCALING_STEP_PCT,
  GROUND_FRICTION,
  JUMP_SQUAT_FRAMES,
  KNOCKDOWN_FRAMES,
  MAX_ENERGY,
  MAX_SP,
  ROUND_OVER_FRAMES,
  ROUNDS_TO_WIN,
  STAGE_MAX_X,
  STAGE_MIN_X,
  STARTING_SP,
  TOUGHNESS_REGEN_DELAY,
  TOUGHNESS_REGEN_INTERVAL,
  TRAINING_RECOVERY_IDLE_FRAMES,
  WAKEUP_FRAMES,
  WAKEUP_INVINCIBLE_FRAMES,
  WEAKNESS_BREAK_BONUS_DAMAGE,
  WEAKNESS_BREAK_HITSTOP,
  WEAKNESS_BREAK_STUN_FRAMES,
} from './constants';
import {
  consumeBufferedMove,
  detectDoubleTapDash,
  getLatestInput,
  isHoldingBack,
  isHoldingForward,
  isJustPressed,
  pushInputHistory,
  updateAttackBuffer,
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

function getDef(roster: Record<string, FighterDef>, id: string): FighterDef {
  const def = roster[id];
  if (!def) {
    throw new Error(`Fighter definition not found for id: ${id}`);
  }
  return def;
}

function canExecuteMove(fighter: FighterState, move: MoveDef): boolean {
  const airborne = fighter.y > 0 || fighter.action === 'airborne';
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

  if (fighter.y === 0) {
    fighter.vx = 0;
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
  if (defender.y > 0) return false;
  if (
    defender.action !== 'idle' &&
    defender.action !== 'walk_b' &&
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

function stepFighterTimers(fighter: FighterState, trainingMode: boolean): void {
  if (fighter.invincibleFrames > 0) {
    fighter.invincibleFrames -= 1;
  }
  if (fighter.enhancedFrames > 0) {
    fighter.enhancedFrames -= 1;
  }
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

  // Training mode smooth refill when idle.
  if (
    trainingMode &&
    fighter.action === 'idle' &&
    fighter.actionFrame >= TRAINING_RECOVERY_IDLE_FRAMES
  ) {
    fighter.hp = Math.min(fighter.maxHp, fighter.hp + 15);
    fighter.toughness = Math.min(fighter.maxToughness, fighter.toughness + 4);
    if (fighter.sp < STARTING_SP) fighter.sp = STARTING_SP;
    fighter.energy = Math.min(MAX_ENERGY, fighter.energy + 2);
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

  // Auto-face opponent in neutral ground states.
  if (
    fighter.y === 0 &&
    (fighter.action === 'idle' ||
      fighter.action === 'walk_f' ||
      fighter.action === 'walk_b' ||
      fighter.action === 'crouch' ||
      fighter.action === 'guard')
  ) {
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
      if (fighter.stunFrames <= 0 && fighter.y === 0) {
        fighter.action = 'idle';
        fighter.actionFrame = 0;
      }
      return;
    }

    case 'weakness_broken': {
      fighter.stunFrames -= 1;
      if (fighter.stunFrames <= 0 && fighter.y === 0) {
        fighter.toughness = fighter.maxToughness;
        fighter.toughnessRegenCooldown = 0;
        fighter.action = 'idle';
        fighter.actionFrame = 0;
      }
      return;
    }

    case 'knockdown': {
      fighter.stunFrames -= 1;
      if (fighter.stunFrames <= 0 && fighter.y === 0) {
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
        fighter.action = 'airborne';
        fighter.actionFrame = 0;
        fighter.vy = def.jumpVelocityY;
        if (hasInput(input, InputBits.RIGHT)) {
          fighter.vx = def.jumpVelocityX;
        } else if (hasInput(input, InputBits.LEFT)) {
          fighter.vx = -def.jumpVelocityX;
        } else {
          fighter.vx = 0;
        }
        events.push({ type: 'jump', player: fighter.playerIndex, x: fighter.x, y: fighter.y });
      }
      return;
    }

    case 'dash_f':
    case 'dash_b': {
      const forward = fighter.action === 'dash_f';
      const speed = forward ? def.dashSpeedF : def.dashSpeedB;
      fighter.vx = (forward ? 1 : -1) * fighter.facing * speed;

      // Allow attack cancel after frame 4 of forward dash for crisp offense.
      if (forward && fighter.actionFrame >= 4 && fighter.bufferedMove) {
        const nextMove = fighter.bufferedMove;
        if (startMove(state, fighter, def, nextMove, events)) {
          consumeBufferedMove(fighter);
          return;
        }
      }

      if (fighter.actionFrame >= def.dashDuration) {
        fighter.action = 'idle';
        fighter.actionFrame = 0;
      }
      return;
    }

    case 'attack': {
      const move = fighter.currentMove ? def.moves[fighter.currentMove] : null;
      if (!move) {
        fighter.action = fighter.y > 0 ? 'airborne' : 'idle';
        fighter.actionFrame = 0;
        return;
      }

      // Invincibility window inside move (e.g. Ultimate startup).
      if (
        move.invincibleRange &&
        fighter.actionFrame >= move.invincibleRange[0] &&
        fighter.actionFrame <= move.invincibleRange[1]
      ) {
        fighter.invincibleFrames = Math.max(fighter.invincibleFrames, 1);
      }

      // Apply scripted movement impulses.
      if (move.impulses) {
        for (const imp of move.impulses) {
          if (imp.frame === fighter.actionFrame) {
            fighter.vx = imp.vx * fighter.facing;
            if (imp.vy !== 0) {
              fighter.vy = imp.vy;
            }
          }
        }
      }

      // Spawn projectile on configured frame.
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
        fighter.action = fighter.y > 0 ? 'airborne' : 'idle';
        fighter.actionFrame = 0;
      }
      return;
    }

    case 'airborne': {
      if (fighter.bufferedMove) {
        const airMove = fighter.bufferedMove;
        if (startMove(state, fighter, def, airMove, events)) {
          consumeBufferedMove(fighter);
          return;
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
          fighter.bufferedMove === 'light_2' ? 'light_1' : fighter.bufferedMove;
        if (startMove(state, fighter, def, moveId, events)) {
          consumeBufferedMove(fighter);
          return;
        }
      }

      // 2. Check Dash (Direction + Guard button tap OR double-tap forward/back).
      const guardJustPressed = isJustPressed(fighter, InputBits.GUARD);
      const holdingF = isHoldingForward(input, fighter.facing);
      const holdingB = isHoldingBack(input, fighter.facing);

      if (
        (guardJustPressed && holdingF) ||
        detectDoubleTapDash(fighter, true)
      ) {
        fighter.action = 'dash_f';
        fighter.actionFrame = 0;
        fighter.vx = def.dashSpeedF * fighter.facing;
        events.push({
          type: 'dash',
          player: fighter.playerIndex,
          x: fighter.x,
          y: fighter.y,
          forward: true,
        });
        return;
      }

      if (
        (guardJustPressed && holdingB) ||
        detectDoubleTapDash(fighter, false)
      ) {
        fighter.action = 'dash_b';
        fighter.actionFrame = 0;
        fighter.vx = -def.dashSpeedB * fighter.facing;
        fighter.invincibleFrames = Math.max(fighter.invincibleFrames, 6);
        events.push({
          type: 'dash',
          player: fighter.playerIndex,
          x: fighter.x,
          y: fighter.y,
          forward: false,
        });
        return;
      }

      // 3. Dedicated Guard hold (when neutral/back + GUARD held).
      if (hasInput(input, InputBits.GUARD)) {
        fighter.action = 'guard';
        fighter.vx = 0;
        return;
      }

      // 4. Jump.
      if (hasInput(input, InputBits.UP)) {
        fighter.action = 'jump_squat';
        fighter.actionFrame = 0;
        fighter.vx = 0;
        return;
      }

      // 5. Crouch.
      if (hasInput(input, InputBits.DOWN)) {
        if (fighter.action !== 'crouch') {
          fighter.action = 'crouch';
          fighter.actionFrame = 0;
        }
        fighter.vx = 0;
        return;
      }

      // 6. Walk forward / back.
      if (holdingF) {
        if (fighter.action !== 'walk_f') {
          fighter.action = 'walk_f';
          fighter.actionFrame = 0;
        }
        fighter.vx = def.walkSpeedF * fighter.facing;
        return;
      }

      if (holdingB) {
        if (fighter.action !== 'walk_b') {
          fighter.action = 'walk_b';
          fighter.actionFrame = 0;
        }
        fighter.vx = -def.walkSpeedB * fighter.facing;
        return;
      }

      // 7. Neutral idle.
      if (fighter.action !== 'idle') {
        fighter.action = 'idle';
        fighter.actionFrame = 0;
      }
      return;
    }
  }
}

function stepFighterPhysics(
  fighter: FighterState,
  def: FighterDef,
  events: SimEvent[],
): void {
  const wasAirborne = fighter.y > 0;

  fighter.x += fighter.vx;
  fighter.y += fighter.vy;

  if (fighter.y > 0) {
    fighter.vy -= def.gravity;
    // Slight air drag.
    if (fighter.vx !== 0) {
      const drag = AIR_FRICTION;
      if (fpAbs(fighter.vx) <= drag) fighter.vx = 0;
      else fighter.vx -= fpSign(fighter.vx) * drag;
    }
  } else {
    fighter.y = 0;
    if (wasAirborne) {
      fighter.vy = 0;
      events.push({ type: 'land', player: fighter.playerIndex, x: fighter.x, y: 0 });

      if (fighter.action === 'airborne') {
        fighter.action = 'idle';
        fighter.actionFrame = 0;
        fighter.vx = 0;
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

    // Ground friction when not actively walking or dashing.
    if (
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

  fighter.x = fpClamp(fighter.x, STAGE_MIN_X, STAGE_MAX_X);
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

    // SP gain on connect (both hit and block reward neutral pressure).
    if (hit.spGainOnConnect > 0 && attacker.sp < MAX_SP) {
      attacker.sp = Math.min(MAX_SP, attacker.sp + hit.spGainOnConnect);
      events.push({ type: 'sp_gain', player: attacker.playerIndex, sp: attacker.sp });
    }

    if (blocked) {
      // Guarded hit: chip damage (never KOs on guard) + guard toughness chip!
      const appliedChip = Math.min(hit.chipDamage, Math.max(0, defender.hp - 1));
      defender.hp -= appliedChip;
      defender.toughness = Math.max(0, defender.toughness - hit.guardToughnessDamage);
      defender.toughnessRegenCooldown = TOUGHNESS_REGEN_DELAY;

      attacker.energy = Math.min(MAX_ENERGY, attacker.energy + hit.energyGainOnBlock);
      defender.energy = Math.min(MAX_ENERGY, defender.energy + Math.trunc(hit.energyGainOnBlock / 2) + 2);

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

      // Honkai: Star Rail Guard-Break via Weakness Break!
      if (defender.toughness === 0 && defender.hp > 0) {
        triggerWeaknessBreak(state, attacker, defender, hit.x, hit.y, hit.element, events);
        maxHitstop = Math.max(maxHitstop, WEAKNESS_BREAK_HITSTOP);
      }
    } else {
      // Clean Hit!
      const comboIdx = defender.comboCount;
      const scalePct = Math.max(
        COMBO_SCALING_MIN_PCT,
        100 - comboIdx * COMBO_SCALING_STEP_PCT,
      );
      const scaledDamage = Math.max(1, Math.trunc((hit.damage * scalePct) / 100));

      defender.hp = Math.max(0, defender.hp - scaledDamage);
      defender.comboCount += 1;
      defender.comboDamage += scaledDamage;

      // Only reduce toughness if not already weakness-broken.
      let brokeNow = false;
      if (defender.action !== 'weakness_broken' && defender.toughness > 0) {
        defender.toughness = Math.max(0, defender.toughness - hit.toughnessDamage);
        defender.toughnessRegenCooldown = TOUGHNESS_REGEN_DELAY;
        if (defender.toughness === 0) {
          brokeNow = true;
        }
      }

      attacker.energy = Math.min(MAX_ENERGY, attacker.energy + hit.energyGainOnHit);
      defender.energy = Math.min(MAX_ENERGY, defender.energy + Math.trunc(hit.energyGainOnHit * 0.7) + 3);

      defender.currentMove = null;
      defender.moveHasConnected = false;
      defender.vx = pushDir * hit.knockbackX;
      if (hit.knockbackY > 0) {
        defender.vy = hit.knockbackY;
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
  // Deterministic micro-variance in RNG state to exercise PRNG cleanly without affecting fairness.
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
  defender.vx = (defender.x >= attacker.x ? 1 : -1) * toFixed(3.8);
  defender.vy = toFixed(4.5);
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

  // 1. Melee attacks (evaluated simultaneously so double-hit trades are symmetric!).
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

  // 2. Projectiles vs opponent hurtboxes.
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
    // Double KO / Draw
    f0.action = 'ko';
    f1.action = 'ko';
    f0.actionFrame = 0;
    f1.actionFrame = 0;
  }

  state.phase = 'round_over';
  state.phaseTimer = ROUND_OVER_FRAMES;
  state.hitstopFrames = 14;
  state.projectiles = [];

  const koTarget = roundWinner === 0 ? f1 : f0;
  events.push({
    type: 'ko',
    winner: roundWinner,
    x: koTarget.x,
    y: koTarget.y + toFixed(40),
  });
}

/**
 * Pure deterministic 60 FPS simulation step.
 * Mutates `state` in place (call `cloneGameState` first for snapshots) and returns presentation events.
 */
export function stepSimulation(
  state: GameState,
  rawInputs: readonly [FrameInput, FrameInput],
  roster: Record<string, FighterDef>,
): SimEvent[] {
  const events: SimEvent[] = [];
  const f0 = state.fighters[0];
  const f1 = state.fighters[1];
  const def0 = getDef(roster, f0.fighterId);
  const def1 = getDef(roster, f1.fighterId);
  const defs: readonly [FighterDef, FighterDef] = [def0, def1];

  state.frame += 1;

  // Always record sanitized inputs so buffers survive hitstop / superflash freezes.
  const in0 = sanitizeInput(rawInputs[0]);
  const in1 = sanitizeInput(rawInputs[1]);
  pushInputHistory(f0, in0);
  pushInputHistory(f1, in1);

  if (state.phase === 'fighting') {
    updateAttackBuffer(f0, def0);
    updateAttackBuffer(f1, def1);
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

  // Match phase orchestration.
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
    f0.actionFrame += 1;
    f1.actionFrame += 1;
    stepFighterPhysics(f0, def0, events);
    stepFighterPhysics(f1, def1, events);
    resolvePushboxes(f0, def0, f1, def1);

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

  stepFighterPhysics(f0, def0, events);
  stepFighterPhysics(f1, def1, events);
  resolvePushboxes(f0, def0, f1, def1);

  stepProjectiles(state);
  resolveCombatHits(state, defs, events);

  // Training mode never ends the match on KO; keep HP >= 1.
  if (state.trainingMode) {
    if (f0.hp <= 0) f0.hp = f0.maxHp;
    if (f1.hp <= 0) f1.hp = f1.maxHp;
    return events;
  }

  // Check KO or Timeout.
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
