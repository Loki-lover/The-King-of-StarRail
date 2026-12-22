import { ROUNDS_TO_WIN, SIM_FPS, VIEWPORT_HEIGHT, VIEWPORT_WIDTH } from '@engine/core/constants';
import type { ElementType, FighterDef } from '@engine/types/fighter';
import type { FighterState, GameState } from '@engine/types/state';
import type { SpriteRegistry } from './spriteRegistry';

const ELEMENT_META: Record<ElementType, { label: string; color: string }> = {
  fire: { label: '火', color: '#ff6b35' },
  wind: { label: '风', color: '#34d399' },
  physical: { label: '物', color: '#cbd5e1' },
  ice: { label: '冰', color: '#60a5fa' },
  lightning: { label: '雷', color: '#c084fc' },
  quantum: { label: '量', color: '#818cf8' },
  imaginary: { label: '虚', color: '#fbbf24' },
};

/**
 * Completely redesigned Honkai: Star Rail × Arcade Pixel Fighting HUD:
 * - Chamfered metallic portrait frames displaying real hi-bit pixel portraits
 * - Skewed chamfered HP bars with white delayed damage trail & scanline ticks
 * - Segmented crystal Toughness gauge (韧性条) with WEAKNESS BROKEN crack alert
 * - Circular Star Rail Ultimate Medallions (终结技圆环) & 4-point SP star deck
 * - Cinematic Super Flash Cut-in with sliding pixel portrait
 */
export class HudRenderer {
  private readonly delayedHp: [number, number] = [1000, 1000];

  reset(p1MaxHp: number, p2MaxHp: number): void {
    this.delayedHp[0] = p1MaxHp;
    this.delayedHp[1] = p2MaxHp;
  }

  render(
    ctx: CanvasRenderingContext2D,
    state: Readonly<GameState>,
    defs: readonly [FighterDef, FighterDef],
    sprites: SpriteRegistry,
  ): void {
    const f0 = state.fighters[0];
    const f1 = state.fighters[1];

    for (let i = 0; i < 2; i++) {
      const f = state.fighters[i]!;
      if (this.delayedHp[i]! > f.hp) {
        this.delayedHp[i] = Math.max(
          f.hp,
          this.delayedHp[i]! - Math.max(2, (this.delayedHp[i]! - f.hp) * 0.085),
        );
      } else {
        this.delayedHp[i] = f.hp;
      }
    }

    // 1. Top Fighter Plates (Portrait + Chamfered HP + Toughness + Round Diamonds).
    this.drawTopFighterHud(ctx, f0, defs[0], sprites.getPortrait(defs[0].id), this.delayedHp[0], true, state.frame);
    this.drawTopFighterHud(ctx, f1, defs[1], sprites.getPortrait(defs[1].id), this.delayedHp[1], false, state.frame);

    // 2. Center Astral Timer Emblem.
    this.drawCenterTimer(ctx, state);

    // 3. Bottom Combat Deck (SP Diamonds + Circular Star Rail Ultimate Medallion).
    this.drawBottomDeck(ctx, f0, defs[0], true, state.frame);
    this.drawBottomDeck(ctx, f1, defs[1], false, state.frame);

    // 4. Combo Callouts.
    if (f1.comboCount >= 2) {
      this.drawComboCallout(ctx, 18, 106, f1.comboCount, f1.comboDamage, defs[0].palette.uiColor, 'left');
    }
    if (f0.comboCount >= 2) {
      this.drawComboCallout(ctx, VIEWPORT_WIDTH - 18, 106, f0.comboCount, f0.comboDamage, defs[1].palette.uiColor, 'right');
    }

    // 5. Super Flash Cut-in featuring real pixel portrait!
    if (state.superFlashFrames > 0 && state.superFlashOwner !== -1) {
      const ownerDef = defs[state.superFlashOwner]!;
      this.drawSuperFlashCutIn(
        ctx,
        ownerDef,
        sprites.getPortrait(ownerDef.id),
        state.superFlashMoveName,
        state.superFlashFrames,
        state.superFlashOwner === 0,
      );
    }

    // 6. Phase Banners (ROUND / FIGHT / KO / WINS).
    this.drawPhaseBanner(ctx, state, defs);
  }

  private drawTopFighterHud(
    ctx: CanvasRenderingContext2D,
    f: FighterState,
    def: FighterDef,
    portrait: HTMLImageElement | null,
    delayedHp: number,
    isLeft: boolean,
    frame: number,
  ): void {
    const portSize = 42;
    const portX = isLeft ? 10 : VIEWPORT_WIDTH - 10 - portSize;
    const portY = 8;

    const barW = 224;
    const barH = 14;
    const barX = isLeft ? portX + portSize + 5 : portX - 5 - barW;
    const barY = 21;

    const enhanced = f.enhancedFrames > 0;
    const hitFlash = f.action === 'hitstun' && f.actionFrame < 6;
    const elem = ELEMENT_META[def.element];

    // --- 1. Chamfered Portrait Frame ---
    ctx.save();
    drawChamferRect(ctx, portX - 2, portY - 2, portSize + 4, portSize + 4, 6);
    ctx.fillStyle = '#091020';
    ctx.fill();
    ctx.strokeStyle = hitFlash ? '#fb7185' : enhanced ? '#ff7a1f' : '#e6c27a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Clip portrait inside chamfer box
    ctx.save();
    drawChamferRect(ctx, portX, portY, portSize, portSize, 5);
    ctx.clip();
    if (portrait) {
      ctx.imageSmoothingEnabled = false;
      if (isLeft) {
        ctx.drawImage(portrait, portX, portY, portSize, portSize);
      } else {
        ctx.translate(portX + portSize, portY);
        ctx.scale(-1, 1);
        ctx.drawImage(portrait, 0, 0, portSize, portSize);
      }
    } else {
      ctx.fillStyle = '#15223d';
      ctx.fillRect(portX, portY, portSize, portSize);
    }
    if (hitFlash) {
      ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
      ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
    }
    ctx.restore();

    // Element diamond crest on bottom corner of portrait!
    const badgeX = isLeft ? portX + portSize - 2 : portX + 2;
    const badgeY = portY + portSize - 2;
    ctx.fillStyle = '#091020';
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = elem.color;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = elem.color;
    ctx.fillText(elem.label, badgeX, badgeY + 3);
    ctx.restore();

    // --- 2. Nameplate, Numeric HP & Round Win Gems ---
    ctx.save();
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = isLeft ? 'left' : 'right';
    const nameX = isLeft ? barX + 2 : barX + barW - 2;
    ctx.fillStyle = '#070b15';
    ctx.fillText(`${def.name} ${def.englishName}`, nameX + 1, barY - 4);
    ctx.fillStyle = enhanced ? '#fdba74' : '#f8fafc';
    ctx.fillText(`${def.name} ${def.englishName}`, nameX, barY - 5);

    // Round Win Diamonds near center
    for (let r = 0; r < ROUNDS_TO_WIN; r++) {
      const pipX = isLeft ? barX + barW - 8 - r * 13 : barX + 8 + r * 13;
      const pipY = barY - 8;
      const won = r < f.roundsWon;
      ctx.fillStyle = won ? '#fbbf24' : '#1e293b';
      ctx.strokeStyle = won ? '#fef08a' : '#64748b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pipX, pipY - 4);
      ctx.lineTo(pipX + 4, pipY);
      ctx.lineTo(pipX, pipY + 4);
      ctx.lineTo(pipX - 4, pipY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // --- 3. Skewed Chamfered HP Bar ---
    const skew = isLeft ? -6 : 6;
    drawSkewBar(ctx, barX - 2, barY - 2, barW + 4, barH + 4, skew);
    ctx.fillStyle = '#070c18';
    ctx.fill();
    ctx.strokeStyle = enhanced ? '#ff7a1f' : '#c9a66b';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.save();
    drawSkewBar(ctx, barX, barY, barW, barH, skew);
    ctx.clip();

    // Dark recessed track
    ctx.fillStyle = '#131d33';
    ctx.fillRect(barX - 8, barY, barW + 16, barH);

    const delayRatio = Math.max(0, Math.min(1, delayedHp / f.maxHp));
    const hpRatio = Math.max(0, Math.min(1, f.hp / f.maxHp));
    const delayW = Math.round(barW * delayRatio);
    const hpW = Math.round(barW * hpRatio);

    // Delayed white-rose damage drain
    ctx.fillStyle = '#fda4af';
    if (isLeft) {
      ctx.fillRect(barX + barW - delayW, barY, delayW, barH);
    } else {
      ctx.fillRect(barX, barY, delayW, barH);
    }

    // Active HP metallic gradient
    const hpGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
    if (hpRatio < 0.25) {
      hpGrad.addColorStop(0, '#dc2626');
      hpGrad.addColorStop(1, '#fb923c');
    } else if (isLeft) {
      hpGrad.addColorStop(0, '#0ea5e9');
      hpGrad.addColorStop(0.55, def.palette.uiColor);
      hpGrad.addColorStop(1, '#a7f3d0');
    } else {
      hpGrad.addColorStop(0, '#a7f3d0');
      hpGrad.addColorStop(0.45, def.palette.uiColor);
      hpGrad.addColorStop(1, '#0ea5e9');
    }
    ctx.fillStyle = hpGrad;
    if (isLeft) {
      ctx.fillRect(barX + barW - hpW, barY, hpW, barH);
    } else {
      ctx.fillRect(barX, barY, hpW, barH);
    }

    // Gloss highlight & subtle segment ticks
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    ctx.fillRect(barX - 6, barY, barW + 12, 3);
    ctx.fillStyle = 'rgba(7, 12, 24, 0.28)';
    for (let s = 1; s < 5; s++) {
      ctx.fillRect(barX + Math.round((barW * s) / 5), barY, 1, barH);
    }
    ctx.restore();

    // Numeric HP micro readout on outer edge with crisp dark shadow
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = isLeft ? 'left' : 'right';
    const hpTextX = isLeft ? barX + 5 : barX + barW - 5;
    ctx.fillStyle = '#070b15';
    ctx.fillText(`${f.hp}`, hpTextX + 1, barY + 11);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${f.hp}`, hpTextX, barY + 10);

    // --- 4. Crystal Toughness Bar (韧性条) ---
    const ty = barY + barH + 4;
    const th = 5;
    ctx.fillStyle = '#070c18';
    ctx.fillRect(barX - 1, ty - 1, barW + 2, th + 2);
    ctx.fillStyle = '#1a2540';
    ctx.fillRect(barX, ty, barW, th);

    const toughRatio = Math.max(0, Math.min(1, f.toughness / f.maxToughness));
    const toughW = Math.round(barW * toughRatio);
    if (f.action === 'weakness_broken') {
      ctx.fillStyle = frame % 8 < 4 ? '#fde047' : '#ef4444';
      ctx.fillRect(barX, ty, barW, th);
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = isLeft ? 'left' : 'right';
      ctx.fillStyle = '#fde047';
      ctx.fillText('◆ WEAKNESS BROKEN! ◆', isLeft ? barX : barX + barW, ty + 14);
    } else {
      ctx.fillStyle = '#f1f5f9';
      if (isLeft) {
        ctx.fillRect(barX + barW - toughW, ty, toughW, th);
      } else {
        ctx.fillRect(barX, ty, toughW, th);
      }
      // Subtle crystal notch ticks
      ctx.fillStyle = '#0b1326';
      for (let t = 1; t < 4; t++) {
        ctx.fillRect(barX + Math.round((barW * t) / 4), ty, 1, th);
      }
    }

    // --- 5. Enhanced Install Gauge (Firefly Complete Combustion SAM) ---
    if (enhanced) {
      const ey = ty + 8;
      const ew = Math.round((barW * Math.min(600, f.enhancedFrames)) / 600);
      ctx.fillStyle = '#2d0e05';
      ctx.fillRect(barX, ey, barW, 4);
      ctx.fillStyle = frame % 6 < 3 ? '#ff7a1f' : '#fde047';
      ctx.fillRect(isLeft ? barX : barX + barW - ew, ey, ew, 4);
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = isLeft ? 'left' : 'right';
      ctx.fillStyle = '#fdba74';
      ctx.fillText(`🔥 ${def.enhancedFormName ?? 'ENHANCED'}`, isLeft ? barX : barX + barW, ey + 13);
    }

    ctx.restore();
  }

  private drawCenterTimer(ctx: CanvasRenderingContext2D, state: Readonly<GameState>): void {
    const cx = VIEWPORT_WIDTH / 2;
    const y = 7;

    ctx.save();
    // Octagonal Astral Crest
    ctx.beginPath();
    ctx.moveTo(cx - 20, y);
    ctx.lineTo(cx + 20, y);
    ctx.lineTo(cx + 27, y + 7);
    ctx.lineTo(cx + 27, y + 29);
    ctx.lineTo(cx + 20, y + 36);
    ctx.lineTo(cx - 20, y + 36);
    ctx.lineTo(cx - 27, y + 29);
    ctx.lineTo(cx - 27, y + 7);
    ctx.closePath();
    ctx.fillStyle = 'rgba(8, 13, 28, 0.92)';
    ctx.fill();
    ctx.strokeStyle = '#e6c27a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const seconds = Math.ceil(state.roundTimerFrames / SIM_FPS);
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = seconds <= 15 && !state.trainingMode ? '#fb7185' : '#fef3c7';
    ctx.fillText(state.trainingMode ? '∞' : String(seconds).padStart(2, '0'), cx, y + 23);

    // Round pill below timer
    ctx.fillStyle = 'rgba(10, 17, 34, 0.85)';
    ctx.fillRect(cx - 24, y + 38, 48, 11);
    ctx.font = 'bold 7px monospace';
    ctx.fillStyle = '#e6c27a';
    ctx.fillText(state.trainingMode ? 'TRAINING' : `ROUND ${state.roundNumber}`, cx, y + 46);
    ctx.restore();
  }

  private drawBottomDeck(
    ctx: CanvasRenderingContext2D,
    f: FighterState,
    def: FighterDef,
    isLeft: boolean,
    frame: number,
  ): void {
    const ultReady = f.energy >= f.maxEnergy;
    const orbR = 17;
    const orbX = isLeft ? 28 : VIEWPORT_WIDTH - 28;
    const orbY = VIEWPORT_HEIGHT - 24;

    ctx.save();

    // --- 1. Circular Honkai: Star Rail Ultimate Medallion! ---
    if (ultReady) {
      const glowR = orbR + 3 + Math.sin(frame * 0.2) * 2;
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(orbX, orbY, glowR, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(8, 13, 28, 0.9)';
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbR, 0, Math.PI * 2);
    ctx.fill();

    // Radial progress arc
    const startAng = -Math.PI / 2;
    const endAng = startAng + (Math.PI * 2 * f.energy) / f.maxEnergy;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbR - 2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = ultReady ? '#fde047' : def.palette.uiColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbR - 2, startAng, endAng);
    ctx.stroke();

    // Inner medallion text
    ctx.textAlign = 'center';
    if (ultReady) {
      ctx.font = 'bold 8px monospace';
      ctx.fillStyle = '#fde047';
      ctx.fillText('ULT', orbX, orbY - 1);
      ctx.font = 'bold 7px monospace';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(isLeft ? '[U]' : '[4]', orbX, orbY + 8);
    } else {
      ctx.font = 'bold 9px monospace';
      ctx.fillStyle = '#070b15';
      ctx.fillText(`${f.energy}%`, orbX + 1, orbY + 4);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(`${f.energy}%`, orbX, orbY + 3);
    }

    // --- 2. Skill Points (战技点 SP) Chamfered Pill Deck ---
    const deckW = 132;
    const deckH = 22;
    const deckX = isLeft ? orbX + orbR + 6 : orbX - orbR - 6 - deckW;
    const deckY = VIEWPORT_HEIGHT - 34;

    drawChamferRect(ctx, deckX, deckY, deckW, deckH, 5);
    ctx.fillStyle = 'rgba(8, 14, 28, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 194, 122, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = 'bold 8px monospace';
    ctx.textAlign = isLeft ? 'left' : 'right';
    ctx.fillStyle = '#e6c27a';
    ctx.fillText('SP', isLeft ? deckX + 7 : deckX + deckW - 7, deckY + 14);

    // 5 luminous 4-point Star Rail SP stars!
    for (let i = 0; i < f.maxSp; i++) {
      const sx = isLeft ? deckX + 30 + i * 19 : deckX + deckW - 30 - i * 19;
      const sy = deckY + 11;
      const filled = i < f.sp;
      drawFourPointStar(ctx, sx, sy, filled ? 6.5 : 5, filled ? '#fde047' : '#1e293b', filled ? '#fef9c3' : '#475569');
    }

    // Tiny Air Mobility Indicator dots (Double Jump + Air Dash pips!)
    const mobY = deckY - 6;
    const mobX = isLeft ? deckX + 4 : deckX + deckW - 44;
    ctx.fillStyle = f.airJumpsRemaining > 0 ? '#67e8f9' : '#334155';
    ctx.fillRect(mobX, mobY, 16, 3);
    ctx.fillStyle = f.airDashesRemaining > 0 ? '#4ef2c8' : '#334155';
    ctx.fillRect(mobX + 20, mobY, 16, 3);

    ctx.restore();
  }

  private drawComboCallout(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    hits: number,
    damage: number,
    color: string,
    align: 'left' | 'right',
  ): void {
    ctx.save();
    ctx.textAlign = align;
    ctx.font = 'italic bold 20px monospace';
    ctx.fillStyle = '#070b15';
    ctx.fillText(`${hits} HITS!`, x + 2, y + 2);
    ctx.fillStyle = color;
    ctx.fillText(`${hits} HITS!`, x, y);

    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(`${damage} DAMAGE`, x, y + 13);
    ctx.restore();
  }

  private drawSuperFlashCutIn(
    ctx: CanvasRenderingContext2D,
    def: FighterDef,
    portrait: HTMLImageElement | null,
    moveName: string,
    remainingFrames: number,
    fromLeft: boolean,
  ): void {
    const cy = VIEWPORT_HEIGHT * 0.48;
    const slide = Math.min(1, (28 - remainingFrames) / 6);
    const bandH = Math.round(78 * slide);

    ctx.save();
    // Dramatic dark diagonal astral band
    ctx.fillStyle = 'rgba(6, 10, 22, 0.9)';
    ctx.fillRect(0, cy - bandH / 2, VIEWPORT_WIDTH, bandH);

    // Glowing gold & element trim rails
    ctx.fillStyle = def.palette.enhancedGlow;
    ctx.fillRect(0, cy - bandH / 2, VIEWPORT_WIDTH, 3);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(0, cy + bandH / 2 - 3, VIEWPORT_WIDTH, 3);

    // Speed streaks inside band
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    for (let i = 0; i < 6; i++) {
      const ly = cy - bandH / 2 + 10 + i * 11;
      ctx.fillRect(((remainingFrames * 28 + i * 97) % VIEWPORT_WIDTH) - 80, ly, 110, 2);
    }

    if (slide >= 0.65) {
      // Real Hi-Bit Pixel Portrait Cut-In!
      const pSize = 72;
      const slideOffset = Math.round((1 - slide) * 80);
      const px = fromLeft ? 48 - slideOffset : VIEWPORT_WIDTH - 48 - pSize + slideOffset;
      const py = cy - pSize / 2;

      if (portrait) {
        ctx.save();
        drawChamferRect(ctx, px, py, pSize, pSize, 8);
        ctx.clip();
        ctx.imageSmoothingEnabled = false;
        if (fromLeft) {
          ctx.drawImage(portrait, px, py, pSize, pSize);
        } else {
          ctx.translate(px + pSize, py);
          ctx.scale(-1, 1);
          ctx.drawImage(portrait, 0, 0, pSize, pSize);
        }
        ctx.restore();

        drawChamferRect(ctx, px, py, pSize, pSize, 8);
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      const textX = fromLeft ? 136 : VIEWPORT_WIDTH - 136;
      ctx.textAlign = fromLeft ? 'left' : 'right';
      ctx.font = 'bold 10px monospace';
      ctx.fillStyle = def.palette.uiColor;
      ctx.fillText(`ULTIMATE RESONANCE // ${def.englishName}`, textX, cy - 11);

      ctx.font = 'bold 22px monospace';
      ctx.fillStyle = '#070b15';
      ctx.fillText(moveName, textX + 2, cy + 16);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(moveName, textX, cy + 14);
    }

    ctx.restore();
  }

  private drawPhaseBanner(
    ctx: CanvasRenderingContext2D,
    state: Readonly<GameState>,
    defs: readonly [FighterDef, FighterDef],
  ): void {
    let title = '';
    let subtitle = '';
    let color = '#fef08a';

    if (state.phase === 'intro') {
      if (state.phaseTimer > 20) {
        title = `ROUND ${state.roundNumber}`;
        subtitle = 'STAR RAIL DUEL · READY';
        color = '#e6c27a';
      } else {
        title = 'FIGHT!';
        subtitle = '星穹对决开始';
        color = '#4ef2c8';
      }
    } else if (state.phase === 'round_over') {
      title = state.roundTimerFrames <= 0 ? 'TIME OVER' : 'K.O.!';
      const p0Ko = state.fighters[0].hp <= 0;
      const p1Ko = state.fighters[1].hp <= 0;
      subtitle =
        p0Ko && p1Ko
          ? 'DOUBLE K.O.'
          : p1Ko
            ? `${defs[0].name} ROUND WIN`
            : `${defs[1].name} ROUND WIN`;
      color = '#fb7185';
    } else if (state.phase === 'match_over') {
      const winnerDef = state.winner === 0 ? defs[0] : defs[1];
      title = `${winnerDef.name} WINS!`;
      subtitle = '按 [R] 立即重开 · 按 [TAB] 切换角色与舞台';
      color = '#fde047';
    }

    if (!title) return;

    const cx = VIEWPORT_WIDTH / 2;
    const cy = VIEWPORT_HEIGHT * 0.47;

    ctx.save();
    drawChamferRect(ctx, cx - 156, cy - 30, 312, 60, 10);
    ctx.fillStyle = 'rgba(7, 11, 22, 0.84)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = 'bold 24px monospace';
    ctx.fillStyle = '#070b15';
    ctx.fillText(title, cx + 2, cy + 4);
    ctx.fillStyle = color;
    ctx.fillText(title, cx, cy + 2);

    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(subtitle, cx, cy + 20);
    ctx.restore();
  }
}

function drawChamferRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w - cut, y);
  ctx.lineTo(x + w, y + cut);
  ctx.lineTo(x + w, y + h - cut);
  ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x + cut, y + h);
  ctx.lineTo(x, y + h - cut);
  ctx.lineTo(x, y + cut);
  ctx.closePath();
}

function drawSkewBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  skew: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + skew, y);
  ctx.lineTo(x + w + skew, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  stroke: string,
): void {
  const inner = r * 0.38;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : inner;
    const ang = (i * Math.PI) / 4 - Math.PI / 2;
    const px = cx + Math.cos(ang) * rad;
    const py = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 0.9;
  ctx.stroke();
}
