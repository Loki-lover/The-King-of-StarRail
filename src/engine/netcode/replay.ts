import type { FrameInput } from '../types/input';

export interface ReplayData {
  version: 1;
  seed: number;
  p1Id: string;
  p2Id: string;
  frames: Array<[FrameInput, FrameInput]>;
}

/**
 * Records only the initial seed and compact 2-byte inputs per frame.
 * Because the simulation is 100% deterministic, this reproduces the entire match bit-for-bit.
 */
export class ReplayRecorder {
  private readonly data: ReplayData;

  constructor(seed: number, p1Id: string, p2Id: string) {
    this.data = {
      version: 1,
      seed,
      p1Id,
      p2Id,
      frames: [],
    };
  }

  recordFrame(p0: FrameInput, p1: FrameInput): void {
    this.data.frames.push([p0, p1]);
  }

  export(): ReplayData {
    return {
      ...this.data,
      frames: this.data.frames.map(([a, b]) => [a, b]),
    };
  }
}

export class ReplayPlayer {
  private cursor = 0;
  private readonly data: ReplayData;

  constructor(data: ReplayData) {
    this.data = data;
  }

  isFinished(): boolean {
    return this.cursor >= this.data.frames.length;
  }

  nextFrame(): [FrameInput, FrameInput] {
    const pair = this.data.frames[this.cursor] ?? [0, 0];
    this.cursor += 1;
    return pair;
  }

  reset(): void {
    this.cursor = 0;
  }
}
