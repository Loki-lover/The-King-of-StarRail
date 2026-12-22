/**
 * Deterministic fixed-point integer math (SCALE = 1000 => 1000 units = 1 logical pixel).
 * Guarantees zero floating-point drift across browsers, OSes, and CPUs for Rollback Netcode.
 */
export type Fixed = number;

export const FP_SCALE = 1000;

/** Convert a literal/config pixel value to fixed-point integer. */
export function toFixed(value: number): Fixed {
  return Math.round(value * FP_SCALE);
}

/** Convert fixed-point integer to float pixels (Presentation / Renderer ONLY). */
export function fromFixed(value: Fixed): number {
  return value / FP_SCALE;
}

/** Deterministic fixed-point multiply: trunc((a * b) / FP_SCALE). */
export function fpMul(a: Fixed, b: Fixed): Fixed {
  return Math.trunc((a * b) / FP_SCALE);
}

/** Deterministic fixed-point divide: trunc((a * FP_SCALE) / b). */
export function fpDiv(a: Fixed, b: Fixed): Fixed {
  if (b === 0) return 0;
  return Math.trunc((a * FP_SCALE) / b);
}

export function fpAbs(a: Fixed): Fixed {
  return a < 0 ? -a : a;
}

export function fpSign(a: Fixed): -1 | 0 | 1 {
  if (a > 0) return 1;
  if (a < 0) return -1;
  return 0;
}

export function fpMin(a: Fixed, b: Fixed): Fixed {
  return a < b ? a : b;
}

export function fpMax(a: Fixed, b: Fixed): Fixed {
  return a > b ? a : b;
}

export function fpClamp(value: Fixed, min: Fixed, max: Fixed): Fixed {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/**
 * Axis-Aligned Bounding Box in simulation world coordinates.
 * Coordinate convention:
 *  - x increases to the right
 *  - y = 0 is the stage floor, y > 0 is UP (altitude)
 *  - (x, y) is the bottom-left corner of the box
 */
export interface AABB {
  x: Fixed;
  y: Fixed;
  w: Fixed;
  h: Fixed;
}

export function aabbIntersects(a: AABB, b: AABB): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function aabbCenter(box: AABB): { x: Fixed; y: Fixed } {
  return {
    x: box.x + Math.trunc(box.w / 2),
    y: box.y + Math.trunc(box.h / 2),
  };
}

export function aabbOverlapCenter(a: AABB, b: AABB): { x: Fixed; y: Fixed } {
  const left = fpMax(a.x, b.x);
  const right = fpMin(a.x + a.w, b.x + b.w);
  const bottom = fpMax(a.y, b.y);
  const top = fpMin(a.y + a.h, b.y + b.h);
  return {
    x: Math.trunc((left + right) / 2),
    y: Math.trunc((bottom + top) / 2),
  };
}
