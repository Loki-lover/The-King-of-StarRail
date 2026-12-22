/**
 * Deterministic Xorshift32 PRNG whose state lives directly inside GameState.
 * Never call Math.random() inside src/engine.
 */
export interface RngHolder {
  rngState: number;
}

export function nextUint32(holder: RngHolder): number {
  let x = holder.rngState >>> 0;
  if (x === 0) {
    x = 0x9e3779b9;
  }
  x ^= (x << 13) >>> 0;
  x ^= x >>> 17;
  x ^= (x << 5) >>> 0;
  holder.rngState = x >>> 0;
  return holder.rngState;
}

export function nextIntRange(
  holder: RngHolder,
  minInclusive: number,
  maxInclusive: number,
): number {
  const span = maxInclusive - minInclusive + 1;
  if (span <= 1) return minInclusive;
  return minInclusive + (nextUint32(holder) % span);
}
