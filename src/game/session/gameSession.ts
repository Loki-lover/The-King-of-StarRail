import { computeCpuInput } from '@engine/ai/cpuController';
import { FIXED_DT_MS } from '@engine/core/constants';
import { createInitialGameState } from '@engine/core/stateFactory';
import { ReplayRecorder } from '@engine/netcode/replay';
import { RollbackEngine } from '@engine/netcode/rollbackEngine';
import { MockLatencyTransportPair } from '@engine/netcode/transport';
import type { FrameInput } from '@engine/types/input';
import type { RollbackStats } from '@engine/types/netcode';
import type { GameState, SimEvent } from '@engine/types/state';
import { FIGHTER_ROSTER, getFighterDef } from '@game/data/roster';
import { getStageDef, STAGE_MAP } from '@game/data/stages';

export type PlayMode = '2p' | 'cpu' | 'training';

export interface SessionOptions {
  p1Id: string;
  p2Id: string;
  stageId?: string;
  mode: PlayMode;
  rollbackSimLatencyFrames?: number;
  seed?: number;
}

/**
 * Coordinates the fixed-timestep 60 FPS accumulator loop, input providers,
 * stage platforms, RollbackEngine (both offline and simulated-network rollback), and events.
 */
export class GameSession {
  private mode: PlayMode;
  private p1Id: string;
  private p2Id: string;
  private stageId: string;
  private seed: number;
  private rollbackSimLatency: number;

  private engine!: RollbackEngine;
  private peerEngine: RollbackEngine | null = null;
  private mockTransport: MockLatencyTransportPair | null = null;
  private recorder!: ReplayRecorder;

  private accumulatorMs = 0;
  private lastEvents: SimEvent[] = [];

  constructor(options: SessionOptions) {
    this.p1Id = options.p1Id;
    this.p2Id = options.p2Id;
    this.stageId = options.stageId ?? 'penacony';
    this.mode = options.mode;
    this.seed = options.seed ?? 0x57a44a11;
    this.rollbackSimLatency = options.rollbackSimLatencyFrames ?? 0;
    this.reset();
  }

  getMode(): PlayMode {
    return this.mode;
  }

  getP1Id(): string {
    return this.p1Id;
  }

  getP2Id(): string {
    return this.p2Id;
  }

  getStageId(): string {
    return this.stageId;
  }

  getRollbackSimLatency(): number {
    return this.rollbackSimLatency;
  }

  setMode(mode: PlayMode): void {
    this.mode = mode;
    this.reset();
  }

  setFighters(p1Id: string, p2Id: string): void {
    this.p1Id = p1Id;
    this.p2Id = p2Id;
    this.reset();
  }

  setStage(stageId: string): void {
    this.stageId = stageId;
    this.reset();
  }

  setRollbackSimLatency(frames: number): void {
    this.rollbackSimLatency = Math.max(0, frames);
    this.reset();
  }

  reset(): void {
    const p1Def = getFighterDef(this.p1Id);
    const p2Def = getFighterDef(this.p2Id);
    const initial = createInitialGameState(p1Def, p2Def, {
      seed: this.seed,
      stageId: this.stageId,
      stage: getStageDef(this.stageId),
      trainingMode: this.mode === 'training',
      skipIntro: this.mode === 'training',
    });

    this.recorder = new ReplayRecorder(this.seed, this.p1Id, this.p2Id);
    this.accumulatorMs = 0;
    this.lastEvents = [];

    if (this.rollbackSimLatency > 0) {
      this.mockTransport = new MockLatencyTransportPair(this.rollbackSimLatency);
      this.engine = new RollbackEngine(initial, FIGHTER_ROSTER, {
        stages: STAGE_MAP,
        localPlayer: 0,
        transport: this.mockTransport.endpointA,
        config: { inputDelay: 0, maxRollbackFrames: 20, inputRedundancy: 10 },
      });
      this.peerEngine = new RollbackEngine(initial, FIGHTER_ROSTER, {
        stages: STAGE_MAP,
        localPlayer: 1,
        transport: this.mockTransport.endpointB,
        config: { inputDelay: 0, maxRollbackFrames: 20, inputRedundancy: 10 },
      });
    } else {
      this.mockTransport = null;
      this.peerEngine = null;
      this.engine = new RollbackEngine(initial, FIGHTER_ROSTER, {
        stages: STAGE_MAP,
      });
    }
  }

  getState(): Readonly<GameState> {
    return this.engine.getState();
  }

  getRollbackStats(): RollbackStats {
    return this.engine.getStats();
  }

  getPeerChecksum(): number | null {
    return this.peerEngine ? this.peerEngine.getChecksum() : null;
  }

  getReplayData() {
    return this.recorder.export();
  }

  update(
    deltaMs: number,
    sampleP1: () => FrameInput,
    sampleP2: () => FrameInput,
    onEvents?: (events: SimEvent[]) => void,
  ): number {
    const clampedDelta = Math.min(deltaMs, FIXED_DT_MS * 4);
    this.accumulatorMs += clampedDelta;
    let steps = 0;

    while (this.accumulatorMs >= FIXED_DT_MS) {
      this.accumulatorMs -= FIXED_DT_MS;
      const p1Input = sampleP1();
      const p2Input =
        this.mode === 'cpu'
          ? computeCpuInput(this.engine.getState() as GameState, 1)
          : sampleP2();

      this.recorder.recordFrame(p1Input, p2Input);

      let events: SimEvent[];
      if (this.mockTransport && this.peerEngine) {
        this.mockTransport.stepClock();
        events = this.engine.advanceNetworked(p1Input);
        this.peerEngine.advanceNetworked(p2Input);
      } else {
        events = this.engine.advanceLocal(p1Input, p2Input);
      }

      this.lastEvents = events;
      if (onEvents && events.length > 0) {
        onEvents(events);
      }
      steps += 1;
    }

    return steps;
  }

  getLastEvents(): readonly SimEvent[] {
    return this.lastEvents;
  }
}
