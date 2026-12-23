import type { SimEvent } from '@engine/types/state';

/**
 * Lightweight zero-asset Web Audio retro SFX synthesizer.
 * Presentation-only: safely muted or disabled without ever touching simulation state.
 */
export class SynthAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  unlock(): void {
    if (this.muted) return;
    if (!this.ctx && typeof AudioContext !== 'undefined') {
      this.ctx = new AudioContext();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  handleEvents(events: readonly SimEvent[]): void {
    if (this.muted || events.length === 0) return;
    this.unlock();
    if (!this.ctx) return;

    for (const ev of events) {
      switch (ev.type) {
        case 'attack_start':
          this.playWhoosh(ev.sfx);
          break;
        case 'perfect_guard':
          this.playPerfectGuard();
          break;
        case 'hit':
          if (ev.blocked) {
            this.playGuard();
          } else {
            this.playHit(ev.heavy);
          }
          break;
        case 'weakness_break':
          this.playWeaknessBreak();
          break;
        case 'super_flash':
          this.playUltimateFlash();
          break;
        case 'sp_gain':
          this.playSpChime();
          break;
        case 'dash':
          this.playDash();
          break;
        case 'jump':
          this.playTone(ev.doubleJump ? 390 : 260, ev.doubleJump ? 720 : 480, 0.09, 'triangle', 0.06);
          break;
        case 'bounce_pad':
          if (ev.kind === 'dream_bubble') {
            this.playTone(420, 1180, 0.16, 'sine', 0.09);
            this.playTone(760, 1480, 0.12, 'triangle', 0.06, 0.04);
          } else {
            this.playTone(260, 1280, 0.18, 'sawtooth', 0.075);
            this.playTone(540, 1520, 0.14, 'sine', 0.08, 0.03);
          }
          break;
        case 'ko':
          this.playKo();
          break;
        case 'round_start':
          this.playTone(440, 880, 0.14, 'square', 0.08);
          break;
        default:
          break;
      }
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0,
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.01);
  }

  private playNoise(durationSec: number, volume: number, highpassHz = 600): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const frames = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = this.ctx.createBuffer(1, frames, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpassHz;

    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  private playWhoosh(kind: 'light' | 'heavy' | 'skill' | 'ultimate'): void {
    if (kind === 'light') {
      this.playNoise(0.07, 0.08, 1600);
      this.playTone(540, 220, 0.06, 'triangle', 0.05);
    } else if (kind === 'heavy') {
      this.playNoise(0.12, 0.12, 900);
      this.playTone(340, 110, 0.12, 'sawtooth', 0.07);
    } else if (kind === 'skill') {
      this.playNoise(0.14, 0.12, 1100);
      this.playTone(520, 960, 0.12, 'triangle', 0.09);
      this.playTone(780, 1240, 0.14, 'sine', 0.07, 0.04);
    } else {
      this.playNoise(0.2, 0.15, 700);
      this.playTone(220, 880, 0.22, 'sawtooth', 0.09);
    }
  }

  private playHit(heavy: boolean): void {
    if (heavy) {
      this.playNoise(0.13, 0.2, 350);
      this.playTone(170, 48, 0.14, 'sawtooth', 0.16);
    } else {
      this.playNoise(0.07, 0.14, 900);
      this.playTone(260, 85, 0.08, 'square', 0.1);
    }
  }

  private playGuard(): void {
    this.playTone(980, 560, 0.08, 'square', 0.08);
    this.playTone(1420, 820, 0.06, 'triangle', 0.06);
  }

  private playPerfectGuard(): void {
    this.playTone(1180, 1760, 0.12, 'triangle', 0.12);
    this.playTone(1760, 2350, 0.15, 'sine', 0.1, 0.03);
    this.playNoise(0.06, 0.12, 2200);
  }

  private playWeaknessBreak(): void {
    this.playNoise(0.24, 0.22, 1800);
    this.playTone(1320, 260, 0.18, 'sawtooth', 0.12);
    this.playTone(160, 38, 0.28, 'sine', 0.2, 0.02);
    this.playTone(880, 1760, 0.14, 'triangle', 0.09, 0.05);
  }

  private playUltimateFlash(): void {
    this.playTone(330, 660, 0.18, 'triangle', 0.11, 0);
    this.playTone(495, 990, 0.22, 'sine', 0.11, 0.05);
    this.playTone(660, 1320, 0.28, 'triangle', 0.12, 0.1);
    this.playTone(120, 42, 0.34, 'sine', 0.16, 0.02);
  }

  private playSpChime(): void {
    this.playTone(880, 1175, 0.07, 'sine', 0.05);
  }

  private playDash(): void {
    this.playNoise(0.08, 0.09, 1400);
    this.playTone(320, 180, 0.07, 'sine', 0.05);
  }

  private playKo(): void {
    this.playNoise(0.32, 0.24, 240);
    this.playTone(220, 40, 0.45, 'sawtooth', 0.16);
    this.playTone(140, 32, 0.5, 'sine', 0.18, 0.06);
  }

  // --- KOF / BVN Arcade Select Screen UI SFX ---
  playUiMove(): void {
    if (this.muted) return;
    this.unlock();
    this.playTone(680, 920, 0.045, 'square', 0.045);
  }

  playUiConfirm(): void {
    if (this.muted) return;
    this.unlock();
    this.playTone(520, 1040, 0.08, 'triangle', 0.085);
    this.playTone(780, 1560, 0.11, 'sine', 0.07, 0.04);
    this.playNoise(0.05, 0.07, 1400);
  }

  playUiCancel(): void {
    if (this.muted) return;
    this.unlock();
    this.playTone(440, 220, 0.07, 'square', 0.05);
  }

  playUiFight(): void {
    if (this.muted) return;
    this.unlock();
    this.playTone(330, 660, 0.14, 'sawtooth', 0.08, 0);
    this.playTone(495, 990, 0.16, 'triangle', 0.09, 0.05);
    this.playTone(660, 1320, 0.22, 'sine', 0.1, 0.1);
    this.playNoise(0.14, 0.12, 900);
  }
}
