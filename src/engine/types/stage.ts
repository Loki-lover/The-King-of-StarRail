import type { Fixed } from '../math/fixed';

/**
 * One-way jumpable platform definition in world Fixed coordinates.
 * - Fighters jump up through it when vy > 0
 * - Fighters land on `y` when falling from above (`prevY >= y && nextY <= y`)
 * - Fighters can drop through by pressing Down + Jump or double-tapping Down
 */
export interface PlatformDef {
  id: string;
  x: Fixed;
  /** Surface altitude above the stage floor (y > 0) in Fixed units. */
  y: Fixed;
  width: Fixed;
  oneWay: boolean;
}

export interface StageDef {
  id: string;
  name: string;
  englishName: string;
  subtitle: string;
  backgroundUrl: string;
  /** Y coordinate of walkable ground floor inside the 720x405 stage image. */
  floorImageY: number;
  platforms: PlatformDef[];
  platformStyle: 'penacony_gold' | 'herta_holo';
  accentColor: string;
  secondaryColor: string;
}
