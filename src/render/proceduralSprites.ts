import { STAGE_FLOOR_SCREEN_Y } from '@engine/core/constants';
import { fromFixed } from '@engine/math/fixed';
import type { FighterDef } from '@engine/types/fighter';
import type { FighterState, ProjectileState } from '@engine/types/state';

/**
 * Procedural hi-bit pixel chibi fighter renderer.
 * Serves as an expressive, readable, HSR-styled fallback until Nano Banana PNG sprite sheets
 * are registered via `SpriteRegistry`.
 */
export function renderProceduralFighter(
  ctx: CanvasRenderingContext2D,
  fighter: FighterState,
  def: FighterDef,
  camX: number,
  camY: number,
  globalFrame: number,
): void {
  const screenX = Math.round(fromFixed(fighter.x) - camX);
  const footY = Math.round(STAGE_FLOOR_SCREEN_Y - fromFixed(fighter.y) - camY);
  const groundY = Math.round(STAGE_FLOOR_SCREEN_Y - camY);

  // 1. Ground contact shadow (shrinks with jump height).
  const alt = fromFixed(fighter.y);
  const shadowScale = Math.max(0.4, 1 - alt / 180);
  ctx.fillStyle = 'rgba(4, 8, 18, 0.52)';
  ctx.beginPath();
  ctx.ellipse(screenX, groundY + 3, Math.round(20 * shadowScale), 5, 0, 0, Math.PI * 2);
  ctx.fill();

  const enhanced = fighter.enhancedFrames > 0;
  const flashWhite = fighter.action === 'hitstun' && fighter.actionFrame % 4 < 2;
  const invBlink = fighter.invincibleFrames > 0 && fighter.actionFrame % 4 < 2;

  ctx.save();
  ctx.translate(screenX, footY);
  ctx.scale(fighter.facing, 1);

  if (invBlink) {
    ctx.globalAlpha = 0.65;
  }

  // 2. Dash afterimage trail.
  if (fighter.action === 'dash_f' || fighter.action === 'dash_b') {
    const dir = fighter.action === 'dash_f' ? -1 : 1;
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = enhanced ? def.palette.enhancedGlow : def.palette.weaponGlow;
    ctx.fillRect(dir * 16 - 10, -64, 20, 56);
    ctx.globalAlpha = 0.12;
    ctx.fillRect(dir * 30 - 10, -62, 20, 52);
    ctx.restore();
  }

  // 3. Firefly Complete Combustion: blazing SAM wings + phantom SAM armor aura behind her!
  if (def.id === 'firefly' && (enhanced || fighter.currentMove === 'ultimate')) {
    drawFireflySamWings(ctx, globalFrame, enhanced);
  }

  // 4. Dan Heng Ultimate jade dragon aura.
  if (def.id === 'danheng' && fighter.currentMove === 'ultimate') {
    drawDanHengAura(ctx, fighter.actionFrame);
  }

  // Compute body posture offsets for expressive action silhouettes.
  let bobY = 0;
  let leanX = 0;
  let crouchDrop = 0;
  let legSpread = 5;
  let stride = 0;
  let bodyTilt = 0;

  switch (fighter.action) {
    case 'idle':
      bobY = Math.round(Math.sin(fighter.actionFrame * 0.14) * 2);
      break;
    case 'walk_f':
    case 'walk_b':
      stride = Math.round(Math.sin(fighter.actionFrame * 0.36) * 7);
      bobY = -Math.abs(Math.round(Math.sin(fighter.actionFrame * 0.36) * 2));
      leanX = fighter.action === 'walk_f' ? 3 : -2;
      break;
    case 'dash_f':
      leanX = 8;
      stride = 10;
      bobY = -3;
      break;
    case 'dash_b':
      leanX = -7;
      stride = -8;
      bobY = -2;
      break;
    case 'crouch':
      crouchDrop = 16;
      legSpread = 9;
      break;
    case 'jump_squat':
      crouchDrop = 10;
      break;
    case 'airborne':
      bobY = -4;
      stride = 6;
      break;
    case 'guard':
    case 'blockstun':
      leanX = -3;
      crouchDrop = 4;
      legSpread = 8;
      break;
    case 'hitstun':
      leanX = -8;
      bobY = -2;
      bodyTilt = -0.18;
      break;
    case 'weakness_broken':
      leanX = -6 + Math.round(Math.sin(fighter.actionFrame * 0.5) * 3);
      crouchDrop = 8;
      bodyTilt = -0.22;
      break;
    case 'knockdown':
    case 'ko':
      drawFallenPose(ctx, def, flashWhite);
      ctx.restore();
      return;
    case 'victory':
      bobY = Math.round(Math.sin(fighter.actionFrame * 0.12) * 2);
      break;
    case 'attack': {
      const f = fighter.actionFrame;
      if (fighter.currentMove === 'heavy' || fighter.currentMove === 'skill') {
        leanX = Math.min(10, f * 2);
        stride = 9;
      } else if (fighter.currentMove === 'air_attack') {
        leanX = 8;
        bodyTilt = 0.28;
      } else {
        leanX = 5;
        stride = 6;
      }
      break;
    }
    default:
      break;
  }

  if (bodyTilt !== 0) {
    ctx.rotate(bodyTilt);
  }

  const pal = def.palette;
  const outline = '#0b101d';
  const bodyColor = flashWhite ? '#ffffff' : pal.primary;
  const trimColor = flashWhite ? '#ffffff' : pal.secondary;
  const accentColor = flashWhite ? '#ffffff' : enhanced ? pal.enhancedGlow : pal.accent;
  const hairColor = flashWhite ? '#ffffff' : pal.hair;
  const skinColor = flashWhite ? '#ffffff' : pal.skin;
  const bladeColor = enhanced ? pal.enhancedGlow : pal.weaponGlow;

  const yOff = bobY + crouchDrop;

  // --- LEGS & BOOTS ---
  const leftFootX = -legSpread - stride;
  const rightFootX = legSpread + stride;
  drawPixelRect(ctx, leftFootX - 4, -22 + Math.floor(crouchDrop * 0.5), 8, 22 - Math.floor(crouchDrop * 0.5), '#1e293b', outline);
  drawPixelRect(ctx, rightFootX - 4, -22 + Math.floor(crouchDrop * 0.5), 8, 22 - Math.floor(crouchDrop * 0.5), '#0f172a', outline);
  // Boot glow cuff
  ctx.fillStyle = accentColor;
  ctx.fillRect(leftFootX - 3, -8, 6, 2);
  ctx.fillRect(rightFootX - 3, -8, 6, 2);

  // --- TORSO / COAT / SKIRT ---
  const torsoY = -46 + yOff;
  if (def.id === 'firefly') {
    // Pleated mint/white skirt + dark navy blazer + glowing emerald ribbon
    drawPixelRect(ctx, -12 + leanX, -29 + yOff, 24, 11, trimColor, outline);
    ctx.fillStyle = accentColor;
    ctx.fillRect(-11 + leanX, -21 + yOff, 22, 3);
    drawPixelRect(ctx, -10 + leanX, torsoY, 20, 19, bodyColor, outline);
    // White collar & emerald brooch
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-5 + leanX, torsoY + 1, 10, 6);
    ctx.fillStyle = accentColor;
    ctx.fillRect(-2 + leanX, torsoY + 5, 4, 4);
    // Flowing scarf / ribbon behind
    const flutter = Math.round(Math.sin(globalFrame * 0.2) * 3);
    drawPixelRect(ctx, -18 + leanX, torsoY + 6 + flutter, 10, 5, bodyColor, outline);
    ctx.fillStyle = accentColor;
    ctx.fillRect(-17 + leanX, torsoY + 9 + flutter, 8, 2);
  } else {
    // Dan Heng: Ivory-jade Astral Express coat + teal shoulder + crimson tassel
    drawPixelRect(ctx, -12 + leanX, -32 + yOff, 24, 14, trimColor, outline);
    ctx.fillStyle = bodyColor;
    ctx.fillRect(-10 + leanX, -31 + yOff, 9, 13);
    drawPixelRect(ctx, -11 + leanX, torsoY, 22, 18, trimColor, outline);
    ctx.fillStyle = bodyColor;
    ctx.fillRect(-10 + leanX, torsoY + 1, 11, 16);
    // Jade shoulder emblem & crimson tassel
    ctx.fillStyle = accentColor;
    ctx.fillRect(3 + leanX, torsoY + 3, 6, 5);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-13 + leanX, torsoY + 11, 3, 10);
  }

  // --- CHIBI HEAD (expressive 2.5-head proportion matching 参考图.png!) ---
  const headX = leanX;
  const headY = -74 + yOff;
  // Back long hair (Firefly)
  if (def.id === 'firefly') {
    const hairWave = Math.round(Math.sin(globalFrame * 0.16) * 2);
    drawPixelRect(ctx, headX - 15, headY + 6, 30, 26 + hairWave, hairColor, outline);
  }
  // Face block
  drawPixelRect(ctx, headX - 11, headY + 4, 22, 22, skinColor, outline);
  // Top hair & bangs
  drawPixelRect(ctx, headX - 13, headY, 26, 11, hairColor, outline);
  ctx.fillStyle = hairColor;
  ctx.fillRect(headX - 12, headY + 9, 5, 9);
  ctx.fillRect(headX + 7, headY + 9, 5, 8);
  ctx.fillRect(headX - 4, headY + 8, 4, 5);
  ctx.fillRect(headX + 2, headY + 8, 4, 4);

  if (def.id === 'firefly') {
    // Signature black headband + green feather ribbon!
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(headX - 12, headY + 3, 24, 3);
    ctx.fillStyle = accentColor;
    ctx.fillRect(headX - 11, headY + 1, 5, 5);
  } else {
    // Dan Heng spiky dark locks + teal hairpin hint
    ctx.fillStyle = hairColor;
    ctx.fillRect(headX - 14, headY - 2, 7, 5);
    ctx.fillRect(headX + 6, headY - 3, 6, 5);
    ctx.fillStyle = accentColor;
    ctx.fillRect(headX - 9, headY + 6, 4, 2);
  }

  // Eyes (facing forward toward right in local flipped space)
  if (fighter.action === 'hitstun' || fighter.action === 'weakness_broken') {
    // Wince "> <" eyes
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(headX + 1, headY + 14, 4, 2);
    ctx.fillRect(headX + 7, headY + 14, 4, 2);
  } else if (fighter.action === 'victory') {
    // Happy curved eyes "^ ^"
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(headX + 1, headY + 13, 4, 2);
    ctx.fillRect(headX + 7, headY + 13, 4, 2);
  } else {
    // Crisp anime pixel eyes with colored iris
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(headX + 1, headY + 12, 4, 6);
    ctx.fillRect(headX + 7, headY + 12, 4, 6);
    ctx.fillStyle = enhanced ? '#ff7a1f' : def.id === 'firefly' ? '#60a5fa' : '#2dd4bf';
    ctx.fillRect(headX + 2, headY + 14, 3, 3);
    ctx.fillRect(headX + 8, headY + 14, 3, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(headX + 2, headY + 12, 2, 2);
    ctx.fillRect(headX + 8, headY + 12, 2, 2);
  }

  // --- WEAPONS & ATTACK SLASH ARCS ---
  drawFighterWeapons(ctx, fighter, def, leanX, yOff, bladeColor, globalFrame);

  // --- WEAKNESS BROKEN DIZZY STARS OVERHEAD ---
  if (fighter.action === 'weakness_broken') {
    for (let i = 0; i < 3; i++) {
      const ang = globalFrame * 0.18 + (i * Math.PI * 2) / 3;
      const sx = Math.round(headX + Math.cos(ang) * 18);
      const sy = Math.round(headY - 8 + Math.sin(ang) * 5);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 1, sy - 1, 2, 2);
    }
  }

  // --- GUARD SHIELD EFFECT ---
  if (fighter.action === 'guard' || fighter.action === 'blockstun') {
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(12, -38 + yOff, 24, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
  }

  ctx.restore();
}

function drawFireflySamWings(
  ctx: CanvasRenderingContext2D,
  globalFrame: number,
  enhanced: boolean,
): void {
  const pulse = Math.sin(globalFrame * 0.25) * 4;
  ctx.save();

  // Phantom golden-emerald SAM silhouette behind Firefly when fully combusted!
  if (enhanced) {
    ctx.globalAlpha = 0.26;
    ctx.fillStyle = '#ff7a1f';
    ctx.fillRect(-34, -92, 26, 72);
    ctx.fillStyle = '#4ef2c8';
    ctx.fillRect(-30, -84, 18, 8);
  }

  // Blazing twin energy wings!
  ctx.globalAlpha = 0.78;
  const wingPrimary = enhanced ? '#ff7a1f' : '#4ef2c8';
  const wingTip = enhanced ? '#fde047' : '#a7f3d0';

  // Upper wing blades
  ctx.fillStyle = wingPrimary;
  ctx.beginPath();
  ctx.moveTo(-6, -42);
  ctx.lineTo(-48 - pulse, -78 - pulse);
  ctx.lineTo(-34, -50);
  ctx.lineTo(-54 - pulse, -48);
  ctx.lineTo(-10, -32);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = wingTip;
  ctx.beginPath();
  ctx.moveTo(-8, -42);
  ctx.lineTo(-38 - pulse, -68 - pulse);
  ctx.lineTo(-22, -45);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawDanHengAura(ctx: CanvasRenderingContext2D, actionFrame: number): void {
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 3;
  const r = 24 + (actionFrame % 12) * 3;
  ctx.beginPath();
  ctx.arc(0, -40, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawFighterWeapons(
  ctx: CanvasRenderingContext2D,
  fighter: FighterState,
  def: FighterDef,
  leanX: number,
  yOff: number,
  bladeColor: string,
  globalFrame: number,
): void {
  const enhanced = fighter.enhancedFrames > 0;
  const coreColor = '#ffffff';

  if (def.id === 'firefly') {
    // Firefly's Dual Energy Blades (萤火双刃)
    if (fighter.action === 'attack' && fighter.currentMove) {
      const f = fighter.actionFrame;
      if (fighter.currentMove === 'light_1') {
        // Horizontal crescent slash
        drawGlowingBlade(ctx, 10 + leanX, -36 + yOff, 42, -0.15, bladeColor, coreColor);
        if (f >= 4 && f <= 10) {
          drawSlashArc(ctx, 14, -36 + yOff, 42, -1.0, 0.9, bladeColor, 6);
        }
      } else if (fighter.currentMove === 'light_2') {
        // Dual X-Slash
        drawGlowingBlade(ctx, 10 + leanX, -38 + yOff, 44, -0.45, bladeColor, coreColor);
        drawGlowingBlade(ctx, 10 + leanX, -32 + yOff, 44, 0.45, bladeColor, coreColor);
        if (f >= 5 && f <= 12) {
          drawSlashArc(ctx, 18, -36 + yOff, 46, -1.2, 1.1, bladeColor, 8);
          drawSlashArc(ctx, 14, -36 + yOff, 36, -0.8, 0.8, '#ffffff', 3);
        }
      } else if (fighter.currentMove === 'heavy') {
        // Long piercing thrust beam (重击·贯穿)
        drawGlowingBlade(ctx, 14 + leanX, -36 + yOff, 62, 0, bladeColor, coreColor);
        if (f >= 9 && f <= 17) {
          ctx.save();
          ctx.fillStyle = bladeColor;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          ctx.moveTo(16, -46 + yOff);
          ctx.lineTo(84, -36 + yOff);
          ctx.lineTo(16, -26 + yOff);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else if (fighter.currentMove === 'air_attack') {
        // Diving diagonal dual blade (空中击·落刃)
        drawGlowingBlade(ctx, 10 + leanX, -28 + yOff, 46, 0.72, bladeColor, coreColor);
        if (f >= 5) {
          drawSlashArc(ctx, 16, -24 + yOff, 38, -0.3, 1.4, bladeColor, 6);
        }
      } else if (fighter.currentMove === 'skill') {
        // Swirling Blazing Swoop fire cyclone (战技·飞火流萤)
        const spin = f * 0.65;
        drawGlowingBlade(ctx, 8 + leanX, -36 + yOff, 44, spin, bladeColor, coreColor);
        drawGlowingBlade(ctx, 8 + leanX, -36 + yOff, 44, spin + Math.PI, bladeColor, coreColor);
        if (f >= 7 && f <= 20) {
          ctx.save();
          ctx.strokeStyle = bladeColor;
          ctx.lineWidth = 5;
          ctx.globalAlpha = 0.82;
          ctx.beginPath();
          ctx.ellipse(22, -36 + yOff, 44, 20, -0.15, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(22, -36 + yOff, 34, 14, -0.15, 0, Math.PI * 1.4);
          ctx.stroke();
          ctx.restore();
        }
      } else if (fighter.currentMove === 'ultimate') {
        // Complete Combustion SAM mega-slash
        drawGlowingBlade(ctx, 12 + leanX, -40 + yOff, 68, -0.25, '#ff7a1f', '#fef08a');
        if (f >= 9 && f <= 24) {
          drawSlashArc(ctx, 22, -40 + yOff, 68, -1.4, 1.2, '#ff7a1f', 12);
          drawSlashArc(ctx, 22, -40 + yOff, 54, -1.2, 1.0, '#fef08a', 5);
        }
      }
    } else if (fighter.action === 'guard' || fighter.action === 'blockstun') {
      // Crossed dual blades guard pose matching 参考图.png!
      drawGlowingBlade(ctx, 6 + leanX, -36 + yOff, 30, -0.8, bladeColor, coreColor);
      drawGlowingBlade(ctx, 6 + leanX, -36 + yOff, 30, 0.8, bladeColor, coreColor);
    } else {
      // Combat ready / idle dual blades at sides
      const idleWave = Math.sin(globalFrame * 0.12) * 0.08;
      drawGlowingBlade(ctx, 10 + leanX, -32 + yOff, 30, 0.6 + idleWave, bladeColor, coreColor);
      drawGlowingBlade(ctx, -10 + leanX, -32 + yOff, 28, 2.5 - idleWave, bladeColor, coreColor);
    }
  } else {
    // Dan Heng's Cloud-Piercer Spear (击云长枪)
    if (fighter.action === 'attack' && fighter.currentMove) {
      const f = fighter.actionFrame;
      if (fighter.currentMove === 'light_1') {
        drawSpear(ctx, 4 + leanX, -36 + yOff, 64, 0, bladeColor);
        if (f >= 4 && f <= 9) {
          ctx.fillStyle = 'rgba(52, 211, 153, 0.55)';
          ctx.fillRect(28, -40 + yOff, 42, 8);
        }
      } else if (fighter.currentMove === 'light_2') {
        drawSpear(ctx, 2 + leanX, -34 + yOff, 68, -0.28, bladeColor);
        if (f >= 5 && f <= 11) {
          drawSlashArc(ctx, 18, -36 + yOff, 52, -1.1, 0.8, bladeColor, 7);
        }
      } else if (fighter.currentMove === 'heavy') {
        drawSpear(ctx, 10 + leanX, -36 + yOff, 82, 0, bladeColor);
        if (f >= 8 && f <= 16) {
          ctx.save();
          ctx.fillStyle = bladeColor;
          ctx.globalAlpha = 0.65;
          ctx.beginPath();
          ctx.moveTo(22, -45 + yOff);
          ctx.lineTo(96, -36 + yOff);
          ctx.lineTo(22, -27 + yOff);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else if (fighter.currentMove === 'air_attack') {
        drawSpear(ctx, 6 + leanX, -28 + yOff, 64, 0.68, bladeColor);
      } else if (fighter.currentMove === 'skill') {
        drawSpear(ctx, 8 + leanX, -38 + yOff, 66, -0.35, bladeColor);
        if (f >= 8 && f <= 16) {
          drawSlashArc(ctx, 20, -38 + yOff, 46, -1.2, 1.1, '#5eead4', 8);
        }
      } else if (fighter.currentMove === 'ultimate') {
        drawSpear(ctx, 14 + leanX, -38 + yOff, 92, 0, '#5eead4');
        if (f >= 8 && f <= 22) {
          drawSlashArc(ctx, 30, -38 + yOff, 64, -1.1, 1.1, '#34d399', 10);
        }
      }
    } else if (fighter.action === 'guard' || fighter.action === 'blockstun') {
      drawSpear(ctx, 10 + leanX, -34 + yOff, 54, -1.2, bladeColor);
    } else {
      const sway = Math.sin(globalFrame * 0.1) * 0.05;
      drawSpear(ctx, -4 + leanX, -34 + yOff, 58, 0.22 + sway, enhanced ? '#fde047' : bladeColor);
    }
  }
}

function drawGlowingBlade(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  angle: number,
  glowColor: string,
  coreColor: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // Outer energy aura
  ctx.fillStyle = glowColor;
  ctx.fillRect(0, -3, length, 6);
  // Bright blade core
  ctx.fillStyle = coreColor;
  ctx.fillRect(3, -1, length - 6, 2);
  // Hilt
  ctx.fillStyle = '#334155';
  ctx.fillRect(-5, -2, 6, 4);
  ctx.restore();
}

function drawSpear(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  angle: number,
  tipColor: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // Shaft
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-16, -2, length - 4, 4);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(-16, -1, length - 8, 1);
  // Crimson tassel near spearhead
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(length - 22, 2, 5, 5);
  // Glowing jade spear blade
  ctx.fillStyle = tipColor;
  ctx.beginPath();
  ctx.moveTo(length - 18, -4);
  ctx.lineTo(length + 4, 0);
  ctx.lineTo(length - 18, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(length - 14, -1, 12, 2);
  ctx.restore();
}

function drawSlashArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  startAng: number,
  endAng: number,
  color: string,
  width: number,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, startAng, endAng);
  ctx.stroke();
  ctx.restore();
}

function drawFallenPose(
  ctx: CanvasRenderingContext2D,
  def: FighterDef,
  flashWhite: boolean,
): void {
  const pal = def.palette;
  drawPixelRect(ctx, -28, -14, 52, 13, flashWhite ? '#ffffff' : pal.primary, '#0b101d');
  drawPixelRect(ctx, -34, -18, 18, 16, flashWhite ? '#ffffff' : pal.hair, '#0b101d');
  ctx.fillStyle = flashWhite ? '#ffffff' : pal.skin;
  ctx.fillRect(-28, -14, 10, 10);
}

function drawPixelRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  outline: string,
): void {
  ctx.fillStyle = outline;
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

/** Renders pixel-art projectiles (Dan Heng Wind Blade, Firefly SAM Fire Wave, etc.). */
export function renderProjectile(
  ctx: CanvasRenderingContext2D,
  proj: ProjectileState,
  camX: number,
  camY: number,
  globalFrame: number,
): void {
  const sx = Math.round(fromFixed(proj.x) - camX);
  const sy = Math.round(STAGE_FLOOR_SCREEN_Y - fromFixed(proj.y) - camY);
  const w = Math.round(fromFixed(proj.width));
  const h = Math.round(fromFixed(proj.height));

  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(proj.facing, 1);

  if (proj.visualKind === 'wind_blade') {
    // Crisp crescent Wind Blade wave!
    ctx.strokeStyle = proj.color;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(-6, 0, Math.round(h * 0.52), -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-4, 0, Math.round(h * 0.48), -Math.PI * 0.38, Math.PI * 0.38);
    ctx.stroke();
    // Trailing wind streaks
    ctx.fillStyle = 'rgba(94, 234, 212, 0.65)';
    ctx.fillRect(-w * 0.7, -8 + (globalFrame % 4), 14, 3);
    ctx.fillRect(-w * 0.6, 5 - (globalFrame % 4), 12, 3);
  } else if (proj.visualKind === 'fire_wave') {
    // Blazing SAM Fire Wave!
    ctx.fillStyle = '#ff7a1f';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 0);
    ctx.lineTo(-w * 0.45, -h * 0.5);
    ctx.lineTo(-w * 0.2, 0);
    ctx.lineTo(-w * 0.45, h * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(w * 0.32, 0);
    ctx.lineTo(-w * 0.25, -h * 0.3);
    ctx.lineTo(-w * 0.1, 0);
    ctx.lineTo(-w * 0.25, h * 0.3);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = proj.color;
    ctx.beginPath();
    ctx.arc(0, 0, Math.round(w * 0.45), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(2, 0, Math.round(w * 0.2), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
