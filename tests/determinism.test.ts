import { describe, expect, it } from 'vitest';
import { computeCpuInput } from '../src/engine/ai/cpuController';
import { stepSimulation } from '../src/engine/core/simulation';
import { createInitialGameState, hashGameState } from '../src/engine/core/stateFactory';
import { fpDiv, fpMul, toFixed } from '../src/engine/math/fixed';
import { nextIntRange, nextUint32 } from '../src/engine/math/prng';
import { ReplayPlayer, ReplayRecorder } from '../src/engine/netcode/replay';
import { DANHENG_DEF } from '../src/game/data/danheng';
import { FIREFLY_DEF } from '../src/game/data/firefly';
import { FIGHTER_ROSTER } from '../src/game/data/roster';
import { STAGE_MAP } from '../src/game/data/stages';

describe('Deterministic Core Simulation', () => {
  it('computes exact deterministic fixed-point math and PRNG sequences', () => {
    expect(fpMul(toFixed(2.5), toFixed(4))).toBe(toFixed(10));
    expect(fpDiv(toFixed(10), toFixed(4))).toBe(toFixed(2.5));

    const r1 = { rngState: 0x12345678 };
    const r2 = { rngState: 0x12345678 };
    for (let i = 0; i < 50; i++) {
      expect(nextUint32(r1)).toBe(nextUint32(r2));
      expect(nextIntRange(r1, 1, 100)).toBe(nextIntRange(r2, 1, 100));
    }
  });

  it('produces bit-for-bit identical state hashes across two independent 360-frame matches', () => {
    const stateA = createInitialGameState(FIREFLY_DEF, DANHENG_DEF, {
      seed: 0xabcdef01,
      skipIntro: true,
    });
    const stateB = createInitialGameState(FIREFLY_DEF, DANHENG_DEF, {
      seed: 0xabcdef01,
      skipIntro: true,
    });

    const recorder = new ReplayRecorder(0xabcdef01, FIREFLY_DEF.id, DANHENG_DEF.id);

    for (let f = 0; f < 360; f++) {
      const in0A = computeCpuInput(stateA, 0);
      const in1A = computeCpuInput(stateA, 1);
      const in0B = computeCpuInput(stateB, 0);
      const in1B = computeCpuInput(stateB, 1);

      expect(in0A).toBe(in0B);
      expect(in1A).toBe(in1B);

      recorder.recordFrame(in0A, in1A);
      stepSimulation(stateA, [in0A, in1A], FIGHTER_ROSTER, STAGE_MAP);
      stepSimulation(stateB, [in0B, in1B], FIGHTER_ROSTER, STAGE_MAP);

      expect(hashGameState(stateA)).toBe(hashGameState(stateB));
    }

    // Replaying recorded inputs from scratch reproduces the exact final checksum.
    const replay = new ReplayPlayer(recorder.export());
    const stateC = createInitialGameState(FIREFLY_DEF, DANHENG_DEF, {
      seed: 0xabcdef01,
      skipIntro: true,
    });
    while (!replay.isFinished()) {
      stepSimulation(stateC, replay.nextFrame(), FIGHTER_ROSTER, STAGE_MAP);
    }

    expect(hashGameState(stateC)).toBe(hashGameState(stateA));
  });
});
