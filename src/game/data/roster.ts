import type { FighterDef } from '@engine/types/fighter';
import { AGLAEA_DEF } from './aglaea';
import { DANHENG_DEF } from './danheng';
import { FIREFLY_DEF } from './firefly';

export const FIGHTER_LIST: readonly FighterDef[] = [FIREFLY_DEF, DANHENG_DEF, AGLAEA_DEF];

export const FIGHTER_ROSTER: Record<string, FighterDef> = {
  [FIREFLY_DEF.id]: FIREFLY_DEF,
  [DANHENG_DEF.id]: DANHENG_DEF,
  [AGLAEA_DEF.id]: AGLAEA_DEF,
};

export function getFighterDef(id: string): FighterDef {
  const def = FIGHTER_ROSTER[id];
  if (!def) {
    throw new Error(`Unknown fighter id: ${id}`);
  }
  return def;
}
