import { ROUNDS_TO_WIN, SIM_FPS, VIEWPORT_HEIGHT, VIEWPORT_WIDTH } from '@engine/core/constants';
import type { FighterDef } from '@engine/types/fighter';
import type { FighterState, GameState } from '@engine/types/state';

/**
 * Honkai: Star Rail inspired pixel fighting HUD:
 * - HP bars with delayed white damage drain
 * - Toughness bar (韧性条) with WEAKNESS BROKEN flash
 * - Skill Points (战技点 SP) 5-star diamonds
 * - Ultimate Energy (终结技能量) gauge + READY indicator
 * - Round pips, Timer, Combo Counter, Super Flash Cut-in, and Match Banners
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
  ): void {
    const f0 = state.fighters[0];
    const f1 = state.fighters[1];

    // Smooth delayed white damage trail.
    for (let i = 0; i < 2; i++) {
      const f = state.fighters[i]!;
      if (this.delayedHp[i]! > f.hp) {
        this.delayedHp[i] = Math.max(f.hp, this.delayedHp[i]! - Math.max(2, (this.delayedHp[i]! - f.hp) * 0.08));
      } else {
        this.delayedHp[i] = f.hp;
      }
    }

    // 1. Top Player Bars (HP + Toughness + Round Wins + Enhanced Timer).
    this.drawTopFighterHud(ctx, f0, defs[0], this.delayedHp[0], true, state.frame);
    this.drawTopFighterHud(ctx, f1, defs[1], this.delayedHp[1], false, state.frame);

    // 2. Center Timer Box & Round label.
    this.drawCenterTimer(ctx, state);

    // 3. Bottom Resources (SP 战技点 + Ultimate Energy 终结技能量).
    this.drawBottomResources(ctx, f0, defs[0], true, state.frame);
    this.drawBottomResources(ctx, f1, defs[1], false, state.frame);

    // 4. Combo Counters.
    if (f1.comboCount >= 2) {
      this.drawComboCallout(ctx, 22, 102, f1.comboCount, f1.comboDamage, defs[0].palette.uiColor, 'left');
    }
    if (f0.comboCount >= 2) {
      this.drawComboCallout(ctx, VIEWPORT_WIDTH - 22, 102, f0.comboCount, f0.comboDamage, defs[1].palette.uiColor, 'right');
    }

    // 5. Super Flash Dramatic Cut-in Banner!
    if (state.superFlashFrames > 0 && state.superFlashOwner !== -1) {
      this.drawSuperFlashBanner(
        ctx,
        defs[state.superFlashOwner]!,
        state.superFlashMoveName,
        state.superFlashFrames,
      );
    }

    // 6. Center Phase Announcements (ROUND / FIGHT / KO / VICTORY).
    this.drawPhaseBanner(ctx, state, defs);
  }

  private drawTopFighterHud(
    ctx: CanvasRenderingContext2D,
    f: FighterState,
    def: FighterDef,
    delayedHp: number,
    isLeft: boolean,
    frame: number,
  ): void {
    const barW = 236;
    const barH = 14;
    const x = isLeft ? 20 : VIEWPORT_WIDTH - 20 - barW;
    const y = 24;

    // Nameplate & Element/Path badge
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = isLeft ? 'left' : 'right';
    ctx.fillStyle = '#090d16';
    const nameLabel = `${def.name} ${def.englishName}`;
    ctx.fillText(nameLabel, (isLeft ? x : x + barW) + 1, y - 5);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(nameLabel, isLeft ? x : x + barW, y - 6);

    // Round Win Pips next to center
    for (let r = 0; r < ROUNDS_TO_WIN; r++) {
      const pipX = isLeft ? x + barW - 8 - r * 12 : x + 8 + r * 12;
      const pipY = y - 9;
      const won = r < f.roundsWon;
      ctx.fillStyle = won ? '#fde047' : '#334155';
      ctx.beginPath();
      ctx.moveTo(pipX, pipY - 4);
      ctx.lineTo(pipX + 4, pipY);
      ctx.lineTo(pipX, pipY + 4);
      ctx.lineTo(pipX - 4, pipY);
      ctx.closePath();
      ctx.fill();
    }

    // HP Bar Frame
    ctx.fillStyle = '#09101f';
    ctx.fillRect(x - 2, y - 2, barW + 4, barH + 4);
    ctx.strokeStyle = f.enhancedFrames > 0 ? '#ff7a1f' : '#475569';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 1.5, y - 1.5, barW + 3, barH + 3);

    // HP background
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x, y, barW, barH);

    // Delayed damage white/red bar
    const delayRatio = Math.max(0, Math.min(1, delayedHp / f.maxHp));
    const hpRatio = Math.max(0, Math.min(1, f.hp / f.maxHp));
    const delayW = Math.round(barW * delayRatio);
    const hpW = Math.round(barW * hpRatio);

    ctx.fillStyle = '#fca5a5';
    if (isLeft) {
      ctx.fillRect(x + barW - delayW, y, delayW, barH);
    } else {
      ctx.fillRect(x, y, delayW, barH);
    }

    // Main HP gradient
    const hpGrad = ctx.createLinearGradient(x, y, x + barW, y);
    if (hpRatio < 0.25) {
      hpGrad.addColorStop(0, '#ef4444');
      hpGrad.addColorStop(1, '#f97316');
    } else {
      hpGrad.addColorStop(0, def.palette.uiColor);
      hpGrad.addColorStop(1, '#38bdf8');
    }
    ctx.fillStyle = hpGrad;
    if (isLeft) {
      ctx.fillRect(x + barW - hpW, y, hpW, barH);
    } else {
      ctx.fillRect(x, y, hpW, barH);
    }

    // HP top highlight stripe
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x, y, barW, 3);

    // --- TOUGHNESS BAR (韧性条) directly under HP! ---
    const ty = y + barH + 4;
    const th = 5;
    ctx.fillStyle = '#09101f';
    ctx.fillRect(x - 1, ty - 1, barW + 2, th + 2);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x, ty, barW, th);

    const toughRatio = Math.max(0, Math.min(1, f.toughness / f.maxToughness));
    const toughW = Math.round(barW * toughRatio);
    if (f.action === 'weakness_broken') {
      ctx.fillStyle = frame % 8 < 4 ? '#fde047' : '#ef4444';
      ctx.fillRect(x, ty, barW, th);
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = isLeft ? 'left' : 'right';
      ctx.fillStyle = '#fde047';
      ctx.fillText('WEAKNESS BROKEN!', isLeft ? x : x + barW, ty + 14);
    } else {
      ctx.fillStyle = '#e2e8f0';
      if (isLeft) {
        ctx.fillRect(x + barW - toughW, ty, toughW, th);
      } else {
        ctx.fillRect(x, ty, toughW, th);
      }
    }

    // --- ENHANCED / INSTALL BAR (Firefly Complete Combustion SAM!) ---
    if (f.enhancedFrames > 0) {
      const ey = ty + 9;
      const ew = Math.round((barW * Math.min(600, f.enhancedFrames)) / 600);
      ctx.fillStyle = '#431407';
      ctx.fillRect(x, ey, barW, 4);
      ctx.fillStyle = '#ff7a1f';
      ctx.fillRect(isLeft ? x : x + barW - ew, ey, ew, 4);
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = isLeft ? 'left' : 'right';
      ctx.fillStyle = '#fdba74';
      ctx.fillText(def.enhancedFormName ?? 'ENHANCED', isLeft ? x : x + barW, ey + 12);
    }
  }

  private drawCenterTimer(ctx: CanvasRenderingContext2D, state: Readonly<GameState>): void {
    const cx = VIEWPORT_WIDTH / 2;
    const y = 12;

    // Hex-inspired dark badge
    ctx.fillStyle = '#0b1326';
    ctx.fillRect(cx - 24, y, 48, 32);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - 24, y, 48, 32);

    const seconds = Math.ceil(state.roundTimerFrames / SIM_FPS);
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = seconds <= 15 && !state.trainingMode ? '#f87171' : '#fef3c7';
    ctx.fillText(state.trainingMode ? '∞' : String(seconds).padStart(2, '0'), cx, y + 22);

    ctx.font = 'bold 8px monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      state.trainingMode ? 'TRAINING' : `ROUND ${state.roundNumber}`,
      cx,
      y + 42,
    );
  }

  private drawBottomResources(
    ctx: CanvasRenderingContext2D,
    f: FighterState,
    def: FighterDef,
    isLeft: boolean,
    frame: number,
  ): void {
    const baseY = VIEWPORT_HEIGHT - 28;
    const barW = 166;
    const x = isLeft ? 20 : VIEWPORT_WIDTH - 20 - barW;

    // 1. Skill Points (战技点 SP — 5 HSR 4-point diamonds!)
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = isLeft ? 'left' : 'right';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('SP 战技点', isLeft ? x : x + barW, baseY - 12);

    for (let i = 0; i < f.maxSp; i++) {
      const dx = isLeft ? x + 56 + i * 16 : x + barW - 56 - i * 16;
      const dy = baseY - 15;
      const filled = i < f.sp;
      ctx.fillStyle = filled ? '#fde047' : '#1e293b';
      ctx.strokeStyle = filled ? '#fef9c3' : '#475569';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(dx, dy - 6);
      ctx.lineTo(dx + 5, dy);
      ctx.lineTo(dx, dy + 6);
      ctx.lineTo(dx - 5, dy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 2. Ultimate Energy Bar (终结技能量 0..100%)
    const ultReady = f.energy >= f.maxEnergy;
    const pulse = ultReady && frame % 16 < 8;

    ctx.fillStyle = '#09101f';
    ctx.fillRect(x - 2, baseY - 2, barW + 4, 14);
    ctx.strokeStyle = ultReady ? (pulse ? '#fef08a' : '#fbbf24') : '#475569';
    ctx.lineWidth = ultReady ? 1.5 : 1;
    ctx.strokeRect(x - 1.5, baseY - 1.5, barW + 3, 13);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x, baseY, barW, 10);

    const fillW = Math.round((barW * f.energy) / f.maxEnergy);
    ctx.fillStyle = ultReady ? '#fbbf24' : def.palette.uiColor;
    if (isLeft) {
      ctx.fillRect(x, baseY, fillW, 10);
    } else {
      ctx.fillRect(x + barW - fillW, baseY, fillW, 10);
    }

    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = ultReady ? '#090d16' : '#f8fafc';
    const ultLabel = ultReady
      ? `终结技 READY! [${isLeft ? 'U' : '4/;'}]`
      : `终结技能量 ${f.energy}%`;
    ctx.fillText(ultLabel, x + barW / 2, baseY + 8);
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
    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = '#090d16';
    ctx.fillText(`${hits} HITS!`, x + 2, y + 2);
    ctx.fillStyle = color;
    ctx.fillText(`${hits} HITS!`, x, y);

    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(`${damage} DMG`, x, y + 13);
    ctx.restore();
  }

  private drawSuperFlashBanner(
    ctx: CanvasRenderingContext2D,
    def: FighterDef,
    moveName: string,
    remainingFrames: number,
  ): void {
    const cy = VIEWPORT_HEIGHT * 0.44;
    const slide = Math.min(1, (28 - remainingFrames) / 6);
    const bandH = Math.round(54 * slide);

    ctx.save();
    // Speed lines
    ctx.fillStyle = 'rgba(8, 12, 24, 0.86)';
    ctx.fillRect(0, cy - bandH / 2, VIEWPORT_WIDTH, bandH);
    ctx.fillStyle = def.palette.enhancedGlow;
    ctx.fillRect(0, cy - bandH / 2, VIEWPORT_WIDTH, 3);
    ctx.fillRect(0, cy + bandH / 2 - 3, VIEWPORT_WIDTH, 3);

    if (slide >= 0.7) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 10px monospace';
      ctx.fillStyle = def.palette.uiColor;
      ctx.fillText(`ULTIMATE // ${def.englishName} · ${def.title}`, VIEWPORT_WIDTH / 2, cy - 8);

      ctx.font = 'bold 20px monospace';
      ctx.fillStyle = '#090d16';
      ctx.fillText(moveName, VIEWPORT_WIDTH / 2 + 2, cy + 16);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(moveName, VIEWPORT_WIDTH / 2, cy + 14);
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
      if (state.phaseTimer > 22) {
        title = `ROUND ${state.roundNumber}`;
        subtitle = 'READY...';
        color = '#e2e8f0';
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
      subtitle = '按 [R] 键立即开启下一局';
      color = '#fde047';
    }

    if (!title) return;

    const cx = VIEWPORT_WIDTH / 2;
    const cy = VIEWPORT_HEIGHT * 0.46;

    ctx.save();
    ctx.fillStyle = 'rgba(7, 11, 22, 0.72)';
    ctx.fillRect(cx - 150, cy - 28, 300, 56);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - 150, cy - 28, 300, 56);

    ctx.textAlign = 'center';
    ctx.font = 'bold 24px monospace';
    ctx.fillStyle = '#090d16';
    ctx.fillText(title, cx + 2, cy + 4);
    ctx.fillStyle = color;
    ctx.fillText(title, cx, cy + 2);

    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(subtitle, cx, cy + 20);
    ctx.restore();
  }
}
