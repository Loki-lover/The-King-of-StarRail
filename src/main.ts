import './style.css';

import { SynthAudio } from '@audio/synthAudio';
import { FIGHTER_LIST, getFighterDef } from '@game/data/roster';
import { GameSession, type PlayMode } from '@game/session/gameSession';
import { LocalInputManager } from '@input/keyboardInput';
import { CanvasRenderer } from '@render/canvasRenderer';

function requireEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing required element #${id}`);
  return el as T;
}

function bootstrap(): void {
  const canvas = requireEl<HTMLCanvasElement>('game-canvas');
  const btnP1Char = requireEl<HTMLButtonElement>('btn-p1-char');
  const btnP2Char = requireEl<HTMLButtonElement>('btn-p2-char');
  const btnMode2p = requireEl<HTMLButtonElement>('btn-mode-2p');
  const btnModeCpu = requireEl<HTMLButtonElement>('btn-mode-cpu');
  const btnModeTraining = requireEl<HTMLButtonElement>('btn-mode-training');
  const btnDebug = requireEl<HTMLButtonElement>('btn-debug');
  const btnRollbackSim = requireEl<HTMLButtonElement>('btn-rollback-sim');
  const btnMute = requireEl<HTMLButtonElement>('btn-mute');
  const btnRestart = requireEl<HTMLButtonElement>('btn-restart');

  const input = new LocalInputManager();
  const audio = new SynthAudio();
  const renderer = new CanvasRenderer(canvas);

  const session = new GameSession({
    p1Id: 'firefly',
    p2Id: 'danheng',
    mode: '2p',
    rollbackSimLatencyFrames: 0,
  });

  const syncRendererReset = () => {
    const p1Def = getFighterDef(session.getP1Id());
    const p2Def = getFighterDef(session.getP2Id());
    renderer.reset(p1Def.maxHp, p2Def.maxHp);
  };
  syncRendererReset();

  const updateToolbarState = () => {
    const mode = session.getMode();
    btnP1Char.textContent = `P1: ${getFighterDef(session.getP1Id()).name}`;
    btnP2Char.textContent = `P2: ${getFighterDef(session.getP2Id()).name}`;
    btnMode2p.classList.toggle('active', mode === '2p');
    btnModeCpu.classList.toggle('active', mode === 'cpu');
    btnModeTraining.classList.toggle('active', mode === 'training');
    btnDebug.classList.toggle('active', renderer.showDebug);

    const simFrames = session.getRollbackSimLatency();
    btnRollbackSim.classList.toggle('active', simFrames > 0);
    btnRollbackSim.textContent = simFrames > 0 ? `回滚模拟: ${simFrames}f` : '回滚模拟: 关';

    btnMute.textContent = audio.isMuted() ? '音效: 关' : '音效: 开';
    btnMute.classList.toggle('active', !audio.isMuted());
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

  const cycleFighter = (slot: 0 | 1) => {
    audio.unlock();
    const currId = slot === 0 ? session.getP1Id() : session.getP2Id();
    const idx = FIGHTER_LIST.findIndex((f) => f.id === currId);
    const next = FIGHTER_LIST[(idx + 1) % FIGHTER_LIST.length]!;
    if (slot === 0) {
      session.setFighters(next.id, session.getP2Id());
    } else {
      session.setFighters(session.getP1Id(), next.id);
    }
    syncRendererReset();
    updateToolbarState();
  };

  btnP1Char.addEventListener('click', () => cycleFighter(0));
  btnP2Char.addEventListener('click', () => cycleFighter(1));
  btnMode2p.addEventListener('click', () => switchMode('2p'));
  btnModeCpu.addEventListener('click', () => switchMode('cpu'));
  btnModeTraining.addEventListener('click', () => switchMode('training'));

  btnDebug.addEventListener('click', () => {
    renderer.showDebug = !renderer.showDebug;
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

  // Global hotkeys (F1: Debug boxes, R: Instant Rematch, M: Mute).
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    audio.unlock();
    if (e.code === 'F1') {
      e.preventDefault();
      renderer.showDebug = !renderer.showDebug;
      updateToolbarState();
    } else if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey) {
      session.reset();
      syncRendererReset();
    } else if (e.code === 'KeyM' && !e.ctrlKey && !e.metaKey) {
      audio.setMuted(!audio.isMuted());
      updateToolbarState();
    }
  });

  updateToolbarState();

  // Main 60 FPS fixed-timestep render loop.
  let lastTimestamp = performance.now();
  const loop = (now: number) => {
    const deltaMs = now - lastTimestamp;
    lastTimestamp = now;

    session.update(
      deltaMs,
      () => input.samplePlayer(0),
      () => input.samplePlayer(1),
      (events) => {
        renderer.handleEvents(events);
        audio.handleEvents(events);
      },
    );

    const state = session.getState();
    const defs = [
      getFighterDef(state.fighters[0].fighterId),
      getFighterDef(state.fighters[1].fighterId),
    ] as const;

    renderer.render(state, defs, session.getRollbackStats(), session.getPeerChecksum());
    requestAnimationFrame(loop);
  };

  requestAnimationFrame(loop);
}

bootstrap();
