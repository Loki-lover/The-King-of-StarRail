import { STAGE_FLOOR_SCREEN_Y } from '@engine/core/constants';
import { fromFixed } from '@engine/math/fixed';
import type { ElementType } from '@engine/types/fighter';
import type { GameState, SimEvent } from '@engine/types/state';
import type { FightingCamera } from './camera';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  big: boolean;
}

const ELEMENT_COLORS: Record<ElementType, string> = {
  fire: '#ff7a33',
  wind: '#34d399',
  physical: '#e2e8f0',
  ice: '#60a5fa',
  lightning: '#c084fc',
  quantum: '#818cf8',
  imaginary: '#fbbf24',
};

/**
 * Presentation-only pixel VFX system (sparks, shockwaves, Weakness Break shatter, floating numbers).
 */
export class VfxManager {
  private readonly particles: Particle[] = [];
  private readonly waves: Shockwave[] = [];
  private readonly popups: FloatingPopup[] = [];
  private flashAlpha = 0;
  private flashColor = '#ffffff';

  clear(): void {
    this.particles.length = 0;
    this.waves.length = 0;
    this.popups.length = 0;
    this.flashAlpha = 0;
  }

  handleEvents(events: readonly SimEvent[], camera: FightingCamera): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'hit': {
          const wx = fromFixed(ev.x);
          const wy = STAGE_FLOOR_SCREEN_Y - fromFixed(ev.y);
          if (ev.blocked) {
            this.spawnBurst(wx, wy, '#7dd3fc', 8, 3.2, 2);
            this.waves.push({
              x: wx,
              y: wy,
              radius: 4,
              maxRadius: 24,
              color: '#7dd3fc',
              life: 10,
              maxLife: 10,
            });
            this.popups.push({
              x: wx,
              y: wy - 14,
              vy: -0.6,
              text: 'GUARD',
              color: '#93c5fd',
              life: 24,
              maxLife: 24,
              big: false,
            });
            camera.triggerShake(2.5);
          } else {
            const col = ELEMENT_COLORS[ev.element];
            this.spawnBurst(wx, wy, col, ev.heavy ? 18 : 10, ev.heavy ? 5.2 : 3.6, ev.heavy ? 3 : 2);
            this.spawnBurst(wx, wy, '#ffffff', 5, 2.8, 2);
            this.waves.push({
              x: wx,
              y: wy,
              radius: 5,
              maxRadius: ev.heavy ? 36 : 22,
              color: col,
              life: 12,
              maxLife: 12,
            });
            this.popups.push({
              x: wx,
              y: wy - 18,
              vy: -0.85,
              text: `-${ev.damage}`,
              color: ev.heavy ? '#fde047' : '#ffffff',
              life: 32,
              maxLife: 32,
              big: ev.heavy,
            });
            camera.triggerShake(ev.heavy ? 6.5 : 3.2);
          }
          break;
        }

        case 'weakness_break': {
          const wx = fromFixed(ev.x);
          const wy = STAGE_FLOOR_SCREEN_Y - fromFixed(ev.y);
          const col = ELEMENT_COLORS[ev.element];
          this.spawnBurst(wx, wy, '#fef08a', 24, 6.6, 3);
          this.spawnBurst(wx, wy, col, 22, 5.8, 4);
          this.waves.push({
            x: wx,
            y: wy,
            radius: 8,
            maxRadius: 72,
            color: '#fef08a',
            life: 20,
            maxLife: 20,
          });
          this.popups.push({
            x: wx,
            y: wy - 32,
            vy: -0.65,
            text: `WEAKNESS BREAK! -${ev.bonusDamage}`,
            color: '#fde047',
            life: 52,
            maxLife: 52,
            big: true,
          });
          this.flashColor = '#fef08a';
          this.flashAlpha = 0.55;
          camera.triggerShake(11);
          break;
        }

        case 'super_flash': {
          this.flashColor = ev.isInstall ? '#ff7a1f' : '#34d399';
          this.flashAlpha = 0.45;
          camera.triggerShake(8);
          break;
        }

        case 'dash':
        case 'jump':
        case 'land': {
          const wx = fromFixed(ev.x);
          const wy = STAGE_FLOOR_SCREEN_Y - fromFixed(ev.y);
          this.spawnBurst(wx, wy - 2, '#cbd5e1', 5, 2.1, 2);
          break;
        }

        case 'ko': {
          const wx = fromFixed(ev.x);
          const wy = STAGE_FLOOR_SCREEN_Y - fromFixed(ev.y);
          this.spawnBurst(wx, wy, '#fb7185', 28, 6.2, 3);
          this.waves.push({
            x: wx,
            y: wy,
            radius: 10,
            maxRadius: 96,
            color: '#f43f5e',
            life: 26,
            maxLife: 26,
          });
          this.flashColor = '#ffffff';
          this.flashAlpha = 0.65;
          camera.triggerShake(12);
          break;
        }

        default:
          break;
      }
    }
  }

  update(state: Readonly<GameState>): void {
    // Emit ambient SAM fire embers on any fighter in Enhanced/Install mode.
    for (const f of state.fighters) {
      if (f.enhancedFrames > 0 && state.frame % 3 === 0) {
        const fx = fromFixed(f.x) + (Math.random() - 0.5) * 34;
        const fy = STAGE_FLOOR_SCREEN_Y - fromFixed(f.y) - 10 - Math.random() * 54;
        this.particles.push({
          x: fx,
          y: fy,
          vx: (Math.random() - 0.5) * 1.1,
          vy: -0.9 - Math.random() * 1.4,
          size: Math.random() > 0.5 ? 3 : 2,
          color: Math.random() > 0.35 ? '#ff7a1f' : '#fde047',
          life: 22,
          maxLife: 22,
          gravity: -0.02,
        });
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      if (!p) continue;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.life -= 1;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      if (!w) continue;
      w.life -= 1;
      const t = 1 - w.life / w.maxLife;
      w.radius = 6 + (w.maxRadius - 6) * t;
      if (w.life <= 0) this.waves.splice(i, 1);
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      if (!p) continue;
      p.y += p.vy;
      p.vy *= 0.94;
      p.life -= 1;
      if (p.life <= 0) this.popups.splice(i, 1);
    }

    if (this.flashAlpha > 0.01) {
      this.flashAlpha *= 0.86;
    } else {
      this.flashAlpha = 0;
    }
  }

  renderWorld(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    // Shockwave rings
    for (const w of this.waves) {
      const alpha = Math.max(0, w.life / w.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = w.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(Math.round(w.x - camX), Math.round(w.y - camY), Math.round(w.radius), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Crisp square pixel particles
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - camX), Math.round(p.y - camY), p.size, p.size);
      ctx.restore();
    }

    // Floating damage & Break popups
    for (const pop of this.popups) {
      const alpha = Math.min(1, (pop.life / pop.maxLife) * 1.6);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = pop.big ? 'bold 11px monospace' : 'bold 9px monospace';
      ctx.textAlign = 'center';
      const px = Math.round(pop.x - camX);
      const py = Math.round(pop.y - camY);
      ctx.fillStyle = '#090d16';
      ctx.fillText(pop.text, px + 1, py + 1);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, px, py);
      ctx.restore();
    }
  }

  renderScreenFlash(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    if (this.flashAlpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = this.flashAlpha;
    ctx.fillStyle = this.flashColor;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    speed: number,
    size: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 0.8,
        size,
        color,
        life: 12 + Math.floor(Math.random() * 12),
        maxLife: 24,
        gravity: 0.14,
      });
    }
  }
}
