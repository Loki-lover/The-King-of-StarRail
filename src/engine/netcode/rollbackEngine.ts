import { cloneGameState, hashGameState } from '../core/stateFactory';
import { stepSimulation } from '../core/simulation';
import type { FighterDef } from '../types/fighter';
import { type FrameInput, InputBits, sanitizeInput } from '../types/input';
import type {
  INetTransport,
  InputPacket,
  RollbackConfig,
  RollbackStats,
} from '../types/netcode';
import type { StageDef } from '../types/stage';
import type { GameState, PlayerIndex, SimEvent } from '../types/state';

export const DEFAULT_ROLLBACK_CONFIG: RollbackConfig = {
  inputDelay: 0,
  maxRollbackFrames: 16,
  inputRedundancy: 8,
  checksumInterval: 30,
};

interface FrameInputRecord {
  p0: FrameInput;
  p1: FrameInput;
}

/**
 * GGPO-style Rollback Netcode Engine wrapping the pure deterministic simulation.
 *
 * Frame indexing convention:
 * - Initial state has `state.frame === 0`.
 * - Snapshot `snapshots.get(f)` stores the exact GameState BEFORE stepping frame `f`.
 * - Stepping frame `f` applies inputs indexed at `f` and produces `state.frame === f + 1`.
 */
export class RollbackEngine {
  private state: GameState;
  private readonly roster: Record<string, FighterDef>;
  private readonly stages?: Record<string, StageDef>;
  private readonly config: RollbackConfig;

  /** Snapshot stored BEFORE simulating frame f (so snapshot[f].frame === f). */
  private readonly snapshots = new Map<number, GameState>();
  /** Actual inputs used when frame f was last simulated. */
  private readonly simulatedInputs = new Map<number, FrameInputRecord>();
  /** Confirmed inputs per player keyed by input frame f. */
  private readonly confirmedInputs: [Map<number, FrameInput>, Map<number, FrameInput>] = [
    new Map(),
    new Map(),
  ];
  /** Highest contiguous confirmed input frame per player (-1 = none yet). */
  private readonly highestConfirmed: [number, number] = [-1, -1];
  /** Periodic checksums recorded per state.frame for desync verification. */
  private readonly localChecksums = new Map<number, number>();

  private lastRollbackDepth = 0;
  private maxObservedRollback = 0;
  private totalRollbacks = 0;
  private desyncDetected = false;

  private readonly localPlayer: PlayerIndex | null;
  private readonly transport: INetTransport | null;

  constructor(
    initialState: GameState,
    roster: Record<string, FighterDef>,
    options?: {
      stages?: Record<string, StageDef>;
      config?: Partial<RollbackConfig>;
      localPlayer?: PlayerIndex | null;
      transport?: INetTransport | null;
    },
  ) {
    this.state = cloneGameState(initialState);
    this.roster = roster;
    this.stages = options?.stages;
    this.config = { ...DEFAULT_ROLLBACK_CONFIG, ...options?.config };
    this.localPlayer = options?.localPlayer ?? null;
    this.transport = options?.transport ?? null;

    this.snapshots.set(this.state.frame, cloneGameState(this.state));
    this.localChecksums.set(this.state.frame, hashGameState(this.state));
  }

  getState(): Readonly<GameState> {
    return this.state;
  }

  getChecksum(): number {
    return hashGameState(this.state);
  }

  getStats(): RollbackStats {
    const confirmedFrame = Math.min(this.highestConfirmed[0], this.highestConfirmed[1]);
    return {
      currentFrame: this.state.frame,
      confirmedFrame,
      lastRollbackDepth: this.lastRollbackDepth,
      maxObservedRollback: this.maxObservedRollback,
      totalRollbacks: this.totalRollbacks,
      predictedFrames: Math.max(0, this.state.frame - 1 - confirmedFrame),
      desyncDetected: this.desyncDetected,
      localChecksum: this.localChecksums.get(this.state.frame) ?? hashGameState(this.state),
    };
  }

  /**
   * Local 2P / offline tick where both inputs are immediately known and authoritative.
   */
  advanceLocal(p0Input: FrameInput, p1Input: FrameInput): SimEvent[] {
    const f = this.state.frame;
    const s0 = sanitizeInput(p0Input);
    const s1 = sanitizeInput(p1Input);

    this.confirmedInputs[0].set(f, s0);
    this.confirmedInputs[1].set(f, s1);
    this.updateHighestConfirmed(0);
    this.updateHighestConfirmed(1);

    return this.simulateSingleFrame(f, s0, s1);
  }

  /**
   * Networked rollback tick for a peer owning `localPlayer`.
   * 1. Polls incoming packets from transport and rolls back if any remote prediction was wrong.
   * 2. Records local input at `currentFrame + inputDelay` and transmits redundant input packet.
   * 3. Predicts remote input if not yet arrived and advances 1 frame immediately (zero stutter!).
   */
  advanceNetworked(localRawInput: FrameInput): SimEvent[] {
    if (this.localPlayer === null) {
      throw new Error('advanceNetworked requires localPlayer to be set (0 or 1).');
    }

    const remotePlayer: PlayerIndex = this.localPlayer === 0 ? 1 : 0;
    const f = this.state.frame;

    // 1. Record local input with configured local input delay.
    const targetFrame = f + this.config.inputDelay;
    const sanitized = sanitizeInput(localRawInput);
    // Fill any initial delay frames with NONE if not yet set.
    for (let d = 0; d < this.config.inputDelay; d++) {
      if (!this.confirmedInputs[this.localPlayer].has(d)) {
        this.confirmedInputs[this.localPlayer].set(d, InputBits.NONE);
      }
    }
    this.confirmedInputs[this.localPlayer].set(targetFrame, sanitized);
    this.updateHighestConfirmed(this.localPlayer);

    // 2. Send redundant local input packet (+ periodic checksum).
    if (this.transport) {
      const startFrame = Math.max(0, targetFrame - this.config.inputRedundancy + 1);
      const inputs: FrameInput[] = [];
      for (let i = startFrame; i <= targetFrame; i++) {
        inputs.push(this.confirmedInputs[this.localPlayer].get(i) ?? InputBits.NONE);
      }

      const packet: InputPacket = {
        type: 'input',
        player: this.localPlayer,
        startFrame,
        inputs,
      };

      const confirmedAll = Math.min(this.highestConfirmed[0], this.highestConfirmed[1]);
      if (
        confirmedAll > 0 &&
        confirmedAll % this.config.checksumInterval === 0
      ) {
        const chkFrame = confirmedAll + 1;
        const chk = this.localChecksums.get(chkFrame);
        if (chk !== undefined) {
          packet.checksumFrame = chkFrame;
          packet.checksum = chk;
        }
      }

      this.transport.send(packet);
    }

    // 3. Receive remote inputs & apply rollback if needed.
    this.pollTransport();

    // 4. Resolve inputs for current frame f (predicting remote if unconfirmed).
    const p0Input =
      this.localPlayer === 0
        ? (this.confirmedInputs[0].get(f) ?? InputBits.NONE)
        : this.getOrPredictInput(remotePlayer, f);
    const p1Input =
      this.localPlayer === 1
        ? (this.confirmedInputs[1].get(f) ?? InputBits.NONE)
        : this.getOrPredictInput(remotePlayer, f);

    return this.simulateSingleFrame(f, p0Input, p1Input);
  }

  /**
   * Manually inject a confirmed remote input (also usable directly by tests or custom transports).
   * Returns true if this caused a rollback & resimulation.
   */
  receiveRemoteInput(player: PlayerIndex, frame: number, rawInput: FrameInput): boolean {
    const clean = sanitizeInput(rawInput);
    const existing = this.confirmedInputs[player].get(frame);
    if (existing === clean) {
      return false;
    }

    this.confirmedInputs[player].set(frame, clean);
    this.updateHighestConfirmed(player);

    // If this frame was already simulated with a different predicted input, roll back!
    const used = this.simulatedInputs.get(frame);
    if (used && frame < this.state.frame) {
      const prevUsed = player === 0 ? used.p0 : used.p1;
      if (prevUsed !== clean) {
        return this.rollbackAndResimulate(frame);
      }
    }
    return false;
  }

  /** Poll all queued packets from transport and trigger a single earliest rollback if needed. */
  pollTransport(): boolean {
    if (!this.transport) return false;
    const packets = this.transport.poll();
    if (packets.length === 0) return false;

    let earliestMispredict = Number.POSITIVE_INFINITY;

    for (const pkt of packets) {
      if (pkt.type !== 'input') continue;

      if (pkt.checksumFrame !== undefined && pkt.checksum !== undefined) {
        const localChk = this.localChecksums.get(pkt.checksumFrame);
        if (localChk !== undefined && localChk !== pkt.checksum) {
          this.desyncDetected = true;
        }
      }

      for (let i = 0; i < pkt.inputs.length; i++) {
        const frame = pkt.startFrame + i;
        const clean = sanitizeInput(pkt.inputs[i] ?? 0);
        if (this.confirmedInputs[pkt.player].has(frame)) continue;

        this.confirmedInputs[pkt.player].set(frame, clean);
        const used = this.simulatedInputs.get(frame);
        if (used && frame < this.state.frame) {
          const prevUsed = pkt.player === 0 ? used.p0 : used.p1;
          if (prevUsed !== clean && frame < earliestMispredict) {
            earliestMispredict = frame;
          }
        }
      }

      this.updateHighestConfirmed(pkt.player);
    }

    if (earliestMispredict < this.state.frame) {
      return this.rollbackAndResimulate(earliestMispredict);
    }
    return false;
  }

  private getOrPredictInput(player: PlayerIndex, frame: number): FrameInput {
    const confirmed = this.confirmedInputs[player].get(frame);
    if (confirmed !== undefined) return confirmed;

    // Standard GGPO prediction: repeat last confirmed input (hold direction/button continuity).
    const lastFrame = this.highestConfirmed[player];
    if (lastFrame >= 0) {
      return this.confirmedInputs[player].get(lastFrame) ?? InputBits.NONE;
    }
    return InputBits.NONE;
  }

  private simulateSingleFrame(
    frame: number,
    p0Input: FrameInput,
    p1Input: FrameInput,
  ): SimEvent[] {
    this.simulatedInputs.set(frame, { p0: p0Input, p1: p1Input });
    const events = stepSimulation(this.state, [p0Input, p1Input], this.roster, this.stages);

    this.snapshots.set(this.state.frame, cloneGameState(this.state));
    this.localChecksums.set(this.state.frame, hashGameState(this.state));
    this.pruneHistory();

    return events;
  }

  private rollbackAndResimulate(fromFrame: number): boolean {
    const tipFrame = this.state.frame;
    const minAvailable = tipFrame - this.config.maxRollbackFrames;
    const targetFrame = Math.max(fromFrame, minAvailable);
    const snap = this.snapshots.get(targetFrame);

    if (!snap) {
      return false;
    }

    const depth = tipFrame - targetFrame;
    this.lastRollbackDepth = depth;
    if (depth > this.maxObservedRollback) {
      this.maxObservedRollback = depth;
    }
    this.totalRollbacks += 1;

    // Restore snapshot at targetFrame and silently re-simulate up to tipFrame.
    this.state = cloneGameState(snap);

    for (let f = targetFrame; f < tipFrame; f++) {
      const p0 = this.getOrPredictInput(0, f);
      const p1 = this.getOrPredictInput(1, f);
      this.simulatedInputs.set(f, { p0, p1 });
      stepSimulation(this.state, [p0, p1], this.roster, this.stages);
      this.snapshots.set(this.state.frame, cloneGameState(this.state));
      this.localChecksums.set(this.state.frame, hashGameState(this.state));
    }

    return true;
  }

  private updateHighestConfirmed(player: PlayerIndex): void {
    let next = this.highestConfirmed[player] + 1;
    while (this.confirmedInputs[player].has(next)) {
      this.highestConfirmed[player] = next;
      next += 1;
    }
  }

  private pruneHistory(): void {
    const keepAfter = this.state.frame - this.config.maxRollbackFrames - 4;
    if (keepAfter <= 0) return;

    for (const key of this.snapshots.keys()) {
      if (key < keepAfter) this.snapshots.delete(key);
    }
    for (const key of this.simulatedInputs.keys()) {
      if (key < keepAfter) this.simulatedInputs.delete(key);
    }
    // Keep slightly longer checksum window for delayed checksum checks.
    const chkKeepAfter = this.state.frame - this.config.maxRollbackFrames - 64;
    for (const key of this.localChecksums.keys()) {
      if (key < chkKeepAfter) this.localChecksums.delete(key);
    }
  }
}
