import './style.css';

import { SynthAudio } from '@audio/synthAudio';
import { getFighterDef } from '@game/data/roster';
import { getStageDef, STAGE_LIST } from '@game/data/stages';
import { GameSession, type PlayMode } from '@game/session/gameSession';
import { LocalInputManager } from '@input/keyboardInput';
import { CanvasRenderer } from '@render/canvasRenderer';
import { AnimationWorkbench } from './studio/animationWorkbench';
import { VersusSelectOverlay } from './ui/versusSelect';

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

  const syncRendererReset = () => {
    const p1Def = getFighterDef(session.getP1Id());
    const p2Def = getFighterDef(session.getP2Id());
    renderer.reset(p1Def.maxHp, p2Def.maxHp, getStageDef(session.getStageId()));
  };
  syncRendererReset();

  const workbench = new AnimationWorkbench(workbenchRoot, renderer.sprites, () => {
    updateToolbarState();
  });
  const reopenHint = workbench.hydrateFromStorage();

  const versusSelect = new VersusSelectOverlay(overlayRoot, renderer.sprites, audio, {
    onConfirm: (p1Id, p2Id, stageId) => {
      audio.unlock();
      session.setFighters(p1Id, p2Id);
      session.setStage(stageId);
      syncRendererReset();
      updateToolbarState();
    },
    onClose: () => {
      updateToolbarState();
    },
  });

  const updateToolbarState = () => {
    const mode = session.getMode();
    const stageDef = getStageDef(session.getStageId());
    btnStage.textContent = `舞台: ${stageDef.name.split(' · ')[0]}`;
    btnMode2p.classList.toggle('active', mode === '2p');
    btnModeCpu.classList.toggle('active', mode === 'cpu');
    btnModeTraining.classList.toggle('active', mode === 'training');
    btnDebug.classList.toggle('active', renderer.showDebug);
    btnWorkbench.classList.toggle('active', workbench.isOpen());
    btnSelectModal.classList.toggle('active', versusSelect.isOpen());

    const simFrames = session.getRollbackSimLatency();
    btnRollbackSim.classList.toggle('active', simFrames > 0);
    btnRollbackSim.textContent = simFrames > 0 ? `回滚模拟: ${simFrames}f` : '回滚模拟: 关';

    btnMute.textContent = audio.isMuted() ? '音效: 关' : '音效: 开';
    btnMute.classList.toggle('active', !audio.isMuted());
  };

  const toggleSelectModal = () => {
    audio.unlock();
    if (versusSelect.isOpen()) {
      audio.playUiCancel();
      versusSelect.close();
    } else {
      audio.playUiMove();
      versusSelect.open(
        session.getP1Id(),
        session.getP2Id(),
        session.getStageId(),
        session.getMode(),
      );
      updateToolbarState();
    }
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
    if (versusSelect.isOpen()) {
      versusSelect.close();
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
      if (versusSelect.isOpen()) {
        versusSelect.close();
      }
      workbench.toggle(session.getP1Id());
      updateToolbarState();
      return;
    }
    if (e.code === 'Tab') {
      e.preventDefault();
      toggleSelectModal();
      return;
    }
    if (versusSelect.isOpen()) {
      if (versusSelect.handleKeyDown(e)) return;
    }
    if (e.code === 'F1') {
      e.preventDefault();
      renderer.showDebug = !renderer.showDebug;
      updateToolbarState();
    } else if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey && !versusSelect.isOpen()) {
      session.reset();
      syncRendererReset();
    } else if (e.code === 'KeyM' && !e.ctrlKey && !e.metaKey && !versusSelect.isOpen()) {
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

    if (versusSelect.isOpen()) {
      versusSelect.updateAndRender(deltaMs);
    } else {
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
