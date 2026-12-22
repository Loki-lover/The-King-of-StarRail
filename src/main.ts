import './style.css';

import { SynthAudio } from '@audio/synthAudio';
import { FIGHTER_LIST, getFighterDef } from '@game/data/roster';
import { getStageDef, STAGE_LIST } from '@game/data/stages';
import { GameSession, type PlayMode } from '@game/session/gameSession';
import { LocalInputManager } from '@input/keyboardInput';
import { CanvasRenderer } from '@render/canvasRenderer';
import { AnimationWorkbench } from './studio/animationWorkbench';

function requireEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing required element #${id}`);
  return el as T;
}

function bootstrap(): void {
  const canvas = requireEl<HTMLCanvasElement>('game-canvas');
  const hudCanvas = requireEl<HTMLCanvasElement>('hud-canvas');
  const overlayRoot = requireEl<HTMLDivElement>('overlay-root');
  const btnSelectModal = requireEl<HTMLButtonElement>('btn-select-modal');
  const btnStage = requireEl<HTMLButtonElement>('btn-stage');
  const btnMode2p = requireEl<HTMLButtonElement>('btn-mode-2p');
  const btnModeCpu = requireEl<HTMLButtonElement>('btn-mode-cpu');
  const btnModeTraining = requireEl<HTMLButtonElement>('btn-mode-training');
  const btnDebug = requireEl<HTMLButtonElement>('btn-debug');
  const btnWorkbench = requireEl<HTMLButtonElement>('btn-workbench');
  const btnRollbackSim = requireEl<HTMLButtonElement>('btn-rollback-sim');
  const btnMute = requireEl<HTMLButtonElement>('btn-mute');
  const btnRestart = requireEl<HTMLButtonElement>('btn-restart');
  const workbenchRoot = requireEl<HTMLDivElement>('workbench-root');

  const input = new LocalInputManager();
  const audio = new SynthAudio();
  const renderer = new CanvasRenderer(canvas, hudCanvas);

  const session = new GameSession({
    p1Id: 'firefly',
    p2Id: 'danheng',
    stageId: 'penacony',
    mode: '2p',
    rollbackSimLatencyFrames: 0,
  });

  let selectModalOpen = false;
  let draftP1 = session.getP1Id();
  let draftP2 = session.getP2Id();
  let draftStage = session.getStageId();

  const syncRendererReset = () => {
    const p1Def = getFighterDef(session.getP1Id());
    const p2Def = getFighterDef(session.getP2Id());
    renderer.reset(p1Def.maxHp, p2Def.maxHp);
  };
  syncRendererReset();

  const workbench = new AnimationWorkbench(workbenchRoot, renderer.sprites, () => {
    updateToolbarState();
  });
  const reopenHint = workbench.hydrateFromStorage();

  const updateToolbarState = () => {
    const mode = session.getMode();
    const stageDef = getStageDef(session.getStageId());
    btnStage.textContent = `舞台: ${stageDef.name.split(' · ')[0]}`;
    btnMode2p.classList.toggle('active', mode === '2p');
    btnModeCpu.classList.toggle('active', mode === 'cpu');
    btnModeTraining.classList.toggle('active', mode === 'training');
    btnDebug.classList.toggle('active', renderer.showDebug);
    btnWorkbench.classList.toggle('active', workbench.isOpen());
    btnSelectModal.classList.toggle('active', selectModalOpen);

    const simFrames = session.getRollbackSimLatency();
    btnRollbackSim.classList.toggle('active', simFrames > 0);
    btnRollbackSim.textContent = simFrames > 0 ? `回滚模拟: ${simFrames}f` : '回滚模拟: 关';

    btnMute.textContent = audio.isMuted() ? '音效: 关' : '音效: 开';
    btnMute.classList.toggle('active', !audio.isMuted());
  };

  const renderSelectModal = () => {
    if (!selectModalOpen) {
      overlayRoot.innerHTML = '';
      return;
    }

    const p1Cards = FIGHTER_LIST.map(
      (f) => `
      <button class="fighter-option ${draftP1 === f.id ? 'selected-p1' : ''}" data-slot="0" data-fighter="${f.id}">
        <img src="./assets/portraits/${f.id}.png" alt="${f.name}" />
        <div class="fighter-meta">
          <strong>${f.name}</strong>
          <span>${f.title}</span>
        </div>
      </button>`,
    ).join('');

    const p2Cards = FIGHTER_LIST.map(
      (f) => `
      <button class="fighter-option ${draftP2 === f.id ? 'selected-p2' : ''}" data-slot="1" data-fighter="${f.id}">
        <img src="./assets/portraits/${f.id}.png" alt="${f.name}" />
        <div class="fighter-meta">
          <strong>${f.name}</strong>
          <span>${f.title}</span>
        </div>
      </button>`,
    ).join('');

    const stageCards = STAGE_LIST.map(
      (s) => `
      <button class="stage-option ${draftStage === s.id ? 'selected' : ''}" data-stage="${s.id}">
        <img src="${s.backgroundUrl}" alt="${s.name}" />
        <strong>${s.name}</strong>
        <span>${s.subtitle}</span>
      </button>`,
    ).join('');

    overlayRoot.innerHTML = `
      <div class="select-modal" id="select-backdrop">
        <div class="select-card">
          <div class="select-header">
            <span class="select-title">✦ STAR RAIL VERSUS // 角色与跃层舞台配置</span>
            <button class="tool-btn" id="btn-close-select">取消 (ESC)</button>
          </div>
          <div class="select-grid">
            <div>
              <div class="select-section-label"><span class="p-tag p1">P1</span> 选择角色</div>
              <div class="fighter-row">${p1Cards}</div>
            </div>
            <div>
              <div class="select-section-label"><span class="p-tag p2">P2</span> 选择角色</div>
              <div class="fighter-row">${p2Cards}</div>
            </div>
          </div>
          <div>
            <div class="select-section-label">✦ 选择跃层平台舞台（支持跳跃落脚 / ↓+格挡下穿）</div>
            <div class="stage-row">${stageCards}</div>
          </div>
          <div class="select-actions">
            <button class="btn-fight" id="btn-confirm-fight">开始对决 · FIGHT!</button>
          </div>
        </div>
      </div>
    `;

    overlayRoot.querySelectorAll<HTMLButtonElement>('.fighter-option').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = btn.dataset.slot;
        const id = btn.dataset.fighter ?? 'firefly';
        if (slot === '0') draftP1 = id;
        else draftP2 = id;
        renderSelectModal();
      });
    });

    overlayRoot.querySelectorAll<HTMLButtonElement>('.stage-option').forEach((btn) => {
      btn.addEventListener('click', () => {
        draftStage = btn.dataset.stage ?? 'penacony';
        renderSelectModal();
      });
    });

    overlayRoot.querySelector('#btn-close-select')?.addEventListener('click', () => {
      selectModalOpen = false;
      renderSelectModal();
      updateToolbarState();
    });

    overlayRoot.querySelector('#btn-confirm-fight')?.addEventListener('click', () => {
      audio.unlock();
      session.setFighters(draftP1, draftP2);
      session.setStage(draftStage);
      selectModalOpen = false;
      renderSelectModal();
      syncRendererReset();
      updateToolbarState();
    });
  };

  const toggleSelectModal = () => {
    selectModalOpen = !selectModalOpen;
    if (selectModalOpen) {
      draftP1 = session.getP1Id();
      draftP2 = session.getP2Id();
      draftStage = session.getStageId();
    }
    renderSelectModal();
    updateToolbarState();
  };

  const cycleStage = () => {
    audio.unlock();
    const idx = STAGE_LIST.findIndex((s) => s.id === session.getStageId());
    const next = STAGE_LIST[(idx + 1) % STAGE_LIST.length]!;
    session.setStage(next.id);
    syncRendererReset();
    updateToolbarState();
  };

  const switchMode = (mode: PlayMode) => {
    audio.unlock();
    session.setMode(mode);
    if (mode === 'training') {
      renderer.showDebug = true;
    }
    syncRendererReset();
    updateToolbarState();
  };

  btnSelectModal.addEventListener('click', toggleSelectModal);
  btnStage.addEventListener('click', cycleStage);
  btnMode2p.addEventListener('click', () => switchMode('2p'));
  btnModeCpu.addEventListener('click', () => switchMode('cpu'));
  btnModeTraining.addEventListener('click', () => switchMode('training'));

  btnDebug.addEventListener('click', () => {
    renderer.showDebug = !renderer.showDebug;
    updateToolbarState();
  });

  btnWorkbench.addEventListener('click', () => {
    if (selectModalOpen) {
      selectModalOpen = false;
      renderSelectModal();
    }
    workbench.toggle(session.getP1Id());
    updateToolbarState();
  });

  btnRollbackSim.addEventListener('click', () => {
    const nextLatency = session.getRollbackSimLatency() > 0 ? 0 : 4;
    session.setRollbackSimLatency(nextLatency);
    if (nextLatency > 0) {
      renderer.showDebug = true;
    }
    syncRendererReset();
    updateToolbarState();
  });

  btnMute.addEventListener('click', () => {
    audio.setMuted(!audio.isMuted());
    if (!audio.isMuted()) audio.unlock();
    updateToolbarState();
  });

  btnRestart.addEventListener('click', () => {
    audio.unlock();
    session.reset();
    syncRendererReset();
  });

  window.addEventListener('keydown', (e: KeyboardEvent) => {
    audio.unlock();
    if (workbench.isOpen()) {
      if (workbench.handleKeyDown(e)) return;
    }
    if (e.code === 'F2') {
      e.preventDefault();
      if (selectModalOpen) {
        selectModalOpen = false;
        renderSelectModal();
      }
      workbench.toggle(session.getP1Id());
      updateToolbarState();
      return;
    }
    if (e.code === 'Tab') {
      e.preventDefault();
      toggleSelectModal();
    } else if (e.code === 'Escape' && selectModalOpen) {
      e.preventDefault();
      selectModalOpen = false;
      renderSelectModal();
      updateToolbarState();
    } else if (e.code === 'F1') {
      e.preventDefault();
      renderer.showDebug = !renderer.showDebug;
      updateToolbarState();
    } else if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey && !selectModalOpen) {
      session.reset();
      syncRendererReset();
    } else if (e.code === 'KeyM' && !e.ctrlKey && !e.metaKey && !selectModalOpen) {
      audio.setMuted(!audio.isMuted());
      updateToolbarState();
    }
  });

  updateToolbarState();

  // Reopen right back into the exact clip after Vite saves spriteManifests.ts, or via ?studio=1 / #studio
  if (reopenHint) {
    workbench.show(reopenHint.fighterId, reopenHint.clipKey, reopenHint.banner);
    updateToolbarState();
  } else if (
    new URLSearchParams(window.location.search).has('studio') ||
    window.location.hash === '#studio'
  ) {
    workbench.show(session.getP1Id());
    updateToolbarState();
  }

  let lastTimestamp = performance.now();
  const loop = (now: number) => {
    const deltaMs = now - lastTimestamp;
    lastTimestamp = now;

    if (workbench.isOpen()) {
      workbench.updateAndRender(deltaMs);
      requestAnimationFrame(loop);
      return;
    }

    if (!selectModalOpen) {
      const activeStage = getStageDef(session.getStageId());
      session.update(
        deltaMs,
        () => input.samplePlayer(0),
        () => input.samplePlayer(1),
        (events) => {
          renderer.handleEvents(events, activeStage);
          audio.handleEvents(events);
        },
      );
    }

    const state = session.getState();
    const defs = [
      getFighterDef(state.fighters[0].fighterId),
      getFighterDef(state.fighters[1].fighterId),
    ] as const;
    const stage = getStageDef(state.stageId);

    renderer.render(state, defs, stage, session.getRollbackStats(), session.getPeerChecksum());
    requestAnimationFrame(loop);
  };

  requestAnimationFrame(loop);
}

bootstrap();
