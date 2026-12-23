import { ROUNDS_TO_WIN, SIM_FPS, VIEWPORT_HEIGHT, VIEWPORT_WIDTH } from '@engine/core/constants';
import { fromFixed, toFixed } from '@engine/math/fixed';
import type { ElementType, FighterDef } from '@engine/types/fighter';
import { getStageZoneAt, type StageDef } from '@engine/types/stage';
import type { FighterState, GameState } from '@engine/types/state';
import type { FightingCamera } from './camera';
import type { SpriteRegistry } from './spriteRegistry';

const UI_FONT = '"Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
const NUM_FONT = '"Segoe UI", "DIN Alternate", ui-sans-serif, system-ui, sans-serif';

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
 * Renders the Honkai: Star Rail fighting HUD onto the native HiDPI `#hud-canvas` overlay.
 * Because this runs on a full-resolution anti-aliased canvas scaled from 640x360 virtual coordinates,
 * every Chinese/English label, HP counter, combo callout, and Ultimate banner is razor-sharp HD
 * while keeping the pixel-art character portraits crisp!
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
    stage: StageDef,
    camera: FightingCamera,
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

    this.drawTopFighterHud(ctx, f0, defs[0], sprites.getPortrait(defs[0].id), this.delayedHp[0], true, state.frame);
    this.drawTopFighterHud(ctx, f1, defs[1], sprites.getPortrait(defs[1].id), this.delayedHp[1], false, state.frame);
    this.drawCenterTimer(ctx, state);
    this.drawBottomDeck(ctx, f0, defs[0], true, state.frame);
    this.drawBottomDeck(ctx, f1, defs[1], false, state.frame);
    this.drawStageMinimap(ctx, state, stage, camera);

    if (f1.comboCount >= 2) {
      this.drawComboCallout(ctx, 18, 108, f1.comboCount, f1.comboDamage, defs[0].palette.uiColor, 'left');
    }
    if (f0.comboCount >= 2) {
      this.drawComboCallout(ctx, VIEWPORT_WIDTH - 18, 108, f0.comboCount, f0.comboDamage, defs[1].palette.uiColor, 'right');
    }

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
    const portSize = 44;
    const portX = isLeft ? 10 : VIEWPORT_WIDTH - 10 - portSize;
    const portY = 8;

    const barW = 222;
    const barH = 14;
    const barX = isLeft ? portX + portSize + 6 : portX - 6 - barW;
    const barY = 23;

    const enhanced = f.enhancedFrames > 0;
    const hitFlash = f.action === 'hitstun' && f.actionFrame < 6;
    const elem = ELEMENT_META[def.element];

    // --- 1. Chamfered Portrait Frame (pixel-crisp portrait inside HD metallic border) ---
    ctx.save();
    drawChamferRect(ctx, portX - 2, portY - 2, portSize + 4, portSize + 4, 6);
    ctx.fillStyle = '#091020';
    ctx.fill();
    ctx.strokeStyle = hitFlash ? '#fb7185' : enhanced ? '#ff7a1f' : '#e6c27a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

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
      ctx.imageSmoothingEnabled = true;
    } else {
      ctx.fillStyle = '#15223d';
      ctx.fillRect(portX, portY, portSize, portSize);
    }
    if (hitFlash) {
      ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
      ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
    }
    ctx.restore();

    // Crisp HD Element Crest
    const badgeX = isLeft ? portX + portSize - 2 : portX + 2;
    const badgeY = portY + portSize - 2;
    ctx.fillStyle = '#091020';
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = elem.color;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.font = `700 8.5px ${UI_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = elem.color;
    ctx.fillText(elem.label, badgeX, badgeY + 0.5);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();

    // --- 2. Crisp HD Nameplate & Round Win Diamonds ---
    ctx.save();
    ctx.font = `700 10.5px ${UI_FONT}`;
    ctx.textAlign = isLeft ? 'left' : 'right';
    const nameX = isLeft ? barX + 2 : barX + barW - 2;
    drawCrispText(ctx, `${def.name}  ${def.englishName}`, nameX, barY - 5, enhanced ? '#fdba74' : '#f8fafc');

    for (let r = 0; r < ROUNDS_TO_WIN; r++) {
      const pipX = isLeft ? barX + barW - 8 - r * 13 : barX + 8 + r * 13;
      const pipY = barY - 9;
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
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.save();
    drawSkewBar(ctx, barX, barY, barW, barH, skew);
    ctx.clip();

    ctx.fillStyle = '#131d33';
    ctx.fillRect(barX - 8, barY, barW + 16, barH);

    const delayRatio = Math.max(0, Math.min(1, delayedHp / f.maxHp));
    const hpRatio = Math.max(0, Math.min(1, f.hp / f.maxHp));
    const delayW = barW * delayRatio;
    const hpW = barW * hpRatio;

    ctx.fillStyle = '#fda4af';
    if (isLeft) {
      ctx.fillRect(barX + barW - delayW, barY, delayW, barH);
    } else {
      ctx.fillRect(barX, barY, delayW, barH);
    }

    const hpGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
    if (hpRatio < 0.25) {
      hpGrad.addColorStop(0, '#dc2626');
      hpGrad.addColorStop(1, '#fb923c');
    } else if (isLeft) {
      hpGrad.addColorStop(0, '#0284c7');
      hpGrad.addColorStop(0.55, def.palette.uiColor);
      hpGrad.addColorStop(1, '#a7f3d0');
    } else {
      hpGrad.addColorStop(0, '#a7f3d0');
      hpGrad.addColorStop(0.45, def.palette.uiColor);
      hpGrad.addColorStop(1, '#0284c7');
    }
    ctx.fillStyle = hpGrad;
    if (isLeft) {
      ctx.fillRect(barX + barW - hpW, barY, hpW, barH);
    } else {
      ctx.fillRect(barX, barY, hpW, barH);
    }

    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(barX - 6, barY, barW + 12, 3);
    ctx.fillStyle = 'rgba(7, 12, 24, 0.26)';
    for (let s = 1; s < 5; s++) {
      ctx.fillRect(barX + (barW * s) / 5, barY, 1, barH);
    }
    ctx.restore();

    // Crisp HD HP Number
    ctx.font = `700 9.5px ${NUM_FONT}`;
    ctx.textAlign = isLeft ? 'left' : 'right';
    const hpTextX = isLeft ? barX + 5 : barX + barW - 5;
    drawCrispText(ctx, `${f.hp} / ${f.maxHp}`, hpTextX, barY + 10.5, '#ffffff');

    // --- 4. Crystal Toughness Bar (韧性条) ---
    const ty = barY + barH + 4;
    const th = 5;
    ctx.fillStyle = '#070c18';
    ctx.fillRect(barX - 1, ty - 1, barW + 2, th + 2);
    ctx.fillStyle = '#1a2540';
    ctx.fillRect(barX, ty, barW, th);

    const toughRatio = Math.max(0, Math.min(1, f.toughness / f.maxToughness));
    const toughW = barW * toughRatio;
    if (f.action === 'weakness_broken') {
      ctx.fillStyle = frame % 8 < 4 ? '#fde047' : '#ef4444';
      ctx.fillRect(barX, ty, barW, th);
      ctx.font = `800 9px ${UI_FONT}`;
      ctx.textAlign = isLeft ? 'left' : 'right';
      drawCrispText(ctx, '◆ 弱点击破 WEAKNESS BROKEN ◆', isLeft ? barX : barX + barW, ty + 15, '#fde047');
    } else {
      ctx.fillStyle = '#f1f5f9';
      if (isLeft) {
        ctx.fillRect(barX + barW - toughW, ty, toughW, th);
      } else {
        ctx.fillRect(barX, ty, toughW, th);
      }
      ctx.fillStyle = '#0b1326';
      for (let t = 1; t < 4; t++) {
        ctx.fillRect(barX + (barW * t) / 4, ty, 1, th);
      }
    }

    // --- 5. Enhanced Install Bar (Firefly Complete Combustion SAM) ---
    if (enhanced) {
      const ey = ty + 8;
      const ew = (barW * Math.min(600, f.enhancedFrames)) / 600;
      ctx.fillStyle = '#2d0e05';
      ctx.fillRect(barX, ey, barW, 4);
      ctx.fillStyle = frame % 6 < 3 ? '#ff7a1f' : '#fde047';
      ctx.fillRect(isLeft ? barX : barX + barW - ew, ey, ew, 4);
      ctx.font = `700 9px ${UI_FONT}`;
      ctx.textAlign = isLeft ? 'left' : 'right';
      drawCrispText(ctx, `✦ ${def.enhancedFormName ?? '强化形态'}`, isLeft ? barX : barX + barW, ey + 14, '#fdba74');
    }

    ctx.restore();
  }

  private drawCenterTimer(ctx: CanvasRenderingContext2D, state: Readonly<GameState>): void {
    const cx = VIEWPORT_WIDTH / 2;
    const y = 7;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - 21, y);
    ctx.lineTo(cx + 21, y);
    ctx.lineTo(cx + 28, y + 7);
    ctx.lineTo(cx + 28, y + 30);
    ctx.lineTo(cx + 21, y + 37);
    ctx.lineTo(cx - 21, y + 37);
    ctx.lineTo(cx - 28, y + 30);
    ctx.lineTo(cx - 28, y + 7);
    ctx.closePath();
    ctx.fillStyle = 'rgba(8, 13, 28, 0.92)';
    ctx.fill();
    ctx.strokeStyle = '#e6c27a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const seconds = Math.ceil(state.roundTimerFrames / SIM_FPS);
    ctx.font = `800 19px ${NUM_FONT}`;
    ctx.textAlign = 'center';
    const timeStr = state.trainingMode ? '∞' : String(seconds).padStart(2, '0');
    drawCrispText(ctx, timeStr, cx, y + 25, seconds <= 15 && !state.trainingMode ? '#fb7185' : '#fef3c7');

    ctx.fillStyle = 'rgba(10, 17, 34, 0.88)';
    ctx.fillRect(cx - 28, y + 39, 56, 12);
    ctx.font = `700 8px ${UI_FONT}`;
    ctx.fillStyle = '#e6c27a';
    ctx.fillText(state.trainingMode ? '练习模式' : `ROUND ${state.roundNumber}`, cx, y + 48);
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
    const orbR = 18;
    const orbX = isLeft ? 28 : VIEWPORT_WIDTH - 28;
    const orbY = VIEWPORT_HEIGHT - 24;

    ctx.save();

    if (ultReady) {
      const glowR = orbR + 3 + Math.sin(frame * 0.2) * 2;
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.78)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(orbX, orbY, glowR, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(8, 13, 28, 0.92)';
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbR, 0, Math.PI * 2);
    ctx.fill();

    const startAng = -Math.PI / 2;
    const endAng = startAng + (Math.PI * 2 * f.energy) / f.maxEnergy;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbR - 2.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = ultReady ? '#fde047' : def.palette.uiColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbR - 2.5, startAng, endAng);
    ctx.stroke();

    ctx.textAlign = 'center';
    if (ultReady) {
      ctx.font = `800 8.5px ${UI_FONT}`;
      drawCrispText(ctx, '终结技', orbX, orbY - 0.5, '#fde047');
      ctx.font = `700 8px ${NUM_FONT}`;
      drawCrispText(ctx, isLeft ? '[U]' : '[4]', orbX, orbY + 9, '#ffffff');
    } else {
      ctx.font = `700 10px ${NUM_FONT}`;
      drawCrispText(ctx, `${f.energy}%`, orbX, orbY + 3.5, '#f8fafc');
    }

    // Skill Points (战技点 SP) Chamfered Pill Deck
    const deckW = 142;
    const deckH = 22;
    const deckX = isLeft ? orbX + orbR + 7 : orbX - orbR - 7 - deckW;
    const deckY = VIEWPORT_HEIGHT - 34;

    drawChamferRect(ctx, deckX, deckY, deckW, deckH, 5);
    ctx.fillStyle = 'rgba(8, 14, 28, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 194, 122, 0.58)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = `700 9px ${UI_FONT}`;
    ctx.textAlign = isLeft ? 'left' : 'right';
    drawCrispText(ctx, '战技点', isLeft ? deckX + 7 : deckX + deckW - 7, deckY + 14.5, '#e6c27a');

    for (let i = 0; i < f.maxSp; i++) {
      const sx = isLeft ? deckX + 46 + i * 19 : deckX + deckW - 46 - i * 19;
      const sy = deckY + 11;
      const filled = i < f.sp;
      drawFourPointStar(ctx, sx, sy, filled ? 6.5 : 5, filled ? '#fde047' : '#1e293b', filled ? '#fef9c3' : '#475569');
    }

    // Air Mobility Bars (Double Jump & Air Dash indicators)
    const mobY = deckY - 6;
    const mobX = isLeft ? deckX + 4 : deckX + deckW - 44;
    ctx.fillStyle = f.airJumpsRemaining > 0 ? '#67e8f9' : '#334155';
    ctx.fillRect(mobX, mobY, 17, 3);
    ctx.fillStyle = f.airDashesRemaining > 0 ? '#4ef2c8' : '#334155';
    ctx.fillRect(mobX + 21, mobY, 17, 3);

    ctx.restore();
  }

  /**
   * Compact tactical terrain radar centered neatly between P1 & P2 SP decks:
   * visualizes the full 3× panoramic ground contour, architectural platforms, bounce pads,
   * live camera window, fighter positions, Garmentmaker, and active zone name!
   */
  private drawStageMinimap(
    ctx: CanvasRenderingContext2D,
    state: Readonly<GameState>,
    stage: StageDef,
    camera: FightingCamera,
  ): void {
    const mapW = 186;
    const mapH = 26;
    const mapX = Math.round((VIEWPORT_WIDTH - mapW) * 0.5);
    const mapY = VIEWPORT_HEIGHT - 34;
    const worldW = Math.max(1, fromFixed(stage.width));
    const maxAlt = 290;

    const toMx = (wx: number) => mapX + 4 + ((wx / worldW) * (mapW - 8));
    const toMy = (wy: number) => mapY + mapH - 4 - ((wy / maxAlt) * (mapH - 8));

    ctx.save();
    // Active zone label pill directly above minimap
    const midFixedX = toFixed((fromFixed(state.fighters[0].x) + fromFixed(state.fighters[1].x)) * 0.5);
    const activeZone = getStageZoneAt(stage, midFixedX);
    if (activeZone) {
      ctx.font = `700 7.5px ${UI_FONT}`;
      ctx.textAlign = 'center';
      drawCrispText(ctx, activeZone.name, VIEWPORT_WIDTH * 0.5, mapY - 3, '#cbd5e1');
    }

    // Chamfered translucent radar panel
    drawChamferRect(ctx, mapX, mapY, mapW, mapH, 5);
    ctx.fillStyle = 'rgba(7, 13, 26, 0.84)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 194, 122, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Subtle 3-zone vertical divider ticks
    ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.fillRect(toMx(worldW / 3), mapY + 3, 1, mapH - 6);
    ctx.fillRect(toMx((worldW * 2) / 3), mapY + 3, 1, mapH - 6);

    // Live camera viewport frame window
    const [visL, visR] = camera.getVisibleWorldXRange();
    const camBx1 = Math.max(mapX + 3, toMx(visL));
    const camBx2 = Math.min(mapX + mapW - 3, toMx(visR));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(camBx1, mapY + 2, Math.max(4, camBx2 - camBx1), mapH - 4);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.48)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(camBx1, mapY + 2.5, Math.max(4, camBx2 - camBx1), mapH - 5);

    // Ground terrain contour silhouette
    if (stage.groundProfile.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(toMx(fromFixed(stage.groundProfile[0]!.x)), mapY + mapH - 2);
      for (const pt of stage.groundProfile) {
        ctx.lineTo(toMx(fromFixed(pt.x)), toMy(fromFixed(pt.y)));
      }
      ctx.lineTo(toMx(worldW), mapY + mapH - 2);
      ctx.closePath();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.fill();
      ctx.strokeStyle = stage.accentColor;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Mini architectural platforms (hidden on pure illustrated stages so ledges aren't spoiled!)
    if (stage.renderMode !== 'illustrated') {
      ctx.fillStyle = stage.secondaryColor;
      for (const p of stage.platforms) {
        const px = toMx(fromFixed(p.x));
        const pw = Math.max(3, (fromFixed(p.width) / worldW) * (mapW - 8));
        const py = toMy(fromFixed(p.y));
        ctx.fillRect(px, py, pw, 1.5);
      }
    }

    // Mini bounce pad markers
    for (const pad of stage.bouncePads) {
      ctx.fillStyle = pad.kind === 'dream_bubble' ? '#f0abfc' : '#38bdf8';
      ctx.fillRect(toMx(fromFixed(pad.x)) - 1.5, toMy(fromFixed(pad.y)) - 2, 3, 2.5);
    }

    // Active puppet marker (gold diamond)
    for (const f of state.fighters) {
      if (f.puppet?.active) {
        const px = toMx(fromFixed(f.puppet.x));
        const py = toMy(fromFixed(f.puppet.y) + 20);
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(px, py - 2.5);
        ctx.lineTo(px + 2.5, py);
        ctx.lineTo(px, py + 2.5);
        ctx.lineTo(px - 2.5, py);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Fighter P1 (cyan) & P2 (crimson) live radar pips
    const markers: [FighterState, string][] = [
      [state.fighters[0], '#38bdf8'],
      [state.fighters[1], '#fb7185'],
    ];
    for (const [f, color] of markers) {
      const fx = toMx(fromFixed(f.x));
      const fy = toMy(fromFixed(f.y) + 24);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(fx, fy, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }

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
    ctx.font = `italic 900 22px ${NUM_FONT}`;
    drawCrispText(ctx, `${hits} HITS!`, x, y, color);
    ctx.font = `700 10px ${NUM_FONT}`;
    drawCrispText(ctx, `${damage} DMG`, x, y + 14, '#fef08a');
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
    const bandH = 80 * slide;

    ctx.save();
    ctx.fillStyle = 'rgba(6, 10, 22, 0.9)';
    ctx.fillRect(0, cy - bandH / 2, VIEWPORT_WIDTH, bandH);

    ctx.fillStyle = def.palette.enhancedGlow;
    ctx.fillRect(0, cy - bandH / 2, VIEWPORT_WIDTH, 3);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(0, cy + bandH / 2 - 3, VIEWPORT_WIDTH, 3);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    for (let i = 0; i < 6; i++) {
      const ly = cy - bandH / 2 + 10 + i * 11;
      ctx.fillRect(((remainingFrames * 28 + i * 97) % VIEWPORT_WIDTH) - 80, ly, 110, 2);
    }

    if (slide >= 0.65) {
      const pSize = 72;
      const slideOffset = (1 - slide) * 80;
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
        ctx.imageSmoothingEnabled = true;
        ctx.restore();

        drawChamferRect(ctx, px, py, pSize, pSize, 8);
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      const textX = fromLeft ? 136 : VIEWPORT_WIDTH - 136;
      ctx.textAlign = fromLeft ? 'left' : 'right';
      ctx.font = `700 10.5px ${UI_FONT}`;
      drawCrispText(ctx, `ULTIMATE // ${def.name} · ${def.englishName}`, textX, cy - 12, def.palette.uiColor);

      ctx.font = `900 22px ${UI_FONT}`;
      drawCrispText(ctx, moveName, textX, cy + 16, '#fef08a');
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
        subtitle = '星穹对决 · 准备开始';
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
          ? '双败平局 · DOUBLE K.O.'
          : p1Ko
            ? `${defs[0].name} 拿下本回合胜利`
            : `${defs[1].name} 拿下本回合胜利`;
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
    drawChamferRect(ctx, cx - 160, cy - 31, 320, 62, 10);
    ctx.fillStyle = 'rgba(7, 11, 22, 0.86)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = `900 24px ${UI_FONT}`;
    drawCrispText(ctx, title, cx, cy + 3, color);

    ctx.font = `600 10.5px ${UI_FONT}`;
    drawCrispText(ctx, subtitle, cx, cy + 21, '#e2e8f0');
    ctx.restore();
  }
}

function drawCrispText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fill: string,
): void {
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = 'rgba(5, 9, 18, 0.92)';
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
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
