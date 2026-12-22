import { fromFixed } from '@engine/math/fixed';
import type { MoveDef } from '@engine/types/fighter';
import { FIGHTER_LIST, getFighterDef } from '@game/data/roster';
import type { SpriteFrameRect, SpriteRegistry } from '@render/spriteRegistry';

interface EditableFrame {
  rect: SpriteFrameRect;
  ticks: number;
  enabled: boolean;
  note: string;
}

interface ClipMeta {
  key: string;
  label: string;
  category: 'move' | 'aerial' | 'attack';
}

const CLIP_CATALOG: readonly ClipMeta[] = [
  // 基础移动
  { key: 'idle', label: '待机 (Idle)', category: 'move' },
  { key: 'enhanced_idle', label: '强化待机 (Enhanced)', category: 'move' },
  { key: 'walk_f', label: '前进奔跑 (Run F)', category: 'move' },
  { key: 'walk_b', label: '后退步 (Walk B)', category: 'move' },
  { key: 'turn', label: '急停转身 (Turn)', category: 'move' },
  { key: 'dash_f', label: '地面冲刺 (Dash F)', category: 'move' },
  { key: 'dash_b', label: '后撤冲刺 (Dash B)', category: 'move' },
  { key: 'air_dash', label: '空中冲刺 (Air Dash)', category: 'move' },
  { key: 'crouch', label: '下蹲 (Crouch)', category: 'move' },
  // 跳跃与防御/受击
  { key: 'jump_squat', label: '起跳下蹲 (Jump Squat)', category: 'aerial' },
  { key: 'jump_up', label: '跳跃上升 (Jump Up)', category: 'aerial' },
  { key: 'jump_apex', label: '滞空顶点 (Jump Apex)', category: 'aerial' },
  { key: 'jump_fall', label: '跳跃下落 (Jump Fall)', category: 'aerial' },
  { key: 'guard', label: '格挡 (Guard)', category: 'aerial' },
  { key: 'blockstun', label: '格挡受击 (Blockstun)', category: 'aerial' },
  { key: 'parry', label: '黄金弹反 (Parry)', category: 'aerial' },
  { key: 'hitstun', label: '受击硬直 (Hitstun)', category: 'aerial' },
  { key: 'weakness_broken', label: '弱点击破 (Break)', category: 'aerial' },
  { key: 'knockdown', label: '倒地 (Knockdown)', category: 'aerial' },
  { key: 'wakeup', label: '起身 (Wakeup)', category: 'aerial' },
  { key: 'ko', label: '战败倒地 (KO)', category: 'aerial' },
  { key: 'victory', label: '胜利演出 (Victory)', category: 'aerial' },
  // 攻击与技能
  { key: 'light_1', label: '普攻一 (Light 1)', category: 'attack' },
  { key: 'light_2', label: '普攻二 (Light 2)', category: 'attack' },
  { key: 'heavy', label: '重击 (Heavy)', category: 'attack' },
  { key: 'air_attack', label: '空中攻击 (Air Attack)', category: 'attack' },
  { key: 'skill', label: '战技 (Skill)', category: 'attack' },
  { key: 'ultimate', label: '终结技 (Ultimate)', category: 'attack' },
];

const SHEET_LABELS: Record<string, string> = {
  default: 'base (32f)',
  s03: 's03 移动',
  s04: 's04 冲刺/受击',
  s05: 's05 普攻/重击',
  s06: 's06 弹反/残影/KO',
  s07: 's07 战技/胜利',
  s08: 's08 终结技/光环',
};

const SPEED_PRESETS = [0.1, 0.25, 0.5, 1.0, 1.5, 2.0] as const;
const QUICK_NOTE_TAGS = ['需重绘', '动作不连贯', '比例偏大', '位置偏了', '建议删掉', '需加快', '需放慢'] as const;

type BgMode = 'dark' | 'checker' | 'stage' | 'light';

/**
 * Interactive Sprite Keyframe Debug Workbench (`动作关键帧调试工作台`).
 * Shares live SpriteRegistry images and fighter move definitions with zero duplication.
 */
export class AnimationWorkbench {
  private readonly root: HTMLElement;
  private readonly sprites: SpriteRegistry;
  private readonly onClose: () => void;

  private open = false;
  private fighterId = 'danheng';
  private clipKey = 'light_1';
  private activeSheetTab = 's05';

  // Playback state
  private playing = true;
  private loopPlayback = true;
  private speed = 0.5;
  private tickPos = 0; // floating-point 60Hz tick cursor
  private selectedFrameIdx = 0;

  // Visual inspection options
  private zoom = 3;
  private facing: 1 | -1 = 1;
  private bgMode: BgMode = 'dark';
  private showGuides = true;
  private showOnionSkin = true;
  private showHitboxes = true;

  // Per-(fighterId:clipKey) working copies so user can tweak ticks, toggle skip, swap frames & annotate
  private readonly drafts = new Map<string, EditableFrame[]>();

  // Cached DOM references inside the open modal
  private stageCanvas: HTMLCanvasElement | null = null;
  private stageCtx: CanvasRenderingContext2D | null = null;
  private readoutEl: HTMLElement | null = null;
  private phaseBadgeEl: HTMLElement | null = null;
  private frameCards: HTMLElement[] = [];
  private lastHighlightedIdx = -1;
  private copyStatusTimer: number | null = null;

  constructor(root: HTMLElement, sprites: SpriteRegistry, onClose: () => void) {
    this.root = root;
    this.sprites = sprites;
    this.onClose = onClose;
  }

  isOpen(): boolean {
    return this.open;
  }

  show(initialFighterId?: string): void {
    if (initialFighterId) {
      this.fighterId = initialFighterId;
    }
    this.open = true;
    this.tickPos = 0;
    this.selectedFrameIdx = 0;
    this.lastHighlightedIdx = -1;
    this.syncDefaultSheetTab();
    this.renderUI();
  }

  hide(): void {
    if (!this.open) return;
    this.open = false;
    this.root.innerHTML = '';
    this.stageCanvas = null;
    this.stageCtx = null;
    this.readoutEl = null;
    this.phaseBadgeEl = null;
    this.frameCards = [];
    this.onClose();
  }

  toggle(initialFighterId?: string): void {
    if (this.open) this.hide();
    else this.show(initialFighterId);
  }

  handleKeyDown(e: KeyboardEvent): boolean {
    if (!this.open) return false;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      if (e.code === 'Escape') {
        (e.target as HTMLElement).blur();
        return true;
      }
      return true;
    }

    if (e.code === 'Escape' || e.code === 'F2') {
      e.preventDefault();
      this.hide();
      return true;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      this.playing = !this.playing;
      this.updateTransportButtons();
      return true;
    }
    if (e.code === 'ArrowLeft' || e.code === 'Comma') {
      e.preventDefault();
      this.stepFrame(-1);
      return true;
    }
    if (e.code === 'ArrowRight' || e.code === 'Period') {
      e.preventDefault();
      this.stepFrame(1);
      return true;
    }
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
      e.preventDefault();
      this.cycleClip(e.code === 'ArrowDown' ? 1 : -1);
      return true;
    }
    return true;
  }

  updateAndRender(deltaMs: number): void {
    if (!this.open || !this.stageCtx || !this.stageCanvas) return;

    const frames = this.getDraftFrames(this.fighterId, this.clipKey);
    const activeEntries = frames
      .map((f, idx) => ({ f, idx }))
      .filter((entry) => entry.f.enabled);

    const totalTicks = activeEntries.reduce((sum, e) => sum + Math.max(1, e.f.ticks), 0);

    if (this.playing && totalTicks > 0) {
      const clampedDelta = Math.min(deltaMs, 64);
      this.tickPos += (clampedDelta / (1000 / 60)) * this.speed;
      if (this.tickPos >= totalTicks) {
        if (this.loopPlayback) {
          this.tickPos %= totalTicks;
        } else {
          this.tickPos = Math.max(0, totalTicks - 0.001);
          this.playing = false;
          this.updateTransportButtons();
        }
      }
    }

    // Resolve current & previous active frame
    let curIdx = this.selectedFrameIdx;
    let prevIdx = -1;
    let frameLocalTick = 0;

    if (activeEntries.length > 0 && totalTicks > 0) {
      const t = Math.min(totalTicks - 0.0001, Math.max(0, this.tickPos));
      let acc = 0;
      let activePos = 0;
      for (let i = 0; i < activeEntries.length; i++) {
        const dur = Math.max(1, activeEntries[i]!.f.ticks);
        if (t < acc + dur || i === activeEntries.length - 1) {
          activePos = i;
          frameLocalTick = Math.floor(t - acc);
          break;
        }
        acc += dur;
      }
      curIdx = activeEntries[activePos]!.idx;
      if (activeEntries.length > 1) {
        const prevPos = (activePos - 1 + activeEntries.length) % activeEntries.length;
        prevIdx = activeEntries[prevPos]!.idx;
      }
      if (this.playing) {
        this.selectedFrameIdx = curIdx;
      }
    }

    this.drawStage(frames, curIdx, prevIdx, Math.floor(this.tickPos), totalTicks, frameLocalTick);
    this.syncTimelineHighlight(curIdx, Math.floor(this.tickPos), totalTicks);
  }

  private getDraftKey(fighterId: string, clipKey: string): string {
    return `${fighterId}:${clipKey}`;
  }

  private getDraftFrames(fighterId: string, clipKey: string): EditableFrame[] {
    const k = this.getDraftKey(fighterId, clipKey);
    const existing = this.drafts.get(k);
    if (existing) return existing;

    const manifest = this.sprites.getManifest(fighterId);
    const clip = manifest?.clips[clipKey];
    if (!clip) return [];

    const cloned: EditableFrame[] = clip.frames.map((rect) => ({
      rect: { ...rect },
      ticks: Math.max(1, rect.ticks ?? clip.ticksPerFrame),
      enabled: true,
      note: '',
    }));
    this.drafts.set(k, cloned);
    return cloned;
  }

  private resetCurrentClipDraft(): void {
    this.drafts.delete(this.getDraftKey(this.fighterId, this.clipKey));
    this.tickPos = 0;
    this.selectedFrameIdx = 0;
    this.lastHighlightedIdx = -1;
    this.renderUI();
  }

  private syncDefaultSheetTab(): void {
    const frames = this.getDraftFrames(this.fighterId, this.clipKey);
    const firstKey = frames[0]?.rect.sheetKey ?? 'default';
    this.activeSheetTab = firstKey;
  }

  private getAvailableClips(): ClipMeta[] {
    const manifest = this.sprites.getManifest(this.fighterId);
    if (!manifest) return [];
    return CLIP_CATALOG.filter((c) => Boolean(manifest.clips[c.key]));
  }

  private cycleClip(dir: 1 | -1): void {
    const clips = this.getAvailableClips();
    if (clips.length === 0) return;
    const idx = clips.findIndex((c) => c.key === this.clipKey);
    const next = clips[(idx + dir + clips.length) % clips.length]!;
    this.selectClip(next.key);
  }

  private selectClip(clipKey: string): void {
    this.clipKey = clipKey;
    this.tickPos = 0;
    this.selectedFrameIdx = 0;
    this.lastHighlightedIdx = -1;
    this.syncDefaultSheetTab();
    this.renderUI();
  }

  private jumpToFrame(frameIdx: number, pause = true): void {
    const frames = this.getDraftFrames(this.fighterId, this.clipKey);
    if (frameIdx < 0 || frameIdx >= frames.length) return;
    this.selectedFrameIdx = frameIdx;
    if (pause) this.playing = false;

    let acc = 0;
    for (let i = 0; i < frameIdx; i++) {
      if (frames[i]!.enabled) acc += Math.max(1, frames[i]!.ticks);
    }
    this.tickPos = acc + 0.01;
    this.lastHighlightedIdx = -1;
    this.updateTransportButtons();
    this.renderSelectedInspector();
  }

  private stepFrame(delta: 1 | -1): void {
    const frames = this.getDraftFrames(this.fighterId, this.clipKey);
    if (frames.length === 0) return;
    const nextIdx = (this.selectedFrameIdx + delta + frames.length) % frames.length;
    this.jumpToFrame(nextIdx, true);
  }

  private formatCellTag(rect: SpriteFrameRect): string {
    const sk = rect.sheetKey ?? 'default';
    const shortKey = sk === 'default' ? 'base' : sk;
    const col = Math.round(rect.x / rect.w);
    const row = Math.round(rect.y / rect.h);
    return `${shortKey} (${col},${row})`;
  }

  private getMoveDef(): MoveDef | null {
    const def = getFighterDef(this.fighterId);
    return (def.moves as Record<string, MoveDef | undefined>)[this.clipKey] ?? null;
  }

  private drawStage(
    frames: EditableFrame[],
    curIdx: number,
    prevIdx: number,
    curTick: number,
    totalTicks: number,
    frameLocalTick: number,
  ): void {
    const ctx = this.stageCtx;
    const canvas = this.stageCanvas;
    if (!ctx || !canvas) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // 1. Background fill
    if (this.bgMode === 'light') {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, 0, w, h);
    } else if (this.bgMode === 'checker') {
      const sz = 16;
      for (let y = 0; y < h; y += sz) {
        for (let x = 0; x < w; x += sz) {
          ctx.fillStyle = ((x / sz + y / sz) & 1) === 0 ? '#1e293b' : '#334155';
          ctx.fillRect(x, y, sz, sz);
        }
      }
    } else if (this.bgMode === 'stage') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#131b36');
      grad.addColorStop(0.75, '#2b2440');
      grad.addColorStop(1, '#101424');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.fillStyle = '#0c1222';
      ctx.fillRect(0, 0, w, h);
      // Subtle pixel grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      const step = 10 * this.zoom;
      for (let x = (w / 2) % step; x < w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = h - 42; y > 0; y -= step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }

    const originX = Math.round(w / 2);
    const originY = Math.round(h - 42);
    const targetH = this.fighterId === 'danheng' ? 86 : 84;

    // 2. Reference guides (floor, torso spine X axis, canonical 84/86px head ruler)
    if (this.showGuides) {
      // Floor line (y = 0)
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, originY + 0.5);
      ctx.lineTo(w, originY + 0.5);
      ctx.stroke();

      // Target upright head height line (84px for Firefly, 86px for Dan Heng)
      const headLineY = originY - targetH * this.zoom;
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, headLineY + 0.5);
      ctx.lineTo(w, headLineY + 0.5);
      ctx.stroke();
      ctx.restore();

      // Center vertical spine axis (x = 100)
      ctx.strokeStyle = 'rgba(78, 242, 200, 0.6)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(originX + 0.5, 0);
      ctx.lineTo(originX + 0.5, h);
      ctx.stroke();

      // Ground shadow preview
      ctx.fillStyle = 'rgba(4, 8, 18, 0.48)';
      ctx.beginPath();
      ctx.ellipse(originX, originY + 2, 22 * this.zoom, 4 * this.zoom, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ruler text labels (crisp HD text)
      ctx.font = '600 11px ui-monospace, SFMono-Regular, monospace';
      ctx.fillStyle = this.bgMode === 'light' ? '#334155' : 'rgba(250, 204, 21, 0.9)';
      ctx.fillText(`基准身高线 ${targetH}px`, 10, Math.max(16, headLineY - 6));
      ctx.fillStyle = this.bgMode === 'light' ? '#b91c1c' : 'rgba(248, 113, 113, 0.9)';
      ctx.fillText('脚底基线 y=192', 10, originY - 6);
    }

    const drawSpriteFrame = (frame: EditableFrame | undefined, alpha: number) => {
      if (!frame) return;
      const sk = frame.rect.sheetKey ?? 'default';
      const img = this.sprites.getSheetImage(this.fighterId, sk);
      if (!img) return;

      const ax = frame.rect.anchorX ?? frame.rect.w / 2;
      const ay = frame.rect.anchorY ?? frame.rect.h - 8;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(originX, originY);
      ctx.scale(this.facing * this.zoom, this.zoom);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        img,
        frame.rect.x,
        frame.rect.y,
        frame.rect.w,
        frame.rect.h,
        -ax,
        -ay,
        frame.rect.w,
        frame.rect.h,
      );
      ctx.restore();
    };

    // 3. Onion skin (previous active frame ghost)
    if (this.showOnionSkin && prevIdx >= 0 && prevIdx !== curIdx) {
      drawSpriteFrame(frames[prevIdx], 0.28);
    }

    // 4. Current sprite frame
    drawSpriteFrame(frames[curIdx], 1);

    // 5. Optional hitbox / hurtbox sync overlay for attack clips
    const move = this.getMoveDef();
    if (this.showHitboxes) {
      const def = getFighterDef(this.fighterId);
      const hb = this.clipKey === 'crouch' ? def.crouchingHurtbox : def.standingHurtbox;
      const drawWorldBox = (
        box: { offsetX: number; offsetY: number; width: number; height: number },
        stroke: string,
        fill: string,
      ) => {
        const bx = fromFixed(box.offsetX);
        const by = fromFixed(box.offsetY);
        const bw = fromFixed(box.width);
        const bh = fromFixed(box.height);
        const rx = this.facing === 1 ? originX + bx * this.zoom : originX - (bx + bw) * this.zoom;
        const ry = originY - (by + bh) * this.zoom;
        ctx.fillStyle = fill;
        ctx.fillRect(rx, ry, bw * this.zoom, bh * this.zoom);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(rx + 0.5, ry + 0.5, bw * this.zoom, bh * this.zoom);
      };

      drawWorldBox(hb, 'rgba(56, 189, 248, 0.7)', 'rgba(56, 189, 248, 0.1)');

      if (move) {
        const simFrame = curTick + 1; // engine move frames are 1-indexed
        for (const hbox of move.hitboxes) {
          if (simFrame >= hbox.startFrame && simFrame <= hbox.endFrame) {
            drawWorldBox(hbox.box, 'rgba(244, 63, 94, 0.95)', 'rgba(244, 63, 94, 0.22)');
          }
        }
      }
    }

    // 6. Update phase & telemetry readout
    if (this.readoutEl) {
      const curFrame = frames[curIdx];
      const tag = curFrame ? this.formatCellTag(curFrame.rect) : '-';
      const dur = curFrame ? curFrame.ticks : 0;
      const moveTotal = move ? ` / 招式总长 ${move.totalFrames}f` : '';
      this.readoutEl.textContent =
        `帧 #${curIdx + 1}/${frames.length} [${tag}] · 停留 ${frameLocalTick + 1}/${dur}f · 总 Tick ${curTick + 1}/${totalTicks}${moveTotal} · 速度 ${this.speed.toFixed(2)}×`;
    }

    if (this.phaseBadgeEl) {
      if (move) {
        const simFrame = curTick + 1;
        const firstHit = move.hitboxes[0];
        const inActive = move.hitboxes.some((h) => simFrame >= h.startFrame && simFrame <= h.endFrame);
        if (inActive) {
          this.phaseBadgeEl.textContent = `● 判定帧 ACTIVE (f${simFrame})`;
          this.phaseBadgeEl.className = 'wb-phase-badge active';
        } else if (firstHit && simFrame < firstHit.startFrame) {
          this.phaseBadgeEl.textContent = `○ 前摇 STARTUP (f${simFrame}/${firstHit.startFrame - 1})`;
          this.phaseBadgeEl.className = 'wb-phase-badge startup';
        } else {
          this.phaseBadgeEl.textContent = `◌ 收招 RECOVERY (f${simFrame}/${move.totalFrames})`;
          this.phaseBadgeEl.className = 'wb-phase-badge recovery';
        }
      } else {
        this.phaseBadgeEl.textContent = `循环状态 · ${this.clipKey}`;
        this.phaseBadgeEl.className = 'wb-phase-badge neutral';
      }
    }
  }

  private syncTimelineHighlight(curIdx: number, _curTick: number, _totalTicks: number): void {
    if (curIdx === this.lastHighlightedIdx) return;
    if (this.lastHighlightedIdx >= 0 && this.frameCards[this.lastHighlightedIdx]) {
      this.frameCards[this.lastHighlightedIdx]!.classList.remove('playing-now');
    }
    if (this.frameCards[curIdx]) {
      this.frameCards[curIdx]!.classList.add('playing-now');
    }
    this.lastHighlightedIdx = curIdx;
  }

  private updateTransportButtons(): void {
    const playBtn = this.root.querySelector<HTMLButtonElement>('#wb-btn-play');
    if (playBtn) {
      playBtn.textContent = this.playing ? '⏸ 暂停 (Space)' : '▶ 播放 (Space)';
      playBtn.classList.toggle('active', this.playing);
    }
  }

  private buildFeedbackReport(): string {
    const lines: string[] = [];
    lines.push('【动作关键帧调试反馈】');
    let changeCount = 0;

    for (const fighter of FIGHTER_LIST) {
      const manifest = this.sprites.getManifest(fighter.id);
      if (!manifest) continue;

      const fighterNotes: string[] = [];
      for (const meta of CLIP_CATALOG) {
        const draftKey = this.getDraftKey(fighter.id, meta.key);
        const draft = this.drafts.get(draftKey);
        const origClip = manifest.clips[meta.key];
        if (!draft || !origClip) continue;

        const clipIssues: string[] = [];
        draft.forEach((frame, idx) => {
          const orig = origClip.frames[idx];
          const tag = this.formatCellTag(frame.rect);
          const origTicks = orig ? Math.max(1, orig.ticks ?? origClip.ticksPerFrame) : frame.ticks;
          const origTag = orig ? this.formatCellTag(orig) : null;
          const parts: string[] = [];
          if (!frame.enabled) parts.push('跳过/建议删除');
          if (origTag && origTag !== tag) parts.push(`替换为 ${tag} (原 ${origTag})`);
          if (frame.ticks !== origTicks) parts.push(`时长 ${origTicks}f -> ${frame.ticks}f`);
          if (frame.note.trim()) parts.push(`备注: ${frame.note.trim()}`);
          if (parts.length > 0) {
            clipIssues.push(`  - 第 #${idx + 1} 帧 [${tag}]: ${parts.join('；')}`);
          }
        });
        if (draft.length > origClip.frames.length) {
          for (let i = origClip.frames.length; i < draft.length; i++) {
            const f = draft[i]!;
            clipIssues.push(`  - 新增第 #${i + 1} 帧 [${this.formatCellTag(f.rect)}] (${f.ticks}f)${f.note ? ` 备注: ${f.note}` : ''}`);
          }
        }
        if (clipIssues.length > 0) {
          fighterNotes.push(`▸ ${meta.label} (${meta.key}):\n${clipIssues.join('\n')}`);
          changeCount += clipIssues.length;
        }
      }

      if (fighterNotes.length > 0) {
        lines.push(`\n## ${fighter.name} (${fighter.id})`);
        lines.push(...fighterNotes);
      }
    }

    if (changeCount === 0) {
      const frames = this.getDraftFrames(this.fighterId, this.clipKey);
      const cur = frames[this.selectedFrameIdx];
      const fName = getFighterDef(this.fighterId).name;
      lines.push(
        `\n当前定位：${fName} · ${this.clipKey} · 第 #${this.selectedFrameIdx + 1} 帧 [${cur ? this.formatCellTag(cur.rect) : '-'}] (停留 ${cur?.ticks ?? 0}f)`,
      );
      lines.push('（可在下方帧卡片点“跳过/调时长”或填写备注后再复制汇总反馈）');
    }

    return lines.join('\n');
  }

  private renderUI(): void {
    const manifest = this.sprites.getManifest(this.fighterId);
    const clips = this.getAvailableClips();
    const frames = this.getDraftFrames(this.fighterId, this.clipKey);
    const sheetKeys = manifest?.sheets ? Object.keys(manifest.sheets) : ['default'];

    const renderClipButtons = (cat: ClipMeta['category'], heading: string) => {
      const items = clips.filter((c) => c.category === cat);
      if (items.length === 0) return '';
      return `
        <div class="wb-cat-label">${heading}</div>
        <div class="wb-clip-list">
          ${items
            .map((c) => {
              const df = this.getDraftFrames(this.fighterId, c.key);
              const hasEdit = this.hasUnsavedEdits(this.fighterId, c.key);
              return `
                <button class="wb-clip-btn ${c.key === this.clipKey ? 'active' : ''}" data-clip="${c.key}">
                  <span class="wb-clip-name">${c.label}</span>
                  <span class="wb-clip-meta">${hasEdit ? '● ' : ''}${df.length}f</span>
                </button>`;
            })
            .join('')}
        </div>`;
    };

    const speedPresetHtml = SPEED_PRESETS.map(
      (s) => `
        <button class="wb-mini-btn ${Math.abs(this.speed - s) < 0.01 ? 'active' : ''}" data-speed="${s}">
          ${s}×
        </button>`,
    ).join('');

    const zoomHtml = [1, 2, 3, 4]
      .map(
        (z) => `<button class="wb-mini-btn ${this.zoom === z ? 'active' : ''}" data-zoom="${z}">${z}×</button>`,
      )
      .join('');

    const bgHtml: { id: BgMode; label: string }[] = [
      { id: 'dark', label: '暗格' },
      { id: 'checker', label: '透明格' },
      { id: 'stage', label: '夜空' },
      { id: 'light', label: '浅底' },
    ];

    this.root.innerHTML = `
      <div class="wb-backdrop">
        <div class="wb-shell">
          <div class="wb-topbar">
            <div class="wb-title-group">
              <span class="wb-badge">KEYFRAME STUDIO</span>
              <h2>动作关键帧调试工作台</h2>
              <span class="wb-hint">快捷键：<kbd>Space</kbd> 播放/暂停 · <kbd>←</kbd><kbd>→</kbd> 逐帧步进 · <kbd>↑</kbd><kbd>↓</kbd> 切换动作 · <kbd>ESC</kbd> 返回</span>
            </div>
            <div class="wb-top-actions">
              <button class="tool-btn" id="wb-btn-reset-clip" title="还原当前动作的原始关键帧与时长">↺ 还原当前动作</button>
              <button class="tool-btn gold-outline" id="wb-btn-copy-feedback">📋 复制调试反馈</button>
              <button class="tool-btn accent" id="wb-btn-close">✕ 返回对战 (ESC)</button>
            </div>
          </div>

          <div class="wb-body">
            <!-- LEFT: Fighter + Action Catalog -->
            <aside class="wb-sidebar">
              <div class="wb-fighter-tabs">
                ${FIGHTER_LIST.map(
                  (f) => `
                    <button class="wb-fighter-tab ${f.id === this.fighterId ? 'active' : ''}" data-fighter="${f.id}">
                      <img src="./assets/portraits/${f.id}.png" alt="${f.name}" />
                      <div>
                        <strong>${f.name}</strong>
                        <span>${f.englishName}</span>
                      </div>
                    </button>`,
                ).join('')}
              </div>
              <div class="wb-catalog-scroll">
                ${renderClipButtons('attack', '✦ 攻击与技能')}
                ${renderClipButtons('move', '✦ 移动与待机')}
                ${renderClipButtons('aerial', '✦ 跳跃 / 防御 / 受击')}
              </div>
            </aside>

            <!-- CENTER: Stage Preview + Transport + Filmstrip -->
            <section class="wb-main">
              <div class="wb-stage-wrap">
                <div class="wb-stage-hud-top">
                  <span id="wb-phase-badge" class="wb-phase-badge neutral">加载中...</span>
                  <div class="wb-view-toggles">
                    <span class="wb-group-lbl">缩放</span>${zoomHtml}
                    <span class="wb-sep"></span>
                    <span class="wb-group-lbl">背景</span>
                    ${bgHtml
                      .map(
                        (b) =>
                          `<button class="wb-mini-btn ${this.bgMode === b.id ? 'active' : ''}" data-bg="${b.id}">${b.label}</button>`,
                      )
                      .join('')}
                    <span class="wb-sep"></span>
                    <button class="wb-mini-btn ${this.showGuides ? 'active' : ''}" id="wb-tog-guides">标尺</button>
                    <button class="wb-mini-btn ${this.showOnionSkin ? 'active' : ''}" id="wb-tog-onion">洋葱皮</button>
                    <button class="wb-mini-btn ${this.showHitboxes ? 'active' : ''}" id="wb-tog-hitboxes">判定框</button>
                    <button class="wb-mini-btn" id="wb-tog-facing">朝向: ${this.facing === 1 ? '右 →' : '← 左'}</button>
                  </div>
                </div>

                <canvas id="wb-stage-canvas" width="540" height="340"></canvas>
                <div id="wb-readout" class="wb-readout">准备就绪</div>
              </div>

              <!-- Playback Transport + Speed Bar -->
              <div class="wb-transport">
                <div class="wb-transport-left">
                  <button class="tool-btn ${this.playing ? 'active' : ''}" id="wb-btn-play">
                    ${this.playing ? '⏸ 暂停 (Space)' : '▶ 播放 (Space)'}
                  </button>
                  <button class="tool-btn" id="wb-btn-prev" title="上一关键帧 (←)">⏮ 上一帧</button>
                  <button class="tool-btn" id="wb-btn-next" title="下一关键帧 (→)">⏭ 下一帧</button>
                  <button class="tool-btn ${this.loopPlayback ? 'active' : ''}" id="wb-btn-loop">
                    🔁 循环: ${this.loopPlayback ? '开' : '关'}
                  </button>
                </div>
                <div class="wb-speed-controls">
                  <span class="wb-group-lbl">播放速度</span>
                  ${speedPresetHtml}
                  <input id="wb-speed-slider" type="range" min="0.05" max="3" step="0.05" value="${this.speed}" />
                  <span id="wb-speed-val" class="wb-speed-val">${this.speed.toFixed(2)}×</span>
                </div>
              </div>

              <!-- Bottom Interactive Keyframe Filmstrip -->
              <div class="wb-filmstrip-section">
                <div class="wb-filmstrip-header">
                  <span>✦ 当前动作关键帧序列（点击单帧定格查看；可实时调帧时长或勾选跳过对比效果）</span>
                  <span id="wb-selected-inspector" class="wb-inspector-inline"></span>
                </div>
                <div id="wb-filmstrip" class="wb-filmstrip"></div>
              </div>
            </section>

            <!-- RIGHT: Selected Frame Notes + 128-Frame Atlas Picker -->
            <aside class="wb-inspector-panel">
              <div class="wb-panel-block">
                <div class="wb-panel-title">✦ 当前帧标记 / 反馈备注</div>
                <div id="wb-note-box" class="wb-note-box"></div>
              </div>

              <div class="wb-panel-block wb-atlas-block">
                <div class="wb-panel-title">✦ 全 128 帧图集库（点击格位可临时替换当前帧试看）</div>
                <div class="wb-sheet-tabs">
                  ${sheetKeys
                    .map(
                      (sk) =>
                        `<button class="wb-mini-btn ${sk === this.activeSheetTab ? 'active' : ''}" data-sheet="${sk}">${SHEET_LABELS[sk] ?? sk}</button>`,
                    )
                    .join('')}
                </div>
                <div id="wb-atlas-grid" class="wb-atlas-grid"></div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    `;

    this.stageCanvas = this.root.querySelector<HTMLCanvasElement>('#wb-stage-canvas');
    this.stageCtx = this.stageCanvas?.getContext('2d') ?? null;
    this.readoutEl = this.root.querySelector<HTMLElement>('#wb-readout');
    this.phaseBadgeEl = this.root.querySelector<HTMLElement>('#wb-phase-badge');

    this.bindEvents();
    this.renderFilmstrip(frames);
    this.renderSelectedInspector();
    this.renderAtlasGrid();
  }

  private hasUnsavedEdits(fighterId: string, clipKey: string): boolean {
    const draft = this.drafts.get(this.getDraftKey(fighterId, clipKey));
    const orig = this.sprites.getManifest(fighterId)?.clips[clipKey];
    if (!draft || !orig) return false;
    if (draft.length !== orig.frames.length) return true;
    for (let i = 0; i < draft.length; i++) {
      const f = draft[i]!;
      const o = orig.frames[i]!;
      if (!f.enabled || f.note.trim()) return true;
      if (f.ticks !== Math.max(1, o.ticks ?? orig.ticksPerFrame)) return true;
      if (this.formatCellTag(f.rect) !== this.formatCellTag(o)) return true;
    }
    return false;
  }

  private bindEvents(): void {
    this.root.querySelector('#wb-btn-close')?.addEventListener('click', () => this.hide());
    this.root.querySelector('#wb-btn-reset-clip')?.addEventListener('click', () => this.resetCurrentClipDraft());

    this.root.querySelector('#wb-btn-copy-feedback')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget as HTMLButtonElement;
      const report = this.buildFeedbackReport();
      try {
        await navigator.clipboard.writeText(report);
        btn.textContent = '✓ 已复制反馈到剪贴板！';
      } catch {
        window.prompt('复制以下调试反馈发给我即可：', report);
        btn.textContent = '✓ 已生成反馈';
      }
      if (this.copyStatusTimer) window.clearTimeout(this.copyStatusTimer);
      this.copyStatusTimer = window.setTimeout(() => {
        btn.textContent = '📋 复制调试反馈';
      }, 2200);
    });

    this.root.querySelectorAll<HTMLButtonElement>('.wb-fighter-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.fighter ?? 'firefly';
        if (id === this.fighterId) return;
        this.fighterId = id;
        this.tickPos = 0;
        this.selectedFrameIdx = 0;
        this.lastHighlightedIdx = -1;
        this.syncDefaultSheetTab();
        this.renderUI();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('.wb-clip-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.clip;
        if (key) this.selectClip(key);
      });
    });

    this.root.querySelector('#wb-btn-play')?.addEventListener('click', () => {
      this.playing = !this.playing;
      this.updateTransportButtons();
    });
    this.root.querySelector('#wb-btn-prev')?.addEventListener('click', () => this.stepFrame(-1));
    this.root.querySelector('#wb-btn-next')?.addEventListener('click', () => this.stepFrame(1));
    this.root.querySelector('#wb-btn-loop')?.addEventListener('click', () => {
      this.loopPlayback = !this.loopPlayback;
      this.renderUI();
    });

    const speedSlider = this.root.querySelector<HTMLInputElement>('#wb-speed-slider');
    const speedVal = this.root.querySelector<HTMLElement>('#wb-speed-val');
    speedSlider?.addEventListener('input', () => {
      this.speed = Number(speedSlider.value);
      if (speedVal) speedVal.textContent = `${this.speed.toFixed(2)}×`;
      this.root.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) => {
        b.classList.toggle('active', Math.abs(Number(b.dataset.speed) - this.speed) < 0.01);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.speed = Number(btn.dataset.speed ?? 1);
        if (speedSlider) speedSlider.value = String(this.speed);
        if (speedVal) speedVal.textContent = `${this.speed.toFixed(2)}×`;
        this.root.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-zoom]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.zoom = Number(btn.dataset.zoom ?? 3);
        this.renderUI();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-bg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.bgMode = (btn.dataset.bg as BgMode) ?? 'dark';
        this.renderUI();
      });
    });

    this.root.querySelector('#wb-tog-guides')?.addEventListener('click', () => {
      this.showGuides = !this.showGuides;
      this.renderUI();
    });
    this.root.querySelector('#wb-tog-onion')?.addEventListener('click', () => {
      this.showOnionSkin = !this.showOnionSkin;
      this.renderUI();
    });
    this.root.querySelector('#wb-tog-hitboxes')?.addEventListener('click', () => {
      this.showHitboxes = !this.showHitboxes;
      this.renderUI();
    });
    this.root.querySelector('#wb-tog-facing')?.addEventListener('click', () => {
      this.facing = this.facing === 1 ? -1 : 1;
      this.renderUI();
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-sheet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeSheetTab = btn.dataset.sheet ?? 'default';
        this.root.querySelectorAll<HTMLButtonElement>('[data-sheet]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        this.renderAtlasGrid();
      });
    });
  }

  private drawThumbnail(canvas: HTMLCanvasElement, rect: SpriteFrameRect): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const img = this.sprites.getSheetImage(this.fighterId, rect.sheetKey ?? 'default');
    if (!img) {
      // Retry briefly if sheet image is still finishing load
      window.setTimeout(() => this.drawThumbnail(canvas, rect), 180);
      return;
    }
    // Crop tightly around the character region (120x120 centered on anchorX=100, foot=192)
    const sx = rect.x + 40;
    const sy = rect.y + 78;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, sx, sy, 120, 120, 0, 0, canvas.width, canvas.height);
  }

  private renderFilmstrip(frames: EditableFrame[]): void {
    const strip = this.root.querySelector<HTMLElement>('#wb-filmstrip');
    if (!strip) return;
    strip.innerHTML = '';
    this.frameCards = [];

    frames.forEach((frame, idx) => {
      const card = document.createElement('div');
      card.className = `wb-frame-card ${!frame.enabled ? 'disabled' : ''} ${idx === this.selectedFrameIdx ? 'selected' : ''} ${frame.note.trim() ? 'has-note' : ''}`;

      const tag = this.formatCellTag(frame.rect);
      card.innerHTML = `
        <div class="wb-frame-top">
          <span class="wb-frame-num">#${idx + 1}</span>
          <button class="wb-frame-skip" title="临时跳过此帧以对比流畅度">${frame.enabled ? '👁' : '✕'}</button>
        </div>
        <canvas class="wb-thumb" width="76" height="76"></canvas>
        <div class="wb-frame-tag">${tag}</div>
        <div class="wb-frame-ticks">
          <button class="wb-tick-dec" title="减少停留帧数">-</button>
          <span>${frame.ticks}f</span>
          <button class="wb-tick-inc" title="增加停留帧数">+</button>
        </div>
      `;

      const thumb = card.querySelector<HTMLCanvasElement>('.wb-thumb')!;
      this.drawThumbnail(thumb, frame.rect);

      card.addEventListener('click', (ev) => {
        const t = ev.target as HTMLElement;
        if (t.closest('button')) return;
        this.jumpToFrame(idx, true);
        this.frameCards.forEach((c, i) => c.classList.toggle('selected', i === idx));
      });

      card.querySelector('.wb-frame-skip')?.addEventListener('click', () => {
        frame.enabled = !frame.enabled;
        this.renderFilmstrip(frames);
        this.renderSelectedInspector();
      });

      card.querySelector('.wb-tick-dec')?.addEventListener('click', () => {
        frame.ticks = Math.max(1, frame.ticks - 1);
        this.renderFilmstrip(frames);
        this.renderSelectedInspector();
      });

      card.querySelector('.wb-tick-inc')?.addEventListener('click', () => {
        frame.ticks = Math.min(60, frame.ticks + 1);
        this.renderFilmstrip(frames);
        this.renderSelectedInspector();
      });

      strip.appendChild(card);
      this.frameCards.push(card);
    });
  }

  private renderSelectedInspector(): void {
    const frames = this.getDraftFrames(this.fighterId, this.clipKey);
    const frame = frames[this.selectedFrameIdx];
    const inline = this.root.querySelector<HTMLElement>('#wb-selected-inspector');
    const noteBox = this.root.querySelector<HTMLElement>('#wb-note-box');

    if (!frame) {
      if (inline) inline.textContent = '';
      if (noteBox) noteBox.innerHTML = '<div class="wb-empty">无关键帧</div>';
      return;
    }

    const tag = this.formatCellTag(frame.rect);
    if (inline) {
      inline.textContent = `选中：#${this.selectedFrameIdx + 1} [${tag}] · ${frame.ticks}f`;
    }

    if (!noteBox) return;
    noteBox.innerHTML = `
      <div class="wb-note-meta">
        <strong>第 #${this.selectedFrameIdx + 1} 帧</strong>
        <code>${tag}</code>
        <span>停留 ${frame.ticks}f</span>
      </div>
      <div class="wb-quick-tags">
        ${QUICK_NOTE_TAGS.map((t) => `<button class="wb-tag-pill" data-tag="${t}">+ ${t}</button>`).join('')}
      </div>
      <textarea id="wb-note-input" rows="2" placeholder="输入对这一帧的微调意见（如：剑光偏左 / 头偏大 / 建议换成 s05 (1,0)）...">${frame.note}</textarea>
    `;

    const textarea = noteBox.querySelector<HTMLTextAreaElement>('#wb-note-input');
    textarea?.addEventListener('input', () => {
      frame.note = textarea.value;
      this.frameCards[this.selectedFrameIdx]?.classList.toggle('has-note', Boolean(frame.note.trim()));
    });

    noteBox.querySelectorAll<HTMLButtonElement>('.wb-tag-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.tag ?? '';
        if (!t) return;
        frame.note = frame.note.trim() ? `${frame.note.trim()}，${t}` : t;
        if (textarea) textarea.value = frame.note;
        this.frameCards[this.selectedFrameIdx]?.classList.toggle('has-note', true);
      });
    });
  }

  private renderAtlasGrid(): void {
    const grid = this.root.querySelector<HTMLElement>('#wb-atlas-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const sk = this.activeSheetTab;
    const cols = sk === 'default' ? 8 : 4;
    const rows = 4;
    grid.style.gridTemplateColumns = `repeat(${cols === 8 ? 4 : 4}, 1fr)`;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const rect: SpriteFrameRect = {
          x: c * 200,
          y: r * 200,
          w: 200,
          h: 200,
          ...(sk === 'default' ? {} : { sheetKey: sk }),
          anchorX: 100,
          anchorY: 192,
        };
        const btn = document.createElement('button');
        btn.className = 'wb-atlas-cell';
        const shortTag = `${sk === 'default' ? 'base' : sk} (${c},${r})`;
        btn.title = `点击将当前选中帧 #${this.selectedFrameIdx + 1} 临时替换为 ${shortTag}（按住 Shift 点击可追加到末尾）`;
        btn.innerHTML = `
          <canvas width="64" height="64"></canvas>
          <span>(${c},${r})</span>
        `;
        const cvs = btn.querySelector<HTMLCanvasElement>('canvas')!;
        this.drawThumbnail(cvs, rect);

        btn.addEventListener('click', (ev) => {
          const frames = this.getDraftFrames(this.fighterId, this.clipKey);
          if (ev.shiftKey) {
            frames.push({ rect: { ...rect }, ticks: 3, enabled: true, note: '' });
            this.selectedFrameIdx = frames.length - 1;
          } else if (frames[this.selectedFrameIdx]) {
            frames[this.selectedFrameIdx]!.rect = { ...rect };
          }
          this.renderFilmstrip(frames);
          this.renderSelectedInspector();
          this.jumpToFrame(this.selectedFrameIdx, true);
        });

        grid.appendChild(btn);
      }
    }
  }
}
